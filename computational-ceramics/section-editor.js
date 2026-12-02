window.addEventListener('load',()=>{
  if(!window.labReady)return;
  const body=document.body,host=document.createElement('section');host.id='sectorBench';
  document.querySelector('#body').append(host);
  const tau=Math.PI*2,fmt=n=>Number(n.toFixed(1)),limit=(n,a,b)=>Math.min(b,Math.max(a,n));
  let selected=0,knot=2,placing=false,shaded=false,profile3D=false,rotation=.65,tilt=.33;
  let material="wire";
  let drag=null,scale=1,animation=0,progress=1,observedView='',pending=false;
  const stateOf=()=>state.form.symmetry;
  const mode=()=>stateOf()?.mode||'native';
  const special=()=>['mirror','petal'].includes(mode());
  const petal=()=>mode()==='petal';
  const span=()=>petal()?tau/stateOf().repeat:Math.PI;
  const stations=()=>stateOf()[mode()];
  const station=()=>stations()[selected],point=()=>station().points[knot];
  const maxU=()=>petal()&&stateOf().paired ? .5 : 1;
  const at=(v,angle)=>{const f=state.form,row=formRow(v,f);return vesselRadius(f,row,v,angle+row.twist,ridgeH(v,f.ridges));};
  const path=ps=>ps.map((p,i)=>(i?'L':'M')+p.map(n=>n.toFixed(2)).join(' ')).join('');
  const seq=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n));
  const poly=(pts,cls,extra='')=>'<path class="'+cls+'" d="'+path(pts)+'" '+extra+'/>';
  const is3D=()=>body.dataset.studioView==='model'||profile3D;
  const degrees=u=>fmt(u*span()*180/Math.PI);
  const nativeLabel=()=>{const f=state.form,c=f.cross;return f.mode==='section'||c.ellip||c.poly||c.superexp!==2||c.leanX||c.leanY||(f.ridges.depth&&f.ridges.dir!=='horizontal')?'Preset section':'Radial';};
  function picker(){
    const current=mode(),native=nativeLabel(),opts=[['radial','Radial'],['mirror','Mirror plane'],['petal','Repeating petal']];
    if(native!=='Radial')opts.unshift(['native',native]);
    const val=current==='native'&&native==='Radial'?'radial':current;
    return '<label class="neutral-select sector-mode">Symmetry<select aria-label="Form symmetry">'+opts.map(([k,v])=>'<option value="'+k+'" '+(k===val?'selected':'')+'>'+v+'</option>').join('')+'</select></label>';
  }
  function changeMode(newMode){
    const f=state.form;f.symmetry??=FormSections.defaults();f.symmetry.mode=newMode;
    selected=0;knot=2;shaded=false;placing=false;stop();scheduleBase(false);buildFormTab();pushHistory();sync();
  }
  function attach(container){
    if(!container)return;
    let div=container.querySelector(':scope > .section-launcher');
    if(!div){div=document.createElement('div');div.className='section-launcher';container.prepend(div);}
    const html=picker()+(special()?'<button type="button" data-reopen>Edit section profiles</button>':'');
    if(div.dataset.last===html)return;div.dataset.last=html;div.innerHTML=html;
    div.querySelector('select').onchange=e=>changeMode(e.target.value);
    if(div.querySelector('button'))div.querySelector('button').onclick=()=>{shaded=false;sync();};
  }
  function sync(){
    const view=body.dataset.studioView;
    if(view!==observedView){stop();shaded=false;placing=false;observedView=view;}
    const active=special()&&(view==='profile'||(view==='model'&&!shaded));
    body.classList.toggle('sector-open',active);body.classList.toggle('angular-form',special());host.hidden=!active;
    if(view==='profile')attach(document.querySelector('#drawingBench .form-controls')||document.querySelector('#page-form>div'));
    if(view==='model')attach(document.querySelector('#page-form>div'));
    if(active&&!drag&&!host.querySelector('[data-number]:focus'))render();
  }
  function queue(){if(pending)return;pending=true;queueMicrotask(()=>{pending=false;sync();});}
  // Workspace navigation, undo and project loading can replace either inspector.
  const viewObserver=new MutationObserver(queue);
  viewObserver.observe(body,{attributes:true,attributeFilter:['data-studio-view']});
  for(const id of ['drawingBench','page-form'])viewObserver.observe(document.getElementById(id),{childList:true});
  const oldSnapshot=applySnapshot;applySnapshot=function(s){oldSnapshot(s);queue();};
  const opt=(key,label,on)=>'<button type="button" data-do="'+key+'" aria-pressed="'+!!on+'">'+label+'</button>';
  function number(key,label,value,min,max,step,unit,disabled=false){
    return '<label class="d-value"><span>'+label+'</span><input type="number" aria-label="'+label+'" data-number="'+key+'" value="'+fmt(value)+'" min="'+min+'" max="'+max+'" step="'+step+'" '+(disabled?'disabled':'')+'><small>'+unit+'</small></label>';
  }
  function radiusRef(v){const f=state.form;return formRow(v,f).R0+ridgeH(v,f.ridges);}
  function name(i){const u=stations()[i].u;if(!petal()){if(u===0)return 'Front';if(u===.5)return 'Side';if(u===1)return 'Back';}return String(i+1);}
  function countControls(count){
    const step=(key,label,symbol,disabled)=>'<button type="button" data-do="'+key+'" aria-label="'+label+'" '+(disabled?'disabled':'')+'>'+symbol+'</button>';
    return '<div class="petal-count"><label for="petalCount">Petal count</label><div>'+step('fewer','Fewer petals','−',count<=2)+'<input id="petalCount" type="number" min="2" max="24" step="1" data-number="repeat" value="'+count+'">'+step('more','More petals','+',count>=24)+'</div></div>';
  }
  function viewControls(){
    const model=body.dataset.studioView==='model';
    return '<span class="petal-views" role="group" aria-label="View">'+
      (model?'':opt('elevation','Section',!is3D()))+opt('wire','Wire',is3D()&&material==='wire')+
      opt('clay','Clay',is3D()&&material==='clay')+(model?opt('shaded','Full model',false):'')+'</span>';
  }
  function render(){
    if(host.hidden)return;
    selected=limit(selected,0,stations().length-1);knot=limit(knot,0,station().points.length-1);
    const s=stateOf(),p=point(),list=stations();
    const fixedAngle=station().u===0||(!petal()&&station().u===1)||(petal()&&s.paired&&station().u===.5);
    host.innerHTML='<div class="sector-layout"><main><div class="sector-plates"><svg class="sector-plan" viewBox="0 0 300 300" role="group" aria-label="Top view of angular stations"></svg><div class="petal-render"><canvas class="petal-clay" width="760" height="760" aria-hidden="true" hidden></canvas><svg class="sector-profile" viewBox="0 0 380 380" role="group" aria-label="'+(is3D()?'Editable 3D sections':'Station elevation')+'"></svg></div></div><div class="sector-strip local-tabs">'+list.map((q,i)=>opt('station-'+i,name(i),i===selected)).join('')+"<button type='button' data-do='cycle' aria-label='Next station' title='Next station'>↻</button>"+viewControls()+(petal()?opt('repeat','Show repeat',animation!==0):'')+'</div></main><aside class="form-controls">'+picker()+
      '<section>'+number('height','Body height',state.form.height,12,220,.1,'mm')+number('twist','Twist',state.form.cross.twist||0,-540,540,.1,'°')+(petal()?countControls(s.repeat)+number('span','Slice angle',360/s.repeat,15,180,'any','°')+'<label class="sector-pair"><span>Mirror petal</span><input type="checkbox" aria-label="Mirror petal" '+(s.paired?'checked':'')+'></label>':'')+'</section>'+
      '<section>'+number('azimuth','Station angle',degrees(station().u),0,degrees(maxU()),'any','°',fixedAngle)+'<div class="local-tabs">'+opt('place',placing?'Click in slice':'Add station',placing)+'<button data-do="drop" '+(fixedAngle||list.length<=2?'disabled':'')+'>Remove station</button></div></section>'+
      '<section>'+number('radius','Anchor radius',radiusRef(p.v)*p.g,.1,1000,'any','mm')+number('level','Anchor height',p.v*state.form.height,0,state.form.height,'any','mm',knot===0||knot===station().points.length-1)+'<div class="local-tabs">'+opt('insert','Add anchor',false)+'<button data-do="erase" '+(knot===0||knot===station().points.length-1?'disabled':'')+'>Remove anchor</button></div></section></aside></div>';
    draw(); 
  }
  const vertices=()=>{const list=stations();return list.map((q,i)=>({i,u:q.u}));};
  function extent(){
    let max=1;for(const q of stations())for(let j=0;j<=32;j++)max=Math.max(max,at(j/32,q.u*span()));
    return max;
  }
  function plan(){
    const svg=host.querySelector('.sector-plan'),v=point().v,n=petal()?stateOf().repeat:2;
    const k=111/extent(),center=150,phase=-Math.PI/2,twist=v*(state.form.cross.twist||0)*Math.PI/180;
    const xy=(angle,r)=>[center+r*k*Math.cos(angle+phase+twist),center+r*k*Math.sin(angle+phase+twist)];
    let art='<circle class="sector-axis" cx="150" cy="150" r="115"/>';
    const width=tau/n;
    for(let i=0;i<n;i++){
      const arc=seq(52,t=>{const a=t*width+i*width;return xy(t*width+i*width*progress,at(v,a));});
      art+=poly([[150,150],...arc,[150,150]],i===0?'sector-wedge':'sector-ghost');
    }
    for(const {i,u} of vertices()){
      const a=u*span(),end=xy(a,at(v,a)),label=xy(a,at(v,a)+12/k),sel=i===selected;
      art+=poly([[150,150],end],sel?'sector-selected':'sector-ray');
      art+='<g role="button" tabindex="0" aria-label="Select station '+name(i)+'" data-ray="'+i+'"><circle cx="'+end[0]+'" cy="'+end[1]+'" r="10" fill="transparent"/><circle class="'+(sel?'sector-dot on':'sector-dot')+'" cx="'+end[0]+'" cy="'+end[1]+'" r="4.5"/><text x="'+label[0]+'" y="'+label[1]+'" text-anchor="middle">'+name(i)+'</text></g>';
    }
    svg.innerHTML=art;svg.classList.toggle('placing',placing);
  }
  function projection(v,a,r){
    if(!is3D())return [170+scale*r*Math.cos(a-station().u*span()),340-v*state.form.height*scale];
    const theta=a+v*(state.form.cross.twist||0)*Math.PI/180-rotation;
    return [190+scale*r*Math.cos(theta),198+(0.5-v)*state.form.height*scale*Math.cos(tilt)+scale*r*Math.sin(theta)*Math.sin(tilt)];
  }
  function profile(){
    if(!drag)scale=Math.min((is3D()?126:139)/extent(),(is3D()?246:289)/state.form.height);
    const svg=host.querySelector('.sector-profile'),v=point().v,s=stateOf(),width=span();
    let art='';
    const clay=host.querySelector('.petal-clay');
    clay.hidden=!(is3D()&&material==='clay');
    if(!clay.hidden){
      renderPetalClay(clay,{height:state.form.height,wall:state.form.wall,floor:innerFloor(state.form),count:petal()?s.repeat:2,angle:rotation,tilt,twist:(state.form.cross.twist||0)*Math.PI/180,scale,progress,radius:at});
    }else if(is3D()){
      const n=petal()?s.repeat:2,sector=tau/n;
      for(let i=0;i<n;i++){
        for(let j=0;j<=8;j++){
          const a=(i+j/8)*sector,shown=(i*progress+j/8)*sector;
          art+=poly(seq(36,h=>projection(h,shown,at(h,a))),'sector-mesh');
        }
        for(let j=0;j<=12;j++){const h=j/12;art+=poly(seq(18,t=>projection(h,(i*progress+t)*sector,at(h,(i+t)*sector))),'sector-mesh');}
      }
    }else{
      art+=poly([[170,32],[170,346]],'sector-axis');
      const face=station().u*width,opposite=face+Math.PI;
      for(const h of [0,1]){
        art+=poly([[170-at(h,opposite)*scale,340-h*state.form.height*scale],projection(h,face,at(h,face))],'sector-ghost');
      }
      if(petal()){
        for(const h of seq(16,t=>t)){
          art+=poly(seq(16,t=>projection(h,t*width,at(h,t*width))),'sector-mesh');
        }
      }
      art+=poly(seq(48,h=>[170-at(h,opposite)*scale,340-h*state.form.height*scale]),'sector-ghost');
      art+=poly(seq(48,h=>projection(h,station().u*width,at(h,station().u*width))),'sector-edge');
    }
    const order=vertices().filter(p=>p.i!==selected).concat([{i:selected,u:station().u}]);
    for(const {i,u} of order){
      if(!clay.hidden&&i!==selected)continue;
      const a=u*width,active=i===selected,pts=seq(48,h=>projection(h,a,at(h,a)));
      art+=poly(pts,active?'sector-selected':'sector-ray');
      if(!active)continue;
      station().points.forEach((p,j)=>{
        const [x,y]=projection(p.v,a,at(p.v,a));
        art+='<g data-knot="'+j+'" role="button" tabindex="0" aria-label="Section anchor '+(j+1)+'"><circle cx="'+x+'" cy="'+y+'" r="10" fill="transparent"/><circle class="sector-dot '+(j===knot?'on':'')+'" cx="'+x+'" cy="'+y+'" r="4.5"/></g>';
      });
    }
    svg.innerHTML=art;
  }
  function draw(){plan();profile();}
  function stop(){if(animation)cancelAnimationFrame(animation);animation=0;progress=1;}
  function repeat(){
    stop();if(matchMedia('(prefers-reduced-motion: reduce)').matches){draw();return;}
    let start;const frame=t=>{if(host.hidden||!petal()){stop();return;}start??=t;progress=Math.min(1,(t-start)/1100);progress=progress*(2-progress);draw();if(progress<1)animation=requestAnimationFrame(frame);else animation=0;};
    animation=requestAnimationFrame(frame);
  }
  function edit(done=true){scheduleBase(!done);if(done){pushHistory();render();}else draw();}
  function pick(i){selected=i;knot=limit(knot,0,station().points.length-1);placing=false;render();}
  function pointAt(e,svg){return new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());}
  function angleAt(p){const twist=point().v*(state.form.cross.twist||0)*Math.PI/180;
    const t=(Math.atan2(p.y-150,p.x-150)+Math.PI/2-twist)/tau;
    const turn=t-Math.floor(t);if(!petal())return 2*Math.min(turn,1-turn);
    const fraction=turn*stateOf().repeat,u=fraction-Math.floor(fraction);return stateOf().paired?Math.min(u,1-u):u;
  }
  function place(u){
    const list=stations();if(list.length>=24)return;
    if(list.some(q=>Math.abs(q.u-u)<.012)||u<.012||maxU()-u<.012)return;
    const heights=[...new Set(list.flatMap(q=>q.points.map(p=>p.v)))].sort((a,b)=>a-b);
    const knots=heights.length<=32?heights:seq(20,t=>t);
    const q={u,points:knots.map(v=>({v,g:FormSections.factor(stateOf(),u*span(),v)}))};
    list.push(q);list.sort((a,b)=>a.u-b.u);selected=list.indexOf(q);placing=false;edit();
  }
  function moveAngle(u){
    const list=stations(),s=station();
    if(!selected||(selected===list.length-1&&(!petal()||stateOf().paired)))return;
    s.u=limit(u,list[selected-1].u+.006,(list[selected+1]?.u??1)-.006);
  }
  function setAnchor(r,h){
    const pts=station().points,p=point();
    if(knot&&knot<pts.length-1)p.v=limit(h/state.form.height,pts[knot-1].v+.004,pts[knot+1].v-.004);
    p.g=limit(r/Math.max(.1,radiusRef(p.v)),.12,2.5);
  }
  function updateField(e,final){
    if(e.target.matches('.sector-mode select')){changeMode(e.target.value);return;}
    const s=stateOf();if(e.target.type==='checkbox'){FormSections.pairing(s,e.target.checked);selected=0;edit();return;}
    const id=e.target.dataset.number,n=e.target.valueAsNumber;
    if(!id||!Number.isFinite(n)||!e.target.validity.valid){if(final)render();return;}
    if(id==='height')state.form.height=n;
    if(id==='twist')state.form.cross.twist=n;
    if(id==='repeat'||id==='span')s.repeat=limit(Math.round(id==='span'?360/n:n),2,24);
    if(id==='azimuth')moveAngle(n/degrees(1));
    if(id==='radius')setAnchor(n,point().v*state.form.height);
    if(id==='level')setAnchor(radiusRef(point().v)*point().g,n);
    if(final)edit();else {
      if(id==='repeat'||id==='span'){
        host.querySelector('[data-do=fewer]').disabled=s.repeat<=2;
        host.querySelector('[data-do=more]').disabled=s.repeat>=24;
        const other=id==='repeat'?'span':'repeat';
        host.querySelector('[data-number="'+other+'"]').value=other==='span'?fmt(360/s.repeat):s.repeat;
      }
      scheduleBase(true);pushHistory();draw();
    }
  }
  host.oninput=e=>{if(e.target.matches('[data-number]'))updateField(e,false);};
  host.onchange=e=>updateField(e,true);
  host.addEventListener('focusout',e=>{
    if(e.target.matches('[data-number]')&&host.contains(e.target)){
      scheduleBase(false);
      const id=e.target.dataset.number;
      if(id==='span')e.target.value=fmt(360/stateOf().repeat);
    }
  });
  host.onclick=e=>{
    const key=e.target.closest('[data-do]')?.dataset.do;if(!key)return;stop();
    if(key.startsWith('station-')){pick(+key.slice(8));return;}
    if(key==='cycle'){pick((selected+1)%stations().length);return;}
    if(key==='elevation'){profile3D=false;render();return;}
    if(key==='wire'||key==='clay'){profile3D=true;material=key;render();return;}
    if(key==='more'||key==='fewer'){
      const s=stateOf();s.repeat=limit(s.repeat+(key==='more'?1:-1),2,24);edit();
      const button=host.querySelector('[data-do="'+key+'"]');(button.disabled?host.querySelector('#petalCount'):button).focus();return;
    }
    if(key==='shaded'){shaded=true;sync();requestAnimationFrame(onResize);return;}
    if(key==='repeat'){repeat();return;}
    if(key==='place'){placing=!placing;render();return;}
    if(key==='drop'){stations().splice(selected,1);selected--;edit();return;}
    const pts=station().points;
    if(key==='insert'&&pts.length<32){const i=Math.min(knot,pts.length-2),v=(pts[i].v+pts[i+1].v)/2;if(pts[i+1].v-pts[i].v<.012)return;
      pts.splice(i+1,0,{v,g:FormSections.gain(station(),v)});knot=i+1;edit();}
    if(key==='erase'&&knot>0&&knot<pts.length-1){pts.splice(knot,1);knot--;edit();}
  };
  host.onpointerdown=e=>{
    const svg=e.target.closest('svg');if(!svg||e.button!==0||drag)return;
    const p=pointAt(e,svg),ray=e.target.closest('[data-ray]'),handle=e.target.closest('[data-knot]');
    stop();let kind;
    if(svg.classList.contains('sector-plan')){
      if(placing){place(angleAt(p));return;}
      if(!ray)return;selected=+ray.dataset.ray;knot=limit(knot,0,station().points.length-1);kind='angle';
    }else if(handle){knot=+handle.dataset.knot;kind='point';}
    else if(is3D())kind='orbit';else return;
    e.preventDefault();const pt=point();
    drag={kind,svg,id:e.pointerId,start:p,r:pt.g*radiusRef(pt.v),h:pt.v*state.form.height,
      az:rotation,tilt,u:station().u,g:pt.g,v:pt.v,moved:false};svg.setPointerCapture(e.pointerId);draw();
  };
  host.onpointermove=e=>{
    const d=drag;if(!d||d.id!==e.pointerId)return;const p=pointAt(e,d.svg),dx=p.x-d.start.x,dy=p.y-d.start.y;
    if(!d.moved&&Math.hypot(dx,dy)<1)return;d.moved=true;
    if(d.kind==='orbit'){rotation=d.az-dx*.012;tilt=limit(d.tilt+dy*.008,-.9,.9);draw();return;}
    if(d.kind==='angle')moveAngle(angleAt(p));
    else if(is3D()){
      // Solve the two projected radius/height vectors, including the helical path of a twisted station.
      const a=station().u*span(),v=d.h/state.form.height,base=projection(v,a,d.r);
      const radial=projection(v,a,d.r+1),vertical=projection(v+1/state.form.height,a,d.r);
      const rx=radial[0]-base[0],ry=radial[1]-base[1],vx=vertical[0]-base[0],vy=vertical[1]-base[1],det=rx*vy-vx*ry;
      if(Math.abs(det)>.025*scale*scale)setAnchor(d.r+(dx*vy-dy*vx)/det,d.h+(rx*dy-ry*dx)/det);
      else setAnchor(d.r+dx/scale,d.h-dy/scale);
    }else setAnchor(d.r+dx/scale,d.h-dy/scale);
    const show={azimuth:degrees(station().u),radius:point().g*radiusRef(point().v),level:point().v*state.form.height};
    for(const [key,n] of Object.entries(show))host.querySelector('[data-number="'+key+'"]').value=fmt(n);
    edit(false);
  };
  function finish(e,cancel){
    if(!drag||drag.id!==e.pointerId)return;
    const d=drag;drag=null;
    if(cancel){station().u=d.u;Object.assign(point(),{g:d.g,v:d.v});}
    if(d.moved&&d.kind!=='orbit'){scheduleBase(false);if(!cancel)pushHistory();}render();
  }
  host.onpointerup=e=>finish(e,false);host.onpointercancel=e=>finish(e,true);
  host.onkeydown=e=>{
    if(e.target.matches('[data-number]')&&e.key==='Enter'){e.preventDefault();e.target.blur();return;}
    if(e.key==='Escape'&&placing){placing=false;render();return;}
    if(!['Enter',' '].includes(e.key))return;
    const t=e.target;if(t.dataset.ray!=null){e.preventDefault();pick(+t.dataset.ray);}
    else if(t.dataset.knot!=null){e.preventDefault();knot=+t.dataset.knot;render();host.querySelector('[data-number=radius]').focus();}
  };
  document.addEventListener('form-section-update',queue);
  sync();
});
