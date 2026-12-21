// Compact isometric illustrations use the same projection and palette across sections.
function sceneBadge(page){
 const shades=[['#abf5ff','#29a5d5','#146398'],['#78fff0','#1eb8ab','#107e92'],['#648fdc','#21518e','#16315c'],['#ffce92','#dc7946','#98482d']];
 function prism(x,y,r,h,i=0){
   const [top,left,right]=shades[i],q=r*.48;
   return `<g transform="translate(${x} ${y})"><path d="M${-r} 0L0 ${q}v${-h}L${-r} ${-h}Z" fill="${left}"/><path d="M${r} 0L0 ${q}v${-h}L${r} ${-h}Z" fill="${right}"/><path d="M${-r} ${-h}l${r} ${-q} ${r} ${q} ${-r} ${q}Z" fill="${top}"/><path d="M${-r} ${-h}l${r} ${q} ${r} ${-q}M0 ${q-h}v${h}" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width=".8"/></g>`
 }
 const repeat=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('');
 const orbit=`<g fill="none" stroke="#67cdff"><ellipse cx="169" cy="105" rx="127" ry="36" opacity=".23"/><ellipse class="orbLine" cx="169" cy="105" rx="120" ry="32" stroke-dasharray="28 12 2 7" opacity=".75"/></g>`;
 const plate=prism(169,106,61,6,2)+prism(169,99,54,3,0)+prism(169,96,54,6,2);
 let art='';
 if(page==='investigations'){
   art=orbit+plate+`<g class="bob">${prism(169,76,39,38)}<path fill="#0c4065" opacity=".7" d="M148 28l39 19v16l6-3V44l-39-19Z"/><path fill="#dcfcff" d="M138 54l14 7v6l-14-7Z"/></g><g class="scanner"><path d="M105 52L169 22L233 52L169 83Z" fill="#4df8e82f" stroke="#83fff6" stroke-width="1.8"/></g>`
 }else if(page==='demand'){
   const v=data.trend.slice(day-7,day).map(r=>r.n),max=Math.max(...v);
   const trend=v.map((n,i)=>[59+i*35,113-i*3-68*n/max]);
   art=repeat(7,i=>`<g class="cityRise" style="--i:${i}">${prism(trend[i][0],119-i*3,16,68*v[i]/max,i===6?1:2)}</g>`)+`<path class="trendLight" pathLength="1" fill="none" stroke="#8ff5ff" stroke-width="2" d="M${trend.map(([x,y])=>[x,y-10]).join('L')}"/>`+trend.map(([x,y])=>`<circle cx="${x}" cy="${y-10}" r="3.5" fill="#dcffff"/>`).join('')
 }else if(page==='operations'){
   art=orbit+repeat(3,i=>repeat(5,j=>`<g class="cityRise" style="--i:${j+2*i}">${prism(108+j*29+i*23,80+i*19-j*3,21,[21,42,58,26,32,52,25,40,20,20,12,19,18,32,12][i*5+j],(i+j)%3)}</g>`))
 }else if(page==='recovery'){
   art=`<g transform="translate(0 4)"><path d="M4 112H331M57 126H292" stroke="#317ea6"/><path class="drive" d="M23 118H314" stroke="#7cf7fb" stroke-dasharray="32 10" stroke-width="2"/>
   <g class="engine"><path fill="#155880" d="M206 56h32l20 29v16h-52Z"/><path fill="#66e2ff" d="M210 50h29l18 32h-47Z"/><path fill="#0c3958" d="M216 55h21l12 20h-33Z"/><path fill="#d7fbff" d="M250 87h10v6h-10Z"/>
   <path fill="#077daf" d="M78 36h124v55H78Z"/><path fill="#9aefff" d="M78 36l12-9h124l-12 9Z"/><path fill="#0e4e79" d="M202 36l12-9v23h-8v41h-4Z"/>
   ${repeat(22,i=>`<rect x="${82+5.4*i}" y="40" width="2.2" height="46" fill="#80e8ff" opacity=".32"/>`)}
   <path fill="#d4f7ff" d="M74 92H206V98H74Z"/><path d="M90 86v5H78v-5Z" fill="#ff9454"/></g>
   ${[99,125,233].map(x=>`<circle cx="${x}" cy="99" r="12" fill="#061225" stroke="#5587aa"/><circle cx="${x}" cy="99" r="5.5" fill="#9ce6ff" stroke="#395b7d" stroke-width="3"/>`).join('')}
   <path d="M261 87L330 76v25l-69-9Z" fill="url(#beam)"/></g>`
 }else if(page==='model'){
   const rate=1-data.alerts.length/data.metrics.candidates;
   art=`<g transform="translate(163 77)"><circle r="62" fill="#092340" stroke="#276992"/><circle r="55" fill="none" stroke="#4caece" stroke-dasharray="1 4" stroke-width="5"/><circle r="44" fill="none" stroke="#23527a" stroke-width="8"/><circle class="measure" pathLength="1" transform="rotate(-90)" r="44" fill="none" stroke="#69efda" stroke-linecap="round" stroke-width="8" stroke-dasharray="${rate} 1"/><text x="0" y="2" text-anchor="middle" font-size="19" font-weight="600" fill="white">${pct(rate)}</text><text y="17" text-anchor="middle" fill="#9ee8f5" font-size="9">fewer alerts</text></g>`
 }else{
   art=orbit+`<g transform="translate(168 95) scale(1 .48) rotate(-35)"><rect x="-69" y="-80" width="138" height="160" rx="12" fill="#174775" stroke="#548cba"/></g>`+
   repeat(2,i=>`<g class="paper" style="--i:${i}"><g transform="translate(168 ${79-i*18}) scale(1 .48) rotate(-35)"><rect x="-69" y="-80" width="138" height="160" rx="12" fill="${i?'#bff5ff':'#458ecb'}" stroke="#e3ffff" stroke-width="2"/>${repeat(3,j=>`<path d="M-51 ${j*16-58}h${98-j*19}" stroke="#1975a7" stroke-width="6"/>`)}${repeat(5,j=>`<rect x="${-49+j*20}" y="${44-j*9}" width="14" height="${10+j*9}" fill="${j===4?'#00a999':'#1d87bd'}"/>`)}</g></g>`)
 }
 return `<svg class="holo" aria-hidden="true" viewBox="0 0 337 155"><defs><linearGradient id="beam"><stop stop-color="#bdefff" stop-opacity=".75"/><stop offset="1" stop-color="#87e5ff" stop-opacity="0"/></linearGradient></defs>${art}</svg>`
}
function polish(){
 const root=$('main');
 if(!root.querySelectorAll)return;
 const intro=root.querySelector('.heading');
 if(intro&&view!=='home'){
   const idx=tabs.findIndex(([id])=>id===view);
   intro.insertAdjacentHTML('afterbegin',`<div class="chapter">${icon(tabs[idx][2],15)} SupplyGuard &nbsp; / &nbsp; 0${idx+1}</div>`);
   intro.insertAdjacentHTML('beforeend',sceneBadge(view))
 }
 if(styleMode()!=='cinematic'||!root.animate)return;
 for(const [i,el] of [...root.querySelectorAll('.stat,.yard button,.plan,.hub')].entries()){
   el.animate([{opacity:.35,translate:'0 8px'},{opacity:1,translate:'0 0'}],{duration:460,easing:'cubic-bezier(.21,.8,.3,1)',delay:Math.min(i*47,340),fill:'backwards'})
 }
 for(const el of root.querySelectorAll('.landingStats strong,.stat strong')){
   const original=el.textContent,s=original.replaceAll(',',''),m=s.match(/^([\d.]+)([%M]?)$/);
   if(!m)continue;
   const n=+m[1],places=m[1].split('.')[1]?.length||0,format=new Intl.NumberFormat('en-US',{minimumFractionDigits:places,maximumFractionDigits:places});
   const t=performance.now();
   el.setAttribute('aria-label',original);
   function count(now){
     if(!el.isConnected)return;
     const phase=Math.min(1,Math.max(0,(now-t)/830));
     if(phase===1||paused){el.textContent=original;return}
     el.textContent=format.format(n*(1-(1-phase)**4))+m[2];requestAnimationFrame(count)
   }
   requestAnimationFrame(count)
 }
}
let raised=null,cursorFrame;
document.addEventListener('pointermove',e=>{
 if(e.pointerType!=='mouse'||document.body.dataset?.effects!=='cinematic'||cursorFrame)return;
 cursorFrame=requestAnimationFrame(()=>{
   cursorFrame=null;
   const target=e.target.closest?.('.stat,.hub,.heading,.primary,.landingStats,.yard button,.briefing,.simulator');
   if(raised!==target&&raised){raised.removeAttribute('data-hover');raised=null}
   if(!target||!target.isConnected)return;
   raised=target;
   const b=target.getBoundingClientRect(),x=(e.clientX-b.left)/b.width,y=(e.clientY-b.top)/b.height;
   target.style.setProperty('--mx',x*100+'%');target.style.setProperty('--my',y*100+'%');
   target.style.setProperty('--ax',(y-.5)*-8+'deg');target.style.setProperty('--ay',(x-.5)*9+'deg');
   target.dataset.hover='on'
 })
},{passive:true});
document.addEventListener('pointerleave',()=>{raised?.removeAttribute('data-hover');raised=null});
document.addEventListener('click',e=>{
 if(paused||reduced.matches||!e.target.closest)return;
 const el=e.target.closest('.primary,.enter,.hub i,.start,.secondary,.yard button');
 if(!el?.animate)return;
 el.animate([{filter:'brightness(1.6)'},{filter:'brightness(1)'}],{duration:430})
});
