// Runs in the editor scope. Project edits are immutable for undo and autosave.
function showRights(id,text){
 const box=$(id);
 box.textContent=text;
 box.hidden=!text;
}
function restoreRights(p){
 if(!p.sourceFont||p.metadata&&p.sources?.length)return;
 const source=GFMFontIO.sourceMetadata(p);
 p.metadata??=source;
 if(!p.sources?.length)p.sources=[GFMRights.origin(p.sourceFont.name||p.name,source)];
}
const infoForm=$('metadataForm'),infoDialog=$('metadataDialog');
function draftInfo(){
 return Object.fromEntries(GFMRights.keys.map(k=>[k,infoForm.elements.namedItem(k).value.trim()]));
}
function updateRights(){
 const meta=draftInfo();
 const identified=GFMRights.describe(meta);
 $('licenseHint').textContent=!meta.license&&!meta.licenseURL
   ?'Optional. GFM never applies its software license to your font.'
   :'Metadata hint · '+identified+'. Check the full agreement before distribution.';
 showRights('sourceNotes',GFMRights.inspect({...project,metadata:meta}));
}
function openMetadata(){
 $('metaFamily').value=project.name;
 for(const k of GFMRights.keys)infoForm.elements.namedItem(k).value=project.metadata?.[k]||'';
 $('metadataError').textContent='';
 const list=$('sourceList');
 list.replaceChildren();
 const sources=GFMRights.sources(project);
 $('originalNotices').hidden=!sources.length;
 $('originalNotices').open=false;
 for(const source of sources){
   const label=document.createElement('b'),terms=document.createElement('pre');
   label.textContent=source.name;
   terms.textContent=[source.copyright,source.license,source.licenseURL].filter(Boolean).join('\n')||'No notice recorded.';
   list.append(label,terms);
 }
 updateRights();
 infoDialog.showModal();
 if(!matchMedia('(pointer: coarse)').matches)$('metaFamily').select();
 infoDialog.querySelector('.infoScroll').scrollTop=0;
}
infoForm.oninput=updateRights;
infoForm.onsubmit=e=>{
 e.preventDefault();
 const name=$('metaFamily').value.trim(),metadata=draftInfo();
 try{
   if(!name)throw Error('Enter a font family name.');
   GFMRights.validate(metadata);
   const changed=GFMRights.keys.some(k=>metadata[k] !== (project.metadata?.[k]||''));
   if(name!==project.name||changed){
     before();
     project={...project,name,metadata};
     refresh();persist();
   }
   infoDialog.close();
 }catch(err){
   $('metadataError').textContent=err.message;
   $('metadataError').scrollIntoView({block:'nearest'});
 }
};
on('fontInfo',openMetadata);
for(const id of ['cancelMetadata','closeMetadata'])on(id,()=>infoDialog.close());
for(const id of ['fontPolicy','guidePolicy'])on(id,()=>$('rightsDialog').showModal());
on('closePolicy',()=>$('rightsDialog').close());
on('cancelExport',()=>$('exportReview').close());
on('reviewInfo',()=>{$('exportReview').close();openMetadata()});
on('confirmExport',()=>{$('exportReview').close();exportCurrentFont()});
