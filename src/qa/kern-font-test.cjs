const {chromium}=require('playwright');
const assert=require('node:assert/strict'),path=require('node:path');
(async()=>{
  const browser=await chromium.launch({channel:process.env.GFM_BROWSER,headless:true});
  try {
    const page=await browser.newPage();
    page.on('console',m=>console.log(m.text()));
    for(const src of ['opentype.min.js','variation.js','font.js'])await page.addScriptTag({path:path.resolve(__dirname,'..',src)});
    const data=await page.evaluate(async()=>{
      const glyph=advance=>({advance,d:'M 0 0 L 1 0 L 1 1 L 0 1 Z',width:1,height:1,w:120,h:400,x:130,y:200});
      const letter=()=>({...glyph(500),variants:[glyph(550),glyph(600),glyph(650)]});
      const project={name:'PairTest',space:300,guides:{top:750,body:450,base:0,bottom:-250},
        glyphs:Object.fromEntries([...'აბგდევႠႡⴀⴁAV𐐀𐐁'].map(c=>[c,letter()])),
        kerning:{'აბ':-55,'ბა':25,'გა':-80,'ბგ':35,'აA':15,'ႠႡ':-25,'ⴀⴁ':-30,'AV':-50,'𐐀𐐁':-20,'ქა':-500,'აა':-75,'დდ':0}};
      const words=['აბ','ბა','აბა','ააბგა','აბ აბ','ႠႡ','ⴀⴁ','AV','𐐀𐐁','დდ','აააა'];
      const runs=[];
      async function run(name,options,measure){
        const buffer=buildFont({...options,name});
        const view=new DataView(buffer);let sum=0;
        for(let i=0;i<buffer.byteLength;i+=4)sum=(sum+view.getUint32(i))>>>0;
        if(sum!==0xb1b0afba)throw Error('Incorrect font checksum');
        const face=new FontFace(name,buffer);await face.load();document.fonts.add(face);
        // At 1000 px per em each font unit spans one CSS pixel, even on
        // systems that round glyph advances to integer pixel positions.
        const font='1000px '+name;
        const ctx=document.createElement('canvas').getContext('2d');ctx.font=font;
        const span=document.createElement('span');
        span.style.cssText='display:inline-block; white-space:pre; font:'+font;
        document.body.append(span);
        const widths=[];
        for(const word of measure){
          ctx.fontKerning='none';const plain=Math.round(ctx.measureText(word).width);
          ctx.fontKerning='normal';const kerned=Math.round(ctx.measureText(word).width);
          const ranges=[];
          for(const feature of ['normal','"ss01" 1','"ss02" 1','"ss03" 1']){
            span.style.fontFeatureSettings=feature;
            span.textContent=word;
            span.style.fontKerning='none';const before=span.getBoundingClientRect().width;
            span.style.fontKerning='normal';const after=span.getBoundingClientRect().width;
            ranges.push(Math.round(after-before));
          }
          const letters=[...word];
          const expected=letters.slice(1).reduce((n,b,i)=>n+(options.kerning[letters[i]+b]||0),0);
          widths.push({word,plain,kerned,ranges,expected});
        }
        runs.push({name,widths});
      }
      await run('Alternates',project,words);
      await run('Fixed',{...project,contextual:false},words);
      await run('Base',{...project,glyphs:Object.fromEntries([...'აბგდევႠႡⴀⴁAV𐐀𐐁'].map(c=>[c,glyph(500)]))},words);
      const chars=Array.from({length:40},(_,i)=>String.fromCodePoint(0x10d0+i));
      const dense={...project,glyphs:Object.fromEntries(chars.map(c=>[c,letter()])),kerning:{}};
      chars.forEach((a,i)=>chars.forEach((b,j)=>dense.kerning[a+b]=-10-i-j));
      await run('Dense',dense,['ააბა','ჰჰ','ჯაჯ']);
      return runs
    });
    for(const run of data){
      for(const result of run.widths){
        const label=run.name+' '+JSON.stringify(result);
        assert.equal(result.kerned-result.plain,result.expected,label);
        for(const difference of result.ranges)assert.equal(difference,result.expected,label);
      }
      console.log(run.name,'passed',run.widths.length,'strings.',run.widths[0]);
    }
  }finally{await browser.close()}
})();
