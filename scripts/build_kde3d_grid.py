# -*- coding: utf-8 -*-
"""构建 3D KDE 柱状图使用的轻量网格。

与 scripts/build_kde.py 保持同一套 120 km 高斯核、10 km 栅格与 3,608 个点位；
把连续密度场按 0.2° 重采样为前端可用的 16 位网格，并为类别 / 批次分别生成
归一化网格与主导分组网格，便于在主页第一屏切换查看。全部为离线静态数据。
用法：python scripts/build_kde3d_grid.py
"""
import base64
import json
import math
import sys
import time
from pathlib import Path

sys.path.insert(0, r"C:\Windows\Temp\pylibs")
import numpy as np
from PIL import Image
from scipy.ndimage import map_coordinates

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"
OUT = DATA / "earth" / "kde3d-grid.js"

BANDWIDTH_KM = 120.0
CELL_KM = 10.0
LON0, LAT0 = 105.0, 35.0
KX = 111.32 * math.cos(math.radians(LAT0))
KY = 110.57

WEST = 73.45112711590004
SOUTH = 17.629164462900043
EAST = 135.0
NORTH = 53.554166475099954

STEP = 0.2
COLS = int(round((EAST - WEST) / STEP))
ROWS = int(round((NORTH - SOUTH) / STEP))

CATEGORY_META = [
    {"key": "literature", "name": "民间文学", "short": "文学", "color": "#6F8FD8"},
    {"key": "music", "name": "传统音乐", "short": "音乐", "color": "#E0A050"},
    {"key": "dance", "name": "传统舞蹈", "short": "舞蹈", "color": "#E06A93"},
    {"key": "drama", "name": "传统戏剧", "short": "戏剧", "color": "#9B7FD4"},
    {"key": "quyi", "name": "曲艺", "short": "曲艺", "color": "#45B3A4"},
    {"key": "sports", "name": "传统体育、游艺与杂技", "short": "体育游艺", "color": "#C9A94E"},
    {"key": "finearts", "name": "传统美术", "short": "美术", "color": "#DD6B4A"},
    {"key": "craft", "name": "传统技艺", "short": "技艺", "color": "#7E9DAD"},
    {"key": "medicine", "name": "传统医药", "short": "医药", "color": "#4FAE7D"},
    {"key": "folklore", "name": "民俗", "short": "民俗", "color": "#A8B85C"},
]
BATCH_META = [
    {"batch": 1, "name": "第一批", "year": 2006, "color": "#d8b466"},
    {"batch": 2, "name": "第二批", "year": 2008, "color": "#c9764f"},
    {"batch": 3, "name": "第三批", "year": 2011, "color": "#63a094"},
    {"batch": 4, "name": "第四批", "year": 2014, "color": "#9287bf"},
    {"batch": 5, "name": "第五批", "year": 2021, "color": "#a9bccd"},
]


def load_offline():
    s = (DATA / "offline-data.js").read_text(encoding="utf-8")
    s = s[s.index("=") + 1:].strip().rstrip(";")
    return json.loads(s)


def gauss1d(sigma_cells, radius_cells):
    t = np.arange(-radius_cells, radius_cells + 1, dtype=float)
    k = np.exp(-0.5 * (t / sigma_cells) ** 2)
    return k / k.sum()


def smooth(hist, k):
    a = np.apply_along_axis(lambda m: np.convolve(m, k, mode="same"), 1, hist)
    return np.apply_along_axis(lambda m: np.convolve(m, k, mode="same"), 0, a)


def b64(raw):
    return base64.b64encode(raw).decode("ascii")


