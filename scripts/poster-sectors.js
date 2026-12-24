(function(root){
  // Shared geographic partition for the map texture and the native KDE render.
  root.posterSector=function(u,v){
    const x=(u+.075*Math.sin(2*Math.PI*(v-.1))-.53)*1.38;
    const y=v+.095*Math.sin(2*Math.PI*(u+.12))-.53;
    let a=Math.atan2(y,x)*180/Math.PI;
    if(a < -155)a+=360;
    return a < -105 ? 0 : a < -48 ? 1 : a < -4 ? 2 : a < 67 ? 3 : a < 155 ? 4 : 5;
  };
})(typeof window==='undefined'?globalThis:window);
