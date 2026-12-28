const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),{pathToFileURL}=require('node:url');
(async()=>{
 const b=await chromium.launch({channel:process.env.GFM_BROWSER,headless:true});
 try{
 const p=await b.newPage({offline:true,acceptDownloads:true,viewport:{width:1300,height:850}});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(12500);
 const px=k=>p.locator('[data-px='+k+']'),level=a=>p.click('[data-ink="'+a+'"]');
 const download=async id=>{const [d]=await Promise.all([p.waitForEvent('download'),p.click(id)]);return fs.readFileSync(await d.path())};
 await p.goto(pathToFileURL('GFM.html').href);await p.waitForSelector('#tiles button');
 await p.click('#newFont');await p.click('#confirm');await p.click('#pixels');
 await px('size').selectOption('8');await px('sample').uncheck();
 const r=await px('canvas').boundingBox(),s=Math.floor(Math.min(r.width-90,r.height-18)/8);
 const point=(x,y)=>[r.x+Math.floor((r.width-8*s)/2)+(x+.5)*s,r.y+Math.floor((r.height-8*s)/2)+(y+.5)*s];
 for(const a of [25,50,75,100]){
   await level(a);
   const col=1+a/25;
   await p.mouse.move(...point(col,2));await p.mouse.down();await p.mouse.move(...point(col,5),{steps:5});await p.mouse.up();
 }
 await level(25);await p.click('[aria-label="Lower right half"]');await p.mouse.click(...point(1,1));
 await p.mouse.move(10,10);
 const tones=()=>px('mini').evaluate(c=>[2,3,4,5].map(x=>c.getContext('2d').getImageData(x*32+15,100,1,1).data[3]));
 const orig=await tones();assert(orig.every((v,i)=>Math.abs(v-255*(i+1)/4)<1));
 await p.locator('#pixelDialog').screenshot({path:'src/qa/ink-editor.png'});
 await px('mono').check();assert.deepEqual(await tones(),[255,255,255,255]);await px('mono').uncheck();
 await p.click('[aria-label="Square"]');await level(75);await p.mouse.click(...point(2,3));
 assert.equal((await tones())[0],191);await px('undo').click();assert((await tones()).every((v,i)=>Math.abs(v-orig[i])<=1));
 await px('redo').click();assert.equal((await tones())[0],191);await px('undo').click();
 await px('size').selectOption('16');assert((await tones()).every((v,i)=>Math.abs(v-orig[i])<=1));await px('undo').click();
 await px('canvas').focus();await p.keyboard.press('ArrowRight');await p.keyboard.press('ArrowLeft');assert((await tones()).every((v,i)=>Math.abs(v-orig[i])<=1));
 await px('apply').click();
 const data=await download('#save'),saved=JSON.parse(data).glyphs['ა'].pixels;
 assert.equal(saved.opacity[9],25);assert.equal(saved.cells[9],4);
 const svg=(await download('#svgOut')).toString();
 for(const a of ['0.25','0.5','0.75','1'])assert(svg.includes('fill-opacity="'+a+'"'));
 const font=await download('#export');
 for(const [file,buffer] of [['ink.gfm',data],['ink.otf',font]]){
   await p.setInputFiles('#projectFile',{name:file,buffer,mimeType:'application/octet-stream'});await p.click('#confirm');
   await p.click('#repair');assert((await tones()).every((v,i)=>Math.abs(v-orig[i])<=1));await px('apply').click();
   const again=JSON.parse(await download('#save'));assert.deepEqual(again.glyphs['ა'].pixels,saved);
 }
 assert.deepEqual(errors,[]);console.log('Edited opacity, mixed squares + triangles, undo/redo, resize, nudge, fallback, SVG and GFM/OTF round trips passed');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
