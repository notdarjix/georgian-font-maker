/* Shared layout for Live preview and the kerning workspace. The same ordered
   character pair covers every spelling variant in the font's GPOS table. */
(() => {
'use strict';
window.shapeGFM=(project,text,kerning=project.kerning)=>{
 const items=[];
 const choose=project.contextual!==false&&window.GFMVariation?.natural(project)&&window.GFMVariation.choose();
 let previous=null,last='';
 for(const ch of text){
   const base=project.glyphs[ch],count=1+(base?.variants?.length||0);
   const index=choose?choose(ch,base?count:0):project.contextual!==false&&previous!==null?(previous+1)%count:0;
   const g=index?base.variants[index-1]:base;
   const pair=last&&g?last+ch:'';
   items.push({ch,g,index,pair,kern:pair?(kerning?.[pair]||0):0,advance:g?Math.round(g.advance):ch===' '?project.space:560});
   previous=!base?null:count>1?index:ch.codePointAt(0)%3;
   last=g?ch:''
 }
 return items
};
const dialog=document.createElement('dialog');
dialog.id='kernDialog';dialog.setAttribute('aria-labelledby','kTitle');
dialog.innerHTML=`
 <div class="k-head">
   <h2 id="kTitle">Kerning</h2><small id="kCount"></small><div class="fill"></div>
   <button id="kUndo" aria-label="Undo pair change" title="Undo (Ctrl+Z)"></button>
   <button id="kRedo" aria-label="Redo pair change" title="Redo (Ctrl+Y)"></button>
   <div class="divider"></div><button id="kClose" aria-label="Close kerning editor"></button>
 </div>
 <div class="k-body">
   <div class="k-side">
     <div class="k-choose">
       <label>First<select id="kFirst"></select></label>
       <button id="kSwap" title="Reverse the pair" aria-label="Reverse pair"><svg width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 8h18l-4-4m4 12H3l4 4"/></svg></button>
       <label>Second<select id="kSecond"></select></label>
     </div>
     <div class="k-tabs"><button id="kInText">In text</button><button id="kAdjusted">Adjusted</button></div>
     <div id="kList"></div>
   </div>
   <div class="k-work">
     <div id="kStage">
       <canvas id="kPair" tabindex="0" aria-label="Drag the second letter or use left and right arrow keys"></canvas>
       <div id="kBadge"></div>
       <div id="kOccurrences"><button id="kPrev" aria-label="Previous occurrence">‹</button><span id="kWhere"></span><button id="kNext" aria-label="Next occurrence">›</button></div>
       <div id="kHint">Drag the green letter to adjust spacing</div>
     </div>
     <div id="kAdjust">
       <b>Pair spacing</b>
       <div class="k-stepper">
        <button data-nudge="-10" title="Tighten by 10">−10</button><button data-nudge="-1" title="Tighten by 1">−</button>
        <input type="number" id="kValue" aria-label="Kerning in font units" min="-1000" max="1000" step="1">
        <button data-nudge="1" title="Loosen by 1">+</button><button data-nudge="10" title="Loosen by 10">+10</button>
       </div>
       <small>units</small>
       <input type="range" id="kSlider" aria-label="Adjust spacing" min="-250" max="250" step="1">
       <button id="kReset" title="Reset just this pair to zero">Reset</button>
     </div>
     <div class="k-context">
       <div class="k-caption"><h2>In context</h2><div class="fill"></div>
         <label><input id="kHighlight" type="checkbox" checked>Highlight pair</label>
         <label><input id="kShow" type="checkbox" checked>Kerning</label>
         <select id="kSize" aria-label="Preview text size"><option>24 px</option><option>32 px</option><option>40 px</option><option selected>52 px</option><option>64 px</option><option>80 px</option><option>96 px</option></select>
       </div>
       <div class="k-entry">
         <input type="text" id="kText" maxlength="256" aria-label="Words or sentence" placeholder="Type words or a sentence…">
         <select id="kExamples" aria-label="Try an example"></select>
       </div>
       <div id="kPaper"><canvas id="kProof" title="Click between two letters to edit their spacing"></canvas></div>
       <div class="k-status"><small id="kStatus"></small><div class="fill"></div><small id="kMissing"></small></div>
     </div>
   </div>
 </div>
 <div class="k-foot"><small>← / → &nbsp; 1 unit &nbsp; · &nbsp; Shift &nbsp; 10 units &nbsp; · &nbsp; 1,000 units per em</small><div class="fill"></div>
   <button id="kCancel">Cancel</button><button class="primary" id="kApply">Apply changes</button>
 </div>`;
document.body.append(dialog);
const el=id=>dialog.querySelector('#k'+id);
const on=(id,fn)=>el(id).onclick=fn;
const board=el('Pair'),proof=el('Proof'),text=el('Text');
let project,drawInk,bounds,ctxFor,accept,values,active,occurrence,items,adjusted,matchIndexes,drag,view,zone,hover,gesture;
const undo=[],redo=[];
const amount=()=>values[active]||0;
const format=v=>v>0?'+'+v:String(v);
const clamp=v=>Math.max(-1000,Math.min(1000,Math.round(v)));
const isPresent=pair=>[...pair].every(ch=>project.glyphs[ch]);
const adjustedPairs=()=>Object.keys(values).filter(k=>values[k]&&isPresent(k)).sort();
const phrases=[
 ['Sample words','დედა  ბაგე  ბადე  დედა დგება'],
 ['Everyday words','ქართული ენა  ანბანი  წიგნი  ქალაქი  ქუჩა  სახლი  სკოლა'],
 ['Morning','დილით მზე ამოდის და ქალაქი იღვიძებს.'],
 ['A walk','დღეს კარგი ამინდია. მოდი, პარკში გავისეირნოთ!'],
 ['Reading','ბავშვი ფანჯარასთან ზის და წიგნს კითხულობს.'],
 ['Alphabet','ქართული ანბანი ლამაზია.']
];
const wordBank=('დედა ბადე ბაგე დგება ადგა ბაბუა მამა და დედაენა ქართული ასო სიტყვა წინადადება ანბანი კლავიატურა ხელწერა შრიფტი საქართველო თბილისი ბათუმი ქუთაისი რუსთავი მცხეთა ადამიანი მეგობარი მეგობრობა წიგნი სკოლა ბავშვი კითხვა ამბავი სახლი ოთახი კარი ღამე დღე დილა საღამო დრო მზე მთვარე ვარსკვლავი ღრუბელი ცა ზღვა მდინარე ხიდი მთები წყალი ცეცხლი ჰაერი ქარი თოვლი წვიმა გაზაფხული ზაფხული შემოდგომა ზამთარი ვარდი ყვავილი მწვანე წითელი ლურჯი თეთრი შავი ხე ტყე ბაღი ჩიტი ძაღლი კატა ცხენი პური რძე ჩაი ყავა ღვინო ვაშლი მსხალი ყურძენი თაფლი გული სიყვარული მშვიდობა თავისუფლება სიხარული ბედნიერება ცხოვრება სოფელი ქალაქი ქუჩა ფანჯარა გზა მოგზაურობა ხვალ გუშინ დღეს ლამაზი კარგი ახალი ძველი პატარა დიდი ერთად მადლობა გამარჯობა ნახვამდის ერთი ორი სამი ოთხი ხუთი ექვსი შვიდი რვა ცხრა ათი').split(' ');
// The 33 modern letters occupy matching offsets in the four Georgian sets.
// Use those code points only in suggestions, leaving users' own text intact.
function scriptStart(ch){
 const cp=ch.codePointAt(0);
 return [0x10d0,0x10a0,0x2d00,0x1c90].find(start=>cp>=start&&cp<=start+32)
}
function examples(){
 const list=el('Examples');
 list.replaceChildren(new Option('Try text…',''));
 const start=scriptStart(active);
 const inScript=s=>!start?s:s.replace(/[ა-ჰ]/gu,ch=>String.fromCodePoint(start+ch.codePointAt(0)-0x10d0));
 const words=wordBank.map(inScript).filter(w=>w.includes(active)).sort((a,b)=>{
   const missing=w=>[...w].filter(c=>!project.glyphs[c]).length;
   return missing(a)-missing(b)
 }).slice(0,7);
 if(words.length)list.add(new Option('Words with '+active,words.join('   ')));
 list.add(new Option('Repeat '+active,active+'   '+active.repeat(3)+'   '+active));
 if(project.proof)list.add(new Option('Current project text',project.proof));
 for(const [name,sample] of phrases)list.add(new Option(name,inScript(sample)))
}
function redrawList(){
 const pairs=adjusted?adjustedPairs():[...new Set(items.map(i=>i.pair).filter(Boolean))];
 const panel=el('List'),offset=panel.scrollTop;
 panel.replaceChildren();
 el('Adjusted').classList.toggle('k-current',adjusted);el('InText').classList.toggle('k-current',!adjusted);
 if(!pairs.length){
   const p=document.createElement('p');
   p.textContent=adjusted?'Adjusted pairs will appear here.':'Type a word using two or more completed letters, or choose a pair above.';
   panel.append(p)
 }
 const words=text.value.split(/\s+/u);
 for(const key of pairs){
   const b=document.createElement('button'),ch=document.createElement('span'),word=document.createElement('small'),v=document.createElement('code');
   b.type='button';b.dataset.key=key;
   ch.textContent=key;word.textContent=words.find(w=>w.includes(key))||'';v.textContent=format(values[key]||0);
   b.append(ch,word,v);b.classList.toggle('active',key===active);
   b.onclick=()=>{choose(key);board.focus({preventScroll:true})};
   panel.append(b)
 }
 panel.scrollTop=offset
}
function pairInfo(){
 const list=el('List'),changed=adjustedPairs().length;
 el('Count').textContent=changed+' adjusted pair'+(changed===1?'':'s');
 el('Undo').disabled=!undo.length;el('Redo').disabled=!redo.length;
 el('Reset').disabled=amount()===0;
 el('Value').value=amount();
 const slider=el('Slider'),span=Math.max(250,Math.ceil(Math.abs(amount())/250)*250);
 if(gesture!=='slider'){slider.min=-span;slider.max=span}
 slider.value=amount();
 slider.style.setProperty('--at',50+50*amount()/(+slider.max)+'%');
 el('Badge').textContent=active+'   ·   '+format(amount());
 const row=Array.from(list.children).find(b=>b.dataset.key===active);
 if(adjusted&&!!row!==!!amount())redrawList();
 else if(row)row.querySelector('code').textContent=format(amount())
}
function matchText(index){
 items=shapeGFM(project,text.value,values);
 matchIndexes=[];
 items.forEach((v,i)=>{if(v.pair===active)matchIndexes.push(i)});
 occurrence=matchIndexes.includes(index)?index:(matchIndexes[0]??-1);
 const pos=matchIndexes.indexOf(occurrence),n=matchIndexes.length;
 el('Where').textContent=n?(pos+1)+' / '+n:'Outside text';
 el('Prev').hidden=el('Next').hidden=n<2;
 el('Missing').textContent=items.some(i=>!i.g&&i.ch!==' ')?'Gray = missing':'';
 el('Status').textContent=!el('Show').checked?'Preview only · Kerning off':n?'Click between letters to select a pair.':'Choose “Try text…” to preview '+active+' in context.'
}
function choose(pair,index,scroll=true){
 if(!pair||!isPresent(pair))return;
 active=pair;gesture=null;
 const [a,b]=[...pair];el('First').value=a;el('Second').value=b;
 matchText(index);examples();redrawList();pairInfo();renderPair();renderProof(scroll);
 const selected=el('List').querySelector('.active');
 if(selected&&scroll)selected.scrollIntoView({block:'nearest'})
}
function setValue(next,mode){
 if(!Number.isFinite(next))return;
 const v=clamp(next);
 if(v===amount())return;
 if(!mode||mode!==gesture){
   undo.push({pair:active,value:amount()});if(undo.length>150)undo.shift();
   redo.length=0
 }
 gesture=mode;
 if(v)values[active]=v;else delete values[active];
 for(const i of matchIndexes)items[i].kern=v;
 pairInfo();renderPair();renderProof(false)
}
function travel(from,to){
 if(!from.length)return;
 const {pair,value}=from.pop();to.push({pair,value:values[pair]||0});
 if(value)values[pair]=value;else delete values[pair];
 choose(pair)
}
function renderPair(){
 if(!dialog.open||!active)return;
 const w=board.clientWidth,h=board.clientHeight;
 if(!w||!h)return;
 const ctx=ctxFor(board,w,h),a=project.guides;
 const [left,right]=occurrence<0?shapeGFM(project,active,values):items.slice(occurrence-1,occurrence+1);
 const first=left.g,second=right.g,one=bounds(first),two=bounds(second),adj=amount();
 const boundary=left.advance;
 const hi=Math.max(a.body,first.y-one.y1,second.y-two.y1);
 const lo=Math.min(a.base,first.y-one.y2,second.y-two.y2);
 const baseX=Math.min(0,first.x+one.x1,boundary+second.x+two.x1+Math.min(-240,adj));
 const endX=Math.max(first.x+one.x2,boundary+Math.max(right.advance,second.x+two.x2)+Math.max(240,adj));
 const scale=Math.min((h-75)/Math.max(100,hi-lo),(w-112)/Math.max(200,endX-baseX),.56);
 const s=drag?.scale||Math.max(.012,scale);
 const x=drag?.x??w/2-(baseX+endX)*s/2,y=h/2-4+(hi+lo)*s/2;
 view={scale:s,x};
 function line(x1,y1,x2,y2,col,dash=[]){
   ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.setLineDash(dash);ctx.strokeStyle=col;ctx.stroke();ctx.setLineDash([])
 }
 const original=x+boundary*s,secondX=original+adj*s;
 ctx.fillStyle='#d9e4e0';
 let pitch=100*s;while(pitch<15)pitch*=2;while(pitch>35)pitch/=2;
 for(let i=x%pitch;i<w;i+=pitch)for(let j=(y-a.base*s)%pitch;j<h;j+=pitch)ctx.fillRect(i,j,1.3,1.3);
 ctx.font='11px "Segoe UI",sans-serif';
 for(const [name,level] of [['Body',a.body],['Base',a.base],['Top',a.top],['Bottom',a.bottom]]){
   const ypos=Math.round(y-level*s)+.5;
   if(ypos<15||ypos>h-16)continue;
   line(0,ypos,w,ypos,level===a.base?'#8fb3a7':'#c8d6d2',level===a.base?[]:[5,5]);
   ctx.fillStyle='#637e76';ctx.fillText(name,14,ypos-5)
 }
 for(const pos of [x,secondX+right.advance*s])line(pos,0,pos,h,'#cedcd7',[4,5]);
 if(adj){
   ctx.fillStyle=adj<0?'#e9ae5626':'#369c7620';ctx.fillRect(original,0,adj*s,h);
   line(original,0,original,h,'#a0b7ac',[4,4])
 }
 line(secondX,0,secondX,h,'#4a9e89',[4,4]);
 drawInk(ctx,first,x,y,s);drawInk(ctx,second,secondX,y,s,'#126b57');
}
function renderProof(scroll=false){
 if(!dialog.open||!active)return;
 const paper=el('Paper'),size=parseInt(el('Size').value),s=size/1000,a=project.guides;
 const use=el('Show').checked,highlight=el('Highlight').checked;
 const room=Math.max(140,paper.clientWidth-28);
 const lines=[];let line=[],x=0,up=0,down=0;
 const finish=()=>{lines.push({line,up,down});line=[];x=0;up=down=0};
 for(let i=0;i<items.length;i++){
   const t=items[i],space=t.ch===' ';
   if(!space&&i&&items[i-1].ch===' '&&line.length){
     let word=0;
     for(let j=i;j<items.length&&items[j].ch!==' ';j++)word+=s*(items[j].advance+(use?items[j].kern:0));
     if(x+word>room)finish()
   }
   if(!x&&space)continue;
   x+=use?t.kern*s:0;
   line.push({...t,i,x});
   if(t.g){
     const b=bounds(t.g);
     up=Math.max(up,t.g.y-a.base-b.y1);down=Math.max(down,a.base-t.g.y+b.y2)
   }else if(!space){up=Math.max(up,700);down=Math.max(down,285)}
   x+=s*t.advance
 }
 finish();
 let y=6,w=room+20;
 for(const row of lines){
   let l=0,r=0;
   for(const t of row.line){
     if(t.g){
       const b=bounds(t.g);l=Math.min(l,t.x+s*(t.g.x+b.x1));r=Math.max(r,t.x+s*(t.g.x+b.x2))
     }else r=Math.max(r,t.x+t.advance*s)
   }
   w=Math.max(w,r-l+20);
   row.left=10-l;row.top=y;row.base=y+row.up*s+4;
   y=row.bottom=row.base+row.down*s+12
 }
 const h=Math.max(y+5,paper.clientHeight-3);
 proof.style.width=Math.ceil(w)+'px';proof.style.height=Math.ceil(h)+'px';
 const ctx=ctxFor(proof,w,h);
 ctx.font=size*.9+'px GFMReference, Sylfaen, "Segoe UI"';zone=[];
 let focus;
 for(const row of lines){
   const {top,bottom,left,base}=row;
   for(let k=1;k<row.line.length;k++){
     const t=row.line[k],prev=row.line[k-1];
     if(!t.pair)continue;
     const bx=left+t.x,from=left+prev.x,to=bx+t.advance*s;
     const area={point:bx,from:Math.min(from,to,bx)-2,to:Math.max(from,to,bx)+2,top,bottom,pair:t.pair,index:t.i};
     zone.push(area);
     if(t.i===occurrence)focus=area;
     if(highlight&&active===t.pair){
       ctx.fillStyle='#339d7720';ctx.fillRect(from,top,to-from,bottom-top-3);
       ctx.fillStyle='#278166';ctx.fillRect(from,bottom-4,to-from,2)
     }
   }
   for(const {g,ch,x} of row.line){
     if(g)drawInk(ctx,g,left+x,base+a.base*s,s);
     else{ctx.fillStyle='#acb8b6';ctx.fillText(ch,left+x,base,size*.54)}
   }
 }
 if(hover!=null){
   const spot=zone.find(z=>z.index===hover);
   if(spot){ctx.fillStyle='#187f65';ctx.fillRect(spot.point-1,spot.top,2,spot.bottom-spot.top-2)}
 }
 if(scroll&&focus){
   if(focus.bottom>paper.scrollTop+paper.clientHeight||focus.top<paper.scrollTop)paper.scrollTop=Math.max(0,focus.top-3);
   if(focus.to>paper.scrollLeft+paper.clientWidth||focus.from<paper.scrollLeft)paper.scrollLeft=Math.max(0,focus.from-10)
 }
}
function findZone(e){
 let found;
 for(const spot of zone){
   const {offsetX:x,offsetY:y}=e;
   if(y<spot.top||y>=spot.bottom||x<spot.from||x>spot.to)continue;
   if(!found||Math.abs(x-spot.point)<Math.abs(x-found.point))found=spot
 }
 return found
}
proof.onpointermove=e=>{
 const i=findZone(e)?.index;
 proof.style.cursor=i!=null?'pointer':'default';
 if(hover!==i){hover=i;renderProof()}
};
proof.onpointerleave=()=>{hover=null;renderProof()};
proof.onclick=e=>{
 const spot=findZone(e);
 if(spot){adjusted=false;choose(spot.pair,spot.index,false);board.focus({preventScroll:true})}
};
board.onpointerdown=e=>{
 if(drag||e.button!==0||!view)return;
 board.setPointerCapture(e.pointerId);board.focus();
 drag={...view,origin:e.clientX,start:amount(),id:e.pointerId};board.classList.add('moving')
};
board.onpointermove=e=>{if(drag?.id===e.pointerId)setValue(drag.start+(e.clientX-drag.origin)/drag.scale,'drag')};
board.onlostpointercapture=()=>{drag=null;gesture=null;board.classList.remove('moving');renderPair()};
on('Undo',()=>travel(undo,redo));on('Redo',()=>travel(redo,undo));
on('Swap',()=>choose([...active].reverse().join('')));
el('First').onchange=el('Second').onchange=()=>choose(el('First').value+el('Second').value);
on('InText',()=>{adjusted=false;redrawList()});on('Adjusted',()=>{adjusted=true;redrawList()});
for(const k of ['Next','Prev'])on(k,()=>{
 const n=matchIndexes.length;
 choose(active,matchIndexes[(matchIndexes.indexOf(occurrence)+(k==='Next'?1:-1)+n)%n])
});
dialog.querySelectorAll('[data-nudge]').forEach(b=>b.onclick=()=>setValue(amount()+Number(b.dataset.nudge)));
on('Reset',()=>setValue(0));
el('Slider').oninput=e=>setValue(+e.target.value,'slider');
el('Slider').onchange=()=>{gesture=null;pairInfo()};
el('Value').oninput=e=>{
 const input=e.target;
 if(input.value==='')return;
 const raw=input.value;
 setValue(+raw,'number');
 if(+raw===amount())input.value=raw
};
el('Value').onfocus=e=>e.target.select();
el('Value').onblur=()=>{gesture=null;pairInfo()};
el('Value').onkeydown=e=>{if(e.key==='Enter')board.focus()};
text.oninput=()=>{
 matchText();redrawList();renderPair();renderProof();
 el('Paper').scrollTop=el('Paper').scrollLeft=0
};
el('Examples').onchange=e=>{
 if(e.target.value){text.value=e.target.value;text.oninput();e.target.selectedIndex=0}
};
el('Show').onchange=()=>{matchText(occurrence);renderProof(true)};
el('Highlight').onchange=()=>renderProof();el('Size').onchange=()=>renderProof(true);
dialog.onkeydown=e=>{
 e.stopPropagation();
 const k=e.key.toLowerCase();
 if(e.target===text)return;
 if((e.ctrlKey||e.metaKey)&&['z','y'].includes(k)){
   e.preventDefault();el(k==='y'||e.shiftKey?'Redo':'Undo').click();return
 }
 if(e.target.matches('input[type=number],select'))return;
 if(['arrowleft','arrowright'].includes(k)){
   e.preventDefault();
   setValue(amount()+(k==='arrowleft'?-1:1)*(e.shiftKey?10:1),'keys')
 }
};
dialog.onkeyup=()=>{if(gesture==='keys')gesture=null};
on('Cancel',()=>dialog.close());on('Close',()=>dialog.close());
on('Apply',()=>{
 dialog.close();
 if(text.value!==project.proof||JSON.stringify(values)!==JSON.stringify(project.kerning||{}))accept(values,text.value)
});
dialog.onclose=()=>{drag=gesture=hover=null;undo.length=redo.length=0;board.classList.remove('moving')};
new ResizeObserver(()=>{if(dialog.open&&active){renderPair();renderProof()}}).observe(el('Stage'));
window.openKerning=(data,callback)=>{
 ({project,drawInk,bounds,ctxFor}=data);
 accept=callback;values={...project.kerning};adjusted=false;undo.length=redo.length=0;
 el('Undo').innerHTML=data.icon('undo');el('Redo').innerHTML=data.icon('redo');el('Close').innerHTML=data.icon('x');
 el('Show').checked=el('Highlight').checked=true;
 const letters=Object.keys(project.glyphs).sort((x,y)=>x.codePointAt(0)-y.codePointAt(0));
 for(const id of ['First','Second'])el(id).replaceChildren(...letters.map(c=>new Option(c,c)));
 text.value=project.proof;
 const pairs=shapeGFM(project,text.value).map(t=>t.pair).filter(Boolean);
 const selected=project.glyphs[data.selected]?data.selected:letters[0];
 const pair=pairs.find(k=>k.startsWith(selected))||pairs.find(k=>k.endsWith(selected))||adjustedPairs().find(k=>k.startsWith(selected))||selected+selected;
 dialog.showModal();choose(pair);board.focus({preventScroll:true})
};
})();
