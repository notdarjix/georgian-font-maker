// Each open tab owns the editor snapshot, viewport and undo/redo stacks.
// Autosave tab data separately so a pen stroke does not rewrite every font.
const projectTabs=[],strip=$('projectStrip'),closing=$('closeProjectDialog'),pasteBox=$('pasteDialog');
const removedTabs=new Set();
let activeTab,storage,timer,dirty=false,closeTarget,glyphCopy,storageFailed=false;
const newId=()=>crypto.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);
const tabView=()=>({zoom,px,py,locked,grid,lines,panning,guides:!$('guidePanel').hidden,size:$('size').value});
function capture(){
 if(!activeTab)return;
 Object.assign(activeTab,snapshot(),{dirty,view:tabView()})
}
function makeTab(data){
 const t={id:newId(),dirty:false,view:{},formIndex:0,...data,undo:[],redo:[]};
 restoreRights(t.project);
 if(t.project.sourceFont&&t.project.sourceFont.extension===undefined){
   try{GFMFontIO.validateSource(t.project)}catch{t.project.sourceFont.extension=null}
 }
 t.saved=t.dirty?null:t.project;
 projectTabs.push(t);
 return t
}
const groupOf=ch=>Object.keys(sets).find(k=>sets[k].includes(ch))||'Custom';
function switchProject(p){
 if(drag)return;
 capture();
 const ch=['ა','A','a','Ⴀ','ⴀ','Ა','0'].find(c=>p.glyphs[c])||Object.keys(p.glyphs)[0]||'ა';
 loadTab(makeTab({project:p,selected:ch,script:groupOf(ch)}));
}
function loadTab(t){
 activeTab=t;
 ({project,selected,script,formIndex=0,dirty,undo:history,redo:future}=t);
 const v=t.view||{};
 zoom=v.zoom||1;px=v.px||0;py=v.py||0;spaceHeld=false;
 grid=v.grid??true;lines=v.lines??true;locked=v.locked??true;
 $('grid').classList.toggle('active',grid);$('lines').classList.toggle('active',lines);
 lock.classList.toggle('active',locked);lock.innerHTML=icon(locked?'lock':'unlock');
 $('size').value=v.size||$('size').querySelector('option[selected]')?.value||$('size').options[0].value;
 tab(!!v.guides);mode(!!v.panning);
 $('toast').hidden=true;
 window.gfmShowCanvas?.();refresh();
 $('tiles').querySelector('.chosen')?.scrollIntoView({block:'nearest'});
 t.button.scrollIntoView({block:'nearest',inline:'nearest'});
}
function chooseProject(t){
 if(drag||t===activeTab)return;
 capture();loadTab(t)
}
function buildTab(t){
 const item=document.createElement('div'),button=document.createElement('button'),close=document.createElement('button');
 const label=document.createElement('span'),dot=document.createElement('span');
 item.className='projectTab';label.className='projectTitle';dot.className='changeDot';dot.setAttribute('aria-hidden','true');
 button.setAttribute('role','tab');button.setAttribute('aria-controls','editorWorkspace');button.className='pickProject';
 button.append(dot,label);button.onclick=()=>chooseProject(t);
 button.onkeydown=e=>{
   const backward=e.key==='ArrowLeft',i=projectTabs.indexOf(t);
   if(!backward&&!['ArrowRight','Home','End'].includes(e.key))return;
   e.preventDefault();
   const target=projectTabs[e.key==='Home'?0:e.key==='End'?projectTabs.length-1:(i+(backward?-1:1)+projectTabs.length)%projectTabs.length];
   chooseProject(target);target.button.focus()
 };
 close.className='closeProject';close.textContent='×';close.onclick=()=>requestClose(t);
 item.append(button,close);strip.append(item);
 Object.assign(t,{item,button,label,close})
}
function refreshTabs(){
 if(!activeTab)return;
 capture();
 for(const t of projectTabs){
   if(!t.item)buildTab(t);
   const name=t.project.name,active=t===activeTab;
   t.label.textContent=name;
   t.button.title=name+(t.dirty?' · Unsaved changes':'');
   t.button.setAttribute('aria-label',t.button.title);
   t.button.setAttribute('aria-selected',String(active));
   t.button.tabIndex=active?0:-1;
   t.item.classList.toggle('current',active);
   t.item.classList.toggle('unsaved',t.dirty);
   t.close.title='Close '+name;t.close.setAttribute('aria-label',t.close.title);
 }
 $('copyDrawing').disabled=$('copyLetter').disabled=!glyph();
 $('copyLetter').title='Copy '+selected+' and all its alternates (Ctrl+Shift+C)';
 queueWorkspace()
}
function saveTab(t){
 capture();
 download(JSON.stringify({...t.project,version:2}),'.gfm','application/json',t.project.name);
 t.saved=t.project;t.dirty=false;if(t===activeTab)dirty=false;
 refreshTabs()
}
function requestClose(t){
 if(drag)return;
 capture();
 if(!t.dirty)return dropTab(t);
 closeTarget=t;$('closeProjectName').textContent='Close “'+t.project.name+'”?';
 closing.showModal();$('cancelClose').focus()
}
function dropTab(t){
 const index=projectTabs.indexOf(t);if(index<0)return;
 const current=t===activeTab;
 projectTabs.splice(index,1);removedTabs.add(t.id);t.item.remove();
 if(current){
   activeTab=null;
   loadTab(projectTabs[Math.min(index,projectTabs.length-1)]||makeTab({project:empty('My Georgian'),selected:'ა',script:'Mkhedruli'}))
 }else refreshTabs();
 closeTarget=null;flushProject()
}
on('addProject',()=>$('newFont').click());
on('cancelClose',()=>closing.close());
on('discardProject',()=>{closing.close();dropTab(closeTarget)});
on('saveClose',()=>{saveTab(closeTarget);closing.close();dropTab(closeTarget)});
function queueWorkspace(){
 clearTimeout(timer);timer=setTimeout(flushProject,350)
}
function persist(){
 dirty=project!==activeTab?.saved;
 if(activeTab)activeTab.item.classList.toggle('unsaved',dirty);
 queueWorkspace()
}
function autosaveFailed(){
 storageFailed=true;
 for(const t of projectTabs)t.stored=null;
 toast('Could not autosave tabs. Save each edited project as a .gfm file.')
}
function flushProject(){
 clearTimeout(timer);timer=null;
 if(!storage||!activeTab)return;
 capture();
 try{
   const tx=storage.transaction('project','readwrite'),store=tx.objectStore('project');
   tx.onabort=autosaveFailed;
   const removed=[...removedTabs];
   const tabs=projectTabs.map(t=>{
     if(t.stored!==t.project){store.put(t.project,'font:'+t.id);t.stored=t.project}
     const {id,selected,script,formIndex,view,dirty}=t;
     return {id,selected,script,formIndex,view,dirty}
   });
   for(const id of removed)store.delete('font:'+id);
   store.put({tabs,current:activeTab.id},'latest');
   tx.oncomplete=()=>{storageFailed=false;for(const id of removed)removedTabs.delete(id)}
 }catch{autosaveFailed()}
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)flushProject()});
window.addEventListener('pagehide',flushProject);
window.addEventListener('beforeunload',e=>{
 if((dirty||projectTabs.some(t=>t.dirty))&&(!storage||storageFailed)){e.preventDefault();e.returnValue=''}
});
function ready(saved){
 if(activeTab)return;
 if(saved?.project)makeTab({...saved,dirty:!saved.project.sample});
 if(!projectTabs.length){examples();makeTab(snapshot())}
 loadTab(projectTabs.find(t=>t.id===saved?.current)||projectTabs[0])
}
function boot(){
 try{
   const open=indexedDB.open('SakidiStudioV1',1);
   open.onupgradeneeded=()=>open.result.createObjectStore('project');
   open.onerror=()=>ready();
   open.onsuccess=()=>{
     storage=open.result;
     const tx=storage.transaction('project'),store=tx.objectStore('project'),req=store.get('latest');
     req.onsuccess=()=>{
       const saved=req.result;
       if(!Array.isArray(saved?.tabs))return;
       for(const data of saved.tabs){
         const read=store.get('font:'+data.id);
         read.onsuccess=()=>{if(read.result){
           const t=makeTab({...data,project:read.result});t.stored=t.project
         }}
       }
     };
     tx.oncomplete=()=>ready(req.result);
     tx.onabort=()=>{storage=null;ready();autosaveFailed()}
   }
 }catch{ready()}
}
// Keep a detached, in-memory clipboard inside GFM. Only the glyph data travels.
function formsOf(g){return g?[g,...(g.variants||[])]:[]}
function detached(g){
 const {gid,feature,bearing,variants,...drawing}=g;
 return structuredClone(drawing)
}
function copyForms(all){
 const g=glyph();if(!g)return toast('Select a drawing to copy.');
 const list=all?formsOf(baseGlyph()):[g];
 glyphCopy={all,forms:list.map(detached),ch:selected,name:project.name,baseline:project.guides.base,index:formIndex,
   from:activeTab.id,sources:GFMRights.transfer(project)};
 const info=selected+' · '+(all?list.length+' forms':'drawing '+(formIndex+1));
 $('clipBadge').textContent=selected+(list.length>1?' × '+list.length:'');$('clipBadge').hidden=false;
 $('pasteDrawing').disabled=false;$('pasteDrawing').title='Paste '+info+' (Ctrl+V)';
 toast('Copied '+info+'. Choose a project and paste.')
}
function targetPlan(ch){
 const current=formsOf(project.glyphs[ch]),count=current.length,num=glyphCopy.forms.length;
 const original=project.sourceFont?.ids[ch]?.length||0;
 const max=sourceLocked()?original:extension()?Math.min(10,Math.max(1,original)+extension().sets.length):10;
 const modes=[];
 if(!count&&num<=max)modes.push(['new','Add '+(num===1?'drawing':'all '+num+' forms')]);
 if(count){
   if(!glyphCopy.all)modes.push(['replace','Replace drawing '+(ch===selected?formIndex+1:1)]);
   if(glyphCopy.all&&num>=original&&(num<=max||num===original))modes.push(['all',count===1?'Replace the current letter':'Replace all '+count+' forms']);
   if(count+num<=max)modes.push(['append',num===1?'Add as alternate':'Append '+num+' forms']);
 }
 return {current,modes,max,original}
}
function pasteChoices(){
 const ch=$('pasteTarget').value,{modes,max,original}=targetPlan(ch);
 const menu=$('pasteMode');menu.replaceChildren();
 for(const [mode,label] of modes)menu.add(new Option(label,mode));
 menu.disabled=$('applyPaste').disabled=!modes.length;
 const reason=!max?'This imported font only accepts existing letters.':original?'The imported layout requires its original forms. Copy one drawing or choose another target.':'This would exceed ten forms. Choose another target or copy one drawing.';
 $('pasteExplanation').textContent=modes.length?'The drawing aligns to this font’s baseline. Existing kerning stays in place. Undo reverses this paste.':reason
}
function pasteCopied(){
 if(!glyphCopy||drag||pasteBox.open)return;
 const {forms,all,ch,index,name}=glyphCopy;
 const dest=$('pasteTarget');dest.replaceChildren();
 for(const key of new Set([selected,ch])){
   const label=key+'  ·  U+'+key.codePointAt(0).toString(16).toUpperCase().padStart(4,'0');
   dest.add(new Option(label+(key===selected?'  (selected)':'  (original letter)'),key))
 }
 if(!targetPlan(selected).modes.length&&targetPlan(ch).modes.length)dest.value=ch;
 $('pasteTitle').textContent='Paste into '+project.name;
 $('clipName').textContent=ch+'  ·  '+name;
 $('clipDetails').textContent=!all?'Drawing '+(index+1):forms.length===1?'Base drawing':'Base drawing and '+(forms.length-1)+(forms.length===2?' alternate':' alternates');
 const ctx=$('clipPreview').getContext('2d'),g=forms[0],b=bounds(g);
 const scale=Math.min(110/(b.x2-b.x1),104/(b.y2-b.y1));
 ctx.clearRect(0,0,134,128);drawInk(ctx,g,67-scale*(g.x+(b.x1+b.x2)/2),64+scale*(g.y-(b.y1+b.y2)/2),scale);
 showRights('pasteRights',glyphCopy.from===activeTab.id?'':GFMRights.inspect(project,glyphCopy.sources));
 pasteChoices();pasteBox.showModal();dest.focus()
}
function pasteForms(){
 const ch=$('pasteTarget').value,how=$('pasteMode').value,{current,modes}=targetPlan(ch);
 if(!modes.some(([key])=>key===how))return;
 const shift=project.guides.base-glyphCopy.baseline;
 const incoming=glyphCopy.forms.map(src=>{
   const v=detached(src);
   v.y+=shift;
   for(const part of [v.vector,v.sourceGeometry,v.pixelMetrics,v.calligraphy?.metrics])if(part)part.y+=shift;
   return v
 });
 let next=0,list=incoming;
 if(how==='append'){next=current.length;list=current.concat(incoming)}
 if(how==='replace'){
   next=ch===selected?formIndex:0;list=current.slice();list[next]=incoming[0]
 }
 const [first,...variants]=list,group=groupOf(ch);
 const custom=group==='Custom'&&!project.custom.includes(ch)?[...project.custom,ch]:project.custom;
 const candidate={...project,custom,glyphs:{...project.glyphs,[ch]:{...first,variants}}};
 if(glyphCopy.from!==activeTab.id&&glyphCopy.sources.length)
   candidate.sources=GFMRights.combined(GFMRights.sources(project),glyphCopy.sources);
 try{
   GFMRights.checkProject(candidate);
   if(incoming.some(g=>[g,g.sourceGeometry,g.vector,g.pixelMetrics,g.calligraphy?.metrics].some(v=>v&&Math.abs(v.y)>10000)))throw Error('The shifted drawing is outside the supported range.');
   if(project.sourceFont)buildFont(candidate)
 }catch(e){$('pasteExplanation').textContent='Cannot paste here. '+e.message;return}
 before();project=candidate;selected=ch;script=group;formIndex=next;
 pasteBox.close();window.gfmShowCanvas?.();tab(false);resetView();refresh();persist();
 toast('Pasted '+ch+' · '+incoming.length+(incoming.length===1?' drawing':' forms')+' into '+project.name+'.')
}
$('pasteTarget').onchange=pasteChoices;
on('copyDrawing',()=>copyForms(false));on('copyLetter',()=>copyForms(true));
on('pasteDrawing',pasteCopied);on('applyPaste',pasteForms);on('cancelPaste',()=>pasteBox.close());
on('clearClip',()=>{glyphCopy=null;$('clipBadge').hidden=true;$('pasteDrawing').disabled=true;$('pasteDrawing').title='Paste copied drawings';pasteBox.close()});
