(function worksheet(){
  'use strict';
  const family='"GFMReference", Sylfaen, "Segoe UI", "Noto Sans Georgian", sans-serif';
  const mainScripts=['Mkhedruli','Asomtavruli','Nuskhuri'];
  const sizes={
    small:[5,7,'Compact · 35 per page'],
    medium:[4,5,'Medium · 20 per page'],
    large:[3,4,'Large · 12 per page'],
    xl:[2,3,'Extra large · 6 per page']
  };
  const root=document.createElement('dialog');
  root.id='wsDialog';
  root.setAttribute('aria-labelledby','wsTitle');
  root.innerHTML=`
    <div class="wsHeader">
      <h2 id="wsTitle">Print worksheet</h2>
      <button data-ws="close" aria-label="Close worksheet settings"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 5l14 14M19 5 5 19"/></svg></button>
    </div>
    <div class="wsLayout">
      <div class="wsControls">
        <div class="wsMode" role="group" aria-label="Worksheet style">
          <button data-ws="pen" aria-pressed="true"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 15 16 3l5 5L9 20l-6 1zM13 6l5 5M4 15l5 5"/></svg>Handwriting</button>
          <button data-ws="pixel" aria-pressed="false"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3h18v18H3zM9 3v18m6-18v18M3 9h18M3 15h18"/><path fill="currentColor" d="M9 9h6v6H9z"/></svg>Pixel grid</button>
        </div>
        <label>Script<select data-ws="script"></select></label>
        <div class="wsRow">
          <label>Characters<select data-ws="range">
            <option value="all">Complete set</option>
            <option value="one">One character</option>
            <option value="sequence">My selection</option>
            <option value="blank">Blank practice</option>
          </select></label>
          <label>Passes<select data-ws="repeat"></select></label>
        </div>
        <div class="wsRow" data-ws="passSettings">
          <label>Grouping<select data-ws="order"><option value="pages">By pass</option><option value="letters">By letter</option></select></label>
          <label>Start at pass<select data-ws="first"></select></label>
        </div>
        <label data-ws="oneWrap" hidden>Character<select data-ws="one"></select></label>
        <label data-ws="seqWrap" hidden>Type or paste your characters<input type="text" maxlength="96" data-ws="sequence" autocomplete="off" spellcheck="false"></label>
        <label>Samples<select data-ws="samples">
          <option value="small">Small reference letters</option>
          <option value="trace">Small letters + pale tracing samples</option>
          <option value="none">Unicode labels only</option>
        </select></label>
        <div data-ws="pixelSettings" hidden>
          <label>Grid resolution<select data-ws="resolution"></select></label>
          <label>Grid lines<select data-ws="pattern">
            <option value="square">Squares only</option>
            <option value="slash">Squares + 45° dashed diagonals</option>
            <option value="cross" selected>Squares + 45° dashed crosses</option>
          </select></label>
        </div>
        <label>Box size<select data-ws="size"></select></label>
        <label class="wsToggle"><input data-ws="guides" type="checkbox" checked>Show project writing guides</label>
        <div class="wsNote"><span data-ws="hint"></span><span data-ws="scanTip"></span></div>
      </div>
      <div class="wsPreview">
        <div class="wsViewport" data-ws="viewport"><div data-ws="sheet"></div></div>
        <div class="wsPages">
          <button data-ws="previous" aria-label="Previous page">‹</button>
          <span data-ws="pageText" aria-live="polite"></span>
          <button data-ws="next" aria-label="Next page">›</button>
          <button data-ws="zoom" aria-pressed="false" title="Zoom preview">Zoom in</button>
        </div>
      </div>
    </div>
    <div class="wsFooter">
      <span data-ws="summary"></span>
      <button data-ws="cancel">Cancel</button>
      <button class="primary" data-ws="print"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M6 9V3h12v6M6 17H3V9h18v8h-3M6 14h12v7H6ZM16 11h2"/></svg>Print</button>
    </div>`;
  const style=document.createElement('style');
  style.textContent=`
   #wsDialog{padding:0;width:min(1010px,96vw);height:min(815px,95dvh);max-height:none;max-width:none;overflow:hidden}
   #wsDialog[open]{display:flex;flex-direction:column}
   #wsDialog .wsHeader,#wsDialog .wsFooter{display:flex;align-items:center;gap:9px;flex-shrink:0;padding:13px 21px}
   #wsDialog .wsHeader{border-bottom:1px solid var(--line);justify-content:space-between}
   #wsDialog .wsFooter{border-top:1px solid var(--line)}
   #wsDialog .wsFooter span{margin-right:auto;font-size:13px;color:#53676c}
   #wsDialog .wsLayout{display:grid;grid-template-columns:334px auto;min-height:0;flex:1}
   #wsDialog .wsControls{padding:20px;overflow-y:auto;scrollbar-width:thin;border-right:1px solid var(--line)}
   #wsDialog .wsRow{display:grid;grid-template-columns:1.3fr 1fr;gap:12px}
   #wsDialog .wsMode{border-radius:9px;background:#eff3f1;display:flex;padding:4px;gap:2px;margin-bottom:5px}
   #wsDialog .wsMode button{flex:1;color:#576a6a;font-size:13px}
   #wsDialog .wsMode button[aria-pressed=true]{box-shadow:0 1px 4px #1b33311c;background:#fff;color:var(--green)}
   #wsDialog label{display:flex;flex-direction:column;gap:6px;font-weight:600;font-size:13px;color:#35464d;margin-top:14px;min-width:0}
   #wsDialog select,#wsDialog input[type=text]{width:100%;min-width:0;height:36px;color:var(--ink);font-weight:400}
   #wsDialog [data-ws=script],#wsDialog [data-ws=one],#wsDialog input[type=text]{font-family:"Segoe UI",${family}}
   #wsDialog input[type=text]{padding:6px 9px;font-size:16px}
   #wsDialog select:disabled{opacity:.5}
   #wsDialog label.wsToggle{flex-direction:row;align-items:center;font-weight:500;cursor:pointer}
   #wsDialog input[type=checkbox]{accent-color:var(--green);width:16px;height:16px;margin:0 3px 0 0}
   #wsDialog .wsNote{margin-top:15px;padding:12px 14px;border-radius:8px;background:#f1f6f3;color:#4d6660;font-size:12px;line-height:1.55}
   #wsDialog [data-ws=scanTip]{display:block;margin-top:6px;font-weight:600;color:#28614f}
   #wsDialog .wsPreview{background:#eef2f1;display:flex;flex-direction:column;min-height:0;min-width:0}
   #wsDialog .wsViewport{flex:1;overflow:auto;padding:16px;display:flex;scrollbar-width:thin}
   #wsDialog [data-ws=sheet]{margin:auto;flex:none;cursor:zoom-in}
   #wsDialog .wsViewport svg{display:block;width:100%;height:auto;background:white;box-shadow:0 4px 16px #26383512,0 0 0 1px #2538390a}
   #wsDialog .wsPages{display:flex;align-items:center;justify-content:center;gap:8px;padding:0 0 10px;position:relative;font-size:12px;color:#50615f}
   #wsDialog .wsPages button{background:#fff;border:1px solid #d9e1dc;height:29px;min-width:30px;padding:0 7px;font-size:19px;font-weight:400}
   #wsDialog .wsPages button:hover{background:#f6fbf9}
   #wsDialog .wsPages button[data-ws=zoom]{position:absolute;right:16px;font-size:12px;font-weight:550}
   #wsDialog .wsPages span{min-width:72px;text-align:center;font-variant-numeric:tabular-nums}
   @media(max-height:760px){#wsDialog .wsControls{padding:13px 17px}#wsDialog label{margin-top:9px;gap:4px}#wsDialog select{height:32px}#wsDialog .wsHeader,#wsDialog .wsFooter{padding:8px 16px}}
   @media(max-width:780px){#wsDialog .wsLayout{grid-template-columns:285px auto}#wsDialog .wsControls{padding:12px}#wsDialog .wsMode button{font-size:12px;padding:0 5px}#wsDialog .wsPages button[data-ws=zoom]{position:static}}
   @page{size:A4 portrait;margin:0}
   #printPages{display:none}
   @media print{
     html,body{width:210mm!important;height:auto!important;max-width:none!important;overflow:visible!important;min-width:0!important;padding:0!important;margin:0!important}
     body>:not(#printPages),dialog::backdrop{display:none!important;background:none!important}
     #printPages{display:block!important;print-color-adjust:exact;-webkit-print-color-adjust:exact}
     #printPages>svg{display:block;width:210mm;height:296.8mm;break-after:page;break-inside:avoid}
     #printPages>svg:last-child{break-after:auto}
   }`;
  document.head.append(style);
  document.body.append(root);
  const ui=Object.fromEntries([...root.querySelectorAll('[data-ws]')].map(el=>[el.dataset.ws,el]));
  const gridLabels={8:'Block letters',12:'Bold shapes',16:'Classic pixels',24:'Fine details',32:'Intricate forms',48:'High detail',64:'Finest grid'};
  for(const n of GFMGridSizes)ui.resolution.add(new Option(n+' × '+n+' · '+gridLabels[n],n,n===16,n===16));
  const printPages=document.getElementById('printPages');
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
  const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  const fmt=n=>+n.toFixed(3);
  const code=ch=>'U+'+ch.codePointAt(0).toString(16).toUpperCase().padStart(4,'0');
  let data,mode='pen',zoomed=false,page=0,plan=[],stamp,printing=false;
  function letters(key){
    return key==='Custom'?data.custom:[...data.sets[key]]
  }
  function switchScript(){
    const key=ui.script.value;
    const list=key==='three'?[]:letters(key);
    ui.one.replaceChildren(...list.map(ch=>new Option(ch+'    '+code(ch),ch)));
    ui.one.value=list.includes(data.selected)?data.selected:list[0]||'';
    if(key==='three')ui.range.value='all';
    ui.range.disabled=key==='three';
    ui.sequence.value=ui.one.value;
  }
  function switchMode(next){
    mode=next;
    const pixel=next==='pixel',n=+ui.resolution.value;
    ui.pen.setAttribute('aria-pressed',String(!pixel));
    ui.pixel.setAttribute('aria-pressed',String(pixel));
    ui.pixelSettings.hidden=!pixel;
    ui.size.replaceChildren(...Object.entries(sizes)
      .filter(([k])=>!pixel||k!=='small'&&!(n>16&&k==='medium'))
      .map(([k,v])=>new Option(v[2],k)));
    ui.size.value=!pixel?'small':n<=12?'medium':n<=24?'large':'xl';
  }
  function buildPlan(){
    const list=[];
    const pixel=mode==='pixel',size=+ui.resolution.value,blank=ui.range.value==='blank';
    const [cols,rows]=sizes[ui.size.value],count=rows*cols;
    const scripts=ui.script.value==='three'?mainScripts:[ui.script.value];
    for(const script of scripts){
      const seq=ui.range.value==='one'?[ui.one.value]:
        ui.range.value==='sequence'?[...ui.sequence.value].filter(ch=>!/\s/u.test(ch)):
        blank?Array(count).fill(''):letters(script);
      const repeat=blank?1:+ui.repeat.value;
      const first=blank?1:+ui.first.value;
      const pages=(items,start,n)=>{
        for(let i=0;i<items.length;i+=count){
          list.push({script,pixel,size,cols,rows,repeat:n,start,items:items.slice(i,i+count),
            samples:ui.samples.value,pattern:ui.pattern.value,showGuides:ui.guides.checked})
        }
      };
      if(ui.order.value==='pages'){
        for(let index=first;index<first+repeat;index++)pages(seq.map(ch=>({ch,index})),index,1)
      }else pages(seq.flatMap(ch=>Array.from({length:repeat},(_,i)=>({ch,index:first+i}))),first,repeat)
    }
    return list
  }
  function grid(p,w,h){
    const {pixel,size:n,showGuides,pattern}=p;
    const guides=data.guides;
    const position=y=>{
      const fraction=(guides.top-y)/(guides.top-guides.bottom);
      return fmt((pixel?Math.round(fraction*n)/n:fraction)*h)
    };
    let out=`<rect width="${fmt(w)}" height="${fmt(h)}" fill="none" stroke="#b8c9c9" stroke-width=".22"/>`;
    if(pixel){
      let gridLines='',diag='';
      for(let i=1;i<n;i++){
        const at=fmt(w*i/n);
        gridLines+=`M${at} 0V${fmt(h)}M0 ${at}H${fmt(w)}`
      }
      out+=`<path d="${gridLines}" stroke="#c0d0d3" stroke-width=".17" fill="none"/>`;
      if(pattern!=='square'){
        for(let i=1-n;i<n;i++){
          const a=fmt(Math.max(0,i)*w/n),b=fmt(Math.max(0,-i)*w/n);
          const len=fmt(w*(n-Math.abs(i))/n);
          diag+=`M${a} ${fmt(h-b)}l${len} ${-len}`;
          if(pattern==='cross')diag+=`M${a} ${b}l${len} ${len}`
        }
        const dash=w/n*Math.SQRT2/(n>16?4:8);
        out+=`<path d="${diag}" stroke="#d0dfe2" stroke-width=".15" stroke-dasharray="${dash} ${dash}" stroke-dashoffset="${dash/2}" fill="none"/>`
      }
    }
    if(showGuides){
      const b=position(guides.body),a=position(guides.base);
      out+=`<path d="M0 ${b}H${fmt(w)}" stroke="#a6c6c6" stroke-width=".22" stroke-dasharray="1 .7"/>
         <path d="M0 ${a}H${fmt(w)}" stroke="#94bfba" stroke-width=".28"/>`
    }
    return out
  }
  function sample(ch,w,h,n){
    // Match the baseline, retaining each example's natural ascenders and descenders.
    const g=data.guides;
    const ratio=(g.top-g.base)/(g.top-g.bottom);
    const baseline=h*(n?Math.round(ratio*n)/n:ratio);
    ctx.font='300px '+family;
    const m=ctx.measureText(ch);
    const aw=m.actualBoundingBoxLeft+m.actualBoundingBoxRight;
    const factor=.94*Math.min(w/Math.max(aw,1),baseline/Math.max(m.actualBoundingBoxAscent,1),
        (h-baseline)/Math.max(m.actualBoundingBoxDescent,1),h/290);
    const x=(w-aw*factor)/2+m.actualBoundingBoxLeft*factor;
    return `<text x="${fmt(x)}" y="${fmt(baseline)}" fill="#d0dcdd" font-size="${fmt(300*factor)}">${esc(ch)}</text>`
  }
  // Boxes are measured in millimetres from the top left of the A4 sheet.
  // Share the same geometry with the importer and older unmarked printouts.
  function frames(cols,rows,pixel){
    const gap=2.7,cellW=(187-(cols-1)*gap)/cols,cellH=(250-(rows-1)*gap)/rows;
    const head=rows>5?6.8:8,areaH=cellH-head;
    const w=pixel?Math.min(cellW,areaH):cellW,h=pixel?w:areaH;
    return Array.from({length:cols*rows},(_,i)=>({
      x:fmt(11.5+i%cols*(cellW+gap)+(cellW-w)/2),
      y:fmt(27+Math.floor(i/cols)*(cellH+gap)+head+(areaH-h)/2),
      w:fmt(w),h:fmt(h)
    }))
  }
  window.sheetBoxes=({cols,rows,pixel})=>frames(cols,rows,pixel);
  function registration(p){
    // Vector targets stay sharp on paper. Merge horizontal runs of black
    // cells so the printer doesn't leave fine seams between adjacent bits.
    const bits=window.encodeSheet(p,data.guides);
    let path='';
    for(let row=0;row<8;row++){
      const start=row*120;
      for(let x=0;x<120;){
        if(!bits[start+x]){x++;continue}
        const left=x++;
        while(x<120&&bits[start+x])x++;
        path+='M'+left+' '+row+'H'+x+'v1H'+left+'Z'
      }
    }
    const targets=[[11,11],[199,11],[199,286],[11,286]].map(([x,y])=>
      '<g transform="translate('+x+' '+y+')"><circle r="3"/><circle r="2" fill="#fff"/><circle r="1"/></g>'
    ).join('');
    return '<g fill="#000" aria-label="Alignment targets and page code">'+targets+
      '<path transform="translate(21 278.5) scale(1.4)" d="'+path+'"/></g>'
  }
  function sheet(p,idx,total,prefix){
    const {script,items,pixel,size,cols,rows,repeat,samples,pattern}=p;
    const title=[...data.name].length>26?[...data.name].slice(0,25).join('')+'…':data.name;
    const cells=frames(cols,rows,pixel),{w,h}=cells[0];
    const style=pixel?size+' × '+size+' pixels  ·  '+({square:'Squares',slash:'45° diagonals',cross:'45° crosses'})[pattern]:'Handwriting';
    const id=prefix+idx;
    let svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 210 297" aria-label="Worksheet page ${idx+1}" font-family="Segoe UI, sans-serif" fill="#1b3f37">
      <defs><g id="${id}">${grid(p,w,h)}</g></defs>
      ${registration(p)}
      <text x="17" y="12.4" font-size="3.6" font-weight="700">GFM</text>
      <text x="28.5" y="12.4" font-size="3.4" fill="#617372" font-family='Segoe UI, ${family}'>${esc(title)}</text>
      <text x="171" y="12.4" font-size="3.1" fill="#617372" text-anchor="end">Use dark ink · Scan the whole page</text>
      <text x="193" y="12.4" font-size="3.4" fill="#617372" text-anchor="end">${idx+1} / ${total}</text>
      <text x="11.5" y="22.2" font-size="5.7" font-weight="650">${esc(script)}</text>
      <text x="198.5" y="22.2" font-size="3.6" text-anchor="end">${style}${items[0]?.ch?' · '+(repeat===1?'Pass '+p.start:'Passes '+p.start+'–'+(p.start+repeat-1)):''}</text>
      <path d="M11.5 25.5H198.5" stroke="#b3c9c6" stroke-width=".3"/>`;
    for(const [i,item] of items.entries()){
      const {x,y}=cells[i];
      svg+=`<g transform="translate(${fmt(x)} ${fmt(y)})">`;
      const ch=item.ch;
      if(ch){
        if(samples!=='none'){
          svg+=`<text font-family='${family}' x=".2" y="-2.15" font-size="${rows>5?5.2:6.1}" fill="#4c6161">${esc(ch)}</text>`;
        }
        const label=code(ch)+(repeat>1?' · Pass '+item.index:'');
        svg+=`<text x="${fmt(w)}" y="-2" font-size="2.65" text-anchor="end" fill="#738986">${label}</text>`;
        if(samples==='trace')svg+=`<g font-family='${family}'>${sample(ch,w,h,pixel?size:0)}</g>`
      }
      svg+=`<use href="#${id}"/></g>`
    }
    return svg+'</svg>'
  }
  function fitPreview(){
    if(!root.open)return;
    const fit=Math.max(50,Math.min(ui.viewport.clientWidth-34,(ui.viewport.clientHeight-34)*210/297));
    ui.sheet.style.width=(zoomed?Math.max(840,fit*2):fit)+'px';
    ui.sheet.style.cursor=zoomed?'zoom-out':'zoom-in';
    ui.zoom.textContent=zoomed?'Fit page':'Zoom in';
    ui.zoom.setAttribute('aria-pressed',String(zoomed))
  }
  function showPage(index){
    page=Math.max(0,Math.min(index,plan.length-1));
    ui.sheet.innerHTML=plan.length?sheet(plan[page],page,plan.length,'wsPreview'):'';
    ui.pageText.textContent=plan.length?'Page '+(page+1)+' of '+plan.length:'No letters';
    ui.next.disabled=page>=plan.length-1;
    ui.previous.disabled=page<=0;
    ui.zoom.disabled=!plan.length;
    ui.print.disabled=!plan.length;
    ui.viewport.scrollTo(0,0);
    fitPreview()
  }
  function update(){
    const one=ui.range.value==='one',blank=ui.range.value==='blank',seq=ui.range.value==='sequence';
    ui.oneWrap.hidden=!one;
    ui.seqWrap.hidden=!seq;
    ui.repeat.disabled=ui.samples.disabled=blank;
    ui.passSettings.hidden=blank;
    for(const opt of ui.repeat.options)opt.disabled=+opt.value+Number(ui.first.value)>11;
    if(ui.repeat.selectedOptions[0]?.disabled)ui.repeat.value=11-Number(ui.first.value);
    ui.hint.textContent=mode==='pixel'?
      (ui.pattern.value==='square'?'Fill whole squares with dark ink.':'Use the dashed guides to shade diagonal halves or fill full squares.')+
      ' Writing lines follow the nearest grid row.':
      'Each pass adds one drawing per letter. Start at a later pass to extend an existing project. Import pages in pass order.';
    ui.scanTip.textContent=blank?'Blank practice boxes have no assigned letters.':
      'For automatic import, include all four corner targets and the page code at the bottom in your scan.';
    plan=buildPlan();
    const total=plan.reduce((num,p)=>num+p.items.length,0);
    ui.summary.textContent=plan.length?'A4  ·  '+plan.length+(plan.length===1?' page':' pages')+'  ·  '+total+(total===1?' box':' boxes'):'Enter at least one character.';
    showPage(0)
  }
  function start(d){
    data=d;
    const options=[];
    const keys=[...new Set([...mainScripts,...Object.keys(data.sets)])];
    for(const k of keys){
      const chars=letters(k);
      if(chars.length)options.push(new Option(k+'   ·   '+chars.slice(0,3).join(' '),k))
    }
    options.push(new Option('All three Georgian scripts','three'));
    ui.script.replaceChildren(...options);
    ui.script.value=data.script;
    if(!ui.script.value)ui.script.value='Mkhedruli';
    ui.range.value='all';
    ui.samples.value='small';
    for(const select of [ui.first,ui.repeat])select.replaceChildren(...Array.from({length:10},(_,i)=>new Option(i+1,i+1)));
    ui.repeat.value='5';
    ui.order.value='pages';
    ui.resolution.value='16';
    ui.pattern.value='cross';
    ui.guides.checked=true;
    zoomed=false;
    switchScript();
    switchMode('pen');
    update()
  }
  ui.pen.onclick=()=>{switchMode('pen');update()};
  ui.pixel.onclick=()=>{switchMode('pixel');update()};
  root.onchange=e=>{
    if(e.target===ui.script)switchScript();
    if(e.target===ui.range)ui.order.value=ui.range.value==='all'?'pages':'letters';
    if(e.target===ui.resolution)switchMode('pixel');
    update()
  };
  ui.sequence.oninput=update;
  ui.close.onclick=ui.cancel.onclick=()=>root.close();
  ui.previous.onclick=()=>showPage(page-1);
  ui.next.onclick=()=>showPage(page+1);
  ui.sheet.onclick=ui.zoom.onclick=()=>{zoomed=!zoomed;fitPreview()};
  new ResizeObserver(fitPreview).observe(ui.viewport);
  window.openWorksheet=d=>{
    start(d);
    if(!root.open)root.showModal();
    ui.script.focus();
    fitPreview();
    const request=stamp=Symbol();
    document.fonts.load('300px '+family,'აႠⴀ').then(()=>{
      if(stamp===request&&root.open)showPage(page)
    }).catch(()=>{})
  };
  window.prepareWorksheet=d=>{
    if(printing)return;
    if(!root.open)start(d);
    printPages.innerHTML=plan.map((p,i)=>sheet(p,i,plan.length,'wsPrint')).join('');
  };
  ui.print.onclick=()=>{
    if(!plan.length)return;
    window.prepareWorksheet(data);
    printing=true;
    try{window.print()}finally{printing=false}
  };
  window.addEventListener('afterprint',()=>{printPages.replaceChildren()});
})();
