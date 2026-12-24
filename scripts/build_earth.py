# -*- coding: utf-8 -*-
"""
构建「大地」模式底图：DEM 高程晕渲 + PFT 植被 + 1981-2010 年均温/年降水。
输出 assets/earth/*.webp 与 earth-meta.json。原始数据不随站点分发。
"""
import json, os, time
import numpy as np
import rasterio
from rasterio.warp import reproject, Resampling
from rasterio.features import rasterize
from rasterio.transform import from_bounds
from PIL import Image
from scipy.ndimage import gaussian_filter, distance_transform_edt
from shapely.geometry import Polygon
from shapely.ops import unary_union
from shapely.validation import make_valid

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "assets", "earth")
TMP = r"C:\Windows\Temp"
os.makedirs(OUT, exist_ok=True)

DEM_PATH = os.path.join(ROOT, "地图", "DEM", "中国SRTMDEM 90m数据集", "CHINA SRTMDEM 90m.tif.aux.tif")
PFT_PATH = os.path.join(ROOT, "地图", "PFT", "PFTs_China_1km", "PFTs_China_1km", "pfts")
PROV_PATH = os.path.join(TMP, "china-provinces.geojson")

# 与气候数据完全对齐的经纬范围（东界裁到 DEM 的 135E）
WEST, SOUTH, EAST, NORTH = 73.45112711590004, 17.629164462900043, 135.0, 53.554166475099954
W, H = 4800, 3448
BBOX = (WEST, SOUTH, EAST, NORTH)
TRANSFORM = from_bounds(*BBOX, W, H)
print("extent", BBOX, "size", W, H, flush=True)


def hex_rgb(h):
    h = h.lstrip("#")
    return np.array([int(h[i:i+2], 16) for i in (0, 2, 4)], dtype=np.float32)


def ramp(values, stops):
    xs = np.array([s[0] for s in stops], dtype=np.float32)
    cols = np.stack([hex_rgb(s[1]) for s in stops])
    out = np.empty(values.shape + (3,), dtype=np.float32)
    for c in range(3):
        out[..., c] = np.interp(values, xs, cols[:, c])
    return out


def smoothstep(edge0, edge1, x):
    t = np.clip((x - edge0) / (edge1 - edge0), 0, 1)
    return t * t * (3 - 2 * t)


# ---------- 1. DEM ----------
dem_cache = os.path.join(TMP, "earth_dem_%dx%d.npy" % (W, H))
if os.path.exists(dem_cache):
    dem = np.load(dem_cache)
    print("dem cache", dem.shape, flush=True)
else:
    t0 = time.time()
    with rasterio.open(DEM_PATH) as src:
        dem = src.read(1, window=rasterio.windows.from_bounds(*BBOX, src.transform), out_shape=(H, W), resampling=Resampling.bilinear, boundless=True, fill_value=32767).astype(np.float32)
    np.save(dem_cache, dem)
    print("dem read %.1fs" % (time.time()-t0), dem.shape, float(np.nanmin(dem)), float(np.nanmax(dem)), flush=True)

valid = (dem < 9000) & (dem > -500)
land = valid & (dem > -80)
dem_f = np.where(valid, dem, 0.0).astype(np.float32)
dem_f = np.clip(dem_f, -100, 8848)

# ---------- 2. PFT ----------
pft_cache = os.path.join(TMP, "earth_pft_%dx%d.npy" % (W, H))
if os.path.exists(pft_cache):
    pft = np.load(pft_cache)
    print("pft cache", pft.shape, flush=True)
else:
    t0 = time.time()
    with rasterio.open(PFT_PATH) as src:
        pft = np.full((H, W), 255, dtype=np.uint8)
        reproject(
            source=rasterio.band(src, 1),
            destination=pft,
            src_transform=src.transform,
            src_crs=src.crs,
            dst_transform=TRANSFORM,
            dst_crs="EPSG:4326",
            resampling=Resampling.nearest,
            src_nodata=255,
            dst_nodata=255,
        )
    np.save(pft_cache, pft)
    print("pft reproject %.1fs" % (time.time()-t0), flush=True)

