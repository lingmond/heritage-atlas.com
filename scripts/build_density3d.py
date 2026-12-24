# -*- coding: utf-8 -*-
"""
构建 Cesium 山河行迹的密度 / 山体阴影 / 中国掩膜纹理，以及核心聚集区体素。
输入：data/offline-data.js 的 3,610 条项目坐标；DEM 缓存。
输出：assets/earth/{density.png,hillshade.png,china-mask.png}、data/earth/kde-voxels.json。
"""
import json, os, time
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, maximum_filter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "assets", "earth")
DATA_OUT = os.path.join(ROOT, "data", "earth")
TMP = r"C:\Windows\Temp"
os.makedirs(OUT, exist_ok=True)
os.makedirs(DATA_OUT, exist_ok=True)

WEST, SOUTH, EAST, NORTH = 73.45112711590004, 17.629164462900043, 135.0, 53.554166475099954
TW, TH = 2048, 1191
BW = 180000.0          # KDE 带宽：约 180 km，偏大，呈现区域性格局
VE = 2.0

# ---------- 1. 项目坐标 ----------
txt = open(os.path.join(ROOT, "data", "offline-data.js"), encoding="utf-8").read()
obj = json.loads(txt[txt.index("{"): txt.rindex("}") + 1])
records = obj["data/projects.json"]["records"]
pts = [(r["location"]["lon"], r["location"]["lat"], r["categoryKey"], r.get("province", ""))
       for r in records if r.get("location") and r["location"].get("lon") is not None]
print("records", len(records), "located", len(pts), flush=True)

# ---------- 2. KDE（0.05° 网格，高斯核）----------
STEP = 0.05
lon_edges = np.arange(WEST, EAST + STEP * 0.5, STEP)
lat_edges = np.arange(SOUTH, NORTH + STEP * 0.5, STEP)
gx = len(lon_edges) - 1
gy = len(lat_edges) - 1
counts = np.zeros((gy, gx), dtype=np.float32)
for lon, lat, _, _ in pts:
    ix = int((lon - WEST) / STEP)
    iy = int((lat - SOUTH) / STEP)
    if 0 <= ix < gx and 0 <= iy < gy:
        counts[iy, ix] += 1.0

sigma = BW / 111000.0 / STEP  # 以“纬度方向公里”近似
dens = gaussian_filter(counts, sigma=sigma, mode="constant", cval=0.0)
dens = dens / max(float(dens.max()), 1e-9)
print("kde grid", dens.shape, "sigma_cells", round(sigma, 2), "max", float(dens.max()), flush=True)

# 转成北→南，便于贴图
grid = np.flipud(dens)  # now row 0 = north

# 纹理采样：双线性缩放到 2048x1191
def resize_f(a):
    im = Image.fromarray(a.astype(np.float32), mode="F")
    return np.asarray(im.resize((TW, TH), Image.BILINEAR), dtype=np.float32)

v = resize_f(grid)
v = np.clip(v, 0, 1)

# 低密度透明，高密度暖橙红；alpha 上限 0.78，保证地形透出
stops = [
    (0.00, (242, 210, 122), 0.00),
    (0.16, (240, 184, 96), 0.00),
    (0.30, (236, 150, 82), 0.16),
    (0.45, (225, 112, 66), 0.34),
    (0.62, (205, 78, 56), 0.52),
    (0.80, (177, 55, 48), 0.66),
    (1.00, (137, 36, 36), 0.78),
]
rgb = np.zeros((TH, TW, 3), dtype=np.float32)
alpha = np.zeros((TH, TW), dtype=np.float32)
xs = np.array([s[0] for s in stops], dtype=np.float32)
for c in range(3):
    vals = np.array([s[1][c] for s in stops], dtype=np.float32)
    rgb[..., c] = np.interp(v, xs, vals)
alpha = np.interp(v, xs, np.array([s[2] for s in stops], dtype=np.float32))

rgba = np.dstack([rgb, alpha * 255.0])
p = os.path.join(OUT, "density.png")
Image.fromarray(np.clip(rgba, 0, 255).astype(np.uint8), "RGBA").save(p, "PNG", optimize=True)
print("saved", p, os.path.getsize(p), flush=True)

# ---------- 3. 山体阴影 ----------
dem = np.load(os.path.join(TMP, "earth_dem_4800x3448.npy")).astype(np.float32)
dem[dem > 9000] = 0
dem[dem < -500] = 0
dem = np.clip(dem, -50, 8848)
im = Image.fromarray(dem, mode="F").resize((TW, TH), Image.BILINEAR)
dem_s = np.asarray(im, dtype=np.float32)
lat = np.linspace(NORTH, SOUTH, TH, dtype=np.float32)[:, None]
dx = (EAST - WEST) / TW * 111320.0 * np.cos(np.deg2rad(lat))
dy = (NORTH - SOUTH) / TH * 110540.0
gyv, gxv = np.gradient(dem_s)
slope = np.arctan(np.hypot(gxv / dx, gyv / dy))
aspect = np.arctan2(-gxv / dx, gyv / dy)

def shade_one(az_deg, alt_deg):
    az = np.deg2rad(az_deg)
    alt = np.deg2rad(alt_deg)
    hs = np.sin(alt) * np.cos(slope) + np.cos(alt) * np.sin(slope) * np.cos(az - aspect)
    return np.clip((hs + 1.0) / 2.0, 0, 1)

