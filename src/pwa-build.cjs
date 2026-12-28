const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),sharp=require('sharp');
require('./build.cjs');
const out='gfm-install/dist';
const html=fs.readFileSync('GFM.html','utf8'),file=f=>path.join(out,f);
const manifest={name:'GFM – Georgian Font Maker',short_name:'GFM',description:'Draw, scan, edit and export your Georgian fonts.',id:'./',scope:'./',start_url:'./',display:'standalone',background_color:'#f8faf9',theme_color:'#106854',lang:'en',categories:['graphics','productivity'],icons:[]};
(async()=>{
 fs.mkdirSync(out,{recursive:true});
 for(const size of [180,192,512,512]){
   const mask=manifest.icons.length===2,name=mask?'maskable.png':'gfm-'+size+'.png';
   const drawing=html.match(/<div class="brand".*?<svg[^>]*><rect[^>]*>(.*?)<\/svg>/)[1];
   const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+size+'" height="'+size+'" viewBox="0 0 36 36"><rect width="36" height="36" rx="'+(mask||size===180?0:7)+'" fill="#106854"/><g transform="'+(mask?'translate(3.6 3.6) scale(.8)':'translate(0 0)')+'">'+drawing+'</g></svg>';
   await sharp(Buffer.from(svg)).png().toFile(file(name));
   if(size!==180)manifest.icons.push({src:name,sizes:size+'x'+size,type:'image/png',purpose:mask?'maskable':'any'});
 }
 fs.writeFileSync(file('manifest.webmanifest'),JSON.stringify(manifest,null,2));
 const head=[
  '<meta name="mobile-web-app-capable" content="yes">',
  '<meta name="apple-mobile-web-app-capable" content="yes">',
  '<meta name="apple-mobile-web-app-title" content="GFM">',
  '<link rel="apple-touch-icon" href="./gfm-180.png">',
  '<link rel="icon" href="./gfm-192.png">',
  '<link rel="manifest" href="./manifest.webmanifest" crossorigin="use-credentials">'
 ];
 fs.writeFileSync(file('index.html'),html.replace('</head>',head.join('\n')+'\n</head>'));
 const files=['index.html','manifest.webmanifest','gfm-180.png',...manifest.icons.map(i=>i.src)];
 const worker=fs.readFileSync('src/sw.js','utf8'),hash=crypto.createHash('sha256').update(worker);
 files.forEach(f=>hash.update(fs.readFileSync(file(f))));
 const version=hash.digest('hex').slice(0,16);
 fs.writeFileSync(file('sw.js'),worker.replace('__VERSION__',version).replace('__FILES__',JSON.stringify(files)));
 console.log('Built GFM',version);
})().catch(e=>{console.error(e);process.exitCode=1});
