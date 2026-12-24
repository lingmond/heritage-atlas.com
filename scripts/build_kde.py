# -*- coding: utf-8 -*-
"""构建期 KDE 核密度等值面。输出简化后的 GeoJSON，前端只读结果。
用法：python scripts/build_kde.py
"""
import json, math, sys, time
from pathlib import Path
import numpy as np
sys.path.insert(0, r"C:\Windows\Temp\pylibs")
import contourpy
from shapely.geometry import Polygon, MultiPolygon, shape, mapping
from shapely.ops import unary_union
from shapely.validation import make_valid
import shapely

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"
OUT = DATA / "env"
OUT.mkdir(exist_ok=True)
BANDWIDTH_KM = 120.0
CELL_KM = 10.0
LON0, LAT0 = 105.0, 35.0
KX = 111.32 * math.cos(math.radians(LAT0))
KY = 110.57

def load():
    s = (DATA / "offline-data.js").read_text(encoding="utf-8")
    s = s[s.index("=") + 1:].strip().rstrip(";")
    d = json.loads(s)
    recs = d["data/projects.json"]["records"]
    prov = d["data/geo/province.json"]
    return recs, prov

def xy(lon, lat):
    return (lon - LON0) * KX, (lat - LAT0) * KY

def lonlat(x, y):
    return LON0 + x / KX, LAT0 + y / KY

def gauss1d(sigma_cells, radius_cells):
    t = np.arange(-radius_cells, radius_cells + 1, dtype=float)
    k = np.exp(-0.5 * (t / sigma_cells) ** 2)
    return k / k.sum()

def smooth(hist, k):
    a = np.apply_along_axis(lambda m: np.convolve(m, k, mode="same"), 1, hist)
    return np.apply_along_axis(lambda m: np.convolve(m, k, mode="same"), 0, a)

def rings_to_polygons(pts, codes):
    out = []
    arr = np.asarray(pts)
    starts = [int(x) for x in np.asarray(codes)]
    if len(starts) < 2:
        return out
    rings = []
    for i in range(len(starts) - 1):
        r = arr[starts[i]:starts[i + 1]]
        if len(r) >= 3:
            rings.append([(float(a), float(b)) for a, b in r])
    if not rings:
        return out
    try:
        p = Polygon(rings[0], rings[1:])
        if p.is_valid and p.area > 0:
            out.append(p)
    except Exception:
        pass
    return out

def clip_polys(polys, clip):
    out = []
    for p in polys:
        try:
            g = p.intersection(clip)
        except Exception:
            continue
        if g.is_empty:
            continue
        if isinstance(g, Polygon):
            out.append(g)
        elif isinstance(g, MultiPolygon):
            out.extend(list(g.geoms))
        elif hasattr(g, "geoms"):
            out.extend([q for q in g.geoms if isinstance(q, Polygon)])
    return out

def clean(g):
    if g.is_empty:
        return None
    if not g.is_valid:
        g = g.buffer(0)
    g = g.simplify(0.02, preserve_topology=True)
    if g.is_empty:
        return None
    return g

