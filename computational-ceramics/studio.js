// Keep placement and interior stencil settings with their editable project.
const oldWorkshopClean=wsClean;
wsClean=function(raw={}){
  const w=oldWorkshopClean(raw);
  for(const [k,d,lo,hi] of [['offsetX',0,-1,1],['offsetY',0,-1,1],['patternScale',1,.3,3],['innerStart',0,0,.97],['innerEnd',1,.03,1],['goreCount',8,3,24],['goreAngle',0,-180,180]]){
    w[k]=clamp(fin(raw[k],d),lo,hi);
  }
  w.innerEnd=Math.max(w.innerEnd,w.innerStart+.03);w.goreCount=Math.round(w.goreCount);
  w.placement=['Flat sheet','Inside'].includes(raw.placement)?raw.placement:'Outside';
  return w;
};

function gridDrawing(w){
  const s=tileSheet(w,false),scale=Math.min(618/s.W,372/s.H),x=(760-s.W*scale)/2,y=(490-s.H*scale)/2;
  return '<g transform="translate('+x+' '+y+') scale('+scale+')"><rect width="'+s.W+'" height="'+s.H+'" fill="transparent" stroke="#a7afa7" stroke-width="'+(.65/scale)+'"/><path fill="'+wsInk+'" fill-rule="evenodd" d="'+s.paths.map(wsDrawPath).join(' ')+'"/></g>';
}
wsDrawPattern=gridDrawing;

