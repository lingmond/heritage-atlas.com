(async function () {
const canvas=document.querySelector('#poster'),g=canvas.getContext('2d',{willReadFrequently:true});
const W=1400,H=990;
g.scale(canvas.width/W,canvas.height/H);
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const mix=(a,b,t)=>a+(b-a)*t;
const surface=(w,h)=>{let c=document.createElement('canvas');c.width=w;c.height=h;return c};
const load=src=>new Promise((ok,no)=>{let i=new Image();i.onload=()=>ok(i);i.onerror=()=>no(Error(src));i.src=src});
await Promise.all([document.fonts.load('300px Brush','遗见山河'),document.fonts.load('24px Song','非遗GIS平台')]);
const bg=await load('../assets/bg/baitian.jpg');
// Grade the platform's landscape illustration in warm ink and ochre.
let back=surface(1400,990),bc=back.getContext('2d',{willReadFrequently:true});
bc.drawImage(bg,0,bg.height*.14,bg.width,bg.height*.86,0,0,W,H);
let bi=bc.getImageData(0,0,W,H),bp=bi.data;
const stops=[[0,[29,25,23]],[.22,[65,45,32]],[.43,[118,79,48]],[.63,[176,124,76]],[.81,[218,176,120]],[1,[255,233,184]]];
for(let i=0;i<bp.length;i+=4){
 let l=clamp((bp[i]*.2126+bp[i+1]*.7152+bp[i+2]*.0722)/255);
 let n=0;while(n<stops.length-2&&l>stops[n+1][0])n++;
 let t=(l-stops[n][0])/(stops[n+1][0]-stops[n][0]);
 for(let k=0;k<3;k++)bp[i+k]=mix(stops[n][1][k],stops[n+1][1][k],t);
}bc.putImageData(bi,0,0);g.drawImage(back,0,0);
function radial(x,y,rx,ry,stops){
 g.save();g.translate(x,y);g.scale(rx,ry);
 let q=g.createRadialGradient(0,0,0,0,0,1);
 for(let [p,c] of stops)q.addColorStop(p,c);
 g.fillStyle=q;g.fillRect(-1,-1,2,2);g.restore()
}
radial(700,430,880,650,[[0,'#a9794010'],[.65,'#49302318'],[1,'#271d18a0']]);
// The map uses the same geographic extent, province polygons, DEM and
// project coordinates as the platform. All data layers share one projection.
const bounds=[73.45112711590004,17.629164462900043,135,53.554166475099954];
const mx=150,my=115,mw=1100,mh=mw*(bounds[3]-bounds[1])/(bounds[2]-bounds[0]);
const X=lon=>mx+(lon-bounds[0])/(bounds[2]-bounds[0])*mw;
const Y=lat=>my+(bounds[3]-lat)/(bounds[3]-bounds[1])*mh;
function path(geometry){
 let p=new Path2D(),ps=geometry.type==='MultiPolygon'?geometry.coordinates:[geometry.coordinates];
 for(let poly of ps)for(let ring of poly){
  ring.forEach(([lon,lat],i)=>i?p.lineTo(X(lon),Y(lat)):p.moveTo(X(lon),Y(lat)));p.closePath()
 }return p
}
let land=new Path2D();for(let f of GIS_DATA.provinces)land.addPath(path(f.geometry));
const dem=new Int16Array(await (await fetch('../terrain_out/china-height.bin')).arrayBuffer());
const dw=2400,dh=1724,tw=1300,th=Math.round(tw*mh/mw);
let relief=surface(tw,th),rc=relief.getContext('2d'),ri=rc.createImageData(tw,th),rp=ri.data;
function elev(x,y){let v=dem[clamp(y,0,dh-1)*dw+clamp(x,0,dw-1)];return v===32767?0:Math.max(0,v)}
for(let y=0;y<th;y++)for(let x=0;x<tw;x++){
 let u=Math.round(x/(tw-1)*(dw-1)),v=Math.round(y/(th-1)*(dh-1)),h=elev(u,v);
 let dx=elev(Math.min(dw-1,u+4),v)-elev(Math.max(0,u-4),v);
 let dy=elev(u,Math.min(dh-1,v+4))-elev(u,Math.max(0,v-4));
 let light=clamp(1+(dx+dy)*.0018,.57,1.35);
 let z=clamp(h/6500),r=mix(115,189,z),b=mix(61,118,z),c=mix(83,151,z);
 let j=(y*tw+x)*4;rp[j]=r*light;rp[j+1]=c*light;rp[j+2]=b*light;rp[j+3]=255;
}rc.putImageData(ri,0,0);
g.save();g.clip(land,'evenodd');g.globalAlpha=.68;g.drawImage(relief,mx,my,mw,mh);
// The site's environmental rasters share the DEM extent. A light glaze
// preserves their spatial variation while keeping the print palette unified.
for(let [name,opacity] of [['vegetation',.09],['temp',.08],['precip',.08]]){
 let layer=await load('../assets/earth/'+name+'.webp');
 g.globalAlpha=opacity;g.drawImage(layer,mx,my,mw,mh);
}g.restore();
// Provincial boundaries and KDE contours are deliberately fine and quiet.
g.save();g.clip(land,'evenodd');g.lineJoin='round';g.lineWidth=.75;g.strokeStyle='#ebcd9262';
for(let f of GIS_DATA.provinces)g.stroke(path(f.geometry));
g.lineWidth=1.05;g.strokeStyle='#f6cc777c';
for(let f of GIS_DATA.kde)g.stroke(path(f.geometry));
g.restore();
g.save();g.lineWidth=.9;g.strokeStyle='#f5d69772';g.stroke(land);g.restore();
// Every visible point is placed at its actual project coordinate.
g.save();
for(let p of GIS_DATA.projects){
 let x=X(p.lon),y=Y(p.lat);
 g.fillStyle='#ffda88';g.globalAlpha=.62;
 g.beginPath();g.arc(x,y,1.1,0,Math.PI*2);g.fill();
}g.restore();
// A soft ink wash keeps the title legible while retaining the landscape.
radial(730,455,660,240,[[0,'#5139248a'],[.52,'#51392460'],[.82,'#51392429'],[1,'#51392400']]);
let seed=18739;function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
// The platform artwork supplies the expressive brush lettering. Its
// background is removed before it is blended over the geographic plate.
let title=await getBrushCutout();
g.save();g.globalAlpha=.9;g.shadowColor='#40291680';g.shadowBlur=7;g.shadowOffsetY=2;
g.drawImage(title,130,221,1140,465);g.restore();
// A quiet dark foreground supports the requested copy and URL.
let foot=g.createLinearGradient(0,740,0,990);
foot.addColorStop(0,'#2d211800');foot.addColorStop(.48,'#302119aa');foot.addColorStop(1,'#261d18ed');
g.fillStyle=foot;g.fillRect(0,740,W,250);
g.save();g.textAlign='center';g.textBaseline='middle';g.fillStyle='#f5dbac';
g.shadowColor='#302116';g.shadowBlur=5;g.font='25px Song';
g.fillText('非遗GIS平台，3610项非遗，十个大类，六层地图可视化，发现非遗分布与传承的规律',700,854);
g.shadowBlur=0;g.strokeStyle='#dcb77a9c';g.lineWidth=1;
for(let [a,b] of [[450,510],[890,950]]){g.beginPath();g.moveTo(a,908);g.lineTo(b,908);g.stroke()}
g.fillStyle='#e4c28e';g.font='17px Arial';
g.fillText('lingmond.github.io/heritage-atlas.com',700,908);g.restore();
// Fine film grain binds the illustration, cartography and lettering.
g.save();g.globalAlpha=.07;
for(let i=0;i<85000;i++){
 g.fillStyle=random()<.5?'#ffe7b6':'#2c211b';
 g.fillRect(random()*W,random()*H,.4+random()*.65,.35+random()*.55)
}g.restore();
window.POSTER_READY=true;
})().catch(e=>{window.POSTER_ERROR=String(e);console.error(e)});