# 两个方向混合，山脊和谷地都更清楚
raw = 0.62 * shade_one(315, 42) + 0.38 * shade_one(285, 34)
land = dem_s > 1
lo, hi = np.percentile(raw[land], [2, 98])
hn = np.clip((raw - lo) / max(hi - lo, 1e-6), 0, 1)
# 0.50–1.30：平原保留纸面亮度，山地有明确明暗
hs = 0.50 + 0.80 * hn
hs_rgb = np.repeat((hs * 255.0)[..., None], 3, axis=2)
p = os.path.join(OUT, "hillshade.png")
Image.fromarray(np.clip(hs_rgb, 0, 255).astype(np.uint8), "RGB").save(p, "PNG", optimize=True)
print("saved", p, os.path.getsize(p), flush=True)

# ---------- 4. 中国掩膜 ----------
mask = np.load(os.path.join(TMP, "earth_china_mask_4800x3448.npy")).astype(np.float32)
# 源掩膜已是 row 0 = north（与 DEM 一致），不要再 flipud
im = Image.fromarray(mask, mode="F").resize((TW, TH), Image.BILINEAR)
m = np.clip(np.asarray(im, dtype=np.float32), 0, 1)
m_rgb = np.repeat((m * 255.0)[..., None], 3, axis=2)
p = os.path.join(OUT, "china-mask.png")
Image.fromarray(m_rgb.astype(np.uint8), "RGB").save(p, "PNG", optimize=True)
print("saved", p, os.path.getsize(p), flush=True)

# ---------- 5. 核心聚集区体素 ----------
# 在 0.1° 网格上做非极大抑制，避免柱子挤在一起
S2 = 0.10
lon2 = np.arange(WEST, EAST + S2 * 0.5, S2)
lat2 = np.arange(SOUTH, NORTH + S2 * 0.5, S2)
gx2, gy2 = len(lon2) - 1, len(lat2) - 1
d2 = np.zeros((gy2, gx2), dtype=np.float32)
for lon, lat, _, _ in pts:
    ix, iy = int((lon - WEST) / S2), int((lat - SOUTH) / S2)
    if 0 <= ix < gx2 and 0 <= iy < gy2:
        d2[iy, ix] += 1
d2 = gaussian_filter(d2, sigma=BW / 111000.0 / S2, mode="constant")
d2 = d2 / max(float(d2.max()), 1e-9)
# 取 KDE 高值网格（归一化密度 ≥0.45，约前 5%），按密度排序后做
# 约 220 km 的间隔抑制；不是严格局部极大值，而是“高密度核心”的代表柱，
# 既避免柱子挤成一团，也能让长三角、珠三角、京津冀、成渝等分开。
cand = np.argwhere(d2 >= 0.45)
cand = sorted(cand.tolist(), key=lambda p: -float(d2[p[0], p[1]]))

def dem_at(lon, lat):
    ix = int((lon - WEST) / ((EAST - WEST) / 4800))
    iy = int((NORTH - lat) / ((NORTH - SOUTH) / 3448))
    ix = max(0, min(4799, ix)); iy = max(0, min(3447, iy))
    return float(dem[iy, ix])

def cn_at(lon, lat):
    ix = int((lon - WEST) / ((EAST - WEST) / 4800))
    iy = int((NORTH - lat) / ((NORTH - SOUTH) / 3448))
    ix = max(0, min(4799, ix)); iy = max(0, min(3447, iy))
    return float(mask[iy, ix])

voxels = []
used = []
for iy, ix in cand:
    lon = WEST + (ix + 0.5) * S2
    lat = SOUTH + (iy + 0.5) * S2
    if any(abs(lon - u[0]) < 2.1 and abs(lat - u[1]) < 1.65 for u in used):
        continue
    if cn_at(lon, lat) < 0.5:
        continue
    used.append((lon, lat))
    d = float(d2[iy, ix])
    elev = max(0.0, dem_at(lon, lat))
    # 柱宽 45–115 km，高 26–150 km（真实米；视觉上立体但不遮地形）
    width = int(round(45000 + 70000 * d))
    height = int(round(26000 + 124000 * d ** 1.15))
    voxels.append({
        "lon": round(lon, 4), "lat": round(lat, 4),
        "elev": round(elev, 1), "density": round(d, 4),
        "width": width, "height": height,
        "color": "#c4472e" if d >= 0.78 else ("#d96b3b" if d >= 0.64 else "#e59a4e"),
    })
    if len(voxels) >= 42:
        break

p = os.path.join(DATA_OUT, "kde-voxels.json")
with open(p, "w", encoding="utf-8") as f:
    json.dump({
        "bandwidthKm": round(BW / 1000),
        "threshold": 0.45,
        "count": len(voxels),
        "verticalExaggeration": VE,
        "note": "KDE 高值区（归一化密度 ≥0.45，约前 5%）的 220 km 间隔代表柱；柱高仅用于视觉表达，不是真实高度。",
        "voxels": voxels,
    }, f, ensure_ascii=False, indent=1)
print("saved", p, "voxels", len(voxels), flush=True)

with open(os.path.join(DATA_OUT, "density-meta.json"), "w", encoding="utf-8") as f:
    json.dump({
        "extent": [WEST, SOUTH, EAST, NORTH],
        "texture": [TW, TH],
        "bandwidthKm": round(BW / 1000),
        "method": "KDE，0.05° 网格，Gaussian 核，带宽约 180 km，按最大值归一化",
        "thresholds": [0.30, 0.45, 0.62, 0.80],
        "voxelThreshold": 0.52,
        "voxelCount": len(voxels),
        "sources": ["项目坐标：中国非物质文化遗产网（行政区代表点）", "DEM：中国 SRTM DEM 90m"],
    }, f, ensure_ascii=False, indent=2)
print("done", flush=True)
