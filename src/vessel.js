// Coordinates are longitudinal, height above the waterline and transverse distance.
// The same flat-shaded mesh feeds a depth-buffered GPU path and a Canvas fallback.
function freighter(){
 const faces=[],vertices=[];
 function face(a,b,c,d,color,group=0,glow=0){
   const u=b.map((x,i)=>x-a[i]),v=d.map((x,i)=>x-a[i]);
   const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
   const norm=Math.hypot(...n)||1,light=.48+.42*Math.abs(n[1]/norm)+.16*Math.abs(n[2]/norm)+glow;
   const rgb=[16,8,0].map(shift=>Math.min(1,((color>>shift)&255)*light/255));
   faces.push({points:[a,b,c,d],rgb,group,glow});
   for(const pt of [a,b,c,a,c,d])vertices.push(...pt,...rgb,group,glow)
 }
 function box(x,y,z,l,h,w,col,g=0,e=0){
   const a=[x-l/2,y,z-w/2],b=[x+l/2,y,z-w/2],c=[x+l/2,y,z+w/2],d=[x-l/2,y,z+w/2];
   const top=([x,y,z])=>[x,y+h,z],A=top(a),B=top(b),C=top(c),D=top(d);
   face(A,B,C,D,col,g,e);
   for(const [p,q] of [[a,b],[b,c],[c,d],[d,a]])face(p,q,top(q),top(p),col,g,e);
   if(g)face(a,b,c,d,col,g,e)
 }
 const dark=0x102d49,steel=0x4781a6,white=0xc3e5f1,light=0x69ddff,gold=0xffad53;
 const sections=[[-6.95,.80],[-6.82,1.03],[-6.4,1.22],[-5.9,1.27],[-4,1.27],[-2,1.27],[0,1.27],[2,1.27],[4,1.27],[4.92,1.25],[5.66,1.13],[6.29,.91],[6.82,.56],[7.18,.26],[7.42,.025]];
 const rim=([x,z],r,s=1)=>[x*(.913+.087*r),.055+r*(1.03+Math.max(0,x-5)*.105),s*z*(.77+.23*r)];
 const bands=[[0,.12,0xbb402d],[.12,.18,0x852f34],[.18,.78,0x143655],[.78,.9,0x20517a],[.9,.93,0x66c9dc],[.93,1,0x27567a]];
 for(let i=1;i<sections.length;i++){
   const a=sections[i-1],b=sections[i];
   for(const s of [-1,1]){
    for(const [r,h,c] of bands)face(rim(a,r,s),rim(b,r,s),rim(b,h,s),rim(a,h,s),c);
    const rise=p=>[p[0],p[1]+.062,p[2]];
    face(rim(a,1,s),rim(b,1,s),rise(rim(b,1,s)),rise(rim(a,1,s)),white);
   }
   face(rim(a,1),rim(b,1),rim(b,1,-1),rim(a,1,-1),0x355b78)
 }
 for(const a of [sections[0],sections.at(-1)])for(const [r,h,c] of bands)face(rim(a,r),rim(a,r,-1),rim(a,h,-1),rim(a,h),c);
 for(const s of [-1,1]){
   for(let i=0;i<24;i++){
     const x=-5.84+i*.46;
     box(x,1.14,1.234*s,.023,.117,.023,steel);
     if(!(i%3))box(x,1.247,1.234*s,.058,.038,.036,gold,0,.73)
   }
   box(-.54,1.245,1.234*s,10.76,.019,.021,white);
   for(let i=0;i<7;i++)box(3.9+i*.15,.815,1.213*s,.075,.064,.023,light,0,.45)
 }
 const paint=[0x1474a2,0x168caa,0x18547f,0xdc6841,0x2671bc,0x144989,0xd49145,0x268686,0x2c5578,0xb64234,0x6084a3,0x3c8ec9];
 // Individual containers, corrugated panels, door rails and flush corner castings.
 for(let i=0;i<8;i++){
   const x=-3.52+i*1.14,g=1+Math.floor(i/3);
   box(x,1.088,0,1.12,.084,2.29,dark);
   for(let j=0;j<4;j++){
     const z=(j-1.5)*.547,levels=[2,3,3,3,2,3,2,1][i]+((i+j*3)%5===1?1:0);
     for(let k=0;k<levels;k++){
       const y=1.179+k*.466,col=paint[(i*3+j*7+k*5+i*j+k*j)%paint.length];
       box(x,y,z,1.092,.447,.516,col,g);
       for(const s of [-1,1]){
         if(j===(s===1?3:0)||k===levels-1){
           const zz=z+s*.26;
           for(let l=0;l<10;l++){
             const a=x-.49+l*.109;
             face([a,y+.034,zz],[a+.036,y+.034,zz],[a+.036,y+.41,zz],[a,y+.41,zz],col,g,.155)
           }
           face([x-.54,y+.417,zz],[x+.54,y+.417,zz],[x+.54,y+.437,zz],[x-.54,y+.437,zz],col,g,.29)
         }
         if(i===0||i===7||k===levels-1){
           for(let l=-1;l<=1;l++){
             const xx=x+s*.549,zz=z+l*.164;
             face([xx,y+.024,zz],[xx,y+.024,zz+.017],[xx,y+.413,zz+.017],[xx,y+.413,zz],white,g)
           }
         }
       }
       if(k===levels-1){
         box(x-.372,y+.448,z+.145,.185,.006,.072,white,g);
         for(let n=-1;n<=1;n+=2)box(x,y+.448,z+n*.229,1.07,.009,.014,col,g,.28)
       }
     }
   }
 }
 // Aft accommodation block, observation decks, bridge and navigation lamps.
 box(-5.07,1.086,0,1.68,.34,2.18,steel);
 box(-5.03,1.425,0,1.36,1.84,1.68,white);
 for(let j=0;j<4;j++){
   const y=1.44+j*.439;
   box(-5.03,y,0,1.54,.052,1.94,0x80adc5);
   for(const s of [-1,1]){
     for(let i=0;i<5;i++)box(-5.49+.232*i,y+.213,s*.847,.137,.109,.02,(i+j)%3?dark:gold,0,(i+j)%3?0:.57);
     for(let i=0;i<6;i++)box(-5.69+i*.264,y+.045,s*.94,.013,.136,.015,white);
     box(-5.03,y+.179,s*.94,1.386,.014,.017,white)
   }
   for(let i=0;i<6;i++)box(-4.341,y+.208,-.658+.26*i,.025,.108,.144,(i+j)%3?dark:light,0,(i+j)%3?0:.34)
 }
 box(-5.014,3.216,0,1.66,.155,2.61,white);
 box(-4.94,3.371,0,1.37,.349,2.09,0x154669);
 box(-4.94,3.72,0,1.58,.091,2.34,white);
 for(let i=0;i<11;i++)box(-4.243,3.438,-.94+.188*i,.025,.188,.125,light,0,.47);
 for(const s of [-1,1]){
   box(-5,3.43,s*1.049,1.28,.143,.022,light,0,.3);
   box(-5,3.366,s*1.271,.133,.071,.058,s>0?0xff4b3f:0x56ffce,0,.44);
   box(-5.14,3.807,s*.78,.044,.76,.046,white);
   box(-5.14,4.54,s*.78,.083,.063,.084,gold,0,.8);
   box(-5.45,1.76,s*1.06,.77,.262,.28,0xff7c39)
 }
 box(-5.0,3.81,0,.136,1.284,.129,white);
 box(-5,4.63,0,.123,.056,1.06,white);
 box(-5,5.078,0,.097,.104,.099,0xff5142,0,.9);
 box(-6.195,1.09,0,.66,1.79,.793,0x1d4f7a);
 box(-6.195,2.79,0,.68,.33,.815,0xe06441);
 box(-6.195,3.117,0,.726,.14,.852,dark);
 box(6.25,1.22,0,.106,1.256,.102,white);
 box(6.25,2.215,0,.058,.059,.68,white);
 box(6.25,2.472,0,.094,.093,.09,gold,0,.84);
 for(const z of [-.438,.438])box(5.846,1.18,z,.45,.36,.35,steel);
 return {faces,vertices:new Float32Array(vertices)}
}

