const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
(async()=>{
 const b=await chromium.launch({channel:process.env.GFM_BROWSER,headless:true});
 try{
  const page=await b.newPage();
  await page.addScriptTag({path:path.resolve('src/nib.js')});
  const result=await page.evaluate(()=>{
   const c=document.createElement('canvas');c.width=c.height=1000;
   const ctx=c.getContext('2d',{willReadFrequently:true});
   const {render,tip,pressure}=GFMNib;
   let style={shape:'broad',width:100,aspect:20,angle:0,pressure:100,mode:'fixed',response:100,smooth:35,taper:0};
   function measure(s,points){
    ctx.clearRect(0,0,1000,1000);render(ctx,{style:{...style,...s},points,pen:true});
    const data=ctx.getImageData(0,0,1000,1000).data;
    let left=1000,top=1000,right=0,bottom=0;
    for(let i=3;i<data.length;i+=4)if(data[i]>127){
     const x=(i>>2)%1000,y=Math.floor((i>>2)/1000);
     left=Math.min(left,x);top=Math.min(top,y);right=Math.max(right,x);bottom=Math.max(bottom,y)
    }
    return [right-left+1,bottom-top+1]
   }
   const line=[[200,400,1,0],[800,400,1,350]],dims=[];
   for(const shape of ['broad','oval','round','brush']){
    for(const angle of [0,90])dims.push(measure({shape,angle},line))
   }
   dims.push(measure({pressure:50},[[500,500,1,0]]));
   dims.push(measure({shape:'round',mode:'pen'},[[500,500,.4,20],[500,500,.4,20]]));
   const slow=pressure({style:{...style,mode:'speed'},points:[[3,4,1,0],[120,4,1,250]]});
   const fast=pressure({style:{...style,mode:'speed'},points:[[3,4,1,0],[120,4,1,18]]});
   const dot=[...ctx.getImageData(500,500,1,1).data];
   render(ctx,{style:{...style,shape:'round'},erase:true,points:[[500,500,1,0]]});
   const eraser=[...ctx.getImageData(500,500,1,1).data];
   const perf=[];
   for(const shape of ['broad','oval','round','brush']){
    const points=Array.from({length:500},(_,i)=>[500+280*Math.sin(i*.02),500+320*Math.cos(i*.03),.5+.5*Math.sin(i*.013),i*4]);
    const stroke={points,pen:true,style:{...style,mode:'pen',shape,angle:20}};
    const start=performance.now();
    for(let i=0;i<10;i++)render(ctx,stroke);
    perf.push([shape,(performance.now()-start)/10])
   }
   const samples=document.createElement('canvas');samples.width=1080;samples.height=520;
   const sx=samples.getContext('2d');sx.fillStyle='white';sx.fillRect(0,0,1080,520);
   for(const [i,shape] of ['broad','oval','round','brush'].entries()){
    const points=Array.from({length:240},(_,i)=>[500+295*Math.sin(i*.022),500+365*Math.cos(i*.022),.7+.25*Math.sin(i*.03),i*4]);
    sx.save();sx.translate(i*270,0);sx.scale(.26,.26);
    render(sx,{points,pen:true,style:{...style,shape,angle:30,width:150}});
    sx.translate(0,1000);render(sx,{points,pen:true,style:{...style,mode:'pen',shape,angle:30,width:150}});
    sx.restore()
   }
   return {dims,slow,fast,dot,eraser,perf,image:samples.toDataURL()}
  });
  if(process.env.NIB_SHOT)require('node:fs').writeFileSync(process.env.NIB_SHOT,Buffer.from(result.image.split(',')[1],'base64'));
  delete result.image;console.log(result);
  const targets=[[700,20],[620,100],[700,20],[620,100],[700,100],[700,100],null,null,[50,10],[40,40]];
  for(const [i,t] of targets.entries())if(t)t.forEach((v,j)=>assert.ok(Math.abs(result.dims[i][j]-v)<2));
  assert.ok(result.slow>result.fast);
  assert.equal(result.eraser[3],0);
  assert.equal(result.dot[3],255);
 }finally{await b.close()}
})();
