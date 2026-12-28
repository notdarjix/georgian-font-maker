/* GFM calligraphy. Each recorded point is [x, y, pressure, timeMs] in the
   drawing's coordinate system. Paint onto transparent ink, separate from
   the paper, so eraser strokes can be replayed in order. */
(() => {
  'use strict';
  const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
  const unit=(v,fallback)=>clamp((v??fallback)/100,0,1);
  const ink='#162830',tau=Math.PI*2;

  // Map nib coordinates to the drawing plane. In the local plane a broad
  // pen is square, and all elliptical tips become exact circles.
  function nib(style){
    const shape=style.shape||'broad';
    const aspect=clamp(unit(style.aspect,18),.03,1);
    const angle=(style.angle??30)*Math.PI/180;
    return {
      a:Math.cos(angle),b:Math.sin(angle),
      k:shape==='round'?1:shape==='brush' ? .52+.48*aspect : aspect,
      r:clamp(style.width??95,5,260)/2,
      square:shape==='broad',brush:shape==='brush'
    }
  }
  function setNib(ctx,{a,b,k},color){
    ctx.fillStyle=color;
    ctx.transform(a,b,-b*k,a*k,0,0)
  }
  function stamp(path,x,y,r,square){
    if(square)path.rect(x-r,y-r,2*r,2*r);
    else{path.moveTo(x+r,y);path.arc(x,y,r,0,tau);path.closePath()}
  }
  function tip(ctx,x,y,style,pressure=1,color=ink){
    const n=nib(style),path=new Path2D();
    stamp(path,0,0,n.r*clamp(pressure,0,1),n.square);
    ctx.save();ctx.translate(x,y);setNib(ctx,n,color);ctx.fill(path);ctx.restore()
  }

  // The pressure response blends constant width with either pen force or
  // speed. Measure velocity over a local arc, independent of event rate.
  function dynamics(stroke,n){
    const {points,style}=stroke,m=points.length;
    const d=new Float64Array(m),force=new Float64Array(m);
    const gain=unit(style.pressure,80),mix=unit(style.response,75);
    const pen=style.mode==='pen'&&stroke.pen;
    const speed=style.mode==='speed'||(style.mode==='pen'&&!stroke.pen);
    for(let i=1;i<m;i++){
      const p=points[i],q=points[i-1];
      d[i]=d[i-1]+Math.hypot(p[0]-q[0],p[1]-q[1])
    }
    const total=d[m-1],taper=unit(style.taper,0);
    const fade=Math.min(total*.48,(n.brush?2.4:0)*n.r+Math.min(total*.48,5*n.r)*taper);
    let start=0,end=0;
    for(let i=0;i<m;i++){
      let input=1;
      if(pen)input=clamp(points[i][2]??1,0,1);
      else if(speed){
        while(start+1<i&&d[start+1]<d[i]-24)start++;
        while(end+1<m&&d[end]<d[i]+24)end++;
        const dt=points[end][3]-points[start][3];
        const v=dt>0?(d[end]-d[start])/dt:0;
        input=.12+.88/(1+(v/1.55)**1.45)
      }
      force[i]=gain*(1-mix+mix*input)
    }
    // A small force filter preserves deliberate width changes while
    // suppressing sensor noise. Retain constant pressure exactly.
    if((speed||pen)&&mix&&m>2){
      const filtered=force.slice();
      for(let i=1;i<m-1;i++)filtered[i]=(force[i-1]+2*force[i]+force[i+1])/4;
      force.set(filtered)
    }
    function envelope(at){
      if(!fade||total<1)return 1;
      return Math.sin(Math.PI/2*clamp(Math.min(at,total-at)/fade,0,1))
    }
    return {d,force,envelope}
  }
  function pressure(stroke,index=stroke.points.length-1){
    if(!stroke.points.length)return 0;
    const i=clamp(Math.round(index),0,stroke.points.length-1);
    const {d,force,envelope}=dynamics(stroke,nib(stroke.style));
    return force[i]*envelope(d[i])
  }

  function samples(stroke,n){
    const {points,style}=stroke;
    const {d,force,envelope}=dynamics(stroke,n);
    const result=[];
    const blur=unit(style.smooth,35);
    // Insert points on sparse segments before tapering, so a two-event
    // stroke has a full body even if its two endpoints are both sharp.
    function put(x,y,p,t){
      result.push({x,y,r:Math.max(.001,n.r*p*envelope(t)),t})
    }
    put(points[0][0],points[0][1],force[0],0);
    for(let i=1;i<points.length;i++){
      const [x,y]=points[i-1],q=points[i],length=d[i]-d[i-1];
      const parts=Math.min(512,Math.max(1,Math.ceil(length/5)));
      const mid=d[d.length-1]/2;
      if(d[i-1]<mid&&mid<d[i]&&parts===1){
        const f=(mid-d[i-1])/length;
        put(x+f*(q[0]-x),y+f*(q[1]-y),force[i-1]+f*(force[i]-force[i-1]),mid)
      }
      for(let j=1;j<=parts;j++){
        const t=j/parts;
        put(x+t*(q[0]-x),y+t*(q[1]-y),force[i-1]+t*(force[i]-force[i-1]),d[i-1]+length*t)
      }
    }
    // Bidirectional smoothing by arc length avoids lag. Keep pen-down and
    // pen-up positions anchored, including very short flicks.
    if(blur>0&&result.length>2){
      const last=result.length-1,window=1.5+blur*blur*43;
      const fx=new Float64Array(last),fy=new Float64Array(last);
      fx[0]=result[0].x;fy[0]=result[0].y;
      for(let i=1;i<last;i++){
        const q=result[i],a=Math.exp((result[i-1].t-q.t)/window);
        fx[i]=q.x+a*(fx[i-1]-q.x);fy[i]=q.y+a*(fy[i-1]-q.y)
      }
      let x=result[last].x,y=result[last].y;
      for(let i=last-1;i>0;i--){
        const q=result[i],a=Math.exp((q.t-result[i+1].t)/window);
        x=q.x+a*(x-q.x);y=q.y+a*(y-q.y);
        const mix=clamp(Math.min(q.t,result[last].t-q.t)/window,0,1);
        q.x+=mix*((fx[i]+x)/2-q.x);q.y+=mix*((fy[i]+y)/2-q.y)
      }
    }
    for(const q of result){
      const {x,y}=q;
      q.x=n.a*x+n.b*y;q.y=(n.a*y-n.b*x)/n.k
    }
    return result
  }

  // The continuous sweep between two square footprints is their convex
  // hull. Build a consistently wound contour even for reversing directions.
  function squareSweep(path,p,q){
    const corners=[];
    for(const {x,y,r} of [p,q])corners.push([x-r,y-r],[x+r,y-r],[x+r,y+r],[x-r,y+r]);
    corners.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
    const hull=[];
    function add(v,min){
      while(hull.length>min){
        const a=hull[hull.length-2],b=hull[hull.length-1];
        if((b[0]-a[0])*(v[1]-a[1])-(b[1]-a[1])*(v[0]-a[0])>0)break;
        hull.pop()
      }
      hull.push(v)
    }
    for(const v of corners)add(v,1);
    const k=hull.length;
    for(let i=corners.length-2;i>=0;i--)add(corners[i],k);
    path.moveTo(hull[0][0],hull[0][1]);
    for(let i=1;i<hull.length-1;i++)path.lineTo(hull[i][0],hull[i][1]);
    path.closePath()
  }
  // Two circular arcs joined by their external tangents are the exact
  // envelope of a linearly changing circular nib along a straight segment.
  function ellipseSweep(path,p,q){
    const x=q.x-p.x,y=q.y-p.y,len=Math.hypot(x,y);
    if(len<=Math.abs(q.r-p.r)){
      const larger=p.r>q.r?p:q;stamp(path,larger.x,larger.y,larger.r,false);return
    }
    const a=Math.atan2(y,x),b=Math.acos((p.r-q.r)/len);
    path.moveTo(p.x+p.r*Math.cos(a+b),p.y+p.r*Math.sin(a+b));
    path.arc(p.x,p.y,p.r,a+b,a+tau-b);
    path.arc(q.x,q.y,q.r,a-b,a+b);
    path.closePath()
  }
  function render(ctx,stroke,color=ink){
    if(!stroke?.points?.length)return;
    const n=nib(stroke.style),points=samples(stroke,n),path=new Path2D();
    const sweep=n.square?squareSweep:ellipseSweep;
    if(points.length===1)stamp(path,points[0].x,points[0].y,points[0].r,n.square);
    for(let i=1;i<points.length;i++)sweep(path,points[i-1],points[i]);
    ctx.save();
    if(stroke.erase)ctx.globalCompositeOperation='destination-out';
    setNib(ctx,n,color);
    // One fill prevents seams and overlapping dabs from darkening the stroke.
    ctx.fill(path,'nonzero');ctx.restore()
  }
  window.GFMNib=Object.freeze({render,tip,pressure})
})();
