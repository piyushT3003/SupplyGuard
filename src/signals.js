const ratioCeiling=()=>Math.log2(Math.max(30,...alertList.map(a=>a.ratio/2)));
const signalsPalette=['','#71dfff','#ffbc70','#ff7977'];
const signalNames=['All signals','Monitor','Review','Urgent'];
function positions(mode,i,n,row){
 const t=(i+.5)/n;
 if(mode===1){
   const a=t*Math.PI*5+(i%2)*Math.PI;
   return [.74*Math.cos(a),1.76*t-.88,.74*Math.sin(a)]
 }
 if(mode===2){
   const x=(row.a.day-26.5)/5;
   return [x,.86-1.7*Math.log2(row.a.ratio/2)/ratioCeiling(),.105*((i%7)-3)]
 }
 const y=2*t-1,a=i*Math.PI*(3-Math.sqrt(5)),r=Math.sqrt(1-y*y);
 return [r*Math.cos(a),y,r*Math.sin(a)]
}
function signalButton(){return `<button type="button" class="secondary openSignals" data-action="signals">${icon('globe',18)}Explore alerts</button>`}
function openSignals(){
 const dlg=$('dialog');
 dlg.classList.add('signals');
 dlg.innerHTML=`<div class="spread"><div><div class="eyebrow">${icon('pulse')} March 22–31 · replay</div><h2 id="dialogTitle">Alert explorer</h2></div><button class="signalClose" data-action="close" aria-label="Close">${icon('close',21)}</button></div>
 <div class="starLayout"><div class="starPanel">
 <div class="modes">${['Sphere','Helix','Timeline'].map((s,i)=>`<button data-shape="${i}" aria-pressed="${!i}">${s}</button>`).join('')}<button data-star="pause" aria-label="Pause orbit"></button></div>
 <canvas tabindex="0" id="stars" aria-label="Each point is one alert. Use arrow keys to select and Enter to investigate."></canvas>
 <small id="starHint"></small></div>
 <div class="starDetails"><h3>Priority</h3><div class="priorities">${signalNames.map((name,i)=>`<button data-priority="${i}" aria-pressed="${!i}" style="--star:${signalsPalette[i]||'#e8ffff'}">${name}<strong>${i?ordered.filter(f=>f.priority===i).length:ordered.length}</strong></button>`).join('')}</div>
 <div id="starDetail" aria-live="polite"></div>
 <div class="spread starControls"><button data-star="prev" aria-label="Previous signal">${icon('chev',15)}</button><small id="starCount"></small><button data-star="next" aria-label="Next signal">${icon('chev',15)}</button></div>
 <button data-star="open" class="primary">Open investigation ${icon('chev',15)}</button></div></div>`;
 dlg.showModal();
 const canvas=$('stars'),ctx=canvas.getContext('2d'),play=dlg.querySelector('[data-star="pause"]');
 let rows=ordered,seq=0,drag=null,spin=styleMode()==='cinematic',yaw=.17,tilt=-.23,shape=0,raf=0,disposed=false;
 let w,h,d,points=[],live=[],target=[],clock=0,prev=0,blend=1,origin=[],hover=-1;
 const set=(selector,match)=>dlg.querySelectorAll(selector).forEach(b=>b.setAttribute('aria-pressed',String(match(b))));
 function sync(){
   const {a,priority,reason}=rows[seq];
   $('starDetail').innerHTML=`<span class="severity p${priority}">${signalNames[priority]}</span><h3>SKU ${a.sku}</h3><small>March ${a.day} · ${fmt(a.n)} clicks</small><strong>${a.ratio.toFixed(2)}×</strong><p>${esc(reason)} · ${fmt(a.lift)} extra clicks</p>`;
   $('starCount').textContent=`${seq+1} of ${rows.length}`;
   dlg.querySelectorAll('.starControls button').forEach(b=>b.disabled=rows.length<2);
   if(!paused&&!reduced.matches)$('starDetail').animate?.([{opacity:.42,translate:'0 5px'},{opacity:1,translate:'0 0'}],{duration:225});
   request()
 }
 function indicator(){
   play.innerHTML=icon(spin?'pause':'play',15);
   play.setAttribute('aria-label',spin?'Pause motion':'Play motion');
   $('starHint').textContent=shape===2?'Left to right · March 22–31. Higher points show larger multipliers on a log scale.':'Drag to rotate. Choose a point or use the arrow keys. Color shows priority.'
 }
 function arrange(animate){
   origin=live.map(p=>p.slice());
   target=rows.map((r,i)=>positions(shape,i,rows.length,r));
   if(rows.length===1)target=[[0,0,0]];
   blend=animate&&origin.length===rows.length&&!paused&&!reduced.matches?0:1;
   if(blend===1)live=target;
   set('[data-shape]',b=>+b.dataset.shape===shape);
   indicator();request()
 }
 function request(){if(!disposed&&!raf&&ctx)raf=requestAnimationFrame(paint)}
 function paint(now){
   raf=0;if(disposed||!w||!h)return;
   if(now-prev<30){request();return}
   const dt=Math.min(.06,(now-prev)/1000);prev=now;
   if(spin)clock+=dt;
   if(!drag&&hover===-1&&spin&&shape!==2)yaw+=dt*.129;
   if(blend<1){
     blend=Math.min(1,blend+dt*1.15);
     const u=blend*blend*(3-2*blend);
     live=target.map((p,i)=>p.map((v,k)=>origin[i][k]+u*(v-origin[i][k])))
   }
   const {sin,cos}=Math,sz=.39*Math.min(w,h),a=shape===2?0:yaw,b=shape===2?0:tilt;
   ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,w,h);
   points=live.map(([x,y,z],i)=>{
      const u=x*cos(a)-z*sin(a),v=x*sin(a)+z*cos(a);
      const depth=v*cos(b)-y*sin(b),scale=shape===2?1:3.75/(3.75-depth);
      return {x:w/2+u*scale*(shape===2?w*.445:sz),y:h/2+(y*cos(b)+v*sin(b))*scale*(shape===2?h*.44:sz*.92),depth,i,scale}
   });
   function line(p,q,alpha){
     ctx.strokeStyle='rgba(111,223,255,'+alpha+')';ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(q.x,q.y);ctx.lineWidth=.8;ctx.stroke()
   }
   if(shape===2){
     for(let j=0;j<10;j++){
       const x=w*(.0995+.089*j);
       line({x,y:16},{x,y:h-30},.22);
       ctx.fillStyle='#a5cce3';ctx.font='11px Segoe UI, sans-serif';ctx.textAlign='center';ctx.fillText(22+j,x,h-9)
     }
   }else{
     for(let i=0;i<points.length;i++)for(let j=i+1;j<points.length;j++){
       const r=live[i],s=live[j],dist=(s[0]-r[0])**2+(s[1]-r[1])**2+(s[2]-r[2])**2;
       if(dist<(shape===1 ? .17 : .234))line(points[i],points[j],.18+.075*points[i].depth)
     }
   }
   const circle=(p,r)=>{ctx.beginPath();ctx.arc(p.x,p.y,r,0,Math.PI*2)};
   for(const p of points.slice().sort((u,v)=>u.depth-v.depth)){
     const col=signalsPalette[rows[p.i].priority],sel=seq===p.i,hot=sel||hover===p.i;
     const r=(hot?6.6:3.4)*p.scale;
     ctx.globalAlpha=hot?1:Math.min(1,.74+p.depth*.27);
     const halo=ctx.createRadialGradient(p.x,p.y,0,p.x,p.y,r*3.2);
     halo.addColorStop(0,col+'96');halo.addColorStop(1,col+'00');
     ctx.fillStyle=halo;ctx.fillRect(p.x-r*3.2,p.y-r*3.2,r*6.4,r*6.4);
     circle(p,r);ctx.fillStyle=col;ctx.fill();circle(p,.43*r);ctx.fillStyle='#edfcff';ctx.fill()
   }
   ctx.globalAlpha=1;
   const active=points[seq];
   circle(active,13+2*sin(clock*3));ctx.strokeStyle='#ffffff';ctx.lineWidth=1.8;ctx.stroke();
   circle(active,19+2*sin(clock*3));ctx.strokeStyle='#73d6ff69';ctx.lineWidth=1.1;ctx.stroke();
   if(spin||blend<1)request()
 }
 function resize(){
   if(!ctx)return;
   d=Math.min(devicePixelRatio||1,1.7);w=canvas.clientWidth;h=canvas.clientHeight;
   canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);request()
 }
 function pick(e){
   const rect=canvas.getBoundingClientRect();
   const distances=points.map(p=>({i:p.i,d:Math.hypot(e.clientX-rect.left-p.x,e.clientY-rect.top-p.y)})).sort((p,q)=>p.d-q.d);
   return distances[0]?.d<16?distances[0].i:-1
 }
 function goTo(action){
   if(action==='open'){dlg.close();const here=view==='investigations';choose(rows[seq].a);if(here)$('detail')?.scrollIntoView?.({block:'start'});return}
   if(action==='pause'){spin=!spin;indicator();request();return}
   seq=(seq+rows.length+(action==='prev'?-1:1))%rows.length;sync()
 }
 function handle(e){
   const t=e.target.closest('button')?.dataset;if(!t)return;
   if(t.star)goTo(t.star);
   if(t.shape!=null){shape=+t.shape;arrange(true)}
   if(t.priority!=null){
     const level=+t.priority;if(level&&!ordered.some(f=>f.priority===level))return;
     rows=level?ordered.filter(f=>f.priority===level):ordered;
     seq=0;hover=-1;
     set('[data-priority]',b=>+b.dataset.priority===level);arrange(false);sync()
   }
 }
 canvas.onpointerdown=e=>{drag={x:e.clientX,y:e.clientY,yaw,tilt};canvas.setPointerCapture(e.pointerId)};
 canvas.onpointermove=e=>{
   if(drag&&shape!==2){
     yaw=drag.yaw+(drag.x-e.clientX)*.012;tilt=drag.tilt+(e.clientY-drag.y)*.01;
     hover=-1
   }else{hover=pick(e);canvas.style.cursor=hover>=0?'pointer':shape===2?'default':'grab'}
   request()
 };
 canvas.onpointerup=e=>{
    if(drag&&Math.hypot(drag.x-e.clientX,drag.y-e.clientY)<6){
      const n=pick(e);if(n>=0){seq=n;sync()}
    }
    drag=null
 };
 canvas.onpointercancel=()=>{drag=null};
 canvas.onpointerleave=()=>{hover=-1;request()};
 canvas.onkeydown=e=>{
   const command=({ArrowLeft:'prev',ArrowUp:'prev',ArrowRight:'next',ArrowDown:'next',Enter:'open',' ':'pause'})[e.key];
   if(command){e.preventDefault();goTo(command)}
 };
 dlg.addEventListener('click',handle);
 const ro=new ResizeObserver(resize);ro.observe(canvas);
 resize();arrange(false);sync();
 if(!ctx){canvas.style.display='none';$('starHint').textContent='Use the previous and next buttons to inspect alerts.'}
 modalStop=()=>{disposed=true;ro.disconnect();cancelAnimationFrame(raf);dlg.removeEventListener('click',handle);dlg.classList.remove('signals')}
}
