// A station is a longitudinal curve in the untwisted form. Its angular coordinate
// is a fraction of a half-turn (mirror) or of one complete sector (petal).
const FormSections=(()=>{
  const bound=(x,a,b)=>Math.max(a,Math.min(b,x));
  const mix=(x,y,t)=>x+(y-x)*t;
  const smooth=t=>t*t*(3-2*t);
  const defaultStation=(u,gain)=>({u,points:[0,.25,.5,.75,1].map(v=>({v,g:gain}))});
  function defaults(){return {mode:'native',repeat:5,paired:true,
    mirror:[defaultStation(0,1),defaultStation(.5,.73),defaultStation(1,1)],
    petal:[defaultStation(0,.72),defaultStation(.25,.91),defaultStation(.5,1.12)]};}
  function clean(raw){
    if(!raw||!['native','radial','mirror','petal'].includes(raw.mode))return null;
    const s=defaults();s.mode=raw.mode;s.repeat=bound(Math.round(Number(raw.repeat)||5),2,24);s.paired=raw.paired!==false;
    for(const key of ['mirror','petal']){
      const max=key==='mirror'?1:s.paired ? .5 : 1;
      if(!Array.isArray(raw[key]))continue;
      const stations=[];
      for(const q of raw[key].slice(0,48)){
        if(!q||!Number.isFinite(q.u)||q.u<0||q.u>max||!Array.isArray(q.points))continue;
        const points=q.points.filter(p=>p&&Number.isFinite(p.v)&&Number.isFinite(p.g)&&p.v>=0&&p.v<=1).slice(0,32)
          .map(p=>({v:p.v,g:bound(p.g,.12,2.5)})).sort((a,b)=>a.v-b.v);
        if(points.length<2||points[0].v!==0||points.at(-1).v!==1||points.some((p,i)=>i&&p.v-points[i-1].v<.0001))continue;
        if(stations.every(p=>Math.abs(p.u-q.u)>.0001))stations.push({u:q.u,points});
      }
      stations.sort((a,b)=>a.u-b.u);
      if(stations.length>=2&&stations[0].u===0&&((key==='petal'&&!s.paired)?stations.at(-1).u<1:stations.at(-1).u===max))s[key]=stations;
    }
    return s;
  }
  function gain(station,v){
    const a=station.points;let j=1;while(j<a.length-1&&a[j].v<v)j++;
    const p=a[j-1],q=a[j],span=q.v-p.v,t=bound((v-p.v)/span,0,1);
    const slope=(l,r)=>(r.g-l.g)/(r.v-l.v),sec=slope(p,q);
    const tangent=(a,b)=>a*b<=0?0:2*a*b/(a+b);
    const m0=j>1?tangent(slope(a[j-2],p),sec):sec;
    const m1=j<a.length-1?tangent(sec,slope(q,a[j+1])):sec;
    return mix(p.g,q.g,smooth(t))+span*t*(1-t)*((1-t)*m0-t*m1);
  }
  function factor(s,angle,v){
    if(!s||!['mirror','petal'].includes(s.mode))return 1;
    const turn=angle/(2*Math.PI),phase=turn-Math.floor(turn);
    let u=phase*s.repeat;u-=Math.floor(u);
    if(s.mode==='mirror')u=2*Math.min(phase,1-phase);else if(s.paired)u=Math.min(u,1-u);
    const list=s[s.mode];let i=0;while(i<list.length-1&&list[i+1].u<=u)i++;
    const a=list[i],b=list[i+1]||list[0],end=list[i+1]?b.u:1;
    if(end<=a.u)return gain(a,v);
    return mix(gain(a,v),gain(b,v),smooth(bound((u-a.u)/(end-a.u),0,1)));
  }
  // Restore the reflected half as editable curves when the two sides are unlinked.
  function pairing(s,paired){
    if(s.paired===paired)return;
    if(paired){
      if(!s.petal.some(p=>Math.abs(p.u-.5)<1e-6)){
        const q=defaultStation(.5,1);q.points.forEach(p=>p.g=factor(s,Math.PI/s.repeat,p.v));s.petal.push(q);
      }
      s.petal=s.petal.filter(p=>p.u<=.5).sort((a,b)=>a.u-b.u);
    }else{
      const reflected=s.petal.filter(p=>p.u>0&&p.u<.5).map(p=>({u:1-p.u,points:p.points.map(q=>({...q}))}));
      s.petal.push(...reflected.reverse());
    }
    s.paired=paired;
  }
  return {defaults,clean,gain,factor,pairing};
})();
