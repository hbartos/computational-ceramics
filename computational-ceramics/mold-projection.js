// Parallel projection of mold meshes. A depth buffer suppresses hidden feature lines.
const MoldProjection = (() => {
  const topology = new WeakMap();
  function geometryData(g) {
    if (topology.has(g)) return topology.get(g);
    const vertices = [], faces = [], edges = new Map(), lookup = new Map();
    const p = g.attributes.position, index = g.index;
    function vertex(i) {
      const j = index ? index.getX(i) : i;
      const v = new THREE.Vector3().fromBufferAttribute(p,j);
      const key = [v.x,v.y,v.z].map(v=>Math.round(v*1e4)).join(',');
      if (!lookup.has(key)) { lookup.set(key, vertices.length); vertices.push(v); }
      return lookup.get(key);
    }
    for (let i=0, n=index?index.count:p.count; i<n; i+=3) {
      const ids = [vertex(i),vertex(i+1),vertex(i+2)];
      const [a,b,c] = ids.map(j=>vertices[j]);
      const normal = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
      if (!normal.lengthSq()) continue;
      faces.push(ids);
      for (let j=0;j<3;j++) {
        const a=ids[j], b=ids[(j+1)%3], key=a<b?a+','+b:b+','+a;
        const edge=edges.get(key);
        if (edge) edge.other=normal;
        else edges.set(key,{a,b,normal});
      }
    }
    const data={vertices,faces,edges:[...edges.values()]};topology.set(g,data);return data;
  }

  function draw(canvas,items,direction,{cut=Infinity,lines=[],target=null,frameHeight=null}={}) {
    const ctx=canvas.getContext('2d');if(!ctx||!items.length)return;
    const W=canvas.width,H=canvas.height,depth=new Float32Array(W*H).fill(-Infinity);
    const normal=direction.clone().normalize();
    const right=new THREE.Vector3(normal.z,0,-normal.x);
    if(right.lengthSq()<1e-10)right.set(1,0,0);right.normalize();
    const up=normal.clone().cross(right);
    const origin=new THREE.Vector3();
    const raw=v=>[v.dot(right),-v.dot(up),v.dot(normal),v.y];
    let xlo=Infinity,xhi=-Infinity,ylo=Infinity,yhi=-Infinity;
    const projected=items.map(item=>{
      const data=geometryData(item.geometry),offset=item.offset||origin;
      const points=data.vertices.map(v=>{
        const q=raw(v.clone().add(offset));xlo=Math.min(xlo,q[0]);xhi=Math.max(xhi,q[0]);
        ylo=Math.min(ylo,q[1]);yhi=Math.max(yhi,q[1]);return q;
      });
      return {data,points,ink:item.ink||'#242d31',cap:!!item.cap};
    });
    const scale=frameHeight?H/frameHeight:Math.min(W*.84/(xhi-xlo||1),H*.78/(yhi-ylo||1));
    const center=target?raw(target):[(xlo+xhi)/2,(ylo+yhi)/2];
    function screen(q){return [(q[0]-center[0])*scale+W/2,(q[1]-center[1])*scale+H/2,q[2]*scale,q[3]];}
    function crossCut(a,b){const t=(cut-a[3])/(b[3]-a[3]);return a.map((v,i)=>v+t*(b[i]-v));}
    function fill(a,b,c){
      const bx=b[0]-a[0],by=b[1]-a[1],cx=c[0]-a[0],cy=c[1]-a[1],det=bx*cy-by*cx;
      if(Math.abs(det)<1e-6)return;
      const x0=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0]))),x1=Math.min(W-1,Math.ceil(Math.max(a[0],b[0],c[0])));
      const y0=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1]))),y1=Math.min(H-1,Math.ceil(Math.max(a[1],b[1],c[1])));
      for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
        const dx=x+.5-a[0],dy=y+.5-a[1],u=(dx*cy-dy*cx)/det,v=(bx*dy-by*dx)/det;
        if(u<0||v<0||u+v>1)continue;
        const i=y*W+x,z=a[2]+u*(b[2]-a[2])+v*(c[2]-a[2]);if(z>depth[i])depth[i]=z;
      }
    }
    for(const item of projected){
      item.points=item.points.map(screen);
      for(const ids of item.data.faces){
        const pts=ids.map(i=>item.points[i]);
        if(item.cap||pts.every(q=>q[3]<=cut)){fill(...pts);continue;}
        if(pts.every(q=>q[3]>cut))continue;
        const ring=[];
        for(let i=0;i<3;i++){const a=pts[i],b=pts[(i+1)%3];if(a[3]<=cut)ring.push(a);if((a[3]<=cut)!==(b[3]<=cut))ring.push(crossCut(a,b));}
        for(let i=2;i<ring.length;i++)fill(ring[0],ring[i-1],ring[i]);
      }
    }
    ctx.clearRect(0,0,W,H);ctx.lineWidth=Math.max(1,W/540);ctx.lineJoin=ctx.lineCap='round';
    function visibleLine(a,b){
      const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],steps=Math.max(1,Math.ceil(Math.hypot(dx,dy)));
      let drawing=false;
      for(let n=0;n<=steps;n++){
        const t=n/steps,x=a[0]+t*dx,y=a[1]+t*dy,ix=Math.floor(x),iy=Math.floor(y);
        const visible=ix>=0&&iy>=0&&ix<W&&iy<H&&a[2]+t*dz>=depth[iy*W+ix]-1.5;
        if(visible){if(!drawing)ctx.moveTo(x,y);else ctx.lineTo(x,y);}
        drawing=visible;
      }
    }
    for(const {data,points,ink,cap} of projected){
      if(cap)continue;
      ctx.strokeStyle=ink;ctx.beginPath();
      for(const edge of data.edges){
        if(edge.other && edge.normal.dot(edge.other)>.92 && (edge.normal.dot(normal)>0)===(edge.other.dot(normal)>0))continue;
        let a=points[edge.a],b=points[edge.b];
        if(a[3]>cut&&b[3]>cut)continue;
        if(a[3]>cut)a=crossCut(a,b);else if(b[3]>cut)b=crossCut(b,a);
        visibleLine(a,b);
      }
      ctx.stroke();
    }
    for(const group of lines){
      ctx.strokeStyle=group.color;ctx.lineWidth=group.width||1;ctx.beginPath();
      for(const [a,b] of group.segments)visibleLine(screen(raw(a)),screen(raw(b)));
      ctx.stroke();
    }
  }
  return {draw};
})();
