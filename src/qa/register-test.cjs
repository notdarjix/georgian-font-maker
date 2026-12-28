const {chromium}=require('playwright');
const assert=require('node:assert/strict'),path=require('node:path');
(async()=>{
 const browser=await chromium.launch({channel:process.env.GFM_BROWSER,headless:true});
 try{
 const page=await browser.newPage();
 await page.setContent('<!doctype html><body><div id="printPages"></div>');
 for(const file of ['code.js','register.js','worksheet.js']){
   await page.addScriptTag({path:path.resolve(__dirname,'..',file)});
 }
 const results=await page.evaluate(async()=>{
   const chars='აბგდევზთიკლმნოპჟრსტუფქღყშჩცძწჭხჯჰ';
   prepareWorksheet({sets:{Mkhedruli:chars,Asomtavruli:'Ⴀ',Nuskhuri:'ⴀ'},script:'Mkhedruli',custom:[],guides:{top:750,body:450,base:0,bottom:-250},name:'Test',selected:'ა'});
   const sheet=document.querySelector('#printPages svg');
   sheet.setAttribute('width',2100);sheet.setAttribute('height',2970);
   const image=new Image();image.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(sheet));
   await image.decode();
   function canvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c}
   const sheetCanvas=canvas(2100,2970),ctx=sheetCanvas.getContext('2d');
   ctx.fillStyle='white';ctx.fillRect(0,0,2100,2970);ctx.drawImage(image,0,0,2100,2970);
   ctx.fillStyle='#191a22';ctx.font='192px Sylfaen';
   sheetBoxes({cols:5,rows:7,pixel:false}).slice(0,33).forEach(({x,y,w,h},i)=>{ctx.fillText(chars[i],(x+3)*10,(y+h*.7)*10,w*9)});
   const results=[];
   async function test(c,name){
     const t=performance.now();
     const result=registerPage(c);
     const elapsed=Math.round(performance.now()-t);
     const ok=result?.meta?.items?.map(i=>i.ch).join('')===chars;
     results.push({name,ok,elapsed,points:result?.points?.map(p=>p.map(Math.round))});
     if(!ok)return;
     if(!readPageCode(c,result.points))throw Error(name+' manual code');
     const warped=rectifyPage(c,result.points,4);
     const hit=registerPage(warped);
     if(!hit?.meta)throw Error(name+' failed after rectification')
   }
   await test(sheetCanvas,'flat');
   for(const [long,rotation,tilt] of [[900,0,0],[1400,2,0],[2300,3,0],[2600,1,1],[1700,2,1],[1400,0,1],[3200,3,1],[1200,3,1]]){
     const source=tilt?rectifyPage(sheetCanvas,[[-315,-10],[2270,-138],[1995,2910],[65,3260]],10):sheetCanvas;
     const c=canvas(rotation%2?long:long*.75,rotation%2?long*.75:long),x=c.getContext('2d');
     x.fillStyle='#74654d';x.fillRect(0,0,c.width,c.height);x.save();
     x.translate(c.width/2,c.height/2);x.rotate(Math.PI*rotation/2+(tilt?.055:0));
     x.scale(long/3200,long/3200);x.drawImage(source,-1050,-1485);x.restore();
     const gradient=x.createLinearGradient(0,0,c.width,c.height);
     gradient.addColorStop(0,'#07000090');gradient.addColorStop(.68,'#0e224814');gradient.addColorStop(1,'#0f0e1d42');
     x.fillStyle=gradient;x.fillRect(0,0,c.width,c.height);
     const jpeg=new Image();jpeg.src=c.toDataURL('image/jpeg',.72);await jpeg.decode();x.drawImage(jpeg,0,0);
     await test(c,'long '+long+' rotation '+rotation+' tilt '+tilt);
   }
   return results
 });
 console.log(JSON.stringify(results));
 assert.ok(results.every(r=>r.ok));
 }finally{await browser.close()}
})();
