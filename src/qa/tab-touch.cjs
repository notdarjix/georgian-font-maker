const {chromium}=require('playwright'),fs=require('fs'),assert=require('assert/strict'),{pathToFileURL}=require('url');
(async()=>{
 const b=await chromium.launch({channel:process.env.GFM_BROWSER,headless:true});
 try{
 for(const [width,height] of [[390,844],[320,568],[768,1024]]){
 const p=await b.newPage({offline:true,hasTouch:true,isMobile:true,viewport:{width,height},acceptDownloads:true});
 p.setDefaultTimeout(9000);
 const tap=id=>p.locator(id).first().tap();
 await p.goto(pathToFileURL('GFM.html').href);await p.waitForSelector('#copyLetter:enabled');
 await tap('#copyLetter');await tap('#addProject');await tap('#confirm');await tap('#pasteDrawing');
 await p.screenshot({path:'src/qa/clipboard-'+width+'.png'});
 assert(await p.evaluate(()=>document.querySelector('#pasteDialog').clientWidth>=document.querySelector('#pasteDialog').scrollWidth-1));
 await tap('#applyPaste');assert.equal(await p.textContent('#formLabel'),'Forms 1/2');
 await tap('#undo');assert.equal(await p.textContent('#formLabel'),'Forms');
 await tap('.pickProject');assert(await p.isDisabled('#redo'));
 await p.locator('.pickProject').nth(1).tap();await tap('#redo');
 assert.equal(await p.textContent('#formLabel'),'Forms 1/2');
 await p.locator('.closeProject').nth(1).tap();await tap('#discardProject');
 // A touch event can return before its click and IndexedDB write complete.
 // Verify both the visible tab list and the committed workspace before reload.
 await p.locator('.pickProject').nth(1).waitFor({state:'detached'});
 const count=await p.evaluate(()=>new Promise((resolve,reject)=>{
   const open=indexedDB.open('SakidiStudioV1');
   open.onerror=()=>reject(open.error);
   open.onsuccess=()=>{
     const db=open.result;
     const read=db.transaction('project').objectStore('project').get('latest');
     read.onsuccess=()=>resolve(read.result?.tabs?.length);
     read.onerror=()=>reject(read.error);
     db.close();
   };
 }));
 assert.equal(count,1);
 await p.reload();await p.waitForSelector('.pickProject');
 assert.equal(await p.locator('.pickProject').count(),1);
 assert.equal(await p.textContent('#family'),'Ink Study');
 console.log('Touch tabs, paste all, redo across tabs and discard',width);
 await p.close()
 }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
