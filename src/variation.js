/* Two contextual lookups. The first chooses the start of each word
   before the second sees the other letters. The editor follows the same rules. */
(() => {
 'use strict';
 const reach=16;
 const steps=[[],[1],[1],[1,2],[1,3],[2,3,1,4],[1,5],[3,5,2,4],[3,5,7,1],[4,7,2,5],[3,7,9,1]];
 // Relatively prime steps visit every drawing of a repeated letter.
 function bucket(cp){return (cp^(cp>>>3))&3}
 function state(cp,i,count){return 10*bucket(cp)+(count>1?i:cp%3)}
 function advance(key,n){
   const jumps=steps[n];
   return (key%10+jumps[Math.floor(key/10)%jumps.length])%n
 }
 function natural(p){return !p.classicVariation||Object.values(p.glyphs).some(g=>g.variants?.length>=4)}
 function choose(){
   let previous=null,first=0,length=0,afterSpace=false;
   return (ch,count)=>{
     if(!count){
       afterSpace=ch===' ';previous=null;
       if(!afterSpace||length>reach||!length)first=0;
       length=0;return 0
     }
     const index=previous===null?(afterSpace?(first+1)%count:0):advance(previous,count);
     if(!length)first=index;
     length++;previous=state(ch.codePointAt(0),index,count);afterSpace=false;
     return index
   }
 }
 // Custom GSUB encoding lets numerous chaining rules share their coverages.
 // With 10 forms, duplicating these per rule would exceed 16-bit offsets.
 function encode(letters){
   const many=letters.filter(g=>g.count>1);
   if(!many.length)return;
   const max=Math.max(...many.map(g=>g.count));
   const groups=Array.from({length:max},()=>[]),prev=new Map();
   for(const {cp,gid,count} of letters)for(let i=0;i<count;i++){
     const key=state(cp,i,count);
     if(!prev.has(key))prev.set(key,[]);
     prev.get(key).push(gid+i);groups[i].push(gid+i)
   }
   const data=[],pos=()=>data.length;
   const word=n=>{
     if(!Number.isInteger(n)||n>65535||n<0)throw Error('Too many glyphs for a contextual rule.');
     data.push(n>>>8,n&255)
   };
   const tag=s=>{for(const c of s)data.push(c.charCodeAt(0))};
   function ref(base){
     const here=pos();word(0);
     return (at=pos())=>{
       const offset=at-base;
       if(offset<0||offset>65535)throw Error('This layout exceeds the OpenType offset limit. Reduce the character set or disable Vary forms.');
       data[here]=offset>>8;data[here+1]=offset&255
     }
   }
   const lookups=[],features=[],singletons=new Map();
   function single(list,which){
     const bases=list.map(g=>g.gid),results=list.map(g=>g.gid+which(g.count));
     const key=bases.join(',')+'|'+results.join(',');
     if(singletons.has(key))return singletons.get(key);
     const index=lookups.length;
     lookups.push({bases,results});singletons.set(key,index);return index
   }
   for(let i=1;i<max;i++){
     const target=single(many.filter(g=>g.count>i),()=>i);
     features.push(['ss0'+i,[target]])
   }
   const starts=[],inside=[],space=[1],all=many.map(g=>g.gid);
   // At this stage only the first glyph of a word can be an alternate.
   // Look back across a single normal space to find that marked first form.
   for(let length=1;length<=reach;length++)for(let i=1;i<max;i++){
     starts.push({back:[space,...Array(length-1).fill(groups[0]),groups[i]],index:single(many,n=>(i+1)%n)})
   }
   starts.push({back:[space],index:single(many,()=>1)});
   for(const [key,gids] of prev)inside.push({back:[gids],index:single(many,n=>advance(key,n))});
   const first=lookups.length;
   lookups.push({rules:starts},{rules:inside});
   features.unshift(['calt',[first,first+1]]);
   word(1);word(0);const scriptsRef=ref(0),featuresRef=ref(0),lookupsRef=ref(0);
   scriptsRef();const scripts=pos(),tags=['DFLT','geor','latn'];word(tags.length);
   const scriptRefs=tags.map(t=>{tag(t);return ref(scripts)});
   for(const fill of scriptRefs){
     fill();word(4);word(0);word(0);word(65535);word(features.length);features.forEach((_,i)=>word(i))
   }
   featuresRef();const f=pos();word(features.length);
   const featureRefs=features.map(([t])=>{tag(t);return ref(f)});
   features.forEach(([,indices],i)=>{featureRefs[i]();word(0);word(indices.length);indices.forEach(word)});
   lookupsRef();const l=pos();word(lookups.length);
   const lookupRefs=lookups.map(()=>ref(l));
   const coverage=gids=>{word(1);word(gids.length);gids.forEach(word)};
   lookups.forEach(({bases,results,rules},i)=>{
     lookupRefs[i]();const lookup=pos();
     if(!rules){
       word(1);word(0);word(1);word(8);
       const sub=pos();word(2);const fill=ref(sub);word(results.length);results.forEach(word);fill();coverage(bases);
       return
     }
     word(6);word(0);word(rules.length);
     const offsets=rules.map(()=>ref(lookup)),shared=new Map();
     function group(sub,ids){
       if(!shared.has(ids))shared.set(ids,[]);
       shared.get(ids).push(ref(sub))
     }
     rules.forEach(({back,index},j)=>{
       offsets[j]();const sub=pos();
       word(3);word(back.length);back.forEach(ids=>group(sub,ids));word(1);group(sub,all);
       word(0);word(1);word(0);word(index)
     });
     for(const [ids,refs] of shared){refs.forEach(fill=>fill());coverage(ids)}
   });
   return {encode:()=>data}
 }
 window.GFMVariation={choose,encode,natural,reach};
})();
