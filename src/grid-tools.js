// Reference fonts and viewport state apply only to the drawing surface.
(() => {
  'use strict';
  function mount(ui,draw,resize,hideHover){
    const panel=document.createElement('div'),bar=document.createElement('div');
    panel.className='px-reference';
    panel.innerHTML=`
      <style>
        #pixelDialog .px-reference{min-width:0;grid-column:1/-1;display:grid;gap:7px}
        #pixelDialog .px-reference label{justify-content:space-between}
        #pixelDialog .px-reference select{width:100%;min-width:0;height:33px;text-overflow:ellipsis}
        #pixelDialog .px-reference input[type=range]{width:100%;height:19px;cursor:pointer}
        #pixelDialog .px-reference [role=status]{font-size:12px;color:#9a432a}
        #pixelDialog .px-reference [role=status]:empty{display:none}
        #pixelDialog .px-reference button{color:#126b57;height:29px;padding:0 7px;font-size:12px}
        #pixelDialog .px-zoom{display:flex;gap:4px;align-items:center}
        #pixelDialog .px-zoom select{height:31px;padding:0 6px}
        #pixelDialog .px-zoom button[aria-pressed=true]{background:#126b57;color:white}
        @media(min-width:721px){
          #pixelDialog .px-right{gap:8px;padding:13px}
          #pixelDialog .px-reference{gap:5px}
          #pixelDialog .px-reference label{min-height:20px}
          #pixelDialog .px-preview{padding:7px}
          #pixelDialog [data-px=mini]{width:clamp(72px,10dvh,94px)}
        }
        @media(max-width:900px){
          #pixelDialog .px-bar{display:grid;grid-template-columns:auto auto minmax(0,1fr) auto auto auto;gap:5px;padding:6px 8px}
          #pixelDialog .px-bar [data-px=scan]{grid-column:3/-1;justify-self:start}
          #pixelDialog .px-zoom{grid-column:1/4}
          #pixelDialog .px-bar button{min-width:32px;padding:0 5px}
        }
      </style>
      <div style="display:flex;align-items:center;justify-content:space-between"><label for="px-ref">Reference font</label><button type="button" class="bordered" data-px="load">Load font</button></div>
      <input type="file" accept=".ttf,.otf" data-px="file" hidden>
      <select id="px-ref" data-px="reference" aria-label="Reference font"><option value="0">Noto Sans Georgian</option></select>
      <div role="status" data-px="warning"></div>
      <label for="px-opacity">Sample opacity<output data-px="amount">15%</output></label>
      <input type="range" min="0" max="100" step="5" value="15" id="px-opacity" data-px="opacity">
    `;
    bar.className='px-zoom';
    bar.innerHTML=`<select data-px="zoom" aria-label="Grid zoom">
      <option value="1">Fit</option><option value="2">2×</option><option value="3">3×</option><option value="4">4×</option></select>
      <button type="button" class="bordered" data-px="pan" aria-pressed="false" disabled>Pan</button>`;
    ui.sample.parentElement.after(panel);
    ui.scan.after(bar);
    for(const root of [panel,bar])for(const el of root.querySelectorAll('[data-px]'))ui[el.dataset.px]=el;
    const sources=[null], normalHint=ui.hint.textContent;
    let letter='',shape=null,offsetX=0,offsetY=0,moving=null;
    const opacity=()=>Number(ui.opacity.value)/100;
    // Reference paths stay in this dialog and never enter pixels, crops or exports.
    function refresh(){
      const src=sources[Number(ui.reference.value)];
      shape=null;ui.warning.textContent='';
      if(src)try{
        if(window.GFMRights)ui.warning.textContent=GFMRights.describe(GFMRights.read(src.names))+' · Check tracing and commercial use rights. The guide stays out of the export.';
        const glyph=src.charToGlyph(letter);
        if(!glyph.index||!glyph.path.commands.length)throw Error();
        const box=glyph.getBoundingBox(),unit=src.unitsPerEm;
        const body=src.charToGlyph('ა');
        shape={path:new Path2D(glyph.getPath(0,0,unit).toPathData(3)),box,
          height:(body.index&&body.getBoundingBox().y2)||unit*.5};
      }catch{
        ui.warning.textContent='No usable drawing for '+letter+' in this font. Choose another reference.';
      }
      draw();
    }
    function sample(ctx,side,s,base,body){
      if(!ui.reference.selectedIndex)return false;
      if(!shape)return true;
      const {x1,y1,x2,y2}=shape.box;
      const scale=Math.min((side-2*s)/Math.max(x2-x1,1),(base-body)*s/shape.height,(side-s)/Math.max(y2-y1,1));
      const y=Math.max(y2*scale,Math.min(base*s,side+y1*scale));
      ctx.save();ctx.translate((side-(x1+x2)*scale)/2,y);ctx.scale(scale,scale);
      ctx.fillStyle='#143c33';ctx.globalAlpha=opacity();ctx.fill(shape.path);ctx.restore();
      return true;
    }
    ui.reference.onchange=()=>{ui.sample.checked=true;refresh()};
    ui.load.onclick=()=>ui.file.click();
    ui.file.onchange=async()=>{
      const file=ui.file.files[0];
      if(!file)return;
      ui.file.value='';ui.load.disabled=true;
      try{
        if(file.size>32*1024*1024)throw Error();
        const font=opentype.parse(await file.arrayBuffer());
        const name=font.names.fullName?.en||file.name;
        ui.reference.add(new Option(name,sources.length));
        ui.reference.value=String(sources.length);sources.push(font);
        ui.reference.onchange();
      }catch{ui.warning.textContent='Unable to read this font. Try a TTF or OTF file under 32 MB.'}
      finally{ui.load.disabled=false}
    };
    ui.opacity.oninput=()=>{ui.amount.textContent=ui.opacity.value+'%';ui.sample.checked=true;draw()};
    const panning=()=>ui.pan.getAttribute('aria-pressed')==='true';
    function pan(on){
      moving=null;hideHover();
      ui.pan.setAttribute('aria-pressed',String(on));
      ui.canvas.style.cursor=on?'grab':'crosshair';
      ui.hint.textContent=on?'Drag to move the grid. Turn off Pan to paint.':normalHint;
    }
    ui.pan.onclick=()=>{pan(!panning());draw()};
    ui.zoom.onchange=()=>{
      ui.pan.disabled=ui.zoom.value==='1';pan(false);offsetX=offsetY=0;resize();
    };
    function zoom(g,n){
      const k=Number(ui.zoom.value);if(k===1)return;
      g.s*=k;
      const limit=(diff,v)=>Math.max(-diff,Math.min(diff,v));
      offsetX=limit(Math.max(0,(n*g.s+90-g.w)/2),offsetX);
      offsetY=limit(Math.max(0,(n*g.s+18-g.h)/2),offsetY);
      g.x=Math.floor((g.w-n*g.s)/2+offsetX);g.y=Math.floor((g.h-n*g.s)/2+offsetY);
    }
    ui.canvas.addEventListener('pointerdown',e=>{
      if(!panning()||moving)return;
      ui.canvas.setPointerCapture(e.pointerId);ui.canvas.style.cursor='grabbing';
      moving={x:e.clientX-offsetX,y:e.clientY-offsetY,id:e.pointerId};
    });
    ui.canvas.addEventListener('pointermove',e=>{
      if(moving?.id!==e.pointerId)return;
      offsetX=e.clientX-moving.x;offsetY=e.clientY-moving.y;resize();
    });
    ui.canvas.addEventListener('lostpointercapture',()=>{moving=null;if(panning())ui.canvas.style.cursor='grab'});
    function reset(ch){
      letter=ch;pan(false);ui.zoom.value='1';ui.pan.disabled=true;offsetX=offsetY=0;refresh();
    }
    return {opacity,sample,reset,zoom,panning};
  }
  window.mountGridTools=mount;
})();
