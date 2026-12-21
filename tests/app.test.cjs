const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const page=fs.readFileSync(path.join(__dirname,'../dist/index.html'),'utf8');
const script=page.split('<script>')[1].split('</script>')[0].trim().slice(6,-5);
function start(width=1440){
 const ids={},events={},store=new Map(),downloads=[],graphics=[];
 const gradient=()=>({addColorStop(){}});
 let coords=[];
 const ctx={createRadialGradient:gradient,translate(){},arc(){},setLineDash(){},fillRect(...v){assert(v.every(Number.isFinite))},beginPath(){coords=[]},moveTo(...p){coords.push(p)},lineTo(...p){coords.push(p)},closePath(){},
  fill(){graphics.push(['fill',this.fillStyle,coords])},stroke(){graphics.push(['stroke',this.strokeStyle,coords,this.lineWidth])},
  createLinearGradient:gradient,clearRect(){},setTransform(...v){assert(v.every(Number.isFinite))}};
 const el=id=>ids[id]??={id,value:'',scrollTop:0,classList:{toggle(){},add(){},remove(){}},scrollIntoView(){},focus(){},setAttribute(){},querySelector:el,clientWidth:width<700?width-30:width*.55,clientHeight:260,getContext:()=>ctx,showModal(){this.open=true},close(){this.open=false}};
 el('dialog').addEventListener=()=>{};el('dialogTitle').before=()=>{};
 const document={body:el('body'),getElementById:el,addEventListener(k,f){const prev=events[k];events[k]=e=>{prev?.(e);f(e)}},querySelector:el,querySelectorAll(){return []},createElement(t){if(t==='canvas')return el('canvas');return {click(){downloads.push(this.download)},remove(){}}}};
 document.body.append=()=>{};
 const sandbox={performance,devicePixelRatio:1,window:{devicePixelRatio:1,addEventListener(k,f){events[k]=f},removeEventListener(){},scrollTo(){}},document,innerWidth:width,
  location:{hash:'#overview'},localStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)},matchMedia:()=>({matches:false,addEventListener(){}}),
  ResizeObserver:class{observe(){}disconnect(){}},IntersectionObserver:class{observe(){}disconnect(){}},cancelAnimationFrame(){},
  setTimeout:fn=>fn(),clearTimeout(){},URL,Blob,assert};
 const context=vm.createContext(sandbox);
 const run=s=>vm.runInContext(s,context);
 run(script);
 return {ids,events,store,downloads,graphics,run}
}
test('port landing, network viewer, motion settings and guided demo',()=>{
 const {run,ids}=start();
 run("location.hash='';render()");
 assert.equal(run('view'),'home');
 assert.equal((ids.main.innerHTML.match(/class="hub"/g)||[]).length,6);
 run("action('motion');action('network')");
 assert.match(ids.dialog.innerHTML,/Global network/);
 run("action('close');action('tour')");
 assert.match(ids.dialog.innerHTML,/Detect/);
 run("action('next')");assert.match(ids.dialog.innerHTML,/Investigate/);
 run("action('next')");assert.match(ids.dialog.innerHTML,/Resolve/);
 run("action('openCase');render()");
 assert.equal(run('view'),'investigations');assert.match(ids.case.innerHTML,/0eb4088cb7/)
});
test('standalone bundle and overview at desktop, tablet and phone widths',()=>{
 assert(!/\/\*(REPORT|APP|STYLES|SCENE|LOGIC)\*\//.test(page));
 for(const w of [320,390,768,1024,1440,1920]){
  const {ids,graphics,run}=start(w);
  assert.match(ids.main.innerHTML,/809,701/);
  assert(graphics.length>200);
  for(const [,color,coords] of graphics){
   assert(color);assert(coords.flat().every(Number.isFinite))
  }
  for(let d=22;d<=31;d++){
   run('day='+d+';render()');
   assert.doesNotMatch(ids.main.innerHTML,/NaN|undefined|Infinity/);
  }
 }
});
test('investigate every alert and persist notes and reviews',()=>{
 const {run,events,store,downloads,ids}=start();
 run("location.hash='#investigations';render();range='all';fillCases()");
 assert.equal(run('list().length'),108);
 for(const id of run('data.alerts.map(key)')){
  run("selected='"+id+"';fillCases()");
  assert.doesNotMatch(ids.case.innerHTML,/NaN|undefined|Infinity/);
  events.input({target:{id:'notes',value:'</textarea><script>test</script>'}});
  run("action('review');action('case')");
  assert(!ids.case.innerHTML.includes('<script>'))
 }
 assert.equal(downloads.length,108);
 assert.equal(Object.keys(JSON.parse(store.get('sg2:reviews'))).length,108);
 run("filter='new';fillCases()");assert.match(ids.case.innerHTML,/No matching/);
 run("filter='done';term='0eb4088cb7';fillCases();exportRows()");
 assert.equal(downloads.length,109);assert(run('list().every(a=>a.sku===term)'));
 run("action('review')");assert.equal(run('data.alerts.filter(complete).length'),107);
 assert(run("csvCell('=1+2').startsWith(\"\\\"'\")"))
});
test('delivery audit handles duplicates, missing arrivals and split orders',()=>{
 const {run,downloads}=start();
 run("location.hash='#operations';render();action('demo');exportRows()");
 assert.equal(downloads.length,1);
 assert.deepEqual(Array.from(run('[audit.orders,audit.late,audit.on_time,audit.unknown,audit.special,audit.examples[0].days_late]')),[5,1,1,2,1,1]);
 run("const runAudit=(l,p)=>auditCore().audit(sampleOrders+l,samplePackages+p)");
 assert.equal(run("runAudit('','\\nB,B1,2018-03-03').unknown"),3);
 assert.equal(run("runAudit('\\nB,2018-03-01,3','').invalid"),1);
 assert.equal(run("runAudit('\\nZ,2018-02-30,2','').invalid"),1);
 assert.throws(()=>run("auditCore().audit('id,date\\na,b','')"),/Missing CSV/);
 assert.throws(()=>run("auditCore().audit(sampleOrders,'order_id,package_id,arr_time\\nZ,A,2018-03-04')"),/matching/);
 assert.equal(run("auditCore().audit('order_ID,order_date,promise\\n\"A,1\",2018-03-01,2','order_ID,package_ID,arr_time\\n\"A,1\",a,2018-03-03 23:59:59').on_time"),1)
});
test('inventory deduplicates warehouses and adds evidence only for covered dates',()=>{
 const {run}=start();
 run("inventory=auditCore().inventory('sku_ID,date,dc_ID\\n0eb4088cb7,2018-03-30,1\\n0eb4088cb7,2018-03-30,1\\n0eb4088cb7,2018-03-30,2\\n0eb4088cb7,2018-03-31,2',data.alerts)");
 assert.equal(run("inventory['31-0eb4088cb7'].previous"),2);
 assert.equal(run('investigate(queue()[0],inventory).checks.length'),5);
 assert.equal(run('investigate(queue(29)[0],inventory).checks.length'),4);
 assert.equal(run("investigate(queue()[0],inventory).reason"),'Coverage fell')
});
test('simulator filters without mutating the replay',()=>{
 const {run,ids}=start();
 run("location.hash='#model';render();action('reset')");
 assert.match(ids.retained.innerHTML,/108/);
 run("$('multiple').value=15;simulate()");
 assert.doesNotMatch(ids.retained.innerHTML,/108/);assert.equal(run('data.alerts.length'),108)
});
test('session fallback and workspace controls',()=>{
 const {run,ids}=start();
 run("localStorage.setItem=()=>{throw Error('quota')};action('workspace');action('motion')");
 assert.equal(run('paused'),true);assert.equal(ids.dialog.open,false);assert.match(ids.storage.textContent,/Session only/);
 run("action('workspace');action('close')");assert.equal(ids.dialog.open,false)
});
test('all routes and dates render without invalid values',()=>{
 for(const w of [360,950,1440]){
   const {run,ids}=start(w);
   for(const id of ['demand','operations','model','reports','recovery','investigations']){
     for(const d of [22,31]){
       run("location.hash='#"+id+"';day="+d+";render()");
       assert.equal(run('view'),id);
       assert.doesNotMatch(ids.main.innerHTML,/NaN|undefined|Infinity/);
     }
   }
 }
});
test('triage, NL queries, priority case and warehouse drilldown',()=>{
 const {run,ids,events}=start();
 assert.match(run('validateAll()'),/108\/108/);
 assert.equal(run('batchCounts().reduce((a,b)=>a+b,0)'),108);
 assert.match(run("answer('How many alerts?')"),/108 alerts/);
 assert.match(run("answer('Forecast tomorrow')"),/809,701/);
 assert.match(run("answer('Which products lost coverage?')"),/f52ec33325/);
 assert.equal(run("assess(lookup(caseId)).priority"),3);
 assert.equal(run('coverage[caseId].previous'),5);
 assert.equal(run('coverage[caseId].now'),0);
 assert.equal(run('regionMap(lookup(caseId)).match(/<i title=/g).length'),56);
 events.click({target:{closest:()=>({dataset:{drill:run('caseId')}})}});
 run('render()');
 assert.match(ids.case.innerHTML,/No warehouse reported/);
 run("extraAction('simulateCase');render()");
 assert.equal(run('view'),'recovery');
 assert.equal(run('focusKey'),run('caseId'))
});
test('recovery limits and decision records',()=>{
 const {run,events,ids}=start();
 run("location.hash='#recovery';render()");
 assert.equal(run('compare(settings).shortage'),670);
 assert.equal(run('compare({...settings,stock:2000}).best.net'),0);
 assert.equal(run("compare({...settings,days:12}).rows.find(r=>r.name==='Warehouse transfer').saved"),0);
 events.input({target:{dataset:{plan:'capacity'},value:'100'}});
 assert.equal(run('settings.capacity'),100);
 assert.match(ids.scenarioResult.innerHTML,/100 unit capacity/);
 run("extraAction('approve');extraAction('resetPlan');extraAction('reject')");
 assert.equal(run('savedRuns[1].inputs.capacity'),100);
 assert.equal(run("auditLog[0].kind"),'Declined');
 assert.equal(run('savedRuns[0].inputs.capacity'),450);
 assert.match(run('reports()'),/Approved/)
});
test('daily 3D service bars reconcile to every strategy over all horizons and lead times',()=>{
 const {run}=start();
 run(`for(let horizon=1;horizon<=21;horizon++)for(let days=0;days<=14;days++)for(const stock of [0,80,170,3000]){
   const s={...settings,horizon,stock,days};
   for(const p of compare(s).rows){
     const f=serviceDays(s,p);
     assert.equal(f.reduce((sum,r)=>sum+r.extra,0),p.saved);
     assert.equal(f.reduce((sum,r)=>sum+r.gap,0),p.remaining);
     assert(f.every(r=>r.normal+r.extra+r.gap===s.units))
   }
 }`)
});
test('vessel mesh, all three cargo batches and safe orbit framing',()=>{
 const {run}=start();
 run(`
 const shipCheck=freighter(),frameCheck=vesselFrame(shipCheck);
 assert.equal(shipCheck.faces.length*48,shipCheck.vertices.length);
 assert(shipCheck.vertices.every(Number.isFinite));
 assert.equal(new Set(shipCheck.faces.map(f=>f.group)).size,4);
 for(const [w,h] of [[360,320],[1100,450],[900,240]]){
  for(const [yaw,pitch] of [[.61,.39],[0,.19],[1.35,.315],[0,1.48],[3.9,.75],[-1.6,.085]]){
   for(const lift of [0,1]){
    const k=frameCheck(w,h,yaw,pitch,lift,1);
    assert(k>0);
    const c=Math.cos(yaw),s=Math.sin(yaw),p=Math.cos(pitch),q=Math.sin(pitch);
    let mx=0,my=0;
    for(const {points,group:g} of shipCheck.faces){
     for(const [xx,yy,z] of points){
       const x=xx+(g?(g-1)*lift*.53:0),y=yy-1.84+(g?lift*(.75+.19*g):0);
       const f=x*s+z*c,d=1-(p*f+q*y)/26;
       mx=Math.max(mx,k*Math.abs(x*c-z*s)/d);my=Math.max(my,k*Math.abs(y*p-f*q)/d)
     }
    }
    assert(mx<w*.48 && my<h*.48)
   }
  }
 }
 `)
});
test('CPU fallback renders the actual model, switches views and releases listeners',()=>{
 const {run,ids,graphics}=start();
 run(`let onDock,scheduled,removed=false;
 $('dialog').addEventListener=(k,fn)=>{if(k==='click')onDock=fn};
 $('dialog').removeEventListener=()=>{removed=true};
 $('freighter').getAttribute=()=>'3D vessel';
 $('freighter').replaceWith=()=>{};
 $('canvas').addEventListener=()=>{};
 globalThis.requestAnimationFrame=fn=>{scheduled=fn;return 1};
 paused=true;action('vessel')`);
 assert.equal(ids.engineTag.textContent,'Canvas 3D');
 assert.match(ids.dialog.innerHTML,/Lift cargo/);
 assert(graphics.length>6900);
 run(`function dockBtn(id,n){onDock({target:{closest:()=>({dataset:{voyage:id}})}});scheduled(n)}
 dockBtn('cargo',100);dockBtn('bow',180);dockBtn('in',260)`);
 assert.match(ids.azimuth.textContent,/116%/);
 assert.equal(ids.span.textContent,'Load cargo');
 run("dockBtn('reset',340);modalStop()");
 assert.equal(run('removed'),true);
 assert.equal(ids.span.textContent,'Lift cargo');
 assert(graphics.every(r=>r[2].flat().every(Number.isFinite)))
});
test('motion controller and all six workspace illustrations',()=>{
 const {run,ids}=start();
 for(const route of ['investigations','demand','operations','model','reports','recovery']){
   run("location.hash='#"+route+"';render()");
   const svg=run('sceneBadge(view)');
   assert.match(svg,/class="holo"/);assert.doesNotMatch(svg,/NaN|undefined|Infinity/);
 }
 run("action('motion');location.hash='';render()");
 assert.match(ids.main.innerHTML,/Play motion/);
 assert.match(ids.main.innerHTML,/Explore in 3D/)
});
test('guided story uses real coverage, simulation assumptions and the correct paths',()=>{
 const {run,ids}=start();
 run("location.hash='';render()");
 assert.match(ids.main.innerHTML,/One alert, three decisions/);
 assert.equal(run('storySteps()[0].metric'),'3.53×');
 assert.equal(run('storySteps()[1].metric'),'5 → 0');
 assert.equal(run('storySteps()[2].metric'),'600');
 for(let i=0;i<=20;i++){
   assert(run('Object.values(voyagePose('+i+'/10)).every(Number.isFinite)'))
 }
 run('followCase(0);render()');assert.match(ids.case.innerHTML,/f52ec33325/);
 run('followCase(1);render()');assert.equal(run('view'),'operations');
 run('followCase(2);render()');assert.equal(run('view'),'recovery');
 assert.equal(run('focusKey'),run('caseId'))
});
test('every sphere, helix and timeline position is finite and prioritisation covers all alerts',()=>{
 const {run}=start();
 run(`for(const mode of [0,1,2]){
 for(const f of [ordered,...[1,2,3].map(n=>ordered.filter(row=>row.priority===n))]){
   assert(f.length);
   f.forEach((row,i)=>assert(positions(mode,i,f.length,row).every(Number.isFinite)))
 }
 }`);
 assert.equal(run('ordered.length'),108);
 assert.equal(run('new Set(ordered.map(r=>key(r.a))).size'),108)
});
test('switching motion modes preserves state and turns off decorative movement',()=>{
 const {run,events}=start();
 for(const mode of ['light','off','cinematic']){
   events.click({target:{closest:()=>({dataset:{effect:mode}})}});
   assert.equal(run('styleMode()'),mode);assert.equal(run('paused'),mode==='off')
 }
});
test('canvas alert explorer paints, filters, changes shape and opens the selected alert',()=>{
 const {run,ids}=start();
 run(`let clickSignal,paintStars,signalClean=false;
 $('dialog').addEventListener=(kind,fn)=>{clickSignal=fn};
 $('dialog').querySelectorAll=()=>[];
 $('dialog').removeEventListener=()=>{signalClean=true};
 $('stars').getContext('2d').fillText=()=>{};
 globalThis.requestAnimationFrame=fn=>{paintStars=fn;return 1};
 function pressSignal(dataset){clickSignal({target:{closest:()=>({dataset})}})}
 paused=true;action('signals');paintStars(100);
 pressSignal({shape:'1'});paintStars(200);pressSignal({shape:'2'});paintStars(300);
 pressSignal({star:'next'});paintStars(400)`);
 assert.match(ids.starCount.textContent,/2 of 108/);
 run("pressSignal({priority:'3'});paintStars(500)");
 assert.match(ids.starCount.textContent,/1 of 1/);assert.match(ids.starDetail.innerHTML,/f52ec33325/);
 run("pressSignal({star:'open'});modalStop();render()");
 assert.equal(run('selected'),run('caseId'));
 assert.equal(run('signalClean'),true)
});

test('the built page stays small and carries no inlined PNG',()=>{
 assert(Buffer.byteLength(page)<1_000_000,'dist/index.html is over 1 MB; compress new images before inlining them');
 assert(!page.includes('data:image/png'),'use the WebP hero instead of an inlined PNG')
});

test('static files and share-preview tags are built for deployment',()=>{
 const {execFileSync}=require('node:child_process'),os=require('node:os');
 const bundle=path.join(__dirname,'../bundle.cjs');
 const build=env=>{
  const out=fs.mkdtempSync(path.join(os.tmpdir(),'sg-'));
  execFileSync(process.execPath,[bundle],{env:{PATH:process.env.PATH,SG_DIST:out,...env},stdio:'pipe'});
  return out
 };
 const withUrl=build({SITE_URL:'https://supplyguard.example.com/'});
 const html=fs.readFileSync(path.join(withUrl,'index.html'),'utf8');
 for(const tag of ['<meta property="og:image" content="https://supplyguard.example.com/og-image.jpg">','<meta name="twitter:card" content="summary_large_image">','<link rel="canonical" href="https://supplyguard.example.com/">'])assert(html.includes(tag),tag);
 const jpg=fs.readFileSync(path.join(withUrl,'og-image.jpg'));
 assert.equal(jpg[0],0xff);assert.equal(jpg[1],0xd8);
 let i=2,size;
 while(i<jpg.length){const m=jpg[i+1],len=jpg.readUInt16BE(i+2);if(m>=0xc0&&m<=0xc2){size=[jpg.readUInt16BE(i+7),jpg.readUInt16BE(i+5)];break}i+=2+len}
 assert.deepEqual(size,[1200,630]);
 assert.match(fs.readFileSync(path.join(withUrl,'robots.txt'),'utf8'),/Allow: \//);
 assert.match(fs.readFileSync(path.join(withUrl,'404.html'),'utf8'),/Page not found/);
 const vercel=fs.readFileSync(path.join(build({VERCEL_PROJECT_PRODUCTION_URL:'supplyguard.vercel.app'}),'index.html'),'utf8');
 assert(vercel.includes('content="https://supplyguard.vercel.app/og-image.jpg"'));
 const local=fs.readFileSync(path.join(build({}),'index.html'),'utf8');
 assert(local.includes('property="og:title"')&&!local.includes('og:image')&&!local.includes('canonical'));
 const bad=fs.readFileSync(path.join(build({SITE_URL:'javascript:alert(1)'}),'index.html'),'utf8');
 assert(!bad.includes('javascript:')&&!bad.includes('og:image'))
});

test('vercel.json serves the build output with the security headers',{skip:!fs.existsSync(path.join(__dirname,'../vercel.json'))&&'vercel.json is not in this build context'},()=>{
 const v=JSON.parse(fs.readFileSync(path.join(__dirname,'../vercel.json'),'utf8'));
 assert.equal(v.outputDirectory,'dist');assert.equal(v.buildCommand,'npm run build');
 const all=Object.fromEntries(v.headers.find(h=>h.source==='/(.*)').headers.map(h=>[h.key,h.value]));
 for(const k of ['Content-Security-Policy','X-Content-Type-Options','X-Frame-Options','Referrer-Policy','Permissions-Policy','Cross-Origin-Opener-Policy'])assert(all[k],k);
 assert(/frame-ancestors 'none'/.test(all['Content-Security-Policy']))
});

test('recommendation range is exact: it matches a brute-force search over contribution per unit',()=>{
 const {run}=start();
 const cases=[{},{stock:0},{units:300,horizon:10},{fee:5000},{fee:150000,capacity:900},{days:6},{horizon:2,stock:0}];
 for(const o of cases){
  const result=run(`(()=>{const s={...settings,...${JSON.stringify(o)}};const r=robustness(s);
   const leader=c=>compare({...s,price:c,margin:100}).best.name;
   const bad=[];for(let c=1;c<=20000;c+=7){const seg=r.segments.find(g=>c>g.from&&c<g.to);if(!seg||seg.plan!==leader(c))bad.push([c,seg&&seg.plan,leader(c)])}
   return JSON.stringify({bad:bad.slice(0,3),segments:r.segments.length,first:r.segments[0].from,last:r.segments.at(-1).to})})()`);
  const out=JSON.parse(result);
  assert.deepEqual(out.bad,[],JSON.stringify(o));
  assert.equal(out.first,0);
 }
});
test('recommendation range is shown on the recovery page and says the inputs are placeholders',()=>{
 const {run}=start();
 const text=run('robustnessText(settings)');
 assert.match(text,/₹420 contribution per unit/);
 assert.match(text,/placeholders/);
 assert.match(run('scenarioResult()'),/What would change this recommendation/);
});
