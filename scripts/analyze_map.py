import json
s=open('data/offline-data.js',encoding='utf-8').read()
s=s[s.index('=')+1:].strip().rstrip(';')
d=json.loads(s)
feats=d['data/geo/province.json']['features']
print('features',len(feats))
print([f['properties'].get('name') for f in feats])
for key in ['data/geo/borders.json']:
    v=d[key]
    print(key, type(v), (list(v.keys()) if isinstance(v,dict) else len(v)))
    print(json.dumps(v,ensure_ascii=False)[:800])
xs=[];ys=[]
for f in feats:
    g=f['geometry']; ps=g['coordinates'] if g['type']=='MultiPolygon' else [g['coordinates']]
    for poly in ps:
        for ring in poly:
            for x,y in ring: xs.append(x); ys.append(y)
print('bounds',min(xs),max(xs),min(ys),max(ys))
# bounds excluding south sea tiny features below 17.5
xs2=[];ys2=[]
for f in feats:
    g=f['geometry']; ps=g['coordinates'] if g['type']=='MultiPolygon' else [g['coordinates']]
    for poly in ps:
        for ring in poly:
            if max(p[1] for p in ring) < 17.5: continue
            for x,y in ring:
                if y>=17.5: xs2.append(x); ys2.append(y)
print('main bounds',min(xs2),max(xs2),min(ys2),max(ys2))
print('mainland/Taiwan/Hainan features')
for f in feats:
    g=f['geometry']; ps=g['coordinates'] if g['type']=='MultiPolygon' else [g['coordinates']]
    ymin=min(p[1] for poly in ps for ring in poly for p in ring)
    print(f['properties'].get('name'), f['properties'].get('code'), 'minLat', round(ymin,2), 'polys', len(ps))