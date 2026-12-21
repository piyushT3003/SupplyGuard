// Orbit paths use three-dimensional positions with a spherical occluder behind the skyline.
function routeLights(canvas,paused){
 const c=canvas.getContext('2d');if(!c)return ()=>{};
 let w,h,last=0,raf,time=0,visible=true,drift=0,target=0;
 const pi=Math.PI,cos=Math.cos,sin=Math.sin;
 function spot(x,y,r,intensity=1){
   const g=c.createRadialGradient(x,y,0,x,y,r);
   g.addColorStop(0,'#f2ffff');g.addColorStop(.14,'#60faff');g.addColorStop(.35,'#228dffab');g.addColorStop(1,'#089fff00');
   c.globalAlpha=intensity;c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);c.globalAlpha=1
 }
 function project(t,tilt,spin,r){
   const x=cos(t)*r,y=sin(t)*r*sin(tilt),z=sin(t)*r*cos(tilt);
   return [1157+x*cos(spin)-y*sin(spin),373+x*sin(spin)+y*cos(spin),z,x*x+y*y]
 }
 function render(){
   if(!w||!h)return;
   c.setTransform(w/1586,0,0,h/992,0,0);c.clearRect(0,0,1586,992);
   c.globalCompositeOperation='lighter';
   for(let i=0;i<4;i++){
     const rotation=drift+[-.37,.19,-.76,.52][i],tilt=[.28,.21,.39,.32][i],radius=[401,384,359,347][i];
     const pos=t=>project(t,tilt,rotation,radius);
     const angle=time*(.32+.045*i)+i*1.72;
     for(let j=0;j<69;j++){
       const p=pos(angle-j*.011),q=pos(angle-(j+1)*.011);
       if((p[2]<0&&p[3]<297**2)||p[1]>525)continue;
       c.globalAlpha=(1-j/69)*Math.min(1,(525-p[1])/60);
       c.lineWidth=2-j/47;c.strokeStyle='#3ebaf5';c.beginPath();c.moveTo(p[0],p[1]);c.lineTo(q[0],q[1]);c.stroke();
       if(!j)spot(p[0],p[1],13,c.globalAlpha)
     }
   }
   c.globalAlpha=1;
   for(const [x,y,period] of [[1324,137,3],[1090,142,1],[773,480,2],[247,566,2],[598,593,3],[1133,225,1],[1369,354,2],[1252,437,2],[1053,480,1]]){
     spot(x,y,15+3*sin(time+x),.48+.38*cos(time*period+y))
   }
   for(let i=0;i<54;i++){
     const u=(i*.586+time*.108)%1,x=958+(i*173)%484,y=618-u*(60+(i*23)%142);
     spot(x,y,2+i%4,.64*sin(pi*u))
   }
   for(let i=0;i<76;i++){
     const x=792+i*101%763,y=736+(i*45)%175;
     c.fillStyle='#2bcaff';c.globalAlpha=(1+sin(i*74+time*2.5))*.19;c.fillRect(x+6*sin(i+time),y,7+6*sin(i),1.3);
   }
// Navigation marks stay registered to the port at all aspect ratios.
   for(let i=0;i<97;i++){
     const x=232+(i*541)%1325,y=12+((i*197)%330);
     if((x<581&&y>115)||((x-1157)**2+(y-373)**2<294**2))continue;
     c.fillStyle='#b8ebff';c.globalAlpha=.28+.23*sin(1.27*time+i*25);
     c.fillRect(x,y,1.3,1.3)
   }
   for(const [x,y,seed] of [[985,247,0],[1086,355,.82],[1239,303,.36],[1375,359,.55],[1103,135,.61]]){
     const phase=(seed+time*.34)%1;
     c.strokeStyle='#87eaff';c.lineWidth=1.24;c.globalAlpha=.54*(1-phase);
     c.beginPath();c.arc(x,y,3+phase*17,0,2*pi);c.stroke();
     spot(x,y,8,.51+.31*cos(time*2+seed))
   }
   // A curved, projected shipping lane with a moving pulse.
   for(let i=0;i<2;i++){
     const point=u=>[i?1098+u*224:982+u*253, i?138+158*u-92*sin(pi*u):246+55*u-85*sin(pi*u)];
     let old=point(0);
     for(let j=1;j<=64;j++){
       const u=j/64,p=point(u),tail=((time*.141+i*.43)%1-u+1)%1;
       c.globalAlpha=.27+.63*Math.max(0,1-tail*9);
       c.strokeStyle=i?'#dcf8ff':'#67d9ff';c.lineWidth=tail<.075?1.8:.92;
       c.beginPath();c.moveTo(...old);c.lineTo(...p);c.stroke();old=p;
       if(tail<.016)spot(...p,8,.74)
     }
   }
   for(let i=0;i<164;i++){
     const u=(time*.084+i*.0341)%1,x=846-720*u,y=586+238*u+27*sin(u*3.17)+(i%13)*1.46+5*sin(u*71+i);
     c.fillStyle='#a4e1ff';c.globalAlpha=.24*sin(pi*u)*(.64+.36*sin(i+time*2.4));c.fillRect(x,y,3+i%12,1.32)
   }
   for(let i=0;i<48;i++){
     const x=935+(i*73)%547,y=706+18*sin(i)+39*sin(x*.027);
     const alpha=(1+cos(time*1.7+i))*.14;
     c.fillStyle='#56caff';c.globalAlpha=alpha;
     for(let j=0;j<10;j++)c.fillRect(x+7*sin(time*1.36+j+i*37),y+j*6.7,3+j*.57,1.3)
   }

   c.globalAlpha=1
 }
 function animate(now){
   if(paused||!visible)return;
   if(now-last>32){time+=Math.min(.07,(now-last)/1000);last=now;drift+=(target-drift)*.045;render()}
   raf=requestAnimationFrame(animate)
 }
 function resize(){
   const d=Math.min(1.6,devicePixelRatio||1);
   w=canvas.width=canvas.clientWidth*d;h=canvas.height=canvas.clientHeight*d;render()
 }
 const pointer=e=>{target=(e.clientX/innerWidth-.5)*.24};
 if(!paused)window.addEventListener('pointermove',pointer);
 const ro=new ResizeObserver(resize);ro.observe(canvas);resize();
 const io=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;cancelAnimationFrame(raf);if(visible&&!paused){last=performance.now();raf=requestAnimationFrame(animate)}});io.observe(canvas);
 return ()=>{ro.disconnect();io.disconnect();cancelAnimationFrame(raf);window.removeEventListener('pointermove',pointer)}
}
