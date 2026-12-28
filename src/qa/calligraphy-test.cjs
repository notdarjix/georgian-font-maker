const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('fs'),{pathToFileURL}=require('url');
(async()=>{
 const browser=await chromium.launch({channel:process.env.GFM_BROWSER,headless:true});
 const errors=[];
 try{
 for(const [width,height,touch] of [[1360,854,false],[768,1024,true],[1024,768,true]]){
 const p=await browser.newPage({viewport:{width,height},hasTouch:touch,acceptDownloads:true});
 p.on('pageerror',e=>{errors.push(e.message);console.error(e)});p.setDefaultTimeout(4800);
 const click=s=>touch?p.tap(s):p.click(s),val=s=>p.inputValue(s),pick=(s,v)=>p.selectOption(s,v);
 const save=async(id='#save')=>{const [f]=await Promise.all([p.waitForEvent('download'),click(id)]);return fs.readFileSync(await f.path())};
 const shot=async name=>{await p.waitForTimeout(200);await p.screenshot({path:'src/qa/'+name+'.png'})};
 await p.goto(pathToFileURL('GFM.html').href);await p.waitForSelector('#tiles button');await click('#calligraphy');await click('#calExample');
 await shot('cal-'+width);
 assert.equal(await val('#calDestination'),'alternate');
 const c=()=>p.locator('#calCanvas').boundingBox();
 const draw=async()=>{const r=await c();await p.mouse.move(r.x+r.width*.4,r.y+r.height*.3);await p.mouse.down();await p.mouse.move(r.x+r.width*.6,r.y+r.height*.7,{steps:26});await p.mouse.up()};
 const ink=()=>p.evaluate(()=>document.querySelector('#calCanvas').toDataURL());
 const before=await ink();
 await click('[data-nib=oval]');await p.waitForTimeout(140);assert.notEqual(await ink(),before);
 await pick('#calMode','pen');
 await click('#calClear');assert.ok(await p.isDisabled('#calApply'));
 if(touch){
   const client=await p.context().newCDPSession(p);
   const r=await c(),x=Math.round(r.x+r.width/2),y=Math.round(r.y+r.height/2);
   const act=(type,touchPoints)=>client.send('Input.dispatchTouchEvent',{type,touchPoints});
   await act('touchStart',[{x:x-50,y}]);
   for(let i=1;i<=10;i++)await act('touchMove',[{x:x-50+10*i,y:y+i*6}]);
   await act('touchEnd',[]);await p.waitForTimeout(150);
   assert.equal(await p.textContent('#calCount'),'1 stroke');
   await p.waitForTimeout(260);await click('#calOnly');await p.waitForTimeout(120);assert.equal(await p.isChecked('#calOnly'),true,'Pen only check');await act('touchStart',[{x,y}]);await act('touchMove',[{x:x+45,y:y+80}]);await act('touchEnd',[]);
   await act('touchStart',[{x:x-35,y,id:1},{x:x+35,y,id:2}]);
   await act('touchMove',[{x:x-60,y:y+30,id:1},{x:x+60,y:y+30,id:2}]);await act('touchEnd',[]);await p.waitForTimeout(150);
   assert.equal(await p.textContent('#calCount'),'1 stroke');
   assert.notEqual(await p.textContent('#calFit'),'100%');await click('#calFit');
   const pen=(type,x,y,force)=>client.send('Input.dispatchMouseEvent',{type,x,y,pointerType:'pen',force,button:'left',buttons:type==='mouseReleased'?0:1});
   await pen('mousePressed',x-35,y-60,.15);
   for(let i=1;i<=12;i++)await pen('mouseMoved',x-35+7*i,y-60+5*i,.15+i*.065);
   await pen('mouseReleased',x+49,y,0);await p.waitForTimeout(90);
   assert.equal(await p.textContent('#calCount'),'2 strokes');
 }else{
   await draw();await pick('#calScope','next');await click('[data-nib=brush]');await draw();
   await pick('#calScope','0');await click('[data-nib=round]');await click('#calUndo');assert.equal(await p.getAttribute('[data-nib=oval]','aria-pressed'),'true');
   await click('#calRedo');assert.equal(await p.getAttribute('[data-nib=round]','aria-pressed'),'true');
 }
 await click('#calApply');await p.waitForSelector('#calligraphyDialog',{state:'hidden'});
 const data=await save(),project=JSON.parse(data),g=project.glyphs['ა'].variants[1];
 assert.ok(g.calligraphy);const strokes=g.calligraphy.strokes;assert.equal(strokes.length,2);
 if(touch){
  assert.ok(strokes[1].pen);assert.ok(strokes[1].points.at(-1)[2]>strokes[1].points[0][2])
 }else{assert.equal(strokes[0].style.shape,'round');assert.equal(strokes[1].style.shape,'brush')}
 await p.setInputFiles('#projectFile',{name:'ink.gfm',mimeType:'application/json',buffer:data});await click('#confirm');await click('#forms');await click('#formCards button:nth-child(3)');
 await click('#repair');assert.equal(await p.textContent('#calCount'),'2 strokes');
 await pick('#calScope','all');await click('[data-nib=broad]');await click('#calApply');
 await p.waitForSelector('#calligraphyDialog',{state:'hidden'});
 const edited=JSON.parse(await save()).glyphs['ა'].variants[1];assert.notEqual(edited.d,g.d);
 const otf=await save('#export');assert.equal(otf.subarray(0,4).toString(),'OTTO');
 console.log(width,'passed pen, changes, editable form and OTF',otf.length);await p.close()
 }
 assert.deepEqual(errors,[])
 }catch(e){const p=browser.contexts().at(-1)?.pages()[0];if(p)await p.screenshot({path:'src/qa/cal-fail.png'});throw e}finally{await browser.close()}
})();
