# -*- coding: utf-8 -*-
"""
生成 Cesium CustomHeightmapTerrainProvider 用的全球高度网格。
输入：地图/DEM/.../CHINA SRTMDEM 90m.tif.aux.tif（或已缓存的 4800x3448 npy）
输出：terrain_out/china-height.bin（int16，row 0 = 北）、terrain_out/meta.json
原始 DEM 不随站点分发。
"""
import json, os, struct, time
import numpy as np
import rasterio

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "terrain_out")
TMP = r"C:\Windows\Temp"
os.makedirs(OUT, exist_ok=True)

DEM_PATH = os.path.join(ROOT, "地图", "DEM", "中国SRTMDEM 90m数据集", "CHINA SRTMDEM 90m.tif.aux.tif")
WEST, SOUTH, EAST, NORTH = 73.45112711590004, 17.629164462900043, 135.0, 53.554166475099954
W, H = 4800, 3448
CACHE = os.path.join(TMP, "earth_dem_%dx%d.npy" % (W, H))

if os.path.exists(CACHE):
    dem = np.load(CACHE).astype(np.float32)
    print("cache", dem.shape, flush=True)
else:
    t0 = time.time()
    with rasterio.open(DEM_PATH) as src:
        dem = src.read(
            1,
            window=rasterio.windows.from_bounds(WEST, SOUTH, EAST, NORTH, src.transform),
            out_shape=(H, W),
            resampling=rasterio.enums.Resampling.bilinear,
            boundless=True,
            fill_value=32767,
        ).astype(np.float32)
    print("read %.1fs" % (time.time() - t0), flush=True)

valid = (dem < 9000) & (dem > -500)
h = np.where(valid, dem, 0.0).astype(np.float32)
h = np.clip(h, -50, 8848)
# 中国境外归零：Cesium 海平面，材质按掩膜画水色。
h[~valid] = 0.0

# int16，0.5m 精度足够，文件 33MB
q = np.rint(h).astype(np.int16)
p = os.path.join(OUT, "china-height.bin")
q.tofile(p)
print("saved", p, os.path.getsize(p), "min/max", int(q.min()), int(q.max()), flush=True)

meta = {
    "west": WEST,
    "south": SOUTH,
    "east": EAST,
    "north": NORTH,
    "width": W,
    "height": H,
    "rowOrder": "north-to-south",
    "dtype": "int16",
    "scale": 1.0,
    "verticalExaggeration": 2.0,
    "minHeight": int(q.min()),
    "maxHeight": int(q.max()),
    "source": "中国 SRTM DEM 90m（CGIAR-CSI / 中国科学院计算机网络信息中心）",
    "note": "构建期从 90m DEM 重采样到 0.0129° 网格；仅用于地形起伏表达，不用于高程测量。",
}
with open(os.path.join(OUT, "meta.json"), "w", encoding="utf-8") as f:
    json.dump(meta, f, ensure_ascii=False, indent=2)
print(json.dumps(meta, ensure_ascii=False), flush=True)
