const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=name=>fs.readFileSync(path.join(__dirname,'src',name),'utf8');
const data=JSON.parse(read('replay.json'));
const TITLE='SupplyGuard AI · Supply chain intelligence';
const DESCRIPTION='Investigate unusual product interest and audit delivery commitments with SupplyGuard AI.';
const esc=v=>String(v).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
// Absolute address for share previews. Vercel supplies VERCEL_PROJECT_PRODUCTION_URL at build time; SITE_URL overrides it.
function siteUrl(){
 const raw=process.env.SITE_URL||(process.env.VERCEL_PROJECT_PRODUCTION_URL?'https://'+process.env.VERCEL_PROJECT_PRODUCTION_URL:'');
 if(!raw)return '';
 try{const u=new URL(raw);if(!/^https?:$/.test(u.protocol))throw Error();return u.origin}
 catch{console.warn('Ignoring invalid SITE_URL: share-preview image and canonical link are left out.');return ''}
}
function socialTags(base){
 const tags=[['property','og:type','website'],['property','og:site_name','SupplyGuard AI'],['property','og:title',TITLE],['property','og:description',DESCRIPTION]];
 if(base){
  const image=base+'/og-image.jpg';
  tags.push(['property','og:url',base+'/'],['property','og:image',image],['property','og:image:type','image/jpeg'],['property','og:image:width','1200'],['property','og:image:height','630'],
   ['property','og:image:alt','A cargo ship at night beside a glowing globe, with the SupplyGuard AI title'],
   ['name','twitter:card','summary_large_image'],['name','twitter:title',TITLE],['name','twitter:description',DESCRIPTION],['name','twitter:image',image])
 }
 return tags.map(([k,n,c])=>`<meta ${k}="${n}" content="${esc(c)}">`).join('')+(base?`<link rel="canonical" href="${esc(base+'/')}">`:'')
}
const page=read('index.html')
 .replace('/*REPORT*/null',()=>JSON.stringify(data).replaceAll('<','\\u003c'))
 .replace('/*SOCIAL*/',()=>socialTags(siteUrl()))
 .replace('/*STYLES*/',()=>read('style.css')+'\n'+read('v3.css')+'\n'+read('landing.css').replace('PORT_IMAGE',()=> 'data:image/webp;base64,'+fs.readFileSync(path.join(__dirname,'src','horizon.webp')).toString('base64'))+'\n'+read('studio.css')+'\n'+read('motion.css')+'\n'+read('experience.css'))
 .replace('/*GLOBE*/',()=>read('globe.js')+'\n'+read('routes.js'))
 .replace('/*LANDING*/',()=>read('vessel.js')+'\n'+read('studio.js')+'\n'+read('signals.js')+'\n'+read('voyage.js')+'\n'+read('experience.js')+'\n'+read('landing.js'))
 .replace('/*LOGIC*/',()=>read('logic.js'))
 .replace('/*SCENE*/',()=>read('scene.js'))
 .replace('/*APP*/',()=>read('app.js').replace('/*INTELLIGENCE*/',()=>read('intelligence.js')));
new vm.Script(page.split('<script>')[1].split('</script>')[0]);
const dir=process.env.SG_DIST||path.join(__dirname,'dist');
fs.mkdirSync(dir,{recursive:true});
fs.writeFileSync(path.join(dir,'index.html'),page);
for(const file of ['og-image.jpg','robots.txt','404.html'])fs.copyFileSync(path.join(__dirname,'src',file),path.join(dir,file));
console.log('Built dist/index.html · '+data.alerts.length+' alerts · '+Buffer.byteLength(page)+' bytes')
