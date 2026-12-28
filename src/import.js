(() => {
'use strict';
const dlg=document.createElement('dialog');
dlg.id='pageDialog';
dlg.innerHTML=`
<div class="pg-head">
  <h2>Import worksheet</h2><span id="pgName"></span>
  <button id="pgChoose" class="bordered" hidden>Change image</button>
  <button id="pgClose" aria-label="Close">✕</button>
</div>
<input id="pgFile" type="file" accept="image/png,image/jpeg,image/webp,image/bmp" hidden>
<div id="pgStart">
  <svg width="112" height="138" viewBox="0 0 112 138" fill="none" stroke="#77a698" stroke-width="1.6">
   <rect x="5" y="3" width="102" height="131" rx="7" fill="white"/>
   <g stroke="#136c59" stroke-width="2"><circle cx="15" cy="13" r="3"/><circle cx="97" cy="13" r="3"/><circle cx="97" cy="123" r="3"/><circle cx="15" cy="123" r="3"/></g>
   <path d="M17 26h78v78H17zM17 65h78M56 26v78" stroke="#d1e2dc"/>
   <g font-family="GFMReference" font-size="24" fill="#123a32" stroke="none"><text x="29" y="53">ა</text><text x="68" y="54">ბ</text><text x="29" y="91">გ</text><text x="65" y="90">დ</text></g>
   <path d="M28 121H84" stroke-width="5" stroke-dasharray="3 2 1 1 4 2"/>
  </svg>
  <h2>Drop a full worksheet here</h2>
  <p>Include all four corner targets and the code along the bottom.<br>Use a flat scan or a well-lit photo. Older sheets can be aligned manually.</p>
  <button id="pgBrowse" class="primary">Choose image</button>
  <small>PNG, JPEG, WebP or BMP · One page at a time</small>
</div>
<div id="pgAlign" hidden>
  <div class="pg-photo"><canvas id="pgPhoto"></canvas></div>
  <div class="pg-opts">
   <h2>Align page</h2><p id="pgAdvice"></p>
   <div class="pg-row"><button class="bordered" id="pgRotate">Rotate 90°</button><button class="bordered" id="pgRead">Read code</button></div>
   <label>Alignment<select id="pgType"><option value="marks">Four printed targets</option><option value="edges">Page corners · older sheets</option></select></label>
   <label>Box assignments<select id="pgMode"><option value="auto">From page code</option><option value="manual">Manual layout</option></select></label>
   <div id="pgManual">
    <label>Characters<select id="pgScript"></select></label>
    <label id="pgStringWrap" hidden>Characters in reading order<input type="text" id="pgString" maxlength="180"></label>
    <label>Boxes per page<select id="pgLayout"><option value="5">35 · 5 columns × 7 rows</option><option value="4">20 · 4 columns × 5 rows</option><option value="3">12 · 3 columns × 4 rows</option><option value="2">6 · 2 columns × 3 rows</option></select></label>
    <label>Worksheet style<select id="pgStyle"><option value="0">Handwriting</option></select></label>
    <div class="pg-row">
     <label>First pass<select id="pgFirst"></select></label>
     <label>Per letter<select id="pgRepeat"></select></label>
     <label>Page<select id="pgNum"></select></label>
    </div>
   </div>
   <p id="pgDetails"></p>
  </div>
</div>
<div id="pgReview" hidden>
  <div class="pg-tools">
    <button id="pgBack" class="bordered">Adjust alignment</button>
    <label>Ink threshold <input type="range" id="pgThreshold" min="60" max="215" value="140"><output id="pgVal">140</output></label>
    <label>Existing forms<select id="pgPolicy"><option value="skip">Keep existing</option><option value="replace">Replace selected</option><option value="append">Add as alternates</option></select></label>
  </div>
  <div id="pgLegend"><span id="pgInfo"></span><button id="pgAll">Select all</button><button id="pgNone">Clear</button></div>
  <div id="pgList"></div>
</div>
<div class="pg-foot">
 <span id="pgStatus" role="status"></span>
 <button id="pgCancel">Cancel</button><button id="pgNext" class="primary" hidden>Review letters</button><button id="pgImport" class="primary" hidden>Import</button>
</div>`;
document.body.append(dlg);
const $=id=>dlg.querySelector('#pg'+id);
for(const n of GFMGridSizes)$('Style').add(new Option(n+' × '+n+' pixels',n));
const show=(id,yes)=>$(id).hidden=!yes;
const tick=()=>new Promise(r=>setTimeout(r,15));
let project,sets,accept,photo,marks,meta,plan,page,entries=[],batch=[],seq=0,stage,view,drag,manualEdges,busy=false;
const scale=10;
const targets=[[11,11],[199,11],[199,286],[11,286]],edges=[[0,0],[210,0],[210,297],[0,297]];
function message(text,warning=false){$('Status').textContent=text;$('Status').classList.toggle('warn',warning)}
function step(name){
 stage=name;
 for(const k of ['Start','Align','Review'])show(k,k===name);
 show('Next',name==='Align');show('Import',name==='Review');show('Choose',name!=='Start');
}
function close(){dlg.close()}
dlg.onclose=()=>{seq++;entries=[];batch=[];page=photo=meta=null;drag=null;$('List').replaceChildren()};
$('Close').onclick=$('Cancel').onclick=close;
$('Choose').onclick=$('Browse').onclick=()=>$('File').click();
$('File').onchange=e=>{const file=e.target.files[0];e.target.value='';if(file)load(file)};
dlg.ondragover=e=>e.preventDefault();
dlg.ondrop=e=>{e.stopPropagation();e.preventDefault();if(e.dataTransfer.files[0])load(e.dataTransfer.files[0])};
dlg.onpaste=e=>{if(e.clipboardData.files[0]){e.stopPropagation();e.preventDefault();load(e.clipboardData.files[0])}};
function manual(){
 const start=+$('First').value;
 for(const opt of $('Repeat').options)opt.disabled=+opt.value+start>11;
 if(+$('Repeat').value+start>11)$('Repeat').value=11-start;
 const cols=+$('Layout').value,rows=cols===5?7:cols+1,size=+$('Style').value,repeat=+$('Repeat').value;
 const script=$('Script').value;
 const chars=script==='sequence'?[...$('String').value].filter(c=>c.trim()):script==='Custom'?project.custom:[...sets[script]];
 const items=chars.flatMap(ch=>Array.from({length:repeat},(_,i)=>({ch,index:start+i})));
 const count=cols*rows,number=Math.max(1,Math.ceil(items.length/count));
 const selected=Math.min(Number($('Num').value)||1,number);
 $('Num').replaceChildren(...Array.from({length:number},(_,i)=>new Option(String(i+1),String(i+1))));
 $('Num').value=selected;
 const a=project.guides;
 return {cols,rows,size,pixel:!!size,items:items.slice((selected-1)*count,selected*count),repeat,start,baseRatio:(a.top-a.base)/(a.top-a.bottom)}
}
function summary(p){
 const chars=p.items.filter(i=>i.ch);
 const script=Object.keys(sets).find(k=>chars.length&&chars.every(i=>sets[k].includes(i.ch)));
 return [script||'Custom',p.repeat===1?'Pass '+(p.start||1):p.repeat+' passes',p.pixel?p.size+' × '+p.size+' pixels':'Handwriting',p.items.length+' boxes'].join(' · ')
}
function layout(){
 const auto=!!meta&&$('Mode').value==='auto';
 $('Mode').options[0].disabled=!meta;
 show('Manual',!auto);show('StringWrap',$('Script').value==='sequence');
 plan=auto?meta:manual();
 $('Details').textContent=summary(plan);
 $('Next').disabled=!plan.items.length;
 $('Advice').textContent=manualEdges?'Drag the circles to the four corners of the paper. Check that the green boxes match your writing.':'Drag the circles to the centers of the four printed targets. The top edge is labeled. Use Read code after moving targets.';
 drawPhoto()
}
function toMarks(points){
 return targets.map(([x,y])=>mapSheetPoint(points,11+x*188/210,11+y*275/297))
}
function updatePoints(found){
 manualEdges=!found;
 marks=found?found.points:toMarks([[0,0],[photo.width,0],[photo.width,photo.height],[0,photo.height]]);
 meta=found?.meta||null;
 $('Mode').value=meta?'auto':'manual';
 $('Type').value=manualEdges?'edges':'marks';
 layout()
}
function align(){
 step('Align');layout();
 message(meta?'Page code read. Check the green boxes.':'Choose the printed layout or adjust the targets and read the code again.',!meta)
}
$('Type').onchange=()=>{manualEdges=$('Type').value==='edges';layout()};
$('Mode').onchange=layout;
$('Manual').onchange=layout;$('String').oninput=layout;
$('Back').onclick=()=>{seq++;align()};
$('Rotate').onclick=()=>{marks.unshift(marks.pop());meta=null;$('Mode').value='manual';layout();message('Check the top edge and read the code again.')};
$('Read').onclick=()=>{
 try{meta=readPageCode(photo,marks)}catch{meta=null}
 $('Mode').value=meta?'auto':'manual';align()
};
function drawPhoto(){
 if(!photo||stage!=='Align')return;
 const canvas=$('Photo'),ctx=canvas.getContext('2d'),w=canvas.clientWidth,h=canvas.clientHeight;
 if(!w||!h)return;
 const ratio=Math.min(devicePixelRatio,2),s=Math.min((w-48)/photo.width,(h-48)/photo.height);
 const dx=(w-photo.width*s)/2,dy=(h-photo.height*s)/2;
 canvas.width=w*ratio;canvas.height=h*ratio;ctx.scale(ratio,ratio);
 ctx.drawImage(photo,dx,dy,photo.width*s,photo.height*s);
 const pos=([x,y])=>[dx+x*s,dy+y*s];
 const path=points=>{ctx.beginPath();for(const xy of points)ctx.lineTo(...pos(xy));ctx.closePath();ctx.stroke()};
 ctx.strokeStyle='#008762';ctx.lineWidth=1.4;
 try{
 const map=([x,y])=>mapSheetPoint(marks,x,y);
 const anchor=manualEdges?edges.map(map):marks;
 path(anchor);
 for(const {x,y,w,h} of sheetBoxes(plan).slice(0,plan.items.length)){
   path([[x,y],[x+w,y],[x+w,y+h],[x,y+h]].map(map))
 }
 const points=anchor.map(pos);
 view={s,dx,dy,points,anchor};
 for(const [x,y] of points){
   ctx.beginPath();ctx.arc(x,y,9,0,Math.PI*2);ctx.fillStyle='#ffffffaa';ctx.fill();ctx.lineWidth=3;ctx.stroke();
   ctx.fillStyle='#126b57';ctx.fillRect(x-1.5,y-1.5,3,3)
 }
 const mx=(points[0][0]+points[1][0])/2,my=(points[0][1]+points[1][1])/2;
 ctx.fillRect(mx-20,my-9,40,18);ctx.fillStyle='white';ctx.textAlign='center';ctx.font='bold 11px Segoe UI';ctx.fillText('TOP',mx,my+4)
 }catch{message('Separate all four corners.',true)}
}
new ResizeObserver(drawPhoto).observe($('Photo'));
$('Photo').onpointerdown=e=>{
 if(!view||drag)return;
 const index=view.points.findIndex(([x,y])=>Math.hypot(e.offsetX-x,e.offsetY-y)<21);
 if(index<0)return;
 drag={index,pts:view.anchor.slice(),x:e.offsetX,y:e.offsetY};
 e.target.setPointerCapture(e.pointerId)
};
$('Photo').onpointermove=e=>{
 if(!drag)return;
 const {index,pts,x,y}=drag;
 const moved=pts.slice();
 moved[index]=[pts[index][0]+(e.offsetX-x)/view.s,pts[index][1]+(e.offsetY-y)/view.s];
 try{
 const next=manualEdges?toMarks(moved):moved;
 if(!next.every(([x,y],i)=>{
 const [u,v]=next[(i+1)%4],[a,b]=next[(i+2)%4];
 return (u-x)*(b-v)-(v-y)*(a-u)>100
 }))return;
 marks=next;drawPhoto()
 }catch{}
};
$('Photo').onlostpointercapture=()=>drag=null;
async function load(file){
 const id=++seq;
 entries=[];batch=[];page=null;meta=null;
 step('Start');message('Locating the page and reading its code…');
 $('Name').textContent=file.name;
 try{
 const img=await createImageBitmap(file);
 if(id!==seq){img.close();return}
 const k=Math.min(1,4000/Math.max(img.width,img.height));
 photo=document.createElement('canvas');photo.width=Math.round(k*img.width);photo.height=Math.round(k*img.height);
 const ctx=photo.getContext('2d',{willReadFrequently:true});
 ctx.fillStyle='white';ctx.fillRect(0,0,photo.width,photo.height);ctx.drawImage(img,0,0,photo.width,photo.height);img.close();
 await tick();if(id!==seq)return;
 const found=registerPage(photo);
 updatePoints(found);
 if(meta&&meta.items.some(i=>i.ch))await review();
 else{if(meta)$('Mode').value='manual';align()}
 }catch(e){if(id===seq){step('Start');message('Unable to read this page. Choose a clear PNG or JPEG image.',true)}}
}
function cut(rect){
 const c=document.createElement('canvas');
 c.width=Math.round(rect.w*scale);c.height=Math.round(rect.h*scale);
 const ctx=c.getContext('2d',{willReadFrequently:true});
 ctx.drawImage(page,rect.x*scale,rect.y*scale,c.width,c.height,0,0,c.width,c.height);
 // Normalize the paper level independently in each box, retaining its ink.
 const image=ctx.getImageData(0,0,c.width,c.height),a=image.data;
 const hist=new Uint32Array(256);
 for(let i=0;i<a.length;i+=4)hist[a[i]]++;
 let top=255,count=0;
 while(top>115&&count<a.length*.022)count+=hist[top--];
 const gain=255/(top+1),margin=plan.pixel?0:Math.round(scale*.46);
 for(let i=0;i<a.length;i+=4){
 const x=i/4%c.width,y=Math.floor(i/4/c.width);
 a[i]=a[i+1]=a[i+2]=(x<margin||x>=c.width-margin||y<margin||y>=c.height-margin)?255:a[i]*gain
 }
 ctx.putImageData(image,0,0);return c
}
function extract(c){
 const threshold=+$('Threshold').value,a=project.guides;
 const settings={threshold,weight:0,smooth:1,cleanup:14};
 if(plan.pixel){
 const result=gridFromScan(c,plan.size,a,threshold);
 if(!result)return null;
 const {x,y,w,h,angle,advance}=result;
 return {...settings,...result,original:result.crop,pixelMetrics:{x,y,w,h,angle,advance}}
 }
 const loc={},t=traceInk(c,settings,loc);
 if(!t||t.width*t.height<105)return null;
 const span=a.top-a.bottom,unit=loc.scale*span;
 const w=+(unit*t.width).toFixed(1),h=+(unit*t.height).toFixed(1);
 if(!w||!h)return null;
 const y=a.base+span*(plan.baseRatio-loc.top)-h/2;
 const data=c.toDataURL();
 return {...settings,...t,original:data,crop:data,x:45+w/2,y:Math.round(y*10)/10,w,h,angle:0,advance:Math.round(w+90)}
}
function summarize(){
 const policy=$('Policy').value,counts={},used=new Set();
 batch=[];
 for(const entry of entries){
 const {g,ch,index,node,check,status}=entry;
 const existing=project.glyphs[ch];
 const old=existing?1+(existing.variants?.length||0):0;
 const count=counts[ch]??old;
 const slot=policy==='append'?count:index-1;
 const conflict=slot<old;
 const invalid=!ch||!ch.trim()||[...ch].length!==1||/[\uD800-\uDFFF]/u.test(ch);
 const why=!g?'Empty':invalid?'Set letter':slot>=10?'Full':slot>count?'Need pass '+(count+1):conflict&&policy==='skip'?'Exists':used.has(ch+':'+slot)?'Duplicate':'';
 check.disabled=!!why;
 node.classList.toggle('excluded',!!why||!check.checked);
 status.textContent=why||(!check.checked?'Skipped':(conflict?'Replace ':'')+(slot?'Pass '+(slot+1):'Base'));
 if(why||!check.checked)continue;
 used.add(ch+':'+slot);counts[ch]=Math.max(count,slot+1);batch.push({ch,slot,g})
 }
 const n=batch.length,empty=entries.filter(e=>!e.g).length;
 $('Import').disabled=busy||!n;$('Import').textContent='Import '+n+' form'+(n===1?'':'s');
 message(n+' selected · '+empty+' empty · '+(entries.length-n-empty)+' skipped'+(n?'  ·  Undo reverses the whole import.':''))
}
function addCard(data,saved){
 const node=document.createElement('div');node.className='pg-card';
 node.innerHTML='<label><input type="checkbox" checked><canvas width="180" height="130"></canvas></label><div><input type="text" aria-label="Assigned character" maxlength="2"><small></small></div>';
 const [check,input]=node.querySelectorAll('input'),status=node.querySelector('small');
 const {g}=data;
 const original=data.ch;
 const preserve=saved?.original===original&&saved?.index===data.index;
 const ch=preserve?saved.ch:original;
 if(preserve)check.checked=saved.check.checked;
 const entry={...data,ch,original,node,check,status};
 check.onchange=summarize;input.value=ch;
 input.oninput=()=>{entry.ch=input.value;summarize()};
 input.onfocus=()=>input.select();
 const ctx=node.querySelector('canvas').getContext('2d');
 if(g){
 const s=Math.min(154/g.width,112/g.height);
 ctx.translate((180-g.width*s)/2,(130-g.height*s)/2);ctx.scale(s,s);
 ctx.fillStyle='#172830';ctx.fill(new Path2D(g.d))
 }else{
 ctx.fillStyle='#93a6a1';ctx.font='26px Segoe UI';ctx.textAlign='center';ctx.fillText('—',90,74)
 }
 $('List').append(node);entries.push(entry)
}
async function review(){
 const id=++seq;busy=true;step('Review');$('Import').disabled=true;
 $('List').inert=true;$('All').disabled=$('None').disabled=$('Threshold').disabled=true;
 message('Aligning worksheet…');
 const previous=entries;
 entries=[];batch=[];$('List').replaceChildren();
 $('Info').textContent=(meta&&$('Mode').value==='auto'?'Code read · ':'')+summary(plan);
 try{
 await tick();if(id!==seq)return;
 page=rectifyPage(photo,marks,scale);
 const boxes=sheetBoxes(plan);
 for(let i=0;i<plan.items.length;i++){
 if(i%4===0){
 message('Tracing box '+(i+1)+' of '+plan.items.length+'…');
 await tick();if(id!==seq)return
 }
 const g=extract(cut(boxes[i]));
 addCard({...plan.items[i],g},previous[i])
 }
 busy=false;$('List').inert=false;$('All').disabled=$('None').disabled=$('Threshold').disabled=false;
 summarize()
 }catch(e){if(id===seq){align();message('Unable to extract these boxes. Check the alignment and layout.',true)}}
}
$('Next').onclick=review;
$('Policy').onchange=summarize;
$('Threshold').oninput=()=>$('Val').textContent=$('Threshold').value;
$('Threshold').onchange=review;
$('All').onclick=()=>{entries.forEach(e=>e.check.checked=true);summarize()};
$('None').onclick=()=>{entries.forEach(e=>e.check.checked=false);summarize()};
$('Import').onclick=()=>{if(batch.length){accept(batch);close()}};
window.openPageImport=(options,callback,file)=>{
 ({project,sets}=options);accept=callback;entries=[];batch=[];meta=null;
 $('Script').replaceChildren();
 for(const k of Object.keys(sets))if(sets[k]||project.custom.length)$('Script').add(new Option(k,k));
 $('Script').add(new Option('My selection','sequence'));
 $('Script').value=options.script;
 $('Name').textContent='';
 $('Threshold').value=140;$('Val').textContent='140';$('Policy').value='skip';
 for(const el of [$('First'),$('Repeat')])el.replaceChildren(...Array.from({length:10},(_,i)=>new Option(i+1,i+1)));
 $('Layout').value='5';$('Style').value='0';$('Repeat').value='1';$('Num').replaceChildren();
 step('Start');message('Your images stay on this computer.');
 dlg.showModal();if(file)load(file)
}
})();
