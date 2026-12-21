// Stylised land silhouettes and illustrative connections, independent from the JD data.
function networkGlobe(canvas,paused){
 const c=canvas.getContext('2d');if(!c)return ()=>{};
 const pi=Math.PI,rad=pi/180,cos=Math.cos,sin=Math.sin;
 const regions=[
  '-17,15 -16,25 -6,36 10,37 13,33 21,32 31,31 34,24 43,12 51,12 49,6 42,-2 40,-12 34,-19 35,-24 29,-33 18,-35 12,-21 13,-11 9,0 9,5 -3,5 -10,4',
  '-10,36 -9,44 -1,44 -5,48 4,52 8,54 11,57 8,58 5,61 10,65 20,70 29,71 32,68 40,67 44,69 49,66 58,71 66,68 72,73 84,73 101,77 115,73 125,73 138,71 155,71 161,68 179,68 179,64 164,60 157,51 157,60 147,59 142,54 140,47 131,42 129,36 125,35 124,40 120,40 122,31 119,25 109,20 107,17 109,11 105,9 103,13 100,14 101,4 103,2 98,8 98,15 94,17 91,22 87,21 81,16 78,8 73,17 69,23 65,25 58,25 54,27 50,30 48,29 52,24 56,25 60,22 54,17 45,13 41,15 35,28 35,35 30,36 26,39 28,42 24,42 24,36 19,40 15,45 12,45 18,40 16,38 10,44 5,43 1,41 -1,38',
  '112,-22 118,-20 123,-15 129,-15 132,-11 138,-17 142,-11 146,-19 153,-26 150,-35 145,-39 137,-34 132,-32 128,-31 118,-35 114,-33',
  '43,-25 44,-16 50,-12 49,-19 46,-25','-8,50 -4,55 -6,58 -3,59 2,52 1,50','-10,51 -10,55 -6,55 -6,52',
  '96,6 103,1 106,-6 102,-5','105,-6 115,-7 115,-9 106,-8','109,0 114,4 118,7 119,0 115,-4 110,-3','120,0 124,2 122,-6','120,19 123,17 122,12 119,14','123,11 127,9 126,5 123,7','130,31 139,36 142,42 140,34 133,32','140,42 142,46 146,44 144,42','133,-1 141,-2 150,-6 151,-10 144,-8 138,-5','168,-46 174,-41 178,-37 175,-42',
  '-81,8 -74,12 -62,11 -50,3 -48,-1 -35,-6 -39,-16 -45,-23 -52,-28 -56,-36 -64,-42 -65,-52 -70,-55 -75,-49 -72,-39 -70,-20 -76,-12 -81,-5 -78,1',
  '-168,65 -161,70 -143,70 -130,69 -112,68 -97,72 -79,70 -85,62 -95,60 -94,52 -82,52 -77,62 -64,58 -58,51 -66,46 -72,41 -76,36 -82,29 -81,25 -84,29 -96,28 -97,22 -91,19 -87,22 -85,16 -81,9 -77,8 -82,7 -91,14 -101,17 -106,22 -117,32 -124,40 -123,49 -132,54 -141,60 -152,60 -165,55 -161,60',
  '-73,78 -59,82 -29,83 -13,80 -21,70 -44,60 -51,64 -55,73','-25,64 -17,67 -13,64','-85,22 -76,20 -79,22'
 ].map(s=>s.split(' ').map(p=>p.split(',').map(Number)));
 function inLand(x,y,poly){
   let inside=false;
   for(let i=0,j=poly.length-1;i<poly.length;j=i++){
     const [a,b]=poly[i],[u,v]=poly[j];
     if((b>y)!==(v>y)&&x<(u-a)*(y-b)/(v-b)+a)inside=!inside
   }
   return inside
 }
 function unit(lon,lat){
   const a=lon*rad,b=lat*rad;return [sin(a)*cos(b),sin(b),cos(a)*cos(b)]
 }
 const dots=[];
 for(let y=-55;y<83;y+=1.65){
   for(let x=-180;x<180;x+=1.65/cos(y*rad)){
     if(regions.some(p=>inLand(x,y,p)))dots.push(unit(x,y))
   }
 }
 const grid=[];
 for(let y=-75;y<=75;y+=15)grid.push(Array.from({length:121},(_,i)=>unit(i*3,y)));
 for(let x=0;x<360;x+=15)grid.push(Array.from({length:61},(_,i)=>unit(x,i*3-90)));
 const ports=[[4,52],[55,25],[73,19],[104,1],[121,31],[140,36],[18,-34],[151,-34],[-74,41],[-118,34],[-43,-23],[32,31],[37,-4],[-3,51]].map(p=>unit(...p));
 const arcs=[[0,1],[0,4],[4,2],[1,3],[3,5],[3,7],[3,6],[2,12],[11,2],[4,7],[9,5],[8,13],[8,10],[10,6],[8,9],[12,11]].map(([a,b],i)=>{
   const A=ports[a],B=ports[b];
   return Array.from({length:61},(_,j)=>{
     const t=j/60,q=A.map((v,k)=>v*(1-t)+B[k]*t);
     const h=(1+(.1+i%4*.049)*sin(pi*t))/Math.hypot(...q);
     return q.map(v=>v*h)
   })
 });
 let angle=69*rad,tilt=21*rad,clock=0,raf,last=0,drag=null,active=false,r,d,ca,sa,ct,st;
 function project(p){
   const x=p[0]*ca-p[2]*sa,z=p[2]*ca+p[0]*sa;
   return [x*r,(z*st-p[1]*ct)*r,z*ct+p[1]*st]
 }
 function disk(x,y,size,color,blur=0){
   c.beginPath();c.arc(x,y,size,0,2*pi);c.fillStyle=color;
   c.shadowBlur=blur*d;c.shadowColor=color;c.fill();c.shadowBlur=0
 }
 function ring(size,color,weight){
   c.beginPath();c.arc(0,0,size,0,2*pi);c.lineWidth=weight*d;c.strokeStyle=color;c.stroke()
 }
 function drawPath(points,color,width,outer=false){
   let start=true;c.beginPath();
   for(const p of points){
     const [x,y,z]=project(p);
     if(z<0&&(!outer||x*x+y*y<r*r)){start=true;continue}
     if(start)c.moveTo(x,y);else c.lineTo(x,y);
     start=false
   }
   c.lineWidth=width*d;c.strokeStyle=color;c.stroke()
 }
 function paint(){
   if(!r)return;
   ca=cos(angle);sa=sin(angle);ct=cos(tilt);st=sin(tilt);
   c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,canvas.width,canvas.height);
   c.translate(canvas.width/2,canvas.height/2);
   const fog=c.createRadialGradient(0,0,0,0,0,r*1.44);
   [[0,'#07488720'],[.53,'#0065bf40'],[.68,'#1098ff80'],[.71,'#087bfa52'],[1,'#001d8600']].forEach(([k,v])=>fog.addColorStop(k,v));
   disk(0,0,r*1.44,fog);
   disk(0,0,r,'#041b41a8');
   for(const line of grid)drawPath(line,'#3faefd52',.64);
   c.fillStyle='#4dcaff';
   for(const point of dots){
     const [x,y,z]=project(point);if(z<=0)continue;
     const size=r*.0145;c.globalAlpha=.55+z*.4;
     c.fillRect(x-size*.5,y-size*.5,size,size)
   }
   c.globalAlpha=1;
   c.shadowColor='#37beff';c.shadowBlur=13*d;ring(r,'#63cdff',1.4);c.shadowBlur=0;
   ring(r*1.036,'#42bcfd6e',.65);c.setLineDash([1*d,5*d]);ring(r*1.092,'#61beff83',1);c.setLineDash([]);
   arcs.forEach((path,i)=>{
     drawPath(path,'#0e95ff4d',3.2,true);drawPath(path,'#85eaffc9',.94,true);
     const [x,y,z]=project(path[Math.floor((clock*(12+i%3)+i*11)%61)]);
     if(z>0||x*x+y*y>r*r)disk(x,y,1.65*d,'#e3ffff',7)
   });
   ports.forEach((p,i)=>{
     const [x,y,z]=project(p);if(z<.02)return;
     disk(x,y,d*(5+1.8*sin(clock*2+i)),'#35caff52');
     disk(x,y,d*2.35,'#e1ffff',8)
   })
 }
 function resize(){
   d=Math.min(window.devicePixelRatio||1,2);canvas.width=canvas.clientWidth*d;canvas.height=canvas.clientHeight*d;
   r=Math.min(canvas.width,canvas.height)*.353;paint()
 }
 function frame(now){
   if(!active||paused)return;
   if(now-last>=38){
     const dt=Math.min(.075,(now-last)/1000);clock+=dt;last=now;
     if(!drag)angle+=dt*.055;paint()
   }
   raf=requestAnimationFrame(frame)
 }
 canvas.onpointerdown=e=>{drag=[e.clientX,e.clientY,angle,tilt];canvas.setPointerCapture(e.pointerId)};
 canvas.onpointermove=e=>{if(drag){angle=drag[2]-(e.clientX-drag[0])*.012;tilt=Math.max(-1,Math.min(1,drag[3]+(e.clientY-drag[1])*.008));paint()}};
 canvas.onlostpointercapture=canvas.onpointercancel=canvas.onpointerup=()=>drag=null;
 canvas.onkeydown=e=>{if(['ArrowRight','ArrowLeft'].includes(e.key)){e.preventDefault();angle+=e.key==='ArrowRight'?.26:-.26;paint()}};
 const ro=new ResizeObserver(resize);ro.observe(canvas);resize();
 const io=new IntersectionObserver(entries=>{active=entries[0].isIntersecting;cancelAnimationFrame(raf);if(active&&!paused){last=performance.now();raf=requestAnimationFrame(frame)}});io.observe(canvas);
 return ()=>{cancelAnimationFrame(raf);io.disconnect();ro.disconnect()}
}
