// Coordinates are fractions of the local base radius. The outer band is the bearing surface.
const BaseSection = {
  shoulder: 0.85,
  crown: 0.70,
  underside(radiusFraction, depth) {
    return depth * Math.max(0, Math.min(1, (this.shoulder-radiusFraction)/(this.shoulder-this.crown)));
  },
  // Rim order determines winding, so the same surface serves the vessel and the mating plug.
  cap(count, rim, center, depth, triangle) {
    const ring=Array.from({length:count},(_,i)=>rim(i));
    let previous=ring;
    if(depth>0){
      for(const fraction of [this.shoulder,this.crown]){
        const next=ring.map(p=>[center[0]+(p[0]-center[0])*fraction,
          center[1]+this.underside(fraction,depth),center[2]+(p[2]-center[2])*fraction]);
        for(let i=0;i<count;i++){
          const j=(i+1)%count;
          triangle(previous[i],previous[j],next[j]);
          triangle(previous[i],next[j],next[i]);
        }
        previous=next;
      }
    }
    const apex=[center[0],center[1]+depth,center[2]];
    for(let i=0;i<count;i++)triangle(apex,previous[i],previous[(i+1)%count]);
  }
};
