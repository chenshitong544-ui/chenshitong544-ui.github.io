(() => {
'use strict';
const $=id=>document.getElementById(id), scene=document.body.dataset.scene, motion=$('motion'), audio=$('music'), sound=$('sound'), card=$('card'), front=$('front'), letter=$('letter');
const prefers=window.matchMedia('(prefers-reduced-motion: reduce)');
let running=!prefers.matches, swapping=false, opened=false, ready=false, animating=false;
let t=0,dt=0,prev=0,burst=-20,burstX=768,burstY=536,frameID=0;
const PI=Math.PI,TAU=2*PI, {sin,cos,min,max,abs,pow}=Math, clamp=v=>max(0,min(1,v)),ease=v=>1-(1-clamp(v))**3;
function label(btn,txt,on){btn.setAttribute('aria-label',txt);btn.title=txt;btn.setAttribute('aria-pressed',String(on))}
function setMotion(v){running=v;document.body.classList.toggle('paused',!running);label(motion,v?'暂停动画':'播放动画',v);if(v) start();else stop()}
motion.onclick=()=>setMotion(!running);
function soundStatus(on){label(sound,on?'暂停音乐':'播放音乐',on)}
audio.volume=.55;
audio.onplaying=()=>soundStatus(true);
audio.onpause=()=>soundStatus(false);
sound.onclick=async()=>{
 if(!audio.paused){audio.pause();return}
 try{await audio.play()}catch{
  const info=$('status');info.textContent='音乐暂时没加载好，点音符再试一次';info.hidden=false;setTimeout(()=>info.hidden=true,3300)
 }
};
const art=$('artbutton'),still=$('still'),stage=$('stage'),ctx=stage.getContext('2d'),snow=$('snow'),air=snow.getContext('2d');
const sheet=document.createElement('canvas');sheet.width=1536;sheet.height=1024;
const bg=sheet.getContext('2d',{alpha:false});let base,flakes=[],vw,vh;
function view(){
 vw=innerWidth;vh=innerHeight;
 const dp=min(devicePixelRatio||1,1.6);snow.width=vw*dp;snow.height=vh*dp;air.setTransform(dp,0,0,dp,0,0);
 flakes=Array.from({length:min(137,Math.round(vw/14)+36)},()=>[Math.random(),Math.random(),Math.random(),Math.random()*TAU]);
 const px=still.getBoundingClientRect().width;
 if(px>0){
  let w=min(1440,max(720,Math.round(px*(devicePixelRatio||1)*1.23/3)*3));
  stage.width=w;stage.height=w*2/3;ctx.setTransform(w/1536,0,0,w/1536,0,0);
  base=document.createElement('canvas');base.width=w;base.height=stage.height;
  let bc=base.getContext('2d');bc.imageSmoothingQuality='high';bc.drawImage(sheet,0,0,w,base.height);
 }
 if(ready)draw();
}
function snowing(){
 air.clearRect(0,0,vw,vh);
 for(let [u,v,m,phase] of flakes){
  let y=(v*(vh+24)+t*(12+26*m))%(vh+24)-12;
  let x=vw*u+(16+15*m)*sin(t*.52+phase)+t*.32;
  x=((x+vw+20)%(vw+40))-20;
  air.fillStyle=m>.83?'#f8d486':'#fffcf3';
  air.globalAlpha=.27+m*.58+.1*sin(t+phase);air.beginPath();air.arc(x,y,.62+2.25*m*m,0,TAU);air.fill()
 }
 air.globalAlpha=1
}
function patch(x,y,w,h,sx,sy){bg.drawImage(still,sx,sy,w,h,x,y,w,h)}
// Keep fabric still while the individual embroidery motifs move.
const cutouts=new Map();
function motif(x,y,w,h){
 const tile=document.createElement('canvas');tile.width=w;tile.height=h;
 const ct=tile.getContext('2d');ct.drawImage(still,x,y,w,h,0,0,w,h);
 const im=ct.getImageData(0,0,w,h),p=im.data;
 for(let i=0;i<p.length;i+=4){
  const c=max(0,p[i]-p[i+2]-21,246-p[i+1],247-p[i]);
  const k=clamp((c-4)/31);
  p[i+3]=Math.round(255*k);
 }
 ct.putImageData(im,0,0);cutouts.set(x,tile);
}
function original(x,y,w,h,ox,oy,dx,dy,angle,k=1,opacity=1){
 ctx.save();ctx.translate(ox+dx,oy+dy);ctx.rotate(angle);ctx.scale(k,k);ctx.globalAlpha=opacity;
 if(cutouts.has(x))ctx.drawImage(cutouts.get(x),x-ox,y-oy,w,h);
 else ctx.drawImage(still,x,y,w,h,x-ox,y-oy,w,h);ctx.restore()
}
function glow(x,y,r,alpha,rgb='255,196,47'){
 const g=ctx.createRadialGradient(x,y,0,x,y,r);
 g.addColorStop(0,'rgba('+rgb+','+alpha+')');g.addColorStop(.43,'rgba('+rgb+','+alpha*.49+')');g.addColorStop(1,'rgba('+rgb+',0)');
 ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2)
}
const star=new Path2D('M0 -1 Q.09 -.12 .8 0 Q.09 .12 0 1 Q-.09 .12 -.8 0 Q-.09 -.12 0 -1Z');
function twinkle(x,y,r,a,col='#d5982a',theta=0){
 ctx.save();ctx.translate(x,y);ctx.rotate(theta);ctx.scale(r,r);ctx.fillStyle=col;ctx.globalAlpha=clamp(a);ctx.fill(star);ctx.restore()
}
function stitched(path,col,lite,w){
 ctx.strokeStyle=col;ctx.lineCap='round';ctx.lineJoin='round';ctx.lineWidth=w;ctx.stroke(path);
 ctx.save();ctx.strokeStyle=lite;ctx.lineWidth=w*.36;ctx.setLineDash([w*.86,w*.88]);ctx.stroke(path);ctx.restore()
}
function sparkles(points){
 points.forEach(([x,y,s],i)=>{
 const w=.5+.5*sin(t*(1.63+i*.029)+i*2.23);
 twinkle(x,y+7*sin(t*.8+i*1.6),s*(.51+.69*w),.38+.6*w,'#cd9134',.14*sin(t*.7+i))
 })
}
const noteShape=new Path2D('M6 12V-22L24-26V7 M6-15L24-19');
function note(x,y,k,a,dir,col){
 ctx.save();ctx.translate(x,y);ctx.rotate(dir);ctx.scale(k,k);ctx.globalAlpha=a;
 stitched(noteShape,col,'#f8bf7b',3.8);
 ctx.fillStyle=col;ctx.beginPath();ctx.ellipse(-1,13,8,5.4,-.42,0,TAU);ctx.ellipse(17,8,8,5.4,-.42,0,TAU);ctx.fill();ctx.restore()
}
function encore(j){
 const b=j<3.6?sin(PI*j/3.6):0;
 const wind=t*.93;
 original(599,328,80,67,639,360,16*sin(wind),11*cos(wind),.25*sin(wind)+b*.6);
 original(825,513,90,95,868,557,16*cos(wind*1.32),20*sin(wind*1.32),-.33*cos(wind*1.25)-.7*b);
 for(let i=0;i<3;i++){
  const p=((t/9.6+i/3+.1)%1),a=min(1,sin(PI*p)*2.4);
  const x=211+167*i+p*345+80*sin(p*TAU*1.35+i);
  const y=170+45*(i%2)+655*p;
  original(599,328,80,67,640,361,x-640,y-361,.52*sin(TAU*p*2)+p*4+i,.54+.13*cos(i*6.65+p*3),.87*a)
 }
 for(let i=0;i<4;i++){
  let p=(t*.19+.24*i+.045)%1;
  note(421+309*p+35*sin(p*TAU+i),657-461*p,.91+.22*sin(p*6+i),.88*sin(PI*p)**.69,-.28+.28*sin(t*1.3+i),i%2?'#a03034':'#b78222')
 }
 sparkles([[325,332,16],[726,141,21],[1311,291,23],[1022,365,12],[602,775,17],[790,879,13],[154,521,14],[1174,195,15],[972,112,14],[754,451,15]]);
 if(b>0){
  for(let i=0;i<9;i++){
   let p=clamp(j/2.85-i*.046),x=410+855*p,y=653-276*sin(p*PI)-77*p+45*sin(p*TAU*1.48+i);
   if(p>0&&p<1)note(x,y,1.4+i%3*.2,sin(p*PI)**.5,-.25+.4*sin(p*9+i),['#ad3032','#c28720','#426344'][i%3])
  }
 }
}
const heartPath=new Path2D('M0 27 C-9 15 -37 2 -26 -16 C-21 -25 -7 -24 0 -10 C9 -25 27 -26 29 -10 C31 5 14 17 0 27Z');
function heart(x,y,k,alpha,angle,filled=false){
 ctx.save();ctx.globalAlpha=clamp(alpha);ctx.translate(x,y);ctx.scale(k,k);ctx.rotate(angle);
 if(filled){ctx.fillStyle='#da4850';ctx.fill(heartPath)}
 stitched(heartPath,'#cf4544','#ff9080',5);ctx.restore()
}
let fur;
const eyes=[
 [504,531,41,19,-.18,'M458 536Q510 497 548 521Q509 570 458 536Z'],
 [618,476,32,17,-.71,'M594 497Q599 464 643 452Q647 491 597 503Z'],
 [954,475,31,34,.3,'M924 470Q934 434 968 453Q994 465 978 507Q927 505 924 470Z'],
 [1065,525,43,32,.08,'M1027 530Q1069 465 1110 534Q1062 578 1027 530Z']
].map(([x,y,rx,ry,theta,d])=>[x,y,rx,ry,theta,new Path2D(d)]);
function blink(which,closed){
 if(closed<.01)return;
 for(const [x,y,a,b,theta,shape] of eyes.slice(which*2,which*2+2)){
  ctx.save();ctx.translate(x,y);ctx.rotate(theta);
  const cx=-(1-closed)*b*1.54,cy=closed*9;
  const lid=new Path2D();lid.moveTo(-a,3+cx*.46);lid.quadraticCurveTo(0,cx+cy*1.6,a,3+cx*.46);
  ctx.beginPath();ctx.rect(-a-10,-b-14,a*2+20,2*b+28);
  ctx.clip();
  const sweep=new Path2D();sweep.moveTo(-a-9,-b-14);sweep.lineTo(-a-9,4+cx*.36);sweep.quadraticCurveTo(0,cx+cy*1.7,a+9,4+cx*.36);sweep.lineTo(a+9,-b-14);sweep.closePath();
  const lower=new Path2D();lower.moveTo(-a-9,b+14);lower.lineTo(-a-9,3+(1-closed)*b);lower.quadraticCurveTo(0,cy*1.3+(1-closed)*b*1.8,a+9,3+(1-closed)*b);lower.lineTo(a+9,b+14);lower.closePath();
  ctx.save();ctx.rotate(-theta);ctx.translate(-x,-y);ctx.lineWidth=5;
  ctx.fillStyle=fur;ctx.strokeStyle=fur;ctx.globalAlpha=clamp(closed*5);
  if(closed>.88){ctx.fill(shape);ctx.stroke(shape)}else{
   ctx.clip(shape);ctx.translate(x,y);ctx.rotate(theta);ctx.fill(sweep);ctx.fill(lower)
  }
  ctx.restore();ctx.globalAlpha=clamp(closed*4);stitched(lid,which?'#68330f':'#503729',which?'#915727':'#81604c',which?7:6);
  ctx.restore()
 }
}
function bat(time,mid,len){return clamp((len-abs(time-mid))/.16)}
function paws(j){
 let p=t%7.8;
 const active=j<2.9?sin(PI*j/2.9):0;
 const bounce=sin(3.4*t)+.32*sin(6.8*t);
 original(329,223,96,94,379,270,-7*sin(t),6*cos(t*2),.09*sin(t*2),1+.09*bounce+.26*active);
 original(1127,239,89,91,1169,281,8*sin(t),-9*cos(t*2.2),-.11*sin(t*2.2),1-.08*bounce+.25*active);
 blink(0,max(bat(p,1.15,.29),bat(p,6.81,.19),bat(j,.48,.46)));
 blink(1,max(bat(p,3.04,.235),bat(p,3.55,.181),bat(j,.91,.44)));
 if(active>.001)for(let x of [713,868])glow(x,446,74,active*.33,'255,95,77');
 for(let i=0;i<4;i++){
  let s=(t*.245+i*.247)%1;
  let x=(i%2?1292:241)+30*cos(s*6+i*1.37);
  heart(x,661-379*s,.34+.24*sin(s*PI),.8*sin(PI*s),.41*sin(s*3+i),i%3===0)
 }
 sparkles([[198,351,19],[1289,385,19],[448,130,18],[1360,736,21],[105,682,16],[1106,164,12],[1378,493,13],[232,783,16]]);
 if(active>.001){
  for(let i=0;i<13;i++){
   let p=clamp((j-.057*i)/2.1),hl=i%2===0;
   if(p>0&&p<1)heart((hl?560:968)+(hl?-1:1)*p*(316+144*sin(i*3.42))+sin(p*6+i)*73,561-p*(400+i*16),.65+.35*sin(i),sin(PI*p)**.5,.4*sin(i+p*5),i%3===1)
  }
 }
}
function glowScene(j){
 const swing=.126*sin(1.75*t)+.035*sin(3.5*t);
 const plus=j<4.2?sin(PI*j/4.2):0;
 const a=swing+.34*sin(j*4.4)*plus*max(0,1-j/3);
 const x=800-18*cos(a)-148*sin(a),y=466-18*sin(a)+148*cos(a);
 const lamp=.47+.09*sin(t*2)+.035*cos(t*3.9);
 const bunnyTime=t%7.6;
 const jump=(s,d)=>s>=0&&s<=d?4*(s/d)*(1-s/d):0;
 let hop=jump(j-.15,.63)*97+jump(j-.97,.51)*51+jump(bunnyTime-4.63,.78)*34;
 const dx=17*jump(j,.82)-11*jump(j-.89,.67);
 ctx.save();
 ctx.fillStyle='rgba(104,74,43,'+(.11-hop*.00071)+')';ctx.beginPath();ctx.ellipse(620,917,71-hop*.19,10,0,0,TAU);ctx.fill();ctx.restore();
 original(547,741,159,185,625,918,dx,-hop,.028*sin(2.31*t)+.0008*hop);
 original(656,502,250,192,800,466,0,0,a);
  ctx.save();ctx.translate(800,466);ctx.rotate(a);ctx.lineCap='round';ctx.strokeStyle='#4e3825';ctx.lineWidth=4;
 ctx.beginPath();ctx.moveTo(0,0);ctx.quadraticCurveTo(-13,16,-17.6,43);ctx.stroke();ctx.restore();
 glow(x,y,204+20*sin(t*2)+plus*161,lamp+.21*plus);
 glow(x,y,66,.69,'255,221,103');twinkle(x,y,19+6*sin(t*2.5),.96,'#fffce0');
 glow(157,101,98+10*sin(1.5*t),.25+.05*sin(t));
 glow(642+dx,808-hop,112,.085+plus*.18);
 for(let i=0;i<15;i++){
  const p=(t*.129+i*.257)%1;
  const xx=x-46+(i%2?-1:1)*p*(198+110*sin(i*2.24))+30*cos(p*11+i);
  const yy=y-455*p+120*sin(i+p*3);
  const k=sin(PI*p)*(.76+.24*sin(2.5*t+i))*clamp((875-xx)/65);
  glow(xx,yy,24,k*.54);
  twinkle(xx,yy,8+3.8*cos(i*2),k,'#cf9a27',.3*sin(i+t))
 }
 sparkles([[323,115,16],[620,140,21],[748,81,11],[214,755,11],[399,606,18],[1350,732,15],[1249,303,15],[940,842,12],[1394,166,23]]);
 if(plus>.005){
  for(let i=0;i<14;i++){
   let s=clamp((j-.074*i)/2.93);
   let xx=x+sin(i*2.75)*s*358+66*sin(6.6*s+i),yy=y-(i%2?1:-1)*s*181-167*sin(PI*s);
   if(s>0&&s<1){glow(xx,yy,53,.49*sin(s*PI));twinkle(xx,yy,12+10*sin(s*PI),sin(PI*s),'#d7991e',s*PI+i)}
  }
 }
}
function ripple(j){
 if(j>1.28||j<0)return;
 for(let i=0;i<14;i++){
  const p=clamp((j-i%5*.043)/1.03),a=i*TAU/14;
  const x=burstX+cos(a)*(81+(i%3)*38)*ease(p),y=burstY+sin(a)*(85+(i%3)*41)*ease(p)-52*p;
  if(scene==='paws'&&i%2===0)heart(x,y,.42+.17*(i%3),sin(PI*p),a*.1-.43,i%4===0);
  else twinkle(x,y,10+(i%3)*6,sin(PI*p),i%4===0?'#b83136':'#d89f3b',p*1.15)
 }
}
function draw(){
 snowing();if(opened||!ready||!base)return;
 ctx.drawImage(base,0,0,1536,1024);ctx.lineCap='round';
 let j=t-burst;
 if(scene==='paws')paws(j);
 else if(scene==='encore')encore(j);
 else glowScene(j);
 ripple(j)
}
function tick(ms){
 if(!running||document.hidden){animating=false;return}
 if(ms-prev>=32||!prev){dt=prev?min(.09,(ms-prev)/1000):0;prev=ms;t+=dt;draw()}
 frameID=requestAnimationFrame(tick)
}
function start(){if(!running||animating||document.hidden)return;animating=true;prev=0;frameID=requestAnimationFrame(tick)}
function stop(){animating=false;cancelAnimationFrame(frameID);prev=0}
document.addEventListener('visibilitychange',()=>{if(document.hidden){stop();if(!audio.paused)audio.pause()}else start()});
let resizeTime;
window.addEventListener('resize',()=>{clearTimeout(resizeTime);resizeTime=setTimeout(view,140)});
function init(){
 if(ready||!still.naturalWidth)return;
 bg.drawImage(still,0,0);
 if(scene==='encore'){motif(599,328,80,67);motif(825,513,90,95);patch(599,328,80,67,635,210);patch(825,513,90,95,875,340)}
 if(scene==='paws'){
  motif(329,223,96,94);motif(1127,239,89,91);patch(329,223,96,94,96,240);patch(1127,239,89,91,1345,258);
  const cloth=document.createElement('canvas');cloth.width=200;cloth.height=106;
  cloth.getContext('2d').drawImage(still,37,98,200,106,0,0,200,106);
  fur=ctx.createPattern(cloth,'repeat')
 }
 if(scene==='glow'){
  motif(656,502,250,192);patch(547,741,159,185,325,528);patch(656,502,250,192,357,416);patch(771,474,33,38,471,478)
 }
 ready=true;view();art.classList.add('ready');start()
}
still.addEventListener('load',init);setMotion(!prefers.matches);
if(still.complete)init();else view();
art.onclick=event=>{
 const b=stage.getBoundingClientRect();
 if(event.detail&&event.clientY<b.bottom){burstX=(event.clientX-b.left)/b.width*1536;burstY=(event.clientY-b.top)/b.height*1024}
 else{burstX=scene==='encore'?648:771;burstY=scene==='paws'?387:552}
 burst=t;
 if(!running){t+=.6;draw()}
};
async function flip(toLetter){
 if(swapping||toLetter===opened)return;
 swapping=true;
 const animate=running&&!prefers.matches&&typeof card.animate==='function';
 const turn=async(incoming)=>{
  if(!animate)return;
  const rot=toLetter?1:-1;
  const edge={transform:'rotateY('+(incoming?1:-1)*rot*88+'deg) scale(.96)',opacity:.3},flat={transform:'none',opacity:1};
  const a=card.animate(incoming?[edge,flat]:[flat,edge],{duration:incoming?425:290,easing:incoming?'cubic-bezier(.17,.84,.27,1)':'cubic-bezier(.55,0,.9,.4)',fill:'forwards'});
  try{await a.finished}catch{}a.cancel();
 };
 await turn(false);opened=toLetter;front.hidden=opened;letter.hidden=!opened;
 if(!opened){view();draw()}
 if(scrollY>10)window.scrollTo({top:0,behavior:'instant'});
 await turn(true);swapping=false;
 const target=$(opened?'close':'open');target.focus({preventScroll:true});
}
$('open').onclick=()=>flip(true);$('close').onclick=()=>flip(false);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&opened)flip(false)});
})();