def main():
    t0 = time.time()
    offline = load_offline()
    recs = offline["data/projects.json"]["records"]
    located = []
    for r in recs:
        loc = r.get("location") or {}
        lon, lat = loc.get("lon"), loc.get("lat")
        if lon is None or lat is None:
            continue
        batch = r.get("batch")
        try:
            batch = int(batch)
        except (TypeError, ValueError):
            batch = None
        located.append({
            "x": (lon - LON0) * KX,
            "y": (lat - LAT0) * KY,
            "cat": r.get("categoryKey"),
            "batch": batch,
        })
    print("points", len(located))

    xs = np.arange(-3200, 3201, CELL_KM)
    ys = np.arange(-2200, 2401, CELL_KM)
    xc = (xs[:-1] + xs[1:]) / 2
    yc = (ys[:-1] + ys[1:]) / 2
    k = gauss1d(BANDWIDTH_KM / CELL_KM, int(BANDWIDTH_KM / CELL_KM * 4))
    area = CELL_KM * CELL_KM

    lon = WEST + (np.arange(COLS) + 0.5) * (EAST - WEST) / COLS
    lat = SOUTH + (np.arange(ROWS) + 0.5) * (NORTH - SOUTH) / ROWS
    LON, LAT = np.meshgrid(lon, lat)
    x_km = (LON - LON0) * KX
    y_km = (LAT - LAT0) * KY
    fx = ((x_km - xc[0]) / CELL_KM).ravel()
    fy = ((y_km - yc[0]) / CELL_KM).ravel()

    mask_img = Image.open(DATA.parent / "assets" / "earth" / "china-mask.png").convert("L")
    W, H = mask_img.size
    mask = np.asarray(mask_img)
    px = np.clip(((LON - WEST) / (EAST - WEST) * W).astype(int), 0, W - 1)
    py = np.clip(((NORTH - LAT) / (NORTH - SOUTH) * H).astype(int), 0, H - 1)
    land = mask[py, px] > 127

    def build_dens(pts):
        h, _, _ = np.histogram2d([p["y"] for p in pts], [p["x"] for p in pts], bins=[ys, xs])
        full = smooth(h, k) / area
        dens = map_coordinates(full, [fy, fx], order=1, mode="nearest").reshape(ROWS, COLS)
        return dens, float(full.max())

    def encode(dens, maxd):
        rel = np.clip(dens / maxd, 0.0, 1.0)
        q = np.zeros((ROWS, COLS), dtype="<u2")
        q[land] = np.clip(np.round(rel[land] * 65534.0) + 1, 1, 65535).astype("<u2")
        return q, rel

    meta = json.loads((DATA / "env" / "kde-meta.json").read_text(encoding="utf-8"))
    ref = float(meta["max_density"])

    groups = []
    category_fields = []
    batch_fields = []
    for c in CATEGORY_META:
        pts = [p for p in located if p["cat"] == c["key"]]
        dens, maxd = build_dens(pts)
        category_fields.append(dens)
        q, rel = encode(dens, maxd)
        groups.append({
            "id": "category:" + c["key"], "kind": "category", "key": c["key"],
            "name": c["name"], "short": c["short"], "color": c["color"],
            "nPoints": len(pts), "maxDensity": maxd, "data": b64(q.tobytes()),
        })
    for b in BATCH_META:
        pts = [p for p in located if p["batch"] == b["batch"]]
        dens, maxd = build_dens(pts)
        batch_fields.append(dens)
        q, rel = encode(dens, maxd)
        groups.append({
            "id": "batch:" + str(b["batch"]), "kind": "batch", "key": b["batch"],
            "name": b["name"], "short": b["name"], "color": b["color"],
            "nPoints": len(pts), "maxDensity": maxd, "data": b64(q.tobytes()),
        })

    total_dens, maxd = build_dens(located)
    print("kde max", maxd, "stored max", ref, "delta", abs(maxd - ref))
    if abs(maxd - ref) > 1e-9:
        raise SystemExit("KDE 最大值与 data/env/kde-meta.json 不一致，请检查输入数据")
    total_q, total_rel = encode(total_dens, ref)

    cat_stack = np.stack(category_fields, axis=0)
    batch_stack = np.stack(batch_fields, axis=0)
    dom_cat = np.zeros((ROWS, COLS), dtype=np.uint8)
    dom_batch = np.zeros((ROWS, COLS), dtype=np.uint8)
    dom_cat[land] = (np.argmax(cat_stack, axis=0)[land] + 1).astype(np.uint8)
    dom_batch[land] = (np.argmax(batch_stack, axis=0)[land] + 1).astype(np.uint8)

    payload = {
        "source": "data/projects.json (3,608 located records) + assets/earth/china-mask.png (land mask)",
        "method": "Gaussian KDE, 120 km bandwidth, 10 km base grid; resampled to display grid",
        "bandwidthKm": BANDWIDTH_KM,
        "cellKm": CELL_KM,
        "nPoints": len(located),
        "maxDensity": ref,
        "west": WEST,
        "south": SOUTH,
        "east": EAST,
        "north": NORTH,
        "cols": COLS,
        "rows": ROWS,
        "encoding": "uint16le: 0 = water; 1..65535 = density/max*65534+1",
        "groups": groups,
        "total": {
            "maxDensity": ref,
            "data": b64(total_q.tobytes()),
        },
        "dominant": {
            "category": b64(dom_cat.tobytes()),
            "batch": b64(dom_batch.tobytes()),
        },
    }
    js = (
        "/* 由 scripts/build_kde3d_grid.py 生成，请勿手改。 */\n"
        "window.__KDE3D = " + json.dumps(payload, ensure_ascii=False, separators=(",", ":")) + ";\n"
    )
    OUT.write_text(js, encoding="utf-8")

    print("grid", ROWS, "x", COLS, "land", int(land.sum()), "of", total_q.size)
    for g in groups:
        print(g["id"], g["nPoints"], round(g["maxDensity"], 8))
    print("wrote", OUT, OUT.stat().st_size, "bytes", "sec", round(time.time() - t0, 1))


if __name__ == "__main__":
    main()
