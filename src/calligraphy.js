/* Replayable pen paths. Points use a 1000-unit writing area, measured
   downward from the ascender. The reference and guides never enter the ink. */
(() => {
'use strict';
const d=document.createElement('dialog');
d.id='calligraphyDialog';d.setAttribute('aria-labelledby','calTitle');
d.innerHTML=`
 <div class="cal-header"><span id="calLetter"></span><h2 id="calTitle">Calligraphy</h2>
   <small id="calCount"></small><div class="fill"></div>
   <label title="Ignore finger drawing while using a pen. Two fingers can still pan and zoom."><input type="checkbox" id="calOnly">Pen only</label>
   <button id="calClose" aria-label="Close calligraphy"></button>
 </div>
 <div class="cal-body">
   <section class="cal-work">
    <div class="cal-tools">
     <button id="calInk" title="Draw (P)">Pen</button><button id="calErase" title="Erase (E)">Erase</button>
     <button id="calPan" title="Pan (H)" aria-label="Pan"></button><div class="divider"></div>
     <button id="calUndo" title="Undo" aria-label="Undo"></button><button id="calRedo" title="Redo" aria-label="Redo"></button>
     <button id="calClear">Clear</button>
     <div class="fill"></div>
     <button id="calExample" title="Try an editable example of ა">Try ა</button>
     <button id="calMinus" title="Zoom out" aria-label="Zoom out"></button><button id="calFit" title="Fit writing area">100%</button><button id="calPlus" title="Zoom in" aria-label="Zoom in"></button>
    </div>
    <div id="calPad"><canvas id="calCanvas" tabindex="0" aria-label="Draw letter here. Use two fingers to pan and zoom."></canvas></div>
    <div class="cal-under">
      <label><input type="checkbox" id="calLines" checked>Guides</label>
      <label>Reference<select id="calRef"><option value="type">Sample letter</option><option value="form">Current form</option><option value="none">None</option></select></label>
      <div class="fill"></div><small id="calInput">Ready</small><div id="calMeter"><i></i></div>
    </div>
   </section>
   <div class="cal-side" id="calSide">
    <div class="cal-scope"><label>Apply to<select id="calScope"></select></label><button id="calRemove" title="Delete this stroke" aria-label="Delete selected stroke"></button></div>
    <div class="cal-line"><strong>Nib shape</strong><button id="calDefault">Reset pen</button></div>
    <div id="calShapes">
      <button data-nib="broad"><svg viewBox="0 0 36 24"><path d="M5 8 9 2l22 14-4 6z"/></svg>Broad</button>
      <button data-nib="oval"><svg viewBox="0 0 36 24"><ellipse cx="18" cy="12" rx="15" ry="6" transform="rotate(30 18 12)"/></svg>Oval</button>
      <button data-nib="round"><svg viewBox="0 0 36 24"><circle cx="18" cy="12" r="9"/></svg>Round</button>
      <button data-nib="brush"><svg viewBox="0 0 36 24"><path d="M6 22C12 19 5 14 16 9L30 2C24 9 29 19 16 21Z"/></svg>Brush</button>
    </div>
    <canvas id="calSample" width="540" height="142" title="Pen footprint and test stroke"></canvas>
    <div id="calGeometry"></div>
    <div class="cal-line cal-force"><strong>Pressure</strong><select id="calMode" aria-label="Pressure source"><option value="fixed">Fixed</option><option value="speed">Speed</option><option value="pen">Stylus</option></select></div>
    <div id="calDynamics"></div>
    <small id="calNote"></small>
   </div>
 </div>
 <div class="cal-footer"><small id="calStatus" role="status"></small><div class="fill"></div>
   <select id="calDestination" aria-label="Save as"></select>
   <button id="calCancel">Cancel</button><button id="calApply" class="primary">Use letter</button>
 </div>`;
document.body.append(d);
const $=k=>d.querySelector('#cal'+k),on=(k,fn)=>$(k).onclick=fn;
const nib=window.GFMNib,board=$('Canvas'),ctx=board.getContext('2d');
const layer=document.createElement('canvas'),live=document.createElement('canvas');
const clamp=(x,l,h)=>Math.min(h,Math.max(l,x)),round=x=>Math.round(x*100)/100;
const shapes={broad:18,oval:44,round:100,brush:30};
const defaults={shape:'broad',angle:32,width:96,aspect:18,pressure:90,mode:'fixed',response:78,smooth:45,taper:0};
const eraser={...defaults,shape:'round',width:70,pressure:100,smooth:10};
const dims={x:-200,y:-120,w:1400,h:1240};
const bounds={width:[5,260],aspect:[3,100],angle:[-90,90],pressure:[1,100],response:[0,100],smooth:[0,100],taper:[0,100]};
const validStyle=s=>s&&Object.hasOwn(shapes,s.shape)&&['fixed','speed','pen'].includes(s.mode)&&Object.entries(bounds).every(([k,[lo,hi]])=>Number.isFinite(s[k])&&s[k]>=lo&&s[k]<=hi);
window.validCalligraphy=c=>{
 const m=c?.metrics;
 return m&&['x','y','w','h','advance','angle'].every(k=>Number.isFinite(m[k])&&Math.abs(m[k])<=10000)&&m.w>0&&m.h>0&&m.advance>0&&validStyle(c.style)&&Array.isArray(c.strokes)&&c.strokes.every(s=>s&&validStyle(s.style)&&Array.isArray(s.points)&&s.points.length&&s.points.every(p=>Array.isArray(p)&&p.length===4&&p.every(Number.isFinite)&&Math.abs(p[0])<5000&&Math.abs(p[1])<5000&&p[2]>=0&&p[2]<=1))
};
let info,accept,style={...defaults},strokes=[],tool='Ink',scope='all',drag,gesture,hover,pinch,space=false;
let view,zoom=1,panX=0,panY=0,refreshId=0,dirty=false,loading=false;
const touches=new Map(),undo=[],redo=[],fields={};
function field(parent,key,label,unit=''){
 const row=document.createElement('label'),title=document.createElement('span'),output=document.createElement('output'),range=document.createElement('input');
 title.textContent=label;range.id='cal-'+key;range.type='range';range.setAttribute('aria-label',label);
 [range.min,range.max]=bounds[key];range.step=1;
 row.append(title,output,range);$(parent).append(row);fields[key]={row,output,range,unit};
 range.oninput=()=>modify({[key]:+range.value},key);range.onchange=range.onblur=()=>gesture=null
}
field('Geometry','width','Width',' u');field('Geometry','angle','Angle','°');field('Geometry','aspect','Tip thickness','%');
field('Dynamics','pressure','Strength','%');field('Dynamics','response','Sensitivity','%');field('Dynamics','taper','End taper','%');field('Dynamics','smooth','Smoothing','%');
function snapshot(){return {strokes,style,scope}}
function save(key=null){
 if(!key||gesture!==key){undo.push(snapshot());if(undo.length>70)undo.shift();redo.length=0}
 gesture=key
}
function travel(src,dst){
 if(!src.length||drag)return;
 dst.push(snapshot());({strokes,style,scope}=src.pop());gesture=null;sync();schedule(true)
}
function setTool(name){
 tool=name;for(const k of ['Ink','Erase','Pan'])$(k).classList.toggle('active',k===tool);
 board.style.cursor=tool==='Pan'||space?'grab':'crosshair';hover=null;schedule()
}
function modify(patch,key){
 if(drag)return;
 save(key);
 style={...style,...patch};
 if(scope!=='next')strokes=strokes.map((s,i)=>!s.erase&&(scope==='all'||+scope===i)?{...s,style:{...s.style,...patch}}:s);
 setTool('Ink');sync(false);schedule(true)
}
function sample(){
 const c=$('Sample'),q=c.getContext('2d');q.clearRect(0,0,c.width,c.height);
 q.save();q.scale(2,2);
 q.strokeStyle='#d1ded9';q.lineWidth=1;q.beginPath();q.arc(36,35,26,0,Math.PI*2);q.stroke();
 q.setLineDash([2,3]);q.beginPath();q.moveTo(7,35);q.lineTo(65,35);q.moveTo(36,6);q.lineTo(36,64);q.stroke();
 nib.tip(q,36,35,{...style,width:46},style.pressure/100,'#126b57');
 q.translate(82,35);q.scale(.185,.185);
 const points=Array.from({length:101},(_,i)=>[i*9,Math.sin(i*.04*Math.PI)*97,.56+.42*Math.sin(i*Math.PI/50),i*6+Math.sin(i*.06)*65]);
 nib.render(q,{points,style,pen:true});q.restore()
}
function sync(list=true){
 const count=strokes.filter(s=>!s.erase).length;
 $('Count').textContent=count+' stroke'+(count===1?'':'s');
 $('Undo').disabled=!undo.length;$('Redo').disabled=!redo.length;$('Clear').disabled=!strokes.length;
 $('Apply').disabled=!count||loading;
 if(list){
  const opts=[new Option('All ink','all'),new Option('New strokes only','next')];
  let i=0;
  strokes.forEach((s,j)=>{if(!s.erase)opts.push(new Option('Stroke '+(++i),String(j)))});
  $('Scope').replaceChildren(...opts);$('Scope').value=scope
 }
 $('Remove').hidden=scope==='all'||scope==='next';
 for(const btn of d.querySelectorAll('[data-nib]'))btn.setAttribute('aria-pressed',String(btn.dataset.nib===style.shape));
 for(const [k,f] of Object.entries(fields)){
   const v=style[k];f.range.value=v;f.output.textContent=v+f.unit;
   f.range.style.setProperty('--at',100*(v-f.range.min)/(f.range.max-f.range.min)+'%');
   f.row.hidden=(style.shape==='round'&&['angle','aspect'].includes(k))||(style.mode==='fixed'&&k==='response')
 }
 $('Mode').value=style.mode;
 $('Note').textContent=style.mode==='fixed'?'Constant pressure. The nib angle controls contrast on curves.':style.mode==='speed'?'Slow movement makes thicker strokes. Faster movement makes thinner lines.':'Uses reported pen pressure. Mouse and finger strokes use speed instead.';
 status();sample()
}
function status(){
 $('Status').textContent=$('Destination').value==='alternate'?'The current form will be kept.':info.g?.sourceGeometry?'Applying ink will replace the edited Bézier outline.':info.g?.calligraphy?'Applying resets placement to the drawing guides.':info.g?'Applying will replace the selected form.':'Save the project to keep editable strokes.'
}
function sizeBoard(){
 const w=board.clientWidth,h=board.clientHeight;if(!w||!h)return;
 const ratio=Math.min(window.devicePixelRatio||1,2);
 for(const c of [board,layer,live]){
   c.width=Math.round(w*ratio);c.height=Math.round(h*ratio)
 }
 view={w,h,ratio,unit:Math.min((w-16)/dims.w,(h-8)/dims.h)};schedule(true)
}
new ResizeObserver(()=>{if(d.open)sizeBoard()}).observe($('Pad'));
function resetView(){zoom=1;panX=panY=0;schedule(true)}
function schedule(rebuild=false){
 dirty=dirty||rebuild;
 if(!refreshId)refreshId=requestAnimationFrame(()=>{refreshId=0;if(d.open&&view)render()})
}
function toDrawing(c){
 const {w,h,ratio,unit}=view,s=unit*zoom;
 c.setTransform(ratio*s,0,0,ratio*s,ratio*(w/2+panX-500*s),ratio*(h/2+panY-500*s))
}
function drawingPoint(p){const {w,h,unit}=view;return [500+(p[0]-w/2-panX)/(unit*zoom),500+(p[1]-h/2-panY)/(unit*zoom)]}
function wipe(c){c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,board.width,board.height)}
function clip(c){c.beginPath();c.rect(dims.x,dims.y,dims.w,dims.h);c.clip()}
function render(){
 const {w,h,ratio,unit}=view,s=unit*zoom;
 if(dirty){
   const q=layer.getContext('2d');wipe(q);toDrawing(q);
   strokes.forEach((stroke,i)=>nib.render(q,stroke,scope===String(i)?'#126b57':'#162830'));
   dirty=false
 }
 wipe(ctx);ctx.save();toDrawing(ctx);clip(ctx);
 ctx.fillStyle='#fffefa';ctx.fillRect(dims.x,dims.y,dims.w,dims.h);
 const {guides:a,g,char}=info;
 const row=y=>1000*(a.top-y)/(a.top-a.bottom);
 const baseline=row(a.base),body=row(a.body);
 if($('Ref').value!=='none'){
   ctx.save();ctx.fillStyle='#e1e8e4';
   if($('Ref').value==='form'&&g){
     const k=1000/(a.top-a.bottom);
     ctx.translate(500,row(g.y));ctx.rotate(g.angle*Math.PI/180);ctx.scale(k*g.w/g.width,k*g.h/g.height);
     ctx.translate(-g.width/2,-g.height/2);ctx.fill(new Path2D(g.d))
   }else{
     ctx.font='400px GFMReference,Sylfaen,"Segoe UI"';
     const m=ctx.measureText(char),width=m.actualBoundingBoxLeft+m.actualBoundingBoxRight;
     const k=Math.min(1220/(width||400),(body<baseline?baseline-body:450)/(ctx.measureText('ა').actualBoundingBoxAscent||200),1090/Math.max(1,m.actualBoundingBoxAscent+m.actualBoundingBoxDescent));
     const y=clamp(baseline,m.actualBoundingBoxAscent*k-70,1070-m.actualBoundingBoxDescent*k);
     ctx.translate(500-width*k/2+m.actualBoundingBoxLeft*k,y);ctx.scale(k,k);ctx.fillText(char,0,0)
   }
   ctx.restore()
 }
 ctx.restore();
 if($('Lines').checked){
   ctx.save();ctx.scale(ratio,ratio);
   for(const [name,y] of [['Ascender',0],['Body',body],['Baseline',baseline],['Descender',1000]]){
     const line=Math.round(h/2+panY+(y-500)*s)+.5,base=name==='Baseline';
     ctx.strokeStyle=base?'#5b9a8c':'#b5c9c2';ctx.setLineDash(base?[]:[5,5]);ctx.beginPath();ctx.moveTo(0,line);ctx.lineTo(w,line);ctx.stroke();
     ctx.fillStyle=base?'#126b57':'#697f78';ctx.font='11px "Segoe UI"';ctx.fillText(name,12,line-6)
   }
   ctx.restore()
 }
 ctx.save();toDrawing(ctx);clip(ctx);ctx.resetTransform();
 if(drag?.stroke){
   const q=live.getContext('2d');wipe(q);q.drawImage(layer,0,0);toDrawing(q);nib.render(q,drag.stroke);
   ctx.drawImage(live,0,0)
 }else ctx.drawImage(layer,0,0);
 ctx.restore();
 if(hover&&!drag&&!pinch&&tool!=='Pan'&&!space){
   const [x,y]=drawingPoint(hover);toDrawing(ctx);
   nib.tip(ctx,x,y,tool==='Erase'?eraser:style,tool==='Erase'?1:style.pressure/100,tool==='Erase'?'#d65d4766':'#126b5766')
 }
 $('Fit').textContent=Math.round(zoom*100)+'%'
}
function magnify(f,x=view.w/2,y=view.h/2){
 const z=clamp(zoom*f,.5,6);
 panX=x-view.w/2+(panX+view.w/2-x)*z/zoom;panY=y-view.h/2+(panY+view.h/2-y)*z/zoom;
 zoom=z;schedule(true)
}
function position(e){const r=board.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top]}
function addPoint(e){
 const stroke=drag.stroke,[x,y]=drawingPoint(position(e)),prev=stroke.points.at(-1);
 if(prev&&Math.hypot(x-prev[0],y-prev[1])<.55)return;
 const force=e.pointerType==='pen'?clamp(e.pressure||prev?.[2]||.1,0,1):.5;
 stroke.points.push([round(clamp(x,-370,1370)),round(clamp(y,-290,1290)),Math.round(force*1000)/1000,round(Math.max(0,e.timeStamp-drag.time))])
}
function touchGeometry(){
 const [a,b]=Array.from(touches.values());
 return {x:(a[0]+b[0])/2,y:(a[1]+b[1])/2,dist:Math.max(1,Math.hypot(a[0]-b[0],a[1]-b[1]))}
}
board.onpointerdown=e=>{
 if(loading||!view||drag?.pen)return;
 const p=position(e),isTouch=e.pointerType==='touch',pen=e.pointerType==='pen';
 if(pen){touches.clear();pinch=null;drag=null}
 if(isTouch){
   touches.set(e.pointerId,p);board.setPointerCapture(e.pointerId);
   if(touches.size>=2){drag=null;hover=null;pinch=touchGeometry();schedule();return}
   if($('Only').checked&&tool!=='Pan')return
 }
 if(drag||pinch)return;
 board.focus({preventScroll:true});board.setPointerCapture(e.pointerId);gesture=null;
 const move=tool==='Pan'||space||e.button===1;
 if(move){drag={id:e.pointerId,start:p,x:panX,y:panY};board.style.cursor='grabbing';return}
 const [x,y]=drawingPoint(p);
 if(x<dims.x||x>dims.x+dims.w||y<dims.y||y>dims.y+dims.h)return;
 const erase=tool==='Erase'||e.button===2||e.button===5;
 drag={id:e.pointerId,time:e.timeStamp,pen,stroke:{points:[],style:{...(erase?eraser:style)},pen,erase}};
 addPoint(e);schedule()
};
board.onpointermove=e=>{
 const p=position(e);
 if(touches.has(e.pointerId))touches.set(e.pointerId,p);
 if(pinch&&touches.size>=2){
   const t=touchGeometry();magnify(t.dist/pinch.dist,pinch.x,pinch.y);panX+=t.x-pinch.x;panY+=t.y-pinch.y;pinch=t;return
 }
 if(!drag){hover=e.pointerType!=='touch'?p:null;schedule();return}
 if(drag.id!==e.pointerId)return;
 if(!drag.stroke){panX=drag.x+p[0]-drag.start[0];panY=drag.y+p[1]-drag.start[1];schedule(true);return}
 for(const q of e.getCoalescedEvents?.()||[])addPoint(q);
 addPoint(e);const stroke=drag.stroke;
 const force=stroke.pen?e.pressure:stroke.style.mode==='fixed'?stroke.style.pressure/100:nib.pressure(stroke,Math.floor(stroke.points.length*.88));
 $('Input').textContent=(stroke.pen?'Pen':e.pointerType==='touch'?'Touch':'Mouse')+' · '+Math.round(force*100)+'%';
 $('Meter').firstElementChild.style.width=Math.round(force*100)+'%';schedule()
};
function finish(e){
 touches.delete(e.pointerId);if(!touches.size)pinch=null;
 if(!drag||drag.id!==e.pointerId)return;
 if(drag.stroke&&e.type==='pointerup'){
   addPoint(e);save();strokes=[...strokes,drag.stroke];
   if(scope!=='all'&&scope!=='next'&&!drag.stroke.erase)scope=String(strokes.length-1);
   sync()
 }
 drag=null;hover=null;board.style.cursor=tool==='Pan'?'grab':'crosshair';schedule(true)
}
board.onpointerup=board.onpointercancel=board.onlostpointercapture=finish;
board.onpointerleave=()=>{hover=null;schedule()};
board.oncontextmenu=e=>e.preventDefault();
board.onwheel=e=>{e.preventDefault();if(!drag)magnify(Math.exp(-e.deltaY*.0018),...position(e))};
on('Ink',()=>setTool('Ink'));on('Erase',()=>setTool('Erase'));on('Pan',()=>setTool('Pan'));
on('Undo',()=>travel(undo,redo));on('Redo',()=>travel(redo,undo));
on('Fit',resetView);on('Minus',()=>magnify(.8));on('Plus',()=>magnify(1.25));
on('Clear',()=>{save();strokes=[];scope='all';sync();schedule(true)});
on('Remove',()=>{save();strokes=strokes.filter((_,i)=>String(i)!==scope);scope='all';sync();schedule(true)});
$('Scope').onchange=()=>{scope=$('Scope').value;if(strokes[scope])style={...strokes[scope].style};gesture=null;sync(false);schedule(true)};
$('Mode').onchange=()=>modify({mode:$('Mode').value});
$('Destination').onchange=status;
$('Lines').onchange=$('Ref').onchange=()=>schedule();
for(const b of d.querySelectorAll('[data-nib]'))b.onclick=()=>{
 const shape=b.dataset.nib;modify({shape,aspect:shapes[shape]})
};
on('Default',()=>modify({...defaults}));
on('Example',()=>{
 save();scope='all';setTool('Ink');$('Ref').value='none';resetView();
 const points=[],curves=[[540,334,374,398,700,480,612,647],[612,647,539,787,274,726,398,581]];
 for(const [x,y,a,b,c,f,g,h] of curves){
  for(let i=points.length?1:0;i<=80;i++){
   const t=i/80,u=1-t,at=(a,b,c,d)=>round(a*u**3+3*b*u*u*t+3*c*u*t*t+d*t**3);
   points.push([at(x,a,c,g),at(y,b,f,h),round(.64+.32*Math.sin(points.length*.055)),points.length*8])
  }
 }
 strokes=[{points,style:{...style},pen:true,erase:false}];sync();schedule(true)
});
d.onkeydown=e=>{
 e.stopPropagation();if(drag||e.target.matches('select,input'))return;
 const k=e.key.toLowerCase();
 if(e.ctrlKey||e.metaKey){if(k==='z'||k==='y'){e.preventDefault();$(k==='y'||e.shiftKey?'Redo':'Undo').click()}return}
 if(k===' '&&e.target===board){e.preventDefault();space=true;board.style.cursor='grab';schedule()}
 if(k==='p'||k==='h'||k==='e')setTool(k==='p'?'Ink':k==='h'?'Pan':'Erase');
 if(k==='['||k===']')modify({width:clamp(style.width+(k==='['?-5:5),5,260)},'keyboard')
};
d.onkeyup=e=>{if(e.code==='Space'){space=false;board.style.cursor=tool==='Pan'?'grab':'crosshair'}gesture=null};
function glyphFromInk(){
 // Render independently of display resolution, then trace only the painted area.
 const c=document.createElement('canvas'),s=1.5;
 c.width=dims.w*s;c.height=dims.h*s;
 const q=c.getContext('2d',{willReadFrequently:true});q.setTransform(s,0,0,s,-dims.x*s,-dims.y*s);
 for(const stroke of strokes)nib.render(q,stroke,'black');
 const a=q.getImageData(0,0,c.width,c.height).data;
 let l=c.width,r=-1,t=c.height,b=-1;
 for(let i=3;i<a.length;i+=4)if(a[i]>72){
   const x=(i>>2)%c.width,y=Math.floor((i>>2)/c.width);
   l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y)
 }
 if(r<l||b<t)return null;
 const crop=document.createElement('canvas');crop.width=r-l+17;crop.height=b-t+17;
 const out=crop.getContext('2d');out.fillStyle='#fff';out.fillRect(0,0,crop.width,crop.height);out.drawImage(c,8-l,8-t);
 const loc={resolution:1000},traced=traceInk(crop,{threshold:128,smooth:.8,cleanup:4},loc);
 if(!traced)return null;
 const {top,bottom}=info.guides,unit=(top-bottom)/1000,scale=crop.height*loc.scale/s*unit;
 const w=round(traced.width*scale),h=round(traced.height*scale);
 const metrics={w,h,x:round(45+w/2),y:round(top-(dims.y+(t-8+loc.top*crop.height)/s)*unit-h/2),angle:0,advance:Math.ceil(w+90)};
 return {...traced,...metrics,threshold:128,smooth:.8,cleanup:4,crop:crop.toDataURL(),calligraphy:{style,strokes,metrics}}
}
on('Apply',async()=>{
 if(loading||drag)return;
 loading=true;$('Apply').disabled=true;$('Status').textContent='Tracing the ink…';
 await new Promise(r=>setTimeout(r,18));
 if(!d.open){loading=false;return}
 try{
  const result=glyphFromInk();
  if(!result){$('Status').textContent='The page is blank. Add an ink stroke or undo the last erase.';return}
  const append=$('Destination').value==='alternate';
  d.close();accept(result,append)
 }finally{loading=false;$('Apply').disabled=false}
});
on('Close',()=>d.close());on('Cancel',()=>d.close());
d.onclose=()=>{touches.clear();drag=pinch=hover=null;undo.length=redo.length=0;strokes=[]};
window.openCalligraphy=(data,callback)=>{
 info=data;accept=callback;
 const {char,g,append,canAdd,icon}=info,existing=!append&&g?.calligraphy;
 scope='all';loading=false;space=false;drag=hover=pinch=gesture=null;touches.clear();
 undo.length=redo.length=0;strokes=existing?existing.strokes.slice():[];style={...(existing?existing.style:style)};
 $('Letter').textContent=char;$('Example').hidden=char!=='ა';
 $('Destination').replaceChildren(new Option(!g?'New letter':existing?'Update form':'Replace form','current'));
 if(canAdd)$('Destination').add(new Option('New alternate','alternate'));
 $('Destination').value=canAdd&&(append||!existing||g?.sourceGeometry)?'alternate':'current';
 $('Destination').hidden=!g;
 $('Ref').options[1].disabled=!g;$('Ref').value=existing?'none':g?'form':'type';
 $('Input').textContent='Ready';$('Meter').firstElementChild.style.width='0%';
 for(const [id,k] of Object.entries({Ink:'nib',Erase:'eraser',Undo:'undo',Redo:'redo',Pan:'hand',Minus:'minus',Plus:'plus',Close:'x',Remove:'trash'})){
   $(id).innerHTML=icon(k)+(id==='Ink'?'Pen':id==='Erase'?'Erase':'')
 }
 d.showModal();setTool('Ink');resetView();sizeBoard();sync();$('Side').scrollTop=0;board.focus({preventScroll:true})
};
})();
