// The 120 × 8 worksheet strip carries layout and ordered Unicode assignments.
// Interleaved shortened Hamming words correct isolated print and scan errors.
// A checksum rejects damaged or incorrectly oriented strips before assignment.
(() => {
  'use strict';
  // The array index is the printed three-bit resolution code. Keep this order.
  const layouts=[[5,7],[4,5],[3,4],[2,3]], resolutions=[0,12,16,24,32,8,48,64];
  window.GFMGridSizes=resolutions.slice(1).sort((a,b)=>a-b);
  function checksum(bits){
    let state=0xffff;
    for(const bit of bits)state=((state<<1)^((bit^(state>>15))?0x1021:0))&65535;
    return state
  }
  const mask=i=>((i*37+Math.floor(i/120)*11)%73)<36?1:0;
  window.encodeSheet=(p,guides)=>{
    const data=[];
    function write(value,n){for(let i=n-1;i>=0;i--)data.push(value>>i&1)}
    // Version 2 uses the eight spare payload bits for pass numbers 1–10.
    const start=p.start||1,first=p.items[0]?.index||start;
    if(start<1||p.repeat<1||p.repeat+start>11||p.items.length>35||
      p.items.some((it,i)=>it.index!==start+(first-start+i)%p.repeat))throw Error('Invalid worksheet pass range.');
    write(0x4747,16);
    write(layouts.findIndex(l=>l[0]===p.cols),2);
    write(p.pixel?resolutions.indexOf(p.size):0,3);
    write(p.items.length,6);write(p.repeat-1,4);write(first-start,4);write(start-1,4);
    write(Math.round(1023*(guides.top-guides.base)/(guides.top-guides.bottom)),10);
    for(const item of p.items)write(item.ch.codePointAt(0)||0,21);
    while(data.length<784)data.push(0);
    write(checksum(data),16);
    const strip=[];
    let cursor=0;
    for(let j=0;j<32;j++){
      let parity=0;
      for(let i=1;i<=30;i++)if(i&(i-1)){
        const bit=data[cursor++];strip[(i-1)*32+j]=bit;
        if(bit)parity^=i
      }
      for(let i=1;i<=16;i*=2)strip[(i-1)*32+j]=(parity&i)?1:0
    }
    return strip.map((b,i)=>b^mask(i))
  };
  window.decodeSheet=signal=>{
    if(!signal||signal.length!==960)return null;
    const bits=Array.from(signal,(v,i)=>Number(v)^mask(i)),data=[];
    for(let j=0;j<32;j++){
      let correction=0;
      for(let i=1;i<=30;i++)if(bits[(i-1)*32+j])correction^=i;
      if(correction>30)return null;
      for(let i=1;i<=30;i++)if(i&(i-1))data.push(bits[(i-1)*32+j]^Number(i===correction))
    }
    let cursor=0;
    function read(n){let v=0;while(n-->0)v=(v<<1)|data[cursor++];return v}
    const version=read(16);
    if(version!==0x4746&&version!==0x4747)return null;
    const width=version===0x4747?4:2;
    const [cols,rows]=layouts[read(2)],size=resolutions[read(3)],count=read(6),repeat=read(width)+1,first=read(width),start=width===4?read(4)+1:1,baseRatio=read(10)/1023;
    if(size===undefined||count>cols*rows||first>=repeat||start+repeat>11)return null;
    const items=[];
    for(let i=0;i<count;i++){
      const cp=read(21);
      if(cp>0x10ffff||(cp>=0xd800&&cp<=0xdfff))return null;
      items.push({ch:cp?String.fromCodePoint(cp):'',index:start+(first+i)%repeat})
    }
    cursor=784;
    if(read(16)!==checksum(data.slice(0,784)))return null;
    return {cols,rows,size,pixel:!!size,items,repeat,baseRatio,start}
  }
})();
