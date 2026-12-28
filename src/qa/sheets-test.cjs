const {chromium}=require('playwright');
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
(async()=>{
const b=await chromium.launch({channel:process.env.GFM_BROWSER,headless:true});
try{
 const p=await b.newPage({viewport:{width:1340,height:890}});
 const errors=[];
 p.on('pageerror',e=>{errors.push(String(e));console.log(e)});
 const font='@font-face{font-family:GFMReference;src:url(data:font/ttf;base64,'+fs.readFileSync('src/NotoSansGeorgian.ttf').toString('base64')+') format("truetype");unicode-range:U+10A0-10FF,U+1C90-1CBF,U+2D00-2D2F}';
 await p.setContent('<!doctype html><meta charset="utf-8"><style>'+font+fs.readFileSync('src/style.css','utf8')+'</style><div id="printPages"></div>');
 for(const file of ['src/code.js','src/worksheet.js'])await p.addScriptTag({path:path.resolve(file)});
 await p.evaluate(async()=>{
   const range=(cp,n)=>Array.from({length:n},(_,i)=>String.fromCodePoint(cp+i)).join('');
   window.data={script:'Mkhedruli',name:'ქართული & Ink Study',sets:{Mkhedruli:range(0x10d0,33),Asomtavruli:range(0x10a0,38)+'ჇჍ',Nuskhuri:range(0x2d00,38)+'ⴧⴭ'},selected:'ა',custom:[],guides:{top:750,body:450,base:0,bottom:-250}};
   window.onbeforeprint=()=>prepareWorksheet(data);
   window.readPage=async()=>{
     const svg=document.querySelector('[data-ws=sheet] svg'),im=new Image();
     im.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(svg));
     await im.decode();
     const c=document.createElement('canvas');c.width=2100;c.height=2970;
     const ctx=c.getContext('2d',{willReadFrequently:true});ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(im,0,0,c.width,c.height);
     const at=(x,y)=>ctx.getImageData(Math.round(x*10),Math.round(y*10),1,1).data[0]<100?1:0;
     const bits=Array.from({length:960},(_,i)=>at(21+1.4*((i%120)+.5),278.5+1.4*(Math.floor(i/120)+.5)));
     const page=decodeSheet(bits);
     if(!page)throw Error('Unreadable page');
     for(const [x,y] of [[11,11],[199,11],[199,286],[11,286]]){
       if(!at(x,y)||at(x+1.5,y)||!at(x+2.5,y)||at(x+3.5,y))throw Error('Bad registration');
     }
     const boxes=sheetBoxes(page);
     for(const [i,use] of [...svg.querySelectorAll('use')].entries()){
       const {x,y,w,h}=boxes[i],t=use.parentNode.transform.baseVal[0].matrix;
       if(Math.abs(t.e-x)>.001||Math.abs(t.f-y)>.001||Math.abs(w-use.getBBox().width)>.01||Math.abs(h-use.getBBox().height)>.01)throw Error('Frame mismatch '+[x,y,w,h,t.e,t.f,use.getBBox().width,use.getBBox().height]);
     }
     return page
   };
   openWorksheet(data);await document.fonts.ready;
 });
 const ws=k=>p.locator('[data-ws='+k+']'),select=(k,v)=>ws(k).selectOption(v),read=()=>p.evaluate(()=>readPage());
 const checkPages=async n=>{
   const pdf=await p.pdf({preferCSSPageSize:true});
   assert.equal(pdf.toString('latin1').match(/\/Type \/Page\b/g)?.length,n)
 };
 const initial=await read();
 assert.equal(initial.items.length,33);assert.equal(initial.items[0].ch,'ა');assert.equal(initial.items.at(-1).ch,'ჰ');
 assert.equal(await ws('repeat').inputValue(),'5');
 await checkPages(5);
 await select('repeat','10');await checkPages(10);
 for(let i=2;i<=10;i++){await ws('next').click();assert((await read()).items.every(item=>item.index===i))}
 await select('repeat','2');await select('first','4');assert.equal((await read()).items[0].index,4);
 await ws('next').click();assert.equal((await read()).items[0].index,5);
 await select('first','1');await select('order','letters');await select('repeat','10');await ws('next').click();
 assert.equal((await read()).items[0].index,6);
 await select('repeat','3');await ws('next').click();
 const pageTwo=await read();
 assert.equal(pageTwo.items[0].index,3);
 await select('repeat','1');await select('script','three');await checkPages(5);
 await select('script','Nuskhuri');await select('samples','trace');await ws('pixel').click();await select('resolution','24');
 const pixel=await read();
 assert.equal(pixel.items[0].ch,'ⴀ');assert.equal(pixel.size,24);assert.equal(pixel.pixel,true);await checkPages(4);
 await select('range','sequence');await ws('sequence').fill('⚡𐌀Ⴀაⴀ');
 const custom=await read();assert.equal(custom.items.map(i=>i.ch).join(''),'⚡𐌀Ⴀაⴀ');
 await select('range','blank');assert.ok((await read()).items.every(v=>v.ch===''));
 assert.deepEqual(errors,[]);console.log('Worksheet tests passed for geometry, bullseye registration, printable code, repeats, script choices and A4 page counts.');
}finally{await b.close()}
})();
