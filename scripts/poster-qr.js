// QR Code Model 2, version 4-L, byte mode, mask 0.
// The fixed version comfortably fits the website URL.
function posterQR(value){
 const n=33,modules=Array.from({length:n},()=>Array(n).fill(false));
 const reserved=Array.from({length:n},()=>Array(n).fill(false));
 const set=(x,y,v)=>{if(x>=0&&y>=0&&x<n&&y<n){modules[y][x]=!!v;reserved[y][x]=true}};
 const bits=[];
 const put=(v,k)=>{for(let i=k-1;i>=0;i--)bits.push((v>>>i)&1)};
 const bytes=new TextEncoder().encode(value);
 if(bytes.length>78)throw Error('QR payload too long');
 put(4,4);put(bytes.length,8);for(let b of bytes)put(b,8);
 put(0,Math.min(4,640-bits.length));while(bits.length%8)bits.push(0);
 let words=[];for(let i=0;i<bits.length;i+=8)words.push(bits.slice(i,i+8).reduce((a,b)=>(a<<1)|b,0));
 for(let pad=0;words.length<80;pad++)words.push(pad%2?0x11:0xec);
 function mul(x,y){let z=0;for(let i=7;i>=0;i--){z=(z<<1)^((z>>>7)*0x11d);z^=((y>>>i)&1)*x}return z}
 let gen=Array(20).fill(0);gen[19]=1;let root=1;
 for(let i=0;i<20;i++){for(let j=0;j<20;j++)gen[j]=mul(gen[j],root)^(j+1<20?gen[j+1]:0);root=mul(root,2)}
 let rem=Array(20).fill(0);
 for(let b of words){let factor=b^rem.shift();rem.push(0);for(let j=0;j<20;j++)rem[j]^=mul(gen[j],factor)}
 let stream=[];for(let b of [...words,...rem])for(let i=7;i>=0;i--)stream.push((b>>>i)&1);
 for(let i=0;i<n;i++){set(6,i,i%2===0);set(i,6,i%2===0)}
 for(let [cx,cy] of [[3,3],[n-4,3],[3,n-4]]){
  for(let dy=-4;dy<=4;dy++)for(let dx=-4;dx<=4;dx++){
   let d=Math.max(Math.abs(dx),Math.abs(dy));set(cx+dx,cy+dy,d!==2&&d!==4)
  }
 }
 for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++)
  set(26+dx,26+dy,Math.max(Math.abs(dx),Math.abs(dy))!==1);
 let format=0x77c4,bit=i=>(format>>>i)&1;
 for(let i=0;i<=5;i++)set(8,i,bit(i));
 set(8,7,bit(6));set(8,8,bit(7));set(7,8,bit(8));
 for(let i=9;i<15;i++)set(14-i,8,bit(i));
 for(let i=0;i<8;i++)set(n-1-i,8,bit(i));
 for(let i=8;i<15;i++)set(8,n-15+i,bit(i));
 set(8,n-8,true);
 let k=0,up=true;
 for(let right=n-1;right>=1;right-=2){
  if(right===6)right=5;
  for(let v=0;v<n;v++){
   let y=up?n-1-v:v;
   for(let j=0;j<2;j++){let x=right-j;if(!reserved[y][x]){
    let b=k<stream.length?stream[k]:0;k++;
    modules[y][x]=!!(b^((x+y)%2===0?1:0));
   }}
  }up=!up
 }
 return modules
}
