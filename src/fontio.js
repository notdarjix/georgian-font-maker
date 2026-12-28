/* SFNT import and same-format round trips. The source stays in the project.
   Font coordinates are scaled into GFM's 1000-unit workspace only for editing. */
(() => {
'use strict';
const writer=window.GFMWriter,layout=window.GFMLayout;
const fail=message=>{throw Error(message)};
const view=b=>new DataView(b.buffer,b.byteOffset,b.byteLength);
const tag=(b,p)=>String.fromCharCode(...b.subarray(p,p+4));
const equal=(a,b)=>a===b||!!(a&&b&&a.length===b.length&&a.every((n,i)=>n===b[i]));
const round=x=>Math.round(x*10000)/10000;
function base64(b){
 let s='';
 for(let i=0;i<b.length;i+=24576)s+=btoa(String.fromCharCode(...b.subarray(i,i+24576)));
 return s
}
function unpack(b){
 if(b.length<12||b.length>32*1024*1024)fail('Choose a complete standalone font up to 32 MB.');
 const v=view(b),count=v.getUint16(4),flavor=v.getUint32(0),t=Object.create(null);
 if(![0x00010000,0x4f54544f,0x74727565].includes(flavor))fail('Choose a standalone .otf or .ttf file. Collections and web fonts are unsupported.');
 if(!count||count>512||12+16*count>b.length)fail('Invalid font directory.');
 for(let n=0;n<count;n++){
   const p=12+n*16,key=tag(b,p),a=v.getUint32(p+8),len=v.getUint32(p+12);
   if(a+len>b.length||t[key])fail('Invalid or incomplete font table.');
   t[key]=b.slice(a,a+len)
 }
 if(t.CFF2)fail('CFF2 variable outlines are unsupported. Use a static OTF instance.');
 if(!t.glyf&&!t['CFF '])fail('This file has no supported vector outlines.');
 for(const k of ['head','hhea','hmtx','cmap','name','maxp'])if(!t[k])fail('Missing font table '+k+'.');
 if(t.glyf&&!t.loca)fail('Missing TrueType outline offsets.');
 return t
}
function parse(b,t){
 // Parse outlines separately. Layout parsing in opentype.js cannot decode
 // every extension, variation table or legacy kerning subtable.
 const copy=b.slice(),v=view(copy);
 for(let p=12;p<12+v.getUint16(4)*16;p+=16){
   if(['GPOS','GSUB','GDEF','kern','fvar','meta'].includes(tag(b,p)))v.setUint32(p,0x7a000000+p)
 }
 const font=opentype.parse(copy.buffer);
 if(font.glyphs.length!==view(t.maxp).getUint16(4)||font.unitsPerEm<16||font.unitsPerEm>16384)fail('Invalid font metrics.');
 return font
}
function metrics(t,n){
 const h=view(t.hmtx),count=view(t.hhea).getUint16(34);
 if(count<1||count>n)fail('Invalid advance widths.');
 return Array.from({length:n},(_,i)=>[h.getUint16(4*Math.min(i,count-1)),h.getInt16(i<count?4*i+2:4*count+2*(i-count))])
}
function vector(font,id,scale,widths){
 if(!id||id>=font.glyphs.length)return null;
 const path=font.glyphs.get(id).path;
 if(!path?.commands.length)return null;
 const b=path.getBoundingBox();
 const w=round((b.x2-b.x1)*scale),h=round((b.y2-b.y1)*scale);
 if(!(w>0&&h>0))return null;
 const d=[];
 function point(x,y){d.push(round((x-b.x1)*scale),round((b.y2-y)*scale))}
 for(const op of path.commands){
   d.push(op.type);
   if(op.type==='Q'||op.type==='C')point(op.x1,op.y1);
   if(op.type==='C')point(op.x2,op.y2);
   if(op.type!=='Z')point(op.x,op.y)
 }
 const shape={d:d.join(' '),width:w,height:h,w,h,x:round((b.x1+b.x2)*scale/2),y:round((b.y1+b.y2)*scale/2),angle:0,advance:round(widths[id][0]*scale)};
 if(!/^[MLQCZ0-9. -]+$/.test(shape.d))fail('Invalid vector coordinates in glyph '+id+'.');
 return {...shape,gid:id,bearing:widths[id][1],vector:shape,threshold:160,weight:0,cleanup:8,smooth:1}
}
function importFont(input,fileName='Imported',sets={}){
 const b=new Uint8Array(input),t=unpack(b),f=parse(b,t),scale=1000/f.unitsPerEm;
 const widths=metrics(t,f.glyphs.length),mapped=new Map(),entries=[],glyphs={},custom=[],ids={};
 const ink=t.GFMP&&GFMInk.read(t,f.glyphs.length);
 const known=Object.values(sets).join('');
 const matchName=f.names.preferredFamily||f.names.fontFamily||{};
 const name=(matchName.en||Object.values(matchName)[0]||fileName.replace(/\.[^.]*$/,'')).trim()||'Imported';
 const map=f.tables.cmap.glyphIndexMap;
 for(const [key,id] of Object.entries(map)){
   const cp=+key;
   if(!id||id>=f.glyphs.length||cp<33||cp>0x10ffff||cp===65535||(cp>=0xd800&&cp<=0xdfff))continue;
   const ch=String.fromCodePoint(cp);
   if(/\s|\p{Cc}/u.test(ch))continue;
   if(!mapped.has(id))mapped.set(id,ch);
   entries.push([ch,id])
 }
 if(entries.length>25000)fail('This font has more than 25,000 mapped characters. Open a smaller static font.');
 const variants=layout.alternates(t.GSUB,mapped),cache=new Map();
 function get(id){
   if(!cache.has(id)){
     const g=vector(f,id,scale,widths),grid=ink?.forms.get(id);
     if(g&&grid){
       const {x,y,w,h,angle}=grid;
       Object.assign(g,grid,{pixelMetrics:{x,y,w,h,angle,advance:g.advance}});
     }
     cache.set(id,g)
   }
   return cache.get(id)
 }
 let forms=0;
 for(const [ch,id] of entries){
   const base=get(id);
   if(!base)continue;
   const g=glyphs[ch]={...base,variants:[]};
   if(!known.includes(ch))custom.push(ch);
   ids[ch]=[id];
   for(const [other,feature] of variants.get(id)||[]){
     const v=get(other);
     if(v){g.variants.push({...v,feature});ids[ch].push(other);forms++}
   }
 }
 if(!Object.keys(glyphs).length)fail('No editable Unicode outlines were found.');
 const kerning=layout.readPairs(t,mapped,scale);
 for(const key of Object.keys(kerning))if([...key].some(c=>!glyphs[c]))delete kerning[key];
 const top=Math.min(3000,Math.max(100,round(f.ascender*scale)));
 const bottom=Math.max(-3000,Math.min(-10,round(f.descender*scale)));
 const body=round(Math.max(40,Math.min(top-10,(f.tables.os2?.sxHeight||0)*scale||glyphs['ა']?.h||glyphs.x?.h||450)));
 const guides={top,body,base:0,bottom},space=map[32]?round(widths[map[32]][0]*scale):280;
 const proof=glyphs['ა']?'ქართული ენა   დედა   ააა':glyphs.A?'AVATAR   Typography   012345':Object.keys(glyphs).slice(0,15).join('');
 const project={version:2,name,sample:false,contextual:false,custom,glyphs,proof,space,guides,kerning};
 project.metadata=GFMRights.read(f.names);
 project.sources=[GFMRights.origin(name,project.metadata)];
 const kind=t.glyf?'ttf':'otf';
 // Only promote a file to a fully editable GFM project if a reconstruction
 // reproduces its complete layout, outline IDs and Unicode mappings.
 let native=false;
 if(kind==='otf'&&f.unitsPerEm===1000&&f.names.uniqueID?.en==='1.000;'+writer.asciiName(name)+'-Regular'&&
   Object.values(glyphs).every(g=>g.variants.length<=9&&g.advance>0)&&!t.GDEF&&!t.kern){
   project.contextual=!!(t.GSUB&&tagSearch(t.GSUB,'calt'));
   try{
     const matches=()=>{
       const rebuilt=unpack(new Uint8Array(buildFont(project)));
       return ['GSUB','GPOS','cmap','hmtx','maxp','COLR','CPAL','GFMP'].every(key=>equal(t[key],rebuilt[key]))
     };
     native=matches();
     if(!native&&project.contextual&&Object.values(glyphs).every(g=>g.variants.length<=3)){
       project.classicVariation=true;
       native=matches();
       if(!native)delete project.classicVariation
     }
   }catch{native=false}
 }
 if(!native){
   project.contextual=false;
   project.sourceFont={kind,bytes:base64(b),ids,name,space,guides:{...guides},kerning:{...kerning},variable:!!t.fvar};
 }
 let message=native?'GFM verified the kerning and alternate rules. You can add or remove forms.':'Edit existing outlines and pairs. GFM keeps the original layout rules and glyph order by disabling additions and removals.';
 if(!native&&window.GFMExtend){
   const extension=project.sourceFont.extension=GFMExtend.info(t);
   if(extension)message='You can paste new letters into this font. Original glyphs keep their IDs. '+(extension.sets.length?'New alternates use available stylistic sets starting at '+extension.sets[0]+'.':'No free stylistic sets for alternates.')
 }
 if(t.fvar)message+='\n\nEditing outlines produces a static font at the default axis settings.';
 return {project,message,kind,native}
}
function tagSearch(bytes,name){
 for(let i=0;i<bytes.length-3;i++)if(bytes[i]===name.charCodeAt(0)&&tag(bytes,i)===name)return true;
 return false
}
function validateSource(p){
 const s=p.sourceFont;
 if(!s||!['otf','ttf'].includes(s.kind)||typeof s.bytes!=='string'||s.bytes.length>45000000||!s.ids||!s.kerning||!s.guides)fail('Invalid source font.');
 const b=Uint8Array.from(atob(s.bytes),c=>c.charCodeAt(0)),t=unpack(b);
 if((t.glyf?'ttf':'otf')!==s.kind)fail('Wrong source font type.');
 const n=view(t.maxp).getUint16(4);
 if(window.GFMExtend)s.extension=GFMExtend.info(t);
 const append=window.GFMExtend&&s.extension;
 if(Object.keys(s.ids).some(ch=>!p.glyphs[ch])||!append&&Object.keys(s.ids).length!==Object.keys(p.glyphs).length)fail('The set of source characters changed. Restore the original set before exporting.');
 for(const [ch,g] of Object.entries(p.glyphs)){
   const ids=s.ids[ch]??[],total=1+(g.variants?.length||0);
   if(!Array.isArray(ids)||!ids.length&&!append||ids.length>total||total>Math.max(1,ids.length)+(append?append.sets.length:0)||ids.some(i=>!Number.isInteger(i)||i<1||i>=n))fail('Original alternate mappings changed for '+ch+'.')
 }
 return {t,b}
}
// Encode a changed outline as an unhinted simple TrueType glyph. Other
// glyphs retain their original hint instructions, point IDs and composites.
function simple(path){
 const points=[],ends=[];let start=0;
 function end(){
   if(points.length===start)return;
   const a=points[start],z=points.at(-1);
   if(points.length>start+1&&z.on&&z.x===a.x&&z.y===a.y)points.pop();
   if(points.length>start)ends.push(points.length-1);
   start=points.length
 }
 for(const op of path.commands){
   if(op.type==='Z'){end();continue}
   if(op.type==='M')end();
   if(op.type==='C')fail('A TrueType glyph needs quadratic curves. Apply the outline in Bézier first.');
   if(op.type==='Q')points.push({x:op.x1,y:op.y1,on:0});
   points.push({x:op.x,y:op.y,on:1})
 }
 end();
 if(!points.length||points.length>65535||ends.length>32767)fail('Invalid TrueType contour size.');
 const xs=points.map(p=>p.x),ys=points.map(p=>p.y);
 const box=[Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)];
 const data=new Uint8Array(12+ends.length*2+points.length*5),v=view(data);
 v.setUint16(0,ends.length);box.forEach((n,i)=>v.setInt16(2+2*i,n));
 ends.forEach((n,i)=>v.setUint16(10+2*i,n));
 const flags=12+ends.length*2;
 points.forEach((p,i)=>{data[flags+i]=p.on});
 let k=flags+points.length;
 for(const axis of [xs,ys]){
   let prev=0;
   for(const coord of axis){
     const delta=coord-prev;
     if(delta< -32768||delta>32767)fail('The outline extends too far from the origin.');
     v.setInt16(k,delta);k+=2;prev=coord
   }
 }
 return {data,box,count:points.length,rings:ends.length}
}
function trueType(t,paths,n){
 const head=view(t.head),loc=view(t.loca),max=view(t.maxp);
 const offset=head.getInt16(50)?i=>loc.getUint32(i*4):i=>2*loc.getUint16(i*2);
 const loca=new Uint8Array((n+1)*4),index=view(loca),parts=[],boxes=new Map();let size=0;
 for(let id=0;id<n;id++){
   let block=paths.has(id)?null:t.glyf.subarray(offset(id),offset(id+1));
   if(paths.has(id)){
     const {data,box,count,rings}=simple(paths.get(id));
     block=data;boxes.set(id,box);
     max.setUint16(6,Math.max(max.getUint16(6),count));max.setUint16(8,Math.max(max.getUint16(8),rings))
   }
   index.setUint32(id*4,size);parts.push(block);size+=Math.ceil(block.length/4)*4
 }
 index.setUint32(n*4,size);head.setInt16(50,1);
 t.loca=loca;t.glyf=new Uint8Array(size);parts.forEach((b,i)=>t.glyf.set(b,index.getUint32(i*4)));
 for(const key of ['fvar','avar','gvar','cvar','HVAR','VVAR','MVAR','STAT'])delete t[key];
 return boxes
}
function cff(t,f,paths,widths,family,box){
 const glyphs=[],ascii=writer.asciiName(family);
 for(let i=0;i<widths.length;i++){
   const source=i<f.glyphs.length?f.glyphs.get(i):{name:'gfm.new.'+i},path=paths.get(i)||source.path;
   glyphs.push(new opentype.Glyph({name:i?source.name||'gid'+i:'.notdef',unicode:source.unicode,advanceWidth:widths[i][0],path}))
 }
 const instance=new opentype.Font({familyName:ascii,styleName:f.names.fontSubfamily?.en||'Regular',unitsPerEm:f.unitsPerEm,ascender:f.ascender,descender:f.descender,glyphs});
 const table=instance.toTables().tables.find(tab=>tab.tableName==='CFF ');
 writer.fixCFF(table,box,ascii,glyphs);
 t['CFF ']=Uint8Array.from(table.encode())
}
function rename(t,f,name){
 const ascii=writer.asciiName(name),style=f.names.fontSubfamily?.en||'Regular',post=ascii+'-'+(style.replace(/[^a-zA-Z0-9]/g,'')||'Regular');
 const names={1:name,3:'GFM;'+post,4:name+' '+style,6:post,16:name,18:name+' '+style,21:name,25:ascii};
 const src=t.name,v=view(src),n=v.getUint16(2),end=v.getUint16(4);
 const buffer=Array.from(src),encoded=new Map();
 for(let k=0;k<n;k++){
   const a=6+k*12,id=v.getUint16(a+6),platform=v.getUint16(a);
   if(!names[id])continue;
   const wide=platform===0||platform===3,key=wide+'-'+id;
   if(!encoded.has(key)){
     const at=buffer.length;
     for(const c of (wide?names[id]:names[id].replace(/[^\x20-\x7e]/g,'')||ascii).split('')){
       const code=c.charCodeAt(0);if(wide)buffer.push(code>>8);buffer.push(code&255)
     }
     encoded.set(key,[buffer.length-at,at-end])
   }
   const [len,offset]=encoded.get(key);
   if(offset>65535)fail('The name table is too large to rename.');
   buffer[a+8]=len>>8;buffer[a+9]=len&255;buffer[a+10]=offset>>8;buffer[a+11]=offset&255
 }
 t.name=Uint8Array.from(buffer)
}
 function growPost(t,oldCount,n){
   if(!t.post)return;
   const old=t.post,v=view(old),version=v.getUint32(0);
   if(version===0x30000)return;
   if(![0x10000,0x20000].includes(version))fail('Cannot extend this source glyph name table.');
   const words=list=>list.flatMap(x=>[x>>>8,x&255]);
   if(version===0x20000&&v.getUint16(32)!==oldCount)fail('Inconsistent source glyph names.');
   const indices=Array.from({length:oldCount},(_,i)=>version===0x10000?i:v.getUint16(34+2*i));
   let next=Math.max(257,...indices)+1;
   const tail=Array.from(old.subarray(34+2*oldCount));
   for(let i=oldCount;i<n;i++){
     if(next>65535)fail('There are no free glyph name indices.');
     indices.push(next++);
     const name='gfm.new.'+i;
     tail.push(name.length,...new TextEncoder().encode(name))
   }
   t.post=Uint8Array.from([...old.subarray(0,32),...words([n,...indices]),...tail]);
   view(t.post).setUint32(0,0x20000)
 }
function exportFont(p){
 const {b,t}=validateSource(p),src=p.sourceFont,f=parse(b,t),unit=f.unitsPerEm/1000;
 const head=view(t.head),hhea=view(t.hhea),os=t['OS/2']&&view(t['OS/2']);
 const widths=metrics(t,f.glyphs.length),paths=new Map(),changes=new Map(),guides=p.guides;
 const extension=window.GFMExtend?.plan(p,t,f,widths),ids=extension?.ids||src.ids;
 const inkForms=new Map(),prior=t.GFMP&&GFMInk.read(t,f.glyphs.length);
 const adjusted=layout.update(t,ids,src.kerning,p.kerning,unit);
 let updated=adjusted,metricsChanged=false;
 if(GFMRights.update(t,GFMRights.read(f.names),p.metadata))updated=true;
 const baseline=guides.base;
 for(const [ch,base] of Object.entries(p.glyphs)){
   [base,...base.variants||[]].forEach((g,k)=>{
       // A pasted vector has its own editable source, unrelated to this slot.
       const id=ids[ch][k],original=id<f.glyphs.length&&g.gid===id&&g.vector;
       if(window.GFMInk?.layers(g))inkForms.set(id,g);
     const shapeChanged=!original||baseline!==0||['x','y','w','h','width','height','d','angle'].some(key=>g[key]!==original[key]);
     const advance=Math.round(g.advance*unit);
     if(!shapeChanged&&advance===widths[id][0])return;
     if(advance>65535||advance<0)fail('Advance out of range for '+ch+'.');
     const path=shapeChanged?writer.outline(g,baseline,ch,unit):null;
     if(changes.has(id)){
       const prev=changes.get(id);
       if(prev.advance!==advance||JSON.stringify(prev.path?.commands)!==JSON.stringify(path?.commands))fail('Two edits affect the same source outline. Keep one of the edits to export.');
     }
     changes.set(id,{advance,path})
   })
 }
 for(const [id,{advance,path}] of changes){
   if(path)paths.set(id,path);
   if(advance!==widths[id][0])metricsChanged=true;
   widths[id][0]=advance
 }
 const originalCount=widths.length;
 if(inkForms.size||prior){
   if(!prior&&(t.COLR||t.CPAL||t.CBDT||t.sbix||t['SVG ']||t.EBDT||t.GFMP))
     fail('This source already uses color or bitmap glyphs. Use a plain outline font for shaded pixels.');
   if(t.vmtx||t.VORG)fail('Shaded pixels need a font with horizontal metrics only.');
   if(prior){
     for(const id of prior.forms.keys())if(!Object.values(ids).some(list=>list.includes(id)))fail('A shaded source glyph is not editable.');
     delete t.COLR;delete t.CPAL;delete t.GFMP;
   }
   const ink=GFMInk.collect(inkForms,prior?.first??originalCount,baseline,unit,(id,path,width)=>{
     paths.set(id,path);widths[id]=[width,0]
   });
   if(ink)Object.assign(t,ink);
   updated=true;
 }
 const n=widths.length;
 if(n>originalCount){
   view(t.maxp).setUint16(4,n);
   growPost(t,originalCount,n);
 }
 if(src.space!==p.space){
   const space=f.tables.cmap.glyphIndexMap[32];
   if(!space)fail('This source has no space glyph.');
   widths[space][0]=Math.round(p.space*unit);metricsChanged=true
 }
 if(src.name!==p.name){rename(t,f,p.name);updated=true}
 if(['top','base','bottom','body'].some(k=>guides[k]!==src.guides[k])){
   const high=Math.round((guides.top-baseline)*unit),low=Math.round((guides.bottom-baseline)*unit);
   if(high>32767||low< -32768)fail('Guide heights exceed the source font range.');
   hhea.setInt16(4,high);hhea.setInt16(6,low);
   if(os){os.setInt16(68,high);os.setInt16(70,low);if(os.byteLength>=88)os.setInt16(86,Math.round((guides.body-baseline)*unit))}
   updated=true
 }
 if(paths.size||metricsChanged||(!t.glyf&&src.name!==p.name)){
   const boxes=t.glyf&&paths.size?trueType(t,paths,n):new Map();
   let minL=32767,minR=32767,maxExtent=-32768,maxAdvance=0;
   const box=[36,38,40,42].map(i=>head.getInt16(i));
   for(const [id,path] of paths){
     const bounds=path.getBoundingBox();
     const coords=boxes.get(id)||[Math.floor(bounds.x1),Math.floor(bounds.y1),Math.ceil(bounds.x2),Math.ceil(bounds.y2)];
     widths[id][1]=coords[0];
     for(let i=0;i<4;i++)box[i]=(i<2?Math.min:Math.max)(box[i],coords[i])
   }
   if(!t.glyf)cff(t,f,paths,widths,p.name,box);
   const hmtx=new Uint8Array(n*4),hm=view(hmtx);
   for(let id=0;id<n;id++){
     const [adv,left]=widths[id];hm.setUint16(4*id,adv);hm.setInt16(4*id+2,left);
     const x=boxes.get(id);
     const bounds=x?null:(paths.get(id)||f.glyphs.get(id).path).getBoundingBox();
     const width=x?x[2]-x[0]:Math.ceil(bounds.x2)-Math.floor(bounds.x1);
     minL=Math.min(minL,left);minR=Math.min(minR,adv-left-width);
     maxExtent=Math.max(maxExtent,left+width);maxAdvance=Math.max(maxAdvance,adv)
   }
   box.forEach((x,i)=>head.setInt16(36+2*i,x));
   if(os){
     os.setUint16(74,Math.max(os.getUint16(74),box[3]));
     os.setUint16(76,Math.max(os.getUint16(76),-box[1]))
   }
   t.hmtx=hmtx;hhea.setUint16(34,n);hhea.setUint16(10,maxAdvance);
   hhea.setInt16(12,minL);hhea.setInt16(14,minR);hhea.setInt16(16,maxExtent);
   for(const key of ['hdmx','LTSH','VDMX'])delete t[key];
   updated=true
 }
 if(!updated)return b.buffer;
 delete t.DSIG;head.setUint32(8,0);
 const output=writer.pack(Object.fromEntries(Object.entries(t).map(([name,data])=>[name,{encode:()=>data}])),view(b).getUint32(0));
 const original=unpack(b),saved=unpack(new Uint8Array(output));
 const preserved=['GDEF',...extension?.pairs.length?[]:['GSUB'],...extension&&Object.keys(extension.additions).length?[]:['cmap'],...adjusted?[]:['GPOS','kern']];
 if(!preserved.every(key=>equal(original[key],saved[key])))fail('The source layout could not be preserved.');
 if(originalCount!==f.glyphs.length)GFMExtend.verify(saved,parse(new Uint8Array(output),saved),f,extension,original);
 if(adjusted){
   const mapped=new Map();
   for(const [ch,[id]] of Object.entries(ids))if(!mapped.has(id))mapped.set(id,ch);
   const restored=layout.readPairs(saved,mapped,1/unit);
   for(const pair of new Set([...Object.keys(src.kerning),...Object.keys(p.kerning)])){
     const expected=p.kerning[pair]||0;
     if((src.kerning[pair]||0)===expected)continue;
     const key=[...pair].map(ch=>mapped.get(ids[ch][0])).join('');
     if(Math.abs((restored[key]||0)-expected)>Math.max(1,Math.ceil(.5/unit)))fail('Cannot preserve the adjustment for '+pair+' with this font’s layout.')
   }
 }
 return output
}
function sourceMetadata(p){
 const {t,b}=validateSource(p);
 return GFMRights.read(parse(b,t).names)
}
window.GFMFontIO={importFont,exportFont,validateSource,unpack,growPost,sourceMetadata};
})();
