const {spawn}=require('child_process'),fs=require('fs'),path=require('path'),http=require('http');
const root=process.cwd(),out=path.resolve('.preview/native-six');fs.mkdirSync(out,{recursive:true});
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2','.ttf':'font/ttf','.bin':'application/octet-stream'};
const instrument=`
  window.__posterKde = function() {
    if (!state.ready || !mesh) throw Error("KDE not ready");
    state.userAdjusted = true;
    controls.target.set(0,0,0); camera.position.set(0,14,17);
    controls.update(); camera.updateMatrixWorld(true);
    const old = mesh.instanceMatrix.array.slice();
    const a = mesh.instanceMatrix.array;
    for (let i=0;i<landCount;i++) {
      const u=(xArr[i]+MAP_W/2)/MAP_W, v=(zArr[i]+MAP_D/2)/MAP_D;
      const p=new THREE.Vector3(xArr[i],0,zArr[i]).project(camera); const sx=(p.x*.5+.5)*canvas.width, sy=(-p.y*.5+.5)*canvas.height; const px=140+(sx-339.2043377)*.94, py=240+(sy-300.9006285)*1.14; const angle=Math.atan2(py-476,px-698)*180/Math.PI; if (angle < -24 || angle > 38) {
        const q=i*16; a[q]=a[q+5]=a[q+10]=0;
      }
    }
    mesh.instanceMatrix.needsUpdate=true;
    const hidden=[];
    scene.children.forEach(o=>{if ((o.isMesh && o!==mesh) || o.isPoints) {hidden.push([o,o.visible]);o.visible=false}});
    renderer.shadowMap.needsUpdate=true;
    renderer.setPixelRatio(2); renderer.render(scene,camera);
    const png=canvas.toDataURL("image/png");
    const corners=[[-MAP_W/2,-MAP_D/2],[MAP_W/2,-MAP_D/2],[MAP_W/2,MAP_D/2],[-MAP_W/2,MAP_D/2]].map(([x,z])=>{
      const p=new THREE.Vector3(x,0,z).project(camera);
      return [(p.x*.5+.5)*canvas.width,(-p.y*.5+.5)*canvas.height];
    });
    a.set(old);mesh.instanceMatrix.needsUpdate=true;
    hidden.forEach(([o,v])=>o.visible=v);state.needsRender=true;
    return {png,corners,width:canvas.width,height:canvas.height,west:data.west,east:data.east,north:data.north,south:data.south};
  };
`;
const server=http.createServer((req,res)=>{
 let rel;try{rel=decodeURIComponent(new URL(req.url,'http://localhost').pathname)}catch{res.writeHead(400).end();return}
 let file=path.resolve(root,'.'+(rel==='/'?'/index.html':rel));
 if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return}
 fs.readFile(file,(e,b)=>{
  if(e){res.writeHead(404).end();return}
  if(rel==='/js/kde3d.js'){
   let s=b.toString();s=s.replace('  function renderFrame() {',instrument+'\n  function renderFrame() {');b=Buffer.from(s);
  }
  res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream'});res.end(b);
 });
});
const sleep=n=>new Promise(r=>setTimeout(r,n));
server.listen(0,'127.0.0.1',async()=>{
 const chrome='C:/Program Files/Google/Chrome/Application/chrome.exe';
 const proc=spawn(chrome,['--headless=new','--no-sandbox','--disable-extensions','--no-first-run','--enable-unsafe-swiftshader','--use-angle=swiftshader','--remote-debugging-pipe','--user-data-dir='+path.resolve('.preview/native-six-profile')],{stdio:['ignore','ignore','pipe','pipe','pipe']});
 let id=0,buf='',pending=new Map(),err='';proc.stderr.on('data',d=>err=(err+d).slice(-2000));
 proc.stdio[4].on('data',d=>{buf+=d.toString();let n;while((n=buf.indexOf('\0'))>=0){let s=buf.slice(0,n);buf=buf.slice(n+1);if(!s)continue;let m=JSON.parse(s),p=pending.get(m.id);if(p){pending.delete(m.id);m.error?p.reject(Error(JSON.stringify(m.error))):p.resolve(m.result)}}});
 function send(method,params={},sessionId){return new Promise((resolve,reject)=>{let n=++id;pending.set(n,{resolve,reject});proc.stdio[3].write(JSON.stringify({id:n,method,params,...(sessionId?{sessionId}:{})})+'\0');setTimeout(()=>{if(pending.delete(n))reject(Error(method+' '+err))},120000).unref()})}
 try{
  let t=await send('Target.createTarget',{url:'about:blank'}),at=await send('Target.attachToTarget',{targetId:t.targetId,flatten:true}),sid=at.sessionId;
  const cmd=(m,p)=>send(m,p,sid);
  const ev=async expression=>{let r=await cmd('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value};
  await cmd('Page.enable');await cmd('Runtime.enable');
  await cmd('Emulation.setDeviceMetricsOverride',{width:1600,height:1000,deviceScaleFactor:1,mobile:false});
  await cmd('Page.navigate',{url:'http://127.0.0.1:'+server.address().port+'/index.html'});
  let ready=false;for(let i=0;i<120;i++){await sleep(700);try{ready=await ev('!!(window.__explore && window.__earth && window.__posterKde)');if(ready)break}catch{}}
  if(!ready)throw Error('Website did not initialize');
  await ev(`(()=>{document.querySelector('#opening-skip')?.click();document.documentElement.classList.remove('is-intro');document.body.classList.add('is-ready');document.querySelector('#stage').classList.remove('is-intro-playing');let s=document.createElement('style');s.textContent='html,body{overflow:hidden!important}body>*:not(#stage){display:none!important}#stage{position:fixed!important;inset:0!important;width:100vw!important;height:100vh!important;min-height:0!important}';document.head.appendChild(s);window.dispatchEvent(new Event('resize'))})()`);
  await ev(fs.readFileSync('scripts/poster-sectors.js','utf8'));
  await ev("window.__explore.setBackground('kde')");
  await sleep(5000);
  await ev("document.querySelector('.kde3d-palette[data-kde-palette=gold]').click()");
  await sleep(1200);
  let k=await ev('window.__posterKde()');
  fs.writeFileSync(path.join(out,'kde-native.png'),Buffer.from(k.png.split(',')[1],'base64'));delete k.png;
  fs.writeFileSync(path.join(out,'projection.json'),JSON.stringify(k));console.log('KDE projection',k);
  let legend=await ev(`(()=>{let e=window.__explore;return e.categories.map(c=>{let s=e._iconSprite(c.key,'light',false);return {key:c.key,name:c.name,icon:s?.cv.toDataURL('image/png')}})})()`);
  for(let c of legend){if(!c.icon)throw Error('Missing icon '+c.key);fs.writeFileSync(path.join(out,c.key+'.png'),Buffer.from(c.icon.split(',')[1],'base64'));delete c.icon}
  fs.writeFileSync(path.join(out,'legend.json'),JSON.stringify(legend));
  let records=await ev("window.__explore.items.map(i=>({lon:i.lon,lat:i.lat,cat:i.cat})).filter(i=>Number.isFinite(i.lon)&&Number.isFinite(i.lat))");
  fs.writeFileSync(path.join(out,'projects.json'),JSON.stringify(records));console.log('Projects',records.length,'legend',legend);
  await send('Browser.close');
 }catch(e){console.error(e);proc.kill();process.exitCode=1}finally{server.close()}
});
