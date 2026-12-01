// Evaluate the profile once for the elevation, relief mesh and fabrication exports.
function studioProfileRadius(v, custom) {
  const pts = custom.points;
  if (!custom.curve || custom.curve === 'bezier') return labBezierRadius(v,pts);
  let i = 0;
  while (i < pts.length-2 && v > pts[i+1].v) i++;
  const a=pts[i], b=pts[i+1], span=b.v-a.v, t=clamp((v-a.v)/span,0,1);
  if (custom.curve === 'linear') return lerp(a.r,b.r,t);
  const prev=pts[Math.max(0,i-1)], next=pts[Math.min(pts.length-1,i+2)];
  const m0=(b.r-prev.r)/(b.v-prev.v), m1=(next.r-a.r)/(next.v-a.v);
  return clamp(lerp(a.r,b.r,t*t*(3-2*t))+span*t*(1-t)*((1-t)*m0-t*m1),.08,1.6);
}
window.addEventListener('load', () => {
  if (!window.labReady) return;
  const body=document.body, desk=document.createElement('section');
  desk.id='drawingBench'; $('#body').append(desk);
  const bar=document.createElement('div'); bar.id='drawingViews'; $('#rail').append(bar);
  const context=document.createElement('span'); context.id='drawingContext'; $('#toolbar .brand').after(context);
  for(const [id,name] of [['btnUndo','Undo'],['btnRedo','Redo']]){
    const b=$('#'+id); b.append(document.createTextNode(name)); b.setAttribute('aria-label',name);
  }
  $('#btnExport').querySelector('span').textContent='Project';
  $('#btnExport').title='Project files and exports';
  const choices={shape:'drawing',pattern:'drawing',export:'drawing'};
  let screen='',selected=2,side=1,drag=null,cell=[0,0],formScale=1,deskKey='';
  const fig=()=>desk.querySelector('.plate');
  const el=(selector)=>desk.querySelector(selector);
  const btn=(action,label,extra='')=>'<button type="button" data-action="'+action+'" '+extra+'>'+label+'</button>';
  const field=(key,label,value,min,max,step,unit)=>'<label class="d-value"><span>'+label+'</span><input aria-label="'+label+'" data-field="'+key+'" type="number" value="'+value+'" min="'+min+'" max="'+max+'" step="'+step+'"><small>'+unit+'</small></label>';
  const heading=(title,tools)=>'<header class="d-head"><h2>'+title+'</h2><div>'+tools+'</div></header>';
  const pairs=(items,selected)=>items.map(([k,name])=>btn(k,name,'aria-pressed="'+(k===selected)+'"')).join('');
  const guide=(name,value)=>'<div class="d-read"><span>'+name+'</span><strong>'+value+'</strong></div>';
  const profile=()=>state.form.profile.custom;
  // The parametric model stays live until the first custom edit.
  function knots(){
    const f=state.form;
    if(profile()?.enabled)return profile().points;
    const n=f.profile.stations.length;
    return Array.from({length:n},(_,i)=>{
      const v=i/(n-1),l=Math.max(0,v-.001),r=Math.min(1,v+.001);
      const m=clamp((profileRadiusNorm(r,f)-profileRadiusNorm(l,f))/(r-l),-4,4);
      return {v,r:profileRadiusNorm(v,f),in:m,out:m};
    });
  }
  function activate(){if(!profile()?.enabled)state.form.profile.custom={enabled:true,curve:'bezier',points:knots()};return profile();}
  const fmt=n=>Number(n.toFixed(1));
  function poly(points){return points.map(([x,y],i)=>(i?'L':'M')+x.toFixed(2)+' '+y.toFixed(2)).join('');}
  function formMarkup(){
    return heading('Profile',btn('foot','Base & foot →'))+
      '<div class="d-page"><aside class="d-rail"><h3>Anchor</h3><div id="anchorRead"></div><div class="d-pair">'+btn('add','+','aria-label="Insert anchor above selection" title="Insert anchor between stations"')+btn('remove','−','aria-label="Remove selected anchor" title="Remove selected anchor"')+'</div></aside>'+
      '<div class="d-paper"><svg class="plate" viewBox="0 0 630 440" tabindex="0" role="group" aria-label="Mirrored vessel elevation. Drag either edge. Arrow keys move the selected anchor."></svg></div>'+
      '<aside class="d-rail"><h3>Dimensions</h3>'+[['height','Height',40,220,1],['diameter','Reference Ø',40,160,1],['wall','Wall',1.5,8,.1],['bottomThick','Base',2,16,.5]].map(([k,l,min,max,s])=>field(k,l,state.form[k],min,max,s,'mm')).join('')+'</aside></div>'+
      '<footer class="d-foot"><section><h3>Curve</h3><div id="curveList" class="d-segments"></div></section>'+btn('param','Parametric profile')+'</footer>';
  }
  function drawForm(){
    const f=state.form,pts=knots();selected=clamp(selected,0,pts.length-1);
    const p=pts[selected],cx=308,bottom=395;
    const radius=v=>profileRadiusNorm(v,f)*f.diameter/2;
    const samples=Array.from({length:97},(_,i)=>radius(i/96));
    if(!drag)formScale=Math.min(338/f.height,185/Math.max(...samples));
    const unit=formScale,xy=(v,r,s)=>[cx+s*r*f.diameter/2*unit,bottom-v*f.height*unit];
    const outline=samples.map((r,i)=>[cx+r*unit,bottom-i*f.height*unit/96]);
    const left=outline.map(([x,y])=>[2*cx-x,y]);
    const sil=poly([...left,...outline.slice().reverse()])+'Z';
    const top=bottom-f.height*unit,max=Math.max(...samples)*unit;
    let hatches='';
    for(let j=0;j<39;j++){
      const theta=.05+j*.039, u=Math.sin(theta);
      const pts=outline.map(([x,y],i)=>[cx+(x-cx)*u+(j<10?1.35*Math.sin(i*.31+theta*8):0),y]);
      hatches+='<path d="'+poly(pts)+'" opacity="'+(.25+.6*u).toFixed(2)+'" '+(j<7?'stroke-dasharray="5 13"':'')+'/>';
    }
    for(let i=1;i<47;i++){
      const v=i/48,r=radius(v)*unit,y=bottom-v*f.height*unit;
      const start=.70-.58*Math.pow(1-v,3);
      const pts=Array.from({length:20},(_,j)=>{const u=start+(1-start)*j/19;return [cx+r*u,y+Math.sqrt(Math.max(0,1-u*u))*r*.045];});
      hatches+='<path d="'+poly(pts)+'" opacity=".49"/>';
    }
    const axisX=cx+max+34;
    let art='<defs><clipPath id="formClip"><path d="'+sil+'"/></clipPath></defs><path class="d-axis" d="M'+cx+' '+(top-25)+'V'+(bottom+17)+'"/><path d="'+sil+'" class="d-body"/><g clip-path="url(#formClip)" class="d-hatch">'+hatches+'</g><path class="d-edge" d="'+sil+'"/>';
    const dim='<path d="M'+axisX+' '+top+'V'+bottom+'m-5 0h10M'+(axisX-5)+' '+top+'h10"/>';
    art+='<g data-action="focus-height" class="d-dimension"><title>Edit body height</title>'+dim+'<text x="'+(axisX+8)+'" y="'+((top+bottom)/2)+'">'+fmt(f.height)+' mm</text></g>';
    for(const s of [-1,1])pts.forEach((pt,i)=>{const [x,y]=xy(pt.v,pt.r,s);art+='<g class="d-grip" data-i="'+i+'" data-side="'+s+'" data-kind="point"><title>Station '+(i+1)+', radius '+fmt(pt.r*f.diameter/2)+' mm</title><circle cx="'+x+'" cy="'+y+'" r="12" fill="transparent"/><circle class="dot '+(selected===i?'marked':'')+'" cx="'+x+'" cy="'+y+'" r="'+(selected===i?4.7:3.5)+'"/></g>';});
    if(profile()?.enabled&&(profile().curve||'bezier')==='bezier'){
      for(const [k,off] of [['in',-1],['out',1]]){
        const other=pts[selected+off];if(!other)continue;
        const dv=(other.v-p.v)/3,[x,y]=xy(p.v,p.r,side),[tx,ty]=xy(p.v+dv,p.r+p[k]*dv,side);
        art+='<path class="d-guide" d="M'+x+' '+y+'L'+tx+' '+ty+'"/><g class="d-grip" data-i="'+selected+'" data-side="'+side+'" data-kind="'+k+'"><title>Adjust tangent</title><circle cx="'+tx+'" cy="'+ty+'" r="10" fill="transparent"/><circle class="dot" cx="'+tx+'" cy="'+ty+'" r="3"/></g>';
      }
    }
    fig().setAttribute('viewBox',innerWidth<=760?'57 18 520 410':'0 0 630 440');
    fig().innerHTML=art;
    el('#anchorRead').innerHTML=guide('Station',String(selected+1).padStart(2,'0')+' of '+String(pts.length).padStart(2,'0'))+guide('Radius',fmt(p.r*f.diameter/2)+' mm')+guide('Height',fmt(p.v*f.height)+' mm');
    el('[data-action=remove]').disabled=!selected||selected===pts.length-1;el('[data-action=add]').disabled=pts.length>=24;
    el('#curveList').innerHTML=pairs([['bezier','Bézier'],['spline','Spline'],['linear','Polyline']],profile()?.enabled?(profile().curve||'bezier'):'');
    el('[data-action=param]').setAttribute('aria-pressed',String(!profile()?.enabled));
    for(const input of desk.querySelectorAll('[data-field]'))if(input!==document.activeElement)input.value=f[input.dataset.field];
  }
  function local(e){const pt=new DOMPoint(e.clientX,e.clientY);return pt.matrixTransform(fig().getScreenCTM().inverse());}
  function applyEdit(final){scheduleBase(!final);if(final){buildFormTab();formObserver.takeRecords();pushHistory();}drawForm();}
  function shiftPoint(p,i,r,v){const pts=profile().points;p.r=clamp(r,.08,1.6);if(i>0&&i<pts.length-1)p.v=clamp(v,pts[i-1].v+.011,pts[i+1].v-.011);}
  desk.onpointerdown=e=>{
    const g=e.target.closest('.d-grip');if(screen!=='form'||!g)return;
    selected=Number(g.dataset.i);side=Number(g.dataset.side);
    drag={kind:g.dataset.kind,start:local(e),moved:false};fig().setPointerCapture(e.pointerId);fig().focus();drawForm();
  };
  desk.onpointermove=e=>{
    if(!drag||screen!=='form')return;
    const loc=local(e);if(!drag.moved&&Math.hypot(loc.x-drag.start.x,loc.y-drag.start.y)<1)return;
    drag.moved=true;const pts=activate().points,p=pts[selected],r=(loc.x-308)*side/(formScale*state.form.diameter/2),v=(395-loc.y)/(formScale*state.form.height);
    if(drag.kind==='point')shiftPoint(p,selected,r,v);
    else {const dv=(pts[selected+(drag.kind==='in'?-1:1)].v-p.v)/3;p[drag.kind]=clamp((r-p.r)/dv,-4,4);}
    applyEdit(false);
  };
  desk.onpointerup=desk.onpointercancel=()=>{if(!drag)return;const moved=drag.moved;drag=null;if(moved)applyEdit(true);};
  desk.onkeydown=e=>{
    if(screen!=='form'||e.target!==fig()||!['ArrowRight','ArrowLeft','ArrowUp','ArrowDown'].includes(e.key))return;
    e.preventDefault();const p=activate().points[selected],step=e.shiftKey?1:.25;
    shiftPoint(p,selected,p.r+side*((e.key==='ArrowRight')-(e.key==='ArrowLeft'))*2*step/state.form.diameter,p.v+((e.key==='ArrowUp')-(e.key==='ArrowDown'))*step/state.form.height);applyEdit(true);
  };
  function patternMarkup(){
    const n=truchetSelected(), p=n.params;
    const layers=state.stack.map((layer,i)=>btn('layer-'+i,NODEDEF[layer.type].label,'aria-pressed="'+(n===layer)+'"')).join('');
    return heading('Truchet map',btn('workshop','Stencil workshop →'))+
      '<div class="d-page d-wide"><aside class="d-rail"><h3>Layers</h3><div class="d-layers">'+layers+'</div></aside><div class="d-mapfield"><div class="d-meta"><span>Unwrapped tile field</span><span>Rim ↑</span></div><svg class="plate" role="group" tabindex="0" aria-label="Tile map. Click to turn a tile, or use the arrow keys and Enter."></svg><div class="d-meta"><span>Seam A</span><span>Seam A</span></div></div><aside class="d-rail"><h3>Repeat</h3>'+
      field('cols','Columns',p.cols,4,48,1,'')+field('rows','Rows',p.rows,3,32,1,'')+field('width','Line width',Math.round(p.width*100),2,45,1,'%')+
      '<h3>Tile</h3><div id="cellRead"></div>'+btn('turn','Turn tile ↻')+'</aside></div>'+
      '<footer class="d-foot"><section><h3>Tile family</h3><div class="d-segments">'+pairs([['arcs','Arcs'],['diagonal','Diagonal'],['circuit','Circuit']],p.family||'arcs')+'</div></section>'+btn('shuffle','Shuffle tiles')+'</footer>';
  }
  function drawTiles(){
    const n=truchetSelected(),p=n.params, tiles=truchetEnsure(n),[C,R]=truchetDims(p);
    cell=[clamp(cell[0],0,C-1),clamp(cell[1],0,R-1)];
    fig().setAttribute('viewBox','0 0 '+C+' '+R);
    let art='<defs><pattern id="tileGridRule" width="1" height="1" patternUnits="userSpaceOnUse"><path d="M0 1V0H1" fill="none" stroke="#bbb8a9" stroke-width=".022"/></pattern></defs><rect width="'+C+'" height="'+R+'" fill="url(#tileGridRule)"/>';
    for(let y=0;y<R;y++)for(let x=0;x<C;x++){
      const o=tiles[(R-1-y)*C+x]&1, paths=p.family==='diagonal'?['M0 1L1 0','M0 0L1 1']:p.family==='circuit'?['M0 .5H1M.5 .5V1','M.5 0V1M.5 .5H1']:['M0 .5A.5 .5 0 0 1 .5 1M.5 0A.5 .5 0 0 0 1 .5','M.5 0A.5 .5 0 0 1 0 .5M1 .5A.5 .5 0 0 0 .5 1'];
      art+='<g data-col="'+x+'" data-row="'+(R-1-y)+'" transform="translate('+x+' '+y+')"><rect width="1" height="1" fill="transparent"/><path d="'+paths[o]+'" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="'+p.width+'"/></g>';
    }
    fig().innerHTML=art+'<rect x="'+cell[0]+'" y="'+(R-1-cell[1])+'" width="1" height="1" fill="#9bab4b" fill-opacity=".18" stroke="#596827" stroke-width=".055" pointer-events="none"/>';
    el('#cellRead').innerHTML=guide('Column',cell[0]+1)+guide('Row',cell[1]+1);
  }
  function turn(){const n=truchetSelected(),p=n.params;truchetSetCell(n,...cell,1-(p.tiles[cell[1]*p.cols+cell[0]]&1));truchetChanged(n,nodeIndex(n.id),false);pushHistory();drawTiles();}
  desk.addEventListener('keydown',e=>{
    if(screen!=='tiles'||e.target!==fig())return;
    const moves={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,1],ArrowDown:[0,-1]};
    if(moves[e.key]){e.preventDefault();cell=cell.map((v,i)=>v+moves[e.key][i]);drawTiles();}
    if(e.key==='Enter'||e.key===' '){e.preventDefault();turn();}
  });
  function measureMarkup(){return heading('Fill section',btn('capacity','Wheel sheet →'))+
    '<div class="d-page"><aside class="d-rail"><h3>Volume</h3><div id="fillRead"></div></aside><div class="d-paper"><svg class="plate" viewBox="70 28 620 460" aria-label="Vessel cross-section with draggable fill line"></svg></div><aside class="d-rail"><h3>Fill height</h3>'+field('fill','Fill level',wsState().fill,0,100,1,'%')+'</aside></div>';}
  function drawFill(){const sec=wsSection(true),m=sec.m;fig().innerHTML=sec.art;
    el('#fillRead').innerHTML=guide('Filled',Math.round(m.fill*m.fire**3)+' mL')+guide('Brim',Math.round(m.brim*m.fire**3)+' mL')+guide('Stage','Fired');
    el('[data-field=fill]').value=wsState().fill;}
  let filling=false;
  desk.addEventListener('pointerdown',e=>{if(screen==='measure'&&e.target.closest('[data-fill-handle]')){filling=true;fig().setPointerCapture(e.pointerId);}});
  desk.addEventListener('pointermove',e=>{if(!filling)return;const s=wsSection(true),v=(s.y0-local(e).y)/s.scale;wsState().fill=clamp(Math.round((v-s.m.floor)/(state.form.height-s.m.floor)*100),0,100);drawFill();});
  for(const type of ['pointerup','pointercancel'])desk.addEventListener(type,()=>{if(filling){filling=false;pushHistory();}});
  function proofMarkup(){return heading('Pattern contours',btn('wrap','Wrapped stencil →'))+
    '<div class="d-page d-wide"><aside class="d-rail"><h3>Output</h3><div class="d-layers">'+btn('proof','Pattern contours','aria-pressed="true"')+btn('mesh','Vessel mesh · STL')+btn('image','Vessel image · PNG')+btn('project','Project · JSON')+'</div></aside><div class="d-mapfield"><div class="d-meta"><span>Flat wrap</span><span id="proofSize"></span></div><div id="proofArt"></div><div class="d-meta"><span>Seam A</span><span>Seam A</span></div></div><aside class="d-rail"><h3>Vector settings</h3>'+field('level','Contour level',labContourLevel,-.95,.95,.05,'')+guide('Reference ring','Mid-height')+'</aside></div>'+
    '<footer class="d-foot"><div><strong id="pathCount"></strong><p>Test curved wraps on paper. Bridge loose islands before cutting.</p></div>'+btn('svg','Export contours · SVG','class="d-primary"')+'</footer>';}
  let proof='';
  function drawProof(){proof=labContourSVG(labContourLevel);el('#proofArt').innerHTML=proof;
    const svg=el('#proofArt svg'), paths=svg.querySelectorAll('path'),closed=[...paths].filter(p=>p.getAttribute('d').endsWith('Z')).length;
    el('#proofSize').textContent=Number.parseFloat(svg.getAttribute('width')).toFixed(1)+' × '+Number.parseFloat(svg.getAttribute('height')).toFixed(1)+' mm';
    el('#pathCount').textContent=(paths.length-closed)+' open paths · '+closed+' closed loops';}
  choices.measure='drawing';
  function refresh(force=false){
    const isForm=labPage==='shape'&&state.form.mode==='profile',isTile=labPage==='pattern'&&truchetSelected(),isMeasure=labPage==='measure'&&!voxelActive();
    const kind=isForm?'form':isTile?'tiles':isMeasure?'measure':labPage==='export'?'proof':'';
    const next=kind&&choices[labPage]==='drawing'?kind:'';
    const key=[labPage,next,kind,state.selected].join('|');
    if(!force&&deskKey===key)return;
    deskKey=key;screen=next;body.classList.toggle('drawing-open',!!screen);desk.hidden=!screen;
    context.textContent=LAB_PAGES[labPage][0];bar.innerHTML=kind?pairs([['drawing',({form:'Profile',tiles:'Tile map',measure:'Fill section',proof:'Cut paths'})[kind]],['native',({form:'3D & settings',tiles:'3D & layers',measure:'Measurements',proof:'Mesh & files'})[kind]]],next?'drawing':'native'):'';
    if(!screen)return;
    desk.dataset.sheet=screen;desk.innerHTML=({form:formMarkup,tiles:patternMarkup,measure:measureMarkup,proof:proofMarkup})[screen]();
    ({form:drawForm,tiles:drawTiles,measure:drawFill,proof:drawProof})[screen]();
  }
  bar.onclick=e=>{const a=e.target.closest('button')?.dataset.action;if(a){choices[labPage]=a;refresh(true);requestAnimationFrame(onResize);}};
  desk.onclick=e=>{
    const tile=e.target.closest('[data-col]');
    if(tile){cell=[+tile.dataset.col,+tile.dataset.row];turn();fig().focus();return;}
    const a=e.target.closest('[data-action]')?.dataset.action;if(!a)return;
    if(a==='inspect'){choices[labPage]='native';refresh(true);requestAnimationFrame(onResize);return;}
    if(a==='focus-height'){el('[data-field=height]').select();return;}
    const modes={foot:'Form',workshop:'Pattern',capacity:'Capacity',wrap:'Wrap'};
    if(modes[a]){wsOpen(modes[a]);return;}
    if(screen==='form'){
      if(a==='param'){if(profile())profile().enabled=false;}
      else if(['linear','spline','bezier'].includes(a))activate().curve=a;
      else if(a==='remove'){activate().points.splice(selected,1);selected--;}
      else if(a==='add'){const pts=activate().points,i=Math.min(selected,pts.length-2),v=(pts[i].v+pts[i+1].v)/2;if(pts[i+1].v-pts[i].v<.024)return;const radius=studioProfileRadius(v,profile());pts.splice(i+1,0,{v,r:radius,in:0,out:0});selected=i+1;}
      applyEdit(true);return;
    }
    if(screen==='tiles'){
      const n=truchetSelected();
      if(a.startsWith('layer-')){selectNode(state.stack[+a.slice(6)].id);refresh(true);return;}
      if(a==='turn')return turn();if(a==='shuffle')shuffleSelectedTruchet(false);
      else if(['arcs','diagonal','circuit'].includes(a)){n.params.family=a;truchetChanged(n,nodeIndex(n.id),false);refreshInspector();pushHistory();}
      refresh(true);return;
    }
    if(a==='svg')downloadBlob(new Blob([proof],{type:'image/svg+xml'}),'pattern-contours.svg');
    if(a==='mesh')exportSTL();if(a==='image')exportPNG();if(a==='project')labSaveShared();
  };
  desk.onchange=e=>{const input=e.target,k=input.dataset.field;if(!k)return;
    if(!input.value||!input.checkValidity()){input.reportValidity();refresh(true);return;}
    const v=input.valueAsNumber;
    if(screen==='form'){state.form[k]=v;applyEdit(true);}
    if(screen==='tiles'){const n=truchetSelected();n.params[k]=k==='width'?v/100:v;truchetChanged(n,nodeIndex(n.id),k!=='width');if(k!=='width')scheduleBase(false);refreshInspector();pushHistory();refresh(true);}
    if(screen==='measure'){wsState().fill=v;pushHistory();drawFill();}
    if(screen==='proof'){labContourLevel=v;buildFabTab();drawProof();}
  };
  // In the orbit view the handles sit on vertices of the displaced outer mesh.
  const overlay=document.createElementNS('http://www.w3.org/2000/svg','svg');
  overlay.id='meshGrips';overlay.setAttribute('aria-label','Vessel silhouette handles');$('#viewport').append(overlay);
  let meshDrag=null,lastPose='',grips=[];
  function meshHandles(){
    requestAnimationFrame(meshHandles);
    const visible=labPage==='shape'&&!screen&&state.form.mode==='profile'&&!voxelActive()&&!wsDialog;
    if(!visible){overlay.style.display='none';lastPose='';return;}
    overlay.style.display='block';
    const bounds=$('#gl').getBoundingClientRect(),parent=$('#viewport').getBoundingClientRect();
    if(!bounds.width||!bounds.height||!geo)return;
    const pts=knots(),sig=[geo.uuid,geo.attributes.position.version,selected,controls.theta,controls.phi,controls.radius,activeCam.uuid,controls.target.toArray(),bounds.width,bounds.height,parent.width,pts.length].join('|');
    if(sig===lastPose)return;lastPose=sig;
    const project=point=>{const nd=point.clone().project(activeCam);return [(nd.x+1)*bounds.width*.5+bounds.left-parent.left,(1-nd.y)*bounds.height*.5+bounds.top-parent.top];};
    const attr=geo.attributes.position,bg=baseGeo;
    let art='';grips=[];
    pts.forEach((pt,index)=>{
      const row=clamp(Math.round(pt.v*bg.V),0,bg.V),center=new THREE.Vector3(bg.cx[row],pt.v*state.form.height,bg.cz[row]);
      let left,right,ring='';
      for(let i=0;i<bg.R;i++){
        const w=new THREE.Vector3().fromBufferAttribute(attr,row*bg.cols+i),xy=project(w);
        if(!left||xy[0]<left.xy[0])left={w,xy};if(!right||xy[0]>right.xy[0])right={w,xy};
        if(index===selected){
          const facing=(w.x-center.x)*(activeCam.position.x-w.x)+(w.z-center.z)*(activeCam.position.z-w.z);
          if(facing>0){ring+=(i&&ring&&!ring.endsWith(' ')?'L':'M')+xy[0].toFixed(1)+' '+xy[1].toFixed(1);}else if(ring&&!ring.endsWith(' '))ring+=' ';
        }
      }
      if(ring)art+='<path class="mesh-ring" d="'+ring+'"/>';
      for(const [s,edge] of [[-1,left],[1,right]]){
        const {w,xy}=edge,dir=new THREE.Vector3(w.x-center.x,0,w.z-center.z).normalize();
        const rx=project(w.clone().add(dir)),vy=project(w.clone().add(new THREE.Vector3(0,1,0)));
        grips.push({index,s,rx:rx[0]-xy[0],ry:rx[1]-xy[1],vx:vy[0]-xy[0],vy:vy[1]-xy[1]});
        art+='<g data-grip="'+(grips.length-1)+'" class="mesh-grip"><title>Drag profile station '+(index+1)+'</title><circle cx="'+xy[0]+'" cy="'+xy[1]+'" r="12" fill="transparent"/><circle cx="'+xy[0]+'" cy="'+xy[1]+'" r="'+(index===selected?4.5:3.5)+'" fill="'+(index===selected?'#c5d983':'#f3efe4')+'" stroke="#363b30"/></g>';
      }
    });
    overlay.innerHTML=art;
  }
  overlay.onpointerdown=e=>{
    const target=e.target.closest('[data-grip]');if(!target)return;
    const g=grips[+target.dataset.grip],p=knots()[g.index];selected=g.index;side=g.s;
    meshDrag={...g,x:e.clientX,y:e.clientY,r:p.r,v:p.v,moved:false};overlay.setPointerCapture(e.pointerId);e.preventDefault();lastPose='';
  };
  overlay.onpointermove=e=>{
    if(!meshDrag)return;const d=meshDrag,dx=e.clientX-d.x,dy=e.clientY-d.y;
    if(!d.moved&&Math.hypot(dx,dy)<2)return;d.moved=true;
    const det=d.rx*d.vy-d.vx*d.ry;
    const dr=Math.abs(det)>.015?(dx*d.vy-dy*d.vx)/det:(dx*d.rx+dy*d.ry)/(d.rx*d.rx+d.ry*d.ry||1);
    const dh=Math.abs(det)>.015?(d.rx*dy-d.ry*dx)/det:0;
    shiftPoint(activate().points[selected],selected,d.r+dr*2/state.form.diameter,d.v+dh/state.form.height);
    scheduleBase(true);
  };
  overlay.onpointerup=overlay.onpointercancel=()=>{if(meshDrag?.moved){scheduleBase(false);buildFormTab();pushHistory();}meshDrag=null;};
  meshHandles();

  const originalPage=labSetPage;labSetPage=function(k){originalPage(k);refresh(true);};
  const originalSnapshot=applySnapshot;applySnapshot=function(s){originalSnapshot(s);refresh(true);};
  // Dialog edits, imports and presets all rebuild the original form controls.
  const formObserver=new MutationObserver(()=>{if(!wsDialog&&!drag&&!filling)refresh(true);});
  formObserver.observe($('#page-form'),{childList:true});
  matchMedia('(max-width:760px)').addEventListener('change',()=>{if(screen==='form')drawForm();});
  new MutationObserver(()=>refresh()).observe($('#stackList'),{childList:true});
  refresh(true);
});