function cargoGPU(canvas,mesh){
 const gl=canvas.getContext('webgl',{alpha:true,premultipliedAlpha:false,antialias:true,powerPreference:'low-power'});
 if(!gl||!gl.createShader)return null;
 function program(vs,fs){
   const p=gl.createProgram();
   for(const [kind,src] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
     const shader=gl.createShader(kind);
     gl.shaderSource(shader,src);gl.compileShader(shader);
     if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
     gl.attachShader(p,shader);gl.deleteShader(shader)
   }
   gl.bindAttribLocation(p,0,'position');gl.linkProgram(p);
   if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
   return {p,cam:gl.getUniformLocation(p,'cam'),state:gl.getUniformLocation(p,'state')}
 }
 const common=`uniform vec4 cam; uniform vec4 state;`;
 const ship=program(`
 attribute vec3 position,paint;attribute vec2 tags;varying mediump vec3 pixel;
 ${common}
 void main(){
   float t=state.x;
   vec3 a=position;
   float moving=step(.5,tags.x);
   a.x+=moving*(tags.x-1.)*state.y*.53;
   a.y+=moving*state.y*(.75+tags.x*.19);
   a.y+=state.w*(.037*sin(t*1.8)+a.x*.009*cos(t*1.14)+a.z*.029*sin(t*1.65));
   a.y-=1.84;
   float x=cam.x*a.x-cam.y*a.z,z=cam.y*a.x+cam.x*a.z;
   float c=cos(state.z),s=sin(state.z),d=c*z+s*a.y;
   gl_Position=vec4(x*cam.z,(a.y*c-z*s)*cam.w,-d*.064,1.-d/26.);
   float scan=exp(-pow(abs(position.x-10.+mod(t*2.6,20.))*2.6,2.))*state.w;
   pixel=paint*(1.03+.035*d)+vec3(.01,.08,.13)*(.55+.5*position.y/5.)
      +vec3(.1,.6,.9)*scan*.34 + tags.y*.15*(.6+.4*sin(t*4.+a.x));
 }`,`precision mediump float;varying mediump vec3 pixel;void main(){gl_FragColor=vec4(pixel,1.);}`);
 const water=program(`attribute vec2 position;varying vec2 uv;void main(){uv=position;gl_Position=vec4(position,0.,1.);}`,
 `precision highp float;varying vec2 uv;
 ${common}
 float wave(vec2 p, float t){
   return .44*sin(p.y*13.+sin(p.x*2.4+t*.93)+t*1.65)+.26*sin(p.x*4.+p.y*23.-t*2.15)+.18*sin(p.x*8.-p.y*33.+t*3.3)+.12*sin(41.*p.y+t*2.+p.x*9.);
 }
 void main(){
   float t=state.x;
   vec2 v=uv/cam.zw;
   float c=cos(state.z),s=sin(state.z),den=s-v.y*c/26.;
   if(den<.025)discard;
   float z=(-1.84*c-v.y*(1.+1.84*s/26.))/den;
   float x=v.x*(1.-(c*z-1.84*s)/26.);
   vec2 p=vec2(x*cam.x+z*cam.y,z*cam.x-x*cam.y);
   float r=length(p);
   float w=wave(vec2(x,z),t);
   float keel=length(vec2(p.x/6.95,p.y/1.37));
   float ring=length(vec2(p.x*.53,p.y));
   float fade=1.-smoothstep(5.,18.,r);
   float stripe=pow(max(.0,w*.78+.22),5.);
   vec3 col=mix(vec3(.009,.062,.125),vec3(.026,.222,.34),.55+.36*w);
   col+=vec3(.13,.58,.78)*stripe*(.27+.63*exp(-.09*(x+2.)*(x+2.)));
   col*=.28+.72*smoothstep(.8,1.47,keel+.055*w);
   col+=vec3(.09,.59,.8)*(.51+.4*w)*exp(-abs(keel-1.05+w*.054)*19.);
   float route=exp(-38.*abs(ring-4.46))+.32*exp(-45.*abs(ring-4.66));
   col+=vec3(.04,.45,.7)*route*(.4+.6*step(.16,fract(atan(p.x,p.y)*18.+t*.093)));
   float lamps=exp(-pow(abs(x+5.*cam.x+.28*w),2.)*3.4);
   col+=vec3(.97,.50,.15)*lamps*stripe*step(-5.*cam.y,z);
   gl_FragColor=vec4(col,fade*.96);
 }`);
 const buffer=arr=>{
   const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,arr,gl.STATIC_DRAW);return b
 };
 const hull=buffer(mesh.vertices),sea=buffer(new Float32Array([-1,-1,1,-1,-1,1,1,1]));
 const paint=gl.getAttribLocation(ship.p,'paint'),tags=gl.getAttribLocation(ship.p,'tags');
 gl.enableVertexAttribArray(0);
 return {
   draw({yaw,pitch,k,t,lift,moving,w,h}){
     const use=(prog,b)=>{
       gl.useProgram(prog.p);gl.bindBuffer(gl.ARRAY_BUFFER,b);
       gl.uniform4f(prog.cam,Math.cos(yaw),Math.sin(yaw),2*k/w,2*k/h);
       gl.uniform4f(prog.state,t,lift,pitch,moving?1:0)
     };
     gl.viewport(0,0,w,h);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
     gl.disable(gl.DEPTH_TEST);use(water,sea);
     gl.disableVertexAttribArray(paint);gl.disableVertexAttribArray(tags);
     gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
     gl.enable(gl.DEPTH_TEST);use(ship,hull);
     gl.enableVertexAttribArray(paint);gl.enableVertexAttribArray(tags);
     gl.vertexAttribPointer(0,3,gl.FLOAT,false,32,0);gl.vertexAttribPointer(paint,3,gl.FLOAT,false,32,12);gl.vertexAttribPointer(tags,2,gl.FLOAT,false,32,24);
     gl.drawArrays(gl.TRIANGLES,0,mesh.vertices.length/8)
   },
   dispose(){for(const b of [sea,hull])gl.deleteBuffer(b);for(const p of [ship,water])gl.deleteProgram(p.p)}
 }
}
function cargoCPU(canvas,mesh){
 const ctx=canvas.getContext('2d');if(!ctx)return null;
 return {dispose(){},draw({w,h,k,yaw,pitch,t,lift,moving}){
   const {sin,cos}=Math,c=cos(yaw),s=sin(yaw),a=cos(pitch),b=sin(pitch);
   const project=([x,y,z],g=0)=>{
     if(g){y+=lift*(.75+.19*g);x+=(g-1)*lift*.53}
     if(moving)y+=.037*sin(t*1.8)+x*.009*cos(t*1.14)+z*.029*sin(t*1.65);
     y-=1.84;
     const f=x*s+z*c,d=f*a+y*b,u=k/(1-d/26);
     return [w/2+(x*c-z*s)*u,h/2-(y*a-f*b)*u,d]
   };
   ctx.clearRect(0,0,w,h);
   const water=ctx.createRadialGradient(w/2,h*.67,0,w/2,h*.67,k*8);
   water.addColorStop(0,'#046f97');water.addColorStop(1,'#04172700');ctx.fillStyle=water;ctx.fillRect(0,0,w,h);
   for(let i=0;i<480;i++){
     const x=(i*71%173-86)*.094,z=(i*139%433-216)*.032,p=project([x,0,z]);
     ctx.fillStyle=`rgba(96,204,255,${.119+.105*sin(i+t*1.7)})`;ctx.fillRect(p[0],p[1],k*(.15+.09*sin(i+t)),1)
   }
   const order=mesh.faces.map(f=>{
      const pts=f.points.map(p=>project(p,f.group));
      return {pts,d:pts.reduce((sum,p)=>sum+p[2],0)/4,col:f.rgb}
   }).sort((p,q)=>p.d-q.d);
   for(const {pts,d,col} of order){
     ctx.beginPath();
     pts.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();
     ctx.fillStyle=ctx.strokeStyle=`rgb(${col.map((v,i)=>Math.min(255,Math.round((v*(1+.032*d)+[.014,.055,.09][i])*255))).join(',')})`;
     ctx.lineWidth=.6;ctx.fill();ctx.stroke()
   }
 }}
}

