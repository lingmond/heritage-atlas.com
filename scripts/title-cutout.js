async function getBrushCutout(){
 let im=new Image();im.src='../.preview/gis-refine/base.png';await im.decode();
 let c=document.createElement('canvas');c.width=1300;c.height=560;
 let q=c.getContext('2d',{willReadFrequently:true});
 // Coordinates are registered to the artwork's 1500 x 1000 preview.
 q.scale(1300/810,560/350);
 q.beginPath();
 const polygons=[
 [[0,335],[0,280],[75,245],[67,105],[118,110],[145,135],[143,61],[180,56],[186,18],[229,17],[237,56],[276,77],[290,126],[297,167],[240,186],[280,199],[278,252],[376,290],[386,335]],
 [[286,290],[298,141],[330,82],[371,71],[411,79],[447,100],[464,172],[475,278],[458,300],[333,305]],
 [[455,284],[460,190],[480,181],[499,188],[502,139],[510,126],[526,128],[543,151],[547,192],[566,180],[589,182],[610,217],[604,255],[570,279],[510,294]],
 [[612,277],[621,202],[612,153],[625,140],[624,96],[639,96],[658,112],[665,126],[696,121],[742,113],[780,109],[807,108],[807,117],[773,129],[774,221],[751,279],[722,319],[660,335],[646,312],[704,275],[722,217],[710,184],[680,193],[669,230],[657,269]]
 ];
 for(let poly of polygons){poly.forEach(([x,y],i)=>i?q.lineTo(x,y):q.moveTo(x,y));q.closePath()}
 q.clip();q.drawImage(im,0,0,im.width*810/1500,im.height*350/1000,0,0,810,350);
 q.setTransform(1,0,0,1,0,0);
 let z=q.getImageData(0,0,c.width,c.height),p=z.data;
 for(let i=0;i<p.length;i+=4){
  let r=p[i],v=p[i+1],b=p[i+2],a=Math.max(0,Math.min(1,(r-185)/22,(r-b-48)/15,(v-128)/25));
  p[i+3]*=a;
 }
 q.putImageData(z,0,0);
 // Restore the small ink dot at the head of 河, which lies against the
 // light cloud in the source artwork.
 q.save();q.scale(c.width/810,c.height/350);
 q.fillStyle='#e8c58b';q.beginPath();q.moveTo(625,96);
 q.bezierCurveTo(636,96,649,102,655,110);
 q.bezierCurveTo(660,117,654,125,646,130);
 q.bezierCurveTo(642,116,635,106,625,96);q.fill();q.restore();
 return c
}
