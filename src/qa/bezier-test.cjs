const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({channel:process.env.GFM_BROWSER,headless:true});
 try{
 const p=await b.newPage({viewport:{width:1366,height:820}});
 const errs=[];p.on('pageerror',e=>{console.error(e);errs.push(e.message)});
 p.setDefaultTimeout(4000);
 await p.setContent('<!doctype html><meta charset="utf-8"><style>'+fs.readFileSync('src/style.css','utf8')+'</style><body>');
 for(const f of ['bezier.js','opentype.min.js','font.js','trace.js'])await p.addScriptTag({path:require('node:path').resolve('src',f)});
 const bz=k=>p.locator('[data-bz='+k+']'),click=k=>bz(k).click(),status=()=>p.evaluate(()=>window.result);
 await p.evaluate(()=>{
   window.guides={top:750,body:450,base:0,bottom:-250};
   window.base={width:100,height:100,w:350,h:540,x:220,y:275,angle:31,advance:465,d:'M 0 0 L 100 0 L 100 100 L 0 100 Z M 30 30 Q 20 50 30 70 L 70 70 L 70 30 Z'};
   window.begin=g=>{window.result=null;openBezier('ა',g||base,guides,r=>window.result=r)};
   begin()
 });
 await click('apply');
 const g=await status();
 assert.deepEqual(g,{d:'M 0 0 L 100 0 L 100 100 L 0 100 Z M 30 30 Q 20 50 30 70 L 70 70 L 70 30 Z',width:100,height:100,w:350,h:540,x:220,y:275});
 await p.evaluate(()=>begin());await click('curve');await click('split');await click('undo');await click('redo');await click('delete');await click('smooth');await click('line');
 await click('removeRing');await click('undo');await click('in');await click('out');await click('fit');
 await bz('x').fill('500');await bz('x').press('Enter');
 await click('apply');const edited=await status();
 assert.notEqual(edited.d,g.d);
 const loaded=await p.evaluate(async()=>{
 const bytes=buildFont({name:'Bezier',guides,glyphs:{'ა':{...base,...result}}});
 await new FontFace('Test',bytes).load();return true
 });assert.equal(loaded,true);
 await p.evaluate(()=>begin({...base,angle:0,width:100,height:100,w:400,h:400,x:200,y:200}));
 const box=await bz('canvas').boundingBox(),s=Math.min(box.width-110,box.height-82);
 const x=box.x+(box.width-s)/2,y=box.y+(box.height-s)/2;
 const drag=async(x,y,dx,dy)=>{await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x+dx,y+dy,{steps:4});await p.mouse.up()};
 await drag(x,y,46,7);
 assert.ok(Number(await bz('x').inputValue())>20);
 await p.keyboard.press('Control+z');await p.mouse.dblclick(x+s/2,y);
 assert.equal(await bz('count').textContent(),'9 anchors');await click('undo');
 await click('add');await p.mouse.click(x+s/2,y);assert.equal(await bz('count').textContent(),'9 anchors');await click('undo');
 await drag(x+s/2,y,0,40);await click('apply');
 const bend=await status();assert.ok(bend.d.includes('M 0 0 Q'));assert.equal(bend.w,400);
 await p.evaluate(()=>{
   const c=document.createElement('canvas');c.width=320;c.height=400;
   const ctx=c.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,320,400);ctx.fillStyle='black';
   ctx.fill(new Path2D('M166 21 C101 27 78 87 123 131 C158 165 233 182 233 264 C233 327 198 365 143 361 C70 357 78 294 99 246 C60 249 24 281 26 321 C29 402 213 411 270 319 C316 245 269 181 207 145 C128 100 110 76 166 21Z'));
   const trace=traceInk(c);begin({...base,...trace,w:325,h:450,x:207.5,y:225,angle:0})
 });
 await p.screenshot({path:'src/qa/bezier.png'});
 await click('cancel');assert.equal(await status(),null);assert.deepEqual(errs,[]);
 console.log('Bézier test passed rotated round-trip, point drag, edge bend, split, smooth, line, undo, redo and font export.');
 }finally{await b.close()}
})();