function vesselFrame(mesh){
 // Precompute extreme points of the hull and the translating groups. Preserve
 // the requested zoom, using the live silhouette for each orbit angle.
 const bounds=[0,1,2,3].map(group=>{
   const pts=mesh.faces.filter(f=>f.group===group).flatMap(f=>f.points);
   const pts2d=new Map();
   for(const [x,y,z] of pts){
     const id=x+'/'+z;
     const r=pts2d.get(id)||[y,y];pts2d.set(id,[Math.min(r[0],y),Math.max(r[1],y)])
   }
   // Coarse column bounds cover the ship extremities with minimal overhead.
   const bands=new Map();
   for(const [id,ys] of pts2d){
     const [x,z]=id.split('/').map(Number),key=Math.floor(x*2);
     if(!bands.has(key))bands.set(key,[x,x,ys[0],ys[1],z,z]);
     const b=bands.get(key);
     for(const [idx,v] of [[0,x],[1,x],[2,ys[0]],[3,ys[1]],[4,z],[5,z]])b[idx]=idx%2?Math.max(b[idx],v):Math.min(b[idx],v)
   }
   const corners=[];
   for(const [x0,x1,y0,y1,z0,z1] of bands.values())for(const x of [x0,x1])for(const y of [y0,y1])for(const z of [z0,z1])corners.push([x,y,z]);
   return corners
 });
 return (w,h,yaw,pitch,lift,zoom)=>{
   const c=Math.cos(yaw),s=Math.sin(yaw),p=Math.cos(pitch),q=Math.sin(pitch);
   let mx=0,my=0;
   for(let g=0;g<4;g++){
     for(const pt of bounds[g]){
       const x=pt[0]+(g?(g-1)*lift*.53:0),y=pt[1]-1.84+(g?lift*(.75+.19*g):0),z=pt[2];
       const f=x*s+z*c,d=1-(p*f+q*y)/26;
       mx=Math.max(mx,Math.abs(x*c-z*s)/d);my=Math.max(my,Math.abs(y*p-f*q)/d)
     }
   }
   return Math.min(w/(mx*2.21),h/(my*2.26),w/10.8,h/7.5)*zoom
 }
}

