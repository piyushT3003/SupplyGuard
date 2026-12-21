function storySteps(){
 const a=lookup(caseId),v=coverage[caseId],result=compare(settings),model=result.best;
 return [
   {title:"Catch the spike.",tag:"Demand", metric:a.ratio.toFixed(2)+'×',unit:"prior daily average",
    text:`On March ${a.day}, SKU ${a.sku} received ${fmt(a.n)} clicks. The previous week averaged ${fmt(a.baseline)} a day. See which channels drove the increase.`,action:"Inspect the alert"},
   {title:"Check the network.",tag:"Availability",metric:v.previous+' → '+v.now,unit:"reporting warehouses",
    text:`The same product disappeared from the availability records of all ${v.previous} warehouses. Check inventory reporting before assuming a stockout.`,action:"Explore the network"},
   {title:"Choose a response.",tag:"Recovery",metric:fmt(model.saved),unit:"units preserved in simulation",
    text:`With ${fmt(settings.units)} units of daily demand and ${fmt(settings.stock)} in stock, ${fmt(result.shortage)} units are exposed over ${settings.horizon} days. ${model.name} ranks first under these assumptions.`,action:"Compare recovery plans"}
 ]
}
function voyage(){
 const slides=storySteps();
 return `<section class="voyage" id="voyage" aria-label="Follow a priority alert">
 <div class="cruiseTop"><div class="eyebrow">${icon('pulse')} March 2018 &nbsp; / &nbsp; Case study</div><h2>One alert, three decisions.</h2><p>Scroll to follow the case or select a step.</p></div>
 <div class="cruiseGrid">
 <div class="flightDeck">
 <div class="flightHUD">
 <div class="waypoints" aria-label="Case study steps">${slides.map((s,i)=>`<button data-hop="${i}" aria-pressed="${i===0}"><b>0${i+1}</b>${s.tag}</button>`).join('')}</div>
 <div class="demoHull"><canvas id="voyager" aria-hidden="true"></canvas><span class="flashRing"></span><span class="crosshair"></span></div>
 <div class="hudFoot"><div id="hudNumber"><strong>${slides[0].metric}</strong><small>${slides[0].unit}</small></div><button data-action="vessel" aria-label="3D view: inspect the ship">${icon('box',19)}<span>3D view</span></button></div>
 </div>
 </div>
 <div class="storySteps">${slides.map((s,i)=>`<article class="leg" id="leg${i}" data-step="${i}"><div><div class="legIndex">0${i+1} <i></i> ${s.tag}</div><h3>${s.title}</h3><p>${s.text}</p><button class="secondary" data-destination="${i}">${s.action}${icon('chev',16)}</button></div></article>`).join('')}</div>
 </div>
 <div class="arrival"><span>SupplyGuard AI</span>${button('enter','Open command center','overview','primary')}<button data-summit>Back to top ${icon('chev',15)}</button></div>
 </section>`
}
function voyagePose(step){
 const p=Math.max(0,Math.min(step,2)),first=p<=1,i=first?0:1;
 const t=p-i,k=t*t*(3-2*t);
 const angle=(a,b,c)=>first?a+(b-a)*k:b+(c-b)*k;
 return {yaw:angle(.59,-.33,-1.03),pitch:angle(.31,1.04,.44),lift:angle(0,0,1)}
}
function startCruise(){
 const root=$('voyage'),deck=root.querySelector('.flightDeck'),hud=root.querySelector('.flightHUD');
 let canvas=$('voyager'),mesh,renderer,fit,frame,old=0,step=0,dest=0,active=-1,time=0,visible=false,disposed=false;
 const slides=storySteps(),legs=[...root.querySelectorAll('.leg')],buttons=[...root.querySelectorAll('[data-hop]')];
 const light=styleMode()!=='cinematic';
 const lean=matchMedia('(max-width: 760px)').matches||navigator.hardwareConcurrency<=4;
 function prepare(){
   if(renderer)return true;
   mesh=freighter();fit=vesselFrame(mesh);
   try{renderer=cargoGPU(canvas,mesh)}catch{}
   if(!renderer){
     const copy=canvas.cloneNode(false);canvas.replaceWith(copy);canvas=copy;
     renderer=cargoCPU(canvas,mesh);hud.dataset.software='true'
   }
   if(!renderer){hud.classList.add('noRenderer');return false}
   canvas.addEventListener('webglcontextlost',()=>{hud.classList.add('noRenderer');visible=false});
   resize();return true
 }
 function resize(){
   if(!renderer)return;
   const d=Math.min(devicePixelRatio||1,lean?1:1.45,1220/Math.max(canvas.clientWidth,1));
   canvas.width=Math.round(canvas.clientWidth*d);canvas.height=Math.round(canvas.clientHeight*d);wake()
 }
 function wake(){if(visible&&!disposed&&!frame)frame=requestAnimationFrame(tick)}
 function tick(now){
   frame=0;if(!visible||disposed||!renderer)return;
   const dt=Math.min(.1,(now-old)*.001);
   if(dt<((hud.dataset.software||lean) ? .05 : .033)){wake();return}
   old=now;
   const still=paused||reduced.matches,stillWater=still||light||document.hidden||$('dialog').open;
   if(!stillWater)time+=dt;
   step+= (dest-step)*(still?1:1-Math.exp(-8*dt));
   const {w,h}={w:canvas.width,h:canvas.height};
   if(w&&h){
     const pose=voyagePose(step);
     const yaw=pose.yaw+(stillWater?0:.055*Math.sin(.62*time));
     const k=fit(w,h,yaw,pose.pitch,pose.lift,1);
     renderer.draw({...pose,w,h,yaw,k,t:time,moving:!stillWater})
   }
   if(!stillWater||Math.abs(step-dest)>.001)wake()
 }
 function scene(){
   const vh=window.innerHeight;
   const centers=legs.map(el=>{const r=el.getBoundingClientRect();return r.top+r.height/2});
   const focus=innerWidth<=760&&vh>510?vh*.735:vh*.5;
   const i=focus<centers[1]?0:1;
   const raw=i+(focus-centers[i])/Math.max(1,centers[i+1]-centers[i]);
   dest=Math.min(2,Math.max(0,raw));
   if(paused||reduced.matches)dest=Math.round(dest);
   const next=Math.round(dest);
   if(next!==active){
     active=next;
     legs.forEach((leg,j)=>leg.classList.toggle('reading',j===next));
     buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(next===j)));
     const num=$('hudNumber');
     num.innerHTML=`<strong>${slides[next].metric}</strong><small>${slides[next].unit}</small>`;
     if(num.animate&&!paused&&!reduced.matches)num.animate([{opacity:.35,translate:'0 5px'},{opacity:1,translate:'0 0'}],{duration:300})
   }
   wake()
 }
 const ro=new ResizeObserver(()=>{if(visible){resize();scene()}});ro.observe(deck);
 const io=new IntersectionObserver(entries=>{
    visible=entries[0].isIntersecting;
    if(visible&&!disposed&&prepare()){scene();wake()}
 },{rootMargin:'90px'});io.observe(deck);
 const move=()=>{if(visible)scene()};
 window.addEventListener('scroll',move,{passive:true});
 document.addEventListener('visibilitychange',wake);$('dialog').addEventListener('close',wake);
 return ()=>{disposed=true;cancelAnimationFrame(frame);io.disconnect();ro.disconnect();renderer?.dispose();window.removeEventListener('scroll',move);document.removeEventListener('visibilitychange',wake);$('dialog').removeEventListener('close',wake)}
}
function jumpStory(i){
 const el=$('leg'+i);if(!el)return;
 if(innerHeight<=510){el.scrollIntoView({block:'center'});return}
 const r=el.getBoundingClientRect();
 const anchor=innerWidth<=760?.735:.5;
 window.scrollTo({top:window.scrollY+r.top+r.height*.5-innerHeight*anchor,behavior:paused||reduced.matches?'instant':'smooth'})
}
function followCase(i){
 focusKey=caseId;
 if(i===0)choose(lookup(caseId));
 if(i===1){showNetwork=true;region='all';go('operations')}
 if(i===2)go('recovery')
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;const d=b.dataset;
 if(d.hop!=null)jumpStory(+d.hop);
 if(d.summit!=null)window.scrollTo({top:0,behavior:paused||reduced.matches?'instant':'smooth'});
 if(d.destination!=null)followCase(+d.destination)
});