def main():
    t0 = time.time()
    recs, prov = load()
    geoms = []
    for f in prov["features"]:
        if not f.get("geometry"):
            continue
        try:
            g = shape(f["geometry"])
            if g.is_empty:
                continue
            if not g.is_valid:
                g = make_valid(g)
            for part in shapely.get_parts(g):
                if part.geom_type == "Polygon" and not part.is_empty and part.area > 1e-8:
                    geoms.append(part)
        except Exception as e:
            print("skip province", f.get("properties", {}).get("name"), e)
    china = unary_union(geoms)
    pts = []
    for r in recs:
        loc = r.get("location") or {}
        lon, lat = loc.get("lon"), loc.get("lat")
        if lon is None or lat is None:
            continue
        x, y = xy(lon, lat)
        pts.append((x, y, r.get("categoryKey") or "other", r.get("category") or "其他"))
    print("points", len(pts))

    xs = np.arange(-3200, 3201, CELL_KM)
    ys = np.arange(-2200, 2401, CELL_KM)
    xc = (xs[:-1] + xs[1:]) / 2
    yc = (ys[:-1] + ys[1:]) / 2
    lon_c = np.array([lonlat(x, 0)[0] for x in xc])
    lat_c = np.array([lonlat(0, y)[1] for y in yc])
    k = gauss1d(BANDWIDTH_KM / CELL_KM, int(BANDWIDTH_KM / CELL_KM * 4))
    area = CELL_KM * CELL_KM

    def grid_for(rows):
        h, _, _ = np.histogram2d([p[1] for p in rows], [p[0] for p in rows], bins=[ys, xs])
        return smooth(h, k) / area

    full = grid_for(pts)
    maxd = float(full.max())
    fracs = [0.05, 0.12, 0.24, 0.40, 0.60]
    levels = [round(maxd * f, 8) for f in fracs]
    print("max density", maxd, "levels", levels)

    def features(z, cat=None, catname=None, levs=None, vmax=None):
        cg = contourpy.contour_generator(x=lon_c, y=lat_c, z=z, name="serial")
        feats = []
        levs = levels if levs is None else levs
        vmax = maxd if vmax is None else vmax
        edges = levs + [vmax * 1.01]
        for i in range(len(levs)):
            lo, hi = edges[i], edges[i + 1]
            if hi <= lo:
                continue
            pts_f, codes_f = cg.filled(lo, hi)
            polys = []
            for pp, cc in zip(pts_f, codes_f):
                polys.extend(rings_to_polygons(pp, cc))
            polys = clip_polys(polys, china)
            if not polys:
                continue
            g = clean(unary_union(polys))
            if g is None or g.is_empty:
                continue
            prop = {"level": i + 1, "density": lo, "density_hi": hi,
                    "area_km2": round(g.area * KX * KY, 1)}
            if cat:
                prop["category"] = cat
                prop["cat_name"] = catname
                prop["rel"] = round(lo / vmax, 4)
            feats.append({"type": "Feature", "properties": prop, "geometry": mapping(g)})
        return feats

    allf = features(full)
    fc = {"type": "FeatureCollection",
          "features": allf,
          "meta": {"bandwidth_km": BANDWIDTH_KM, "kernel": "gaussian", "cell_km": CELL_KM,
                   "levels": levels, "max_density": maxd, "n_points": len(pts)}}
    (OUT / "kde-density.geojson").write_text(json.dumps(fc, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print("full features", len(allf), (OUT / "kde-density.geojson").stat().st_size)

    groups = {}
    for p in pts:
        groups.setdefault((p[2], p[3]), []).append(p)
    catf = []
    for (ck, cn), rows in groups.items():
        z = grid_for(rows)
        cmax = float(z.max())
        clevels = [round(cmax * f, 8) for f in fracs]
        fs = features(z, ck, cn, clevels, cmax)
        catf.extend(fs)
        print("cat", ck, len(rows), len(fs), "max", round(cmax, 6))
    fc2 = {"type": "FeatureCollection",
           "features": catf,
           "meta": {"bandwidth_km": BANDWIDTH_KM, "kernel": "gaussian", "cell_km": CELL_KM,
                    "levels": levels, "max_density": maxd, "n_points": len(pts),
                    "level_mode": "per-category", "note": "按类别分别平滑，每类等级阈值取该类最大密度的 5/12/24/40/60%，rel 为该级下界/该类最大密度；跨类别比较请看 density"}}
    (OUT / "kde-by-category.geojson").write_text(json.dumps(fc2, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    meta = {"bandwidth_km": BANDWIDTH_KM, "kernel": "gaussian", "cell_km": CELL_KM,
            "levels": levels, "max_density": maxd, "n_points": len(pts),
            "level_count": len(levels), "files": ["kde-density.geojson", "kde-by-category.geojson"]}
    (OUT / "kde-meta.json").write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")
    print("category features", len(catf), (OUT / "kde-by-category.geojson").stat().st_size)
    print("sec", round(time.time() - t0, 1))

if __name__ == "__main__":
    main()
