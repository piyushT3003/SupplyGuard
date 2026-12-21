// Orthographic 3D renderer. The belt moves along X, the gantry spans Y and Z.
function sortingLine(canvas,paused){
 const c=canvas.getContext('2d');
 if(!c)return ()=>{};
 let raf,t=0,last=0,yaw=0,pitch=0,tx=0,ty=0,w=0,h=0,scale=1,visible=true;
 const project=([x,y,z])=>[x*(.875+yaw)+y*(.68-yaw),-x*(.362+pitch)+y*(.47-pitch)-z*.947];
 function path(points){
   c.beginPath();
   points.forEach((p,i)=>{const [x,y]=project(p);i?c.lineTo(x,y):c.moveTo(x,y)});
 }
 function poly(points,fill,edge,width=.8){
   path(points);c.closePath();c.fillStyle=fill;c.fill();
   if(edge){c.strokeStyle=edge;c.lineWidth=width;c.stroke()}
 }
 function line(a,b,color,width=1,glow=0){
   path([a,b]);c.lineWidth=width;c.strokeStyle=color;
   if(glow){c.shadowColor=color;c.shadowBlur=glow*scale}
   c.stroke();c.shadowBlur=0;
 }
 function gradient(a,b,start,end){
   const g=c.createLinearGradient(...project(a),...project(b));g.addColorStop(0,start);g.addColorStop(1,end);return g;
 }
 function cube(x,y,z,l,d,height,palette,edge){
   const a=[x,y,z],b=[x+l,y,z],e=[x,y+d,z],f=[x+l,y+d,z];
   const up=p=>[p[0],p[1],p[2]+height],A=up(a),B=up(b),E=up(e),F=up(f);
   const side=(p,q,v)=>Array.isArray(v)?gradient(p,q,...v):v;
   poly([a,e,E,A],side(A,e,palette[1]),edge);
   poly([e,f,F,E],side(E,f,palette[2]),edge);
   poly([A,B,F,E],side(A,F,palette[0]),edge);
 }
 const steel=[['#9897ba','#393953'],['#2c5480','#0a2040'],['#134261','#091630']];
 const black=[['#14384c','#081a33'],'#031326','#092449'];
 const glass=[['#cdf6ff','#51caff'],['#1993d8','#0853a7'],['#78cbff','#1876bc']];
 const ice=[['#fffaff','#dbdbec'],['#b0b2cc','#666884'],['#dadcf0','#9d9fb9']];
 const peach=[['#ffdbab','#ff925f'],['#f27a44','#ba4426'],['#ffaa65','#eb6336']];
 function parcel(x,i){
   const type=(i%4+4)%4,a=type===0?104:type===2?78:88,b=type===0?91:80,H=type===0?89:type===2?61:73;
   x-=a/2;const y=-b/2,p=type===0?glass:type===1?peach:ice;
   c.shadowBlur=16*scale;c.shadowColor='#050412';
   poly([[x-6,y,1],[x+a,y,1],[x+a,y+b+5,1],[x-6,y+b+5,1]],'#06050aa6');c.shadowBlur=0;
   cube(x,y,2,a,b,H,p,'#ffffff52');
   const z=H+2, tape=type===0?'#d6c7ff9c':type===1?'#ffda9d9c':'#fffaffad';
   cube(x,y+b*.41,z,a,b*.18,.25,[tape,tape,tape]);
   poly([[x,y+b*.41,z],[x,y+b*.59,z],[x,y+b*.59,z-25],[x,y+b*.41,z-25]],tape);
   line([x,y+b*.5,z+.6],[x+a,y+b*.5,z+.6],'#43305b55',1);
   // Shipping slip, barcode and handling marks
   cube(x+a*.12,y+b*.675,z+.45,a*.34,b*.24,.45,['#fff','#ddd','#eee']);
   for(let k=0;k<10;k++)line([x+a*.15+k*2,y+b*.71,z+1],[x+a*.15+k*2,y+b*.825,z+1],'#23506c',k%3?.8:1.5);
   const label=(u,v,w,h,col)=>poly([[x+u,y+b,v],[x+u+w,y+b,v],[x+u+w,y+b,v+h],[x+u,y+b,v+h]],col);
   label(a-37,z-31,29,21,'#f4f2ff');
   for(let k=0;k<11;k++)label(a-34+2*k,z-28,k%3?.9:1.6,9,'#252132');
   label(a-34,z-16,16,2,'#5c516e');
   for(let k=0;k<3;k++){
     let v=z-21-k*6;
     poly([[x+10,y+b,v],[x+19,y+b,v+2],[x+28,y+b,v+10],[x+19,y+b,v+8]],type===0?'#ffffffcb':'#373046b0');
   }
   for(let k=0;k<2;k++){
     const u=y+10+k*9;
     line([x,u,12],[x,u,23],'#30243aa6',1.7);path([[x,u-3,19],[x,u,24],[x,u+3,19]]);c.stroke()
   }
   line([x,y+6,10],[x,y+23,10],'#30243aa6',1.6);
   if(x<0&&x+a>0){
     line([0,y,z+1],[0,y+b,z+1],'#fff',2,10);
     line([0,y+b,z],[0,y+b,2],'#73fff8',2,12)
   }
 }
 function post(y){
   cube(-24,y,-23,48,23,36,steel,'#78caff44');
   cube(-15,y+2,9,30,18,116,steel,'#c5b7f97a');
   cube(-16,y+5,21,1,12,92,black);
   line([-17,y+11,25],[-17,y+11,111],'#52cfff',3,10);
   for(let k=0;k<4;k++)line([-9,y+20,24+k*4],[8,y+20,24+k*4],'#151324',1.8);
 }
 function draw(){
   c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,w,h);
   c.setTransform(scale,0,0,scale,w*.54,h*.61);
   c.lineJoin='round';
   for(let i=-13;i<=13;i++){
     line([-630,i*43,-65],[630,i*43,-65],'#b6a5ff1e',.85);
     line([i*43,-440,-65],[i*43,440,-65],'#b6a5ff1e',.85)
   }
   for(const [x,y] of [[-195,-128],[144,174],[-278,136],[290,-132]]){
     line([x-5,y,-64],[x+5,y,-64],'#9c91ed9c',1.35);line([x,y-5,-64],[x,y+5,-64],'#9c91ed9c',1.35);
   }
   for(let s of [-1,1]){
     let y=119*s;
     line([-500,y,-62],[500,y,-62],'#5bc3ff70',1.1);
     for(let i=-3;i<=3;i++){
       const x=i*183-(t*50)%183;
       line([x,y,-62],[x+23,y,-62],'#82dbff',1.8,6)
     }
   }
   c.shadowBlur=32*scale;c.shadowColor='#009fff';
   cube(-540,-66,-47,1080,132,11,black);c.shadowBlur=0;
   cube(-540,-70,-36,1080,140,29,steel,'#8c8cae');
   cube(-540,-62,-8,1080,124,8,black);
   for(let i=-32;i<=32;i++){
     const x=i*17-(t*34)%17;
     poly([[x,-62,0],[x+15.8,-62,0],[x+15.8,62,0],[x,62,0]],gradient([x,0,0],[x+16,0,0],'#294661','#11263b'));
     line([x,-62,0],[x,62,0],'#9091b54d',1);
   }
   for(let side of [-70,62])cube(-540,side,-7,1080,8,10,steel,'#ccc7ff7a');
   line([-540,71,-22],[540,71,-22],'#14162b',11);
   line([-540,71,-22],[540,71,-22],'#42baff',2.5,10);
   for(let i=-7;i<=7;i++){
     const x=i*78;
     cube(x,71,-33,14,3,23,black,'#8987aa');
     line([x+3,75,-20],[x+10,75,-20],'#cebcff',2,4);
   }
   post(-85);
   let offset=t*34;
   for(let i=Math.floor(offset/165)+4;i>=Math.floor(offset/165)-3;i--){
     parcel(i*165-offset,i)
   }
   const scan=gradient([0,0,0],[0,0,119],'#9576ff09','#a791ff63');
   poly([[0,-62,116],[0,62,116],[0,62,3],[0,-62,3]],scan);
   post(63);
   cube(-19,-85,121,38,171,22,steel,'#d9ccff9c');
   cube(-20,-64,125,1,127,12,black);
   line([-21,-59,130],[-21,59,130],'#5fd8ff',4,13);
   line([-21,-59,130],[-21,59,130],'#f3ebff',1.4);
   for(let i=-3;i<=3;i++)line([-8,i*6,144],[7,i*6,144],'#161325',2);
   for(let i=0;i<3;i++)line([-11+i*8,87,132],[-7+i*8,87,132],i?'#b194ff':'#65ffde',3,6);
 }
 function frame(now){
   if(!visible||paused)return;
   if(now-last>=32){
     t+=Math.min(.065,(now-last)/1000);last=now;
     yaw+=(tx-yaw)*.08;pitch+=(ty-pitch)*.08;draw()
   }
   raf=requestAnimationFrame(frame)
 }
 function size(){
   const dpr=Math.min(2,window.devicePixelRatio||1);
   w=canvas.width=Math.round(canvas.clientWidth*dpr);h=canvas.height=Math.round(canvas.clientHeight*dpr);
   scale=Math.min(w/585,h/315); if(w&&h)draw()
 }
 canvas.onpointermove=e=>{const r=canvas.getBoundingClientRect();tx=((e.clientX-r.left)/r.width-.5)*.13;ty=((e.clientY-r.top)/r.height-.5)*.12};
 canvas.onpointerleave=()=>{tx=ty=0};
 const resize=new ResizeObserver(size);resize.observe(canvas);size();
 const observer=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;cancelAnimationFrame(raf);if(visible&&!paused){last=performance.now();raf=requestAnimationFrame(frame)}});
 observer.observe(canvas);
 return ()=>{cancelAnimationFrame(raf);resize.disconnect();observer.disconnect()}
}