function openVessel(){
 const dialog=$('dialog');
 dialog.classList.add('vessel');
 const ctrl=(id,label,symbol)=>`<button type="button" data-voyage="${id}" title="${label}" aria-label="${label}">${symbol}</button>`;
 dialog.innerHTML=`<div class="shipTop"><div><div class="eyebrow"><i></i>SupplyGuard &nbsp; / &nbsp; 3D explorer</div><h2 id="dialogTitle">Container vessel</h2></div><button data-action="close" aria-label="Close explorer">${icon('close',22)}</button></div>
 <div class="dock">
 <canvas id="freighter" tabindex="0" aria-label="3D vessel. Drag or use arrow keys to orbit. Use plus and minus to zoom."></canvas>
 <span class="azimuth" id="azimuth"></span><span id="engineTag"></span>
 </div>
 <div class="shipTools"><div class="camera">${ctrl('spin','Toggle orbit',icon(paused?'play':'pause'))}${ctrl('out','Zoom out','−')}${ctrl('in','Zoom in','+')}${ctrl('reset','Reset view',icon('reset'))}</div>
 <div class="camera">${ctrl('beam','Side view','Side')}${ctrl('bow','Bow view','Bow')}${ctrl('deck','Deck view','Deck')}</div>
 <button class="primary" data-voyage="cargo" aria-pressed="false">${icon('box')}<span>Lift cargo</span></button></div>
 <div class="shipBottom"><small>Drag to orbit · Scroll to zoom · Illustrative model</small>${button('tour','Play guided demo','play','text')}</div>`;
 dialog.showModal();
 let canvas=$('freighter'),mesh=freighter(),renderer;
 const fit=vesselFrame(mesh);
 const fallback=()=>{
   const node=document.createElement('canvas');node.id='freighter';node.tabIndex=0;node.setAttribute('aria-label',canvas.getAttribute('aria-label'));
   canvas.replaceWith(node);canvas=node;renderer=cargoCPU(canvas,mesh);
   $('engineTag').textContent='Canvas 3D'
 };
 try{renderer=cargoGPU(canvas,mesh)}catch{}
 if(!renderer)fallback();else $('engineTag').textContent='WebGL';
 if(!renderer){$('engineTag').textContent='3D unavailable in this browser';dialog.querySelector('.shipTools').hidden=true;return}
 const slow=$('engineTag').textContent==='Canvas 3D',tau=Math.PI*2;
 let yaw=.61,pitch=.39,zoom=1,ty=yaw,tp=pitch,tz=zoom,lift=0,up=0,spin=!paused,moving=!paused;
 let down=null,raf,last=0,t=0,dead=false;
 const limit=(v,a,b)=>Math.min(b,Math.max(a,v));
 const adjustAngle=n=>ty=yaw+Math.atan2(Math.sin(n-yaw),Math.cos(n-yaw));
 const play=dialog.querySelector('[data-voyage="spin"]'),cargo=dialog.querySelector('[data-voyage="cargo"]');
 function indicate(){
   play.innerHTML=icon(spin?'pause':'play');play.setAttribute('aria-pressed',String(spin));
   play.title=spin?'Pause orbit':'Start orbit';play.setAttribute('aria-label',play.title);
   cargo.setAttribute('aria-pressed',String(!!up));cargo.querySelector('span').textContent=up?'Load cargo':'Lift cargo'
 }
 function draw(){
   const w=canvas.width,h=canvas.height,k=fit(w,h,yaw,pitch,lift,zoom);
   if(!w||!h)return;
   renderer.draw({w,h,k,yaw,pitch,t,lift,moving});
   $('azimuth').textContent='AZ '+String(Math.round((yaw%tau+tau)%tau*180/Math.PI)%360).padStart(3,'0')+'° · '+Math.round(zoom*100)+'%'
 }
 function tick(now){
   raf=null;if(dead)return;
   const dt=Math.min(.07,(now-last)/1000);
   if(dt<(slow?.048:.023)){schedule();return}
   last=now;
   if(moving)t+=dt;
   if(spin&&!down)ty+=dt*.118;
   const interp=(moving||(!paused&&!reduced.matches))?1-Math.exp(-dt*9):1;
   yaw+=(ty-yaw)*interp;pitch+=(tp-pitch)*interp;zoom+=(tz-zoom)*interp;lift+=(up-lift)*interp;
   draw();if(moving||Math.abs(ty-yaw)+Math.abs(tp-pitch)+Math.abs(tz-zoom)+Math.abs(up-lift)>.001)schedule()
 }
 function schedule(){if(!dead&&!raf)raf=requestAnimationFrame(tick)}
 function resize(){
   const dpr=Math.min(devicePixelRatio||1,slow?1.25:1.7,1760/Math.max(canvas.clientWidth,1));
   canvas.width=Math.round(canvas.clientWidth*dpr);canvas.height=Math.round(canvas.clientHeight*dpr);draw()
 }
 function control(action){
   if(action==='spin'){spin=!spin;moving=spin}
   else if(action==='cargo')up=1-up;
   else if(action==='in'||action==='out')tz=limit(tz+(action==='in'?.16:-.16),.68,2.4);
   else{
    spin=false;
    const pos={beam:[0,.19,1],bow:[1.35,.315,1],deck:[0,1.48,1],reset:[.61,.39,1]}[action];
    if(!pos)return;adjustAngle(pos[0]);tp=pos[1];tz=pos[2];
    if(action==='reset')up=0
   }
   indicate();schedule()
 }
 const click=e=>{const id=e.target.closest('button')?.dataset.voyage;if(id)control(id)};
 const pointer=e=>{
   if(e.type==='pointerdown'){
     canvas.setPointerCapture(e.pointerId);down=[e.clientX,e.clientY,yaw,pitch];spin=false;ty=yaw;indicate()
   }else if(e.type==='pointermove'&&down){
     ty=down[2]-(e.clientX-down[0])*.008;tp=limit(down[3]+(e.clientY-down[1])*.006,.085,1.49);schedule()
   }else if(e.type!=='pointermove')down=null
 };
 function keydown(e){
   if(['+','=','-'].includes(e.key))control(e.key==='-'?'out':'in');
   else if(/^Arrow/.test(e.key)){
     spin=false;indicate();ty+=e.key==='ArrowLeft'?-.21:e.key==='ArrowRight'?.21:0;
     tp=limit(tp+(e.key==='ArrowUp'?.14:e.key==='ArrowDown'?-.14:0),.085,1.49);schedule()
   }else return;
   e.preventDefault()
 }
 for(const ev of ['pointerdown','pointermove','pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(ev,pointer);
 canvas.addEventListener('wheel',e=>{e.preventDefault();tz=limit(tz-e.deltaY*.00125,.68,2.4);schedule()},{passive:false});
 canvas.addEventListener('keydown',keydown);
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();moving=false;$('engineTag').textContent='Graphics paused. Reopen the explorer.'});
 dialog.addEventListener('click',click);
 const observer=new ResizeObserver(resize);observer.observe(canvas);
 indicate();resize();if(spin)schedule();
 modalStop=()=>{
   if(dead)return;
   dead=true;cancelAnimationFrame(raf);observer.disconnect();dialog.removeEventListener('click',click);renderer.dispose();dialog.classList.remove('vessel')
 }
}
