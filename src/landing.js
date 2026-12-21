function landing(){
 const values=[['box',fmt(data.totals.products),'Products'],['click',(data.totals.total/1e6).toFixed(2)+'M','Clicks analysed'],['pulse',data.alerts.length,'Demand alerts']];
 const hub=(iconName,caption,action)=>`<button class="hub" data-action="${action}"><i>${icon(iconName,27)}</i><span>${caption}</span></button>`;
 return `<section class="port"><div class="seascape"></div><canvas id="routes" aria-hidden="true"></canvas>
 <div class="intro"><h1><span>Monitor demand.</span> <span>Investigate risk.</span> <span><em>Take action.</em></span></h1>
 <p>Spot unusual demand, check availability<br> and compare recovery plans.</p>
 <div class="calls">${button('enter','Command center','chev','enter')}${button('tour','Guided tour','play','voyageLink')}</div></div>
 <button class="beacon" data-action="vessel" aria-label="Inspect cargo ship in 3D">${icon('box',18)}<span>Inspect vessel</span></button>
 <div class="hubs upper">${hub('search','Investigate','investigate')}${hub('chart','Analytics','analytics')}${hub('file','Reports','reports')}</div>
 <div class="hubs lower">${hub('box','Inventory','warehouse')}${hub('audit','Delivery','delivery')}${hub('globe','Network','network')}</div>
 <div class="portBase"><div class="landingStats">${values.map(([ic,n,t])=>`<div>${icon(ic,34)}<strong>${n}</strong><span>${t}</span></div>`).join('')}</div>
 <button data-action="vessel" class="tourBtn"><i>${icon('play',24)}</i><span><b>Explore in 3D</b><small>Rotate the ship and lift its cargo.</small></span></button>
 <button class="motion" data-action="motion" aria-label="${paused?'Play':'Pause'} motion" title="${paused?'Play':'Pause'} motion">${icon(paused?'play':'pause',16)}</button></div><button class="trailStart" data-hop="0">Follow an alert ${icon("chev",13)}</button></section>${voyage()}`
}
let modalStop=()=>{};
function network(){
 const dialog=$('dialog');
 dialog.classList.add('tour');
 dialog.innerHTML=`<div class="spread"><h2 id="dialogTitle">Global network</h2><button data-action="close" aria-label="Close">${icon('close')}</button></div><canvas id="earth" tabindex="0" aria-label="Illustrative globe. Drag or press arrow keys to rotate."></canvas><p>Drag to rotate the globe. Routes illustrate logistics connections and do not represent recorded JD.com shipments.</p>`;
 dialog.showModal();modalStop=networkGlobe($('earth'),paused)
}
let stage=0,timer,tourPaused=false;
function tour(reset=true){
 modalStop();modalStop=()=>{};$('dialog').classList.remove('vessel');
 if(reset){stage=0;tourPaused=paused}
 clearTimeout(timer);
 const a=queue(31)[0],f=investigate(a,null);
 const frames=[
  ['Detect','On March 31, SKU '+a.sku+' recorded '+fmt(a.n)+' clicks, '+a.ratio.toFixed(2)+' times its previous daily average.',chart(data.history[a.sku].slice(-8),24,Array(8).fill(a.baseline))],
  ['Investigate',f.checks[1][1],f.mix.map(c=>`<div class="bar"><span>${c.name}</span><div><i style="width:${Math.min(100,Math.abs(c.lift)/f.mix[0].lift*100)}%"></i></div><b>${fmt(c.lift)}</b></div>`).join('')],
  ['Resolve',f.action,'<div class="insight">Click activity alone cannot confirm a stockout. Check the warehouse evidence in Investigations before planning a response.</div>']
 ];
 const [title,text,body]=frames[stage];
 $('dialog').classList.add('tour');
 $('dialog').innerHTML=`<div class="spread"><div class="eyebrow">March 31 &nbsp; / &nbsp; ${stage+1} of 3</div><button aria-label="Close" data-action="close">${icon('close')}</button></div><h2 id="dialogTitle">${title}</h2><p>${text}</p>${body}<div class="spread controls">${stage<2?button('hold',tourPaused?'Play':'Pause',tourPaused?'play':'pause','text'):button('tour','Replay','reset','text')}${stage>0?button('back','Back','','secondary'):''}${stage<2?button('next','Next','','primary'):button('openCase','Open investigation','scan','primary')}</div>`;
 if(!$('dialog').open)$('dialog').showModal();
 modalStop();
 const panel=document.createElement('canvas');panel.id=stage===0?'demoScene':'earth';panel.setAttribute('aria-hidden','true');
 $('dialogTitle').before(panel);
 modalStop=stage===0?sortingLine(panel,tourPaused):networkGlobe(panel,tourPaused);
 if(!tourPaused&&stage<2)timer=setTimeout(()=>{stage++;tour(false)},6500)
}
document.getElementById('dialog').addEventListener('close',()=>{clearTimeout(timer);modalStop();modalStop=()=>{};$('dialog').classList.remove('tour');$('dialog').classList.remove('vessel')});
