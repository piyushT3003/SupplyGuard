function styleMode(){
 return paused||reduced.matches?'off':readPreference('effects','cinematic')==='light'?'light':'cinematic'
}
function motionMenu(){
 return `<fieldset class="motionChoices"><legend>Motion</legend>${['cinematic','light','off'].map(value=>`<button type="button" data-effect="${value}" aria-pressed="${styleMode()===value}">${value}</button>`).join('')}</fieldset>${reduced.matches?'<p>Device preference for reduced motion is active.</p>':''}`
}
function animateRoute(){
 const replace=()=>{const targeted=targetFile||showNetwork;window.scrollTo(0,0);render();if(!targeted)$('main').focus({preventScroll:true})};
 if($('dialog').open)$('dialog').close();
 if(document.startViewTransition&&styleMode()==='cinematic'&&!document.hidden){
   const trans=document.startViewTransition(replace);
   trans.ready.catch(()=>{});
 }else replace()
}
function extras(){
 const main=$('main');
 if(!main.querySelectorAll)return ()=>{};
 const clean=[],mode=styleMode(),animated=mode!=='off';
 if(view==='home')clean.push(startCruise());
 if(!animated)return ()=>clean.forEach(fn=>fn());
 const progress=$('distanceLine'),mast=$('voyage'),cinema=mode==='cinematic';
 const once=new IntersectionObserver(entries=>{
    for(const entry of entries){
      if(!entry.isIntersecting)continue;
      const el=entry.target;
      once.unobserve(el);
      if(!el.animate||paused||!el.isConnected)continue;
      if(el.matches('.graph,.simulator,.report,.warehouse,.queue'))continue;
      if(el.matches('.trace')){
        el.animate([{strokeDasharray:'1',strokeDashoffset:1},{strokeDasharray:'1',strokeDashoffset:0}],{duration:890,easing:'ease-out'});
      }else{
        el.animate([{opacity:.5,transform:cinema?'perspective(1000px) rotateX(3deg) translateY(19px)':'none'},{opacity:1,transform:'none'}],{duration:cinema?580:220,easing:'cubic-bezier(.17,.78,.21,1)'})
      }
    }
 },{threshold:.06});
 main.querySelectorAll('.leg>div,.cruiseTop,.arrival,.briefing,.graph .trace,.heading .chapter,.service,.starControls,.decision,.priority,.dual>.card').forEach(el=>once.observe(el));
 let frame=0;
 function scroll(){
   if(!frame)frame=requestAnimationFrame(()=>{
     frame=0;
     const span=document.documentElement.scrollHeight-innerHeight;
     progress.style.transform=`scaleX(${span>0?Math.min(1,Math.max(0,scrollY/span)):0})`;
     if(mast&&cinema){
       const v=Math.min(1,Math.max(0,scrollY/Math.max(1,innerHeight)));
       const port=main.querySelector('.port');
       port.style.setProperty('--fade',Math.min(.7,v*v).toFixed(3))
     }
   })
 }
 scroll();window.addEventListener('scroll',scroll,{passive:true});
 clean.push(()=>{once.disconnect();window.removeEventListener('scroll',scroll);cancelAnimationFrame(frame);progress.style.transform='scaleX(0)'});
 return ()=>clean.forEach(fn=>fn())
}
function agentOrb(){
 return `<span class="agentOrb" aria-hidden="true"><i></i><i></i><i></i><i></i><b></b></span>`
}
let magnet=null;
function releaseMagnet(){
 if(!magnet)return;
 magnet.style.removeProperty('translate');magnet=null
}
document.addEventListener('pointermove',e=>{
 if(e.pointerType!=='mouse'||document.body.dataset?.effects!=='cinematic')return;
 const btn=e.target.closest('.calls .enter,.tourBtn i,.landing .start,.beacon,.openSignals,.arrival .primary,.leg .secondary');
 if(btn!==magnet)releaseMagnet();
 if(!btn)return;
 magnet=btn;
 const b=btn.getBoundingClientRect();
 const x=(e.clientX-b.left)/b.width-.5,y=(e.clientY-b.top)/b.height-.5;
 btn.style.translate=`${(x*8).toFixed(2)}px ${(y*7).toFixed(2)}px`
},{passive:true});
document.addEventListener('pointerleave',releaseMagnet);
document.addEventListener('pointerdown',e=>{
 if(document.body.dataset?.effects!=='cinematic'||!e.target.closest)return;
 const btn=e.target.closest('.primary,.secondary,.enter,.modes button,.segment button,.waypoints button,.yard button,.export');
 if(!btn?.animate)return;
 const rect=btn.getBoundingClientRect();
 const dot=document.createElement('i');dot.className='rippleFx';dot.setAttribute('aria-hidden','true');
 dot.style.left=(e.clientX-rect.left)+'px';dot.style.top=(e.clientY-rect.top)+'px';
 btn.append(dot);
 const ripple=dot.animate([{transform:'translate(-50%,-50%) scale(0)',opacity:.72},{transform:`translate(-50%,-50%) scale(${Math.max(rect.width,rect.height)*2.2})`,opacity:0}],{duration:610,easing:'ease-out'});
 ripple.onfinish=ripple.oncancel=()=>dot.remove()
});
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b?.dataset.effect)return;
 paused=b.dataset.effect==='off'||reduced.matches;
 if(b.dataset.effect!=='off')save('effects',b.dataset.effect);
 save('paused',paused);releaseMagnet();$('dialog').close();render();notify(reduced.matches?'Reduced motion is active':'Motion updated')
});
