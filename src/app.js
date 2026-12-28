(() => {
'use strict';
const $=id=>document.getElementById(id), on=(id,fn)=>$(id).onclick=fn;
const icons={
 install:'M4 3h16v12H4ZM12 18v3m-4 0h8M12 5v7m-3-3 3 3 3-3',
 adjust:'M3 6h5m4 0h9M3 12h10m4 0h4M3 18h3m4 0h11M8 4h4v4H8zM13 10h4v4h-4zM6 16h4v4H6z',
 tools:'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 17h6m-3-3v6',
 nib:'M4 20 6 8l10-5 5 5-5 10-12 2Zm0 0 6-6m-1-2a2 2 0 1 0 4 0 2 2 0 1 0-4 0M14 4l6 6',
 kern:'M3 4v16M21 4v16M6 12h12M9 9l-3 3 3 3m6-6 3 3-3 3',
 page:'M4 3h16v18H4zM8 7h8M8 11h2m4 0h2M8 15h2m4 0h2',
 curve:'M2 14h4v4H2zM18 6h4v4h-4zM6 16C14 16 10 8 18 8M4 14V5m16 5v9M2 5h4m12 14h4',
 pixels:'M3 3h6v6H3zM9 9h6v6H9zM15 15h6v6h-6zM15 3h6v6h-6zM3 15h6v6H3z',
 forms:'M8 3h13v13H8zM4 8H3v13h13v-1',
 pencil:'M4 16 16 4q2-2 4 0t0 4L8 20l-5 1z M14 6l4 4',
 plus:'M5 12h14M12 5v14',minus:'M5 12h14',x:'M5 5l14 14M5 19 19 5',
 folder:'M3 9V5q0-1 1-1h6l2 3h8v2M2 10h20l-3 10H3Z',
 save:'M4 3h13l4 4v14H3V3zM8 3v6h8V3M7 21v-8h10v8',
 print:'M6 9V3h12v6M6 17H3V9h18v8h-3M6 14h12v7H6ZM16 11h2',
 download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
 help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 5 2.3q-2 1-2 2.7M12 17h.1',
 scan:'M3 8V3h5m8 0h5v5m0 8v5h-5M8 21H3v-5M2 12h20M8 8h8M8 16h8',
 undo:'M9 5 4 10l5 5M5 10h9q6 0 6 6v3',redo:'M15 5l5 5-5 5m4-5h-9q-6 0-6 6v3',
 pointer:'M4 3l16 10-7 1-4 7Z',hand:'M6 14V6a2 2 0 0 1 4 0v6-8a1.8 1.8 0 0 1 3.6 0v8-7a1.8 1.8 0 0 1 3.6 0v8-5a1.8 1.8 0 0 1 3.6 0v7c0 8-10 9-14 4l-5-6q-1-4 4.2 1Z',
 ruler:'M3 6h18v12H3zM7 6v6m5-6v4m5-4v6',grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
 fit:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
 reset:'M3 11a9 9 0 1 1 2 7M3 4v7h7',
 lock:'M6 10h12v11H6zM8 10V7a4 4 0 0 1 8 0v3',unlock:'M6 10h12v11H6zM8 10V7a4 4 0 0 1 8 0',
 trash:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
 eraser:'M3 14 14 3l7 7-11 11H8l-5-5zM8 9l7 7m-6 5h12'
};
const icon=k=>'<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="'+icons[k]+'"/></svg>';
document.querySelectorAll('[data-i]').forEach(el=>el.innerHTML=icon(el.dataset.i));
const alphabet='აბგდევზთიკლმნოპჟრსტუფქღყშჩცძწჭხჯჰ';
const names='An Ban Gan Don En Vin Zen Tan In Kan Las Man Nar On Par Zhar Rae San Tar Un Phar Khar Ghan Qar Shin Chin Can Jil Cil Char Xan Jhan Hae'.split(' ');
const range=(cp,n)=>Array.from({length:n},(_,i)=>String.fromCodePoint(cp+i)).join('');
const sets={'Mkhedruli':alphabet,'Mtavruli':range(0x1c90,33),'Asomtavruli':range(0x10a0,38)+'ჇჍ','Nuskhuri':range(0x2d00,38)+'ⴧⴭ','Georgian extended':range(0x10f1,15)+range(0x1cb1,10)+range(0x1cbd,3),'Numbers & marks':'0123456789.,:;!?…-–—()[]«»„“”/₾%+@&','Latin':range(65,26)+range(97,26),'Custom':''};
for(const label in sets)$('script').add(new Option(label,label));
const defaults={top:750,body:450,base:0,bottom:-250}, keys=Object.keys(defaults), labels=['Ascender','Body line','Baseline','Descender'];
const detection={threshold:160,weight:0,cleanup:8,smooth:1};
const limit=(x,min,max)=>Math.max(min,Math.min(max,x)), rnd=x=>Math.round(x*10)/10;
let project, selected='ა', script='Mkhedruli', locked=true, grid=true, lines=true, panning=false, spaceHeld=false, zoom=1, px=0,py=0, drag, source, epoch=0;
let formIndex=0;
const baseGlyph=()=>project.glyphs[selected];
const glyph=()=>formIndex?baseGlyph()?.variants?.[formIndex-1]:baseGlyph(), chars=()=>script==='Custom'?project.custom:[...sets[script]];
const empty=name=>({version:2,contextual:true,name,space:280,sample:false,guides:{...defaults},custom:[],glyphs:{},kerning:{},proof:'დედა'});
function canvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c}
function decode(url){return new Promise((ok,fail)=>{const im=new Image(); im.onload=()=>{const c=canvas(im.width,im.height);c.getContext('2d').drawImage(im,0,0);ok(c)};im.onerror=()=>fail(new Error('The crop image could not be loaded.'));im.src=url})}
// Measure the rotated ink itself so all four writing ranges remain precise.
const boxes=new WeakMap();
function bounds(g){
 if(boxes.has(g))return boxes.get(g);
 let box={x1:-g.w/2,x2:g.w/2,y1:-g.h/2,y2:g.h/2};
 if(g.angle){
 const r=g.angle*Math.PI/180,cos=Math.cos(r),sin=Math.sin(r);
 const path=new opentype.Path(),tokens=g.d.split(' ');
 let n=0;
 function pt(){
 const x=(+tokens[n++]/g.width-.5)*g.w,y=(+tokens[n++]/g.height-.5)*g.h;
 return [x*cos-y*sin,x*sin+y*cos]
 }
 while(n<tokens.length){
 switch(tokens[n++]){
 case 'M':path.moveTo(...pt());break;
 case 'L':path.lineTo(...pt());break;
 case 'C':path.curveTo(...pt(),...pt(),...pt());break;
 case 'Q':path.quadTo(...pt(),...pt());break;
 case 'Z':path.close();break
 }
 }
 box=path.getBoundingBox()
 }
 boxes.set(g,box);return box
}
function fitted(g,kind){
 const {base,body,bottom,top}=project.guides;
 const high=kind===1||kind===3?top:body,low=kind>=2?bottom:base;
 const b=bounds(g),factor=Math.min((high-low)/(b.y2-b.y1),6000/g.w,6000/g.h);
 const h=Math.max(1,rnd(g.h*factor)),w=Math.max(1,rnd(g.w*factor));
 return {...g,h,w,x:rnd(45-b.x1*factor),y:rnd(high+b.y1*factor),advance:Math.ceil((b.x2-b.x1)*factor+90)};
}
function makeGlyph(c,kind=0){
 let settings=detection,t=traceInk(c,settings);
 if(!t){settings={...detection,threshold:205};t=traceInk(c,settings)}
 if(!t)return null;
 const data=c.toDataURL();
 return fitted({...t,...settings,crop:data,original:data,w:t.width,h:t.height,angle:0},kind);
}
// When removing dust shrinks the crop, keep the chosen height, any intentional
// stretch and both side bearings. Stroke changes stay inside the chosen box.
function retraced(g,t){
 const stretch=(g.w/g.h)/(g.width/g.height);
 const w=limit(rnd(g.h*stretch*t.width/t.height),1,6000);
 const result={...g,...t,w};
 const b=bounds(g),next=bounds(result);
 result.x=rnd(g.x+b.x1-next.x1);
 result.advance=limit(Math.round(g.advance+next.x2-next.x1-b.x2+b.x1),1,9000);
 return result
}
// These five ink drawings are independent of any installed font.
function examples(){
 project=empty('Ink Study');project.sample=true;
 const shapes=[
 [320,400,0,'M166 21 C101 27 78 87 123 131 C158 165 233 182 233 264 C233 327 198 365 143 361 C70 357 78 294 99 246 C60 249 24 281 26 321 C29 402 213 411 270 319 C316 245 269 181 207 145 C128 100 110 76 166 21Z'],
 [365,560,1,'M44 28 Q75 12 172 36 Q245 48 244 112 L242 190 C402 277 357 541 179 541 C-15 541 -39 270 182 189 L183 111 Q183 68 94 63 Q132 142 61 166 Q85 88 44 28Z M206 217 C42 290 60 515 184 512 C303 507 297 278 206 217Z'],
 [355,570,2,'M96 181 C-19 168 6 23 148 21 Q254 21 250 119 L247 212 C412 330 339 548 172 548 C-14 548 25 299 185 213 L188 113 C187 9 36 44 96 181Z M210 244 C69 329 78 523 176 518 C261 517 315 344 210 244Z'],
 [620,540,2,'M322 81 C224 -34 27 20 22 188 C16 361 263 404 418 464 Q262 429 177 465 L164 500 Q314 470 522 522 Q547 480 469 438 C345 369 81 338 84 175 C88 39 236 8 290 124 C203 277 352 416 507 336 C645 265 607 23 450 20 Q373 20 322 81Z M338 129 C396 -8 540 44 527 199 C514 367 299 367 338 129Z'],
 [300,550,2,'M80 209 C-17 213 -5 20 150 20 Q284 19 277 173 L272 344 C262 584 2 586 18 389 Q21 344 83 329 C43 557 200 532 208 353 L213 157 C222 3 39 17 80 209Z']
 ];
 shapes.forEach(([w,h,k,d],i)=>{const c=canvas(w,h),ctx=c.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,w,h);ctx.fillStyle='#171916';ctx.fill(new Path2D(d),'evenodd');project.glyphs[alphabet[i]]=makeGlyph(c,k)});
 const alt=canvas(330,400),ctx=alt.getContext('2d');
 ctx.fillStyle='#fff';ctx.fillRect(0,0,330,400);ctx.fillStyle='#101710';
 ctx.fill(new Path2D('M135 24 C76 59 104 118 151 149 C217 193 269 240 219 317 C176 378 68 368 97 256 C16 293 13 393 153 379 C245 373 301 299 283 218 C267 148 127 142 135 24Z'));
 project.glyphs['ა'].variants=[makeGlyph(alt)];
 project.proof='დედა  ბაგე  ბადე  ააა';
}
let toastTimer;
function toast(msg){$('toast').textContent=msg;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,3700)}
let history=[],future=[];
function snapshot(){return {project,selected,script,formIndex}}
function before(state=snapshot()){history.push(state);if(history.length>60)history.shift();future.length=0;updateHistory()}
function updateHistory(){$('undo').disabled=!history.length;$('redo').disabled=!future.length}
function travel(from,to){if(!from.length)return;to.push(snapshot());({project,selected,script,formIndex=0}=from.pop());refresh();persist()}
on('undo',()=>travel(history,future));on('redo',()=>travel(future,history));
function put(g){
 const glyphs={...project.glyphs},base=baseGlyph(),variants=[...(base?.variants||[])];
 if(formIndex){
   if(g)variants[formIndex-1]=g;
   else{variants.splice(formIndex-1,1);formIndex=Math.min(formIndex,variants.length)}
   glyphs[selected]={...base,variants}
 }else if(g)glyphs[selected]={...g,variants};
 else if(variants.length)glyphs[selected]={...variants.shift(),variants};
 else delete glyphs[selected];
 project={...project,glyphs}
}
const extension=()=>window.GFMExtend&&project.sourceFont?.extension;
const sourceLocked=()=>!!project.sourceFont&&!extension();
const originalForms=()=>project.sourceFont?.ids[selected]?.length||0;
const maxForms=()=>extension()?Math.min(10,Math.max(1,originalForms())+extension().sets.length):10;
function commitForm(g,append=false){
 if(sourceLocked()&&(append||!glyph())){toast('Choose an existing form to preserve the imported layout.');return}
 if(append&&baseGlyph()&&1+(baseGlyph().variants?.length||0)>=maxForms()){toast('No free alternate slots.');return}
 before();
 if(append&&baseGlyph())formIndex=(baseGlyph().variants?.length||0)+1;
 put(g);resetView();refresh();persist()
}
/* PROJECTS */
/* METADATA */
function showForm(title,desc,initial,ok,accept,max=52,summary){
 showRights('importRights','');
 const panel=$('fontSummary');panel.hidden=!summary;panel.replaceChildren();
 if(summary){
   for(const [label,total] of Object.entries(summary)){
     const box=document.createElement('div'),number=document.createElement('b');
     number.textContent=total.toLocaleString('en-US');box.append(number,label);panel.append(box)
   }
 }
 $('formTitle').textContent=title;$('description').textContent=desc;$('confirm').textContent=ok;$('entry').hidden=initial===null;$('entry').value=initial??'';$('entry').maxLength=max;$('formError').textContent='';
 $('promptForm').onsubmit=e=>{e.preventDefault();const error=accept($('entry').value);if(error){$('formError').textContent=error;return}$('formDialog').close()};
 $('formDialog').showModal();if(initial!==null){$('entry').focus();$('entry').select()}
}
on('cancel',()=>$('formDialog').close());on('help',()=>$('guideDialog').showModal());
on('projectName',openMetadata);
on('newFont',()=>showForm('New Georgian font','Start with empty letter boxes in a new project tab.','My Georgian','Create font',name=>{
 if(!name.trim())return 'Enter a name.';switchProject(empty(name.trim()))
}));
function download(data,ext,type,name=project.name){
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data],{type}));a.download=name.replace(/[\\/:*?"<>|]/g,'_')+ext;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
on('save',()=>{saveTab(activeTab);toast('Editable GFM project downloaded.')});
on('export',()=>{
 const note=GFMRights.inspect(project);
 if(!note)return exportCurrentFont();
 showRights('exportRights',note);
 $('exportReview').showModal()
});
async function exportCurrentFont(){
 const active=project,kind=project.sourceFont?.kind||'otf';
 try{const bytes=buildFont(active);const face=new FontFace('GFMCheck',bytes);await face.load();
 if(project!==active)throw Error('Project changed. Export again.');
 const count=alternateCount();
 download(bytes,'.'+kind,'font/'+kind);toast(kind.toUpperCase()+' exported · '+Object.keys(project.glyphs).length+' characters'+(count?' · '+count+' alternate'+(count===1?'':'s'):''))}
 catch(e){toast('Export failed. '+e.message)}
}
function validate(p){
 const bad=()=>{throw Error('Choose a valid GFM project file.')};
 if(![1,2].includes(p?.version)||typeof p.name!=='string'||typeof p.proof!=='string'||p.proof.length>256||!Array.isArray(p.custom)||!p.glyphs||!p.guides||!Number.isFinite(p.space))bad();
 if(p.kerning!==undefined){
   if(!p.kerning||typeof p.kerning!=='object'||Array.isArray(p.kerning))bad();
   for(const [pair,value] of Object.entries(p.kerning)){
     if([...pair].length!==2||/\s/u.test(pair)||!Number.isInteger(value)||Math.abs(value)>(p.sourceFont?32768:1000))bad()
   }
 }
 if(!keys.every((k,i)=>Number.isFinite(p.guides[k])&&Math.abs(p.guides[k])<=3000&&(!i||p.guides[keys[i-1]]>p.guides[k])))bad();
 for(const ch of [...p.custom,...Object.keys(p.glyphs)])if(typeof ch!=='string'||[...ch].length!==1)bad();
 for(const base of Object.values(p.glyphs)){
 if(base.variants!==undefined&&(!Array.isArray(base.variants)||base.variants.length>(p.sourceFont?65535:9)))bad();
 for(const g of [base,...base.variants||[]]){
 if(g!==base&&g.variants)bad();
 if(g.calligraphy&&!validCalligraphy(g.calligraphy))bad();
 for(const s of [g.sourceGeometry,g.vector].filter(Boolean)){
 if(!['x','y','w','h','width','height'].every(k=>Number.isFinite(s[k])&&Math.abs(s[k])<=10000)||Math.min(s.w,s.h,s.width,s.height)<=0||typeof s.d!=='string'||!/^[MLQCZ0-9. -]+$/.test(s.d))bad()
 }
 if(g.pixels){
 const {size,cells}=g.pixels;
 if(!GFMGridSizes.includes(size)||!Array.isArray(cells)||cells.length!==size**2||!cells.every(v=>Number.isInteger(v)&&v>=0&&v<=5)||!GFMInk.valid(g.pixels))bad();
 if(!['x','y','w','h','angle','advance'].every(k=>Number.isFinite(g.pixelMetrics?.[k])&&Math.abs(g.pixelMetrics[k])<=10000))bad()
 }
 if(!g||!['x','y','angle','w','h','width','height','advance',...Object.keys(detection)].every(k=>Number.isFinite(g[k])&&Math.abs(g[k])<=10000)||Math.min(g.w,g.h,g.width,g.height)<=0||g.advance<0||typeof g.d!=='string'||!/^[MLQCZ0-9. -]+$/.test(g.d)||(!g.vector&&![g.crop,g.original].every(s=>typeof s==='string'&&s.startsWith('data:image/png;base64,'))))bad();
 }}
 if(p.sourceFont)GFMFontIO.validateSource(p);
 restoreRights(p);
 GFMRights.checkProject(p);
 return p
}
on('open',()=>$('projectFile').click());
$('projectFile').onchange=e=>{const f=e.target.files[0];e.target.value='';if(f)openFile(f)};
if(/* MERGE_PREVIEW */false){
 const merge=document.createElement('button'),file=document.createElement('input');
 merge.id='mergeLetters';merge.className='bordered';merge.hidden=true;
 merge.style.cssText='flex:none;margin-block:6px;min-height:40px;white-space:normal';
 merge.textContent='Add script from .gfm';
 file.type='file';file.id='letterFile';file.accept='.gfm,.json';file.hidden=true;
 $('add').after(merge,file);
 merge.onclick=()=>file.click();
 file.onchange=async()=>{
   const src=file.files[0],target=project,group=script;
   file.value='';
   if(!src||!extension())return;
   try{
     const other=validate(JSON.parse(await src.text()));
     if(target!==project||group!==script)return;
     const list=[...(sets[group]||other.custom)].filter(ch=>other.glyphs[ch]&&!target.glyphs[ch]);
     if(!list.length)return toast('No missing '+group+' letters in this file. Choose a different character set first.');
     const max=extension().sets.length;
     const forms=list.reduce((sum,ch)=>sum+(other.glyphs[ch].variants?.length||0),0);
     if(list.some(ch=>(other.glyphs[ch].variants?.length||0)>max))return toast('Not enough free stylistic sets for all these forms. The project was unchanged.');
     const copy=g=>{
       const {gid,feature,variants,bearing,...v}=g;
       const shift=target.guides.base-other.guides.base;
       if(shift){
         v.y+=shift;
         for(const k of ['vector','sourceGeometry','pixelMetrics'])if(v[k])v[k]={...v[k],y:v[k].y+shift};
         if(v.calligraphy)v.calligraphy={...v.calligraphy,metrics:{...v.calligraphy.metrics,y:v.calligraphy.metrics.y+shift}}
       }
       return v
     };
     showForm('Add '+group+' from '+other.name+'?', 'Add '+list.length+' missing characters and '+forms+' alternates. Existing characters and kerning stay unchanged. Donor kerning is excluded. New forms use stylistic sets. Undo reverses the entire addition.',null,'Add letters',()=>{
       const glyphs={...target.glyphs};
       for(const ch of list){
         const g=other.glyphs[ch];
         glyphs[ch]={...copy(g),variants:(g.variants||[]).map(copy)}
       }
       const sources=GFMRights.combined(GFMRights.sources(target),GFMRights.transfer(other));
       if(sources.length>512)return 'Too many font sources for one project.';
       before();
       project={...target,glyphs,sources,custom:group==='Custom'?[...new Set([...target.custom,...list])]:target.custom,proof:group==='Mkhedruli'?'ქართული ენა   დედა   ააა':list.slice(0,12).join('')};
       select(list[0]);resetView();persist();toast('Added '+list.length+' characters. Rename the font before installing a test copy.')
     })
     showRights('importRights',GFMRights.inspect(target,GFMRights.transfer(other)))
   }catch(e){toast('Could not read the source project. '+e.message)}
 }
}
let importing=false;
async function openFile(f){
 if(importing||document.querySelector('dialog[open]'))return;
 importing=true;$('open').disabled=true;
 const isFont=/\.(otf|ttf)$/i.test(f.name);
 try{
   if(isFont){
     if(f.size>32*1024*1024)throw Error('Choose a standalone font up to 32 MB.');
     toast('Reading outlines and layout…');
     const bytes=await f.arrayBuffer();
     GFMFontIO.unpack(new Uint8Array(bytes));
     await new FontFace('GFMImportCheck',bytes).load();
     const result=GFMFontIO.importFont(bytes,f.name,sets),p=validate(result.project);
     $('toast').hidden=true;
     const counts={'Characters':Object.keys(p.glyphs).length,'Alternates':Object.values(p.glyphs).reduce((sum,g)=>sum+g.variants.length,0),'Editable pairs':Object.keys(p.kerning).length};
     showForm('Import '+p.name+'?',result.message+'\n\nThe font opens in a new tab.',null,'Import '+result.kind.toUpperCase(),()=>{
       switchProject(p);toast('Font imported. Choose a glyph, then Bézier or Forms.')
     },52,counts)
     showRights('importRights',GFMRights.inspect(p))
   }else{
     const p=validate(JSON.parse(await f.text()));
     showForm('Open '+p.name+'?','Open the project in a new tab. Your other projects stay open.',null,'Open',()=>{switchProject(p)})
     showRights('importRights',GFMRights.inspect(p))
   }
 }catch(e){toast(isFont?'Cannot import font. '+e.message:'Choose a valid GFM project or standalone OTF or TTF font.')}
 finally{importing=false;$('open').disabled=false}
}
function select(ch){
 selected=ch;formIndex=0;script=Object.keys(sets).find(k=>sets[k].includes(ch))||'Custom';refresh();
 window.gfmShowCanvas?.();
}
on('add',()=>showForm(sourceLocked()?'Find a glyph':'Add a symbol',sourceLocked()?'Type or paste a character from the imported font.':'Type or paste a single character, including Georgian historical letters or punctuation.','','Select',v=>{
 if([...v].length!==1||!v.trim())return 'Enter one character.';
 if(sourceLocked()&&!project.glyphs[v])return 'That character is absent from the imported font.';
 if(!Object.values(sets).join('').includes(v)&&!project.custom.includes(v)){before();project={...project,custom:[...project.custom,v]};persist()}
 select(v);$('tiles').querySelector('.chosen')?.scrollIntoView({block:'nearest'})
},8));
$('script').onchange=e=>{script=e.target.value;if(!chars().length){$('script').value=Object.keys(sets).find(k=>sets[k].includes(selected))||'Custom';script=$('script').value;$('add').click();return}formIndex=0;selected=(project.sourceFont&&chars().find(ch=>project.glyphs[ch]))||chars()[0];refresh()};
function refresh(){
 epoch++;source=null;const g=glyph(),stamp=epoch;
 if(g?.crop)decode(g.crop).then(c=>{if(stamp===epoch)source=c}).catch(e=>toast(e.message));
 $('family').textContent=project.name;$('sample').hidden=!project.sample&&!project.sourceFont;
 const retained=!!project.sourceFont,kind=project.sourceFont?.kind.toUpperCase()||'OTF';
 $('sample').textContent=retained?kind:'Sample';
 $('export').title='Export '+kind+' font';
 $('add').innerHTML=sourceLocked()?icon('pointer')+'Find glyph':icon('plus')+'Add symbol';
 if($('mergeLetters'))$('mergeLetters').hidden=!extension();
 $('importPage').disabled=retained;
 $('importPage').title=retained?'Start a new font to import a worksheet.':'Import a full worksheet';
 for(const id of ['scan','pixels','calligraphy','repair','forms'])$(id).disabled=sourceLocked()&&!g;
 $('script').value=script;$('tiles').replaceChildren();
 const list=chars();
 $('count').textContent=list.filter(ch=>project.glyphs[ch]).length+' / '+list.length;
 for(const ch of list){const b=document.createElement('button');b.textContent=ch;b.className=(ch===selected?'chosen ':'')+(project.glyphs[ch]?'done':'');b.title=ch+' · U+'+ch.codePointAt(0).toString(16).toUpperCase().padStart(4,'0');b.onclick=()=>select(ch);$('tiles').append(b)}
 $('letter').textContent=selected;$('letterName').textContent=names[alphabet.indexOf(selected)]||'';
 $('unicode').textContent='U+'+selected.codePointAt(0).toString(16).toUpperCase().padStart(4,'0');
 $('place').hidden=!!g||sourceLocked();
 const pixels=!!g?.pixels,pen=!!g?.calligraphy;
 $('repair').innerHTML=pixels?icon('pixels')+'Edit grid':pen?icon('nib')+'Edit ink':icon('pencil')+(g?'Repair':'Draw');
 $('repair').title=pixels?'Edit pixel cells':pen?'Edit calligraphy strokes':'Paint or erase ink';
 $('bezier').disabled=!g;
 $('vectorPanel').hidden=!g?.sourceGeometry;
 $('stroke').hidden=$('inkPanel').hidden=pixels||pen||!!g?.sourceGeometry||!!g?.vector;
 $('fontSource').hidden=!g?.vector||!!g.sourceGeometry;
 $('outlineType').textContent=kind+' outline'+(g?.feature?' · '+g.feature:'');
 $('outlineHint').textContent='Use Bézier for precise edits. Applying a repair converts this form to editable ink.';
 $('penPanel').hidden=!pen||!!g?.sourceGeometry;
 if(pen){
   const n=g.calligraphy.strokes.filter(s=>!s.erase).length;
   $('penInfo').textContent=n+' editable stroke'+(n===1?'':'s')+' · Change the nib, angle or pressure.'
 }
 $('pixelPanel').hidden=!pixels||!!g?.sourceGeometry;
 if(pixels)$('pixelInfo').textContent=g.pixels.size+' × '+g.pixels.size+' cells · '+(GFMInk.layers(g)?'Opacity layers with a solid fallback.':'Straight vector edges.')+' Editing cells reapplies the grid spacing and position.';
 $('formLabel').textContent=g?'Forms '+(formIndex+1)+'/'+(1+(baseGlyph().variants?.length||0)):'Forms';
 $('variation').hidden=retained||!alternateCount();$('vary').checked=project.contextual!==false;
 $('panel').querySelectorAll('input,button').forEach(el=>el.disabled=!g&&!['replace','kernLink'].includes(el.id));
 $('replace').innerHTML=icon('scan')+(g?'Replace form':'Import crop');
 $('remove').disabled=!g||sourceLocked()||formIndex<originalForms();
 $('replace').disabled=sourceLocked()&&!g;
 $('remove').title=formIndex<originalForms()?'Original glyph order is preserved':formIndex?'Remove this alternate':'Remove base form';
 updateHistory();sync();render();refreshTabs()
}
function importScan(file,append=false){
 pickCrop(selected,c=>{
 let g=makeGlyph(c);
 if(!g){toast('No dark ink detected. Try a tighter crop or darker image.');return}
 commitForm(g,append);toast('Added '+selected+' · Choose a height under Fit to guides.')
 },file)
}
for(const k of ['scan','replace','place'])on(k,()=>importScan());
function importWorksheet(file){
 if(project.sourceFont){toast('Start a new font to import a worksheet.');return}
 openPageImport({project,sets,script},batch=>{
   before();
   const glyphs={...project.glyphs},custom=[...project.custom];
   for(const {ch,slot,g} of batch){
     if(!Object.values(sets).some(s=>s.includes(ch))&&!custom.includes(ch))custom.push(ch);
     const base=glyphs[ch],variants=[...base?.variants||[]];
     if(slot){variants[slot-1]=g;glyphs[ch]={...base,variants}}
     else glyphs[ch]={...g,variants}
   }
   const {ch,slot}=batch[0];
   project={...project,glyphs,custom};
   selected=ch;formIndex=slot;
   script=Object.keys(sets).find(k=>sets[k].includes(ch))||'Custom';
   tab(false);refresh();resetView();persist();
   toast('Imported '+batch.length+' forms. Select a letter to refine it.')
 },file)
}
on('importPage',()=>importWorksheet());
async function handleImage(file){
 if(document.querySelector('dialog[open]')||!file)return;
 const target=activeTab,stamp=epoch;
 if(/\.(otf|ttf|gfm|sakidi|json)$/i.test(file.name))return openFile(file);
 let isPage=false;
 try{
 const image=await createImageBitmap(file),k=Math.min(1,1800/Math.max(image.width,image.height));
 const c=canvas(Math.round(k*image.width),Math.round(k*image.height));
 c.getContext('2d').drawImage(image,0,0,c.width,c.height);image.close();
 isPage=!!registerPage(c)?.meta
 }catch{}
 if(target===activeTab&&stamp===epoch&&!document.querySelector('dialog[open]'))isPage?importWorksheet(file):importScan(file)
}
document.ondragover=e=>e.preventDefault();document.ondrop=e=>{e.preventDefault();handleImage(e.dataTransfer.files[0])};
document.onpaste=e=>{
 if(e.target.matches('input,select,textarea,[contenteditable]')||document.querySelector('dialog[open]'))return;
 if(e.clipboardData?.files.length)handleImage(e.clipboardData.files[0]);
 else if(glyphCopy){e.preventDefault();pasteCopied()}
};
function geometry(g){
 const {d,width,height,w,h,x,y}=g;return {d,width,height,w,h,x,y}
}
on('bezier',()=>{
 const g=glyph();if(!g)return;
 const edit=()=>openBezier(selected,g,project.guides,edits=>{
   commitForm({...g,...edits,sourceGeometry:g.sourceGeometry||geometry(g)});
   toast('Bézier outline saved. Undo to revert.')
 });
 if(GFMInk.layers(g))showForm('Edit the solid outline?','Applying Bézier edits will make this form solid. Restore the source outline to recover the shaded grid.',null,'Continue',()=>setTimeout(edit,0));
 else edit();
});
function returnToSource(){
 showForm('Restore the source outline?','This removes manual Bézier changes and restores the original shape and position. Undo brings your edited outline back.',null,'Restore',()=>{
 const {sourceGeometry,...g}=glyph();
 commitForm({...g,...geometry(sourceGeometry)})
 })
}
on('retrace',returnToSource);
function replacingOutline(action){
 if(!glyph()?.sourceGeometry)return action();
 showForm('Edit the source?','Applying new ink or pixels will replace your Bézier edits. You can cancel in the editor or undo afterward.',null,'Continue',()=>{setTimeout(action,0)})
}
on('remove',()=>{
 const remove=()=>{before();put(null);refresh();persist();toast('Removed one form of '+selected+'. Undo to restore it.')};
 if(!formIndex&&baseGlyph()?.variants?.length)showForm('Remove the base form?','The first alternate will become the base. Other alternates will move up one slot.',null,'Remove',remove);
 else remove()
});
on('reset',()=>{
 const g=glyph();
 if(g.sourceGeometry)return returnToSource();
 if(g.vector&&!g.pixels){commitForm({...g,...g.vector});return}
 if(g.calligraphy){commitForm({...g,...g.calligraphy.metrics});return}
 if(g.pixels){commitForm({...g,...g.pixelMetrics});return}
 if(!source)return;const fresh=makeGlyph(source);if(!fresh){toast('No ink at the default threshold.');return}before();put({...fresh,original:g.original});refresh();persist()
});
function editGrid(append=false){
 const previous=append?null:glyph()?.pixels;
 openPixels(selected,previous,result=>{
 const {x,y,w,h,angle,advance}=result;
 commitForm({...detection,...result,original:result.crop,pixelMetrics:{x,y,w,h,angle,advance}},append)
 },project.guides)
}
for(const key of ['pixels','editPixels'])on(key,()=>replacingOutline(()=>editGrid()));
function calligraphy(append=false){
 const g=glyph(),canAdd=!sourceLocked()&&!!g&&(baseGlyph().variants?.length||0)+1<maxForms();
 openCalligraphy({char:selected,g,append,canAdd,guides:project.guides,icon,bounds},(result,asAlt)=>{
   commitForm({...detection,...result,original:result.crop},asAlt);
   toast('Saved '+selected+' · Open Calligraphy to edit the strokes.')
 })
}
on('calligraphy',()=>calligraphy());
on('editPen',()=>calligraphy());
on('svgOut',()=>{
 const g=glyph(),box=bounds(g),w=box.x2-box.x1,h=box.y2-box.y1;
 const transform=['rotate('+g.angle+')','scale('+g.w/g.width+' '+g.h/g.height+')','translate('+(-g.width/2)+' '+(-g.height/2)+')'].join(' ');
 const layers=GFMInk.layers(g)||[{d:g.d,a:100}];
 const paths=layers.map(({a,d})=>'<path fill-opacity="'+a/100+'" d="'+d+'"/>').join('');
 const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="'+[box.x1,box.y1,w,h].join(' ')+'"><g transform="'+transform+'">'+paths+'</g></svg>';
 download(svg,'-U'+selected.codePointAt(0).toString(16).toUpperCase()+'-'+(formIndex+1)+'.svg','image/svg+xml')
});
function alternateCount(){return Object.values(project.glyphs).reduce((n,g)=>n+(g.variants?.length||0),0)}
$('vary').onchange=()=>{
 before();project={...project,contextual:$('vary').checked};persist();drawPreview();
 toast(project.contextual?'Contextual alternates enabled for preview and export.':'Base forms by default. Stylistic sets remain available.')
};
on('forms',()=>{
 const base=baseGlyph(),forms=base?[base,...base.variants||[]]:[];
 $('formCards').replaceChildren();$('formCharacter').textContent=selected;
 $('formCards').hidden=!forms.length;
 $('addFormOptions').hidden=sourceLocked()||forms.length>=maxForms();
 $('formIntro').textContent=project.sourceFont?'Select a source outline to edit. Layout rules keep their original glyph references.':(forms.length||0)+' of 10 passes. Select a drawing to edit it, or add a new one below.';
 $('upgradeVariation').hidden=!!project.sourceFont||GFMVariation.natural(project);
 $('formTip').hidden=!!project.sourceFont;
 if(extension())$('formIntro').textContent=extension().sets.length?'New alternates use stylistic sets '+extension().sets.join(', ')+'. Choose the set in your typesetting app. Original forms remain in order.':'This font has no available stylistic sets. You can add new characters.';
 $('nextForm').textContent=forms.length?'Add pass '+(forms.length+1):'Create base form';
 $('fromCopy').disabled=!forms.length;
 forms.forEach((g,i)=>{
 const button=document.createElement('button'),preview=canvas(164,152),ctx=preview.getContext('2d');
 const b=bounds(g),scale=Math.min(136/(b.x2-b.x1),132/(b.y2-b.y1));
 drawInk(ctx,g,82-scale*(g.x+(b.x1+b.x2)/2),76+scale*(g.y-(b.y1+b.y2)/2),scale);
 button.className=i===formIndex?'bordered active':'bordered';
 const set=extension()&&extension().sets[i-Math.max(1,originalForms())];
 button.append(preview,i?(set?'New · '+set:project.sourceFont&&g.feature?g.feature+' · '+i:'Alternate '+i):'Base');
 button.onclick=()=>{$('formsDialog').close();formIndex=i;resetView();refresh()};
 $('formCards').append(button)
 });
 $('formsDialog').showModal()
});
on('closeForms',()=>$('formsDialog').close());
on('upgradeVariation',()=>{
 before();project={...project,classicVariation:false,contextual:true};persist();refresh();
 $('formsDialog').close();toast('Natural variation enabled. Undo restores the imported rules.')
});
on('fromScan',()=>{$('formsDialog').close();importScan(undefined,true)});
on('fromPixels',()=>{$('formsDialog').close();editGrid(true)});
on('fromPen',()=>{$('formsDialog').close();openPaint(true)});
on('fromNib',()=>{$('formsDialog').close();calligraphy(true)});
on('fromCopy',()=>{
 const {variants,...copy}=glyph();$('formsDialog').close();commitForm(copy,true);
 toast('Copied to alternate '+formIndex+'. Adjust this form independently.')
});
const controls={};
function field(parent,key,label,min,max,step=1,slider=false,tip=''){
 const box=document.createElement('label');box.className='num';box.title=tip||label;
 const input=document.createElement('input');
 Object.assign(input,{type:'number',id:'n-'+key,min,max,step});
 input.setAttribute('aria-label',tip||label);
 if(!slider)box.append(label);box.append(input);
 const c=controls[key]={input,min,max,step};
 input.onchange=()=>{if(!input.value||!Number.isFinite(+input.value))return sync();const v=limit(+input.value,min,max);before();change(key,rnd(v));persist()};
 input.onkeydown=e=>{if(e.key==='Enter')input.blur()};
 if(slider){
 const div=document.createElement('div');div.className='slider';div.title=tip;
 const range=c.range=document.createElement('input');
 Object.assign(range,{type:'range',min,max,step,id:'r-'+key});range.setAttribute('aria-label',label);
 let running=false;
 range.oninput=()=>{if(!running){before();running=true}change(key,+range.value);persist()};
 range.onchange=range.onblur=()=>running=false;
 div.append(label,box,range);$(parent).append(div)
 }else $(parent).append(box)
}
field('position','x','X',-4000,4000,1,false,'Horizontal center');
field('position','y','Y',-4000,4000,1,false,'Vertical center');
field('dimensions','w','W',1,6000,1,false,'Width');
const lock=document.createElement('button');lock.id='lock';lock.className='active';lock.innerHTML=icon('lock');lock.title='Lock proportions';lock.setAttribute('aria-label',lock.title);
lock.onclick=()=>{locked=!locked;lock.classList.toggle('active',locked);lock.innerHTML=icon(locked?'lock':'unlock')};$('dimensions').append(lock);
field('dimensions','h','H',1,6000,1,false,'Height');
field('rotation','angle','Rotation (°)',-45,45,.1,true);
field('stroke','weight','Stroke weight',-10,10,.5,true,'Thin or thicken strokes without changing letter height');
field('spacing','left','Left',-3000,3000,1,false,'Left margin before the ink');
field('spacing','advance','Advance',1,9000,1,false,'Distance to the next letter');
field('ink','threshold','Threshold',1,254,1,true,'Increase to include lighter ink');
field('ink','cleanup','Cleanup',0,100,1,true,'Minimum speck area in normalized pixels');
field('ink','smooth','Smoothing',0,3,.1,true,'Reduce small outline irregularities');
keys.forEach((k,i)=>field('guideFields',k,labels[i],-3000,3000));
field('wordSpace','space','Space width',1,2000);
['Body','Tall','Low','Full'].forEach((name,i)=>{
 const b=document.createElement('button'),high=i%2?2:9,low=i>=2?23:16;
 b.innerHTML='<svg width="30" height="25" viewBox="0 0 30 25"><path d="M1 2h28M1 9h28M1 16h28M1 23h28" stroke="#b5c7c1"/><rect x="10" y="'+high+'" width="10" height="'+(low-high)+'" rx="2" fill="currentColor"/></svg>'+name;
 b.title=['Body line to baseline','Ascender to baseline','Body line to descender','Ascender to descender'][i];
 b.onclick=()=>{before();put(fitted(glyph(),i));persist();sync();render()};
 $('presets').append(b)
});
function sync(){
 const g=glyph();
 for(const [k,c] of Object.entries(controls)){
 const v=keys.includes(k)?project.guides[k]:k==='space'?project.space:!g?null:k==='left'?rnd(g.x+bounds(g).x1):g[k];
 c.input.value=v??'';
 if(c.range){c.range.value=v??(c.max+c.min)/2;c.range.style.setProperty('--at',100*(+c.range.value-c.min)/(c.max-c.min)+'%')}
 }
 $('em').textContent=(project.guides.top-project.guides.bottom)+' units between outer lines · 1000 units per em'
}
function setGuide(k,v){
 const a=project.guides,i=keys.indexOf(k);
 v=limit(Math.round(v),i===3?-3000:a[keys[i+1]]+10,i===0?3000:a[keys[i-1]]-10);
 project={...project,guides:{...a,[k]:v}}
}
function resizeGlyph(g,key,value){
 const next={...g,[key]:value};
 if(locked){const other=key==='w'?'h':'w';next[other]=limit(rnd(g[other]*value/g[key]),1,6000)}
 return next
}
function change(k,v){
 if(keys.includes(k))setGuide(k,v);
 else if(k==='space')project={...project,space:v};
 else{
 let g=glyph();if(!g)return;
 if(k in detection){
 const t=source&&traceInk(source,{...g,[k]:v});
 if(!t){toast('No ink left. Try a lighter adjustment.');sync();return}
 g={...(['threshold','cleanup'].includes(k)?retraced(g,t):{...g,...t}),[k]:v}
 }else if(k==='left')g={...g,x:rnd(v-bounds(g).x1)};
 else if(k==='w'||k==='h')g=resizeGlyph(g,k,v);
 else g={...g,[k]:v};
 put(g)
 }
 sync();render()
}
function tab(guides){
 $('panel').hidden=guides;$('guidePanel').hidden=!guides;
 $('glyphTab').classList.toggle('selected',!guides);$('guidesTab').classList.toggle('selected',guides);
 if(guides){lines=true;$('lines').classList.add('active');drawBoard()}
}
on('glyphTab',()=>tab(false));on('guidesTab',()=>tab(true));
on('resetGuides',()=>{before();project={...project,guides:{...defaults}};resetView();sync();render();persist()});
const board=$('board'),preview=$('preview'),ink='#172830';
let view={},handles=[];
function ctxFor(c,w,h){
 const d=Math.min(devicePixelRatio,2,16000/w);
 const width=Math.round(w*d),height=Math.round(h*d);
 if(c.width!==width||c.height!==height){c.width=width;c.height=height}
 const ctx=c.getContext('2d');ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,w,h);return ctx
}
function drawInk(ctx,g,ox,oy,s,color=ink){
 ctx.save();ctx.translate(ox+g.x*s,oy-g.y*s);ctx.rotate(g.angle*Math.PI/180);
 ctx.scale(s*g.w/g.width,s*g.h/g.height);ctx.translate(-g.width/2,-g.height/2);
 ctx.fillStyle=color;GFMInk.draw(ctx,GFMInk.layers(g),g.d);ctx.restore()
}
function render(){drawBoard();drawPreview()}
function drawBoard(){
 if(!project)return;
 const w=board.clientWidth,h=board.clientHeight;if(!w||!h)return;
 const ctx=ctxFor(board,w,h),g=glyph(),a=project.guides;
 const adv=g?.advance??500;
 const controls=$('viewBar').offsetHeight>0;
 const margin=controls?(h<320?91:120):44;
 const unit=drag?.unit||Math.min(Math.max(50,h-margin)/Math.max(400,a.top-a.bottom),(w-110)/Math.max(700,adv));
 const s=Math.max(.04,unit)*zoom,ox=w/2-adv*s/2+px,oy=drag?.frozenY??((h-(controls?45:0))/2+(a.top+a.bottom)*s/2+py);
 view={s,ox,oy,w,h,unit};
 const line=(x1,y1,x2,y2,color,dashes=[],width=1)=>{
 ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.setLineDash(dashes);ctx.stroke();ctx.setLineDash([])
 };
 if(grid){
 let step=s*50;while(step<10)step*=2;while(step>44)step/=2;
 ctx.fillStyle='#d7e0dd';
 for(let x=ox%step;x<w;x+=step)for(let y=oy%step;y<h;y+=step)ctx.fillRect(Math.round(x),Math.round(y),1.3,1.3)
 }
 if(lines){
 for(const x of [ox,ox+adv*s])line(x,0,x,h,'#b9cbc6',[4,5]);
 keys.forEach((k,i)=>{
 const y=Math.round(oy-s*a[k])+.5,primary=i===2;
 const color=primary?'#22836d':'#859b9e';
 line(0,y,w,y,primary?'#509986':'#adc0c2',primary?[]:[6,4]);
 ctx.fillStyle=primary?'#126b57':'#61787c';ctx.font=(primary?'600 ':'')+'12px "Segoe UI",sans-serif';ctx.fillText(labels[i],15,y-7);
 ctx.textAlign='right';ctx.font='12px Consolas,monospace';ctx.fillText(a[k],w-15,y-7);ctx.textAlign='left'
 })
 }
 handles=[];
 if(g){
 drawInk(ctx,g,ox,oy,s);
 const x=ox+g.x*s,y=oy-g.y*s,r=g.angle*Math.PI/180,bw=g.w*s,bh=g.h*s;
 ctx.save();ctx.translate(x,y);ctx.rotate(r);
 ctx.strokeStyle='#228871';ctx.lineWidth=1;ctx.strokeRect(-bw/2,-bh/2,bw,bh);
 line(0,-bh/2,0,-bh/2-21,'#228871');
 for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1],[0,-2]]){
 const dx=u*bw/2,dy=v===-2?-bh/2-21:v*bh/2;
 ctx.fillStyle='white';ctx.strokeStyle='#13816a';ctx.lineWidth=1.5;
 if(!u){ctx.beginPath();ctx.arc(0,dy,4.5,0,2*Math.PI);ctx.fill();ctx.stroke()}
 else{ctx.fillRect(dx-4,dy-4,8,8);ctx.strokeRect(dx-4,dy-4,8,8)}
 handles.push({x:x+dx*Math.cos(r)-dy*Math.sin(r),y:y+dy*Math.cos(r)+dx*Math.sin(r),u,v})
 }
 ctx.restore()
 }else{
 ctx.save();ctx.font='400px GFMReference, Sylfaen, "Segoe UI"';ctx.fillStyle='#d6dfdc';
 const m=ctx.measureText(selected),sc=Math.min(420*s/(m.actualBoundingBoxAscent+m.actualBoundingBoxDescent||400),w*.45/(m.width||400));
 ctx.translate(ox+adv*s/2,oy-(a.base+a.body)*s/2);
 ctx.scale(sc,sc);ctx.fillText(selected,-m.width/2,(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2);ctx.restore()
 }
 $('zoom').textContent=Math.round(zoom*100)+'%'
}
function drawPreview(){
 if(!project)return;
 const size=parseInt($('size').value),s=size/1000,box=$('proofScroll'),a=project.guides;
 let width=0,up=0,down=0,missing=false,left=0,right=0;
 const items=shapeGFM(project,project.proof);
 for(const item of items){
 const {g,ch,advance,kern}=item;
 width+=s*kern;item.x=width;width+=s*advance;
 if(g){
 const b=bounds(g);up=Math.max(up,g.y-b.y1-a.base);down=Math.max(down,a.base-g.y+b.y2);
 left=Math.min(left,item.x+s*(g.x+b.x1));right=Math.max(right,item.x+s*(g.x+b.x2))
 }else if(ch!==' '){missing=true;up=Math.max(up,580);down=Math.max(down,270)}
 right=Math.max(right,width)
 }
 const w=Math.ceil(Math.max(right-left+34,box.clientWidth-2,1)),h=Math.ceil(Math.max(box.clientHeight-2,s*(up+down)+18,1));
 preview.style.width=w+'px';preview.style.height=h+'px';
 const ctx=ctxFor(preview,w,h),oy=(h+s*(up-down))/2;
 ctx.translate(14-left,0);
 ctx.font=size*.93+'px GFMReference, Sylfaen, "Segoe UI"';ctx.fillStyle='#acb8b6';
 for(const {g,ch,x} of items){
 if(g)drawInk(ctx,g,x,oy+a.base*s,s);
 else ctx.fillText(ch,x,oy,size*.54)
 }
 $('missing').textContent=missing?'Gray = missing':''
}
on('editProof',()=>showForm('Preview text','Type a word or phrase to test the spacing.',project.proof,'Preview',v=>{before();project={...project,proof:v};persist();drawPreview()},256));
function editKerning(){
 if(!Object.keys(project.glyphs).length){toast('Draw or import your first letter to start kerning.');return}
 openKerning({project,selected,drawInk,bounds,ctxFor,icon},(kerning,proof)=>{
   before();project={...project,kerning,proof};drawPreview();persist()
 })
}
on('kerning',editKerning);on('kernLink',editKerning);
on('preview',()=>$('editProof').click());$('size').onchange=drawPreview;
new ResizeObserver(render).observe($('stage'));
on('grid',()=>{$('grid').classList.toggle('active',grid=!grid);drawBoard()});
on('lines',()=>{$('lines').classList.toggle('active',lines=!lines);drawBoard()});
function resetView(){zoom=1;px=py=0;drawBoard()}
function magnify(f,x=view.w/2,y=(view.h-45)/2){
 const z=limit(zoom*f,.25,12);
 px=(px+view.w/2-x)*z/zoom+x-view.w/2;
 py=(py+(view.h-45)/2-y)*z/zoom+y-(view.h-45)/2;
 zoom=z;drawBoard()
}
on('fit',resetView);on('zoom',resetView);on('plus',()=>magnify(1.25));on('minus',()=>magnify(.8));
function mode(p){panning=p;$('pan').classList.toggle('active',p);$('move').classList.toggle('active',!p);board.style.cursor=p?'grab':'default'}
on('move',()=>mode(false));on('pan',()=>mode(true));
board.onwheel=e=>{e.preventDefault();if(!drag)magnify(Math.exp(-e.deltaY*.0018),e.offsetX,e.offsetY)};
function hit(x,y){
 if(spaceHeld||panning)return {type:'pan',cursor:'grab'};
 const {s,ox,oy}=view,g=glyph();
 const handle=handles.find(h=>Math.hypot(x-h.x,y-h.y)<10);
 if(handle)return {type:handle.u?'resize':'rotate',cursor:!handle.u?'crosshair':handle.u===handle.v?'nwse-resize':'nesw-resize',handle};
 const key=lines&&keys.find(k=>Math.abs(y-oy+s*project.guides[k])<=5);
 if(key&&(x<100||x>view.w-70||!$('guidePanel').hidden||!g))return {type:'guide',cursor:'ns-resize',key};
 if(g){
 const dx=x-ox-g.x*s,dy=y-oy+g.y*s,r=-g.angle*Math.PI/180;
 if(Math.abs(dx*Math.cos(r)-dy*Math.sin(r))<g.w*s/2+3&&Math.abs(dx*Math.sin(r)+dy*Math.cos(r))<g.h*s/2+3)return {type:'move',cursor:'move'}
 }
 return key?{type:'guide',cursor:'ns-resize',key}:{type:'pan',cursor:'grab'}
}
board.onpointerdown=e=>{
 if(drag||e.button>1)return;
 const x=e.offsetX,y=e.offsetY;
 drag={...hit(x,y),x,y,px,py,...view,g:glyph(),state:snapshot(),pointer:e.pointerId};
 if(e.button===1)drag.type='pan';
 if(drag.type==='guide')drag.frozenY=view.oy;
 board.setPointerCapture(e.pointerId);board.focus();board.style.cursor=drag.type==='pan'?'grabbing':drag.cursor
};
board.onpointermove=e=>{
 const x=e.offsetX,y=e.offsetY;
 if(!drag){board.style.cursor=hit(x,y).cursor;return}
 const d=drag;if(d.pointer!==e.pointerId)return;
 const dx=x-d.x,dy=y-d.y,g=d.g,s=d.s;
 if(!d.changed&&Math.hypot(dx,dy)<1)return;
 if(d.type==='pan'){px=d.px+dx;py=d.py+dy;drawBoard();return}
 if(!d.changed){before(d.state);d.changed=true}
 if(d.type==='guide')setGuide(d.key,d.state.project.guides[d.key]-dy/s);
 if(d.type==='move')put({...g,x:limit(Math.round(g.x+dx/s),-4000,4000),y:limit(Math.round(g.y-dy/s),-4000,4000)});
 if(d.type==='rotate')put({...g,angle:limit(rnd(Math.atan2(x-d.ox-g.x*s,d.oy-g.y*s-y)*180/Math.PI),-45,45)});
 if(d.type==='resize'){
 const r=g.angle*Math.PI/180,{u,v}=d.handle;
 const width=limit(g.w+u*(dx*Math.cos(r)+dy*Math.sin(r))/s,1,6000),height=limit(g.h+v*(dy*Math.cos(r)-dx*Math.sin(r))/s,1,6000);
 const scale=(width*g.w+height*g.h)/(g.w*g.w+g.h*g.h);
 const w=rnd(locked?limit(g.w*scale,1,6000):width),h=rnd(locked?limit(g.h*scale,1,6000):height);
 const mx=u*(w-g.w)/2,my=v*(h-g.h)/2;
 put({...g,w,h,x:rnd(g.x+mx*Math.cos(r)-my*Math.sin(r)),y:rnd(g.y-my*Math.cos(r)-mx*Math.sin(r))})
 }
 sync();render()
};
board.onlostpointercapture=()=>{if(drag?.changed)persist();drag=null;drawBoard()};
document.onkeydown=e=>{
 if(document.querySelector('dialog[open]')||e.target.matches('input,select,textarea,[contenteditable]')||!project||e.defaultPrevented)return;
 const key=(e.ctrlKey||e.metaKey)&&/^Key[CVSYZ]$/.test(e.code)?e.code.slice(3).toLowerCase():e.key.toLowerCase();
 if(e.ctrlKey||e.metaKey){
 if(!drag&&(key==='c'||key==='v'&&glyphCopy)&&!e.altKey){
   if(key==='c'&&window.getSelection()?.toString())return;
   e.preventDefault();if(!e.repeat)key==='c'?copyForms(e.shiftKey):pasteCopied();return
 }
 if(['z','y','s'].includes(key)){e.preventDefault();$(key==='s'?'save':key==='y'||e.shiftKey?'redo':'undo').click()}return
 }
 if(key==='v'||key==='h')mode(key==='h');
 if(key==='b'&&!drag)$('bezier').click();
 if(key==='k'&&!drag)editKerning();
 if(key==='c'&&!drag)calligraphy();
 if(key===' '){e.preventDefault();spaceHeld=true;board.style.cursor='grab'}
 const g=glyph(),amount=e.shiftKey?10:1;
 if(g&&key.startsWith('arrow')){
 e.preventDefault();if(!e.repeat)before();
 change(key==='arrowleft'||key==='arrowright'?'x':'y',key==='arrowleft'?g.x-amount:key==='arrowright'?g.x+amount:key==='arrowup'?g.y+amount:g.y-amount);persist()
 }
};
document.onkeyup=e=>{if(e.key===' '){spaceHeld=false;mode(panning)}};
window.onblur=()=>spaceHeld=false;
const paint=$('paint'),pc=paint.getContext('2d',{willReadFrequently:true}),paintHistory=[];
let erasing=false,drawing=false;
function fitPaint(){
 const box=$('paper'),scale=Math.min((box.clientWidth-36)/paint.width,(box.clientHeight-36)/paint.height)*Number($('paintScale').value);
 paint.style.width=paint.width*scale+'px';paint.style.height=paint.height*scale+'px'
}
function paintMode(erase){erasing=erase;$('draw').classList.toggle('active',!erase);$('erase').classList.toggle('active',erase)}
function paintImage(c){
 paint.width=c?.width||800;paint.height=c?.height||800;
 pc.fillStyle='white';pc.fillRect(0,0,paint.width,paint.height);if(c)pc.drawImage(c,0,0);fitPaint()
}
let appendPaint=false;
async function openPaint(append=false){
 appendPaint=append;
 const stamp=epoch;
 const g=append?null:glyph(),c=g?.vector?vectorInk(g):g?source||await decode(g.crop):null;
 if(stamp!==epoch||document.querySelector('dialog[open]'))return;
 $('paintDialog').querySelector('h2').textContent=g?'Repair ink':'Draw '+selected;
 $('paintDialog').showModal();$('paintScale').value=1;paintHistory.length=0;paintMode(false);
 paintImage(c);$('restore').disabled=!g;$('paintUndo').disabled=true
}
on('repair',()=>glyph()?.calligraphy?calligraphy():replacingOutline(()=>glyph()?.pixels?editGrid():openPaint()));
on('cancelPaint',()=>$('paintDialog').close());on('closePaint',()=>$('paintDialog').close());
$('paintScale').onchange=fitPaint;
on('erase',()=>paintMode(true));on('draw',()=>paintMode(false));
function paintSave(){
 paintHistory.push(pc.getImageData(0,0,paint.width,paint.height));
 if(paintHistory.length>Math.min(30,Math.max(4,14000000/(paint.width*paint.height))))paintHistory.shift();
 $('paintUndo').disabled=false
}
function vectorInk(g){
 const c=canvas(1024,1024),ctx=c.getContext('2d'),s=956/Math.max(g.width,g.height);
 ctx.fillStyle='white';ctx.fillRect(0,0,1024,1024);
 ctx.translate(512-g.width*s/2,512-g.height*s/2);ctx.scale(s,s);
 ctx.fillStyle='black';ctx.fill(new Path2D(g.d));return c
}
on('restore',async()=>{paintSave();paintImage(glyph().vector?vectorInk(glyph()):await decode(glyph().original))});
on('paintUndo',()=>{if(paintHistory.length)pc.putImageData(paintHistory.pop(),0,0);$('paintUndo').disabled=!paintHistory.length});
$('paintDialog').onkeydown=e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();$('paintUndo').click()}};
function dab(e,start){
 const r=paint.getBoundingClientRect(),x=(e.clientX-r.left)*paint.width/r.width,y=(e.clientY-r.top)*paint.height/r.height;
 pc.lineCap=pc.lineJoin='round';pc.lineWidth=+$('brush').value*Math.max(paint.width,paint.height)/500;
 pc.strokeStyle=erasing?'white':'#101010';pc.beginPath();pc.moveTo(start?x:drawing.x,start?y:drawing.y);pc.lineTo(x+.001,y);pc.stroke();drawing={x,y}
}
paint.onpointerdown=e=>{paintSave();paint.setPointerCapture(e.pointerId);dab(e,true)};
paint.onpointermove=e=>{if(drawing)dab(e,false)};paint.onlostpointercapture=()=>drawing=false;
on('applyPaint',()=>{
 let g=appendPaint?null:glyph();
 if(g?.vector){
   const {vector,sourceGeometry,...ink}=g;
   g={...ink,original:vectorInk(g).toDataURL()}
 }else if(g?.sourceGeometry){g={...g,...geometry(g.sourceGeometry)};delete g.sourceGeometry}
 const traced=traceInk(paint,g||detection);
 if(!traced){alert('No ink detected. Draw a mark or restore the crop.');return}
 const data=paint.toDataURL();
 $('paintDialog').close();commitForm(g?{...retraced(g,traced),crop:data}:makeGlyph(paint),appendPaint)
});

const worksheetData=()=>({script,sets,custom:project.custom,guides:project.guides,name:project.name,selected});
window.onbeforeprint=()=>{if(project)prepareWorksheet(worksheetData())};
on('worksheet',()=>openWorksheet(worksheetData()));
document.fonts.load('30px GFMReference','აႠⴀ').then(render);
boot();
})();
