/* New glyphs are appended to the old glyph order.
   No encoded characters or original layout lookups are removed. */
(() => {
 'use strict';
 const layout=window.GFMLayout, view=a=>new DataView(a.buffer,a.byteOffset,a.length);
 function fail(message){throw Error(message)}
 const words=values=>{
   const out=new Uint8Array(values.length*2),v=view(out);
   values.forEach((x,i)=>v.setUint16(i*2,x));return out
 };
 const noGSUB=words([1,0,10,12,14,0,0,0]);
 function info(t){
   if(t.fvar||t.vmtx||t.COLR||t.CBDT||t.sbix||t['SVG ']||t.EBDT||t.VORG||t.MATH||t.morx)return null;
   const post=t.post&&view(t.post);
   if(post&&![0x10000,0x20000,0x30000].includes(post.getUint32(0)))return null;
   const table=layout.layout(t.GSUB||noGSUB),sets=[];
   if(table.u(2)===0||!table.d(10)){
     for(let i=1;i<=20&&sets.length<9;i++){
       const tag='ss'+String(i).padStart(2,'0');
       if(!table.features.some(f=>f.tag===tag))sets.push(tag)
     }
   }
   return {sets}
 }
 function plan(p,t,f,widths){
   const src=p.sourceFont,ids={},pairs=[],additions={},available=info(t);
   const oldCount=f.glyphs.length,map=f.tables.cmap.glyphIndexMap;
   for(const [ch,base] of Object.entries(p.glyphs)){
     const list=ids[ch]=[...src.ids[ch]||[]];
     const total=1+(base.variants?.length||0);
     if(list.length===total)continue;
     if(!available)fail('Choose a regular static outline font to append characters.');
     const cp=ch.codePointAt(0);
     if(!list.length&&(!cp||cp===65535||map[cp]||cp>=0xd800&&cp<=0xdfff))fail('Cannot assign an existing or invalid Unicode character '+ch+'.');
     if(!list.length){
       additions[cp]=widths.length;
       list.push(widths.length);widths.push([0,0])
     }
     let slot=0;
     while(list.length<total){
       if(!available.sets[slot])fail('There are no free stylistic sets for another form of '+ch+'.');
       const alts=pairs[slot]??=new Map();
       if(alts.has(list[0]))fail('Two characters share a base glyph. Add forms to only one of them.');
       alts.set(list[0],widths.length);
       list.push(widths.length);widths.push([0,0]);slot++
     }
   }
   const n=widths.length;
   if(n>65535)fail('This font would exceed 65,535 glyphs.');
   if(n!==oldCount){
     view(t.maxp).setUint16(4,n);
     growPost(t,oldCount,n);
     if(Object.keys(additions).length)growCmap(t,map,additions);
     for(const [k,alts] of pairs.entries()){
       const ordered=[...alts].sort((a,b)=>a[0]-b[0]),count=ordered.length;
       if(count>16000)fail('Add fewer alternate forms in one export.');
       // One single-substitution lookup, format 2. overlay retains every old lookup index.
       const single=words([1,0,10,12,14,0,0,1,4,1,0,1,8,2,6+count*2,count,
         ...ordered.map(row=>row[1]),1,count,...ordered.map(row=>row[0])]);
       t.GSUB=layout.overlay(t.GSUB||noGSUB,single,available.sets[k])
     }
   }
   return {ids,additions,pairs}
 }
 function growPost(t,oldCount,n){GFMFontIO.growPost(t,oldCount,n)}
 function growCmap(t,original,added){
   const entries=Object.entries({...original,...added}).map(([k,id])=>[+k,id])
     .filter(([cp,id])=>id&&cp!==65535).sort((a,b)=>a[0]-b[0]);
   const groups=[];
   for(const [cp,id] of entries){
     const prev=groups.at(-1);
     if(prev&&prev.end+1===cp&&prev.id+cp-prev.start===id)prev.end=cp;
     else groups.push({start:cp,end:cp,id})
   }
   const full=new Uint8Array(16+12*groups.length),fv=view(full);
   fv.setUint16(0,12);fv.setUint32(4,full.length);fv.setUint32(12,groups.length);
   groups.forEach(({start,end,id},i)=>[start,end,id].forEach((x,j)=>fv.setUint32(16+12*i+4*j,x)));
   // Compress equal-delta runs. Singletons that share a contiguous range use glyphIdArray.
   const segments=[],values=[];
   for(const g of groups.filter(g=>g.start<65535)){
     const prev=segments.at(-1);
     if(g.start===g.end&&prev&&prev.end===g.start-1&&(prev.array||prev.start===prev.end)){
       if(!prev.array)prev.array=[prev.id];
       prev.array.push(g.id);prev.end=g.end;
     }else segments.push({...g})
   }
   segments.push({start:65535,end:65535,id:0});
   const count=segments.length,log=Math.floor(Math.log2(count)),search=2**(log+1);
   const offsets=segments.map((seg,i)=>{
     if(!seg.array)return 0;
     const offset=2*(count-i+values.length);values.push(...seg.array);return offset
   });
   const len=16+count*8+values.length*2;
   if(len>65535)fail('The expanded BMP character map is too large.');
   const bmp=words([4,len,0,2*count,search,log,2*count-search,...segments.map(g=>g.end),0,...segments.map(g=>g.start),
     ...segments.map(g=>g.array?0:g.id-g.start),...offsets,...values]);
   // Keep non-Unicode and variation-selector subtables, including their relative offsets.
   const src=t.cmap,v=view(src),records=new Map();
   function add(platform,encoding,type){records.set(platform*65536+encoding,{platform,encoding,type})}
   for(let j=0;j<v.getUint16(2);j++){
     const p=4+j*8,a=v.getUint16(p),b=v.getUint16(p+2),pos=v.getUint32(p+4);
     if(a===0&&b!==5&&b!==6)add(a,b,b===4?'full':'bmp');
     else add(a,b,pos)
   }
   add(0,3,'bmp');add(0,4,'full');add(3,1,'bmp');add(3,10,'full');
   const first=4+8*records.size,second=first+bmp.length,third=second+full.length;
   const out=new Uint8Array(third+src.length),u=view(out);
   u.setUint16(2,records.size);
   [...records.keys()].sort((a,b)=>a-b).forEach((key,i)=>{
     const {type}=records.get(key);
     u.setUint32(4+8*i,key);u.setUint32(8+8*i,type==='bmp'?first:type==='full'?second:third+type)
   });
   out.set(bmp,first);out.set(full,second);out.set(src,third);t.cmap=out;
   if(t['OS/2']){
     const os=view(t['OS/2']);
     os.setUint16(64,Math.min(65535,entries[0][0]));os.setUint16(66,Math.min(65535,entries.at(-1)[0]));
     for(const cp of Object.keys(added).map(Number)){
       if(cp>=0x10a0&&cp<=0x10ff||cp>=0x2d00&&cp<=0x2d2f||cp>=0x1c90&&cp<=0x1cbf)os.setUint32(42,os.getUint32(42)|(1<<26));
       if(cp>65535)os.setUint32(46,os.getUint32(46)|(1<<25))
     }
   }
 }
 function verify(saved,source,f,plan,original){
   if(Object.keys(plan.additions).length){
     const result=source.tables.cmap.glyphIndexMap;
     for(const [cp,id] of Object.entries({...f.tables.cmap.glyphIndexMap,...plan.additions})){
       if(id&&result[cp]!==id)fail('The exported character map did not preserve U+'+(+cp).toString(16)+'.')
     }
   }
   if(plan.pairs.length){
     if(original.GSUB&&!original.GSUB.every((b,i)=>saved.GSUB[saved.GSUB.length-original.GSUB.length+i]===b)){
       // Extension lookups may follow the old payload. Check the original lookup records by index.
       const before=layout.layout(original.GSUB),after=layout.layout(saved.GSUB);
       for(let i=0;i<before.u(before.ls);i++){
         const a=before.ls+before.u(before.ls+2+2*i),b=after.ls+after.u(after.ls+2+2*i);
         if(before.u(a)!==after.u(b)||before.u(a+4)!==after.u(b+4))fail('The substitution lookup order changed.')
       }
     }
     const alts=layout.alternates(saved.GSUB,new Map(Object.entries(plan.ids).map(([ch,ids])=>[ids[0],ch])));
     for(const group of plan.pairs)for(const [base,id] of group)if(!alts.get(base)?.has(id))fail('Could not verify the exported stylistic sets.')
   }
 }
 window.GFMExtend={plan,info,verify};
})();
