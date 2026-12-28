const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('fs'),{pathToFileURL}=require('url');
(async()=>{
 const browser=await chromium.launch({channel:process.env.GFM_BROWSER,headless:true});
 const p=await browser.newPage({viewport:{width:1360,height:850},acceptDownloads:true});
 const errors=[];
 p.on('pageerror',e=>{errors.push(e.message);console.log('ERROR',e)});
 const click=s=>p.click(s),val=s=>p.inputValue(s),set=(s,v)=>p.fill(s,String(v)),pick=(s,v)=>p.selectOption(s,v),shot=name=>p.screenshot({path:'src/qa/'+name+'.png'});
 const download=async id=>{const [f]=await Promise.all([p.waitForEvent('download'),click(id)]);return fs.readFileSync(await f.path())};
 p.setDefaultTimeout(5000);
 try{
 await p.goto(pathToFileURL('GFM.html').href);
 await p.waitForSelector('#tiles button');await p.waitForTimeout(160);await shot('kern-studio');
 await click('#kerning');await p.waitForTimeout(100);await shot('kern-first');
 await pick('#kFirst','ა');await pick('#kSecond','ბ');
 await set('#kText','აბა აბა  დედა ადგა  ბაგე  ბადე  დგება');
 await set('#kValue',-55);await p.press('#kValue','Enter');assert.equal(await val('#kValue'),'-55');
 await click('#kSwap');assert.equal(await val('#kValue'),'0');
 await set('#kValue','25');await p.press('#kValue','Enter');
 await click('#kSwap');assert.equal(await val('#kValue'),'-55');
 await click('#kNext');assert.equal(await p.textContent('#kWhere'),'2 / 2');
 await click('#kPrev');
 const proof=()=>p.evaluate(()=>document.querySelector('#kProof').toDataURL());
 const adjusted=await proof();await click('#kShow');assert.notEqual(await proof(),adjusted);await click('#kShow');
 await shot('kerning');
 await click('#kAdjusted');assert.equal(await p.locator('#kList button').count(),2);
 await click('#kReset');assert.equal(await p.locator('#kList button').count(),1);await click('#kUndo');assert.equal(await val('#kValue'),'-55');
 await p.locator('#kPair').press('Shift+ArrowRight');assert.equal(await val('#kValue'),'-45');
 await click('#kUndo');
 const r=await p.locator('#kPair').boundingBox();
 await p.mouse.move(r.x+r.width*.56,r.y+r.height*.42);await p.mouse.down();await p.mouse.move(r.x+r.width*.56+19,r.y+r.height*.42,{steps:5});await p.mouse.up();await p.waitForTimeout(80);
 assert.ok(Number(await val('#kValue'))>-55);await click('#kUndo');assert.equal(await val('#kValue'),'-55');
 await click('#kApply');
 await click('#undo');assert.equal(Object.keys(JSON.parse(await download('#save')).kerning).length,0);await click('#redo');
 const saved=await download('#save'),project=JSON.parse(saved);assert.deepEqual(project.kerning,{'აბ':-55,'ბა':25});
 const file=await download('#export');
 const metrics=await p.evaluate(async bytes=>{
   const f=new FontFace('CheckPairs',new Uint8Array(bytes));await f.load();document.fonts.add(f);
   const c=document.createElement('canvas').getContext('2d');c.font='1000px CheckPairs';
   const differences=[];
   for(const word of ['აბ','ბა','აბა','აბა აბა','ა ბ','დედა']){c.fontKerning='none';const initial=c.measureText(word).width;c.fontKerning='normal';differences.push(Math.round(c.measureText(word).width-initial))}
   return differences
 },Array.from(file));
 console.log('Measured spacing changes',metrics);assert.deepEqual(metrics,[-55,25,-30,-60,0,0]);
 await p.setInputFiles('#projectFile',{name:'test.gfm',mimeType:'application/json',buffer:saved});await click('#confirm');
 await click('#kernLink');assert.equal(await val('#kValue'),'-55');
 await set('#kText','დედა დგება. დედა და ბადე. ბაგე აბა ბადე');
 const box=await p.locator('#kProof').boundingBox();
 await p.mouse.click(box.x+43,box.y+21);assert.equal(await val('#kFirst'),'დ');assert.equal(await val('#kSecond'),'ე');
 await p.setViewportSize({width:1024,height:680});await p.waitForTimeout(160);await shot('kern-small');
 await click('#kCancel');await p.keyboard.press('k');await p.waitForSelector('#kernDialog[open]');assert.equal(await val('#kText'),project.proof);
 assert.deepEqual(errors,[]);console.log('PASS: UI, text pair selection, reversed pairs, compare, undo, persistence, OpenType measurements')
 }catch(e){await shot('kern-fail');throw e}finally{await browser.close()}
})();