window.addEventListener('load',()=>{
  if(!window.labReady)return;
  const dock=document.createElement('div');dock.id='studioDock';document.querySelector('#body').append(dock);
  const menu=document.querySelector('.lab-workflow'),tools=document.querySelector('#labTooling');
  const tabs=document.createElement('nav');tabs.id='toolViews';tabs.setAttribute('aria-label','Workspace tools');
  document.querySelector('#rail').append(tabs);
  const definitions={
    Form:[['profile','Profile'],['base','Base & foot'],['capacity','Capacity'],['model','3D']],
    Pattern:[['motif','Tile editor'],['layers','Layers'],['relief','Surface']],
    Stencil:[['outside','Outside'],['inside','Inside'],['flat','Flat sheet']]
  };
  const main={Form:'profile',Pattern:'motif',Stencil:'outside'};
  let section='Form',view='profile',switching=false,drawCell=false;
  function navigation(){
    for(const b of menu.querySelectorAll('[data-section]')){
      const on=b.dataset.section===section;b.classList.toggle('active',on);b.setAttribute('aria-current',on?'page':'false');
    }
    tabs.innerHTML=definitions[section].map(([k,label])=>'<button data-view="'+k+'" aria-pressed="'+(view===k)+'">'+label+'</button>').join('');
    document.body.dataset.studioView=view;
  }
  menu.querySelectorAll('[data-lab-page]').forEach(b=>b.hidden=true);
  for(const label of Object.keys(main)){const b=document.createElement('button');b.className='lab-nav';b.textContent=label;b.dataset.section=label;b.onclick=()=>go(label,main[label]);menu.insertBefore(b,tools);}
  tabs.onclick=e=>{const b=e.target.closest('[data-view]');if(b)go(section,b.dataset.view);};
  const nativePage=labSetPage,oldOpen=wsOpen,oldSwitch=wsSwitch;
  function detach(){if(wsDialog){wsStop();wsDragging=false;wsDialog.remove();wsDialog=null;studioSync();}dock.replaceChildren();}
  function go(group,key){
    if(switching)return;switching=true;
    try{
      detach();section=group;view=key;main[group]=key;navigation();
      const native={profile:'shape',base:'shape',capacity:'measure',model:'shape',layers:'pattern',motif:'pattern',relief:'surface',outside:'export',inside:'export',flat:'export'}[key];
      nativePage(native);const embedded=['base','capacity','motif','outside','inside','flat'].includes(key);
      document.body.classList.toggle('dock-open',embedded);
      if(['layers','model'].includes(key))document.querySelector('#drawingViews [data-action=native]')?.click();
      if(key==='profile')document.querySelector('#drawingViews [data-action=drawing]')?.click();
      if(key==='inside'){wsState().placement='Inside';insideEditor(dock);}
      else if(embedded){
        if(key==='outside')wsState().placement='Outside';
        if(key==='flat'){wsState().placement='Flat sheet';proofSource='flat';}
        oldOpen({base:'Form',capacity:'Capacity',motif:'Pattern',outside:'Wrap',flat:'Cut proof'}[key]);
      }
      requestAnimationFrame(onResize);
    }finally{switching=false;}
  }
  wsOpen=mode=>{const m={Pattern:['Pattern','motif'],Form:['Form','base'],Capacity:['Form','capacity'],Wrap:['Stencil','outside'],'Cut proof':['Stencil','flat']}[mode];if(m)go(...m);};
  wsSwitch=function(mode){if(switching){oldSwitch(mode);return;}
    if(mode==='Cut proof'&&view==='outside'){oldSwitch(mode);return;}
    if(mode==='Wrap'&&view==='outside'){oldSwitch(mode);return;}
    wsOpen(mode);
  };
  wsClose=function(){go(section,section==='Form'?'profile':section==='Pattern'?'layers':'outside');};
  labSetPage=function(k){const m={shape:['Form','profile'],measure:['Form','capacity'],pattern:['Pattern','layers'],surface:['Pattern','relief'],export:['Stencil','outside']}[k];if(m)go(...m);};
  const loadSnapshot=applySnapshot;applySnapshot=function(s){loadSnapshot(s);if(view==='inside')insideEditor(dock);else if(wsDialog)wsFrame();};
  const frame=wsFrame;
  wsFrame=function(){frame();enhanceWorkshop();};
  function enhanceWorkshop(){
    if(!wsDialog)return;
    const w=wsState(),shell=wsDialog.querySelector('.ws-body'),side=shell.querySelector('main aside,.tile-specimen,.tile-desk aside');
    if(wsMode==='Form'){
      baseDetail(shell);
      bindBaseDimensions(shell);
      for(const field of shell.querySelectorAll('aside input[type=number][data-key]')){
        field.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();field.blur();}};
        field.onblur=()=>{
          if(field.isConnected&&field.value!==field.defaultValue)wsChange(field.dataset.key,field.value);
        };
      }
      const nodeGroup=[...shell.querySelectorAll('aside section')].find(s=>s.querySelector('h3')?.textContent==='Profile nodes');nodeGroup?.remove();
    }
    if(wsMode==='Cut proof'){
      const redundant=shell.querySelector('[data-proof=flat]')?.closest('section');
      redundant?.remove();const spec=proofSheet(w,proofSource);
      const label=shell.querySelector('.ws-plate-title');if(label){label.className='proof-size';label.textContent=wsFmt(spec.W)+' × '+wsFmt(spec.H)+' mm';}
    }
    if(wsMode==='Pattern'){
      const sliders=['cols','rows','gap','ratio','rotation','corners','pitch','band'];
      for(const n of shell.querySelectorAll('aside input[type=number],.tile-values input[type=number]')){
        if(!sliders.includes(n.dataset.key||n.dataset.tfield))continue;
        const slider=document.createElement('input');slider.type='range';slider.min=n.min;slider.max=n.max;slider.step=n.step;slider.value=n.value;slider.className='compact-range';slider.setAttribute('aria-label',n.getAttribute('aria-label')+' slider');n.closest('label').after(slider);
        slider.oninput=()=>{n.value=slider.value;if(tileState().mode==='Cell grid'&&shell.querySelector('#wsPlot')){const trial={...w,[n.dataset.key]:+n.value};if(trial.cols*trial.rows*trial.repeatX*trial.repeatY<=4096)wsDialog.querySelector('#wsPlot').innerHTML=gridDrawing(trial);}};
        slider.onchange=()=>n.dispatchEvent(new Event('change',{bubbles:true}));
      }
      if(side&&tileState().mode==='Cell grid'){positionGrid(shell,side);const cell=shell.querySelector('#wsMaster');if(cell)inkCell(cell);}
      const link=shell.querySelector('.studio-link');if(side&&link)side.append(link);
    }
    if(wsMode==='Pattern'&&side){
      const repeat=Array.from(side.querySelectorAll('section')).find(s=>s.querySelector('h3')?.textContent==='Repeat');
      if(repeat){const fold=document.createElement('details');fold.className='placement-fields';fold.innerHTML='<summary>Repeat</summary>';repeat.querySelector('h3').remove();fold.append(...repeat.childNodes);repeat.replaceWith(fold);}
    }
    if(wsMode==='Wrap'){
      const link=shell.querySelector('.studio-link');if(side&&link)side.append(link);
      const proof=shell.querySelector('[data-studio-action=proof]');if(proof)proof.textContent='Cut proof';
    }
  }
  function bindBaseDimensions(shell){
    const plot=shell.querySelector('#wsPlot');if(!plot)return;
    const field=key=>shell.querySelector('input[data-key="'+key+'"]');
    let drag=null;
    function update(e){
      const d=drag,dx=e.clientX-d.startX,dy=e.clientY-d.startY;
      if(!d.moved&&Math.hypot(dx,dy)<3)return;
      d.moved=true;
      const local=new DOMPoint(e.clientX,e.clientY).matrixTransform(d.inverse);
      const delta=d.key==='base'?(local.x-d.start.x)*2*d.side: d.start.y-local.y;
      const next=Number(clamp(d.initial+delta/d.scale,+d.input.min,+d.input.max).toFixed(1));
      if(+d.input.value===next)return;
      wsSetBaseDimension(d.key,next);
      if(d.key==='base')buildBase('low');
      d.input.value=next;plot.innerHTML=wsSection(false).art;
    }
    plot.addEventListener('pointerdown',e=>{
      const target=e.target.closest('[data-dim]');
      if(!target||drag||e.button!==0)return;
      e.preventDefault();
      const key=target.dataset.dim,input=field(key),inverse=plot.getScreenCTM().inverse();
      const start=new DOMPoint(e.clientX,e.clientY).matrixTransform(inverse);
      drag={key,input,inverse,start,id:e.pointerId,scale:wsSection(false).scale,initial:+input.value,
        startX:e.clientX,startY:e.clientY,side:start.x<375?-1:1,moved:false};
      plot.setPointerCapture(e.pointerId);
    });
    plot.addEventListener('pointermove',e=>{if(drag?.id===e.pointerId)update(e);});
    function finish(e,cancel){
      if(drag?.id!==e.pointerId)return;
      if(!cancel)update(e);
      const d=drag;drag=null;
      if(!d.moved){if(!cancel){d.input.focus();d.input.select();}return;}
      if(cancel)wsSetBaseDimension(d.key,d.initial);
      wsRefreshGeometry();if(!cancel)pushHistory();wsFrame();
    }
    plot.addEventListener('pointerup',e=>finish(e,false));
    plot.addEventListener('pointercancel',e=>finish(e,true));
    plot.addEventListener('lostpointercapture',e=>finish(e,true));
    plot.addEventListener('keydown',e=>{
      const key=e.target.closest('[data-dim]')?.dataset.dim;if(!key)return;
      const input=field(key);
      if(e.key==='Enter'||e.key===' '){e.preventDefault();input.focus();input.select();return;}
      const direction={ArrowUp:1,ArrowRight:1,ArrowDown:-1,ArrowLeft:-1}[e.key];
      if(direction){e.preventDefault();wsChange(key,(+input.value+direction*(e.shiftKey?1:.1)).toFixed(1));wsDialog.querySelector('[data-dim="'+key+'"]').focus();}
    });
  }
  function baseDetail(shell){
    const sp=labFootSpec(),target=shell.querySelector('.ws-stage');if(!target||!sp)return;
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 460 123');svg.setAttribute('aria-label','Foot ring section with editable diameter, width and recess');svg.classList.add('base-detail');
    const scale=Math.min(175/wsBaseRadius(),32/sp.h,23/Math.max(.001,insetDepth())),cx=220,y=32;
    const points=wsFootProfile(sp);
    const left=points.map(([r,z])=>[cx-r*scale,y-z*scale]),right=points.slice().reverse().map(([r,z])=>[cx+r*scale,y-z*scale]);
    const inset=insetDepth(),peak=y-inset*scale;
    const crown=sp.inner*BaseSection.crown*scale,shoulder=sp.inner*BaseSection.shoulder*scale;
    const recess=inset?[[cx-shoulder,y],[cx-crown,peak],[cx+crown,peak],[cx+shoulder,y]]:[];
    const profile=[[45,15],[45,y],...left,...recess,...right,[395,y],[395,15]];
    const outer=sp.outer*scale,dimY=y+sp.h*scale+9;
    svg.innerHTML='<path fill="none" stroke="currentColor" stroke-width="1.5" d="'+tileLine(profile)+'"/>'+
      '<path d="M'+(cx-outer)+' '+dimY+'v8m0 -4h'+(outer*2)+'m0 -4v8" fill="none" stroke="#90998d"/><text text-anchor="middle" x="'+cx+'" y="'+(dimY+23)+'" data-edit="footDia">Ø '+wsFmt(2*sp.outer)+' mm</text>'+
      '<text text-anchor="end" x="395" y="15" data-edit="footWidth">'+wsFmt(sp.outer-sp.inner)+' mm wide</text><text x="12" y="115" data-edit="footHeight">Ring height '+wsFmt(sp.h)+' mm</text>';
    target.querySelector('.ws-metrics')?.before(svg);
  }
  function inkCell(svg){
    const toggle=document.createElement('button');toggle.textContent='Draw outline';toggle.setAttribute('aria-pressed',String(drawCell));svg.before(toggle);toggle.onclick=()=>{drawCell=!drawCell;wsFrame();};if(!drawCell)return;
    let points=null;const w=wsState();
    const point=e=>{const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());return [clamp(p.x,-1,1),clamp(p.y,-1,1)];};
    svg.onpointerdown=e=>{if(e.button!==0)return;points=[point(e)];svg.setPointerCapture(e.pointerId);};
    svg.onpointermove=e=>{if(!points)return;const q=point(e);if(dist(q,points.at(-1))<.012||points.length>=900)return;points.push(q);svg.innerHTML='<path fill="none" stroke="currentColor" stroke-width=".018" d="'+tileLine(points)+'"/>';};
    svg.onpointerup=()=>{if(!points)return;let p=tileReduce(points,.025);if(p.length>32)p=Array.from({length:32},(_,i)=>p[Math.round(i*(p.length-1)/31)]);if(p.length>2){w.points=p;w.tangents=p.map(()=>null);wsSelected=0;drawCell=false;pushHistory();}points=null;wsFrame();};svg.onpointercancel=()=>{points=null;wsFrame();};
  }
  function positionGrid(shell,side){
    const w=wsState(),plot=shell.querySelector('#wsPlot');if(!plot)return;
    const group=document.createElement('details');group.className='placement-fields';group.innerHTML='<summary>Placement</summary>'+[['offsetX','Offset X',-100,100,1,'%'],['offsetY','Offset Y',-100,100,1,'%'],['patternScale','Scale',30,300,1,'%']].map(([k,l,a,b,st,u])=>wsNumber(l,k,Math.round(100*w[k]),a,b,st,u).replace('data-key','data-place')).join('');
    side.append(group);group.onchange=e=>{const k=e.target.dataset.place;if(!k||!e.target.checkValidity())return;w[k]=+e.target.value/100;pushHistory();wsFrame();};
    const coords=e=>new DOMPoint(e.clientX,e.clientY).matrixTransform(plot.getScreenCTM().inverse());
    function handles(){const W=w.width*w.repeatX,H=w.height*w.repeatY,s=Math.min(618/W,372/H),x=380+w.offsetX*W*s,y=245+w.offsetY*H*s,d=Math.min(85,s*Math.min(W,H)*.25)*w.patternScale,a=w.rotation*Math.PI/180;
      plot.insertAdjacentHTML('beforeend','<g class="map-grips"><path fill="none" stroke="currentColor" stroke-dasharray="2 4" d="M'+x+' '+y+'l'+d*Math.cos(a)+' '+d*Math.sin(a)+'"/><circle data-h="move" cx="'+x+'" cy="'+y+'" r="5"><title>Move pattern</title></circle><circle data-h="scale" cx="'+(x+d*Math.cos(a))+'" cy="'+(y+d*Math.sin(a))+'" r="6"><title>Drag to scale and rotate cells</title></circle></g>');}
    handles();let start;
    plot.onpointerdown=e=>{if(e.button!==0)return;const p=coords(e);start={p,handle:e.target.dataset.h,x:w.offsetX,y:w.offsetY,scale:w.patternScale,rotation:w.rotation};plot.setPointerCapture(e.pointerId);};
    plot.onpointermove=e=>{if(!start)return;const p=coords(e),W=w.width*w.repeatX,H=w.height*w.repeatY,s=Math.min(618/W,372/H);
      if(start.handle==='scale'){const x=380+start.x*W*s,y=245+start.y*H*s;w.patternScale=clamp(start.scale*Math.hypot(p.x-x,p.y-y)/Math.max(1,Math.hypot(start.p.x-x,start.p.y-y)),.3,3);w.rotation=clamp(Math.round(Math.atan2(p.y-y,p.x-x)*180/Math.PI),-180,180);}
      else{w.offsetX=clamp(start.x+(p.x-start.p.x)/(W*s),-1,1);w.offsetY=clamp(start.y+(p.y-start.p.y)/(H*s),-1,1);}
      plot.innerHTML=gridDrawing(w);handles();};
    plot.onpointerup=plot.onpointercancel=()=>{if(start){start=null;pushHistory();wsFrame();}};
  }
  const exportMenu=document.querySelector('#exportMenu');
  for(const [label,action] of [['Contours · SVG',()=>{const svg=labContourSVG(labContourLevel);wsFile('pattern-contours.svg',svg,'image/svg+xml');}],['Contour settings',()=>aux('export','drawing')],['Mesh & files',()=>aux('export','native')],['Pattern analysis',()=>aux('measure','native')]]){
    const button=document.createElement('button');button.textContent=label;button.onclick=()=>{closeMenus();action();};exportMenu.append(button);
  }
  function aux(page,kind){detach();document.body.classList.remove('dock-open');section=page==='measure'?'Form':'Stencil';view='';navigation();nativePage(page);document.querySelector('#drawingViews [data-action='+kind+']')?.click();}
  go('Form','profile');
});

