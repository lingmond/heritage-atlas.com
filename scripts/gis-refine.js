(async function(){
const cv=document.querySelector('#poster'),g=cv.getContext('2d',{willReadFrequently:true});
const load=src=>new Promise((ok,no)=>{let i=new Image();i.onload=()=>ok(i);i.onerror=no;i.src=src});
const base=await load('../.preview/gis-refine/base.png');g.drawImage(base,0,0);
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
// Preserve the supplied artwork, with a restrained warm-light / cool-shadow grade.
let photo=g.getImageData(0,0,cv.width,cv.height),px=photo.data;
for(let i=0;i<px.length;i+=4){
 let r=px[i],v=px[i+1],b=px[i+2],l=(.2126*r+.7152*v+.0722*b)/255;
 let warm=clamp((l-.48)/.52),cool=1-clamp(l/.52);
 let red=clamp((r-v-20)/90)*clamp((r-b-35)/100)*.07;
 px[i]=clamp((r*(1+.018*warm-.012*cool))*(1-red)+v*red,0,255);
 px[i+1]=clamp(v*(1+.008*warm+.008*cool),0,255);
 px[i+2]=clamp(b*(1-.018*warm+.018*cool),0,255);
}g.putImageData(photo,0,0);
// Control points register the geographic analysis to the illustrated map.
const controls=[
 [73.50,39.386,350,920],
 [123.274,53.558,1740,370],
 [135.087,48.435,2200,510],
 [109.85,20.2,1650,1655]
];
function solve(A,b){
 let n=b.length;for(let i=0;i<n;i++){
  let p=i;for(let j=i+1;j<n;j++)if(Math.abs(A[j][i])>Math.abs(A[p][i]))p=j;
  [A[i],A[p]]=[A[p],A[i]];[b[i],b[p]]=[b[p],b[i]];
  let d=A[i][i];for(let k=i;k<n;k++)A[i][k]/=d;b[i]/=d;
  for(let j=0;j<n;j++)if(j!==i){let f=A[j][i];for(let k=i;k<n;k++)A[j][k]-=f*A[i][k];b[j]-=f*b[i]}
 }return b
}
let A=[],B=[];for(let [lon,lat,x,y] of controls){
 let u=(lon-105)/30,v=(lat-35)/20;
 A.push([u,v,1,0,0,0,-x*u,-x*v]);B.push(x);
 A.push([0,0,0,u,v,1,-y*u,-y*v]);B.push(y)
}
const h=solve(A,B);
function initial(lon,lat){
 let u=(lon-105)/30,v=(lat-35)/20,d=h[6]*u+h[7]*v+1;
 return [(h[0]*u+h[1]*v+h[2])/d,(h[3]*u+h[4]*v+h[5])/d]
}
const ties=[...controls,
 [87.8,49.2,930,585],[121.5,31.2,2170,1140],
 [101.7,21.1,1300,1520],[116.5,39.68,1680,850],[113.3,23.1,1880,1530]
];
const norm=ties.map(([x,y])=>[(x-105)/30,(y-35)/20]);
const phi=r=>r<1e-12?0:r*Math.log(r);
function correction(dim){
 let n=ties.length,N=n+3,M=Array.from({length:N},()=>Array(N).fill(0)),b=Array(N).fill(0);
 for(let i=0;i<n;i++){
  let [u,v]=norm[i],q=initial(ties[i][0],ties[i][1]);b[i]=ties[i][dim+2]-q[dim];
  for(let j=0;j<n;j++){let [s,t]=norm[j];M[i][j]=phi((u-s)**2+(v-t)**2)}
  M[i][i]+=.008;M[i][n]=M[n][i]=1;M[i][n+1]=M[n+1][i]=u;M[i][n+2]=M[n+2][i]=v;
 }
 return solve(M,b)
}
const dx=correction(0),dy=correction(1);
function project(lon,lat){
 let q=initial(lon,lat),u=(lon-105)/30,v=(lat-35)/20,n=norm.length;
 let a=dx[n]+dx[n+1]*u+dx[n+2]*v,b=dy[n]+dy[n+1]*u+dy[n+2]*v;
 for(let i=0;i<n;i++){let r=phi((u-norm[i][0])**2+(v-norm[i][1])**2);a+=dx[i]*r;b+=dy[i]*r}
 return [q[0]+a,q[1]+b]
}
function path(geometry){
 let p=new Path2D(),polys=geometry.type==='MultiPolygon'?geometry.coordinates:[geometry.coordinates];
 for(let poly of polys)for(let ring of poly){
  ring.forEach(([lon,lat],i)=>{let q=project(lon,lat);i?p.lineTo(...q):p.moveTo(...q)});p.closePath()
 }return p
}
await document.fonts.load('28px Song','GIS 空间分析非遗项目行政区划地形植被气温降水核密度');
// Restrict the data overlays to the illustrated land plate. The supplied
// artwork is an illustration, so the registration is necessarily approximate.
let art=new Path2D(),outline=[
 [210,520],[265,464],[400,419],[410,404],[475,380],[540,350],[595,353],[600,407],
 [686,453],[806,452],[885,445],[942,412],[977,398],[970,365],[980,320],[995,300],
 [995,265],[1010,242],[1050,220],[1120,234],[1160,255],[1210,276],[1255,270],
 [1290,258],[1310,285],[1320,315],[1317,350],[1325,370],[1300,400],[1280,415],
 [1250,450],[1220,475],[1185,490],[1200,520],[1220,530],[1255,555],[1290,610],
 [1310,630],[1330,645],[1340,675],[1350,705],[1340,750],[1330,805],[1310,840],
 [1290,875],[1260,910],[1220,940],[1170,955],[1120,975],[1070,995],[1020,1020],
 [950,1015],[900,1000],[850,995],[800,975],[760,950],[770,900],[750,865],
 [720,835],[680,830],[650,835],[610,845],[570,850],[530,865],[480,850],[435,830],
 [400,810],[350,775],[305,750],[270,730],[245,700],[270,675],[275,635],
 [265,610],[230,590],[210,550]
];
for(let [i,[x,y]]of outline.entries()){i?art.lineTo(x*2496/1500,y*1664/1000):art.moveTo(x*2496/1500,y*1664/1000)}art.closePath();
let overlay=document.createElement('canvas');overlay.width=2496;overlay.height=1664;
const o=overlay.getContext('2d');
const bounds=[73.45112711590004,17.629164462900043,135,53.554166475099954];
const geo=(u,v)=>project(bounds[0]+u*(bounds[2]-bounds[0]),bounds[3]-v*(bounds[3]-bounds[1]));
o.save();o.clip(art);
let land=new Path2D();for(let f of GIS_DATA.provinces)land.addPath(path(f.geometry));
o.clip(land,'evenodd');
// Actual province geometry, kept quiet against the existing gilt edges.
o.strokeStyle='rgba(234,205,145,.16)';o.lineWidth=1.15;
for(let f of GIS_DATA.provinces)o.stroke(path(f.geometry));
// Fine geographic graticule, without labels over the artwork.
o.strokeStyle='rgba(219,213,174,.10)';o.lineWidth=.8;
for(let lon=75;lon<=135;lon+=5){o.beginPath();for(let lat=18;lat<=54;lat+=.25){let q=project(lon,lat);lat===18?o.moveTo(...q):o.lineTo(...q)}o.stroke()}
for(let lat=20;lat<=55;lat+=5){o.beginPath();for(let lon=73.5;lon<=135;lon+=.25){let q=project(lon,lat);lon===73.5?o.moveTo(...q):o.lineTo(...q)}o.stroke()}
// Density polygons are the platform's KDE output.
for(let f of GIS_DATA.kde){
 o.strokeStyle='rgba(247,208,130,.27)';o.lineWidth=1.25;o.stroke(path(f.geometry));
}
const ramps={
 temp:[[-18,'4f6e8c'],[-10,'6d8fa8'],[-2,'90b5b6'],[5,'b7cba4'],[10,'d6d18c'],[15,'e8c87c'],[20,'dd9c67'],[25,'c46a51'],[30,'9f4740']],
 precip:[[0,'ddd6b6'],[100,'cbd0a0'],[250,'a8c398'],[500,'7fb1a0'],[800,'6196a4'],[1200,'4f7d9d'],[1800,'42628b'],[2600,'364b73']]
};
function rgb(h){return [0,2,4].map(i=>parseInt(h.slice(i,i+2),16))}
function paletteValue(r,g,b,stops){
 let best=Infinity,val=0;
 for(let i=0;i<stops.length-1;i++){
  let a=rgb(stops[i][1]),z=rgb(stops[i+1][1]),d=z.map((x,j)=>x-a[j]);
  let t=clamp(((r-a[0])*d[0]+(g-a[1])*d[1]+(b-a[2])*d[2])/(d[0]**2+d[1]**2+d[2]**2));
  let err=(r-a[0]-t*d[0])**2+(g-a[1]-t*d[1])**2+(b-a[2]-t*d[2])**2;
  if(err<best){best=err;val=stops[i][0]+t*(stops[i+1][0]-stops[i][0])}
 }return val
}
const sw=300,sh=176;
async function field(name){
 let im=await load('../assets/earth/'+name+'.webp'),c=document.createElement('canvas');c.width=sw;c.height=sh;
 let q=c.getContext('2d',{willReadFrequently:true});q.drawImage(im,0,0,sw,sh);let p=q.getImageData(0,0,sw,sh).data;
 let a=new Float32Array(sw*sh);for(let i=0;i<a.length;i++)a[i]=paletteValue(p[4*i],p[4*i+1],p[4*i+2],ramps[name]);
 for(let pass=0;pass<2;pass++){
  let b=a.slice();for(let y=1;y<sh-1;y++)for(let x=1;x<sw-1;x++){
   let sum=0;for(let j=-1;j<=1;j++)for(let k=-1;k<=1;k++)sum+=a[(y+j)*sw+x+k];
   b[y*sw+x]=sum/9
  }a=b
 }return a
}
function contours(a,levels,color,width){
 o.strokeStyle=color;o.lineWidth=width;o.lineJoin='round';
 for(let level of levels){
  o.beginPath();
  for(let y=0;y<sh-1;y++)for(let x=0;x<sw-1;x++){
   let v=[a[y*sw+x],a[y*sw+x+1],a[(y+1)*sw+x+1],a[(y+1)*sw+x]];
   let c=[[x,y],[x+1,y],[x+1,y+1],[x,y+1]],hits=[];
   for(let j=0;j<4;j++){let k=(j+1)%4;if((v[j]<level)!==(v[k]<level)){
    let t=(level-v[j])/(v[k]-v[j]),xx=c[j][0]+t*(c[k][0]-c[j][0]),yy=c[j][1]+t*(c[k][1]-c[j][1]);
    hits.push(geo(xx/(sw-1),yy/(sh-1)))
   }}
   for(let j=0;j+1<hits.length;j+=2){o.moveTo(...hits[j]);o.lineTo(...hits[j+1])}
  }o.stroke()
 }
}
let [temp,rain]=await Promise.all([field('temp'),field('precip')]);
contours(temp,[-5,5,15,20],'rgba(255,194,112,.25)',1.25);
contours(rain,[250,500,800,1200,1800],'rgba(124,207,205,.27)',1.3);
// Elevation isolines from the platform's actual DEM.
let dem=new Int16Array(await (await fetch('../terrain_out/china-height.bin')).arrayBuffer()),elev=new Float32Array(sw*sh);
for(let y=0;y<sh;y++)for(let x=0;x<sw;x++){
 let v=dem[Math.round(y/(sh-1)*1723)*2400+Math.round(x/(sw-1)*2399)];
 elev[y*sw+x]=v===32767?0:Math.max(0,v)
}
for(let pass=0;pass<3;pass++){
 let b=elev.slice();for(let y=1;y<sh-1;y++)for(let x=1;x<sw-1;x++){
  let sum=0;for(let j=-1;j<=1;j++)for(let k=-1;k<=1;k++)sum+=elev[(y+j)*sw+x+k];b[y*sw+x]=sum/9
 }elev=b
}
contours(elev,[1000,2500,4000,5500],'rgba(226,207,157,.20)',1.15);
// The vegetation layer is indicated by the site's native categorical texture.
// Project the texture lightly into the map, preserving the artwork beneath it.
let veg=await load('../assets/earth/vegetation.webp'),vc=document.createElement('canvas');vc.width=600;vc.height=352;
vc.getContext('2d').drawImage(veg,0,0,600,352);
function tri(src,dst){
 let [[a,b],[c,d],[e,f]]=src,[[x,y],[xx,yy],[xxx,yyy]]=dst;
 let den=a*(d-f)+c*(f-b)+e*(b-d);
 function coef(v){return [(v[0]*(d-f)+v[1]*(f-b)+v[2]*(b-d))/den,
  (v[0]*(e-c)+v[1]*(a-e)+v[2]*(c-a))/den,
  (v[0]*(c*f-e*d)+v[1]*(e*b-a*f)+v[2]*(a*d-c*b))/den]}
 let [m,n,p]=coef([x,xx,xxx]),[r,s,t]=coef([y,yy,yyy]);
 o.save();o.beginPath();o.moveTo(x,y);o.lineTo(xx,yy);o.lineTo(xxx,yyy);o.closePath();o.clip();
 o.transform(m,r,n,s,p,t);o.drawImage(vc,0,0);o.restore()
}
o.save();o.globalAlpha=.065;o.globalCompositeOperation='soft-light';
for(let y=0;y<24;y++)for(let x=0;x<40;x++){
 let u=x/40,v=y/24,uu=(x+1)/40,vv=(y+1)/24;
 let z=[[u,v],[uu,v],[uu,vv],[u,vv]],a=z.map(([i,j])=>[i*600,j*352]),b=z.map(([i,j])=>geo(i,j));
 for(let ix of [[0,1,2],[0,2,3]])tri(ix.map(i=>a[i]),ix.map(i=>b[i]))
}o.restore();
// Individual project coordinates remain the uppermost data layer.
const colors={literature:'#b69cff',music:'#45d4df',dance:'#f475a0',drama:'#ffcb58',quyi:'#68b5ff',sports:'#8bdb68',finearts:'#ff965f',craft:'#d8c580',medicine:'#5ed7ae',folklore:'#f17bd2'};
for(let p of GIS_DATA.projects){
 let [x,y]=project(p.lon,p.lat);o.fillStyle=colors[p.cat]||'#f2d39a';o.globalAlpha=.63;
 o.beginPath();o.arc(x,y,1.25,0,Math.PI*2);o.fill()
}o.globalAlpha=1;o.restore();
// Let the existing three-dimensional peaks remain the visual foreground.
o.save();o.globalCompositeOperation='destination-out';
for(let [x,y,rx,ry]of [[1690,685,155,240],[1480,980,160,145],[1325,1030,105,130]]){
 o.save();o.translate(x,y);o.scale(rx,ry);let z=o.createRadialGradient(0,0,.25,0,0,1);
 z.addColorStop(0,'#000');z.addColorStop(.55,'#000d');z.addColorStop(1,'#0000');
 o.fillStyle=z;o.fillRect(-1,-1,2,2);o.restore()
}o.restore();g.drawImage(overlay,0,0);
// A compact key sits in the open mist, clear of the title and map.
g.save();g.translate(260,1440);g.scale(350,240);
let shade=g.createRadialGradient(0,0,.1,0,0,1);shade.addColorStop(0,'#102522a0');shade.addColorStop(.7,'#10252245');shade.addColorStop(1,'#10252200');
g.fillStyle=shade;g.fillRect(-1,-1,2,2);g.restore();
g.save();g.textBaseline='middle';g.fillStyle='#f2dbac';g.shadowColor='#10211c';g.shadowBlur=5;
g.font='32px Song';g.fillText('GIS 空间分析',62,1308);
g.shadowBlur=0;g.strokeStyle='#e6c487a0';g.lineWidth=1.3;g.beginPath();g.moveTo(62,1332);g.lineTo(480,1332);g.stroke();
let labels=[['行政区划','#e6c487'],['地形','#cbb68a'],['植被','#86ad7b'],['气温','#dfa66d'],['降水','#82baba'],['核密度','#f2d08c'],['非遗项目','#f2d08c']];
for(let [i,[s,c]]of labels.entries()){
 let x=62+(i%2)*218,y=1366+Math.floor(i/2)*49;
 g.strokeStyle=c;g.fillStyle=c;g.lineWidth=2;g.beginPath();
 if(i===6){g.arc(x+12,y,4,0,Math.PI*2);g.fill()}
 else if(i===5){g.moveTo(x,y+5);g.lineTo(x+8,y-4);g.lineTo(x+15,y-9);g.lineTo(x+24,y+5);g.stroke()}
 else {g.moveTo(x,y);g.bezierCurveTo(x+8,y-7,x+15,y+7,x+25,y-1);g.stroke()}
 g.font='25px Song';g.shadowColor='#10211c';g.shadowBlur=5;g.fillStyle='#eedbb3';g.fillText(s,x+35,y)
}
g.restore();
window.POSTER_READY=true;
})().catch(e=>{window.POSTER_ERROR=String(e)});
