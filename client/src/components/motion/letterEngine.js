// Return 07. Logical stage 320 × 180. All measurements below are in stage pixels.
const settings=[
 {word:"FORMA",gap:3,travel:18.5,place:"KYOTO",date:"10.04 — 12",paper:"#f5ecd8",ink:"#17171b",red:"#ee3c1c"},
 {word:"RUSH",delay:3,travel:82,place:"FM 88.4",date:"FRI   22:00",paper:"#09091c",ink:"#f1fbfb",trails:["#3130c6","#6f3cff","#fa3278","#ff784e"]}
];
const glyph={
 F:[32,"M0 0H32V11H13V23H29V34H13V56H0Z"],
 O:[39,"M19.5 -1C6 -1 0 5 0 19V37C0 51 6 57 19.5 57S39 51 39 37V19C39 5 33 -1 19.5 -1Z M19.5 10C24 10 25.5 12.5 25.5 18V38C25.5 43.5 24 46 19.5 46S13.5 43.5 13.5 38V18C13.5 12.5 15 10 19.5 10Z"],
 R:[38,"M0 0H19C32 0 37 5 37 17C37 25 34 29 29 31L38 56H24L17 35H13V56H0Z M13 10V25H17.5Q24 25 24 17.5Q24 10 17.5 10Z"],
 M:[50,"M0 56V0H17L25 28L33 0H50V56H37V23L29.5 48H20.5L13 23V56Z"],
 A:[42,"M0 56L11 0H31L42 56H28.4L27 46H15L13.5 56Z M16.5 36H25.5L21 9Z"],
 U:[39,"M0 0H13.5V38Q13.5 46 19.5 46Q25.5 46 25.5 38V0H39V38C39 51 33 57 19.5 57S0 51 0 38Z"],
 S:[37,"M36.5 17H23.5C23.5 12 22 9 18 9C14.6 9 13 10.8 13 14C13 18 17 20 23.5 23C33.5 27.5 37 32 37 40C37 51 30 57 18 57C5 57 0 51 0 38H13C13 44 15 47 18.5 47C22 47 24 45 24 41C24 37 20 35.2 13.5 32C3.8 27.3 0 23 0 15C0 5 7 -1 18 -1C31 -1 36.5 5 36.5 17Z"],
 H:[39,"M0 0H13.5V22H25.5V0H39V56H25.5V34H13.5V56H0Z"]
};
function ensurePaths(){for(let v of Object.values(glyph))if(typeof v[1]==="string")v[1]=new Path2D(v[1]);}
const clip=x=>Math.min(1,Math.max(0,x)),curve=(x,a,b)=>{let t=clip((x-a)/(b-a));return 1-Math.pow(1-t,3.5)*(1+3.5*t)},ease=(x,a,b)=>1-(1-clip((x-a)/(b-a)))**3.2;
function text(c,str,x,y,size,align,col,track=.5){
 c.save();c.font="900 "+size+"px Arial";c.fillStyle=col;c.textBaseline="alphabetic";let width=c.measureText(str).width+track*(str.length-1);if(align==="right")x-=width;
 for(let ch of str){c.fillText(ch,x,y);x+=c.measureText(ch).width+track}c.restore()
}
function box(c,x,y,w,h,col){c.fillStyle=col;c.fillRect(x,y,w,h)}
function paper(c,s){
 if(!paper.im){
  let d=document.createElement('canvas');d.width=640;d.height=360;
  let ctx=d.getContext('2d'),image=ctx.createImageData(640,360),seed=921;
  for(let i=0;i<image.data.length;i+=4){seed=(1664525*seed+1013904223)>>>0;let v=seed>>>24;image.data[i]=v;image.data[i+1]=v;image.data[i+2]=v;image.data[i+3]=255}ctx.putImageData(image,0,0);paper.im=d
 }
 c.save();c.globalCompositeOperation="overlay";c.globalAlpha=s;c.drawImage(paper.im,0,0,320,180);c.restore()
}
function type(c,ch,x,y,color){c.save();c.translate(x,y);c.fillStyle=color;c.fill(glyph[ch][1],"evenodd");c.restore()}
function fan(c,x,y,rot,k,s){
 c.save();c.translate(x,y);c.rotate(rot);
 for(let i=0;i<24;i++){
  c.save();c.rotate(i*Math.PI/12+k);c.beginPath();c.moveTo(9,0);c.lineTo(47,-1);c.lineTo(49,7);c.lineTo(17,3.5);c.closePath();c.fillStyle=i%3===1?"#ce3016":s.red;c.fill();c.restore()
 }
 c.restore()
}
function positions(f,s){
 let p=curve(f,7,36)-curve(f,42,60),g=s.gap+s.travel*p;
 let x=130.5;return [x-71-g*2,x-39-g,x,x+38+g,x+88+g*2];
}
function forma(c,f,s){
 box(c,0,0,320,180,s.paper);
 let p=curve(f,8,38)-curve(f,44,60);
 fan(c,285-27*p,-11,-.5,.47*p,s);
 fan(c,32+29*p,192,-.1,.48*p,s);
 // printer's monogram
 for(let i=0;i<4;i++){c.save();c.translate(18+4*i,16);c.transform(1,0,-.33,1,0,0);box(c,0,0,2.8,11,s.ink);c.restore()}
 text(c,"DESIGN WEEK",43,25,8,'left',s.ink,.55);
 let xs=positions(f,s);
 for(let i=0;i<5;i++)type(c,s.word[i],xs[i],60,i===2?s.red:s.ink);
 let a=curve(f,20,33)-curve(f,44,52)
 c.save();c.beginPath();c.rect(140,146,175,18);c.clip();
 text(c,s.place,164,158+(1-a)*18,10,"left",s.ink,.5);
 text(c,s.date,302,158+(1-a)*18,11,"right",s.ink,.35);
 box(c,218,151+(1-a)*18,6,6,s.red);c.restore()
}
function trace(f,s){
 // The lead completes the move first. Copies sample the same continuous trajectory.
 let p=curve(f,2,21),q=curve(f,38,48);
 return {x:160-s.travel*(1-p)+(s.travel+138)*q,y:84+39*(1-p)-43*q,alpha:ease(f,0,6)*(1-curve(f,42,48))}
}
function rushWord(c,s,m,col,outline=false){
 c.save();c.globalAlpha=m.alpha;c.translate(m.x,m.y);c.rotate(-.114);
 c.transform(1,0,-.19,1,0,0);c.scale(1.31,1.235);
 let x=-81;
 for(let ch of s.word){
  if(outline){c.save();c.translate(x,-28);c.lineWidth=1.25;c.strokeStyle=col;c.stroke(glyph[ch][1]);c.restore()}
  else type(c,ch,x,-28,col);
  x+=glyph[ch][0]+3
 }
 c.restore()
}
function rush(c,f,s){
 box(c,0,0,320,180,s.paper);
 let a=curve(f,1,19)-curve(f,40,57)
 c.save();c.translate(160,90);c.rotate(-.114);
 for(let sgn of [-1,1]){
  c.save();c.scale(sgn,sgn);c.globalAlpha=sgn<0?1-.94*(curve(f,0,5)-curve(f,18,28)):1-.94*(curve(f,34,40)-curve(f,55,60));
  for(let y=0;y<13;y++)for(let x=0;x<51;x++){
   let r=clip(1-y*.068-x*.017+.04*a);if(r<.08)continue
   c.fillStyle='#4238c0';c.beginPath();c.arc(172-4*x-y*.95,-89+4*y,1.68*r,0,7);c.fill()
  }
  c.transform(1,0,-.25,1,0,0);
  for(let j=0;j<3;j++)box(c,83+j*7+10*a,-71,4,15,j===2?'#ff6b4d':'#edeafa')
  c.restore()
 }
 c.restore()
 for(let i=4;i>=1;i--){let m=trace(f-i*s.delay,s);m.alpha*=1-curve(f,23+i,27+i)+curve(f,38+i*1.65,41+i*1.65);rushWord(c,s,m,s.trails[4-i],i===4)}
 rushWord(c,s,trace(f,s),s.ink);
 let h=curve(f,19,31)-curve(f,38,47)
 c.save();c.translate(0,-.5);
 for(let j=0;j<5;j++)box(c,17+j*3.1,20-[4,7,10,7,4][j]*.6,1.9,[4,7,10,7,4][j]*1.2,'#ff6755')
 text(c,s.place,41,24,10,'left',s.ink,.8);
 c.beginPath();c.rect(190,147,118,18);c.clip();text(c,s.date,302,161+19*(1-h),12,'right',s.ink,1.2);c.restore()
}
function draw(c,k,f,override={}){
 let s={...settings[k],...override};c.save();c.setTransform(c.canvas.width/320,0,0,c.canvas.height/180,0,0);
 (k?rush:forma)(c,f,s);paper(c,.095);c.restore()
}
// Selective 180 degree shutter. The registration marks and paper do not move.
function expose(c,k,f,override={},samples=7){
 ensurePaths();const buf=expose.buf??(expose.buf=document.createElement('canvas'));
 if(buf.width!==c.canvas.width||buf.height!==c.canvas.height){buf.width=c.canvas.width;buf.height=c.canvas.height}
 const b=buf.getContext('2d',{willReadFrequently:true});
 c.save();c.resetTransform();for(let i=0;i<samples;i++){
   draw(b,k,Math.min(59,Math.max(0,f+((i+.5)/samples-.5)*.5)),override);
   c.globalAlpha=1/(i+1);c.drawImage(buf,0,0)
 }c.restore()
}

export { expose };
