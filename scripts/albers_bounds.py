import math,json
def albers(lon,lat,phi1=25,phi2=47,lon0=105,lat0=0):
    p1,p2,p0=map(math.radians,(phi1,phi2,lat0))
    n=(math.sin(p1)+math.sin(p2))/2
    C=math.cos(p1)**2+2*n*math.sin(p1)
    rho=math.sqrt(C-2*n*math.sin(math.radians(lat)))/n
    rho0=math.sqrt(C-2*n*math.sin(p0))/n
    th=n*math.radians(lon-lon0)
    return rho*math.sin(th), rho0-rho*math.cos(th)
s=open('data/offline-data.js',encoding='utf-8').read(); s=s[s.index('=')+1:].strip().rstrip(';')
d=json.loads(s)
feats=d['data/geo/province.json']['features']
xs=[];ys=[]; xs_s=[];ys_s=[]
for f in feats:
    g=f['geometry']; ps=g['coordinates'] if g['type']=='MultiPolygon' else [g['coordinates']]
    for poly in ps:
        for ring in poly:
            for lon,lat in ring:
                if lat<17.5:
                    if 2<lat<23 and 105<lon<125:
                        x,y=albers(lon,lat); xs_s.append(x); ys_s.append(y)
                    continue
                x,y=albers(lon,lat); xs.append(x); ys.append(y)
print('main x',min(xs),max(xs),'y',min(ys),max(ys),'ratio',(max(xs)-min(xs))/(max(ys)-min(ys)))
print('scs x',min(xs_s),max(xs_s),'y',min(ys_s),max(ys_s),'ratio',(max(xs_s)-min(xs_s))/(max(ys_s)-min(ys_s)))
# specific locations
for name,lon,lat in [('Beijing',116.4,39.9),('Shanghai',121.47,31.23),('Guangzhou',113.26,23.13),('Urumqi',87.62,43.82),('Lhasa',91.11,29.65),('Harbin',126.64,45.76),('Taipei',121.56,25.03),('Sanya',109.5,18.25)]:
    print(name, tuple(round(v,3) for v in albers(lon,lat)))