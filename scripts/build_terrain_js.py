# -*- coding: utf-8 -*-
"""
生成 2400×1724 的 Cesium 高度网格，并额外输出 base64 JS，
使 index.html 在 file:// 下双击也能加载（不依赖 fetch/XHR）。
"""
import base64, json, os
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "terrain_out")
TMP = r"C:\Windows\Temp"
os.makedirs(OUT, exist_ok=True)
WEST, SOUTH, EAST, NORTH = 73.45112711590004, 17.629164462900043, 135.0, 53.554166475099954
W, H = 2400, 1724

dem = np.load(os.path.join(TMP, "earth_dem_4800x3448.npy")).astype(np.float32)
mask = np.load(os.path.join(TMP, "earth_china_mask_4800x3448.npy")).astype(np.float32)

# SRTM 的 NoData 在缓存里是 8848 哨兵值，先清掉，避免在境外生成 8.8 km 高的假高原
dem[(dem >= 8840) | (dem < -100)] = 0

# 2×2 平均降采样，保留山脊大形
h = dem.reshape(1724, 2, 2400, 2).mean(axis=(1, 3))
m = mask.reshape(1724, 2, 2400, 2).mean(axis=(1, 3))
h = np.clip(h, -50, 8848)

# 只在国境内保留地形；边缘 80 km 内做羽化，避免出现垂直的 8 km 断崖
from scipy.ndimage import distance_transform_edt
dist = distance_transform_edt(m > 0.5)
feather = np.clip(dist / 80.0, 0.0, 1.0)
h = np.where(m > 0.02, h * feather, 0.0)
q = np.rint(h).astype("<i2")
raw = q.tobytes()

p = os.path.join(OUT, "china-height.bin")
with open(p, "wb") as f:
    f.write(raw)
print("bin", os.path.getsize(p), flush=True)

b64 = base64.b64encode(raw).decode("ascii")
js = "window.__CHINA_HEIGHT = {\"width\":%d,\"height\":%d,\"b64\":\"%s\"};\n" % (W, H, b64)
pjs = os.path.join(OUT, "china-height.js")
with open(pjs, "w", encoding="ascii") as f:
    f.write(js)
print("js", os.path.getsize(pjs), flush=True)

meta = {
    "west": WEST, "south": SOUTH, "east": EAST, "north": NORTH,
    "width": W, "height": H, "rowOrder": "north-to-south",
    "dtype": "int16", "scale": 1.0, "verticalExaggeration": 2.0,
    "minHeight": int(q.min()), "maxHeight": int(q.max()),
    "source": "中国 SRTM DEM 90m（CGIAR-CSI / 中国科学院计算机网络信息中心）",
    "note": "0.0258° 网格；构建期从 90m DEM 降采样，仅用于地形起伏表达。",
}
with open(os.path.join(OUT, "meta.json"), "w", encoding="utf-8") as f:
    json.dump(meta, f, ensure_ascii=False, indent=2)
print(json.dumps(meta, ensure_ascii=False), flush=True)
