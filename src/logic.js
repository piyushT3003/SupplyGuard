// Model scoring is performed in build.py. This analyst runs deterministic checks against the replay.
const channels={app:'App',wechat:'WeChat',pc:'PC',mobile:'Mobile',others:'Other'};
const key=r=>r.day+'-'+r.sku;
const fmt=n=>Math.round(n).toLocaleString('en-US'), pct=n=>(100*n).toFixed(1)+'%';
const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;");
const mean=a=>a.reduce((s,v)=>s+v,0)/a.length;
const deltas=r=>Object.keys(channels).map(k=>({name:channels[k],actual:r[k],base:r['b_'+k],lift:r[k]-r['b_'+k]})).sort((a,b)=>b.lift-a.lift);
function investigate(r,inventory){
 const mix=deltas(r),lead=mix[0],anon=r.anonymous/r.n,delta=anon-r.b_anonymous/r.baseline;
 const history=data.history[r.sku].slice(0,r.day),prior=history.slice(-8,-1);
 const repeat=data.alerts.filter(a=>a.sku===r.sku&&a.day<r.day);
 const checks=[
  ['Demand baseline',fmt(history.at(-1))+' clicks versus '+fmt(mean(prior))+' per day over the prior week. '+(r.n>Math.max(...prior)?'This exceeds every day in that week.':'The prior week also had a comparable peak.')],
  ['Channel attribution',lead.name+' added '+fmt(lead.lift)+' clicks above its daily average. '+mix.filter(k=>k.lift>0).length+' of 5 channels grew.'],
  ['Traffic quality',pct(anon)+' anonymous clicks, '+(delta>=0?'+':'')+(delta*100).toFixed(1)+' percentage points versus the prior week.'],
  ['Recurrence',repeat.length?'Flagged earlier on March '+repeat.map(a=>a.day).join(', ')+'.':'First alert for this product since the March 22 replay began.']
 ];
 const counts=inventory?.[key(r)];
 let action='Compare '+lead.name+' placements and promotions with orders before changing stock levels.',reason='Channel spike';
 if(repeat.length){action='Check conversion across the flagged dates. If sales also rose, review fulfilment capacity.';reason='Recurring spike'}
 if(delta>.15){action='Check anonymous sessions and tracking changes on '+lead.name+' before escalating to planning.';reason='Traffic quality'}
 if(counts){
   checks.push(['Inventory coverage',counts.now+' warehouses reported end-of-day availability, versus '+counts.previous+' the day before. This measures coverage, not units.']);
   if(counts.now<counts.previous && delta<=.15){action='Confirm warehouse availability and outstanding orders with planning before reallocating stock.';reason='Coverage fell'}
 }
 return {reason,action,checks,mix};
}
// This function can run inside an isolated Web Worker. Inputs never leave the browser.
function auditCore(){
 function* csv(text,required){
   let field='',row=[],quoted=false,idx=null;
   for(let i=0;i<=text.length;i++){
     const ch=i===text.length?'\n':text[i];
     if(ch==='"'){
       if(quoted&&text[i+1]==='"'){field+='"';i++}else quoted=!quoted;
     }else if(!quoted&&(ch===','||ch==='\n'||ch==='\r')){
       row.push(field.trim());field='';
       if(ch!==','){
         if(row.length>1||row[0]){
           if(!idx){
             const header=row.map(x=>x.toLowerCase());idx=required.map(k=>header.indexOf(k));
             if(idx.includes(-1))throw Error('Missing CSV column: '+required[idx.indexOf(-1)])
           }else{
             if(row.length<=Math.max(...idx))throw Error('Incomplete CSV row. Check the source file.');
             yield idx.map(k=>row[k])
           }
         }
         row=[]
       }
     }else field+=ch
   }
   if(quoted||!idx)throw Error('Invalid CSV. Check headers and quotation marks.')
 }
 function date(s){
   if(!/^\d{4}-\d\d-\d\d(?:[ T](?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?)?$/.test(s))return null;
   const v=Date.parse(s.slice(0,10)+'T00:00:00Z');
   return Number.isFinite(v)&&new Date(v).toISOString().slice(0,10)===s.slice(0,10)?v/86400000:null
 }
 const iso=v=>new Date(v*86400000).toISOString().slice(0,10);
 function audit(lines,deliveries){
   const map=new Map(),seen=new Set();
   for(const [id,s,p] of csv(lines,['order_id','order_date','promise'])){
     if(!id)throw Error('An order ID is missing.');
     const day=date(s),days=Number(p);
     const valid=day!==null&&/^\d+(?:\.0+)?$/.test(p)&&days>=1&&days<=3650;
     const prior=map.get(id);
     if(!prior)map.set(id,{day,days,valid,packages:0,latest:-Infinity,bad:false});
     else if(!valid||prior.day!==day||prior.days!==days)prior.valid=false;
   }
   if(!map.size)throw Error('No order records found.');
   let matched=0;
   for(const [id,p,s] of csv(deliveries,['order_id','package_id','arr_time'])){
     if(!id)throw Error('A delivery order ID is missing.');
     const v=map.get(id);if(!v)continue;
     matched++;
     const k=id.length+'-'+id+p,d=date(s);
     if(!p||seen.has(k)||d===null||d<v.day)v.bad=true;
     seen.add(k);v.packages++;v.latest=Math.max(v.latest,d)
   }
   if(!matched)throw Error('No matching deliveries. Confirm both files use the same order IDs.');
   const summary={orders:map.size,invalid:0,special:0,unknown:0,late:0,on_time:0,examples:[]};
   for(const [id,v] of map){
     const due=v.day+v.days;
     if(!v.valid)summary.invalid++;
     else if(v.days===1)summary.special++;
     else if(!v.packages||v.bad)summary.unknown++;
     else if(v.latest>due){
       summary.late++;
       if(summary.examples.length<20||summary.examples.at(-1).days_late<v.latest-due){
         summary.examples.push({id,due:iso(due),completed:iso(v.latest),days_late:v.latest-due,packages:v.packages});
         summary.examples.sort((a,b)=>b.days_late-a.days_late);summary.examples.length=Math.min(20,summary.examples.length)
       }
     }else summary.on_time++
   }
   return summary
 }
 function inventory(text,alerts){
   const days=new Set(),locations=new Map(),ids=new Set(alerts.map(a=>a.sku));
   for(const [sku,s,dc] of csv(text,['sku_id','date','dc_id'])){
     if(!dc||!sku||date(s)===null)throw Error('Check inventory dates, warehouse and product IDs.');
     if(!s.startsWith('2018-03-'))continue;
     const day=Number(s.slice(8,10));days.add(day);
     if(ids.has(sku)){
       const k=day+'-'+sku;
       if(!locations.has(k))locations.set(k,new Set());
       locations.get(k).add(dc)
     }
   }
   if(!locations.size)throw Error('No inventory rows match the flagged products in March 2018.');
   const result={};
   for(const {day,sku} of alerts){
     if(![...locations.keys()].some(k=>k.endsWith('-'+sku)))continue;
     if(!days.has(day)||!days.has(day-1))continue;
     const count=d=>locations.get(d+'-'+sku)?.size||0;
     result[day+'-'+sku]={now:count(day),previous:count(day-1)}
   }
   if(!Object.keys(result).length)throw Error('Include an alert date and the previous day.');
   return result
 }
 return {audit,inventory}
}
const sampleOrders='order_ID,order_date,promise\nA,2018-03-01,2\nA,2018-03-01,2\nB,2018-03-01,2\nC,2018-03-01,2\nD,2018-03-01,1\nE,2018-03-01,2';
const samplePackages='order_ID,package_ID,arr_time\nA,A1,2018-03-03\nA,A2,2018-03-04\nB,B1,2018-03-03\nD,D1,2018-03-02\nE,E1,2018-03-03\nE,E2,';
function csvCell(v){
 const text=String(v??'');
 return '"'+(/^[\s]*[=+@-]/.test(text)?"'":'')+text.replaceAll('"','""')+'"'
}
