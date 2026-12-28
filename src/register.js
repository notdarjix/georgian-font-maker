// GFM worksheet registration. Marker centres are in millimetres on A4 paper.
// An estimated transform only identifies letters after the sheet code validates.
(() => {
  'use strict';
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
  window.mapSheetPoint=(points,x,y)=>{
    const m=projection(points);
    if(!m)return [NaN,NaN];
    const [a,b,c,d,e,f,g,h,k]=m,den=g*x+h*y+k;
    return [(a*x+b*y+c)/den,(d*x+e*y+f)/den]
  };
  function projection(points) {
    // Unit square to quadrilateral, then translate and scale from A4 coordinates.
    const [[x0,y0],[x1,y1],[x2,y2],[x3,y3]]=points;
    const a=x1-x2,b=x3-x2,c=y1-y2,d=y3-y2;
    const e=x0-x1+x2-x3,f=y0-y1+y2-y3,det=a*d-b*c;
    if(!Number.isFinite(det)||Math.abs(det)<1e-6)return null;
    const g=(d*e-b*f)/det,h=(a*f-c*e)/det;
    const u=(x1*(1+g)-x0)/188,v=(x3*(1+h)-x0)/275;
    const s=(y1*(1+g)-y0)/188,t=(y3*(1+h)-y0)/275;
    return [u,v,x0-11*(u+v),s,t,y0-11*(s+t),g/188,h/275,1-11*(g/188+h/275)];
  }

  function image(canvas,limit=1900) {
    let c=canvas;
    const scale=Math.min(1,limit/Math.max(c.width,c.height));
    if(scale<1){
      c=document.createElement('canvas');
      c.width=Math.round(canvas.width*scale);
      c.height=Math.round(canvas.height*scale);
      const ctx=c.getContext('2d');
      ctx.imageSmoothingQuality='high';
      ctx.drawImage(canvas,0,0,c.width,c.height);
    }
    const w=c.width,h=c.height;
    const data=c.getContext('2d',{willReadFrequently:true}).getImageData(0,0,w,h).data;
    const gray=new Uint8Array(w*h);
    for(let i=0,j=0;i<gray.length;i++,j+=4){
      const v=(77*data[j]+150*data[j+1]+29*data[j+2])>>8;
      gray[i]=255-((255-v)*data[j+3]/255);
    }
    return {gray,w,h,sx:w/canvas.width,sy:h/canvas.height};
  }

  function sample(src,x,y){
    const {w,h,gray}=src;
    if(x<.5||y<.5||x>=w-.5||y>=h-.5)return 255;
    x-=.5;y-=.5;
    const ix=x|0,iy=y|0,dx=x-ix,dy=y-iy,i=iy*w+ix;
    return (gray[i]*(1-dx)+gray[i+1]*dx)*(1-dy)+(gray[i+w]*(1-dx)+gray[i+w+1]*dx)*dy
  }

  function components(src){
    const {w,h,gray}=src,N=w*h,side=Math.max(w,h);
    const integral=new Uint32Array(N+w+h+1),stride=w+1;
    for(let y=0;y<h;y++){
      let sum=0;
      for(let x=0,p=y*w,j=y*stride+1;x<w;x++,p++,j++){
        sum+=gray[p];integral[j+stride]=integral[j]+sum;
      }
    }
    const mask=new Uint8Array(N),r=Math.round(side*.015);
    for(let y=1;y<h-1;y++){
      const top=Math.max(0,y-r),bottom=Math.min(h,y+r+1);
      for(let x=1,i=y*w+1;x<w-1;x++,i++){
        const left=Math.max(0,x-r),right=Math.min(w,x+r+1);
        const sum=integral[bottom*stride+right]-integral[top*stride+right]-
          integral[bottom*stride+left]+integral[top*stride+left];
        if((gray[i]+10)*(right-left)*(bottom-top)<sum*.74)mask[i]=1;
      }
    }
    const queue=new Int32Array(N),out=[];
    const offsets=[-1,1,w,-w,-w-1,-w+1,w-1,w+1];
    for(let i=0;i<N;i++){
      if(!mask[i])continue;
      let n=1,sx=0,sy=0,xx=0,xy=0,yy=0;
      queue[0]=i;mask[i]=0;
      for(let head=0;head<n;head++){
        const k=queue[head],y=(k/w)|0,x=k-y*w;
        sx+=x;sy+=y;xx+=x*x;yy+=y*y;xy+=x*y;
        for(let j=0;j<8;j++){
          const p=k+offsets[j];
          if(mask[p]){mask[p]=0;queue[n++]=p}
        }
      }
      if(n<22||n>N*.006)continue;
      const x=sx/n,y=sy/n;
      // Covariance of an annulus with 2 and 3 mm radii is 3.25 mm².
      const A=(xx/n-x*x)/3.25,B=(xy/n-x*y)/3.25,C=(yy/n-y*y)/3.25;
      const areaScale=Math.sqrt(A*C-B*B);
      if(!areaScale||areaScale<1.25||A+C>2.75*areaScale)continue;
      const density=n/(5*Math.PI*areaScale);
      if(density<.45||density>1.85)continue;
      // Affine ellipse fit gives sampling directions even on a tilted page.
      const X=x+.5,Y=y+.5,u=Math.sqrt(A),s=B/u,t=areaScale/u;
      let error=0,score=0;
      for(let j=0;j<24;j++){
        const a=j*Math.PI/12,dx=u*Math.cos(a),dy=s*Math.cos(a)+t*Math.sin(a);
        const inner=sample(src,X+dx*.45,Y+dy*.45),ring=sample(src,X+dx*2.5,Y+dy*2.5);
        const paper=sample(src,X+dx*1.5,Y+dy*1.5),outer=sample(src,X+dx*3.6,Y+dy*3.6);
        const contrast=Math.min(outer,paper)-Math.max(ring,inner);
        if(contrast<25)error++;
        score+=contrast;
      }
      if(error>10||score<24*30)continue;
      out.push({point:[X/src.sx,Y/src.sy],score:score/24,area:areaScale/(src.sx*src.sy)});
    }
    return out.sort((a,b)=>b.score-a.score).slice(0,12)
  }

  function probe(src,points,dx=0,dy=0){
    const matrix=projection(points);
    if(!matrix)return {meta:null,quality:0};
    const [a,b,c,d,e,f,g,h,k]=matrix;
    const levels=new Uint8Array(960);
    let lo=255,hi=0;
    // Take several samples within each module, away from printed edges.
    for(let row=0,i=0;row<8;row++){
      for(let col=0;col<120;col++,i++){
        const x=21.7+dx+1.4*col,y=279.2+dy+1.4*row;
        let total=0;
        for(let r=-1;r<=1;r++)for(let s=-1;s<=1;s++){
          const u=x+r*.24,v=y+s*.24,z=g*u+h*v+k;
          total+=sample(src,src.sx*(a*u+b*v+c)/z,src.sy*(d*u+e*v+f)/z);
        }
        const level=levels[i]=Math.round(total/9);
        lo=Math.min(lo,level);hi=Math.max(hi,level)
      }
    }
    if(hi-lo<40)return {meta:null,quality:0};
    for(let iter=0;iter<5;iter++){
      let dark=0,light=0,n=0;
      const mid=(lo+hi)/2;
      for(const value of levels)if(value<mid){dark+=value;n++}else light+=value;
      if(!n||n===levels.length)return {meta:null,quality:0};
      lo=dark/n;hi=light/(levels.length-n)
    }
    const local=new Uint8Array(960);
    for(let x=0;x<120;x++){
      let low=255,high=0;
      for(let y=0;y<8;y++)for(let p=Math.max(0,x-4);p<=Math.min(x+4,119);p++){
        const value=levels[y*120+p];
        low=Math.min(low,value);high=Math.max(high,value)
      }
      const threshold=high-low>(hi-lo)*.5?(low+high)/2:(lo+hi)/2;
      for(let y=0;y<8;y++)local[y*120+x]=threshold;
    }
    let quality=0;
    for(let i=0;i<960;i++)if(levels[i]<local[i])quality+=Math.min(150,local[i]-levels[i]);
    for(const threshold of [null,0,-.09,.09]){
      const bits=Array.from(levels,(v,i)=>+(v<(threshold===0?(lo+hi)/2:local[i]+threshold*(hi-lo))));
      const meta=window.decodeSheet(bits);
      if(meta)return {meta,quality};
    }
    return {meta:null,quality}
  }

  function read(src,points){
    for(const [dx,dy] of [[0,0],[0,-.35],[0,.35],[-.35,0],[.35,0],[-.3,.3],[.3,.3],[.3,-.3],[-.3,-.3]]){
      const {meta}=probe(src,points,dx,dy);
      if(meta)return meta
    }
    return null
  }

  function candidates(rings){
    const layouts=[];
    for(let a=0;a<rings.length;a++)for(let b=a+1;b<rings.length;b++)
    for(let c=b+1;c<rings.length;c++)for(let d=c+1;d<rings.length;d++){
      const four=[rings[a],rings[b],rings[c],rings[d]];
      const x=four.reduce((v,r)=>v+r.point[0]/4,0),y=four.reduce((v,r)=>v+r.point[1]/4,0);
      const phase=r=>Math.atan2(r.point[1]-y,r.point[0]-x);
      four.sort((a,b)=>phase(a)-phase(b));
      const edges=four.map((r,i)=>distance(r.point,four[(i+1)%4].point));
      const ratio=(edges[0]+edges[2])/(edges[1]+edges[3]);
      const avgArea=four.reduce((v,r)=>v+r.area/4,0);
      const density=(edges[0]+edges[2])*(edges[1]+edges[3])/(4*188*275*avgArea);
      if(density<.45||density>2.1||Math.max(...edges)/Math.min(...edges)>3.8)continue;
      const score=four.reduce((v,r)=>v+r.score,0)/4-100*Math.abs(Math.log(density));
      for(let i=0;i<4;i++){
        const points=four.map((_,j)=>four[(i+j)%4].point);
        layouts.push({points,score:score-80*Math.abs(Math.log((i%2?1/ratio:ratio)*275/188))})
      }
    }
    return layouts.sort((a,b)=>b.score-a.score).slice(0,16);
  }
  window.registerPage=canvas=>{
    const src=image(canvas),layouts=candidates(components(src));
    if(!layouts.length)return null;
    for(const layout of layouts){
      const {meta,quality}=probe(src,layout.points);
      if(meta)return {points:layout.points,meta};
      layout.quality=quality
    }
    layouts.sort((a,b)=>b.quality-a.quality);
    const points=layouts[0].points;
    return {points,meta:read(src,points)}
  };
  window.readPageCode=(canvas,points)=>read(image(canvas,2600),points);
  window.rectifyPage=(canvas,points,scale=9)=>{
    const m=projection(points);
    if(!m)throw Error('Move the four markers to separate corners.');
    const [a,b,c,d,e,f,g,h,k]=m;
    const out=document.createElement('canvas');
    const w=out.width=Math.round(210*scale),height=out.height=Math.round(297*scale);
    const ctx=out.getContext('2d'),img=ctx.createImageData(w,height),dst=img.data;
    const src=image(canvas,Infinity);
    for(let row=0,j=0;row<height;row++){
      const y=(row+.5)/scale;
      for(let col=0;col<w;col++,j+=4){
        const x=(col+.5)/scale,z=g*x+h*y+k;
        const l=sample(src,(a*x+b*y+c)/z,(d*x+e*y+f)/z);
        dst[j]=dst[j+1]=dst[j+2]=l;dst[j+3]=255;
      }
    }
    ctx.putImageData(img,0,0);return out
  }
})();
