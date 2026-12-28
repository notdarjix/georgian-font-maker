/* Read common horizontal positioning and stylistic substitutions. Preserve the
   actual layout program separately, including lookups not exposed by GFM. */
(() => {
'use strict';
const view=b=>new DataView(b.buffer,b.byteOffset,b.byteLength);
const tag=(b,p)=>String.fromCharCode(...b.subarray(p,p+4));
const bad=msg=>{throw Error(msg||'The font contains invalid layout data.')};
const seq=(n,f)=>Array.from({length:n},(_,i)=>f(i));
function layout(b){
 const v=view(b),u=p=>v.getUint16(p),i=p=>v.getInt16(p),d=p=>v.getUint32(p);
 const fs=u(6),ls=u(8),features=seq(u(fs),n=>{
   const a=fs+2+n*6,p=fs+u(a+4);
   return {tag:tag(b,a),p,ids:seq(u(p+2),j=>u(p+4+j*2))}
 });
 function lookup(k){
   if(k>=u(ls))bad();
   const a=ls+u(ls+2+k*2);
   return seq(u(a+4),n=>{
     let p=a+u(a+6+n*2),type=u(a);
     if(type===(this?.gsub?7:9)){type=u(p+2);p+=d(p+4)}
     return {type,p}
   })
 }
 function coverage(p){
   const count=u(p+2);
   if(u(p)===1)return seq(count,n=>u(p+4+n*2));
   if(u(p)!==2)bad();
   const ids=[];
   for(let n=0;n<count;n++){
     const a=p+4+n*6,start=u(a),end=u(a+2);
     if(start>end||ids.length!==u(a+4)||ids.length+end-start>=65536)bad();
     for(let k=start;k<=end;k++)ids.push(k)
   }
   return ids
 }
 function classes(p){
   const out=new Uint16Array(65536);
   if(u(p)===1){
     for(let n=0,start=u(p+2);n<u(p+4);n++)out[start+n]=u(p+6+2*n)
   }else if(u(p)===2){
     for(let n=0;n<u(p+2);n++){const a=p+4+n*6;out.fill(u(a+4),u(a),u(a+2)+1)}
   }else bad();
   return out
 }
 return {u,i,d,fs,ls,features,lookup,coverage,classes}
}
function alternates(b,mapped){
 const forms=new Map();
 if(!b)return forms;
 const {u,i,features,lookup,coverage}=layout(b);
 const priorities=t=>/^ss\d\d$/.test(t)?0:t==='salt'?1:/^cv\d\d$/.test(t)?2:t==='aalt'?3:t==='calt'?4:5;
 const visited=new Set();
 for(const feature of features.filter(f=>priorities(f.tag)<5).sort((a,b)=>priorities(a.tag)-priorities(b.tag)||a.tag.localeCompare(b.tag))){
   function read(id,depth=0){
     if(visited.has(id)||depth>12)return;
     visited.add(id);
     for(const {p,type} of lookup.call({gsub:true},id)){
       const format=u(p);
       if((type===5||type===6)&&format===3){
         // Follow nested single substitutions from chaining contexts.
         let q=p+2;
         if(type===6)for(let k=0;k<3;k++)q+=2+u(q)*2;
         else {const n=u(q);q+=2;for(let k=0;k<u(q);k++)read(u(q+2+n*2+k*4+2),depth+1);continue}
         for(let k=0;k<u(q);k++)read(u(q+4+4*k),depth+1);
         continue
       }
       if(type!==1&&type!==3)continue;
       coverage(p+u(p+2)).forEach((base,n)=>{
         if(!mapped.has(base))return;
         const add=gid=>{
           if(!gid||base===gid)return;
           if(!forms.has(base))forms.set(base,new Map());
           const variants=forms.get(base);
           if(!variants.has(gid))variants.set(gid,feature.tag)
         };
         if(type===1)add(format===1?(base+i(p+4))&65535:u(p+6+2*n));
         else{const a=p+u(p+6+2*n);for(let j=0;j<u(a);j++)add(u(a+2+j*2))}
       })
     }
   }
   for(const k of feature.ids)read(k)
 }
 return forms
}
function legacy(b){
 const pairs=new Map();let simple=true;
 if(!b)return {pairs,simple};
 const v=view(b);
 if(v.getUint16(0)!==0)return {pairs,simple:false};
 for(let n=0,a=4;n<v.getUint16(2);n++){
   const len=v.getUint16(a+2),flags=v.getUint16(a+4);
   if(len<6||a+len>b.length)bad();
   if((flags&0xfff7)===1){
     for(let j=0;j<v.getUint16(a+6);j++){
       const p=a+14+6*j,id=v.getUint32(p);
       pairs.set(id,(flags&8?0:(pairs.get(id)||0))+v.getInt16(p+4))
     }
   }else simple=false;
   a+=len
 }
 return {pairs,simple}
}
function readPairs(t,mapped,scale){
 const values={},gpos=t.GPOS&&layout(t.GPOS),pairs=new Map();
 const lookups=[...new Set(gpos?.features.filter(f=>f.tag==='kern').flatMap(f=>f.ids)||[])];
 let budget=700000;
 if(lookups.length){
   const {u,i,coverage,classes,lookup}=gpos;
   const size=n=>2*(n.toString(2).split('1').length-1);
   for(const k of lookups){
     const seen=new Set();
     for(const {type,p} of lookup(k)){
       if(type!==2)continue;
       const format=u(p),ids=coverage(p+u(p+2)),first=u(p+4),second=u(p+6);
       const record=size(first)+size(second),advance=size(first&3);
       if(!(first&4))continue;
       function apply(a,b,v){
         if(!mapped.has(b))return;
         const id=a*65536+b;
         if(seen.has(id))return;
         if(--budget<0)bad('This font has too many kerning combinations for this editor.');
         seen.add(id);
         if(v)pairs.set(id,(pairs.get(id)||0)+v)
       }
       if(format===1){
         ids.forEach((a,j)=>{
           if(!mapped.has(a))return;
           const base=p+u(p+10+2*j);
           for(let n=0;n<u(base);n++){
             const q=base+2+n*(2+record);
             apply(a,u(q),i(q+2+advance))
           }
         })
       }else if(format===2){
         const one=classes(p+u(p+8)),two=classes(p+u(p+10)),rows=u(p+12),cols=u(p+14);
         const groups=new Map();
         for(const id of mapped.keys()){
           const cl=two[id];if(cl>=cols)continue;
           if(!groups.has(cl))groups.set(cl,[]);
           groups.get(cl).push(id)
         }
         for(const a of ids){
           if(!mapped.has(a)||one[a]>=rows)continue;
           for(const [col,group] of groups){
             const n=one[a]*cols+col,v=i(p+16+n*record+advance);
             if(v)for(const id of group)apply(a,id,v)
           }
         }
       }
     }
   }
 }else for(const [key,v] of legacy(t.kern).pairs)pairs.set(key,v);
 for(const [key,n] of pairs){
   const a=mapped.get(key>>>16),b=mapped.get(key&65535),amount=Math.round(n*scale);
   if(a&&b&&amount&&!/\s/u.test(a+b))values[a+b]=amount
 }
 return values
}
// Extend lookup lists without reordering existing indices or modifying the
// original subtable payload. Changes to class kerning act as pair exceptions.
function overlay(old,extra,feature='kern'){
 if(!old)return extra;
 const src=layout(old),add=layout(extra),{u,d,features,ls}=src;
 if(u(0)!==1)bad('Cannot modify this GPOS version.');
 const bytes=[],word=n=>{if(n<0||n>65535)bad('The layout offset is too large for this edit.');bytes.push(n>>8,n&255)};
 const label=s=>{for(const c of s)bytes.push(c.charCodeAt(0))};
 function mark(base,wide=false){
   const pos=bytes.length;word(0);if(wide)word(0);
   return (at=bytes.length)=>{
     const offset=at-base;
     if(offset<0||!wide&&offset>65535)bad('This font’s layout is too large to extend safely.');
     if(wide){bytes[pos]=offset>>>24;bytes[pos+1]=(offset>>>16)&255}
     bytes[pos+(wide?2:0)]=(offset>>8)&255;bytes[pos+(wide?3:1)]=offset&255
   }
 }
 const scripts=new Map(),start=u(4);
 function lang(p){
   const required=u(p+2),ids=seq(u(p+4),n=>u(p+6+n*2));
   return {required,ids}
 }
 for(let j=0;j<u(start);j++){
   const at=start+2+j*6,p=start+u(at+4),langs=new Map();
   if(u(p))langs.set('',lang(p+u(p)));
   for(let i=0;i<u(p+2);i++){const a=p+4+6*i;langs.set(tag(old,a),lang(p+u(a+4)))}
   scripts.set(tag(old,at),langs)
 }
 const list=features.map((f,n)=>({...f,n}));
 // Use a separate feature for scripts without a native kern feature so
 // language-specific classes aren't accidentally enabled elsewhere.
 for(const name of ['DFLT','geor','latn']){
   if(!scripts.has(name))scripts.set(name,feature==='kern'?new Map():new Map(scripts.get('DFLT')));
   const langs=scripts.get(name);if(!langs.has(''))langs.set('',{required:65535,ids:[]})
 }
 const needs=lang=>!lang.ids.some(k=>features[k].tag===feature)&&features[lang.required]?.tag!==feature;
 if([...scripts.values()].some(l=>[...l.values()].some(needs)))list.push({tag:feature,n:-1,ids:[]});
 list.sort((a,b)=>a.tag===b.tag?0:a.tag<b.tag?-1:1);
 const remap=new Map(list.map((f,n)=>[f.n,n])),nativeCount=u(ls);
 const vars=u(2)>=1&&d(10);
 if(vars&&list.length!==features.length)bad('Variable positioning rules prevent adding this kerning feature.');
 word(1);word(vars?1:0);
 const sRef=mark(0),fRef=mark(0),lRef=mark(0),varRef=vars&&mark(0,true);
 sRef();const sBase=bytes.length;word(scripts.size);
 const sTargets=[...scripts.keys()].sort().map(s=>{label(s);return [mark(sBase),scripts.get(s)]});
 for(const [place,langs] of sTargets){
   place();const base=bytes.length,targets=[];
   if(langs.has(''))targets.push([mark(base),langs.get('')]);else word(0);
   word(langs.size-targets.length);
   for(const [name,info] of langs)if(name){label(name);targets.push([mark(base),info])}
   for(const [pos,info] of targets){
     pos();word(0);word(info.required===65535?65535:remap.get(info.required));
     const ids=info.ids.map(k=>remap.get(k));
     if(needs(info))ids.push(remap.get(-1));
     word(ids.length);for(const id of ids.sort((a,b)=>a-b))word(id)
   }
 }
 fRef();const fBase=bytes.length;word(list.length);
 const fTargets=list.map(f=>{label(f.tag);return mark(fBase)});
 const refs=[];
 list.forEach((f,n)=>{
   fTargets[n]();
   if(f.p&&u(f.p))refs.push([mark(bytes.length),f.p+u(f.p)]);else word(0);
   const ids=f.tag===feature?[...f.ids,nativeCount]:f.ids;
   word(ids.length);for(const id of ids)word(id)
 });
 lRef();const lBase=bytes.length;word(nativeCount+1);
 for(let j=0;j<nativeCount;j++)refs.push([mark(lBase),ls+u(ls+2+2*j)]);
 const extraRef=mark(lBase);
 extraRef();const q=bytes.length;
 const orig=add.ls+add.u(add.ls+2),tables=add.lookup(0);
 const ext=old.length+bytes.length+extra.length>60000;
 if(ext){
   word(feature==='kern'?9:7);word(0);word(tables.length);
   const marks=tables.map(()=>mark(q));
   const longs=tables.map(({type},n)=>{marks[n]();const a=bytes.length;word(1);word(type);return mark(a,true)});
   longs.forEach((place,n)=>place(bytes.length+old.length+tables[n].p-orig))
 }else{
   // The new small lookup can live before the original layout.
   for(const n of extra.subarray(orig))bytes.push(n)
 }
 for(const [pos,offset] of refs)pos(bytes.length+offset);
 if(vars)varRef(bytes.length+vars);
 const result=new Uint8Array(bytes.length+old.length+(ext?extra.length-orig:0));
 result.set(bytes);result.set(old,bytes.length);
 if(ext)result.set(extra.subarray(orig),bytes.length+old.length);
 return result
}
function writeKern(pairs){
 const entries=[...pairs].filter(([,v])=>v).sort((a,b)=>a[0]-b[0]);
 if(!entries.length)return null;
 const count=Math.ceil(entries.length/10920),out=new Uint8Array(4+14*count+6*entries.length),v=view(out);
 v.setUint16(2,count);
 for(let a=4,k=0;k<entries.length;){
   const n=Math.min(entries.length-k,10920),power=Math.floor(Math.log2(n)),search=6*(2**power);
   [0,14+n*6,1,n,search,power,n*6-search].forEach((x,j)=>v.setUint16(a+j*2,x));
   a+=14;
   for(let j=0;j<n;j++){
     const [id,value]=entries[k++];v.setUint32(a,id);v.setInt16(a+4,value);a+=6
   }
 }
 return out
}
function update(t,ids,old,current,unit){
 const keys=new Set([...Object.keys(old),...Object.keys(current)]);
 const edits={},absolute={};
 for(const pair of keys){
   const diff=(current[pair]||0)-(old[pair]||0);
   if(!diff)continue;
   const [a,b]=[...pair];
   if(!ids[a]||!ids[b])bad('This pair has no source glyphs.');
   edits[pair]=Math.round(diff*unit);absolute[pair]=Math.round((current[pair]||0)*unit);
   if(Math.abs(absolute[pair])>32767)bad('This kerning value exceeds the source font range.')
 }
 if(!Object.keys(edits).length)return false;
 const hasGP=t.GPOS&&layout(t.GPOS).features.some(f=>f.tag==='kern');
 const original=legacy(t.kern);
 if(t.kern&&original.simple){
   for(const [key,amount] of Object.entries(absolute)){
     const [a,b]=[...key];
     for(const l of ids[a])for(const r of ids[b])original.pairs.set(l*65536+r,amount)
   }
   const value=writeKern(original.pairs);
   if(value)t.kern=value;else delete t.kern;
   if(!hasGP)return true
 }else if(t.kern&&!hasGP)bad('This legacy kerning format can be preserved but cannot be edited safely.');
 // Some aalt features link independently encoded characters (e.g. capitals).
 // Restrict a pair edit to the selected character and its unencoded forms.
 const encoded=new Set(Object.values(ids).map(list=>list[0]));
 const letters=Object.entries(ids).map(([ch,list])=>{
   const gids=list.filter((id,i)=>i===0||!encoded.has(id));
   return {cp:ch.codePointAt(0),ids:gids,count:gids.length}
 });
 const additional=window.GFMWriter.positioning(letters,edits);
 if(additional)t.GPOS=overlay(t.GPOS,Uint8Array.from(additional.encode()));
 return true
}
window.GFMLayout={alternates,readPairs,update,overlay,layout};
})();
