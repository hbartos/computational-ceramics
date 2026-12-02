// Draw the angular editor's open vessel in its orthographic editing coordinates.
function renderPetalClay(canvas, model) {
  const ctx=canvas.getContext('2d');
  const {height,wall,floor,count,angle,tilt,twist,scale,progress,radius}=model;
  const sin=Math.sin(tilt),cos=Math.cos(tilt),sector=2*Math.PI/count;
  const cols=Math.max(10,Math.ceil(96/count)),rows=24,faces=[];
  function vertex(v,a,r) {
    const az=a+v*twist-angle, x=r*Math.cos(az), z=r*Math.sin(az), y=(v-.5)*height;
    return {x:190+scale*x,y:198+scale*(z*sin-y*cos),z:y*sin+z*cos};
  }
  function face(a,b,c,d,inside=false) {
    // A face normal in camera space gives diffuse light from the upper left.
    const ux=(b.x-a.x)/scale,uy=(b.y-a.y)/scale,uz=b.z-a.z;
    const vx=(c.x-a.x)/scale,vy=(c.y-a.y)/scale,vz=c.z-a.z;
    let nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;
    if(nz<0){nx=-nx;ny=-ny;nz=-nz;}
    const len=Math.hypot(nx,ny,nz)||1;
    const light=Math.max(0,(-.45*nx-.65*ny+.61*nz)/len);
    const tone=(inside?.55:.66)+light*(inside?.30:.34);
    faces.push({p:[a,b,c,d],z:(a.z+b.z+c.z+d.z)/4,color:'rgb('+[214,202,183].map(x=>Math.round(x*tone)).join(',')+')'});
  }
  // Build each sector independently so the same material follows the repeat animation.
  for(let i=0;i<count;i++){
    let prevOuter,prevInner;
    for(let row=0;row<=rows;row++){
      const v=row/rows,iv=floor/height+(1-floor/height)*v;
      const outer=[],inner=[];
      for(let j=0;j<=cols;j++){
        const a=(i+j/cols)*sector,shown=(i*progress+j/cols)*sector;
        const r=radius(iv,a);
        outer.push(vertex(v,shown,radius(v,a)));
        inner.push(vertex(iv,shown,Math.max(.12*r,r-wall)));
        if(!j)continue;
        if(row){
          face(prevOuter[j-1],prevOuter[j],outer[j],outer[j-1]);
          face(prevInner[j],prevInner[j-1],inner[j-1],inner[j],true);
        }else{
          const foot=vertex(0,shown,0),bottom=vertex(iv,shown,0);
          face(foot,outer[j],outer[j-1],foot);
          face(bottom,inner[j-1],inner[j],bottom,true);
        }
        if(row===rows)face(outer[j-1],outer[j],inner[j],inner[j-1]);
      }
      prevOuter=outer;prevInner=inner;
    }
  }
  faces.sort((a,b)=>a.z-b.z);
  ctx.setTransform(canvas.width/380,0,0,canvas.height/380,0,0);
  ctx.clearRect(0,0,380,380);ctx.lineWidth=.45;ctx.lineJoin='round';
  for(const {p,color} of faces){
    ctx.beginPath();ctx.moveTo(p[0].x,p[0].y);
    for(let j=1;j<4;j++)ctx.lineTo(p[j].x,p[j].y);
    ctx.closePath();ctx.fillStyle=ctx.strokeStyle=color;ctx.fill();ctx.stroke();
  }
}
