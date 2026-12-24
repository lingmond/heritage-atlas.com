(async function(){
const canvas=document.querySelector('#poster'),g=canvas.getContext('2d',{willReadFrequently:true});
const W=1400,H=990;g.scale(canvas.width/W,canvas.height/H);
const S=(w,h)=>{let c=document.createElement('canvas');c.width=w;c.height=h;return c};
const load=src=>new Promise((ok,no)=>{let i=new Image();i.onload=()=>ok(i);i.onerror=()=>no(Error(src));i.src=src});
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),mix=(a,b,t)=>a+(b-a)*t;
let seed=70523;function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
await document.fonts.load('26px Song','遗见山河非遗GIS平台行政区划地形海拔植被气温降水核密度开发者安琪玥');
await document.fonts.load('24px Sans','行政区划地形海拔植被气温降水核密度扫码访问');
// Warm paper and a very light wash of the platform's landscape illustration.
g.fillStyle='#eee3c9';g.fillRect(0,0,W,H);
let bg=await load('../assets/bg/baitian.jpg');
g.save();g.globalAlpha=.38;g.drawImage(bg,0,bg.height*.12,bg.width,bg.height*.88,0,0,W,H);g.restore();
let paper=g.createRadialGradient(700,440,190,700,440,880);
paper.addColorStop(0,'#f4e9d000');paper.addColorStop(.68,'#e8d7b62b');paper.addColorStop(1,'#b89a694d');
g.fillStyle=paper;g.fillRect(0,0,W,H);
g.save();g.globalAlpha=.13;
for(let i=0;i<110000;i++){
 g.fillStyle=rand()<.5?'#9d8057':'#fff9e9';
 g.fillRect(rand()*W,rand()*H,.35+rand()*.8,.3+rand()*.6);
}g.restore();
const west=73.45112711590004,south=17.629164462900043,east=135,north=53.554166475099954;
const mx=135,my=128,mw=1130,mh=mw*(north-south)/(east-west);
// The native KDE camera supplies the ground-plane projection. The same
// homography registers every thematic layer and boundary to its base.
const corners=[[493.9764035133,300.9006285173],[1379.0235964867,300.9006285173],
 [1533.7956622978,768.7341237777],[339.2043377022,768.7341237777]]
 .map(([x,y])=>[140+(x-339.2043377022)*.94,240+(y-300.9006285173)*1.14]);
function solve(A,b){
 let n=b.length;for(let i=0;i<n;i++){
  let p=i;for(let j=i+1;j<n;j++)if(Math.abs(A[j][i])>Math.abs(A[p][i]))p=j;
  [A[i],A[p]]=[A[p],A[i]];[b[i],b[p]]=[b[p],b[i]];
  let d=A[i][i];for(let k=i;k<n;k++)A[i][k]/=d;b[i]/=d;
  for(let j=0;j<n;j++)if(j!==i){let f=A[j][i];for(let k=i;k<n;k++)A[j][k]-=f*A[i][k];b[j]-=f*b[i]}
 }return b
}
let aa=[],bb=[];for(let [i,[x,y]] of corners.entries()){
 let [u,v]=[[0,0],[1,0],[1,1],[0,1]][i];
 aa.push([u,v,1,0,0,0,-x*u,-x*v]);bb.push(x);
 aa.push([0,0,0,u,v,1,-y*u,-y*v]);bb.push(y)
}const hh=solve(aa,bb);
function UV(u,v){let d=hh[6]*u+hh[7]*v+1;return [(hh[0]*u+hh[1]*v+hh[2])/d,(hh[3]*u+hh[4]*v+hh[5])/d]}
function P(lon,lat){return UV((lon-west)/(east-west),(north-lat)/(north-south))}
function geom(f){
 let p=new Path2D(),ps=f.type==='MultiPolygon'?f.coordinates:[f.coordinates];
 for(let poly of ps)for(let ring of poly){
  if(ring.every(q=>q[1]<south-.05))continue;
  ring.forEach(([x,y],i)=>{let q=P(x,y);i?p.lineTo(...q):p.moveTo(...q)});p.closePath()
 }return p
}
const provinces=SIX_GEO.provinces.map(geom),land=new Path2D();
for(let p of provinces)land.addPath(p);
// Curved, shared radial boundaries make a single geographic plate.
const cx=698,cy=476,angles=[-180,-160,-80,-24,38,105,180],R=1900;
function ray(a){
 let t=a*Math.PI/180,dx=Math.cos(t),dy=Math.sin(t),bend=38*Math.sin(t*2+.4);
 return {end:[cx+R*dx,cy+R*dy],
  c1:[cx+R*.32*dx-bend*dy,cy+R*.32*dy+bend*dx],
  c2:[cx+R*.67*dx-bend*dy,cy+R*.67*dy+bend*dx]}
}
let rays=angles.slice(0,6).map(ray);rays.push(rays[0]);
function wedge(i){
 let a=rays[i],b=rays[i+1],p=new Path2D();p.moveTo(cx,cy);
 p.bezierCurveTo(...a.c1,...a.c2,...a.end);
 // Close outside the page, along the arc between the two rays.
 let a0=angles[i]*Math.PI/180,a1=angles[i+1]*Math.PI/180;
 p.arc(cx,cy,R,a0,a1,false);
 p.bezierCurveTo(...b.c2,...b.c1,cx,cy);p.closePath();return p
}
let sectors=Array.from({length:6},(_,i)=>wedge(i));
const dem=new Int16Array(await (await fetch('../terrain_out/china-height.bin')).arrayBuffer());
const dw=2400,dh=1724,tw=1300,th=Math.round(tw*mh/mw);
const elev=(x,y)=>{let h=dem[clamp(y,0,dh-1)*dw+clamp(x,0,dw-1)];return h===32767?0:Math.max(0,h)};
let heights=new Float32Array(tw*th),shades=new Float32Array(tw*th);
for(let y=0;y<th;y++)for(let x=0;x<tw;x++){
 let u=Math.round(x/(tw-1)*(dw-1)),v=Math.round(y/(th-1)*(dh-1)),i=y*tw+x;
 heights[i]=elev(u,v);
 shades[i]=clamp(1+(elev(u+4,v)-elev(u-4,v)+elev(u,v+4)-elev(u,v-4))*.0017,.58,1.3);
}
function ramp(stops,t){
 t=clamp(t);let k=0;while(k<stops.length-2&&t>stops[k+1][0])k++;
 let [a,c]=stops[k],[b,d]=stops[k+1],f=clamp((t-a)/(b-a));
 return c.map((v,j)=>mix(v,d[j],f))
}
function rgb(hex){return [1,3,5].map(i=>parseInt(hex.slice(i,i+2),16))}
const mkRamp=st=>st.map(([t,c])=>[t,rgb(c)]);
function raster(fn,strength=1){
 let c=S(tw,th),q=c.getContext('2d'),im=q.createImageData(tw,th),p=im.data;
 for(let i=0;i<heights.length;i++){
  let col=fn(i),s=1+(shades[i]-1)*strength,j=i*4;
  p[j]=col[0]*s;p[j+1]=col[1]*s;p[j+2]=col[2]*s;p[j+3]=255
 }q.putImageData(im,0,0);return c
}
const adminRamp=mkRamp([[0,'#b8a88b'],[.45,'#c8b995'],[1,'#e0d1ae']]);
const terrRamp=mkRamp([[0,'#87937d'],[.12,'#a9a284'],[.3,'#b9a57c'],[.5,'#a38967'],[.7,'#b7a387'],[1,'#e1d8bf']]);
let admin=raster(i=>ramp(adminRamp,.55),.12);
let terrain=raster(i=>ramp(terrRamp,clamp(heights[i]/7000)),.68);
const brassRamp=mkRamp([[0,'#a99568'],[.5,'#b6a477'],[1,'#c4b185']]);
let brass=raster(i=>ramp(brassRamp,clamp(heights[i]/7000)),.15);
async function pixels(name){
 let im=await load('../assets/earth/'+name+'.webp'),c=S(tw,th),q=c.getContext('2d',{willReadFrequently:true});
 q.drawImage(im,0,0,tw,th);return q.getImageData(0,0,tw,th).data
}
function nearest(r,v,b,st){
 let best=Infinity,value=0;
 for(let k=0;k<st.length-1;k++){
  let [a,c]=st[k],[z,d]=st[k+1],dx=d[0]-c[0],dy=d[1]-c[1],dz=d[2]-c[2];
  let t=clamp(((r-c[0])*dx+(v-c[1])*dy+(b-c[2])*dz)/(dx*dx+dy*dy+dz*dz||1));
  let e=(r-c[0]-t*dx)**2+(v-c[1]-t*dy)**2+(b-c[2]-t*dz)**2;
  if(e<best){best=e;value=mix(a,z,t)}
 }return value
}
function sourceStops(st){return st.map(([v,c])=>[v,rgb(c)])}
const tempSrc=sourceStops([[0,'#4f6e8c'],[.15,'#6d8fa8'],[.32,'#90b5b6'],[.45,'#b7cba4'],[.58,'#d6d18c'],[.7,'#e8c87c'],[.8,'#dd9c67'],[.92,'#c46a51'],[1,'#9f4740']]);
const rainSrc=sourceStops([[0,'#ddd6b6'],[.15,'#cbd0a0'],[.3,'#a8c398'],[.45,'#7fb1a0'],[.6,'#6196a4'],[.76,'#4f7d9d'],[.9,'#42628b'],[1,'#364b73']]);
const vegSrc=sourceStops([[0,'#45785a'],[.25,'#939e61'],[.5,'#bab473'],[.75,'#c7ad6d'],[1,'#9d9784']]);
const tempRamp=mkRamp([[0,'#e1ccad'],[.26,'#d8b291'],[.5,'#c58b6e'],[.72,'#ab644d'],[1,'#803d35']]);
const rainRamp=mkRamp([[0,'#d4dcc5'],[.25,'#a8c9bc'],[.5,'#77aab1'],[.75,'#4c859d'],[1,'#315f83']]);
const vegRamp=mkRamp([[0,'#346b58'],[.25,'#618969'],[.5,'#91a17a'],[.75,'#9da578'],[1,'#768773']]);
async function field(name,src,dst){
 let p=await pixels(name),a=new Float32Array(tw*th);
 for(let i=0;i<a.length;i++)a[i]=nearest(p[4*i],p[4*i+1],p[4*i+2],src);
 let img=raster(i=>ramp(dst,a[i]),name==='vegetation'?.55:.10);return {img,a}
}
let [veg,temp,rain]=await Promise.all([
 field('vegetation',vegSrc,vegRamp),field('temp',tempSrc,tempRamp),field('precip',rainSrc,rainRamp)
]);
function clip(i){g.clip(sectors[i]);g.clip(land,'evenodd')}
// Reproject a geographic raster onto the shared camera plane.
function triangle(img,s,t){
 let [a,b,c]=s,[p,q,r]=t;
 let den=a[0]*(b[1]-c[1])+b[0]*(c[1]-a[1])+c[0]*(a[1]-b[1]);
 const coef=z=>[(z[0]*(b[1]-c[1])+z[1]*(c[1]-a[1])+z[2]*(a[1]-b[1]))/den,
  (z[0]*(c[0]-b[0])+z[1]*(a[0]-c[0])+z[2]*(b[0]-a[0]))/den,
  (z[0]*(b[0]*c[1]-c[0]*b[1])+z[1]*(c[0]*a[1]-a[0]*c[1])+z[2]*(a[0]*b[1]-b[0]*a[1]))/den];
 let [ax,bx,cx]=coef([p[0],q[0],r[0]]),[ay,by,cy]=coef([p[1],q[1],r[1]]);
 let mx=(p[0]+q[0]+r[0])/3,my=(p[1]+q[1]+r[1])/3;
 g.save();g.beginPath();for(let [i,z] of t.entries()){
  let dx=z[0]-mx,dy=z[1]-my,l=Math.hypot(dx,dy),xx=z[0]+dx/l*.65,yy=z[1]+dy/l*.65;
  i?g.lineTo(xx,yy):g.moveTo(xx,yy)
 }g.closePath();g.clip();g.transform(ax,ay,bx,by,cx,cy);g.drawImage(img,0,0);g.restore()
}
function projected(img){
 let nx=38,ny=28;
 for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){
  let uv=[[x/nx,y/ny],[(x+1)/nx,y/ny],[(x+1)/nx,(y+1)/ny],[x/nx,(y+1)/ny]];
  let s=uv.map(([u,v])=>[u*img.width,v*img.height]),t=uv.map(([u,v])=>UV(u,v));
  for(let ids of [[0,1,2],[0,2,3]])triangle(img,ids.map(i=>s[i]),ids.map(i=>t[i]))
 }
}
function plate(i,img){g.save();clip(i);projected(img);g.restore()}
// Keep the southern island inset and the main plate clear of the footer.
function mapTransform(){g.translate(700,490);g.scale(1.18,.97);g.translate(-700,-480)}
g.save();mapTransform();
// A restrained shadow separates the geographic plate from the paper.
g.save();g.shadowColor='#725a3f50';g.shadowBlur=15;g.shadowOffsetY=7;
g.fillStyle='#b8a584';g.fill(land,'evenodd');g.restore();
plate(0,admin);plate(1,temp.img);plate(2,veg.img);plate(3,brass);plate(4,rain.img);plate(5,terrain);
g.save();clip(0);
const adminColors=['#b8ad8e','#c2b695','#a9a58b','#c9b997','#b5ad95','#d1c3a4'];
for(let [i,p] of provinces.entries()){g.fillStyle=adminColors[i%adminColors.length];g.fill(p,'evenodd')}
g.restore();
// Fine administrative boundaries appear only in their thematic sector.
g.save();clip(0);g.lineWidth=.8;g.strokeStyle='#77684fb5';
for(let f of SIX_GEO.cities)g.stroke(geom(f));
g.lineWidth=1.35;g.strokeStyle='#655940';for(let p of provinces)g.stroke(p);g.restore();
// Geographic graticules give the administrative plate a fine survey texture.
g.save();clip(0);g.strokeStyle='#e9dbb98c';g.lineWidth=.65;
for(let lon=75;lon<=135;lon+=3){
 g.beginPath();for(let lat=south;lat<=north;lat+=.4){let p=P(lon,lat);lat===south?g.moveTo(...p):g.lineTo(...p)}g.stroke()
}
for(let lat=20;lat<=54;lat+=3){
 g.beginPath();for(let lon=west;lon<=east;lon+=.5){let p=P(lon,lat);lon===west?g.moveTo(...p):g.lineTo(...p)}g.stroke()
}g.restore();
// Scalar isolines follow the actual raster fields, giving climate and
// elevation their own spatial texture.
function contours(sector,a,levels,color,width){
 g.save();clip(sector);g.strokeStyle=color;g.lineWidth=width;g.lineJoin='round';
 const step=3,sx=mw/(tw-1),sy=mh/(th-1);
 for(let level of levels){
  g.beginPath();
  for(let y=0;y<th-step;y+=step)for(let x=0;x<tw-step;x+=step){
   let v=[a[y*tw+x],a[y*tw+x+step],a[(y+step)*tw+x+step],a[(y+step)*tw+x]];
   let pos=[[x,y],[x+step,y],[x+step,y+step],[x,y+step]],hit=[];
   for(let k=0;k<4;k++){
    let m=(k+1)%4;if((v[k]<level)!==(v[m]<level)){
     let t=(level-v[k])/(v[m]-v[k]);
     hit.push(UV(mix(pos[k][0],pos[m][0],t)/(tw-1),mix(pos[k][1],pos[m][1],t)/(th-1)))
    }
   }
   for(let k=0;k+1<hit.length;k+=2){g.moveTo(...hit[k]);g.lineTo(...hit[k+1])}
  }g.stroke()
 }g.restore()
}
contours(1,temp.a,[.32,.48,.63,.78,.9],'#f1c5a77c',1);
contours(4,rain.a,[.25,.4,.55,.7,.85],'#d4ede0b0',1.05);
contours(5,heights,[1000,2500,4000,5500],'#f2dfb69c',.9);
// Forest texture is sampled only where the vegetation raster is forest.
g.save();clip(2);g.globalAlpha=.25;
for(let i=0;i<95000;i++){
 let u=rand(),v=rand(),ix=Math.floor(u*(tw-1)),iy=Math.floor(v*(th-1));
 if(veg.a[iy*tw+ix]>.24)continue;
 g.fillStyle=rand()<.55?'#214f40':'#c1cf9c';
 let [xx,yy]=UV(u,v);g.fillRect(xx,yy,.45+rand()*.6,.8+rand()*1.15)
}g.restore();
// Province edges remain below the elevated density surface.
g.save();g.strokeStyle='#6d624b88';g.lineWidth=.75;for(let p of provinces)g.stroke(p);g.restore();
// The site's WebGL renderer supplies this transparent, sector-filtered
// density surface. Its camera and the map projection above are identical.
let nativeKde=await load('../.preview/native-six/kde-native.png');
// Gently etched boundaries between the six views.
g.save();g.clip(land,'evenodd');
for(let a of rays.slice(0,6)){
 g.beginPath();g.moveTo(cx,cy);g.bezierCurveTo(...a.c1,...a.c2,...a.end);
 g.strokeStyle='#786b5090';g.lineWidth=2.4;g.stroke();
 g.strokeStyle='#f2e2bd';g.lineWidth=1.25;g.stroke()
}g.restore();
g.drawImage(nativeKde,140-339.2043377022*.94,240-300.9006285173*1.14,1585*.94,1000*1.14);
g.restore();
// A geographically scaled inset retains the islands south of the main
// display extent without allowing them to drift into the footer.
const ix=1153,iy=634,iw=145,ih=153,iw0=106,ie=124,is=3,inorth=22;
const IX=x=>ix+(x-iw0)/(ie-iw0)*iw,IY=y=>iy+(inorth-y)/(inorth-is)*ih;
g.save();g.fillStyle='#e9ddc3';g.fillRect(ix,iy,iw,ih);
g.beginPath();g.rect(ix,iy,iw,ih);g.clip();
for(let f of SIX_GEO.provinces){
 let p=new Path2D(),ps=f.type==='MultiPolygon'?f.coordinates:[f.coordinates];
 for(let poly of ps)for(let ring of poly){
  ring.forEach(([x,y],i)=>i?p.lineTo(IX(x),IY(y)):p.moveTo(IX(x),IY(y)));p.closePath()
 }
 g.fillStyle='#aa9a76';g.fill(p,'evenodd');g.strokeStyle='#75684f';g.lineWidth=.45;g.stroke(p)
}
g.restore();g.strokeStyle='#968567';g.lineWidth=.75;g.strokeRect(ix,iy,iw,ih);
g.save();g.font='16px Sans';g.textAlign='center';g.textBaseline='middle';g.fillStyle='#514735';
g.fillText('南海诸岛',ix+iw/2,620);g.restore();
// Labels sit on their respective geographic areas.
g.save();mapTransform();
function mapLabel(s,x,y){
 g.save();g.font='23px Sans';g.textAlign='center';g.textBaseline='middle';
 g.lineJoin='round';g.strokeStyle='#f0e1c6e8';g.lineWidth=5;g.strokeText(s,x,y);
 g.fillStyle='#302c23';g.fillText(s,x,y);g.restore()
}
mapLabel('行政区划',...P(81.5,41));
mapLabel('气温',...P(96,41));
mapLabel('植被',...P(113,43));
mapLabel('地形海拔',...P(89,31));
mapLabel('降水',...P(108,24));
mapLabel('核密度',...P(120,27));
// A small ink title sits at the shared center without covering the peaks.
g.save();g.translate(698,480);g.scale(1,.50);
let wash=g.createRadialGradient(0,0,35,0,0,225);
wash.addColorStop(0,'#f3e5c8ef');wash.addColorStop(.62,'#f1e2c8b8');wash.addColorStop(1,'#f1e2c800');
g.fillStyle=wash;g.fillRect(-225,-225,450,450);g.restore();
let title=await getBrushCutout(),tc=title.getContext('2d',{willReadFrequently:true});
let ti=tc.getImageData(0,0,title.width,title.height),tp=ti.data;
for(let i=0;i<tp.length;i+=4){let l=tp[i]*.21+tp[i+1]*.72+tp[i+2]*.07;
 tp[i]=35+l*.09;tp[i+1]=29+l*.075;tp[i+2]=22+l*.06
}tc.putImageData(ti,0,0);
g.drawImage(title,548,423,300,129);
g.save();g.font='24px Sans';g.textAlign='center';g.textBaseline='middle';
g.strokeStyle='#f2e5cbdf';g.lineWidth=4;g.strokeText('非遗GIS平台',698,562);
g.fillStyle='#332a20';g.fillText('非遗GIS平台',698,562);g.restore();
g.restore();
// Page furniture is kept clear of the map.
g.fillStyle='#473c2d';g.font='19px Sans';g.textAlign='left';g.textBaseline='middle';
g.fillText('开发者：安琪玥',48,45);
g.strokeStyle='#9b835d9e';g.lineWidth=1;g.beginPath();g.moveTo(48,71);g.lineTo(194,71);g.stroke();
g.strokeStyle='#9b835d';g.beginPath();g.moveTo(48,814);g.lineTo(1352,814);g.stroke();
g.fillStyle='#392f22';g.font='26px Sans';
g.fillText('3,610条申报单元记录 · 十个非遗大类 · 六层地图可视化',58,848);
g.font='23px Sans';g.fillStyle='#544635';
g.fillText('以地理之维，探索非遗的空间分布与环境关联',58,893);
g.font='19px Arial';g.fillStyle='#51432e';
g.fillText('https://lingmond.github.io/heritage-atlas.com/',58,942);
const url='https://lingmond.github.io/heritage-atlas.com/',qr=posterQR(url);
let qrimg=S(492,492),q=qrimg.getContext('2d');q.fillStyle='#fff';q.fillRect(0,0,492,492);q.fillStyle='#000';
for(let y=0;y<33;y++)for(let x=0;x<33;x++)if(qr[y][x])q.fillRect((x+4)*12,(y+4)*12,12,12);
g.save();g.imageSmoothingEnabled=false;g.drawImage(qrimg,1210,830,142,142);g.restore();
g.font='18px Song';g.textAlign='right';g.fillStyle='#51432e';g.fillText('扫码访问',1196,901);
window.POSTER_READY=true;
})().catch(e=>{window.POSTER_ERROR=String(e);console.error(e)});
