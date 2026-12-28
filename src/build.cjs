const fs=require('node:fs');
const read=f=>fs.readFileSync(f,'utf8');
const preview=process.argv.includes('--preview');
let html=read('src/template.html');
const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
for(const file of ['NOTICE','LICENSE','FONT-OWNERSHIP.md','src/LICENSE-opentype.txt','src/OFL.txt']){
 html=html.replace('<!-- '+file+' -->',()=>escape(read(file)));
}
for(const [name,file] of Object.entries({STYLES:'style.css',LIB:'opentype.min.js',FONT:'font.js',LAYOUT:'layout.js',FONTIO:'fontio.js',TRACE:'trace.js',SCAN:'scan.js',WORKSHEET:'worksheet.js',PIXELS:'pixels.js',CODE:'code.js',REGISTER:'register.js',IMPORT:'import.js',BEZIER:'bezier.js',KERNING:'kerning.js',NIB:'nib.js',CALLIGRAPHY:'calligraphy.js',APP:'app.js'})){
 let content=read('src/'+file);
 if(name==='PIXELS')content=read('src/grid-tools.js')+'\n;'+content;
 if(name==='FONT')content=read('src/rights.js')+'\n;'+read('src/ink.js')+'\n;'+read('src/variation.js')+'\n;'+content;
 if(name==='FONTIO')content=read('src/extend.js')+'\n;'+content;
 if(name==='STYLES')content+='\n'+read('src/calligraphy.css')+'\n'+read('src/tablet.css')+'\n'+read('src/mobile.css');
 if(name==='STYLES')content+='\n'+read('src/projects.css')+'\n'+read('src/metadata.css');
 if(name==='APP')content=content.replace('/* METADATA */',()=>read('src/metadata.js'));
 if(name==='APP')content=content.replace('/* PROJECTS */',()=>read('src/projects.js')).replace('/* MERGE_PREVIEW */false',String(preview))+'\n;'+read('src/install.js');
 if(name==='LIB')content='/*'+read('src/LICENSE-opentype.txt')+'*/\n'+content.replace(/\/\/# sourceMappingURL=.*/,'');
 if(name==='STYLES')content='/*'+read('src/OFL.txt')+'*/\n@font-face{font-family:GFMReference;src:url(data:font/ttf;base64,'+fs.readFileSync('src/NotoSansGeorgian.ttf').toString('base64')+') format("truetype");unicode-range:U+10A0-10FF,U+1C90-1CBF,U+2D00-2D2F}\n'+content;
 html=html.replace('/* '+name+' */',()=>content);
}
if(preview)html=html.replace('SakidiStudioV1','GFMExtensionPreviewV1')
 .replace('<title>GFM -','<title>GFM Preview -').replace('<div>GFM<small>Georgian Font Maker','<div>GFM<small>Extension preview')
 .replace('This copy already runs offline. To install GFM, open the hosted app link in your browser.','Extension preview · offline only. Keep a .gfm copy of your work for this preview.');
fs.writeFileSync(preview?'GFM-Preview.html':'GFM.html',html);
