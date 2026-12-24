import numpy as np
from PIL import Image, ImageFilter
W,H=3508,2480
im=Image.open('assets/bg/baitian.jpg').convert('RGB')
# cover
s=max(W/im.width,H/im.height); nw,nh=int(im.width*s+0.5),int(im.height*s+0.5)
im=im.resize((nw,nh),Image.LANCZOS)
x=(nw-W)//2; y=(nh-H)//2
im=im.crop((x,y,x+W,y+H))
a=np.asarray(im).astype(np.float32)/255
# desaturate and warm grade
lum=a[...,0]*0.299+a[...,1]*0.587+a[...,2]*0.114
a=lum[...,None]*0.55+a*0.45
a=np.clip((a-0.5)*1.12+0.53,0,1)
tint=np.array([1.03,0.98,0.88],dtype=np.float32)
a=np.clip(a*tint,0,1)
paper=np.array([236,222,196],dtype=np.float32)/255
a=a*0.86+paper*0.14
Y,X=np.mgrid[0:H,0:W].astype(np.float32)
cx,cy=2250,1050
d=np.sqrt(((X-cx)/1500)**2+((Y-cy)/1100)**2)
veil=np.clip(1.0-d,0,1)**1.4*0.55
a=a*(1-veil[...,None])+paper*veil[...,None]
g=np.clip((Y-1980)/320,0,1)*0.82
a=a*(1-g[...,None])+paper*g[...,None]
rad=np.exp(-(((X-420)/780)**2+((Y-260)/430)**2))
a*= (1-0.35*rad[...,None])
rng=np.random.default_rng(7)
grain=(rng.normal(0,0.015,(H,W,1))).astype(np.float32)
a=np.clip(a+grain,0,1)
out=(a*255).astype(np.uint8)
Image.fromarray(out).save('.preview/new-poster/background-test.jpg',quality=92)
print('ok')