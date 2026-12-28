const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),{pathToFileURL}=require('node:url');
(async()=>{
 const b=await chromium.launch({channel:process.env.GFM_BROWSER,headless:true});
 try{
 const p=await b.newPage({offline:true,acceptDownloads:true,viewport:{width:1366,height:850}});
 const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)});p.setDefaultTimeout(8500);
 const click=s=>p.click(s),key=k=>p.keyboard.press(k),pick=i=>p.locator('.pickProject').nth(i).click();
 const down=async s=>{const [d]=await Promise.all([p.waitForEvent('download'),click(s)]);return fs.readFileSync(await d.path())};
 const save=async()=>JSON.parse(await down('#save'));
 const open=async file=>{await p.setInputFiles('#projectFile',file);await click('#confirm')};
 const label=async value=>assert.equal(await p.textContent('#formLabel'),value);
 await p.goto(pathToFileURL('GFM.html').href);await p.waitForSelector('.pickProject');
 const original=await save();
 original.name='Three forms';
 original.sample=false;
 original.kerning={'აბ':-30};
 const a=original.glyphs['ა'];
 a.variants.push({...a.variants[0],angle:4});
 await open({name:'forms.gfm',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(original))});
 await label('Forms 1/3');
 await click('#forms');await click('#formCards button:nth-child(2)');await key('Control+c');
 await click('#addProject');await p.fill('#entry','Copy study');await click('#confirm');
 assert(await p.isDisabled('#undo'));await key('Control+v');await click('#applyPaste');await label('Forms 1/1');
 let saved=await save();assert.equal(saved.glyphs['ა'].d,original.glyphs['ა'].variants[0].d);
 await click('#undo');await label('Forms');assert(await p.isEnabled('#redo'));
 await pick(1);await label('Forms 2/3');assert(await p.isDisabled('#undo'));
 await click('#board');await key('ArrowRight');assert(await p.isEnabled('#undo'));
 await key('Control+Shift+c');await pick(2);assert(await p.isEnabled('#redo'));await click('#redo');await label('Forms 1/1');
 await click('#pasteDrawing');await p.screenshot({path:'src/qa/tab-paste.png'});await p.selectOption('#pasteMode','all');await click('#applyPaste');await label('Forms 1/3');
 await pick(1);await click('#undo');assert(await p.isEnabled('#redo'));assert.deepEqual((await save()).glyphs,original.glyphs);
 await pick(2);saved=await save();assert.equal(saved.glyphs['ა'].variants[0].x,original.glyphs['ა'].variants[0].x+1);
 await click('#undo');await label('Forms 1/1');await click('#redo');
 await click('#tiles button:nth-child(2)');await click('#pasteDrawing');await click('#applyPaste');await label('Forms 1/3');
 await click('#pasteDrawing');await p.selectOption('#pasteMode','append');await click('#applyPaste');await label('Forms 4/6');
 await click('#forms');await click('#formCards button:nth-child(6)');
 await click('#copyDrawing');await pick(1);await click('#pasteDrawing');await p.selectOption('#pasteMode','replace');await click('#applyPaste');
 saved=await save();assert.deepEqual(saved.kerning,original.kerning);assert.equal(saved.glyphs['ა'].variants.length,2);
 await click('#undo');await click('#copyLetter');await pick(2);await label('Forms 6/6');
 await p.screenshot({path:'src/qa/tab-main.png'});
 await p.waitForTimeout(490);await p.reload();await p.waitForSelector('.pickProject');assert.equal(await p.locator('.pickProject').count(),3);
 await label('Forms 6/6');assert.equal(await p.textContent('#family'),'Copy study');assert(await p.isDisabled('#undo'));
 await p.locator('.closeProject').nth(2).click();await click('#cancelClose');await label('Forms 6/6');
 await p.locator('.closeProject').nth(2).click();saved=JSON.parse(await down('#saveClose'));assert.equal(saved.name,'Copy study');
 assert.equal(await p.locator('.pickProject').count(),2);
 await pick(1);await click('#copyLetter');
 // Exercise the imported-font path using a Latin fixture with its own GDEF.
 const latin=await p.evaluate(()=>{
   const glyph={d:'M0 0 L50 100 L100 0 Z',width:100,height:100,w:420,h:540,x:260,y:270,angle:0,advance:520};
   const bytes=buildFont({name:'Latin Shapes',space:280,guides:{top:750,base:0,body:450,bottom:-250},
     glyphs:{A:glyph,V:{...glyph,angle:180}},kerning:{AV:-65},contextual:false});
   const tables=GFMFontIO.unpack(new Uint8Array(bytes));
   tables.GDEF=Uint8Array.of(0,1,0,0,0,0,0,0,0,0,0,0);
   new DataView(tables.head.buffer,tables.head.byteOffset).setUint32(8,0);
   const data=GFMWriter.pack(Object.fromEntries(Object.entries(tables).map(([tag,table])=>[tag,{encode:()=>table}])));
   return Array.from(new Uint8Array(data));
 });
 await open({name:'latin.otf',mimeType:'font/otf',buffer:Buffer.from(latin)});
 const priorLetter=await p.textContent('#letter'),priorLabel=await p.textContent('#formLabel');
 await click('#pasteDrawing');await p.selectOption('#pasteTarget','ა');await click('#applyPaste');await label('Forms 1/3');
 await click('#export');
 assert.match(await p.textContent('#exportRights'),/No license found/);
 const bytes=await down('#confirmExport');
 const result=await p.evaluate(data=>{
 const f=GFMFontIO.importFont(Uint8Array.from(atob(data),s=>s.charCodeAt(0)));return [f.project.glyphs['ა'].variants.length,f.project.kerning.AV,f.native]
 },bytes.toString('base64'));
 assert.deepEqual(result,[2,-65,false]);
 await click('#undo');await label(priorLabel);assert.equal(await p.textContent('#letter'),priorLetter);await click('#redo');await label('Forms 1/3');
 assert.deepEqual(errors,[]);console.log('Independent tab histories, clipboard snapshots, alternate replacement + append, reload, save/close, imported Latin export OK',result);
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
