const assert=require('node:assert/strict'),fs=require('node:fs');
fs.mkdirSync('tmp',{recursive:true});
global.window=global;global.opentype=require('../opentype.min.js');
for(const f of ['font','layout','fontio'])require('../'+f+'.js');
const size=8,cells=Array(64).fill(0),opacity=Array(64).fill(100);
for(let y=1;y<=4;y++)for(let x=0;x<8;x++){cells[8*y+x]=1;opacity[8*y+x]=25*(1+Math.floor(x/2))}
const pixels={size,cells,opacity,diagonals:true};
const g={...GFMInk.outline(size,cells),x:500,y:300,w:800,h:400,advance:1000,angle:0,pixels};
const sample={name:'Ink Check',guides:{top:750,body:450,base:0,bottom:-250},contextual:true,kerning:{},glyphs:{A:g,'ა':g}};
const t=GFMFontIO.unpack;
const color=Buffer.from(buildFont(sample));fs.writeFileSync('tmp/InkCheck.otf',color);
const fallback=t(color);for(const k of ['COLR','CPAL','GFMP'])delete fallback[k];
new DataView(fallback.head.buffer).setUint32(8,0);
fs.writeFileSync('tmp/InkFallback.otf',Buffer.from(GFMWriter.pack(Object.fromEntries(Object.entries(fallback).map(([k,v])=>[k,{encode:()=>v}])))));
const check=(bytes,ch,native)=>{
 const r=GFMFontIO.importFont(bytes);
 assert.equal(r.native,native);assert.deepEqual(r.project.glyphs[ch].pixels,pixels);
 const again=new Uint8Array(buildFont(r.project));
 for(const key of ['COLR','CPAL','GFMP','maxp','GSUB','GPOS','kern'])assert.deepEqual(t(again)[key],t(new Uint8Array(bytes))[key],key);
 console.log('Opacity round trip OK',ch,native,bytes.length);return r
};
check(color,'ა',true);
const pure=GFMFontIO.importFont(fs.readFileSync('tmp/InkFallback.otf'));
assert(!pure.project.glyphs.A.pixels);
const alt=Buffer.from(buildFont({...sample,kerning:{'აა':-30},glyphs:{'ა':{...g,variants:Array.from({length:9},(_,i)=>({...g,angle:i+1}))}}}));
const a=check(alt,'ა',true);assert.deepEqual(a.project.glyphs['ა'].variants[8].pixels,pixels);assert.equal(a.project.kerning['აა'],-30);
const ttf=GFMFontIO.importFont(fs.readFileSync('src/NotoSansGeorgian.ttf')).project;
ttf.glyphs['ა']={...g,variants:ttf.glyphs['ა'].variants};
const exported=Buffer.from(buildFont(ttf));fs.writeFileSync('tmp/InkCheck.ttf',exported);
check(exported,'ა',false);
