/* GFM quadratic Bézier editor. Each anchor owns the optional control of
   its outgoing segment. All work in the dialog uses font coordinates,
   including rotation, so guide heights and keyboard nudges stay exact. */
(() => {
  'use strict';
  const dlg=document.createElement('dialog');
  dlg.id='bezierDialog';
  dlg.setAttribute('aria-labelledby','bzTitle');
  const icon=path=>'<svg width="17" height="17" viewBox="0 0 24 24" stroke-width="1.8" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+path+'"/></svg>';
  function btn(id,label,path='',caption=''){
    return '<button type="button" data-bz="'+id+'" title="'+label+'" aria-label="'+label+'">'+(path?icon(path):'')+caption+'</button>';
  }
  dlg.innerHTML=`
    <style>
      #bezierDialog{width:min(96vw,1170px);height:min(94dvh,838px);padding:0;max-width:none;max-height:none;overflow:auto;color:#192631}
      #bezierDialog[open]{display:flex;flex-direction:column}
      #bezierDialog button{height:32px;font-size:13px;padding:0 9px}
      #bezierDialog [aria-pressed=true]{background:#e1f2eb;border-color:#b6d5ca;color:#10614f}
      #bezierDialog :disabled{opacity:.4}
      #bezierDialog .bz-bar{display:flex;align-items:center;gap:6px;flex-shrink:0}
      #bezierDialog .bz-top,#bezierDialog .bz-foot{padding:13px 20px;gap:10px}
      #bezierDialog .bz-top{border-bottom:1px solid #dee4e2}
      #bezierDialog .bz-foot{border-top:1px solid #dee4e2}
      #bezierDialog .bz-foot button{height:35px;padding:0 14px}
      #bezierDialog .bz-foot [data-bz=message]{font-size:12px;color:#526970}
      #bezierDialog [data-bz=char]{display:grid;place-items:center;min-width:36px;height:36px;border-radius:7px;background:#e3f2ec;color:#126b57;font:23px GFMReference,Sylfaen,serif}
      #bezierDialog .bz-push{margin-left:auto}
      #bezierDialog .bz-layout{display:grid;grid-template-columns:minmax(0,1fr) 246px;min-height:370px;flex:1}
      #bezierDialog .bz-left{min-height:0;display:flex;flex-direction:column}
      #bezierDialog .bz-tools{border-bottom:1px solid #dee4e2;padding:9px 12px;gap:3px;flex-wrap:wrap}
      #bezierDialog .bz-rule{height:19px;width:1px;background:#d9e0de;margin:0 6px}
      #bezierDialog .bz-stage{flex:1;position:relative;min-height:0;background:#f7f9f8;overflow:hidden}
      #bezierDialog [data-bz=canvas]{display:block;position:absolute;inset:0;width:100%;height:100%;touch-action:none;outline:none}
      #bezierDialog [data-bz=zoom]{min-width:51px;padding:0 2px;font-variant-numeric:tabular-nums}
      #bezierDialog .bz-check{display:flex;align-items:center;gap:6px;font-size:12px;cursor:pointer;line-height:1.3}
      #bezierDialog .bz-check input{accent-color:#126b57;width:14px;height:14px;margin:0}
      #bezierDialog .bz-toggles{padding:10px 16px;border-top:1px solid #dee4e2;gap:16px;flex-wrap:wrap}
      #bezierDialog .bz-side{padding:15px 16px;border-left:1px solid #dee4e2;overflow:auto;scrollbar-width:thin}
      #bezierDialog .bz-preview{display:grid;place-items:center;border:1px solid #e0e5e3;background:#f8faf9;padding:9px;border-radius:8px}
      #bezierDialog [data-bz=mini]{width:clamp(70px,14vh,124px);aspect-ratio:1}
      #bezierDialog small{display:block;line-height:1.4;color:#65727c;font-weight:400;font-size:12px}
      #bezierDialog .bz-block{border-top:1px solid #e1e7e4;margin-top:14px;padding-top:12px}
      #bezierDialog strong{font-weight:600;font-size:13px}
      #bezierDialog .bz-side button{border:1px solid #dbe3df;flex:1;font-size:12px}
      #bezierDialog .bz-side .bz-nav button{height:26px;flex:none;width:25px;padding:0}
      #bezierDialog .bz-nav{margin:14px 0 9px}
      #bezierDialog .bz-side .bz-check,#bezierDialog .bz-actions{margin-top:10px}
      #bezierDialog .bz-wide{width:100%;margin-top:8px}
      #bezierDialog [data-bz=removeRing]{color:#934635}
      #bezierDialog .bz-side .num{flex:1}
      #bezierDialog .bz-side .num input{font-size:12px}
      #bezierDialog [data-bz=place]{font-size:12px;white-space:nowrap;color:#61717a;font-variant-numeric:tabular-nums}
      @media(max-width:910px){#bezierDialog .bz-layout{grid-template-columns:minmax(0,1fr) 215px}#bezierDialog .bz-side{padding:12px}#bezierDialog .bz-toggles{gap:8px}#bezierDialog .bz-toggles [data-bz=place]{display:none}#bezierDialog .bz-tools button{padding:0 6px}#bezierDialog .bz-rule{margin:0 2px}}
      @media(max-height:710px){#bezierDialog .bz-top,#bezierDialog .bz-foot{padding:8px 16px}#bezierDialog .bz-block{margin-top:9px;padding-top:9px}#bezierDialog .bz-side{padding-top:10px}#bezierDialog .bz-nav{margin-top:9px}}
    </style>
    <div class="bz-bar bz-top">
      <span data-bz="char"></span><h2 id="bzTitle">Bézier editor</h2><small data-bz="count"></small>
      <div class="bz-push"></div>${btn('close','Close','M5 5l14 14M5 19 19 5')}
    </div>
    <div class="bz-layout">
      <div class="bz-left">
        <div class="bz-bar bz-tools">
          ${btn('edit','Edit points (V)','M4 3l16 10-7 1-4 7Z','Edit')}
          ${btn('add','Insert a point on an edge (A)','M12 5v14M5 12h14','Add point')}
          ${btn('pan','Pan (H or hold Space)','M6 14V6a2 2 0 0 1 4 0v6-8a1.8 1.8 0 0 1 3.6 0v8-7a1.8 1.8 0 0 1 3.6 0v8-5a1.8 1.8 0 0 1 3.6 0v7c0 8-10 9-14 4l-5-6q-1-4 4.2 1Z')}
          <span class="bz-rule"></span>
          ${btn('undo','Undo (Ctrl+Z)','M9 5 4 10l5 5M5 10h9q6 0 6 6v3')}
          ${btn('redo','Redo (Ctrl+Y)','M15 5l5 5-5 5m4-5h-9q-6 0-6 6v3')}
          <span class="bz-push"></span>
          ${btn('out','Zoom out','M5 12h14')}${btn('zoom','Fit outline','','100%')}${btn('in','Zoom in','M12 5v14M5 12h14')}
          ${btn('fit','Fit outline (F)','M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6')}
        </div>
        <div class="bz-stage"><canvas data-bz="canvas" tabindex="0" aria-label="Editable outline. Drag squares to move anchors or circles to change curves."></canvas></div>
        <div class="bz-bar bz-toggles">
          <label class="bz-check"><input type="checkbox" data-bz="guides" checked>Guides</label>
          <label class="bz-check"><input type="checkbox" data-bz="snap">Snap to lines</label>
          <label class="bz-check"><input type="checkbox" data-bz="original">Original outline</label>
          <span class="bz-push" data-bz="place"></span>
        </div>
      </div>
      <div class="bz-side">
        <div class="bz-preview"><canvas data-bz="mini" width="280" height="280" aria-label="Live preview"></canvas><small>Live preview</small></div>
        <div class="bz-bar bz-nav">
          <strong data-bz="name"></strong><span class="bz-push"></span>
          ${btn('prev','Previous anchor','M15 6l-6 6 6 6')}${btn('next','Next anchor','M9 6l6 6-6 6')}
        </div>
        <div class="bz-bar">
          <label class="num">X<input type="number" step="0.1" data-bz="x" aria-label="Point X"></label>
          <label class="num">Y<input type="number" step="0.1" data-bz="y" aria-label="Point Y"></label>
        </div>
        <div class="bz-bar bz-actions">
          ${btn('smooth','Align the handles at this anchor','','Smooth')}
          ${btn('delete','Delete anchor (Delete)','','Delete')}
        </div>
        <div class="bz-block">
          <strong>Outgoing segment</strong>
          <div class="bz-bar bz-actions">
            ${btn('line','Make a straight line','M4 20 20 4','Line')}
            ${btn('curve','Make a quadratic curve','M4 20Q4 4 20 4','Curve')}
          </div>
          ${btn('split','Split segment at midpoint','M3 14Q12 6 21 14M12 3v14M6 10h12','Split segment')}
        </div>
        <div class="bz-block">
          <strong data-bz="contour"></strong><small data-bz="points"></small>
          ${btn('removeRing','Remove the selected closed contour','','Remove contour')}
        </div>
      </div>
    </div>
    <div class="bz-bar bz-foot">
      <span data-bz="message" role="status"></span>
      <span class="bz-push"></span>${btn('cancel','Cancel','','Cancel')}${btn('apply','Apply outline','','Apply outline')}
    </div>`;
  const ui=Object.fromEntries([...dlg.querySelectorAll('[data-bz]')].map(el=>[el.dataset.bz,el]));
  ui.apply.className='primary';
  ui.split.className=ui.removeRing.className='bz-wide';
  const board=ui.canvas,ctx=board.getContext('2d'),mini=ui.mini.getContext('2d');
  const undo=[],redo=[];
  const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
  const round=x=>Math.round(x*10000)/10000;
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const mix=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
  const point=(a,b,t)=>a.q?mix(mix(a,a.q,t),mix(a.q,b,t),t):mix(a,b,t);
  const prev=(r,i)=>r[(i+r.length-1)%r.length],next=(r,i)=>r[(i+1)%r.length];
  let glyph,guides,accept,sin,cos,loops,original,ringIndex,index,handle,mode,space,drag;
  let W,H,scale,zoom,ox,oy,hover;
  const ring=()=>loops[ringIndex],anchor=()=>ring()[index];
  const current=()=>handle?anchor().q:anchor();
  const world=p=>({x:(p.x-ox)/scale,y:(oy-p.y)/scale});
  const screen=p=>({x:ox+p.x*scale,y:oy-p.y*scale});
  const source=p=>{
    const u=p.x-glyph.x,v=glyph.y-p.y;
    return {x:(u*cos+v*sin)*glyph.width/glyph.w+glyph.width/2,
      y:(v*cos-u*sin)*glyph.height/glyph.h+glyph.height/2}
  };
  function parse(){
    const tokens=glyph.d.trim().split(/\s+/),out=[];
    let n=0,r;
    function read(){
      const u=(Number(tokens[n++])/glyph.width-.5)*glyph.w;
      const v=(Number(tokens[n++])/glyph.height-.5)*glyph.h;
      if(!Number.isFinite(u+v))throw Error('Invalid outline coordinates.');
      return {x:glyph.x+cos*u-sin*v,y:glyph.y-sin*u-cos*v};
    }
    // CFF curves stay cubic until a point edit is applied. Subdivide
    // before reducing their degree to keep control error below 0.3 units.
    function cubic(a,b,c,d,depth=0){
      const mid=(u,v)=>mix(u,v,.5),h=mix(a,b,1.5),k=mix(d,c,1.5);
      if(depth>=9||dist(h,k)<.3){a.q=mid(h,k);r.push(d);return}
      const ab=mid(a,b),bc=mid(b,c),cd=mid(c,d);
      const p=mid(ab,bc),q=mid(bc,cd),m=mid(p,q);
      cubic(a,ab,p,m,depth+1);cubic(m,q,cd,d,depth+1)
    }
    while(n<tokens.length){
      switch(tokens[n++]){
        case 'M': r=[read()];break;
        case 'L':r.push(read());break;
        case 'C':cubic(r.at(-1),read(),read(),read());break;
        case 'Q':r[r.length-1].q=read();r.push(read());break;
        case 'Z':
          if(r.length>1&&dist(r[0],r.at(-1))<1e-7)r.pop();
          if(r.length>=2)out.push(r);
          break;
        default:throw Error('Unsupported outline command.');
      }
    }
    return out
  }
  // Test derivative zeros, since quadratic handles can lie outside the ink.
  function bounds(shapes,handles=false){
    let left=Infinity,low=Infinity,right=-Infinity,high=-Infinity;
    function include(p){
      left=Math.min(left,p.x);low=Math.min(low,p.y);
      right=Math.max(right,p.x);high=Math.max(high,p.y)
    }
    for(const r of shapes)r.forEach((a,i)=>{
      include(a);
      if(!a.q)return;
      if(handles)return include(a.q);
      const b=next(r,i);
      for(const k of ['x','y']){
        const d=a[k]-2*a.q[k]+b[k];
        if(!d)continue;
        const t=(a[k]-a.q[k])/d;
        if(t>0&&t<1)include(point(a,b,t));
      }
    });
    return {left,low,right,high,width:right-left,height:high-low,x:(left+right)/2,y:(low+high)/2};
  }
  function result(){
    const paths=loops.map(r=>r.map(p=>p.q?{...source(p),q:source(p.q)}:source(p)));
    const b=bounds(paths),ops=[];
    const push=p=>ops.push(round(p.x-b.left),round(p.y-b.low));
    for(const r of paths){
      ops.push('M');push(r[0]);
      r.forEach((p,i)=>{
        if(p.q){ops.push('Q');push(p.q)}
        else if(i<r.length-1)ops.push('L');
        else return;
        push(next(r,i))
      });
      ops.push('Z')
    }
    const u=(b.x/glyph.width-.5)*glyph.w,v=(b.y/glyph.height-.5)*glyph.h;
    const w=round(b.width*glyph.w/glyph.width),h=round(b.height*glyph.h/glyph.height);
    const x=round(glyph.x+u*cos-v*sin),y=round(glyph.y-u*sin-v*cos);
    const width=round(b.width),height=round(b.height);
    if(!width||!height||Math.min(w,h)<.1||Math.max(w,h)>6000||Math.max(Math.abs(x),Math.abs(y),width,height)>10000)return null;
    return {d:ops.join(' '),width,height,w,h,x,y}
  }
  function snapshot(){return {loops:structuredClone(loops),ringIndex,index,handle}}
  function save(){
    undo.push(snapshot());
    if(undo.length>60)undo.shift();
    redo.length=0;
  }
  function travel(from,to){
    if(!from.length||drag)return;
    to.push(snapshot());
    ({loops,ringIndex,index,handle}=from.pop());hover=null;
    update()
  }
  function select(k,i,control=false){
    ringIndex=k;index=i;handle=control&&!!anchor().q
  }
  function split(k,i,t){
    save();
    const r=loops[k],a=r[i],b=next(r,i);
    const p=point(a,b,t);
    if(a.q){p.q=mix(a.q,b,t);a.q=mix(a,a.q,t)}
    r.splice(i+1,0,p);select(k,i+1);
    changeMode('edit');update()
  }
  function cut(){
    const r=ring();
    if(handle){save();delete anchor().q;handle=false;update();return}
    if(r.length<=3)return;
    save();
    const a=prev(r,index),p=anchor(),b=next(r,index);
    // Recover the original quadratic exactly when removing a split point.
    if(a.q&&p.q){
      const left=dist(a.q,p),right=dist(p,p.q),t=left/(left+right);
      const mid=mix(a.q,p.q,t);
      if(t>.01&&t<.99&&dist(mid,p)<1e-5){
        const u=mix(a,a.q,1/t),v=mix(b,p.q,1/(1-t));
        a.q=dist(u,v)<.01?u:{x:p.x,y:p.y}
      }else a.q={x:p.x,y:p.y}
    }else if(p.q)a.q={...p.q};
    r.splice(index,1);index%=r.length;update()
  }
  function smooth(){
    save();
    const r=ring(),v=prev(r,index),a=anchor(),b=next(r,index);
    const d=dist(v,b)||1,dx=(b.x-v.x)/d,dy=(b.y-v.y)/d;
    const left=dist(v,a)/2,right=dist(a,b)/2;
    v.q={x:a.x-dx*left,y:a.y-dy*left};
    a.q={x:a.x+dx*right,y:a.y+dy*right};
    handle=false;update()
  }
  function movePoint(x,y){
    const p=current();
    x=clamp(x,-8000,8000);y=clamp(y,-8000,8000);
    if(!handle){
      const near=[prev(ring(),index).q,anchor().q];
      for(const q of near)if(q){q.x+=x-p.x;q.y+=y-p.y}
    }
    p.x=x;p.y=y;
  }
  function drawSegment(context,a,b){
    if(a.q)context.quadraticCurveTo(a.q.x,a.q.y,b.x,b.y);
    else context.lineTo(b.x,b.y)
  }
  function path(context,shapes){
    context.beginPath();
    for(const r of shapes){
      context.moveTo(r[0].x,r[0].y);
      r.forEach((a,i)=>drawSegment(context,a,next(r,i)));
      context.closePath()
    }
  }
  function updatePreview(){
    const b=bounds(loops),k=243/Math.max(.01,b.width,b.height);
    mini.clearRect(0,0,280,280);
    mini.save();mini.translate(140,140);mini.scale(k,-k);mini.translate(-b.x,-b.y);
    path(mini,loops);mini.fillStyle='#172830';mini.fill();mini.restore()
  }
  const green='#126b57',orange='#ba570e';
  function mark(p,control,selected,radius){
    const {x,y}=screen(p),r=radius;
    if(x<-r||x>W+r||y<-r||y>H+r)return;
    const color=control?orange:green;
    ctx.beginPath();
    if(control)ctx.arc(x,y,r,0,Math.PI*2);
    else ctx.rect(x-r,y-r,r*2,r*2);
    ctx.fillStyle=selected?color:'white';ctx.fill();
    ctx.strokeStyle=selected?'white':color;ctx.lineWidth=selected?2:1.25;ctx.stroke()
  }
  function render(){
    if(!dlg.open||!W||!H)return;
    ctx.clearRect(0,0,W,H);
    let step=50*scale;
    while(step>45)step/=2;
    while(step<15)step*=2;
    ctx.fillStyle='#d6dfdc';
    for(let x=ox%step;x<W;x+=step)for(let y=oy%step;y<H;y+=step)ctx.fillRect(Math.round(x),Math.round(y),1.2,1.2);
    if(ui.guides.checked){
      ctx.font='12px "Segoe UI",sans-serif';
      for(const [k,name] of [['top','Ascender'],['body','Body'],['base','Baseline'],['bottom','Descender']]){
        const y=Math.round(oy-guides[k]*scale)+.5;
        ctx.beginPath();ctx.setLineDash(k==='base'?[]:[6,5]);
        ctx.moveTo(0,y);ctx.lineTo(W,y);ctx.strokeStyle=k==='base'?'#73af9e':'#adbfbe';ctx.lineWidth=1;ctx.stroke();
        ctx.fillStyle=k==='base'?green:'#6a8186';ctx.fillText(name+'  '+guides[k],12,y-6)
      }
      ctx.setLineDash([])
    }
    ctx.save();ctx.translate(ox,oy);ctx.scale(scale,-scale);
    path(ctx,loops);ctx.fillStyle='#d4e9e0';ctx.fill();ctx.strokeStyle='#388977';ctx.lineWidth=1.4/scale;ctx.stroke();
    if(ui.original.checked){
      path(ctx,original);ctx.lineWidth=1.4/scale;ctx.setLineDash([4/scale,4/scale]);ctx.strokeStyle='#a37346';ctx.stroke();ctx.setLineDash([])
    }
    const a=anchor(),r=ring(),b=next(r,index),v=prev(r,index);
    ctx.beginPath();ctx.moveTo(a.x,a.y);drawSegment(ctx,a,b);
    ctx.strokeStyle=green;ctx.lineWidth=3.2/scale;ctx.stroke();
    ctx.beginPath();
    for(const [start,end] of [[v,a],[a,b]])if(start.q){
      ctx.moveTo(start.x,start.y);ctx.lineTo(start.q.x,start.q.y);ctx.lineTo(end.x,end.y)
    }
    ctx.lineWidth=1.35/scale;ctx.strokeStyle=orange;ctx.stroke();
    ctx.restore();
    for(const r of loops)r.forEach((p,i)=>{
      const sep=Math.min(dist(p,prev(r,i)),dist(p,next(r,i)))*scale;
      mark(p,false,false,clamp(.17*sep,1.9,3.6))
    });
    if(v.q)mark(v.q,true,false,4.2);
    if(a.q)mark(a.q,true,handle,handle?6:4.2);
    mark(a,false,!handle,5.3);
    if(hover&&mode==='add')mark(hover,true,true,5);
    ui.zoom.textContent=Math.round(100*zoom)+'%';
  }
  function update(){
    ui.undo.disabled=!undo.length;ui.redo.disabled=!redo.length;
    ui.count.textContent=loops.reduce((total,r)=>total+r.length,0)+' anchors';
    ui.name.textContent=handle?'Control handle':'Anchor '+(index+1);
    ui.contour.textContent='Contour '+(ringIndex+1)+' of '+loops.length;
    ui.points.textContent=ring().length+' anchors';
    for(const k of ['x','y'])ui[k].value=Math.round(current()[k]*100)/100;
    ui.removeRing.disabled=loops.length<=1;
    ui.delete.disabled=!handle&&ring().length<=3;
    ui.smooth.disabled=handle;
    ui.line.setAttribute('aria-pressed',String(!anchor().q));
    ui.curve.setAttribute('aria-pressed',String(!!anchor().q));
    ui.message.textContent=mode==='pan'?'Drag to pan. Press V to edit.':
      mode==='add'?'Click an edge to add a point without changing its shape.':
      'Drag squares, round handles or an edge. Double-click an edge to split.';
    updatePreview();render()
  }
  function fit(){
    const b=bounds(loops,true);
    zoom=1;
    scale=Math.max(.01,Math.min((W-110)/Math.max(b.width,1),(H-82)/Math.max(b.height,1),50));
    ox=W/2-b.x*scale;oy=H/2+b.y*scale;render()
  }
  function resize(){
    if(!dlg.open)return;
    W=board.clientWidth;H=board.clientHeight;
    const dpr=Math.min(3,devicePixelRatio);
    board.width=Math.round(W*dpr);board.height=Math.round(H*dpr);
    ctx.setTransform(dpr,0,0,dpr,0,0);fit()
  }
  function magnify(f,x=W/2,y=H/2){
    if(drag)return;
    const newZoom=clamp(zoom*f,.15,80);
    f=newZoom/zoom;zoom=newZoom;scale*=f;
    ox=x+(ox-x)*f;oy=y+(oy-y)*f;
    render()
  }
  new ResizeObserver(resize).observe(board);
  function changeMode(id){
    mode=id;hover=null;
    for(const key of ['edit','add','pan'])ui[key].setAttribute('aria-pressed',String(id===key));
    board.style.cursor=id==='pan'?'grab':id==='add'?'crosshair':'default';
    board.focus({preventScroll:true})
  }
  function nearest(p,onlyEdges=false){
    if(!onlyEdges){
      let found=null,best=8;
      function tryHit(k,i,q){
        const a=loops[k][i],d=dist(screen(q?a.q:a),p);
        if(d<best){best=d;found={kind:q?'handle':'anchor',k,i}}
      }
      const r=ring(),v=prev(r,index);
      if(anchor().q)tryHit(ringIndex,index,true);
      if(v.q)tryHit(ringIndex,(index+r.length-1)%r.length,true);
      loops.forEach((r,k)=>r.forEach((a,i)=>tryHit(k,i,false)));
      if(found)return found
    }
    // Locate a nearby chord, then refine the parameter on the actual curve.
    const w=world(p);
    let best=9/scale,hit=null;
    loops.forEach((r,k)=>r.forEach((a,i)=>{
      const b=next(r,i),q=a.q||a;
      if(w.x<Math.min(a.x,b.x,q.x)-best||w.x>Math.max(a.x,b.x,q.x)+best||
         w.y<Math.min(a.y,b.y,q.y)-best||w.y>Math.max(a.y,b.y,q.y)+best)return;
      const steps=a.q?clamp(Math.ceil(Math.sqrt(dist(q,mix(a,b,.5))*scale)),5,180):1;
      let u=a;
      for(let j=1;j<=steps;j++){
        const v=point(a,b,j/steps),dx=v.x-u.x,dy=v.y-u.y;
        const ratio=clamp(((w.x-u.x)*dx+(w.y-u.y)*dy)/(dx*dx+dy*dy||1),0,1);
        const d=dist(mix(u,v,ratio),w);
        if(d<best){
          best=d;hit={kind:'segment',k,i,t:clamp((j-1+ratio)/steps,.02,.98)}
        }
        u=v
      }
    }));
    if(hit){
      const r=loops[hit.k],a=r[hit.i],b=next(r,hit.i);
      if(a.q)for(let j=0;j<3;j++){
        const u=point(a,b,hit.t),v=mix(a,a.q,hit.t),z=mix(a.q,b,hit.t);
        const dx=2*(z.x-v.x),dy=2*(z.y-v.y);
        hit.t=clamp(hit.t+((w.x-u.x)*dx+(w.y-u.y)*dy)/(dx*dx+dy*dy||1),.02,.98);
      }
      hit.point=point(a,b,hit.t)
    }
    return hit
  }
  function location(e){const r=board.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top}}
  board.onwheel=e=>{e.preventDefault();const p=location(e);magnify(Math.exp(-e.deltaY*.0017),p.x,p.y)};
  board.onpointerdown=e=>{
    if(drag||e.button>1)return;
    board.focus();hover=null;
    const at=location(e),pan=space||mode==='pan'||e.button===1;
    const hit=!pan&&nearest(at,mode==='add');
    if(!pan&&mode==='add'){
      if(hit)split(hit.k,hit.i,hit.t);
      return
    }
    if(hit)select(hit.k,hit.i,hit.kind==='handle');
    const kind=hit?hit.kind:'pan';
    drag={kind,at,ox,oy,id:e.pointerId,t:hit?.t,start:{...current()},q:anchor().q||mix(anchor(),next(ring(),index),.5)};
    board.setPointerCapture(e.pointerId);board.style.cursor=kind==='pan'?'grabbing':'move';
    update()
  };
  board.onpointermove=e=>{
    const at=location(e),p=world(at);
    ui.place.textContent='X '+Math.round(p.x)+'   Y '+Math.round(p.y);
    if(!drag){
      const hit=!space&&mode!=='pan'&&nearest(at,mode==='add');
      board.style.cursor=mode==='add'?'crosshair':hit?'move':'grab';
      if(mode==='add'){hover=hit?.point;render()}
      return
    }
    if(drag.id!==e.pointerId)return;
    let dx=at.x-drag.at.x,dy=at.y-drag.at.y;
    if(drag.kind==='pan'){ox=drag.ox+dx;oy=drag.oy+dy;render();return}
    if(!drag.changed){
      if(Math.hypot(dx,dy)<2)return;
      save();drag.changed=true
    }
    if(e.shiftKey){if(Math.abs(dx)>Math.abs(dy))dy=0;else dx=0}
    if(drag.kind==='segment'){
      const t=clamp(drag.t,.08,.92),weight=scale*2*t*(1-t);
      anchor().q={x:drag.q.x+dx/weight,y:drag.q.y-dy/weight}
    }else{
      let y=drag.start.y-dy/scale;
      if(!handle&&ui.snap.checked)for(const v of Object.values(guides))if(Math.abs(v-y)*scale<7){y=v;break}
      movePoint(drag.start.x+dx/scale,y)
    }
    update()
  };
  board.onlostpointercapture=()=>{drag=null;board.style.cursor=space||mode==='pan'?'grab':'default'};
  board.onpointerleave=()=>{ui.place.textContent='';hover=null;render()};
  board.ondblclick=e=>{
    if(mode!=='edit'||space)return;
    const hit=nearest(location(e));
    if(hit?.kind==='segment')split(hit.k,hit.i,hit.t)
  };
  function jump(delta){
    let i=index+delta,k=ringIndex;
    if(i<0){k=(k+loops.length-1)%loops.length;i=loops[k].length-1}
    else if(i>=ring().length){k=(k+1)%loops.length;i=0}
    select(k,i);
    const p=screen(anchor());
    if(p.x<25||p.x>W-25||p.y<25||p.y>H-25){ox+=W/2-p.x;oy+=H/2-p.y}
    update()
  }
  ui.prev.onclick=()=>jump(-1);ui.next.onclick=()=>jump(1);
  ui.line.onclick=()=>{
    if(anchor().q){save();delete anchor().q;handle=false;update()}
  };
  ui.curve.onclick=()=>{
    if(!anchor().q){
      save();const a=anchor(),b=next(ring(),index),m=mix(a,b,.5);
      a.q={x:m.x+(b.y-a.y)*.22,y:m.y-(b.x-a.x)*.22};
    }
    handle=true;update()
  };
  ui.delete.onclick=cut;
  ui.smooth.onclick=smooth;
  ui.split.onclick=()=>split(ringIndex,index,.5);
  ui.removeRing.onclick=()=>{
    if(loops.length===1)return;
    save();loops.splice(ringIndex,1);select(ringIndex%loops.length,0);update()
  };
  for(const k of ['edit','pan','add'])ui[k].onclick=()=>{changeMode(k);update()};
  for(const k of ['x','y']){
    ui[k].onchange=()=>{
      if(ui[k].value&&Number.isFinite(ui[k].valueAsNumber)){
        save();const p={...current(),[k]:ui[k].valueAsNumber};movePoint(p.x,p.y)
      }
      update()
    };
    ui[k].onkeydown=e=>{if(e.key==='Enter')board.focus()}
  }
  ui.undo.onclick=()=>travel(undo,redo);
  ui.redo.onclick=()=>travel(redo,undo);
  ui.fit.onclick=ui.zoom.onclick=fit;
  ui.in.onclick=()=>magnify(1.4);ui.out.onclick=()=>magnify(1/1.4);
  ui.guides.onchange=ui.original.onchange=render;
  ui.snap.onchange=()=>{if(ui.snap.checked){ui.guides.checked=true;render()}};
  ui.close.onclick=ui.cancel.onclick=()=>dlg.close();
  ui.apply.onclick=()=>{
    const g=result();
    if(!g){
      ui.message.textContent='The outline has invalid dimensions. Undo or adjust the points.';
      return
    }
    dlg.close();accept(g)
  };
  dlg.onkeydown=e=>{
    e.stopPropagation();
    if(e.target.type==='number'||drag)return;
    const k=e.key.toLowerCase();
    if(e.ctrlKey||e.metaKey){
      if(k==='z'||k==='y'){e.preventDefault();(k==='y'||e.shiftKey?ui.redo:ui.undo).click()}
      return
    }
    const direction={arrowleft:[-1,0],arrowright:[1,0],arrowup:[0,1],arrowdown:[0,-1]}[k];
    if(direction){
      e.preventDefault();
      if(!e.repeat)save();
      const step=e.shiftKey?10:1,p=current();
      movePoint(p.x+direction[0]*step,p.y+direction[1]*step);update();return
    }
    if(k===' '&&e.target===board){e.preventDefault();space=true;board.style.cursor='grab';return}
    const button={delete:'delete',backspace:'delete',v:'edit',h:'pan',a:'add',f:'fit','+':'in','=':'in','-':'out','[':'prev',']':'next'}[k];
    if(button){e.preventDefault();ui[button].click()}
  };
  dlg.onkeyup=e=>{if(e.code==='Space')space=false};
  board.onblur=()=>space=false;
  window.openBezier=(ch,sourceGlyph,writingGuides,callback)=>{
    if(!dlg.isConnected)document.body.appendChild(dlg);
    glyph=sourceGlyph;guides=writingGuides;accept=callback;
    const rad=(glyph.angle||0)*Math.PI/180;
    cos=Math.cos(rad);sin=Math.sin(rad);loops=parse();
    if(!loops.length)throw Error('This glyph has no editable contours.');
    original=structuredClone(loops);undo.length=redo.length=0;
    drag=hover=null;space=false;
    ui.char.textContent=ch;ui.place.textContent='';
    ui.original.checked=false;
    // Start on a broad curve to make its handles visible without zooming.
    let best=-1;
    loops.forEach((r,k)=>r.forEach((a,i)=>{
      const score=dist(a,next(r,i))*(a.q?2:1);
      if(score>best){best=score;select(k,i)}
    }));
    if(!dlg.open)dlg.showModal();
    changeMode('edit');resize();update();
  };
})();