// The inner section follows the same radial wall offset and floor row as the mesh.
function cavityProfile(){
  const g=baseGeo,f=state.form,floor=Math.round(wsMeasure().floor/f.height*g.V);
  let deviation=0;const rows=[{r:0,y:floor*f.height/g.V,s:0}];
  for(let j=floor;j<=g.V;j++){
    const o=j*g.cols*3,rad=Math.hypot(g.basePos[o]-g.cx[j],g.basePos[o+2]-g.cz[j]);
    for(let i=0;i<g.R;i+=Math.max(1,Math.floor(g.R/24))){
      const k=o+i*3;
      deviation=Math.max(deviation,Math.abs(Math.hypot(g.basePos[k]-g.cx[j],g.basePos[k+2]-g.cz[j])-rad),Math.hypot(g.cx[j]-g.cx[floor],g.cz[j]-g.cz[floor]));
    }
    const r=Math.max(.12*rad,rad-f.wall),y=j*f.height/g.V,last=rows.at(-1);
    rows.push({r,y,s:last.s+Math.hypot(r-last.r,y-last.y)});
  }
  return {rows,length:rows.at(-1).s,deviation};
}
function interiorCut(w){
  const model=cavityProfile(),rows=model.rows,L=model.length;
  const sample=s=>{let l=0,h=rows.length-1;while(h-l>1){const m=(h+l)>>1;if(rows[m].s<s)l=m;else h=m;}const a=rows[l],b=rows[h],t=clamp((s-a.s)/(b.s-a.s||1),0,1);return {r:lerp(a.r,b.r,t),y:lerp(a.y,b.y,t)};};
  const lo=w.innerStart*L,hi=w.innerEnd*L,flat=hi<=rows[1].s+.001,n=flat?1:w.goreCount,turn=w.goreAngle*Math.PI/180;
  const sheet=proofSheet(w,'flat'),size=Math.min(sheet.W,sheet.H),patternAngle=tileState().angle*Math.PI/180;
  const source=sheet.paths.map(q=>integerPath(q.map(([x,y])=>rotatePt([(x-sheet.W/2)*2*L/size,(y-sheet.H/2)*2*L/size],patternAngle))));
  const packed=[],preview=[],outlines=[];let width=0,height=0,x=1,y=1,line=0,error=0,loose=0;
  const xy=(s,a)=>[s*Math.sin(a),s*Math.cos(a)];
  for(let i=0;i<n;i++){
    const mid=turn+i*TAU/n,beta=Math.PI/n;
    const ring=s=>Array.from({length:Math.max(12,Math.ceil(144/n))+1},(_,j,a)=>xy(s,mid-beta+2*beta*j/Math.max(12,Math.ceil(144/n))));
    const boundary=ring(hi),inner=lo>.001?ring(lo).reverse():[[0,0]];
    const domain=n===1?[integerPath(boundary.slice(0,-1)),...(lo>.001?[integerPath(inner.slice(0,-1))]:[])]:[integerPath([...boundary,...inner])];
    const holes=tileClip(source,domain);const stock=floatPaths(tileClip(domain,holes,CL.ClipType.ctDifference));
    loose+=Math.max(0,stock.filter(q=>CL.Clipper.Area(integerPath(q))>0).length-1);
    const map=(s,a)=>{const r=sample(s).r;return [r*Math.sin(a),s+r*(Math.cos(a)-1)];};
    const local=p=>{const s=clamp(Math.hypot(...p),0,L),a=Math.atan2(p[0],p[1]);return [s,Math.atan2(Math.sin(a-mid),Math.cos(a-mid))];};
    const paths=stock.map(poly=>{const q=[];for(let j=0;j<poly.length;j++){const a=poly[j],b=poly[(j+1)%poly.length],steps=Math.max(1,Math.ceil(dist(a,b)/2));for(let k=0;k<steps;k++){const p=mix(a,b,k/steps),[s,ang]=local(p);q.push(map(s,ang));}}return q;});
    const project=p=>{const [s,a]=local(p);return xy(sample(s).r,a+mid);};
    preview.push(...floatPaths(holes).map(p=>p.map(project)));outlines.push(...floatPaths(domain).map(p=>p.map(project)));
    if(!paths.length)continue;const all=paths.flat();let xmin=Infinity,xmax=-Infinity,ymin=Infinity,ymax=-Infinity;
    for(const [x,y] of all){xmin=Math.min(xmin,x);xmax=Math.max(xmax,x);ymin=Math.min(ymin,y);ymax=Math.max(ymax,y);}
    if(i&&i%Math.ceil(Math.sqrt(n))===0){x=1;y+=line+3;line=0;}
    packed.push(...paths.map(p=>p.map(([px,py])=>[px-xmin+x,py-ymin+y])));
    width=Math.max(width,x+xmax-xmin+1);height=Math.max(height,y+ymax-ymin+1);x+=xmax-xmin+3;line=Math.max(line,ymax-ymin);
    if(!flat)for(let j=1;j<=40;j++){const a=lerp(lo,hi,(j-1)/40),b=lerp(lo,hi,j/40);error=Math.max(error,Math.abs(dist(map(a,beta),map(b,beta))/(b-a)-1));}
  }
  return {paths:packed,width,height,preview,outlines,sample,L,lo,hi,n,error,loose,model};
}
let insideView='Placement';
function insideEditor(host){
  const w=wsState(),profile=cavityProfile();
  if(voxelActive()||profile.deviation>.3){host.innerHTML='<p class="inside-unavailable">Inside templates need a round, centered cavity. Select a revolved profile in Form.</p>';return;}
  const d=interiorCut(w),radius=Math.max(...d.model.rows.map(p=>p.r)),pad=radius*.13+2;
  const cut=insideView==='Cut layout';
  const opts=(vals,sel,attr)=>vals.map(v=>'<button '+attr+'="'+v+'" aria-pressed="'+(v===sel)+'">'+v+'</button>').join('');
  const rail=(label,k,min,max,step,v,unit)=>'<label class="st-field">'+label+'<span><input type="number" aria-label="'+label+'" data-inside="'+k+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+v+'"> '+unit+'</span></label>';
  const rimAt=s=>d.sample(s).r,handle=(k,s,sign)=>'<g data-ring="'+k+'" style="cursor:ew-resize"><circle cx="'+sign*rimAt(s)+'" r="'+pad*.88+'" fill="transparent"/><circle cx="'+sign*rimAt(s)+'" r="'+pad*.27+'" fill="#b1c480" stroke="currentColor" stroke-width=".4"/></g>';
  const guides=[...new Set([radius,...[.25,.5,.75].map(v=>rimAt(d.L*v))])].map(r=>'<circle r="'+r+'" fill="none" stroke="#b4bab3" stroke-width=".25"/>').join('');
  const drawing=cut?'<svg class="interior-plan" aria-label="Developed inside stencil at model dimensions" viewBox="-2 -2 '+(d.width+4)+' '+(d.height+4)+'"><path fill="#d8ddd4" fill-rule="evenodd" stroke="#343b35" stroke-width=".15" d="'+d.paths.map(wsDrawPath).join(' ')+'"/></svg>':
    '<svg class="interior-plan" aria-label="Inside surface coverage" viewBox="'+[-radius-pad,-radius-pad,2*(radius+pad),2*(radius+pad)].join(' ')+'">'+guides+'<path fill="#e1e5dc" fill-rule="evenodd" stroke="#7d8979" stroke-width=".28" d="'+d.outlines.map(wsDrawPath).join(' ')+'"/><path fill="#333a34" fill-rule="evenodd" d="'+d.preview.map(wsDrawPath).join(' ')+'"/>'+handle('innerStart',d.lo,-1)+handle('innerEnd',d.hi,1)+'</svg>';
  host.innerHTML='<div class="inside-grid"><div class="inside-stage"><div class="local-tabs">'+opts(['Placement','Cut layout'],insideView,'data-inside-view')+'</div>'+drawing+'</div><aside class="form-controls"><details open><summary>Coverage</summary><div class="local-tabs">'+opts(['Full face','Band'],w.innerStart?'Band':'Full face','data-coverage')+'</div>'+rail('From center','innerStart',0,97,1,Math.round(w.innerStart*100),'%')+rail('To rim','innerEnd',3,100,1,Math.round(w.innerEnd*100),'%')+rail('Pattern angle','angle',-90,90,.5,tileState().angle,'°')+'</details><details open><summary>Cut layout</summary>'+rail('Gores','goreCount',3,24,1,w.goreCount,'')+rail('Seam angle','goreAngle',-180,180,1,w.goreAngle,'°')+'<div class="d-read">Sheet <strong>'+wsFmt(d.width)+' × '+wsFmt(d.height)+' mm</strong></div><div class="d-read">Gore panels <strong>'+d.n+'</strong></div>'+(d.loose?'<div class="d-read">Loose pieces <strong>'+d.loose+'</strong></div><button data-bridge>Add bridges on flat sheet</button>':'')+'<small>Model dimensions · '+(d.n===1?'flat floor':'approximate curved fit. Paper-test the gores.')+'</small></details><div class="local-tabs"><button data-vector="SVG">Export SVG</button><button data-vector="DXF">DXF</button></div></aside></div>';
  const save=()=>{pushHistory();insideEditor(host);};
  const bridge=host.querySelector('[data-bridge]');if(bridge)bridge.onclick=()=>document.querySelector('[data-view=flat]').click();
  host.querySelectorAll('[data-inside-view]').forEach(b=>b.onclick=()=>{insideView=b.dataset.insideView;insideEditor(host);});
  host.querySelectorAll('[data-coverage]').forEach(b=>b.onclick=()=>{w.innerStart=b.dataset.coverage==='Band'?Math.min(.55,w.innerEnd-.03):0;save();});
  host.querySelectorAll('[data-inside]').forEach(inp=>inp.onchange=()=>{if(!inp.value||!inp.checkValidity()){inp.reportValidity();return;}const k=inp.dataset.inside,v=+inp.value;
    if(k==='innerStart')w[k]=Math.min(v/100,w.innerEnd-.03);else if(k==='innerEnd')w[k]=Math.max(v/100,w.innerStart+.03);else if(k==='angle')tileState().angle=v;else w[k]=v;save();});
  host.querySelectorAll('[data-vector]').forEach(b=>{b.disabled=!d.paths.length;b.onclick=()=>studioVectorFile('ceramoscope-inside',b.dataset.vector,d.width,d.height,d.paths);});
  const svg=host.querySelector('svg');let drag;
  svg.onpointerdown=e=>{const g=e.target.closest('[data-ring]');if(!g)return;drag=g;svg.setPointerCapture(e.pointerId);};
  svg.onpointermove=e=>{if(!drag)return;const k=drag.dataset.ring,p=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse()),r=Math.max(0,k==='innerStart'?-p.x:p.x);
    let best=Infinity,f=w[k];for(let i=0;i<=160;i++){const t=i/160,delta=Math.abs(r-rimAt(t*d.L))+.0001*Math.abs(t-f);if(delta<best){best=delta;f=t;}}
    w[k]=k==='innerStart'?clamp(f,0,w.innerEnd-.03):clamp(f,w.innerStart+.03,1);
    drag.querySelectorAll('circle').forEach(c=>c.setAttribute('cx',(k==='innerStart'?-1:1)*rimAt(w[k]*d.L)));host.querySelector('[data-inside="'+k+'"]').value=Math.round(w[k]*100);};
  svg.onpointerup=svg.onpointercancel=()=>{if(drag){drag=null;save();}};
}