# ---------- 3. 气候 ----------
def load_climate(name):
    z = np.load(os.path.join(TMP, "%s_annual.npz" % name))
    a = z["data"].astype(np.float32)  # 源数据已是北→南（行 0 = 北）
    # 用最近邻填掉海洋/境外 NaN，避免双线性重采样把 NaN 拖进陆地
    nan = np.isnan(a)
    if nan.any():
        idx = distance_transform_edt(nan, return_distances=False, return_indices=True)
        a = a[tuple(idx)]
    lon = np.linspace(73.45112711590004, 135.08446390109998, a.shape[1])
    a = a[:, lon <= 135.0]
    img = Image.fromarray(a, mode="F").resize((W, H), Image.BILINEAR)
    return np.asarray(img, dtype=np.float32)

tavg = load_climate("tavg") * 0.1   # 0.1 degC -> degC
prec = load_climate("prec") * 0.01  # 0.01 mm -> mm
print("climate", float(np.nanmin(tavg)), float(np.nanmax(tavg)), float(np.nanmin(prec)), float(np.nanmax(prec)), flush=True)

# ---------- 4. 中国掩膜 ----------
mask_cache = os.path.join(TMP, "earth_china_mask_%dx%d.npy" % (W, H))
if os.path.exists(mask_cache):
    china = np.load(mask_cache)
else:
    with open(PROV_PATH, "r", encoding="utf-8") as f:
        gj = json.load(f)

    def clean_poly(coords):
        rings = [r for r in coords if r and len(r) >= 4]
        if not rings:
            return None
        try:
            return Polygon(rings[0], rings[1:])
        except Exception:
            return None

    geoms = []
    for ft in gj["features"]:
        g = ft.get("geometry") or {}
        t = g.get("type")
        made = []
        if t == "Polygon":
            p = clean_poly(g.get("coordinates") or [])
            if p is not None:
                made.append(p)
        elif t == "MultiPolygon":
            for poly in g.get("coordinates") or []:
                p = clean_poly(poly)
                if p is not None:
                    made.append(p)
        for p in made:
            if not p.is_valid:
                try:
                    p = make_valid(p)
                except Exception:
                    continue
            if not p.is_empty:
                geoms.append(p)
    china_geom = unary_union(geoms)
    china = rasterize([(china_geom, 1)], out_shape=(H, W), transform=TRANSFORM, fill=0, all_touched=True).astype(np.float32)
    np.save(mask_cache, china)
print("china mask", float(china.mean()), flush=True)
china_soft = np.clip(gaussian_filter(china, 1.1), 0, 1)

# ---------- 5. 山体阴影 ----------
lat = np.linspace(NORTH, SOUTH, H, dtype=np.float32)[:, None]
lon_step = (EAST - WEST) / W
lat_step = (NORTH - SOUTH) / H
dx_m = lon_step * 111320.0 * np.cos(np.deg2rad(lat))
dy_m = lat_step * 110540.0
gy, gx = np.gradient(dem_f)
slope_rad = np.arctan(np.hypot(gx / dx_m, gy / dy_m))
aspect = np.arctan2(-gx / dx_m, gy / dy_m)
az = np.deg2rad(315.0)
alt = np.deg2rad(42.0)
hs = np.sin(alt) * np.cos(slope_rad) + np.cos(alt) * np.sin(slope_rad) * np.cos(az - aspect)
hs_norm = np.clip((hs + 1.0) / 2.0, 0, 1)
# 更有立体感的光照
shade = np.clip(0.40 + 1.00 * hs_norm, 0.36, 1.38)

# 境外：近岸青绿 -> 远岸云雾米白，让中国像一块浮起的地理沙盘
dist_cn = distance_transform_edt(china < 0.5)
outside_t = np.clip(dist_cn / (min(W, H) * 0.16), 0, 1)
outside = hex_rgb("#a9cbc3")[None, None, :] * (1 - outside_t[..., None]) + hex_rgb("#f0f0e4")[None, None, :] * outside_t[..., None]
# 海面（中国境内湖泊/近海）
ocean_t = np.clip(dist_cn / max(1.0, min(W, H) * 0.06), 0, 1)
ocean = hex_rgb("#9fc7bd")[None, None, :] * (1 - ocean_t[..., None]) + hex_rgb("#cfe3da")[None, None, :] * ocean_t[..., None]

