/* GFM pixel drafting. Cells are blank, solid, or one of four triangular halves.
   Build outlines directly from lattice edges, never from a resampled preview. */
(() => {
  'use strict';
  const sizes = window.GFMGridSizes;
  // 2..5 indicate the filled corner, proceeding clockwise from upper left.
  const {shapes,outline}=GFMInk;
  const ink = '#172830', green = '#126b57';
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const dialog = document.createElement('dialog');
  dialog.id = 'pixelDialog';
  dialog.setAttribute('aria-labelledby','pixelTitle');
  dialog.innerHTML = `
  <style>
   #pixelDialog{width:min(94vw,916px);height:min(94dvh,760px);max-width:none;max-height:none;padding:0;overflow:auto;color:#192631;background:#fff;box-shadow:0 22px 70px #07182336;border:1px solid #dae3df;border-radius:14px;font:14px/1.4 "Segoe UI",sans-serif}
   #pixelDialog[open]{display:flex;flex-direction:column}
   #pixelDialog::backdrop{background:#10202d55;backdrop-filter:blur(2px)}
   #pixelDialog *{box-sizing:border-box}
   #pixelDialog .px-head,#pixelDialog .px-foot,#pixelDialog .px-bar{display:flex;align-items:center;gap:7px}
   #pixelDialog .px-head,#pixelDialog .px-foot{flex:none;padding:13px 20px}
   #pixelDialog .px-head{border-bottom:1px solid #dee4e2;gap:11px}
   #pixelDialog .px-foot{border-top:1px solid #dee4e2}
   #pixelDialog [data-px=char]{background:#e3f2ec;color:#126b57;min-width:36px;height:36px;display:grid;place-items:center;padding:0 6px;font:24px GFMReference,Sylfaen,"Segoe UI",sans-serif;border-radius:7px}
   #pixelDialog h2,#pixelDialog h3{margin:0;font-size:14px;font-weight:650;letter-spacing:-.2px}
   #pixelDialog h2{font-size:18px}
   #pixelDialog .px-body{display:grid;grid-template-columns:minmax(0,1fr) 234px;min-height:445px;flex:1}
   #pixelDialog .px-left{display:flex;flex-direction:column;min-height:0;background:#f4f7f6}
   #pixelDialog .px-bar{padding:10px 16px;background:white;border-bottom:1px solid #dee4e2;font-size:13px;flex-wrap:wrap}
   #pixelDialog .px-right{display:flex;flex-direction:column;overflow:auto;scrollbar-width:thin;gap:13px;padding:18px;border-left:1px solid #dee4e2}
   #pixelDialog .px-right label{display:flex;align-items:center;gap:7px;cursor:pointer;font-size:13px}
   #pixelDialog input{accent-color:#126b57;width:15px;height:15px;margin:0}
   #pixelDialog .px-right small{display:block;margin-top:7px;font-size:12px;color:#65727c}
   #pixelDialog .px-tools{display:grid;grid-template-columns:repeat(6,1fr);gap:4px;margin-top:9px}
   #pixelDialog .px-tools button{width:100%;border:1px solid #d7dedb;border-radius:6px;padding:0;height:33px}
   #pixelDialog .px-tools button[aria-pressed=true]{color:#126b57;background:#e5f3ed;border-color:#126b57}
   #pixelDialog .px-ink{grid-column:1/-1}
   #pixelDialog .px-levels{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:4px;margin:7px 0}
   #pixelDialog .px-levels button{border:1px solid #d7dedb;border-radius:6px;min-width:0;width:100%;height:46px;display:grid;justify-items:center;align-content:center;gap:3px;padding:0;font-size:12px;font-variant-numeric:tabular-nums}
   #pixelDialog .px-levels button:before{content:"";width:22px;height:12px;background:#172830;opacity:var(--ink-alpha);border-radius:2px}
   #pixelDialog .px-levels button[aria-pressed=true]{color:#106854;background:#e9f5f0;border-color:#126b57;box-shadow:inset 0 0 0 1px #126b57}
   #pixelDialog .px-ink label{font-size:12px;min-height:22px}
   #pixelDialog .px-right .px-rule{margin:0}
   #pixelDialog button.px-icon{width:32px;padding:0}
   #pixelDialog .px-bar button{height:31px}
   #pixelDialog button:disabled{opacity:.38}
   #pixelDialog button[data-px=apply]:disabled{background:#126b57}
   #pixelDialog .px-rule{height:1px;background:#dee4e2;flex:none;margin:1px 0}
   #pixelDialog .px-preview{display:grid;place-items:center;border-radius:8px;background:#f8faf9;border:1px solid #dee4e2;padding:13px 6px}
   #pixelDialog [data-px=mini]{width:clamp(85px,16dvh,126px);aspect-ratio:1;display:block}
   #pixelDialog .px-stage{flex:1;display:grid;place-items:center;min-height:0;min-width:0;overflow:hidden}
   #pixelDialog [data-px=canvas]{display:block;cursor:crosshair;touch-action:none;outline-offset:2px}
   #pixelDialog .px-hint{font-size:12px;color:#576b72}
   #pixelDialog .px-left .px-hint{text-align:center;padding:0 8px 12px}
   #pixelDialog [data-px=size]{height:32px}
   #pixelDialog .px-push{margin-left:auto}
   @media(max-width:720px){
    #pixelDialog .px-body{display:flex;flex-direction:column;min-height:auto}
    #pixelDialog .px-stage{flex:none;height:min(81vw,55dvh)}
    #pixelDialog .px-right{display:grid;grid-template-columns:1fr 1fr;gap:11px;overflow:visible;border-left:none;border-top:1px solid #dee4e2}
    #pixelDialog .px-preview,#pixelDialog .px-rule,#pixelDialog [data-px=units]{display:none}
    #pixelDialog .px-tools-parent{grid-column:1/-1}
    #pixelDialog .px-bar{padding:6px;gap:4px}
    #pixelDialog .px-foot{position:sticky;bottom:0;background:white}
   }
  </style>
  <div class="px-head"><span data-px="char"></span><h2 id="pixelTitle">Pixel grid</h2>
    <button type="button" data-px="close" class="px-icon px-push" aria-label="Close"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg></button>
  </div>
  <div class="px-body">
    <div class="px-left">
      <div class="px-bar">
        <label for="px-grid-size">Grid size</label>
        <select data-px="size" id="px-grid-size" title="Resize the drawing to this grid. Undo to restore the previous version."></select>
        <button type="button" class="bordered" data-px="scan" title="Read one painted worksheet box at the selected grid size">Scan grid</button>
        <button type="button" class="px-icon px-push" data-px="undo" aria-label="Undo" title="Undo (Ctrl+Z)"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="M9 5 4 10l5 5M5 10h9q6 0 6 6v3"/></svg></button>
        <button type="button" class="px-icon" data-px="redo" aria-label="Redo" title="Redo (Ctrl+Y)"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="M15 5l5 5-5 5m4-5h-9q-6 0-6 6v3"/></svg></button>
        <button type="button" data-px="clear">Clear</button>
      </div>
      <div class="px-stage" data-px="stage"><canvas data-px="canvas" tabindex="0" aria-label="Pixel drawing area. Drag to paint. Right-click to erase."></canvas></div>
      <div class="px-hint" data-px="hint">Drag to paint. Right-click to erase. Arrow keys move the drawing.</div>
    </div>
    <div class="px-right">
      <div class="px-tools-parent">
        <h3>Cell fill</h3>
        <div class="px-tools" data-px="tools"></div>
        <small data-px="toolName"></small>
      </div>
      <div class="px-ink">
        <h3 id="px-ink-label">Ink opacity</h3>
        <div class="px-levels" data-px="levels" role="group" aria-labelledby="px-ink-label"></div>
        <label title="Show how the glyph looks in apps without color font support. Your ink levels are preserved."><input type="checkbox" data-px="mono">Preview solid fallback</label>
      </div>
      <div class="px-rule"></div>
      <label><input type="checkbox" data-px="diagonals" checked>45° diagonals</label>
      <label><input type="checkbox" data-px="lines" checked>Writing guides</label>
      <label><input type="checkbox" data-px="sample" checked>Letter sample</label>
      <div class="px-rule"></div>
      <div class="px-preview">
        <canvas data-px="mini" width="256" height="256" aria-label="Ink preview"></canvas>
        <small data-px="dimensions"></small>
      </div>
      <small data-px="units"></small>
    </div>
  </div>
  <div class="px-foot"><span class="px-hint" data-px="summary"></span><button type="button" data-px="cancel" class="px-push">Cancel</button><button class="primary" type="button" data-px="apply">Use glyph</button></div>`;
  const ui = Object.fromEntries(Array.from(dialog.querySelectorAll('[data-px]'), el=>[el.dataset.px,el]));
  sizes.forEach(size=>ui.size.add(new Option(size+' × '+size,size)));
  const ctx = ui.canvas.getContext('2d');
  const mini = ui.mini.getContext('2d');
  const names = ['Eraser','Square','Upper left half','Upper right half','Lower right half','Lower left half'];
  const undo = [], redo = [], tools = [];
  let char, accept, guides, n, cells, opacity, brush, geom, hover, drag, drawing, level=100;
  const grid=window.mountGridTools(ui,draw,resize,()=>{hover=null});
  function setLevel(a){
    level=a;
    for(const b of ui.levels.children)b.setAttribute('aria-pressed',String(+b.dataset.ink===level));
  }
  for(const a of GFMInk.levels){
    const b=document.createElement('button');
    b.type='button';b.dataset.ink=a;b.textContent=a+'%';b.title='Paint at '+a+'% opacity';
    b.style.setProperty('--ink-alpha',a/100);
    b.onclick=()=>{setLevel(a);ui.mono.checked=false;if(!brush)choose(1);update()};
    ui.levels.append(b);
  }
  ui.mono.onchange=update;
  for (const t of [1,2,3,4,5,0]) {
    const b = tools[t] = document.createElement('button');
    b.type = 'button';
    b.title = names[t]+' ('+(t||'E')+')';
    b.setAttribute('aria-label', names[t]);
    const shape = t ? '<polygon points="'+shapes[t].map(([x,y])=>[x*14+2,y*14+2].join(',')).join(' ')+'" fill="currentColor"/>' :
      '<path d="M2 11l9-9 5 5-9 9H6l-4-4zM6 7l5 5M6 16h10" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>';
    b.innerHTML = '<svg width="17" height="17" viewBox="0 0 18 18" aria-hidden="true">'+shape+'</svg>';
    b.onclick = ()=>choose(t);
    ui.tools.append(b);
  }
  function choose(t){
    brush = t;
    tools.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===t)));
    ui.toolName.textContent = names[t]+' · '+(t||'E');
    draw();
  }
  function metrics(n,g){
    const {top,base,body,bottom} = g;
    const span = top-bottom, unit = Math.max(1,Math.round(span/n));
    const baseline = clamp(Math.round(n*(top-base)/span),1,n);
    const bodyRow = clamp(Math.round(n*(top-body)/span),0,baseline-1);
    return {unit,baseline,bodyRow};
  }
  function polygon(c, t, x, y, s){
    c.beginPath();
    for(const [dx,dy] of shapes[t]) c.lineTo((x+dx)*s,(y+dy)*s);
    c.closePath(); c.fill();
  }
  function draw(){
    if(!geom || !dialog.open) return;
    const {s,x,y,w,h} = geom, side = n*s;
    const {baseline,bodyRow}=metrics(n,guides);
    ctx.clearRect(0,0,w,h);
    ctx.save();ctx.translate(x,y);
    ctx.fillStyle='white';ctx.fillRect(0,0,side,side);
    if (ui.sample.checked&&!grid.sample(ctx,side,s,baseline,bodyRow)) {
      ctx.save();
      ctx.font='300px GFMReference,Sylfaen, "Segoe UI", sans-serif';
      ctx.globalAlpha=grid.opacity();
      ctx.fillStyle='#143c33';
      const m=ctx.measureText(char), width=m.actualBoundingBoxLeft+m.actualBoundingBoxRight, height=m.actualBoundingBoxAscent+m.actualBoundingBoxDescent;
      const bodyHeight=ctx.measureText('ა').actualBoundingBoxAscent||167;
      const factor=Math.min((side-2*s)/Math.max(width,1), (baseline-bodyRow)*s/bodyHeight, (side-s)/Math.max(height,1));
      const textY=clamp(baseline*s, m.actualBoundingBoxAscent*factor,side-m.actualBoundingBoxDescent*factor);
      ctx.translate((side-width*factor)/2+m.actualBoundingBoxLeft*factor,textY);
      ctx.scale(factor,factor);ctx.fillText(char,0,0);
      ctx.restore();
    }
    if (ui.diagonals.checked) {
      ctx.beginPath();ctx.setLineDash([2,3]);ctx.strokeStyle='#dce5e3';ctx.lineWidth=.85;
      for(let row=0;row<n;row++) for(let col=0;col<n;col++){
        ctx.moveTo(col*s,row*s);ctx.lineTo((col+1)*s,(row+1)*s);
        ctx.moveTo(col*s,(row+1)*s);ctx.lineTo((col+1)*s,row*s);
      }
      ctx.stroke();ctx.setLineDash([]);
    }
    ctx.fillStyle=ink;
    cells.forEach((t,i)=>{
      if(!t)return;
      ctx.globalAlpha=ui.mono.checked?1:opacity[i]/100;
      polygon(ctx,t,i%n,Math.floor(i/n),s)
    });
    ctx.globalAlpha=1;
    for(let i=0;i<=n;i++) {
      ctx.beginPath();ctx.strokeStyle=i%4?'rgba(126,152,145,.36)':'rgba(113,143,137,.57)';
      const p=i*s+.5;
      ctx.lineWidth=1;ctx.moveTo(p,0);ctx.lineTo(p,side);
      ctx.moveTo(0,p);ctx.lineTo(side,p);ctx.stroke();
    }
    if(ui.lines.checked) {
      ctx.font='11px "Segoe UI",sans-serif';ctx.textAlign='right';ctx.textBaseline='middle';
      for(const [row,label,color] of [[bodyRow,'Body','#65847e'],[baseline,'Base',green]]) {
        ctx.strokeStyle=ctx.fillStyle=color;
        const lineY=row*s+.5;
        ctx.beginPath();ctx.moveTo(-4,lineY);ctx.lineTo(side+4,lineY);ctx.stroke();
        ctx.fillText(label,-8,lineY);
      }
    }
    if (hover&&!drag) {
      const [cx,cy]=hover;
      ctx.fillStyle=brush?'#178f706b':'#ef756370';
      ctx.globalAlpha=brush&&!ui.mono.checked?level/100:1;
      polygon(ctx,brush||1,cx,cy,s);
      ctx.globalAlpha=1;
      ctx.strokeStyle=brush?green:'#a94536';ctx.lineWidth=1.5;
      ctx.strokeRect(cx*s+.5,cy*s+.5,s-1,s-1);
    }
    ctx.restore();
  }
  function resize(){
    if(!dialog.open)return;
    const w=ui.stage.clientWidth,h=ui.stage.clientHeight;
    const s=Math.max(1,Math.floor(Math.min(w-90,h-18)/n));
    const ratio=Math.min(3,window.devicePixelRatio||1);
    ui.canvas.width=Math.round(w*ratio);ui.canvas.height=Math.round(h*ratio);
    ui.canvas.style.width=w+'px';ui.canvas.style.height=h+'px';
    ctx.setTransform(ratio,0,0,ratio,0,0);
    geom={w,h,s,x:Math.floor((w-n*s)/2),y:Math.floor((h-n*s)/2)};
    grid.zoom(geom,n);
    draw();
  }
  new ResizeObserver(resize).observe(ui.stage);
  function update(){
    drawing=outline(n,cells);
    mini.clearRect(0,0,256,256);
    if(drawing){
      mini.save();
      mini.scale(256/n,256/n);mini.translate(drawing.left,drawing.top);
      mini.fillStyle=ink;
      GFMInk.draw(mini,ui.mono.checked?null:GFMInk.split({size:n,cells,opacity},drawing),drawing.d);
      mini.restore();
    }
    ui.undo.disabled=!undo.length;ui.redo.disabled=!redo.length;
    ui.clear.disabled=ui.apply.disabled=!drawing;
    ui.dimensions.textContent=drawing?drawing.width+' × '+drawing.height+' cells':'Ink preview';
    ui.units.textContent=metrics(n,guides).unit+' font units per cell. One cell of spacing on each side.';
    ui.summary.textContent=ui.mono.checked?'Solid preview · Ink levels preserved':!drawing?'Paint a cell to start.':
      GFMInk.shaded({cells,opacity})?'Opacity layers + solid fallback':'Vector outline · '+n+' × '+n+' grid';
    ui.size.value=n;
    draw();
  }
  const state=()=>({size:n,cells:cells.slice(),opacity:opacity.slice()});
  function save(){
    undo.push(state());if(undo.length>100)undo.shift();
    redo.length=0;
  }
  function move(from,to){
    if(!from.length||drag)return;
    to.push(state());
    const item=from.pop();
    n=item.size;cells=item.cells;opacity=item.opacity;
    resize();update();
  }
  ui.undo.onclick=()=>move(undo,redo);ui.redo.onclick=()=>move(redo,undo);
  ui.clear.onclick=()=>{save();cells.fill(0);opacity.fill(100);update()};
  for(const key of ['sample','diagonals','lines'])ui[key].onchange=draw;
  function inside(t,x,y){
    return t===1||t===2&&x+y<1||t===3&&x>y||t===4&&x+y>1||t===5&&x<y;
  }
  // Refit each destination cell to the polygon with the smallest mismatch.
  // Off-centre probes avoid sampling exactly on diagonal boundaries.
  function resample(size){
    const output=Array(size*size).fill(0);
    const tones=Array(size*size).fill(100);
    const samples=[];
    for(let j=0;j<6;j++)for(let i=0;i<6;i++)samples.push([(i+.28)/6,(j+.54)/6]);
    const masks=shapes.map((s,t)=>samples.map(([x,y])=>inside(t,x,y)));
    let hasInk=false;
    for(let index=0;index<output.length;index++){
      let sum=0,painted=0;
      const pixels=samples.map(([x,y])=>{
        const fx=(index%size+x)*n/size,fy=(Math.floor(index/size)+y)*n/size;
        const id=Math.floor(fy)*n+Math.floor(fx);
        const hit=inside(cells[id],fx%1,fy%1);
        if(hit){painted++;sum+=opacity[id]}
        return hit;
      });
      let best=Infinity;
      masks.forEach((mask,t)=>{
        const error=mask.reduce((count,v,i)=>count+(v!==pixels[i]),0);
        if(error<best){best=error;output[index]=t}
      });
      if(output[index]){hasInk=true;tones[index]=25*Math.round(sum/painted/25)}
    }
    if(!hasInk&&drawing){
      cells.forEach((t,i)=>{
        if(!t)return;
        const y=Math.floor((Math.floor(i/n)+.5)*size/n),x=Math.floor((i%n+.5)*size/n);
        output[x+y*size]=t;tones[x+y*size]=opacity[i];
      });
    }
    opacity=tones;return output;
  }
  ui.size.onchange=()=>{
    const size=+ui.size.value;
    if(!sizes.includes(size)||size===n)return;
    save();
    cells=resample(size);n=size;hover=null;
    resize();update();
    if(drawing)ui.summary.textContent='Drawing resized. Undo restores the previous grid.';
  };
  function nudge(dx,dy){
    if(!drawing||drag)return;
    const {left,top,width,height}=drawing;
    if(left+dx<0||top+dy<0||left+width+dx>n||top+height+dy>n)return;
    save();
    const shifted=Array(cells.length).fill(0);
    const tones=Array(cells.length).fill(100);
    cells.forEach((v,i)=>{if(v){const at=i+dx+dy*n;shifted[at]=v;tones[at]=opacity[i]}});
    cells=shifted;opacity=tones;update();
  }
  function getCell(e){
    const {x,y,s}=geom, r=ui.canvas.getBoundingClientRect();
    const col=Math.floor((e.clientX-r.left-x)/s),row=Math.floor((e.clientY-r.top-y)/s);
    return col>=0&&row>=0&&col<n&&row<n?[col,row]:null;
  }
  function paint(point){
    if(!point){drag.last=null;return}
    const [x,y]=point,[a,b]=drag.last||point;
    const steps=Math.max(1,Math.abs(x-a),Math.abs(y-b));
    let changed=false;
    for(let i=0;i<=steps;i++){
      const id=Math.round(a+(x-a)*i/steps)+Math.round(b+(y-b)*i/steps)*n;
      if(cells[id]===drag.tool&&opacity[id]===drag.level)continue;
      if(!drag.changed){save();drag.changed=true}
      cells[id]=drag.tool;opacity[id]=drag.level;changed=true;
    }
    drag.last=point;
    if(changed)update();
  }
  ui.canvas.oncontextmenu=e=>e.preventDefault();
  ui.canvas.onpointerdown=e=>{
    if(grid.panning())return;
    if(drag||![0,2,5].includes(e.button))return;
    const at=getCell(e);if(!at)return;
    ui.canvas.focus({preventScroll:true});ui.canvas.setPointerCapture(e.pointerId);
    drag={pointer:e.pointerId,tool:e.button?0:brush,level:e.button||!brush?100:level};hover=null;
    paint(at);draw();
  };
  ui.canvas.onpointermove=e=>{
    if(grid.panning())return;
    const at=getCell(e);
    if(drag){if(e.pointerId===drag.pointer)paint(at);return}
    if(hover?.[0]===at?.[0]&&hover?.[1]===at?.[1])return;
    hover=at;draw();
  };
  ui.canvas.onpointerleave=()=>{hover=null;draw()};
  ui.canvas.onlostpointercapture=()=>{drag=null;draw()};
  dialog.onkeydown=e=>{
    e.stopPropagation();
    if(e.target.matches('select,input[type=range]'))return;
    if(drag)return;
    const key=e.key.toLowerCase();
    if(e.ctrlKey||e.metaKey){
      if(['z','y'].includes(key)){
        e.preventDefault();
        (key==='y'||e.shiftKey?ui.redo:ui.undo).click();
      }
      return;
    }
    if(key==='e'||/^[1-5]$/.test(key)){e.preventDefault();choose(key==='e'?0:+key)}
    const shift={arrowleft:[-1,0],arrowright:[1,0],arrowup:[0,-1],arrowdown:[0,1]}[key];
    if(shift&&e.target!==ui.size){e.preventDefault();nudge(...shift)}
  };
  // Compare the interior of each cell with six fill templates. Ignore light
  // guide marks and leave a margin to tolerate small crop and pen errors.
  function readCells(crop,n,threshold=155){
    const pitch=16,side=n*pitch;
    const image=document.createElement('canvas');
    image.width=image.height=side;
    const context=image.getContext('2d');
    context.imageSmoothingQuality='high';
    context.drawImage(crop,0,0,side,side);
    const data=context.getImageData(0,0,side,side).data;
    const result=Array.from({length:n*n},(_,i)=>{
      const offsets=[0,0,0,0,0,0];
      const col=i%n,row=Math.floor(i/n);
      for(let y=2;y<14;y++)for(let x=2;x<14;x++){
        const p=4*((row*pitch+y)*side+col*pitch+x);
        const tone=.299*data[p]+.587*data[p+1]+.114*data[p+2];
        const ink=clamp((threshold+22-tone)/44,0,1);
        const up=x+y<15,right=x>y;
        const fill=[false,true,up,right,!up,!right];
        for(let t=0;t<6;t++)offsets[t]+=fill[t]?1-ink:ink;
      }
      return offsets.indexOf(Math.min(...offsets))
    });
    return result
  }
  function readSheet(crop){
    const result=readCells(crop,n);
    if(!result.some(Boolean)){
      ui.summary.textContent='No dark cells found. Try a scan with stronger contrast.';
      return
    }
    save();cells=result;opacity.fill(100);update();
    ui.summary.textContent='Check the imported cells. Undo restores the previous grid.';
  }
  ui.scan.onclick=()=>window.pickCrop(char,readSheet,null,n);
  ui.cancel.onclick=ui.close.onclick=()=>dialog.close();
  function buildPixelGlyph(drawing,guides,pixels){
    const {width,height,d,top}=drawing;
    const {unit,baseline}=metrics(pixels.size,guides);
    const raster=document.createElement('canvas');
    const scale=32;
    raster.width=(width+2)*scale;raster.height=(height+2)*scale;
    const c=raster.getContext('2d');
    c.fillStyle='white';c.fillRect(0,0,raster.width,raster.height);
    c.scale(scale,scale);c.translate(1,1);c.fillStyle='#000';GFMInk.draw(c,GFMInk.split(pixels,drawing),d);
    const w=width*unit,h=height*unit;
    const result={
      pixels,
      width,height,d,crop:raster.toDataURL(),
      w,h,x:unit+w/2,y:guides.base+(baseline-top)*unit-h/2,
      angle:0,advance:w+2*unit
    };
    return result
  }
  window.gridFromScan=(crop,size,guides,threshold)=>{
    const cells=readCells(crop,size,threshold),drawing=outline(size,cells);
    return drawing?buildPixelGlyph(drawing,guides,{size,cells,diagonals:true}):null
  };
  ui.apply.onclick=()=>{
    if(!drawing)return;
    const pixels={...state(),diagonals:ui.diagonals.checked};
    if(!GFMInk.shaded(pixels))delete pixels.opacity;
    const result=buildPixelGlyph(drawing,guides,pixels);
    dialog.close();accept(result);
  };
  window.openPixels=(letter,prior,callback,writingGuides)=>{
    if(!dialog.isConnected)document.body.append(dialog);
    char=letter;accept=callback;guides=writingGuides||{top:750,body:450,base:0,bottom:-250};
    ui.char.textContent=char;
    const valid=prior&&sizes.includes(prior.size)&&Array.isArray(prior.cells)&&prior.cells.length===prior.size**2&&prior.cells.every(v=>Number.isInteger(v)&&v>=0&&v<6);
    n=valid?prior.size:Number(ui.size.value||16);
    if(!valid&&!dialog.dataset.opened)n=16;
    cells=valid?prior.cells.slice():Array(n*n).fill(0);
    opacity=valid&&prior.opacity&&GFMInk.valid(prior)?prior.opacity.slice():Array(n*n).fill(100);
    setLevel(100);ui.mono.checked=false;
    ui.diagonals.checked=prior?.diagonals??ui.diagonals.checked;
    undo.length=redo.length=0;hover=drag=null;geom=null;
    dialog.dataset.opened='1';
    grid.reset(char);
    choose(1);
    if(!dialog.open)dialog.showModal();
    resize();update();ui.canvas.focus({preventScroll:true});
    document.fonts.ready.then(draw);
  };
})();
