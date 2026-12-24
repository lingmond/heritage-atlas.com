const {spawn}=require('child_process'),fs=require('fs'),path=require('path'),{pathToFileURL}=require('url');
const chrome='C:/Program Files/Google/Chrome/Application/chrome.exe';
const proc=spawn(chrome,['--headless=new','--no-sandbox','--disable-extensions','--no-first-run','--allow-file-access-from-files','--remote-debugging-pipe','--user-data-dir='+path.resolve('.preview/poster-six/chrome')],{stdio:['ignore','ignore','pipe','pipe','pipe']});
let id=0,buf='',pending=new Map(),err='';
proc.stderr.on('data',d=>err=(err+d).slice(-2000));
proc.stdio[4].on('data',d=>{buf+=d.toString();let n;while((n=buf.indexOf('\0'))>=0){let s=buf.slice(0,n);buf=buf.slice(n+1);if(!s)continue;let m=JSON.parse(s),p=pending.get(m.id);if(p){pending.delete(m.id);m.error?p.reject(Error(JSON.stringify(m.error))):p.resolve(m.result)}}});
function send(method,params={},sessionId){return new Promise((resolve,reject)=>{let n=++id;pending.set(n,{resolve,reject});proc.stdio[3].write(JSON.stringify({id:n,method,params,...(sessionId?{sessionId}:{})})+'\0');setTimeout(()=>{if(pending.delete(n))reject(Error('Timeout '+method+' '+err))},120000).unref()})}
const sleep=n=>new Promise(r=>setTimeout(r,n));
(async()=>{
 let t=await send('Target.createTarget',{url:'about:blank'}),a=await send('Target.attachToTarget',{targetId:t.targetId,flatten:true}),sid=a.sessionId;
 const cmd=(m,p)=>send(m,p,sid);
 const ev=async expression=>{let r=await cmd('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value};
 await cmd('Page.enable');await cmd('Runtime.enable');
 await cmd('Page.navigate',{url:pathToFileURL(path.resolve('.preview/poster-six/verify.html')).href});
 let ready=false;for(let i=0;i<120;i++){await sleep(500);try{let v=await ev('({ready:window.POSTER_READY,error:window.POSTER_ERROR})');if(v.error)throw Error(v.error);if(v.ready){ready=true;break}}catch(e){if(String(e).includes('Error:'))throw e}}
 if(!ready)throw Error('Poster did not render');
 console.log('Decoded QR:',await ev('window.QR_RESULT'));let preview=await ev(`(()=>{let c=document.createElement('canvas');c.width=1400;c.height=990;c.getContext('2d').drawImage(document.querySelector('#poster'),0,0,1400,990);return c.toDataURL('image/png')})()`);
 fs.writeFileSync('.preview/poster-six/verify-render.png',Buffer.from(preview.split(',')[1],'base64'));
 if(process.argv.includes('--final')){
  let out=path.resolve('output/pdf');fs.mkdirSync(out,{recursive:true});
  let png=await ev("document.querySelector('#poster').toDataURL('image/png')");
  fs.writeFileSync(path.join(out,'遗见山河-六层GIS海报.png'),Buffer.from(png.split(',')[1],'base64'));
  let pdf=await cmd('Page.printToPDF',{preferCSSPageSize:true,printBackground:true,displayHeaderFooter:false,marginTop:0,marginBottom:0,marginLeft:0,marginRight:0});
  fs.writeFileSync(path.join(out,'遗见山河-六层GIS海报-A4横版.pdf'),Buffer.from(pdf.data,'base64'));
 }
 await send('Browser.close');
})().catch(e=>{console.error(e);proc.kill();process.exitCode=1});

