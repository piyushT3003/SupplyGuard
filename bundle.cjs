const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=name=>fs.readFileSync(path.join(__dirname,'src',name),'utf8');
const data=JSON.parse(read('replay.json'));
const page=read('index.html')
 .replace('/*REPORT*/null',()=>JSON.stringify(data).replaceAll('<','\\u003c'))
 .replace('/*STYLES*/',()=>read('style.css')+'\n'+read('v3.css')+'\n'+read('landing.css').replace('PORT_IMAGE',()=> 'data:image/png;base64,'+fs.readFileSync(path.join(__dirname,'src','horizon.png')).toString('base64'))+'\n'+read('studio.css')+'\n'+read('motion.css')+'\n'+read('experience.css'))
 .replace('/*GLOBE*/',()=>read('globe.js')+'\n'+read('routes.js'))
 .replace('/*LANDING*/',()=>read('vessel.js')+'\n'+read('studio.js')+'\n'+read('signals.js')+'\n'+read('voyage.js')+'\n'+read('experience.js')+'\n'+read('landing.js'))
 .replace('/*LOGIC*/',()=>read('logic.js'))
 .replace('/*SCENE*/',()=>read('scene.js'))
 .replace('/*APP*/',()=>read('app.js').replace('/*INTELLIGENCE*/',()=>read('intelligence.js')));
new vm.Script(page.split('<script>')[1].split('</script>')[0]);
const dir=path.join(__dirname,'dist');
fs.mkdirSync(dir,{recursive:true});
fs.writeFileSync(path.join(dir,'index.html'),page);
console.log('Built dist/index.html · '+data.alerts.length+' alerts · '+Buffer.byteLength(page)+' bytes')
