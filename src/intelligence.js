const source=data.evidence,alertList=data.alerts,metrics=data.metrics,fc=data.forecast;
const caseId='25-f52ec33325';
const warehouses=(sku,d)=>source.inventory[sku]?.[d]||[];
const covered=a=>!!source.inventory[a.sku]&&source.catalog[a.sku]?.type==='1';
const coverage=Object.fromEntries(alertList.filter(covered).map(r=>[key(r),{now:warehouses(r.sku,r.day).length,previous:warehouses(r.sku,r.day-1).length}]));
const declines=alertList.filter(a=>covered(a)&&coverage[key(a)].now<coverage[key(a)].previous);
const lookup=id=>alertList.find(a=>key(a)===id);
let focusKey=key(lookup(caseId)||declines[0]||alertList[0]),queryAnswer='',region='all',savedRuns=readPreference('decisions',[]),auditLog=readPreference('journal',[]);
if(!Array.isArray(savedRuns))savedRuns=[];
if(!Array.isArray(auditLog))auditLog=[];
const amount=n=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0}).format(n);
const chartValues=data.trend.map(r=>r.n);
const best=fc.models[fc.winner];
const over=()=>inventory?{...coverage,...inventory}:coverage;
function record(kind,id,extra=''){
 const entry={at:new Date().toISOString(),kind,id,extra};
 auditLog=[entry,...auditLog].slice(0,250);save('journal',auditLog);
 if(connected)send('/api/events',{kind,id,extra})
}
function headerTag(s){return `<div class="eyebrow">${icon('pulse',16)}${s}</div>`}
function caseSelect(id,rows=alertList){
 return select(id,rows.map(r=>[key(r),`Mar ${r.day} · ${r.sku}`]),focusKey,'Alert to analyse')
}
function caseButton(a){return `<button class="text" data-drill="${key(a)}">${a.sku}</button>`}
function table(labels,rows){
 return `<div class="table"><table><thead><tr>${labels.map(s=>`<th>${s}</th>`).join('')}</tr></thead><tbody>${rows.map(row=>`<tr>${row.map(s=>`<td>${s}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`
}
function assess(a,custom=over()){
 const f=investigate(a,custom),v=custom[key(a)],cat=source.catalog[a.sku],s=data.sales[key(a)];
 const labels=f.checks.slice(),anonymous=a.anonymous/a.n-a.b_anonymous/a.baseline;
 let priority=1,reason=f.reason,action=f.action;
 if(inventory?.[key(a)]&&custom!==coverage)labels.push(['Source','This investigation uses your inventory file. The network, server and priority queue use the bundled snapshot.']);
 if(!v)labels.push(['Inventory gap','Warehouse availability is unavailable for this product. Do not infer zero stock.']);
 if(v&&v.now<v.previous){
   priority=2;
   if(!v.now){
     priority=3;reason='No warehouse reported availability';
     action='Verify the inventory feed and recent orders. If demand is confirmed, ask planning to compare transfer and replenishment options.'
   }
 }
 if(anonymous>.15){
  priority=Math.max(priority,2);reason='Traffic quality';
  action='Check '+f.mix[0].name+' attribution and anonymous sessions before placing any order.'+(priority===3?' Also verify missing availability.':'')
 }
 labels.push(['Product catalog',`${cat.type==='1'?'First-party':'Third-party'} SKU · brand ${cat.brand}.`]);
 labels.push(['Order evidence',s?`${fmt(s.orders)} orders · ${fmt(s.units)} units · CNY ${fmt(s.value)} gross line value. ${fmt(s.late)} late orders with CNY ${fmt(s.lateValue)} in line value. Late value measures exposure only.`:'No linked order evidence. Revenue loss cannot be inferred from clicks.']);
 return {reason,priority,labels,action,lead:f.mix[0],v}
}
const facts=alertList.map(a=>({a,...assess(a,coverage)}));
const ordered=facts.slice().sort((a,b)=>b.priority-a.priority||b.a.lift-a.a.lift);
const batchCounts=()=>[3,2,1].map(n=>facts.filter(f=>f.priority===n).length);
function caseCard(a){
 const f=assess(a);
 return `<div class="decision"><div class="spread">${headerTag('Automated investigation')}<span class="severity p${f.priority}">${['','Monitor','Review','Urgent'][f.priority]}</span></div><h2>${esc(f.reason)}</h2><p>${esc(f.action)}</p>
 <div class="chain">${[['Signal',a.ratio.toFixed(2)+'×'],['Channel',f.lead.name],['Warehouses',f.v?f.v.previous+' → '+f.v.now:'No data'],['Orders',data.sales[key(a)]?.orders??'Unverified']].map(([t,v])=>`<div><small>${t}</small><b>${v}</b></div>`).join('')}</div>
 <details><summary>Trace the evidence · ${f.labels.length} checks</summary>${f.labels.map(([t,v],i)=>`<div class="step" style="--i:${i}"><h3>${icon('check',15)} ${t}</h3><p>${esc(v)}</p></div>`).join('')}</details>
 <div class="inline">${button('simulateCase','Compare recovery plans','chart','primary')}${button('inspectNetwork','View network','box','secondary')}${connected?button('remote','Ask server agent','stars','secondary'):''}</div><div id="remoteResult" aria-live="polite"></div></div>`
}
function answer(q){
 const text=q.toLowerCase(),sku=text.match(/\b[0-9a-f]{10}\b/)?.[0];
 const n=text.match(/(?:march|mar\.?)\s*(\d{1,2})\b|\b(\d{1,2})\s*(?:march|mar)\b/),date=n?+(n[1]||n[2]):null;
 if(n&&(date<1||date>31))return 'Choose March 1–31, 2018.';
 let rows=alertList.filter(a=>(!sku||a.sku===sku)&&(!date||a.day===date));
 if(sku&&!data.history[sku])return 'This SKU is outside the 73-product investigation set.';
 if(/forecast|predict|tomorrow/.test(text)){
   if(sku)return 'Forecasts cover all-channel clicks only. SKU sales forecasts require more history.';
   const x=fc.points.find(p=>p.target===(date||day)+1);
   return x?`Next-day estimate from March ${x.target-1}: ${fmt(x.estimate)} clicks, with an empirical range of ${fmt(x.lower)}–${fmt(x.upper)}. Method: ${best.name}.`:'Choose an origin from March 21–31.'
 }
 if(/revenue|sales|loss|money|rupee/.test(text))return 'Use Recovery to compare potential losses under stated assumptions. Clicks do not establish realised revenue or lost sales.';
 if(/late|deliver/.test(text))return audit?`${auditLabel}: ${fmt(audit.late)} late orders among ${fmt(audit.late+audit.on_time)} eligible outcomes.`:'Import order and package files in Fulfilment first.';
 if(date&&!sku&&/click|traffic/.test(text)&&!/(largest|top|biggest|most|why|spike)/.test(text))return `March ${date}: ${fmt(data.trend[date-1].n)} clicks across ${fmt(data.trend[date-1].active)} active products.`;
 if(/stock|warehous|coverage|inventory/.test(text)){
   const falling=rows.filter(a=>{const v=over()[key(a)];return v&&v.now<v.previous}).sort((a,b)=>assess(b).priority-assess(a).priority);
   if(sku&&rows.length&&!falling.length){const a=rows.at(-1),v=over()[key(a)];return v?`March ${a.day}: ${v.previous} to ${v.now} reporting warehouses.`:'No warehouse coverage for this SKU.'}
   const first=falling[0];return falling.length+' alerts had declining coverage. '+falling.slice(0,4).map(a=>a.sku+' (Mar '+a.day+')').join(', ')+(first?` Check ${first.sku} on March ${first.day} first. ${assess(first).action}`:'')
 }
 if(!sku&&/how many|number of|count/.test(text)&&/alert|anomal|flag/.test(text))return `${rows.length} alerts across ${new Set(rows.map(a=>a.sku)).size} products in this selection.`;
 if(/recurr|repeat/.test(text)){
   const counts={};rows.forEach(a=>counts[a.sku]=(counts[a.sku]||0)+1);
   const h=Object.entries(counts).sort((a,b)=>b[1]-a[1])[0];
   return h?`${Object.values(counts).filter(v=>v>1).length} products flagged more than once. Highest frequency: ${h[0]} (${h[1]} alerts).`:'No matching alerts.'
 }
 if(!sku&&!/top|why|spike|largest|most|increase|biggest|anomal|highest/.test(text))return 'Try a question about alerts, warehouse coverage, an SKU, daily clicks, recurring products or a forecast.';
 const a=rows.sort((a,b)=>b.lift-a.lift)[0];if(!a)return 'No matching alerts. The replay covers March 22–31.';
 const f=assess(a);
 return `March ${a.day} · ${a.sku}: ${fmt(a.n)} clicks vs ${fmt(a.baseline)} baseline (${a.ratio.toFixed(2)}×). ${f.lead.name} contributed ${fmt(f.lead.lift)} extra clicks. ${pct(a.anonymous/a.n)} were anonymous. ${f.action}`
}
function command(){
 const [urgent,review,watch]=batchCounts(),a=ordered[0].a;
 return `<section class="card full briefing"><div class="spread"><div class="briefTitle">${agentOrb()}<div>${headerTag('10-day review · March 22–31')}<h2>${urgent} urgent · ${review} for review · ${watch} to monitor</h2><p>First priority on March ${a.day} · ${a.sku} · ${esc(ordered[0].reason)}.</p></div></div><div class="inline briefActions">${signalButton()}<button class="primary" data-drill="${key(a)}">${icon('scan')} Open priority case</button></div></div>
 <form id="askForm"><label class="search">${icon('stars')}<input maxlength="250" id="question" aria-label="Ask about this replay" placeholder="Which SKU had the biggest spike on March 30?"></label><button class="secondary">Ask data</button></form>
 <div class="inline prompts">${['Which products lost coverage?','Which SKU had the biggest spike?','Forecast tomorrow'].map(q=>`<button data-query="${q}">${q}</button>`).join('')}</div>
 <p id="answer" role="status">${esc(queryAnswer||'Local answers use the March replay. Ask about clicks, alerts, coverage or forecasts.')}</p></section>`
}
function demandPage(){
 const p=fc.points.find(x=>x.target===day+1),days=chartValues.slice(14,day);
 return heading('Demand intelligence','One-day forecasts of product clicks across all channels. The forecast never uses observations after the selected day.')+
 `<article class="card full">${headerTag('Forecast issued March '+day)}<div class="spread"><h2>${p.target===32?'April 1':'March '+p.target} · ${fmt(p.estimate)} expected clicks</h2><span class="tag">${best.name}</span></div>
 ${summary([['Lower estimate',fmt(p.lower)],['Upper estimate',fmt(p.upper)],['Replay WAPE',pct(best.wape)],['Mean absolute error',fmt(best.mae)]])}
 <p>Dashed line shows the previous seven-day mean. The shaded line tracks observed clicks through March ${day}.</p>
 ${chart(days,15,days.map((_,i)=>mean(chartValues.slice(7+i,14+i))))}</article>
 <div class="dual"><article class="card"><h2>Model comparison</h2>
 ${table(['Method','WAPE','MAE','Days better than last day'],fc.models.map((m,i)=>[m.name+(i===fc.winner?' ✓':''),pct(m.wape),fmt(m.mae),i===0?'Baseline':m.beats+' of 10']))}
 <p>Eight methods were compared. The winner was selected on March 8–21 by absolute error, then every method was tested on March 22–31 with daily updates. WAPE divides absolute errors by total observed clicks. No method beat yesterday's clicks on more than half of the test days, so the simplest method stays.</p></article>
 <article class="card"><h2>Walk-forward results</h2>${table(['Target','Estimate','Actual','Inside band'],fc.points.map(r=>[r.target===32?'Apr 1':'Mar '+r.target,fmt(r.estimate),r.actual===null?'Pending':fmt(r.actual),r.actual===null?'—':r.lower<=r.actual&&r.actual<=r.upper?'Yes':'No']))}
 <p>Empirical 90% bands use earlier absolute residuals. Observed coverage was ${pct(fc.coverage)} over ten days. The history is too short for seasonal planning.</p></article></div>`
}

const settings={units:120,stock:170,price:1200,margin:35,horizon:7,days:1,fee:45000,capacity:450};
const controls=[['units','Daily demand · units',1,1000,1],['stock','Sellable stock · units',0,3000,10],['price','Selling price · ₹',100,10000,50],['margin','Contribution margin · %',1,100,1],['horizon','Days to normal supply',1,21,1],['days','Transfer lead time · days',0,14,1],['fee','Transfer cost · ₹',0,200000,1000],['capacity','Transfer capacity · units',0,3000,10]];
function compare(s){
 const shortage=Math.max(0,s.units*s.horizon-s.stock),gross=shortage*s.price;
 const models=[['Wait for supply',s.horizon,0,0],['Warehouse transfer',s.days,s.fee,s.capacity],['Emergency purchase',2,85000,800],['Alternate supplier',3,55000,650]];
 const rows=models.map(([name,days,cost,cap])=>{
   const saved=Math.min(cap,shortage,s.units*Math.max(0,s.horizon-days));
   const retained=saved*s.price,net=retained*s.margin/100-cost;
   return {name,days,cost,cap,saved,retained,net,remaining:shortage-saved}
 }).sort((a,b)=>b.net-a.net||a.cost-b.cost);
 return {rows,gross,shortage,best:rows[0],contribution:gross*s.margin/100}
}
// Net benefit of a plan is saved*c - cost, where c = price*margin/100 is the contribution per unit.
// So the recommendation depends on c alone. This finds, exactly, the range of c over which each plan is best.
function robustness(s){
 const plans=compare(s).rows.map(r=>({name:r.name,saved:r.saved,cost:r.cost}));
 const best=(c)=>plans.reduce((a,b)=>{const x=b.saved*c-b.cost,y=a.saved*c-a.cost;return x>y||(x===y&&b.cost<a.cost)?b:a});
 const segments=[];let from=0,leader=best(0);
 for(let guard=0;guard<plans.length+1;guard++){
  let next=Infinity,pick=null;
  for(const q of plans){
   if(q.saved<=leader.saved)continue;
   const cross=(q.cost-leader.cost)/(q.saved-leader.saved);
   if(cross>from&&(cross<next||(cross===next&&q.saved>pick.saved))){next=cross;pick=q}
  }
  segments.push({plan:leader.name,from,to:pick?next:Infinity});
  if(!pick)break;
  from=next;leader=pick;
 }
 const c=s.price*s.margin/100,current=segments.find(g=>c>=g.from&&c<g.to)||segments[segments.length-1];
 return {contribution:c,segments,current}
}
function robustnessText(s){
 const r=robustness(s),at=n=>amount(Math.round(n)),cur=r.current;
 const range=cur.to===Infinity?`above ${at(cur.from)}`:cur.from===0?`below ${at(cur.to)}`:`between ${at(cur.from)} and ${at(cur.to)}`;
 const others=r.segments.filter(g=>g!==cur).map(g=>`${g.plan} (${g.to===Infinity?'above '+at(g.from):g.from===0?'below '+at(g.to):at(g.from)+' to '+at(g.to)})`);
 return `At ${at(r.contribution)} contribution per unit (price × margin), ${cur.plan} ranks first. It stays first ${range} per unit.${others.length?' Elsewhere: '+others.join('; ')+'.':''} The price and margin here are placeholders, so check this range against real figures before relying on the ranking.`
}
function scenarioResult(){
 const x=compare(settings),p=x.best;
 return `${headerTag('Illustrative INR scenario')}<h2>${p.name}</h2>
 <p>${p.net>0?amount(p.net)+' estimated net contribution preserved after intervention costs.':'No intervention produces a positive net benefit under these assumptions.'}</p>
 ${summary([['Units exposed',fmt(x.shortage)],['Sales exposed',amount(x.gross)],['Margin exposed',amount(x.contribution)],['Units preserved',fmt(p.saved)]])}
 ${x.rows.map((r,i)=>`<div class="plan"><div class="spread"><b>${r.name}</b><strong class="${r.net<0?'loss':''}">${amount(r.net)}</strong></div><div class="track"><i style="width:${100*Math.abs(r.net)/Math.max(1,...x.rows.map(s=>Math.abs(s.net)))}%;background:${r.net<0?'#ff947f':i?'#618dfd':'#42e3ca'}"></i></div><small>${r.days} days · ${fmt(r.cap)} unit capacity · ${amount(r.cost)} cost · ${fmt(r.remaining)} unmet units</small></div>`).join('')}
 <div class="inline">${button('approve','Approve scenario','check','primary')}${button('reject','Decline','','secondary')}${button('resetPlan','Reset','reset','secondary')}</div>
 <p class="muted">A decision records this simulation only. No order is placed. Values are adjustable assumptions, independent of the JD.com prices and warehouse counts.</p>
 <details><summary>What would change this recommendation</summary><p>${robustnessText(settings)}</p></details>
 <details><summary>Calculation and constraints</summary><p>Units exposed = daily demand × disruption days less opening stock, floored at zero. A recovery can serve only remaining demand after its arrival, up to capacity and the original shortage. Net benefit = preserved units × selling price × margin minus cost. Unfilled demand is lost each day. There is no backordering.</p></details>`
}
function serviceDays(s,p){
 let opening=s.stock,rescue=0;
 return Array.from({length:s.horizon},(_,i)=>{
   if(i===p.days)rescue+=p.cap;
   const normal=Math.min(opening,s.units),extra=Math.min(s.units-normal,rescue);
   opening-=normal;rescue-=extra;
   return {normal,extra,gap:s.units-normal-extra}
 })
}
function timeline(s,p){
 const flow=serviceDays(s,p),lost=flow.reduce((t,r)=>t+r.gap,0);
 const bar=(v,k)=>v?`<i class="${k}" style="height:${100*v/s.units}%"></i>`:'';
 const explanation=(r,i)=>`Day ${i+1} · ${r.normal} from stock · ${r.extra} recovered · ${r.gap} unmet`;
 const index=Math.max(0,flow.findIndex(r=>r.extra||r.gap));
 return `<div class="service"><div class="spread"><div>${headerTag('Daily fulfilment · '+p.name)}<h2>${fmt(s.units*s.horizon-lost)} of ${fmt(s.units*s.horizon)} units served</h2></div>
 <div class="flowKey"><span>Opening stock</span><span>Recovered</span><span>Unmet</span></div></div>
 <div class="timeline">${flow.map((r,i)=>`<button aria-label="${explanation(r,i)}" data-service="${explanation(r,i)}" aria-pressed="${i===index}" style="--delay:${i*26}ms"><span>${bar(r.normal,'normal')}${bar(r.extra,'extra')}${bar(r.gap,'gap')}</span>D${i+1}</button>`).join('')}</div>
 <p id="serviceDay" role="status">${explanation(flow[index],index)}</p></div>`
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button');
 if(!b?.dataset.service)return;
 document.querySelectorAll('[data-service]').forEach(el=>el.setAttribute('aria-pressed',el===b));
 $('serviceDay').textContent=b.dataset.service
});

function recovery(){
 const a=lookup(focusKey);
 return heading('Recovery simulator','Test four responses to a supply interruption. The ranking updates as you change the assumptions.')+
 `<div class="cases"><article class="card controls3"><div class="spread"><h2>Planning assumptions</h2>${caseSelect('scenarioId')}</div><p class="muted">${esc(assess(a).reason)} · ${fmt(a.n)} clicks. Enter unit demand separately.</p>
 ${controls.map(([k,label,min,max,step])=>`<label>${label}<output id="out-${k}">${fmt(settings[k])}</output><input type="range" data-plan="${k}" min="${min}" max="${max}" step="${step}" value="${settings[k]}"></label>`).join('')}</article>
 <article class="card simulator" id="scenarioResult" aria-live="polite">${scenarioResult()}</article></div><article id="fulfilmentPlan" class="card full">${timeline(settings,compare(settings).best)}</article>`+decisions()
}
function decisions(){
 return `<article class="card full"><div class="spread"><h2>Decision history</h2><span class="tag">Simulation only</span></div>${!savedRuns.length?'<p>No decisions recorded yet.</p>':table(['Case','Decision','Strategy','Net benefit','Outcome'],savedRuns.slice(0,30).map((s,i)=>[esc(s.id),esc(s.status),esc(s.plan),amount(s.net),s.outcome?esc(s.outcome):`<button class="text" data-outcome="${i}">Record follow-up</button>`]))}</article>`
}
function regionMap(a){
 const today=warehouses(a.sku,a.day),prior=warehouses(a.sku,a.day-1);
 const regions=[...new Set(source.network.map(p=>p[0]))];
 const lost=prior.filter(x=>!today.includes(x)),gained=today.filter(x=>!prior.includes(x));
 const regionIds=id=>source.network.filter(p=>p[0]===id).map(p=>p[1]);
 return `<article class="card full warehouse"><div class="spread"><div>${headerTag('JD.com · End-of-day records')}<h2>Distribution network</h2></div>${caseSelect('networkId',alertList.filter(covered))}</div>
 ${summary([['Availability now',today.length+' / '+source.network.length],['Previous day',prior.length],['Locations lost',lost.length],['Locations added',gained.length]])}
 <p>March ${a.day} · Each block represents one distribution center. Select a region to inspect its warehouse IDs. Positions are schematic.</p>
 <div class="yard">${regions.map(id=>`<button data-region="${id}" aria-pressed="${region==id}"><div class="racks">${regionIds(id).map(dc=>`<i title="DC ${dc}" class="${today.includes(dc)?'present':lost.includes(dc)?'lost':''}"></i>`).join('')}</div><strong>R${id}</strong><small>${regionIds(id).filter(d=>today.includes(d)).length} / ${regionIds(id).length}</small></button>`).join('')}</div>
 <div class="spread"><small>Teal · Available &nbsp; / &nbsp; Coral · Lost since yesterday &nbsp; / &nbsp; Slate · No record</small>${button('allRegions','All regions','','text')}</div>
 <div class="locations">${source.network.filter(p=>region==='all'||p[0]===+region).map(([id,dc])=>`<span title="Region ${id}" class="${today.includes(dc)?'present':lost.includes(dc)?'lost':''}">${dc}</span>`).join('')}</div>
 <div class="inline"><button class="secondary" data-drill="${key(a)}">Inspect alert</button>${button('compare','Compare plans','chart','primary')}</div>
 <p class="muted">Availability records cover ${Object.keys(source.inventory).length} first-party products in the flagged set. No unit counts are supplied. This map always uses the bundled network. Uploaded counts appear separately below.</p></article>`
}
function networkPanel(){
 const a=lookup(focusKey);
 const row=covered(a)?a:declines[0];
 return `${!covered(a)?'<p class="notice">No bundled inventory for this case. Showing a first-party example.</p>':''}${regionMap(row)}`
}
function benchmark(){
 const [tp,fp,fn,tn]=metrics.matrix,eligible=metrics.scored;
 const series=[...new Set(alertList.map(a=>a.sku))].map(s=>alertList.filter(a=>a.sku===s));
 const episodes=series.reduce((t,v)=>t+v.filter((a,i)=>!i||v[i-1].day!==a.day-1).length,0);
 const labeled=alertList.filter(r=>reviews[key(r)]?.label);
 const valid=labeled.filter(r=>reviews[key(r)].label==='Useful').length;
 return `<article class="card full">${headerTag('Replay evaluation · 22–31 March')}<h2>What the model retained</h2>
 ${summary([['Eligible observations',fmt(metrics.eligible)],['Rule candidates',metrics.candidates],['Model alerts',alertList.length],['Queue reduction',pct(1-alertList.length/metrics.candidates)]])}
 <p>${episodes} episodes after grouping consecutive alerts for the same product. ${series.filter(v=>v.length>1).length} products were flagged repeatedly.</p>
 <h3>Can an unusual spike predict elevated interest tomorrow?</h3><p>For ${eligible} rule candidates through March 30, an outcome is positive when next-day clicks stay at least twice the original baseline. March 31 has no next-day observation. This proxy does not establish stockouts or fraud.</p>
 ${summary([['Proxy precision',pct(tp/(tp+fp))],['Proxy recall',pct(tp/(tp+fn))],['False positive rate',pct(fp/(fp+tn))],['Missed sustained spikes',fn]])}
 ${table(['Decision','Spike continued','Did not continue'],[['Retained',tp,fp],['Filtered out',fn,tn]])}
 <p>The base rate was ${pct((tp+fn)/eligible)}. The anomaly ranking is selective and misses many continuing spikes. Keep a separate coverage watch for operational decisions.</p></article>
 <article class="card full">${headerTag('Agent evaluation')}<h2>Evidence and review quality</h2>
 ${summary([['Investigations',facts.length],['Catalog matches',Object.keys(source.catalog).length],['Coverage checks',facts.filter(x=>x.v).length],['Useful recommendations',labeled.length?pct(valid/labeled.length):'Unrated']])}
 <p>${labeled.length} analyst ratings. ${savedRuns.length} scenario decisions. ${savedRuns.length?'Approval rate '+pct(savedRuns.filter(x=>x.status==='Approved').length/savedRuns.length)+'.':''} Counts measure checks completed, not factual accuracy.</p>
 <div id="serverMetrics"></div>${button('evaluate','Run evidence validation','scan','secondary')}<div id="validation" role="status"></div></article>`
}
function validateAll(){
 const started=performance.now(),fail=[];
 for(const f of facts){
   const r=f.a,h=data.history[r.sku],v=f.v;
   if(h[r.day-1]!==r.n||Math.abs(mean(h.slice(r.day-8,r.day-1))-r.baseline)>1e-6||Math.abs(deltas(r).reduce((s,d)=>s+d.lift,0)-r.lift)>1e-6||!source.catalog[r.sku]||(v&&v.now!==new Set(warehouses(r.sku,r.day)).size))fail.push(key(r))
 }
 return `${facts.length-fail.length}/${facts.length} checks passed in ${(performance.now()-started).toFixed(1)} ms. Compared totals, baselines, channel sums, catalog joins and warehouse uniqueness. ${fail.join(', ')}`
}
function brief(){
 const f=ordered[0],a=f.a,x=compare(settings),rate=1-facts.length/metrics.candidates;
 return [`SupplyGuard AI · March 22–31, 2018`,`The model retained ${facts.length} of ${metrics.candidates} candidate signals (${pct(rate)} fewer reviews). ${declines.length} flagged product-days also showed a drop in reported warehouse coverage.`,
 `Priority case · ${a.sku} · March ${a.day}`,`${fmt(a.n)} clicks against ${fmt(a.baseline)} baseline. ${f.lead.name} contributed ${fmt(f.lead.lift)} extra clicks. ${f.v?'Availability moved from '+f.v.previous+' to '+f.v.now+' reporting warehouses.':''} ${f.action}`,
 `Forecast · April 1`,`${fmt(fc.points.at(-1).estimate)} clicks. Ten-day WAPE ${pct(best.wape)}. This measures traffic, not sales.`,
 `Planning case · ${focusKey} · simulated INR`,`${x.best.name} ranks first with ${amount(x.best.net)} modelled net benefit. ${settings.units} units/day, ${settings.stock} on hand, ${settings.horizon} days to recovery, ${amount(settings.price)} price and ${settings.margin}% contribution margin.`,
 `Evidence limits`,`${audit?auditLabel+' · '+audit.late+' late among '+(audit.late+audit.on_time)+' eligible orders.':'No verified delivery outcomes loaded.'} No stock quantities or confirmed losses are inferred from this replay.`]
}
function reports(){
 const lines=brief();
 return heading('Executive reports','A ten-day management summary with the current planning scenario and decision history.')+
 `<article class="card full report"><div class="spread">${headerTag('Management brief')}<div class="inline">${button('print','Print / PDF','file','secondary')}${button('brief','Download brief','export','primary')}</div></div>
 ${lines.map((v,i)=>i%2?`<p>${esc(v)}</p>`:`<h2>${esc(v)}</h2>`).join('')}
 <h2>Priority queue</h2>${table(['SKU','March','Finding','Clicks','Availability'],ordered.slice(0,6).map(f=>[caseButton(f.a),f.a.day,f.reason,fmt(f.a.n),f.v?f.v.previous+' → '+f.v.now:'Unavailable']))}</article>
 ${decisions()}<article class="card full"><div class="spread"><h2>Input coverage</h2><a class="link" href="https://huggingface.co/datasets/a6687543/MSOM_Data_Driven_Challenge_2020/tree/main" target="_blank" rel="noopener noreferrer">JD.com dataset</a></div>
 ${table(['Source','Records or status'],[['Click events',fmt(data.totals.raw)],['User profiles',fmt(data.totals.profiles)],['SKU catalog',fmt(source.catalogRows)],['Inventory',fmt(source.inventoryRows)],['Network',source.network.length+' centers'],['Orders and packages',audit?auditLabel:'Awaiting CSVs']])}
 <p>Network, SKU and inventory summaries are derived from the March 2018 JD.com MSOM release. Warehouse availability measures presence only.</p></article>
 <article class="card full"><div class="spread"><h2>Activity log</h2>${button('log','Export history','export','secondary')}</div>${auditLog.length?table(['Local time','Event','Case'],auditLog.slice(0,20).map(e=>[esc(new Date(e.at).toLocaleString()),esc(e.kind),esc(e.id)])):'<p>No saved decisions or reviews yet.</p>'}</article>`
}

let connected=false;
async function api(url,payload){
 const response=await fetch(url,payload?{keepalive:true,method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)}:{});
 if(!response.ok)throw Error('Service unavailable');
 return response.json()
}
async function agentServer(){
 if(!(/*SERVER*/false)||typeof fetch!=='function'||!/^https?:$/.test(location.protocol))return;
 try{
   const s=await api('/api/status');if(s.name!=='SupplyGuard')return;
   const saved=await api('/api/state');
   connected=true;
   for(const [k,r] of Object.entries(saved.reviews))if(lookup(k))reviews[k]=r;
   savedRuns=saved.decisions;
   auditLog=saved.events;
   if(view==='investigations'&&document.activeElement!==$('notes'))fillCases();
   if(['model','reports','recovery'].includes(view))render();
   $('storage').textContent='Connected · '+(s.llm?'AI tools ready':'SQL investigator')
 }catch{connected=false}
}
let queueWrite=Promise.resolve();
function send(url,payload){
 queueWrite=queueWrite.then(()=>api(url,payload)).catch(()=>notify('Server sync unavailable. Saved locally.'))
}
function syncReview(){
 if(connected)send('/api/review',{id:selected,...reviews[selected]})
}
async function askServer(){
 const output=$('remoteResult'),id=selected;
 if(!output||!connected||output.dataset.running)return;
 output.dataset.running='yes';output.setAttribute('aria-busy','true');
 output.textContent='Checking the bundled snapshot. Local uploads are excluded…';
 try{
   const r=await api('/api/investigate',{id});
   output.innerHTML=`<h3>${esc(r.engine)}</h3><p>${esc(r.summary)}</p><small>${r.tools.map(esc).join(' · ')} · ${r.ms} ms</small>`
 }catch{output.textContent='Remote run unavailable. The local evidence above is still available.'}finally{delete output.dataset.running;output.removeAttribute('aria-busy')}
}
function askLocal(q){queryAnswer=answer(q);const a=$('answer');a.textContent=queryAnswer;if(!paused)a.animate?.([{opacity:.3,translate:'0 4px'},{opacity:1,translate:'0 0'}],{duration:380})}
function extraAction(id){
 switch(id){
  case 'reports':go('reports');break;
  case 'analytics':go('demand');break;
  case 'compare':if(!covered(lookup(focusKey)))focusKey=key(declines[0]);go('recovery');break;
  case 'inspectNetwork':showNetwork=true;focusKey=selected;region='all';go('operations');break;
  case 'simulateCase':focusKey=selected;go('recovery');break;
  case 'allRegions':region='all';refreshMap();break;
  case 'evaluate':$('validation').textContent=validateAll();break;
  case 'remote':askServer();break;
  case 'resetPlan':Object.assign(settings,{units:120,stock:170,price:1200,margin:35,horizon:7,days:1,fee:45000,capacity:450});render();break;
  case 'reject':case 'approve':{
    const x=compare(settings),status=id==='approve'?'Approved':'Declined';
    const row={id:focusKey,status,at:new Date().toISOString(),net:x.best.net,plan:x.best.name,inputs:{...settings}};
    savedRuns.unshift(row);save('decisions',savedRuns);record(status,focusKey,JSON.stringify(row));
    render();notify('Scenario '+status.toLowerCase()+' · no purchase made');break
  }
  case 'print':window.print();break;
  case 'brief':download('SupplyGuard-brief.txt',brief().join('\r\n\r\n'),'text/plain');break;
  case 'log':download('SupplyGuard-history.json',JSON.stringify({auditLog,savedRuns},null,2),'application/json');break;
  case 'saveOutcome':{
    const i=+$('followUp').dataset.index,val=$('followUp').value.trim();
    if(!val)return notify('Enter a follow-up first.');
    savedRuns[i].outcome=val;save('decisions',savedRuns);record('Follow-up',savedRuns[i].id,JSON.stringify({at:savedRuns[i].at,outcome:val}));$('dialog').close();render();break
  }
  case 'toggleNav':document.body.classList.toggle('compact');save('compact',document.body.classList.contains('compact'));break;
  case 'fetchOrders':fetchOrders();break;
 }
}
function refreshMap(){
 const container=$('mapPanel');if(container)container.innerHTML=networkPanel()
}
async function fetchOrders(){
 if(busy)return;
 const files=[];
 busy=true;activity('Downloading the two JD.com CSVs · about 84 MB…');
 try{
   for(const [k,hash] of [['order','ed7749ce2b6bd38afc872c020711baf315531860221e7a7c572e5bbfb9dfdccc'],['delivery','a21d711b4a718429dd5b9f5fc654958cba751107208f025c9bc733ecbbb1fe65']]){
     const r=await fetch('https://huggingface.co/datasets/a6687543/MSOM_Data_Driven_Challenge_2020/resolve/main/JD_'+k+'_data.csv',{credentials:'omit',signal:AbortSignal.timeout(90000)});
     if(!r.ok)throw Error();
     const buf=await r.arrayBuffer(),digest=await crypto.subtle.digest('SHA-256',buf);
     if(Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('')!==hash)throw Error();
     files.push(new Blob([buf]))
   }
   busy=false;analyze('audit',files)
 }catch{busy=false;activity('The verified download could not finish. Use the two CSV pickers or run python refresh.py --download in the project folder.');notify('Download unavailable. Existing results preserved.')}
}
document.addEventListener('submit',e=>{
 if(e.target.id!=='askForm')return;e.preventDefault();askLocal($('question').value.trim()||'Which SKU had the biggest spike?')
});
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;const d=b.dataset;
 if(d.query){$('question').value=d.query;askLocal(d.query)}
 if(d.drill)choose(lookup(d.drill));
 if(d.region){region=d.region;refreshMap()}
 if(d.rating){reviews[selected]={...reviews[selected],label:d.rating};save('reviews',reviews);syncReview();record('Rated '+d.rating,selected);fillCases();notify('Recommendation rated')}
 if(d.outcome!=null){
   $('dialog').innerHTML=`<h2 id="dialogTitle">Record follow-up</h2><textarea id="followUp" data-index="${+d.outcome}" maxlength="350" aria-label="Outcome" placeholder="What happened after this simulation?"></textarea><div class="inline">${button('saveOutcome','Save','','primary')}${button('close','Cancel','','secondary')}</div>`;$('dialog').showModal()
 }
 if(d.action)extraAction(d.action)
});
document.addEventListener('change',e=>{
 const el=e.target;
 if(el.id==='networkId'){focusKey=el.value;region='all';refreshMap()}
 if(el.id==='scenarioId'){focusKey=el.value;render()}
});
document.addEventListener('input',e=>{
 const k=e.target.dataset?.plan;
 if(k){settings[k]=+e.target.value;$('out-'+k).textContent=fmt(settings[k]);$('scenarioResult').innerHTML=scenarioResult();$('fulfilmentPlan').innerHTML=timeline(settings,compare(settings).best)}
});
function exportExtra(){
 if(view==='reports'){extraAction('brief');return true}
 if(view==='demand'){
  download('SupplyGuard-forecast.csv',['Target,Forecast,Actual,Low,High',...fc.points.map(p=>[p.target===32?'2018-04-01':'2018-03-'+p.target,p.estimate,p.actual,p.lower,p.upper].join(','))].join('\r\n'));return true
 }
 if(view==='recovery'){
  download('SupplyGuard-simulation.json',JSON.stringify({simulation:true,currency:'INR',case:focusKey,inputs:settings,...compare(settings)},null,2),'application/json');return true
 }
 return false
}
async function serverStats(){
 if(!connected)return;
 try{
   const x=await api('/api/status'),el=$('serverMetrics');
   if(el)el.textContent=x.runs+' server runs · '+x.failures+' failed runs · '+x.ms+' ms mean · '+x.tokens+' model tokens · '+x.cost
 }catch{}
}
