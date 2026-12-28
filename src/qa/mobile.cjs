const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const server=http.createServer((req,res)=>{
 const name=req.url==='/'?'index.html':req.url.slice(1);
 if(!/^[a-z0-9.-]+\.(png|webmanifest|js|html)$/.test(name))return res.writeHead(404).end();
 res.setHeader('content-type',({'.png':'image/png','.webmanifest':'application/manifest+json','.html':'text/html','.js':'text/javascript'})[path.extname(name)]);
 res.end(fs.readFileSync('gfm-install/dist/'+name))
});
(async()=>{
 const browser=await chromium.launch({channel:process.env.GFM_BROWSER,headless:true});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const url='http://127.0.0.1:'+server.address().port+'/';
 const errors=[];
 try{
 for(const [width,height] of [[390,844],[320,568],[844,390],[768,1024],[1366,768]]){
   const options={hasTouch:true,isMobile:width!==1366,viewport:{width,height},deviceScaleFactor:1,acceptDownloads:true};
   const context=width===390?await chromium.launchPersistentContext('',{...options,channel:process.env.GFM_BROWSER,headless:true}):await browser.newContext(options);
   try{
   const p=await context.newPage();
   p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
   p.setDefaultTimeout(4000);
   const tap=async s=>{await p.locator(s).first().tap();await p.waitForTimeout(55)};
   const pane=name=>tap('#mobileNav [data-pane='+name+']');
   const shot=async name=>p.screenshot({path:'src/qa/mobile-'+width+'-'+name+'.png'});
   const inspect=async sel=>{
     const issues=await p.evaluate(sel=>{
       const r=document.querySelector(sel);
       if(!r||r.clientWidth<1)return ['missing '+sel];
       return [r,...r.querySelectorAll('*')].filter(i=>i instanceof HTMLElement&&i.clientWidth&&i.scrollWidth>i.clientWidth+3&&!['INPUT','SELECT'].includes(i.tagName)&&!['proofScroll','paper','kPaper'].includes(i.id)&&(r===i||!['hidden','auto'].includes(getComputedStyle(i).overflowX))).map(i=>(i.id||i.className||i.tagName)+' '+(i.scrollWidth-i.clientWidth));
     },sel);
     if(issues.length)console.log(width,sel,issues);
     if(sel==='body')assert(!issues.some(i=>i.startsWith('BODY ')));
   };
   await p.goto(url);
   await p.waitForSelector('#tiles button',{state:'attached'});
   await p.waitForFunction(()=>document.querySelector('#offlineStatus').textContent.includes('Ready offline'));
   await inspect('body');await shot('main');
   if(width===390){
     const cdp=await context.newCDPSession(p);
     const manifest=await cdp.send('Page.getAppManifest');
     console.log('Manifest',manifest.url,manifest.errors);
     assert.equal(JSON.parse(manifest.data).short_name,'GFM');
     const {installabilityErrors}=await cdp.send('Page.getInstallabilityErrors');
     console.log('Installability',installabilityErrors);
     assert.equal(installabilityErrors.length,0);
   }
   if(width<740||height<536){
     await pane('glyphs');await inspect('body');await tap('#tiles button.chosen');
     assert.equal(await p.getAttribute('body','data-pane'),'canvas');
     await pane('adjust');await inspect('body');await tap('#guidesTab');await tap('#glyphTab');await pane('canvas');
     for(const [trigger,id,close,tools] of [['#bezier','#bezierDialog','[data-bz=close]'],['#kerning','#kernDialog','#kCancel'],['#pixels','#pixelDialog','[data-px=close]',true],['#worksheet','#wsDialog','[data-ws=close]',true],['#forms','#formsDialog','#closeForms'],['#repair','#paintDialog','#cancelPaint'],['#scan','#scanDialog','[data-scan=close]',true],['#importPage','#pageDialog','#pgCancel',true],['#calligraphy','#calligraphyDialog','#calClose',true]]){
       if(tools)await pane('tools');else await pane('canvas');
       await tap(trigger);await inspect(id);
       if(width===390)await shot(id.slice(1));
       await tap(close);
     }
     await pane('tools');await inspect('body');await tap('[data-action=install]');
   } else await tap('#install');
   await tap('#doneInstall');
   await context.setOffline(true);
   const response=await p.reload();assert(response.fromServiceWorker());
   await p.waitForFunction(()=>document.querySelector('#offlineStatus').textContent.includes('Ready offline'));
   await p.waitForSelector('#tiles button',{state:'attached'});
   if(width===390){
     await pane('glyphs');await tap('#tiles button:nth-child(8)');await pane('tools');await tap('#pixels');await tap('[data-px=canvas]');await tap('[data-px=apply]');
     assert.equal(await p.textContent('#count'),'6 / 33');
     for(const [button,ext] of [['#save','.gfm'],['#export','.otf']]){
       const download=p.waitForEvent('download');await tap(button);const file=await download;
       assert(file.suggestedFilename().endsWith(ext));assert(fs.statSync(await file.path()).size>500);
     }
     await p.waitForTimeout(500);await p.reload();await p.waitForFunction(()=>document.querySelector('#count').textContent==='6 / 33');
     console.log('Offline draw, project save, OTF export, autosave OK');
   }
   console.log(width,height,'offline OK');
   }finally{await context.close()}
 }
 assert.deepEqual(errors,[]);
 }finally{server.close();await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
