// Opacity layers share the base outline's origin, metrics and transform.
// An uncolored font always uses that same outline for the whole silhouette.
(() => {
 'use strict';
  const shapes = [
    [], [[0,0],[1,0],[1,1],[0,1]], [[0,0],[1,0],[0,1]],
    [[0,0],[1,0],[1,1]], [[1,0],[1,1],[0,1]], [[0,0],[1,1],[0,1]]
  ];
  // Cancel shared edges before joining boundary loops. At a point where two
  // shapes touch only at their tips, take the tightest clockwise turn.
  function outline(n,cells,origin){
    const pitch=n+1, edges=new Map();
    const X=p=>p%pitch,Y=p=>Math.floor(p/pitch);
    let left=n,right=0,top=n,bottom=0;
    function drop(a,b){
      const row=edges.get(a);
      row.delete(b);
      if(!row.size)edges.delete(a);
    }
    function add(a,b){
      if(edges.get(b)?.has(a)){drop(b,a);return}
      if(!edges.has(a)) edges.set(a,new Set());
      edges.get(a).add(b);
    }
    cells.forEach((t,i)=>{
      if(!t)return;
      const x=i%n,y=Math.floor(i/n);
      left=Math.min(x,left);right=Math.max(x+1,right);top=Math.min(y,top);bottom=Math.max(y+1,bottom);
      const points=shapes[t].map(([dx,dy])=>x+dx+(y+dy)*pitch);
      points.forEach((p,j)=>add(p,points[(j+1)%points.length]));
    });
    if(!edges.size)return null;
    if(origin){left=origin.left;top=origin.top}
    const output=[];
    function angle(a,b,c){
      const dx=X(b)-X(a),dy=Y(b)-Y(a),ex=X(c)-X(b),ey=Y(c)-Y(b);
      return Math.atan2(dx*ey-dy*ex,dx*ex+dy*ey);
    }
    while(edges.size){
      const start=edges.keys().next().value;
      let here=start,prev=null;
      const ring=[];
      do {
        ring.push(here);
        let next,turn=-Infinity;
        for(const to of edges.get(here)){
          const delta=prev===null?0:angle(prev,here,to);
          if(delta>turn){next=to;turn=delta}
        }
        drop(here,next);prev=here;here=next;
      }while(here!==start);
      let pen='M';
      ring.forEach((v,i)=>{
        if(angle(ring[(i+ring.length-1)%ring.length],v,ring[(i+1)%ring.length])===0)return;
        output.push(pen,X(v)-left,Y(v)-top);pen='L';
      });
      output.push('Z');
    }
    return {d:output.join(' '),left,top,width:right-left,height:bottom-top};
  }

 const levels=[25,50,75,100],cache=new WeakMap();
 function valid(p){
   return p.opacity===undefined||(Array.isArray(p.opacity)&&p.opacity.length===p.cells.length&&p.opacity.every(v=>levels.includes(v)))
 }
 function shaded(p){
   return p?.opacity?.some((v,i)=>v!==100&&p.cells[i])||false
 }
 function split(p,origin){
   if(!shaded(p))return null;
   if(!valid(p))throw Error('Invalid pixel opacity.');
   const base=origin||outline(p.size,p.cells);
   const layers=[];
   for(const a of levels){
     const mask=p.cells.map((t,i)=>p.opacity[i]===a?t:0);
     if(!mask.some(Boolean))continue;
     layers.push({a,d:outline(p.size,mask,base).d})
   }
   return layers
 }
 function layers(g){
   const p=g?.pixels;
   if(!p||g.sourceGeometry||!p.opacity)return null;
   if(!cache.has(p))cache.set(p,split(p));
   return cache.get(p)
 }
 function draw(ctx,parts,d){
   if(!parts){ctx.fill(new Path2D(d));return}
   const alpha=ctx.globalAlpha;
   for(const layer of parts){
     ctx.globalAlpha=alpha*layer.a/100;
     ctx.fill(new Path2D(layer.d))
   }
   ctx.globalAlpha=alpha
 }
 // Only compact grid data is retained for editing. Never embed reference fonts.
 function collect(forms,first,base,scale,append){
   const records=[],grids=[];
   let next=first;
   for(const [id,g] of [...forms].sort(([a],[b])=>a-b)){
     const parts=layers(g);
     if(!parts)continue;
     const {size,cells,opacity,diagonals}=g.pixels;
     const packed=cells.map((v,i)=>String.fromCharCode(65+(v?4*(v-1)+opacity[i]/25:0))).join('');
     grids.push([id,size,diagonals!==false,g.x,g.y-base,g.w,g.h,g.angle||0,packed]);
     const list=[];
     for(const part of parts){
       if(next>=65535)throw Error('Too many glyphs for the opacity layers.');
       const path=GFMWriter.outline({...g,d:part.d},base,'pixel',scale);
       append(next,path,Math.round(g.advance*scale));
       list.push([next++,part.a])
     }
     records.push([id,list])
   }
   if(!records.length)return null;
   const result=tables(records);
   result.GFMP=new TextEncoder().encode(JSON.stringify([1,first,grids]));
   return result
 }
 // The version 1 paint graph uses the text foreground at an exact F2DOT14
 // alpha. Version 0 readers can use the black palette with 8-bit alpha.
 function tables(records){
   const c=[],u8=x=>c.push(x&255),u16=x=>{u8(x>>>8);u8(x)},u32=x=>{u16(x>>>16);u16(x)};
   const all=records.flatMap(([,list])=>list);
   if(all.length>65535)throw Error('Too many opacity layers.');
   const base=34,oldLayers=base+records.length*6,roots=oldLayers+4*all.length;
   const paints=roots+4+6*records.length,layerList=paints+6*records.length;
   u16(1);u16(records.length);u32(base);u32(oldLayers);u16(all.length);
   u32(roots);u32(layerList);u32(0);u32(0);u32(0);
   let first=0;
   for(const [id,list] of records){u16(id);u16(first);u16(list.length);first+=list.length}
   for(const [gid,a] of all){u16(gid);u16(a===100?65535:levels.indexOf(a))}
   u32(records.length);
   records.forEach(([gid],i)=>{u16(gid);u32(paints+6*i-roots)});
   first=0;
   for(const [,list] of records){u8(1);u8(list.length);u32(first);first+=list.length}
   u32(all.length);
   all.forEach((_,i)=>u32(4+4*all.length+11*i));
   for(const [gid,a] of all){
     u8(10);u8(0);u16(6);u16(gid); // PaintGlyph
     u8(2);u16(65535);u16(a*16384/100); // PaintSolid
   }
   const CPAL=Uint8Array.of(0,0,0,3,0,1,0,3,0,0,0,14,0,0, 0,0,0,64, 0,0,0,128, 0,0,0,191);
   return {COLR:Uint8Array.from(c),CPAL}
 }
 function read(t,count){
   if(!t.GFMP||!t.COLR||!t.CPAL)return null;
   const bad=()=>{throw Error('Invalid GFM pixel layer data.')};
   const [version,first,grids]=JSON.parse(new TextDecoder().decode(t.GFMP));
   if(version!==1||!Number.isInteger(first)||first<2||first>=count||!Array.isArray(grids)||!grids.length||grids.length>count-first)bad();
   let next=first,last=0;
   const forms=new Map(),records=[];
   for(const [gid,size,diagonals,x,y,w,h,angle,data] of grids){
     if(!Number.isInteger(gid)||gid<=last||gid>=first||![8,12,16,24,32,48,64].includes(size)||
       typeof data!=='string'||data.length!==size*size||/[^A-U]/.test(data)||typeof diagonals!=='boolean'||
       ![x,y,w,h,angle].every(v=>Number.isFinite(v)&&Math.abs(v)<=10000)||Math.min(w,h)<=0)bad();
     last=gid;
     const codes=Array.from(data,c=>c.charCodeAt(0)-65);
     const pixels={size,diagonals,cells:codes.map(v=>Math.ceil(v/4)),opacity:codes.map(v=>v?25*((v-1)%4+1):100)};
     if(!shaded(pixels))bad();
     const drawing=outline(size,pixels.cells);
     const {width,height,d}=drawing;
     const parts=split(pixels,drawing);
     records.push([gid,parts.map(({a})=>[next++,a])]);
     forms.set(gid,{x,y,w,h,angle,width,height,d,pixels});
   }
   if(next>count)bad();
   for(const [tag,bytes] of Object.entries(tables(records)))if(bytes.length!==t[tag].length||bytes.some((n,i)=>n!==t[tag][i]))bad();
   return {forms,first}
 }
 window.GFMInk={shapes,outline,levels,valid,shaded,split,layers,draw,collect,read};
})();
