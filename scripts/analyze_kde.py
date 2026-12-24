import json,base64,numpy as np
s=open('data/earth/kde3d-grid.js',encoding='utf-8').read()
o=s[s.index('=')+1:].strip().rstrip(';')
d=json.loads(o)
rows,cols=d['rows'],d['cols']; west,south,east,north=d['west'],d['south'],d['east'],d['north']
q=np.frombuffer(base64.b64decode(d['total']['data']),dtype='<u2').reshape(rows,cols).astype(float)
v=(q-1)/65534.0; v[q==0]=-1
flat=np.argsort(v.ravel())[::-1][:400]
seen=[]
for idx in flat:
    y,x=divmod(int(idx),cols); lon=west+(x+.5)*(east-west)/cols; lat=north-(y+.5)*(north-south)/rows
    if any(abs(lon-a)<1.2 and abs(lat-b)<1.0 for a,b,_ in seen): continue
    seen.append((lon,lat,float(v[y,x])))
    if len(seen)>=30: break
print('top peaks',[(round(a,1),round(b,1),round(c,2)) for a,b,c in seen])
LON,LAT=np.meshgrid(west+(np.arange(cols)+.5)*(east-west)/cols, north-(np.arange(rows)+.5)*(north-south)/rows)
land=v>=0
for cut in [100,105,110]:
    m=LON>=cut
    print('east of',cut,'max',round(float(v[m&land].max()),3),'cells>0.4',int(np.sum((v>0.4)&m&land)),'cells>0.6',int(np.sum((v>0.6)&m&land)))
    m2=LON<cut
    print('west of',cut,'max',round(float(v[m2&land].max()),3),'cells>0.4',int(np.sum((v>0.4)&m2&land)),'cells>0.6',int(np.sum((v>0.6)&m2&land)))
# representative stats
print('quantiles',np.percentile(v[land],[50,75,90,95,98,99,99.5,99.9]))
# print coarse ascii map lat 18-54, lon 73-135, 2deg cells
for lat in range(52,17,-2):
    row=''
    for lon in range(74,135,1):
        m=land&(np.abs(LAT-lat)<1)&(np.abs(LON-lon)<.5)
        row += ' ' if not m.any() else (str(min(9,int(v[m].max()*10))) if v[m].max()>0.25 else '.')
    print(f'{lat:2d} '+row)