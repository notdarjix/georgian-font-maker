// Keep the source sheet, rotation and zoom in memory for the next letter.
(() => {
  const modal = document.createElement('dialog');
  modal.id = 'scanDialog';
  const icon = paths => '<svg aria-hidden="true" fill="none" viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">' + paths + '</svg>';
  const icons = {
    close: '<path d="m6 6 12 12M6 18 18 6"/>',
    load: '<path d="M4 18v3h16v-3M12 16V3m-5 5 5-5 5 5"/>',
    minus: '<path d="M5 12h14"/>',
    plus: '<path d="M5 12h14M12 5v14"/>',
    fit: '<path d="M8 4H4v4m12-4h4v4M4 16v4h4m8 0h4v-4"/><rect x="8" y="8" width="8" height="8"/>',
    rotate: '<path d="M21 4v6h-6m5-1a8.5 8.5 0 1 0 0 7"/>',
    hand: '<path d="M7 12V6a1.6 1.6 0 1 1 3.2 0v4-6.5a1.6 1.6 0 1 1 3.2 0V10 5a1.6 1.6 0 0 1 3.2 0v6-3a1.6 1.6 0 0 1 3.2 0v7a7 7 0 0 1-7 7c-3.2 0-5.4-1.7-7-4L2.7 13c-.9-1.6 1-3 2.4-1.9L7 13z"/>',
    scan: '<path d="M7 3H3v4m14-4h4v4M3 17v4h4m10 0h4v-4M6 12h12M8 8h8m-8 8h5"/>',
    crop: '<path d="M6 2v14a2 2 0 0 0 2 2h14M2 6h14a2 2 0 0 1 2 2v14"/>'
  };
  const button = (id, label, symbol, text = '') =>
    '<button type="button" data-scan="' + id + '" title="' + label + '" aria-label="' + label + '">' +
    (symbol ? icon(icons[symbol]) : '') + (text ? '<span>' + text + '</span>' : '') + '</button>';
  modal.setAttribute('aria-labelledby', 'scanHeading');
  modal.innerHTML = `
    <style>
      #scanDialog {
        box-sizing:border-box; position:fixed; inset:0; margin:auto; padding:0; color:#172437;
        background:#fcfcfa; width:min(1030px,96vw); height:min(715px,94dvh);
        max-width:none; max-height:none; border:1px solid #dadfdc; border-radius:14px;
        font:14px/1.45 "Segoe UI",sans-serif; box-shadow:0 22px 70px #07182336; overflow:auto;
      }
      #scanDialog::backdrop {background:rgba(15,29,38,.46);backdrop-filter:blur(2px)}
      #scanDialog[open] {display:flex;flex-direction:column}
      #scanDialog [hidden] {display:none!important}
      #scanDialog * {box-sizing:border-box}
      #scanDialog button {
        display:inline-flex;align-items:center;justify-content:center;gap:8px;flex:none;
        cursor:pointer;height:35px;min-width:35px;width:auto;line-height:1;box-shadow:none;
        border:1px solid transparent;border-radius:7px;padding:0;color:#23374a;
        background:transparent;font:600 13px "Segoe UI",sans-serif;letter-spacing:0;
      }
      #scanDialog button svg {width:18px;height:18px;flex:none}
      #scanDialog button:has(span) {border-color:#d4dcd8;padding:0 13px;background:#fff}
      #scanDialog button:enabled:is(:hover,[aria-pressed=true]) {background:#e1efea;color:#136c59}
      #scanDialog button:is([data-scan=open],[data-scan=use]) {background:#136c59;color:#fff;border-color:#136c59}
      #scanDialog button:is([data-scan=open],[data-scan=use]):enabled:hover {background:#095342;color:#fff}
      #scanDialog button:disabled {opacity:.46;cursor:default}
      #scanDialog :focus-visible {outline:2px solid #136c59;outline-offset:1px}
      #scanDialog .sc-head,#scanDialog .sc-foot,#scanDialog .sc-tools {
        display:flex;align-items:center;gap:9px;padding:14px 21px;flex:none;
      }
      #scanDialog .sc-head {border-bottom:1px solid #e0e4e2}
      #scanHeading {font-weight:650;font-size:18px;letter-spacing:-.3px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      #scanDialog [data-scan=target] {background:#e1efea;min-width:36px;height:36px;padding:0 6px;display:grid;place-items:center;
        font:500 21px "Segoe UI",sans-serif;color:#136c59;border-radius:7px}
      #scanDialog [data-scan=close], #scanDialog [data-scan=cancel] {margin-left:auto}
      #scanDialog .sc-body {display:flex;flex:auto;min-height:230px}
      #scanDialog .sc-left {display:flex;flex-direction:column;flex:auto;min-width:0}
      #scanDialog .sc-tools {gap:4px;padding:10px 14px;border-bottom:1px solid #e0e4e2}
      #scanDialog [data-scan=zoom] {width:56px;text-align:center;font-size:12px;font-variant-numeric:tabular-nums}
      #scanDialog [data-scan=replace] {margin-right:auto}
      #scanDialog .sc-stage {position:relative;flex:auto;min-height:0;overflow:hidden;
        background:radial-gradient(#ccd3cf 0.75px,transparent 1px) 0 0/15px 15px,#edf0ed}
      #scanDialog [data-scan=view] {position:absolute;width:100%;height:100%;inset:0;touch-action:none;display:block;outline-offset:-3px}
      #scanDialog .sc-empty {height:100%;width:100%;display:flex;flex-direction:column;align-items:center;
        justify-content:center;padding:16px;gap:13px;text-align:center;background:#f6f9f7}
      #scanDialog .sc-empty svg {color:#136c59;width:45px;height:45px}
      #scanDialog .sc-empty strong {font-size:21px;letter-spacing:-.3px;font-weight:600}
      #scanDialog .sc-empty small {font-size:13px;color:#56675f}
      #scanDialog .sc-empty button {height:39px}
      #scanDialog .sc-side {display:flex;flex-direction:column;align-items:stretch;width:225px;flex:none;padding:20px;
        border-left:1px solid #e0e4e2;color:#54635f;font-size:13px;gap:12px;overflow:auto}
      #scanDialog .sc-side strong {font-size:14px;color:#172437;font-weight:600}
      #scanDialog .sc-side canvas {display:block;width:100%;height:auto;aspect-ratio:1;flex:none;
        border:1px solid #dadfdc;border-radius:7px;background:white}
      #scanDialog [data-scan=dimensions] {text-align:center;font-variant-numeric:tabular-nums}
      #scanDialog .sc-tip {padding-top:16px;border-top:1px solid #e0e4e2;margin-top:5px}
      #scanDialog .sc-foot {border-top:1px solid #e0e4e2}
      #scanDialog [data-scan=status] {font-size:13px;color:#536660;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      #scanDialog [data-scan=status][role=alert] {color:#983620;white-space:normal}
      #scanDialog.sc-over .sc-stage::after {content:"Drop to open scan";display:grid;place-items:center;
        position:absolute;inset:8px;background:#f5fffcf2;font-size:18px;color:#136c59;
        font-weight:600;border:2px dashed #136c59;border-radius:8px;pointer-events:none}
      @media(max-width:750px) {
        #scanDialog .sc-body {flex-direction:column;min-height:350px}
        #scanDialog .sc-side {flex-direction:row;align-items:center;width:100%;padding:10px;gap:8px;border:0;border-top:1px solid #e0e4e2}
        #scanDialog .sc-side canvas {width:72px}
        #scanDialog .sc-side strong,#scanDialog .sc-tip,#scanDialog [data-scan=replace] span {display:none}
        #scanDialog .sc-side button {margin-left:auto}
        #scanDialog .sc-tools {padding:8px;gap:0}
        #scanDialog .sc-head,#scanDialog .sc-foot {padding:10px}
        #scanDialog .sc-foot {flex-wrap:wrap}
        #scanDialog [data-scan=status] {width:100%;text-align:center}
      }
    </style>
    <div class="sc-head">
      <span data-scan="target"></span>
      <div id="scanHeading">Crop a letter</div>
      ${button('close', 'Close', 'close')}
    </div>
    <div class="sc-body">
      <div class="sc-left">
        <div data-scan="tools" class="sc-tools" hidden>
          ${button('replace','Choose another scan','load','Change scan')}
          ${button('hand','Pan the image (hold Space)','hand')}
          ${button('rotate','Rotate clockwise by 90°','rotate')}
          ${button('minus','Zoom out','minus')}
          <span data-scan="zoom"></span>
          ${button('plus','Zoom in','plus')}
          ${button('fit','Fit image to window','fit')}
        </div>
        <div class="sc-stage">
          <canvas data-scan="view" tabindex="0" aria-label="Drag a box around one letter. Scroll to zoom. Hold Space and drag to pan." hidden></canvas>
          <div data-scan="empty" class="sc-empty">
            ${icon(icons.scan)}
            <strong>Drop your scan here</strong>
            <small>Choose an image or paste one from the clipboard.</small>
            ${button('open','Open scan','load','Open scan')}
          </div>
        </div>
      </div>
      <div data-scan="side" class="sc-side" hidden>
        <strong>Crop preview</strong>
        <canvas data-scan="preview" width="400" height="400"></canvas>
        <div data-scan="dimensions">No selection</div>
        ${button('whole','Select whole image',null,'Select whole image')}
        <div class="sc-tip">Drag around one letter. Leave a little white space around the ink.</div>
        <div class="sc-tip">Scroll to zoom. Hold Space while dragging to move the page.</div>
      </div>
    </div>
    <div class="sc-foot">
      <div data-scan="status" role="status"></div>
      ${button('cancel','Cancel',null,'Cancel')}
      ${button('use','Use crop','crop','Use crop')}
    </div>
    <input type="file" data-scan="file" accept="image/*" hidden>
  `;
  const ui = Object.fromEntries(Array.from(modal.querySelectorAll('[data-scan]'), el => [el.dataset.scan, el]));
  const view = ui.view;
  const ctx = view.getContext('2d');
  const preview = ui.preview.getContext('2d');
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(n, hi));
  let sheet = null, name = '', quarter = 0, acceptCrop;
  let width, height, vw = 0, vh = 0, scale = 1, dx = 0, dy = 0;
  let selection, drag, pan, holdingSpace, request = 0, loading = false;

  function status(text, error = false) {
    ui.status.setAttribute('role', error ? 'alert' : 'status');
    ui.status.textContent = text;
  }
  function updateStatus() {
    status(sheet ? name + ' · ' + width + ' × ' + height + ' px' : 'PNG, JPEG, WebP or BMP');
  }
  function showSheet() {
    ui.empty.hidden = !!sheet;
    view.hidden = ui.tools.hidden = ui.side.hidden = ui.use.hidden = !sheet;
  }
  function drawSheet(context) {
    context.save();
    context.fillStyle = 'white';
    context.fillRect(0, 0, width, height);
    if (quarter === 1) context.transform(0, 1, -1, 0, width, 0);
    if (quarter === 2) context.transform(-1, 0, 0, -1, width, height);
    if (quarter === 3) context.transform(0, -1, 1, 0, 0, height);
    context.drawImage(sheet, 0, 0);
    context.restore();
  }
  function drawCrop(canvas, box, padding) {
    const c = canvas.getContext('2d');
    const k = Math.min((canvas.width - padding * 2) / box.w, (canvas.height - padding * 2) / box.h);
    c.save();
    c.translate((canvas.width - box.w * k) / 2, (canvas.height - box.h * k) / 2);
    c.scale(k, k);
    c.beginPath();
    c.rect(0, 0, box.w, box.h);
    c.clip();
    c.translate(-box.x, -box.y);
    c.imageSmoothingQuality = 'high';
    drawSheet(c);
    c.restore();
  }
  const isValid = () => selection && selection.w >= 2 && selection.h >= 2;
  function updatePreview() {
    preview.clearRect(0, 0, 400, 400);
    ui.use.disabled = !isValid() || loading;
    ui.dimensions.textContent = 'No selection';
    if (isValid()) {
      drawCrop(ui.preview, selection, 14);
      ui.dimensions.textContent = selection.w + ' × ' + selection.h + ' px';
    }
  }
  function fitScale() {
    return Math.max(0.001, Math.min((vw - 42) / width, (vh - 42) / height));
  }
  function fitSheet() {
    scale = fitScale();
    dx = (vw - width * scale) / 2;
    dy = (vh - height * scale) / 2;
    render();
  }
  function resize(reset = false) {
    if (!modal.open || !sheet) return;
    const oldW = vw, oldH = vh;
    vw = view.clientWidth;
    vh = view.clientHeight;
    if (!vw || !vh) return;
    const dpr = window.devicePixelRatio || 1;
    view.width = Math.round(vw * dpr);
    view.height = Math.round(vh * dpr);
    ctx.setTransform(view.width / vw, 0, 0, view.height / vh, 0, 0);
    if (reset || !oldW || scale < fitScale()) return fitSheet();
    dx += (vw - oldW) / 2;
    dy += (vh - oldH) / 2;
    render();
  }
  function zoom(factor, px = vw / 2, py = vh / 2) {
    const next = clamp(scale * factor, fitScale(), Math.max(16, fitScale() * 4));
    dx = px - (px - dx) * next / scale;
    dy = py - (py - dy) * next / scale;
    scale = next;
    render();
  }
  function handles() {
    const {x,y,w,h} = selection;
    const left = dx + x * scale, right = left + w * scale;
    const top = dy + y * scale, bottom = top + h * scale;
    const points = [[left,top,'nw'],[right,top,'ne'],[right,bottom,'se'],[left,bottom,'sw']];
    if (w * scale > 42) points.push([(left+right)/2,top,'n'], [(left+right)/2,bottom,'s']);
    if (h * scale > 42) points.push([left,(top+bottom)/2,'w'], [right,(top+bottom)/2,'e']);
    return points;
  }
  function render() {
    if (!sheet || !modal.open) return;
    const sw = width * scale, sh = height * scale;
    dx = clamp(dx, Math.min(40, sw / 2) - sw, vw - Math.min(40, sw / 2));
    dy = clamp(dy, Math.min(40, sh / 2) - sh, vh - Math.min(40, sh / 2));
    ui.zoom.textContent = Math.round(scale * 100) + '%';
    ui.minus.disabled = scale <= fitScale() + 1e-6;
    ui.plus.disabled = scale >= Math.max(16, fitScale() * 4);
    ctx.clearRect(0, 0, vw, vh);
    ctx.save();
    ctx.translate(dx, dy);
    ctx.scale(scale, scale);
    drawSheet(ctx);
    ctx.restore();
    ctx.strokeStyle = '#c8d0cc';
    ctx.lineWidth = 1;
    ctx.strokeRect(dx,dy,sw,sh);
    if (!isValid()) return;
    const {x,y,w,h} = selection;
    const left = dx + x * scale, top = dy + y * scale;
    ctx.fillStyle = '#10243652';
    ctx.beginPath();
    ctx.rect(dx, dy, sw, sh);
    ctx.rect(left, top, w * scale, h * scale);
    ctx.fill('evenodd');
    ctx.strokeStyle = 'white';
    ctx.lineWidth = 3;
    ctx.strokeRect(left, top, w * scale, h * scale);
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = '#136c59';
    ctx.strokeRect(left, top, w * scale, h * scale);
    ctx.fillStyle = 'white';
    for (const [a,b] of handles()) {
      ctx.fillRect(a-4,b-4,8,8);
      ctx.strokeRect(a-4,b-4,8,8);
    }
  }
  function setSelection(box) {
    selection = box;
    updatePreview();
    render();
  }
  function pointer(event) {
    const rect = view.getBoundingClientRect();
    const px = event.clientX - rect.left, py = event.clientY - rect.top;
    return {px,py,x:clamp(Math.round((px-dx)/scale),0,width),y:clamp(Math.round((py-dy)/scale),0,height)};
  }
  function modeAt(p, event) {
    if (pan || holdingSpace || event.button === 1) return 'pan';
    if (isValid()) {
      const t = event.pointerType === 'touch' ? 14 : 7;
      for (const [x,y,mode] of handles()) {
        if (Math.abs(p.px - x) <= t && Math.abs(p.py - y) <= t) return mode;
      }
      const b = selection;
      if (p.x > b.x && p.x < b.x+b.w && p.y > b.y && p.y < b.y+b.h) return 'move';
    }
    return 'draw';
  }
  function cursor(mode) {
    view.style.cursor = mode === 'pan' ? (drag ? 'grabbing' : 'grab') :
      mode === 'move' ? 'move' : mode === 'draw' ? 'crosshair' : mode + '-resize';
  }
  function shiftBox(box, a, b) {
    return {...box, x:clamp(box.x+a,0,width-box.w), y:clamp(box.y+b,0,height-box.h)};
  }
  view.onpointerdown = e => {
    if (drag || e.button > 1) return;
    e.preventDefault();
    view.focus();
    view.setPointerCapture(e.pointerId);
    const start = pointer(e);
    drag = {id:e.pointerId, mode:modeAt(start,e), start, box:selection, dx,dy};
    cursor(drag.mode);
    if (drag.mode === 'draw') setSelection(null);
  };
  view.onpointermove = e => {
    const p = pointer(e);
    if (!drag) return cursor(modeAt(p,e));
    if (drag.id !== e.pointerId) return;
    const {mode,start,box} = drag;
    if (mode === 'pan') {
      dx = drag.dx + p.px - start.px;
      dy = drag.dy + p.py - start.py;
      return render();
    }
    if (mode === 'move') return setSelection(shiftBox(box,p.x-start.x,p.y-start.y));
    let l = start.x, r = p.x, t = start.y, b = p.y;
    if (mode !== 'draw') {
      l = mode.includes('w') ? p.x : box.x;
      r = mode.includes('e') ? p.x : box.x + box.w;
      t = mode.includes('n') ? p.y : box.y;
      b = mode.includes('s') ? p.y : box.y + box.h;
    }
    setSelection({x:Math.min(l,r), y:Math.min(t,b), w:Math.abs(l-r), h:Math.abs(t-b)});
  };
  view.onlostpointercapture = e => {
    if (drag?.id !== e.pointerId) return;
    drag = null;
    if (!isValid()) setSelection(null);
    cursor(modeAt(pointer(e),e));
  };
  view.addEventListener('wheel', e => {
    e.preventDefault();
    if (drag) return;
    const {px,py} = pointer(e);
    zoom(e.deltaY > 0 ? 0.8 : 1.25, px, py);
  }, {passive:false});
  ui.whole.onclick = () => {
    setSelection({x:0,y:0,w:width,h:height});
    view.focus();
  };
  ui.fit.onclick = fitSheet;
  ui.plus.onclick = () => zoom(1.25);
  ui.minus.onclick = () => zoom(0.8);
  ui.rotate.onclick = () => {
    if (selection) {
      const {x,y,w,h} = selection;
      selection = {x:height-y-h,y:x,w:h,h:w};
    }
    [width,height] = [height,width];
    quarter = (quarter + 1) % 4;
    fitSheet();
    updatePreview();
    updateStatus();
  };
  function setPan(enabled) {
    pan = enabled;
    ui.hand.setAttribute('aria-pressed', String(pan));
    cursor(pan || holdingSpace ? 'pan' : 'draw');
  }
  ui.hand.onclick = () => {
    setPan(!pan);
    view.focus();
  };
  ui.use.onclick = () => {
    if (!isValid() || loading) return;
    const canvas = document.createElement('canvas');
    const ratio = Math.min(1, 1600 / Math.max(selection.w, selection.h));
    canvas.width = Math.max(1, Math.round(selection.w * ratio));
    canvas.height = Math.max(1, Math.round(selection.h * ratio));
    const c = canvas.getContext('2d');
    c.fillStyle = 'white';
    c.fillRect(0, 0, canvas.width, canvas.height);
    drawCrop(canvas, selection, 0);
    modal.close();
    acceptCrop(canvas);
  };
  async function load(file) {
    if (!file) return;
    const ticket = ++request;
    loading = ui.use.disabled = true;
    status('Opening scan…');
    let url;
    try {
      if (file.type === 'image/svg+xml' || /\.svgz?$/i.test(file.name)) throw new Error();
      url = URL.createObjectURL(file);
      const image = new Image();
      image.src = url;
      await image.decode();
      if (!modal.open || request !== ticket) return;
      sheet = image;
      name = file.name || 'Pasted image';
      quarter = 0;
      width = image.naturalWidth;
      height = image.naturalHeight;
      selection = drag = null;
      setPan(false);
      showSheet();
      resize(true);
      updateStatus();
      view.focus();
    } catch {
      if (ticket === request) status('Cannot open this image. Try a PNG or JPEG scan.', true);
    } finally {
      if (url) URL.revokeObjectURL(url);
      if (ticket === request) {
        loading = false;
        updatePreview();
      }
    }
  }
  ui.open.onclick = ui.replace.onclick = () => ui.file.click();
  ui.file.onchange = () => {
    load(ui.file.files[0]);
    ui.file.value = '';
  };
  modal.ondragover = e => {
    e.preventDefault();
    e.stopPropagation();
    modal.classList.add('sc-over');
  };
  modal.ondragleave = e => {
    if (!modal.contains(e.relatedTarget)) modal.classList.remove('sc-over');
  };
  modal.ondrop = e => {
    e.preventDefault();
    e.stopPropagation();
    modal.classList.remove('sc-over');
    load(e.dataTransfer.files[0]);
  };
  modal.onpaste = e => {
    const file = Array.from(e.clipboardData.files).find(f => f.type.startsWith('image/'));
    if (file) {
      e.preventDefault();
      e.stopPropagation();
      load(file);
    }
  };
  modal.onkeydown = e => {
    e.stopPropagation();
    if (!sheet || e.target !== view) return;
    if (e.code === 'Space') {
      e.preventDefault();
      holdingSpace = true;
      cursor('pan');
    }
    if (e.key === 'Enter') ui.use.click();
    if (e.key === 'Delete' || e.key === 'Backspace') setSelection(null);
    const move = {ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
    if (move && isValid()) {
      e.preventDefault();
      const step = e.shiftKey ? 10 : 1;
      setSelection(shiftBox(selection, move[0] * step, move[1] * step));
    }
  };
  function releaseSpace() {
    holdingSpace = false;
    cursor(pan ? 'pan' : 'draw');
  }
  modal.onkeyup = e => { if (e.code === 'Space') releaseSpace(); };
  view.onblur = releaseSpace;
  ui.close.onclick = ui.cancel.onclick = () => modal.close();
  new ResizeObserver(() => resize()).observe(view);
  window.pickCrop = (char, callback, fileOptional, gridSize=0) => {
    if (!modal.isConnected) document.body.append(modal);
    request++;
    acceptCrop = callback;
    loading = holdingSpace = false;
    selection = drag = null;
    setPan(false);
    ui.target.textContent = char;
    modal.querySelector('#scanHeading').textContent=gridSize?'Crop the entire '+gridSize+' × '+gridSize+' grid':'Crop a letter';
    modal.querySelector('.sc-tip').textContent=gridSize?'Drag from the top left to the bottom right of one square grid. Include every row and column, even empty ones. Use a straight, flat scan.':'Drag around one letter. Leave a little white space around the ink.';
    modal.classList.remove('sc-over');
    showSheet();
    updatePreview();
    updateStatus();
    if (!modal.open) modal.showModal();
    resize();
    (sheet ? view : ui.open).focus();
    if (fileOptional) load(fileOptional);
  };
})();
