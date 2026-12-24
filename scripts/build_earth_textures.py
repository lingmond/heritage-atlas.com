# -*- coding: utf-8 -*-
"""把密度/山影/掩膜纹理打包成 data URL JS，file:// 下可直接用作 Cesium 材质。"""
import base64, json, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "assets", "earth")
items = {}
for name in ("density", "hillshade", "china-mask"):
    p = os.path.join(OUT, name + ".png")
    with open(p, "rb") as f:
        items[name.replace("-", "_")] = "data:image/png;base64," + base64.b64encode(f.read()).decode("ascii")
    print(name, os.path.getsize(p), flush=True)
for name in ("terrain", "vegetation", "temp", "precip"):
    p = os.path.join(OUT, name + ".webp")
    with open(p, "rb") as f:
        items[name] = "data:image/webp;base64," + base64.b64encode(f.read()).decode("ascii")
    print(name, os.path.getsize(p), flush=True)
p = os.path.join(OUT, "textures.js")
with open(p, "w", encoding="ascii") as f:
    f.write("window.__EARTH_TEXTURES = " + json.dumps(items) + ";\n")
print("textures.js", os.path.getsize(p), flush=True)
