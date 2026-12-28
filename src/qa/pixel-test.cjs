const {chromium}=require('playwright'),fs=require('node:fs'),Path=require('node:path'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:process.env.GFM_BROWSER,headless:true});
 try{
 const page=await browser.newPage({viewport:{width:1320,height:800}});
 page.setDefaultTimeout(4500);
 const errors=[];
 page.on('pageerror',e=>{errors.push(e.message);console.log(e)});
 const font=fs.existsSync('src/NotoSansGeorgian.ttf')?'@font-face{font-family:GFMReference;src:url(data:font/ttf;base64,'+fs.readFileSync('src/NotoSansGeorgian.ttf').toString('base64')+')}':'';
 await page.setContent('<!doctype html><meta charset="utf-8"><style>'+fs.readFileSync('src/style.css','utf8')+font+'</style><body>');
 for(const file of ['code.js','ink.js','grid-tools.js','pixels.js','opentype.min.js','variation.js','font.js'])await page.addScriptTag({path:Path.resolve('src',file)});
 await page.evaluate(()=>{window.start=(prior=null)=>openPixels('ა',prior,g=>window.glyph=g); start()});
 const px=id=>page.locator('[data-px='+id+']');
 const pt=async(x,y)=>{
 const box=await px('canvas').boundingBox(),size=Number(await px('size').inputValue());
 const step=Math.floor(Math.min(box.width-90,box.height-18)/size);
 return [box.x+Math.floor((box.width-size*step)/2)+step*(x+.5),box.y+Math.floor((box.height-size*step)/2)+step*(y+.5)]
 };
 const click=async(x,y,opts)=>page.mouse.click(...await pt(x,y),opts);
 async function drag(a,b,c,d){
 await page.mouse.move(...await pt(a,b));await page.mouse.down();await page.mouse.move(...await pt(c,d));await page.mouse.up()
 }
 assert.equal(await px('size').inputValue(),'16');
 await drag(6,4,8,4);await drag(7,5,11,9);await drag(11,10,11,11);await drag(6,11,11,11);await drag(5,10,5,9);
 await page.keyboard.press('5');await click(6,8);await page.keyboard.press('3');await click(5,11);
 await click(6,8,{button:'right'});await px('undo').click();await px('redo').click();await px('undo').click();
 await page.keyboard.press('1');await page.keyboard.press('ArrowRight');await page.keyboard.press('ArrowLeft');
 if(process.env.SHOWPIX)await page.screenshot({path:process.env.SHOWPIX});
 await px('apply').click();
 const g=await page.evaluate(()=>window.glyph);
 assert.equal(g.pixels.cells[8*16+6],5);assert.equal(g.pixels.cells[11*16+5],3);
 assert.equal(g.width,7);assert.equal(g.height,8);assert.equal(g.y-g.h/2,0);
 await page.evaluate(()=>start(glyph.pixels));
 await px('size').selectOption('32');await px('undo').click();await px('apply').click();
 assert.equal((await page.evaluate(()=>glyph)).d,g.d);
 await page.evaluate(()=>start(glyph.pixels));await px('clear').click();
 assert.ok(await px('apply').isDisabled());await px('undo').click();await px('cancel').click();
 const result=await page.evaluate(async()=>{
 const test=(cells,n=12)=>{
 let proof;openPixels('ა',{size:n,cells},g=>proof=g);document.querySelector('[data-px=apply]').click();
 const c=document.createElement('canvas').getContext('2d');
 const path=new Path2D(proof.d);
 const r=cells.reduce((p,v,i)=>v?Math.min(p,i%n):p,n);
 const t=Math.floor(cells.findIndex(Boolean)/n);
 for(let i=0;i<cells.length;i++){
 const x=i%n-r,y=Math.floor(i/n)-t;
 for(const dx of [.17,.58,.84])for(const dy of [.22,.48,.92]){
 const v=cells[i],expect=v===1||v===2&&dx+dy<1||v===3&&dx>dy||v===4&&dx+dy>1||v===5&&dx<dy;
 if(c.isPointInPath(path,x+dx,y+dy)!==expect)throw Error('wrong vector topology at '+i)
 }
 }
 return proof
 };
 for(const n of GFMGridSizes){
 const g=test(Array(n*n).fill(1),n);
 if(g.d!=='M 0 0 L '+n+' 0 L '+n+' '+n+' L 0 '+n+' Z')throw Error(g.d);
 }
 let seed=1;
 for(let i=0;i<15;i++)test(Array.from({length:256},()=>Math.floor((seed=seed*16807%2147483647)/2147483647*6)),16);
 const ring=test(Array.from({length:144},(_,i)=>+(i<12||i%12===0||i%12===11||i>=132)));
 const font=buildFont({name:'PixelCheck',guides:{top:750,body:450,base:0,bottom:-250},glyphs:{'ა':ring}});
 await new FontFace('PixelCheck',font).load();
 return ring.d
 });
 console.log('Pixel editor passed topology, re-edit, drawing, keyboard, undo, redo, size, and OpenType checks.',result);
 assert.deepEqual(errors,[]);
 }finally{await browser.close()}
})()
