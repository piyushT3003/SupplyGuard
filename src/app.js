const $=id=>document.getElementById(id);
const shapes={
 globe:'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0M2.5 12h19M12 2.5q-9 9.5 0 19 9-9.5 0-19M5 6.5q7 3 14 0M5 17.5q7-3 14 0',
 overview:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
 search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6',
 audit:'M2 5h12v12H8M4 17H2V9M14 9h4l4 5v3h-2M14 17h2M8 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0M20 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
 lab:'M9 3h6M10 3v7L4 19q-1 2 2 2h12q3 0 2-2l-6-9V3M7 15h10',
 calendar:'M4 5h16v16H4zM8 3v4M16 3v4M4 10h16M8 14h2M14 14h2M8 17h2',
 down:'M7 10l5 5 5-5', export:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
 pause:'M8 5v14M16 5v14',play:'M7 4l12 8-12 8z',pulse:'M2 12h5l3-8 4 16 3-8h5',
 click:'m8 8 12 5-5 2-2 5zM4 4l1 1M9 2v2M2 9h2M13 5l2-2M3 15l2-2',
 box:'m3 7 9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5M12 12v10M7.5 4.5l9 5',
 bolt:'M14 2 4 14h7l-1 8 10-12h-7z',
 users:'M15 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M3 21v-2q0-4 5-4h6q5 0 5 4v2M18 5q5 3 0 6M20 15q3 1 3 5',
 scan:'M3 8V4h5M16 4h5v4M3 16v4h5M16 20h5v-4M2 12h20M8 9v6M12 9v6M16 9v6',
 check:'m4 12 5 5L20 6',close:'M5 5l14 14M5 19 19 5',chev:'m9 6 6 6-6 6',
 stars:'M10 3q0 9 8 9-8 0-8 9 0-9-8-9 8 0 8-9ZM19 2v6M16 5h6',
 file:'M5 3h9l5 5v13H5zM14 3v6h5M9 13h6M9 17h4',reset:'M4 4v6h6M4 10a8 8 0 1 1 2 8',
 chart:'M4 19V9M10 19V4M16 19v-7M22 19V7'
};
function icon(name,size=18){
 return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="${name==='pause'?3:1.8}" stroke-linecap="round" stroke-linejoin="round"><path d="${shapes[name]}"/></svg>`
}
const tabs=[['overview','Overview','overview'],['investigations','Investigations','search'],['demand','Demand','chart'],['operations','Fulfilment','audit'],['recovery','Recovery','reset'],['model','Evaluation','lab'],['reports','Reports','file']];
const routes=()=>tabs.find(r=>r[0]===location.hash.slice(1))?.[0]||'home';
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let session=false;
function readPreference(k,defaultValue){
 try{return JSON.parse(localStorage.getItem('sg2:'+k))??defaultValue}catch{session=true;return defaultValue}
}
function save(k,v){
 try{localStorage.setItem('sg2:'+k,JSON.stringify(v))}catch{session=true;$('storage').textContent='Session only · Export to keep reviews'}
}
const days=[...new Set(data.alerts.map(a=>a.day))].sort((a,b)=>a-b);
let day=31,selected='',period=14,view=routes(),filter='all',term='',order='lift',range='day';
let paused=reduced.matches||readPreference('paused',false),reviews=readPreference('reviews',{}),stop=()=>{},timeout;
if(!reviews||typeof reviews!=='object'||Array.isArray(reviews))reviews={};
const complete=r=>!!reviews[key(r)]?.done;
let audit=data.delivery.missing?null:data.delivery,inventory=null,auditLabel=audit?'Source files':'',busy=false;
const queue=(d=day)=>data.alerts.filter(a=>a.day===d);
function list(){
 return (range==='day'?queue():data.alerts.slice()).filter(r=>(filter==='all'||(filter==='done')===complete(r))&&r.sku.toLowerCase().includes(term.trim().toLowerCase())).sort((a,b)=>b[order]-a[order]||b.day-a.day)
}
function notify(s){$('toast').textContent=s;$('toast').classList.add('show');clearTimeout(timeout);timeout=setTimeout(()=>$('toast').classList.remove('show'),2600)}
function go(next){if(next===view)render();else location.hash='#'+next}
function choose(r){focusKey=selected=key(r);range='day';filter='all';term='';day=r.day;go('investigations')}
function button(action,label,ic='',css=''){return `<button type="button" class="${css}" data-action="${action}">${ic?icon(ic):''}${label}</button>`}
function select(id,opts,value,label){
 return `<label class="select">${id==='date'?icon('calendar'):''}<select id="${id}" aria-label="${label}">${opts.map(([v,name])=>`<option value="${v}" ${v===value?'selected':''}>${name}</option>`).join('')}</select>${icon('down',16)}</label>`
}
function updateNavigation(){
 $('nav').innerHTML=(view==='home'?tabs.filter(([id])=>['overview','investigations','operations','reports'].includes(id)):tabs).map(([id,label,ic])=>`<a title="${label}" aria-label="${label}" href="#${id}" ${view===id?'aria-current="page"':''}>${icon(ic,17)}<span>${label}</span></a>`).join('');
 const replay=['overview','investigations','demand'].includes(view);
 $('tools').innerHTML=view==='home'?button('enter','Get started'+icon('chev',15),'','start'): (replay&&!(view==='investigations'&&range==='all')?select('date',Array.from({length:10},(_,i)=>[31-i,`Mar ${31-i}, 2018`]),day,'Replay date'):'')+
 button('vessel',icon('box',16)+' 3D','','shipShortcut')+button('export',`<span>${view==='model'?'Export all':'Export'}</span>`,'export','export')+
 `<span class="divider"></span><button type="button" class="avatar" data-action="workspace" aria-label="Review history and settings">PT</button>`;
 if(view!=='home')$('nav').innerHTML+=button('toggleNav','Collapse','chev','toggleNav');
 if(view!=='home')$('tools').querySelector('.export').setAttribute('aria-label',view==='operations'?'Export audit summary':'Export current view');
 $('storage').textContent=session?'Session only · Export to keep reviews':connected?'Connected · Server workspace':'Reviews saved on this device';
}
const colors=['#67ceff','#58dfcd','#ffac75','#82baff'];
function spark(values,index){
 const lo=Math.min(...values),hi=Math.max(...values),id='s'+index;
 const p=values.map((v,i)=>[2+i*96/Math.max(1,values.length-1),30-25*(v-lo)/(hi-lo||1)]);
 const path=curve(p);
 return `<svg class="spark" aria-hidden="true" viewBox="0 0 102 39"><defs><linearGradient id="${id}" x2="0" y2="1"><stop stop-color="${colors[index]}" stop-opacity=".34"/><stop offset="1" stop-color="${colors[index]}" stop-opacity="0"/></linearGradient></defs><path d="${path} L${p.at(-1)[0]} 39H2Z" fill="url(#${id})"/><path d="${path}" fill="none" stroke="${colors[index]}" stroke-width="2.1" stroke-linecap="round"/><circle cx="${p.at(-1)[0]}" cy="${p.at(-1)[1]}" r="2.6" fill="${colors[index]}"/></svg>`
}
function curve(pts){
 return pts.map(([x,y],i)=>{
  if(!i)return `M${x} ${y}`;
  const [a,b]=pts[i-1],m=(a+x)/2;
  return `C${m} ${b} ${m} ${y} ${x} ${y}`
 }).join(' ')
}
function kpi(name,ic,series,i){
 const val=series.at(-1),prev=series.at(-2),change=i===3?(val-prev)*100:100*(val-prev)/prev;
 const label=prev===undefined||!Number.isFinite(change)?'First replay day':`${change>0?'+':''}${change.toFixed(1)}${i===3?' pp':'%'} <small>vs Mar ${day-1}</small>`;
 return `<article class="stat card" style="--tone:${colors[i]}"><div class="inline"><i class="glyph">${icon(ic,17)}</i>${name}</div><strong>${i===3?pct(val):fmt(val)}</strong><div class="delta">${label}</div>${spark(series,i)}</article>`
}
function chart(series,first,baseline=false){
 const mobile=innerWidth<620,W=mobile?380:730,H=mobile?209:220,pad=mobile?46:51,width=W-pad-20;
 const peak=Math.max(1,...series,...(baseline||[])),unit=10**Math.floor(Math.log10(peak/4));
 const step=Math.ceil(peak/4/unit)*unit,max=step*4;
 const X=i=>pad+width*i/(series.length-1),Y=v=>H-30-(H-48)*v/max;
 const coords=arr=>arr.map((v,i)=>[X(i),Y(v)]),path=curve(coords(series));
 const ticks=Array.from({length:5},(_,i)=>{const n=i*step;return `<path d="M${pad} ${Y(n)}H${W-20}" stroke="#27435a" stroke-dasharray="3 5"/><text x="${pad-12}" y="${Y(n)+4}" text-anchor="end">${n>=1e6?n/1e6+'m':n>=1000?n/1000+'k':n}</text>`}).join('');
 const interval=Math.ceil((series.length-1)/(mobile?4:7));
 const points=series.map((n,i)=>{
  const show=(series.length-1-i)%interval===0;
  const label=`Mar ${first+i} · ${fmt(n)} clicks${baseline?' · '+fmt(baseline[i])+' average':''}`;
  return `${show?`<text x="${X(i)}" y="${H-6}" text-anchor="middle">${mobile?first+i:'Mar '+(first+i)}</text>`:''}<g class="point" tabindex="0" role="img" aria-label="${label}" data-tip="${label}" data-x="${X(i)/W*100}"><rect x="${X(i)-width/(series.length-1)/2}" y="0" width="${width/(series.length-1)}" height="${H-29}" fill="transparent"/><path d="M${X(i)} 12V${H-30}" stroke="#81dcff" stroke-dasharray="3 3"/><circle cx="${X(i)}" cy="${Y(n)}" r="5" stroke="#dcf9ff" stroke-width="2" fill="#34beef"/></g>`
 }).join('');
 return `<div class="plot"><svg viewBox="0 0 ${W} ${H}" role="group" aria-label="Daily clicks for March ${first} to ${first+series.length-1}"><defs><linearGradient id="area" x2="0" y2="1"><stop stop-color="#36a3ff" stop-opacity=".4"/><stop offset="1" stop-color="#36a3ff" stop-opacity=".015"/></linearGradient></defs>${ticks}<path d="${path}V${H-30}H${pad}Z" fill="url(#area)"/>${baseline?`<path d="${curve(coords(baseline))}" fill="none" stroke="#5ecfc3" stroke-width="2" stroke-dasharray="6 5"/>`:''}<path d="${path}" class="trace" pathLength="1" fill="none" stroke="#75d8ff" stroke-width="3.1" stroke-linecap="round"/>${points}</svg><output class="tip"></output></div>`
}
function item(a,i,active=false){
 const main=deltas(a)[0],done=complete(a);
 return `<button data-key="${key(a)}" class="row ${active?'selected':''}" ${active?'aria-pressed="true"':''}><span class="box" style="--tone:${colors[i%4]}">${icon(done?'check':'box',21)}</span><span class="identity"><b>${esc(a.sku)}</b><small>${view==='investigations'?'Mar '+a.day+' · ':''}${done?'Reviewed':main.name+' · +'+fmt(a.lift)+' clicks'}</small></span><span class="ratio">${a.ratio.toFixed(2)}×</span>${icon('chev',15)}</button>`
}
function overview(){
 const q=queue(),current=data.trend[day-1],trend=data.trend.slice(day-10,day);
 const daysBack=Math.min(period,day-7),start=day-daysBack;
 const ar=data.trend.slice(start,day);
 return `<section class="hero"><canvas aria-hidden="true" id="scene"></canvas><div class="copy"><div class="eyebrow">${icon('pulse',17)} Historical replay &nbsp; / &nbsp; March ${day}</div><h1>Demand overview</h1><p><b>${q.length} ${q.length===1?'product':'products'}</b> flagged for unusual activity across ${fmt(current.active)} active SKUs.</p>${button('investigate','Investigate alerts','scan','primary')}</div><button class="motion" data-action="motion" aria-label="${paused?'Play':'Pause'} animation" title="${paused?'Play':'Pause'} animation">${icon(paused?'play':'pause',15)}</button></section>
 <section class="metrics">${kpi('Daily clicks','click',trend.map(v=>v.n),0)}${kpi('Active SKUs','box',trend.map(v=>v.active),1)}${kpi('Demand alerts','bolt',trend.filter(v=>v.day>=22).map(v=>queue(v.day).length),2)}${kpi('Anonymous share','users',trend.map(v=>v.anon/v.n),3)}</section>
 ${command()}<section class="panels"><article class="card graph"><div class="spread"><h2>Click activity</h2><div class="segment">${[7,14,21].filter(n=>n<=day-7).map(n=>`<button data-period="${n}" aria-pressed="${n===period}">${n}D</button>`).join('')}</div></div>
 <div class="legend"><span>Daily clicks</span><span>Prior 7-day average</span></div>
 ${chart(ar.map(d=>d.n),start+1,ar.map(d=>mean(data.trend.slice(d.day-8,d.day-1).map(v=>v.n))))}
 <div class="graphfooter spread"><span>March ${start+1}–${day}, 2018</span><span><b>${fmt(ar.reduce((s,d)=>s+d.n,0))}</b> total clicks</span></div></article>
 <article class="card priority"><div class="spread"><h2>Priority alerts</h2>${button('investigate','View all','', 'text')}</div><p class="muted">Ranked by clicks above baseline</p>${q.slice(0,4).map((r,i)=>item(r,i)).join('')||'<p>No alerts for this date.</p>'}</article></section>`
}

function heading(title,description){return `<div class="heading"><h1>${title}</h1><p>${description}</p></div>`}
function detail(r){
 const mix=deltas(r),done=complete(r);
 return `<article class="card detail" id="detail"><div class="spread"><div><div class="eyebrow">March ${r.day} &nbsp; / &nbsp; ${done?'Reviewed':'Open alert'}</div><h2>SKU ${esc(r.sku)}</h2></div>${button('review',done?'Reopen':'Mark reviewed',done?'reset':'check','primary')}</div>
 <div class="summary"><div>Clicks<b>${fmt(r.n)}</b></div><div>Prior mean<b>${fmt(r.baseline)}</b></div><div>Multiplier<b>${r.ratio.toFixed(2)}×</b></div><div>Percentile<b>${r.rank.toFixed(2)}</b></div></div>
 ${chart(data.history[r.sku].slice(r.day-8,r.day),r.day-7,Array(8).fill(r.baseline))}
 ${caseCard(r)}<div class="inline ratings"><small>Rate the recommendation</small>${['Useful','Unhelpful'].map(v=>`<button class="secondary" data-rating="${v}" aria-pressed="${reviews[key(r)]?.label===v}">${v}</button>`).join('')}</div>
 <h3>Change by channel</h3><p class="muted">Daily clicks compared with the previous seven-day mean</p>
 ${mix.map(c=>`<div class="bar"><span>${c.name}</span><div><i class="${c.lift<0?'negative':''}" style="width:${100*Math.abs(c.lift)/Math.max(...mix.map(m=>Math.abs(m.lift)))}%"></i></div><b>${c.lift>0?'+':''}${fmt(c.lift)}</b></div>`).join('')}
 <label class="notes">Review notes<textarea id="notes" rows="3" maxlength="1500" placeholder="Record a finding or next step…">${esc(reviews[key(r)]?.note||'')}</textarea></label>
 <div class="spread"><small id="saved">${session?'Session only':'Saved locally as you type'}</small>${button('case','Export case','file','secondary')}</div></article>`
}
function investigations(){
 return heading('Investigations','Compare each product with its own seven-day baseline and record your findings.')+
 `<div class="cases"><article class="card queue"><div class="signalGate">${signalButton()}</div><div class="spread"><h2 id="count">Alerts</h2>${select('range',[['day','Selected day'],['all','All 10 days']],range,'Time range')}</div>
 <label class="search">${icon('search')}<input type="search" aria-label="Find SKU" autocomplete="off" id="term" value="${esc(term)}" placeholder="Search SKU"></label>
 <div class="spread">${select('filter',[['all','All statuses'],['new','Open'],['done','Reviewed']],filter,'Review status')}${select('sort',[['lift','Extra clicks'],['ratio','Multiplier'],['rank','Percentile']],order,'Sort by')}</div><div id="results"></div></article><div id="case"></div></div>`
}
function fillCases(){
 const rows=list(),r=rows.find(a=>key(a)===selected)||rows[0];
 selected=r?key(r):'';
 $('count').textContent=rows.length+' alerts';
 const scroll=$('results').scrollTop;
 $('results').innerHTML=rows.map((a,i)=>item(a,i,key(a)===selected)).join('')||'<p>No matching alerts.</p>';
 $('results').scrollTop=scroll;
 $('case').innerHTML=r?detail(r):`<article class="card empty"><h2>No matching alerts</h2><p>Try a different date, SKU or status.</p>${button('clear','Clear filters','reset','secondary')}</article>`;
 $('tools').querySelector('.export').disabled=!rows.length
}
function summary(pairs){return `<div class="summary">${pairs.map(([a,b])=>`<div>${a}<b>${b}</b></div>`).join('')}</div>`}
function auditReport(d){
 const eligible=d.late+d.on_time;
 return `<article class="card full"><div class="spread"><h2>Delivery performance</h2><span class="tag">${auditLabel}</span></div>
 ${summary([['Orders',fmt(d.orders)],['On time',fmt(d.on_time)],['Late',fmt(d.late)],['Late rate',eligible?pct(d.late/eligible):'N/A']])}
 <p>Excluded from the rate: ${fmt(d.unknown)} unknown outcomes, ${fmt(d.special)} special one-day promises and ${fmt(d.invalid)} invalid dates or promises.</p>
 ${d.late_value!=null?`<p>Late orders with valid prices accounted for CNY ${fmt(d.late_value)} in gross order value. ${fmt(d.unpriced)} late orders lacked reliable prices. This measures exposure, not loss.</p>`:''}
 <h3>Longest delays · up to 20 orders</h3>${d.examples.length?`<div class="table"><table><thead><tr><th>Order</th><th>Due</th><th>Delivered</th><th>Packages</th><th>Days late</th></tr></thead><tbody>${d.examples.map(r=>`<tr><td>${esc(r.id)}</td><td>${r.due}</td><td>${r.completed}</td><td>${r.packages}</td><td>${r.days_late}</td></tr>`).join('')}</tbody></table></div>`:'<p>No late orders recorded.</p>'}</article>`
}
function upload(id,title,fields){
 return `<label class="upload">${title}<small>${fields}</small><input type="file" id="${id}" accept=".csv,text/csv"></label>`
}
function operations(){
 const changes=inventory?data.alerts.filter(a=>inventory[key(a)]).sort((a,b)=>b.day-a.day):[];
 return heading('Fulfilment','Audit delivery promises and warehouse coverage. Files are processed on this device and cleared on reload.')+
 `<div class="dual"><article class="card"><div class="inline">${icon('audit',23)}<h2>Delivery audit</h2></div><p>Use both JD.com exports or run the five-order demonstration.</p>
 ${upload('orders','Order lines','order_ID, order_date, promise')}${upload('deliveries','Package arrivals','order_ID, package_ID, arr_time')}
 <div class="inline">${button('fetchOrders','Fetch verified files','export','secondary')}${button('audit','Run audit','scan','primary')}${button('demo','Use demo','play','secondary')}</div></article>
 <article class="card"><div class="inline">${icon('box',23)}<h2>Warehouse coverage</h2></div><p>Compare end-of-day warehouse counts for the flagged products with the previous day. Only use a complete March 2018 inventory file.</p>
 ${upload('inventory','Inventory availability','sku_ID, date, dc_ID')}${button('inventory','Check inventory','box','primary')}
 <p class="muted">Availability records show which warehouses held a product. They do not include stock quantities.</p></article></div>
 <div id="feedback" role="status"></div><div id="mapPanel">${networkPanel()}</div>
 ${audit?auditReport(audit):''}
 ${inventory?`<article class="card full inventoryResults"><h2>Warehouse coverage · ${changes.length} product-days</h2><p>These counts are also included in each matching investigation.</p><div class="table"><table><thead><tr><th>Date</th><th>SKU</th><th>Previous</th><th>Current</th><th>Change</th></tr></thead><tbody>${changes.map(a=>{const c=inventory[key(a)];return `<tr><td>Mar ${a.day}</td><td>${esc(a.sku)}</td><td>${c.previous}</td><td>${c.now}</td><td>${c.now-c.previous}</td></tr>`}).join('')}</tbody></table></div></article>`:''}
 <article class="card full"><h2>Audit rules</h2><p>Each order counts once, even when it has several lines or packages. The last recorded arrival determines completion. A missing arrival, duplicate package ID within an order or arrival before the order date gives an unknown result. Entirely absent packages cannot be detected when another package is present.</p><p>Promises longer than one day use calendar days. One-day promises have separate hourly cutoffs. Only observed, eligible outcomes enter the late rate.</p><a class="link" target="_blank" rel="noopener noreferrer" href="https://huggingface.co/datasets/a6687543/MSOM_Data_Driven_Challenge_2020/tree/main">JD.com source files</a></article>`
}
function model(){
 const t=data.totals;
 return heading('Model lab','Explore the scoring rules against the historical replay. Changes here leave the original alert queue intact.')+benchmark()+
 `<article class="card full"><h2>Isolation Forest</h2>
 ${summary([['March clicks',fmt(t.total)],['Distinct SKUs',fmt(t.products)],['Training rows',fmt(data.train)],['Flagged SKUs',fmt(Object.keys(data.history).length)]])}
 <div class="dual"><div><h3>March 8–21 · Training</h3><p>The model uses 120 trees and five inputs: daily clicks, the prior week’s mean, their ratio, variation-adjusted lift and anonymous share. Products need seven days of history and at least 10 average clicks per day.</p></div>
 <div><h3>March 22–31 · Replay</h3><p>Alerts need at least twice the prior mean, 100 extra clicks and a score in the highest 1% of training scores. A percentile measures rarity. It does not predict a stockout or prove a sale.</p></div></div></article>
 <div class="dual"><article class="card"><h2>Threshold simulator</h2><p>Apply stricter limits to the ${data.alerts.length} flagged product-days. Counts reflect the full replay.</p>
 <label class="spread">Minimum multiplier <b id="multipleLabel"></b><input id="multiple" type="range" min="2" max="15" step=".5" value="2"></label>
 <label class="spread">Minimum percentile <b id="rankLabel"></b><input id="rank" type="range" min="99" max="100" step=".01" value="99"></label>
 <div id="retained" aria-live="polite"></div>${button('reset','Reset limits','reset','secondary')}</article>
 <article class="card"><h2>Data quality</h2><p>${fmt(t.total)} of ${fmt(t.raw)} click records passed the month and product filters. ${fmt(t.matched)} clicks matched one of ${fmt(t.profiles)} known profiles. ${fmt(t.anonymous)} clicks had no user ID.</p>
 <p>Analyst checks compare channel changes, recurring alerts and anonymous share. A jump of more than 15 percentage points prioritises traffic verification. Imported warehouse coverage adds a fifth check.</p>
 <p>Recommendations follow explicit rules. No labelled stockouts or verified causes were supplied for measuring accuracy.</p>
 <a class="link" target="_blank" rel="noopener noreferrer" href="https://qn1-next.xuetangonline.com/16644635737635.pdf">Read the MSOM data dictionary</a></article></div>`
}
function simulate(){
 const mult=+$('multiple').value,rank=+$('rank').value;
 $('multipleLabel').textContent=mult.toFixed(1)+'×';$('rankLabel').textContent=rank.toFixed(2);
 const kept=data.alerts.filter(r=>r.ratio>=mult&&r.rank>=rank);
 $('retained').innerHTML=`<strong>${kept.length}</strong> alerts across ${new Set(kept.map(r=>r.sku)).size} products`
}

let task=null;
let cleanExtras=()=>{};
function render(){
 cleanExtras();releaseMagnet();if(document.body.dataset)document.body.dataset.effects=styleMode();
 if(typeof raised!=='undefined' && raised){raised.removeAttribute('data-hover');raised=null}
 document.body.classList.toggle('still',paused);
 stop();stop=()=>{};view=routes();updateNavigation();
 document.body.classList.toggle('landing',view==='home');
 $('main').innerHTML=({home:landing,overview,investigations,operations,model,demand:demandPage,recovery,reports})[view]();
 polish();
 if(view==='home')stop=routeLights($('routes'),styleMode()!=='cinematic');
 if(view==='operations'&&showNetwork){showNetwork=false;$('mapPanel').scrollIntoView({block:'start'})}
 if(view==='operations'&&targetFile){
   const el=$(targetFile);targetFile='';el.focus({preventScroll:true});el.closest('article').scrollIntoView({block:'nearest'})
 }
 if(view==='overview')stop=sortingLine($('scene'),paused);
 if(view==='investigations')fillCases();
 if(view==='model'){simulate();serverStats()}
 if(view==='operations'){$('tools').querySelector('.export').disabled=false;activity()}
 cleanExtras=extras()
}
function activity(message){
 if(view!=='operations')return;
 $('feedback').textContent=message||(busy?'Processing files locally…':'');
 document.querySelectorAll('#main button,#main input').forEach(el=>el.disabled=busy);
}
function analyze(type,incoming){
 if(busy)return;
 const files=incoming||(type==='audit'?['orders','deliveries']:['inventory']).map(id=>$(id).files[0]);
 if(files.some(f=>!f))return activity('Choose '+(type==='audit'?'both CSV files':'an inventory CSV')+' first.');
 if(files.some(f=>!f.size||f.size>100*1024*1024))return activity('Each file must contain data and be under 100 MB.');
 const script=`const core=(${auditCore.toString()})();onmessage=async e=>{try{const {files,type,alerts}=e.data;const text=await Promise.all(files.map(f=>f.text()));const result=type==='audit'?core.audit(...text):core.inventory(text[0],alerts);postMessage({result})}catch(e){postMessage({error:e.message})}}`;
 const url=URL.createObjectURL(new Blob([script],{type:'text/javascript'}));
 const finish=(result,error)=>{
   task?.terminate();task=null;busy=false;URL.revokeObjectURL(url);
   if(error){if(view==='operations')activity(error);else notify(error);return}
   if(type==='audit'){audit=result;auditLabel='Imported orders'}else inventory=result;
   if(view==='operations'){render();document.querySelector(type==='inventory'?'#main article.inventoryResults':'#mapPanel + .full')?.scrollIntoView({block:'nearest'})}
   if(view==='investigations')fillCases();
   notify(type==='audit'?'Delivery audit complete':'Inventory checks complete')
 };
 try{
  task=new Worker(url);busy=true;activity();
  task.onmessage=e=>finish(e.data.result,e.data.error);
  task.onerror=()=>finish(null,'This browser could not process the file. Open the site in a current desktop browser.');
  task.postMessage({files,type,alerts:data.alerts.map(({day,sku})=>({day,sku}))})
 }catch{finish(null,'File processing is unavailable here. Open the dashboard in a browser.')}
}
function download(name,body,mime='text/csv;charset=utf-8'){
 const link=document.createElement('a');
 link.href=URL.createObjectURL(new Blob([body],{type:mime}));link.download=name;
 document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(link.href),3000)
}
function exportRows(all=false){
 if(!all&&exportExtra())return;
 const rows=[];
 if(view==='operations'&&!all){
  if(audit){
   rows.push(['Source','Orders','Late','On time','Unknown','Special','Invalid','Late rate'],[auditLabel,audit.orders,audit.late,audit.on_time,audit.unknown,audit.special,audit.invalid,audit.late+audit.on_time?pct(audit.late/(audit.late+audit.on_time)):'N/A']);
   rows.push([],['Order ID','Due','Completed','Packages','Days late'],...audit.examples.map(r=>[r.id,r.due,r.completed,r.packages,r.days_late]))
  }
  rows.push([],['Date','SKU','Previous warehouses','Current warehouses'],...data.alerts.filter(a=>over()[key(a)]).map(a=>['2018-03-'+a.day,a.sku,over()[key(a)].previous,over()[key(a)].now]))
 }else{
  const items=all||view==='model'?data.alerts:view==='investigations'?list():queue();
  if(!items.length)return notify('No matching alerts to export');
  rows.push(['Date','SKU','Clicks','Prior mean','Extra clicks','Multiplier','Percentile','Top channel','Review status','Note','Finding','Recommended check','Previous warehouses','Current warehouses']);
  for(const a of items){
    const f=assess(a);
    rows.push(['2018-03-'+a.day,a.sku,a.n,a.baseline.toFixed(2),a.lift.toFixed(2),a.ratio.toFixed(3),a.rank.toFixed(3),f.lead.name,complete(a)?'Reviewed':'Open',reviews[key(a)]?.note,f.reason,f.action,over()?.[key(a)]?.previous,over()?.[key(a)]?.now])
  }
 }
 download('SupplyGuard-'+(all?'reviews':view)+'-March-2018.csv','\uFEFF'+rows.map(row=>row.map(csvCell).join(',')).join('\r\n'))
}
function workspace(){
 const n=data.alerts.filter(complete).length;
 $('dialog').innerHTML=`<div class="spread"><h2 id="dialogTitle">Your workspace</h2><button aria-label="Close" data-action="close">${icon('close')}</button></div>
 <p>${n} of ${data.alerts.length} alerts reviewed across March 22–31.</p><progress max="${data.alerts.length}" value="${n}"></progress>
 <p>Reviews and notes are ${connected?'synced to the server':session?'temporary in this session':'saved only in this browser'}. Export the full replay to keep a copy. Imported files and results clear on reload.</p>
 ${motionMenu()}${button('all','Export full replay','export','primary')}${button('motion',paused?'Enable motion':'Pause motion',paused?'play':'pause','secondary')}`;
 $('dialog').showModal()
}
let targetFile='',showNetwork=false;
function action(id){
 const r=data.alerts.find(a=>key(a)===selected);
 switch(id){
 case 'signals':openSignals();break;
 case 'vessel':openVessel();break;
 case 'enter':go('overview');break;
 case 'warehouse':showNetwork=true;targetFile='';go('operations');break;
 case 'delivery':targetFile='orders';go('operations');break;
 case 'network':network();break;
 case 'tour':tour();break;
 case 'next':stage++;tour(false);break;
 case 'back':stage--;tour(false);break;
 case 'hold':tourPaused=!tourPaused;tour(false);break;
 case 'openCase':$('dialog').close();choose(queue(31)[0]);break;
 case 'workspace':workspace();break;
 case 'close':$('dialog').close();break;
 case 'motion':paused=reduced.matches||!paused;save('paused',paused);if($('dialog').open)$('dialog').close();render();break;
 case 'investigate':selected='';range='day';filter='all';term='';order='lift';go('investigations');break;
 case 'clear':filter='all';term='';render();break;
 case 'export':exportRows();break;
 case 'all':exportRows(true);break;
 case 'case':{
   if(!r)return;
   const f=assess(r);
   download('SupplyGuard-'+key(r)+'.txt',['SupplyGuard AI | March '+r.day+', 2018 | '+r.sku,complete(r)?'Reviewed':'Open',f.reason,...f.labels.map(([t,m])=>t+' — '+m),f.action,'Notes',reviews[selected]?.note||''].join('\r\n\r\n'),'text/plain');break
 }
 case 'review':
   if(!r)return;
   reviews[selected]={...reviews[selected],done:!complete(r)};save('reviews',reviews);
   syncReview();record(complete(r)?'Reviewed':'Reopened',selected);notify(complete(r)?'Marked reviewed':'Alert reopened');fillCases();break;
 case 'reset':$('multiple').value='2';$('rank').value='99';simulate();break;
 case 'demo':audit=auditCore().audit(sampleOrders,samplePackages);auditLabel='Synthetic demo · 5 orders';render();document.querySelector('#mapPanel + article')?.scrollIntoView({block:'nearest'});break;
 case 'audit':case 'inventory':analyze(id);break;
 }
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.dataset.action)action(b.dataset.action);
 if(b.dataset.key){
   const r=data.alerts.find(a=>key(a)===b.dataset.key);
   if(view==='overview')choose(r);
   else {selected=key(r);fillCases();if(innerWidth<901)$('detail').scrollIntoView({block:'start'});else $('detail').querySelector('button')?.focus({preventScroll:true})}
 }
 if(b.dataset.period){
   period=+b.dataset.period;
   const old=document.querySelector('.graph');
   const template=document.createElement('template');template.innerHTML=overview();
   old.replaceWith(template.content.querySelector('.graph'));document.querySelector('[data-period="'+period+'"]').focus({preventScroll:true})
 }
});
document.addEventListener('change',e=>{
 const el=e.target;
 if(el.id==='date'){
  day=+el.value;selected='';term='';if(period>day-7)period=14;render()
 }
 if(el.id==='range'){range=el.value;selected='';render()}
 if(['sort','filter'].includes(el.id)){
   if(el.id==='sort')order=el.value;else filter=el.value;
   selected='';$('results').scrollTop=0;fillCases()
 }
});
document.addEventListener('input',e=>{
 const el=e.target;
 if(el.id==='term'){term=el.value;selected='';$('results').scrollTop=0;fillCases()}
 if(el.id==='notes'){reviews[selected]={...reviews[selected],note:el.value};save('reviews',reviews);syncReview();$('saved').textContent=session?'Session only':'Saved on this device'}
 if(['multiple','rank'].includes(el.id))simulate()
});
for(const type of ['pointerover','focusin','focusout','pointerout'])document.addEventListener(type,e=>{
 const g=e.target.closest?.('.point');if(!g)return;
 const tip=g.closest('.plot').querySelector('.tip');
 tip.textContent=g.dataset.tip;tip.style.left=g.dataset.x+'%';tip.classList.toggle('active',type==='pointerover'||type==='focusin')
});
window.addEventListener('hashchange',()=>{animateRoute()});
reduced.addEventListener('change',e=>{if(e.matches){paused=true;tourPaused=true;clearTimeout(timer);if($('dialog').open)$('dialog').close();render()}});
const small=matchMedia('(max-width:619px)');
small.addEventListener('change',()=>{if(view==='overview')render();if(view==='investigations')fillCases()});
/*INTELLIGENCE*/
if(readPreference("compact",false))document.body.classList.add("compact");
render();agentServer();