# PFT 色
pft_rgb = np.zeros((H, W, 3), dtype=np.float32)
pft_stops = {
    1: "#35694e", 2: "#3d7154", 3: "#45785a", 4: "#4d7f5f", 5: "#558663",
    6: "#5c8b67", 7: "#638f6b", 8: "#69926f",
    9: "#87945a", 10: "#939e61", 11: "#9fa66a",
    12: "#b0ad6e", 13: "#bab473", 14: "#c2b978",
    15: "#c7ad6d", 16: "#c2a46b", 17: "#9d9784", 18: "#d4cfc0",
    19: "#b1a892", 20: "#8fb3b2", 21: "#bdb6a4",
}
for k, col in pft_stops.items():
    pft_rgb[pft == k] = hex_rgb(col)
pft_rgb[(pft == 255) | (pft == 0)] = hex_rgb("#b3ae99")
pft_blur = np.stack([gaussian_filter(pft_rgb[..., c], 1.2) for c in range(3)], axis=-1)

# 地形色带：更饱和的青山绿水
terrain = ramp(dem_f, [
    (-100, "#4c7a68"), (0, "#3f7a5e"), (200, "#4f8a5b"), (500, "#6b9b54"),
    (1000, "#8fa04e"), (1600, "#b57e44"), (2400, "#a96643"), (3200, "#8f5744"),
    (4000, "#a97b5e"), (4800, "#c09a76"), (5400, "#d4b795"), (6000, "#e7d6bf"), (6800, "#f7f3ea"),
])
veg_mix = np.clip(0.64 * (1 - smoothstep(1000, 4200, dem_f)), 0.16, 0.64)
terrain = terrain * (1 - veg_mix[..., None]) + pft_blur * veg_mix[..., None]
terrain = terrain * shade[..., None] * 0.93
terrain = terrain * (1 - 0.07 * smoothstep(3200, 6800, dem_f)[..., None]) + 246 * 0.07 * smoothstep(3200, 6800, dem_f)[..., None]
# 只在国境内显示地形；境外用沙盘雾色
terrain = terrain * china_soft[..., None] + outside * (1 - china_soft[..., None])
terrain = np.where((~land)[..., None] & (china_soft > 0.5)[..., None], ocean, terrain)

# 植被图
veg = pft_blur.copy()
veg = veg * (0.68 + 0.32 * shade[..., None])
veg = veg * china_soft[..., None] + outside * (1 - china_soft[..., None])
veg = np.where((~land)[..., None] & (china_soft > 0.5)[..., None], ocean, veg)

# 气温图
temp_rgb = ramp(tavg, [
    (-18, "#4f6e8c"), (-10, "#6d8fa8"), (-2, "#90b5b6"), (5, "#b7cba4"),
    (10, "#d6d18c"), (15, "#e8c87c"), (20, "#dd9c67"), (25, "#c46a51"), (30, "#9f4740"),
])
temp_rgb = temp_rgb * (0.98 + 0.04 * shade[..., None])
temp_rgb = temp_rgb * china_soft[..., None] + outside * (1 - china_soft[..., None])
temp_rgb = np.where((~land)[..., None] & (china_soft > 0.5)[..., None], ocean * 0.75 + outside * 0.25, temp_rgb)

# 降水图
prec_rgb = ramp(prec, [
    (0, "#ddd6b6"), (100, "#cbd0a0"), (250, "#a8c398"),
    (500, "#7fb1a0"), (800, "#6196a4"), (1200, "#4f7d9d"), (1800, "#42628b"), (2600, "#364b73"),
])
prec_rgb = prec_rgb * (0.98 + 0.04 * shade[..., None])
prec_rgb = prec_rgb * china_soft[..., None] + outside * (1 - china_soft[..., None])
prec_rgb = np.where((~land)[..., None] & (china_soft > 0.5)[..., None], ocean * 0.70 + outside * 0.30, prec_rgb)


def saturate(rgb, amount):
    gray = rgb.mean(axis=2, keepdims=True)
    return np.clip(gray + (rgb - gray) * amount, 0, 255)


terrain = saturate(terrain, 1.22)
veg = saturate(veg, 1.10)
temp_rgb = saturate(temp_rgb, 1.08)
prec_rgb = saturate(prec_rgb, 1.10)


def save_img(arr, name, quality=86):
    arr = np.nan_to_num(arr, nan=0.0)
    arr = np.clip(arr, 0, 255).astype(np.uint8)
    img = Image.fromarray(arr, "RGB")
    p = os.path.join(OUT, name)
    img.save(p, "WEBP", quality=quality, method=6)
    print("saved", name, os.path.getsize(p), flush=True)


save_img(terrain, "terrain.webp")
save_img(veg, "vegetation.webp")
save_img(temp_rgb, "temp.webp")
save_img(prec_rgb, "precip.webp")

meta = {
    "extent": [WEST, SOUTH, EAST, NORTH],
    "width": W,
    "height": H,
    "layers": {
        "terrain": {
            "label": "地形", "en": "RELIEF", "unit": "m",
            "stops": [
                {"v": 0, "label": "0", "color": "#6f9c68"},
                {"v": 500, "label": "500", "color": "#b0a85f"},
                {"v": 1500, "label": "1500", "color": "#bb824d"},
                {"v": 3000, "label": "3000", "color": "#945d49"},
                {"v": 4500, "label": "4500", "color": "#c4ab95"},
                {"v": 6000, "label": "6000+", "color": "#f3eee4"},
            ],
        },
        "vegetation": {
            "label": "植被", "en": "VEGETATION", "unit": "",
            "stops": [
                {"v": 0, "label": "森林", "color": "#45785a"},
                {"v": 0, "label": "灌丛", "color": "#939e61"},
                {"v": 0, "label": "草地", "color": "#bab473"},
                {"v": 0, "label": "农田", "color": "#c7ad6d"},
                {"v": 0, "label": "其他", "color": "#9d9784"},
            ],
        },
        "temp": {
            "label": "气温", "en": "TEMPERATURE", "unit": "°C",
            "stops": [
                {"v": -10, "label": "-10", "color": "#6d8fa8"},
                {"v": 0, "label": "0", "color": "#90b5b6"},
                {"v": 5, "label": "5", "color": "#b7cba4"},
                {"v": 10, "label": "10", "color": "#d6d18c"},
                {"v": 15, "label": "15", "color": "#e8c87c"},
                {"v": 20, "label": "20", "color": "#dd9c67"},
                {"v": 25, "label": "25+", "color": "#c46a51"},
            ],
        },
        "precip": {
            "label": "降水", "en": "PRECIPITATION", "unit": "mm",
            "stops": [
                {"v": 0, "label": "0", "color": "#ddd6b6"},
                {"v": 250, "label": "250", "color": "#a8c398"},
                {"v": 500, "label": "500", "color": "#7fb1a0"},
                {"v": 800, "label": "800", "color": "#6196a4"},
                {"v": 1200, "label": "1200", "color": "#4f7d9d"},
                {"v": 1800, "label": "1800+", "color": "#42628b"},
            ],
        },
    },
    "climate": {
        "period": "1981–2010",
        "tempMean": round(float(np.nanmean(tavg[china > 0.5])), 1),
        "precipMean": int(round(float(np.nanmean(prec[china > 0.5])))),
    },
    "sources": {
        "dem": "中国 SRTM DEM 90m（CGIAR-CSI / 中国科学院计算机网络信息中心）",
        "pft": "中国 1km 植被功能型（PFT）数据",
        "climate": "ChinaClim_baseline 1981–2010（国家青藏高原科学数据中心 / NCDC，CC BY 4.0）",
    },
}
with open(os.path.join(OUT, "earth-meta.json"), "w", encoding="utf-8") as f:
    json.dump(meta, f, ensure_ascii=False, indent=2)
with open(os.path.join(OUT, "earth-meta.js"), "w", encoding="utf-8") as f:
    f.write("window.__EARTH_META = " + json.dumps(meta, ensure_ascii=False) + ";\n")
print("meta saved", flush=True)