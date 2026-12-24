# -*- coding: utf-8 -*-
"""构建期 Kulldorff 空间扫描统计（Poisson 模型，面积背景）。
输出 kulldorff-clusters.geojson；未通过 p 阈值的聚类不输出。
用法：python scripts/build_kulldorff.py
"""
import json, math, sys, time
from pathlib import Path
import numpy as np
sys.path.insert(0, r"C:\Windows\Temp\pylibs")
from shapely.geometry import shape
from shapely.ops import unary_union
from shapely.validation import make_valid
import shapely

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"
OUT = DATA / "env"
OUT.mkdir(exist_ok=True)

STEP = 0.1
LON0, LON1 = 73.0, 135.5
LAT0, LAT1 = 17.5, 54.0
RADII = [100, 150, 200, 300, 400, 500]
N_SIM = 199
P_THRESHOLD = 0.05
SEED = 42

def load():
    s = (DATA / "offline-data.js").read_text(encoding="utf-8")
    s = s[s.index("=") + 1:].strip().rstrip(";")
    d = json.loads(s)
    return d["data/projects.json"]["records"], d["data/geo/province.json"]

def main():
    t0 = time.time()
    recs, prov = load()
    geoms = []
    for f in prov["features"]:
        try:
            g = shape(f["geometry"])
            if g.is_empty:
                continue
            if not g.is_valid:
                g = make_valid(g)
            for part in shapely.get_parts(g):
                if part.geom_type == "Polygon" and not part.is_empty and part.area > 1e-8:
                    geoms.append(part)
        except Exception:
            pass
    china = unary_union(geoms)
    nx = int(round((LON1 - LON0) / STEP))
    ny = int(round((LAT1 - LAT0) / STEP))
    lon = LON0 + (np.arange(nx) + 0.5) * STEP
    lat = LAT0 + (np.arange(ny) + 0.5) * STEP
    lon2, lat2 = np.meshgrid(lon, lat)
    mask = shapely.contains_xy(china, lon2, lat2)
    weights = np.where(mask, np.cos(np.radians(lat2)), 0.0)
    wsum = float(weights.sum())
    print("grid", nx, ny, "land cells", int(mask.sum()), "weight", round(wsum))

    cases = np.zeros((ny, nx), dtype=float)
    n_cases = 0
    for r in recs:
        loc = r.get("location") or {}
        lo, la = loc.get("lon"), loc.get("lat")
        if lo is None or la is None:
            continue
        j = int((lo - LON0) / STEP)
        i = int((la - LAT0) / STEP)
        if 0 <= i < ny and 0 <= j < nx:
            cases[i, j] += 1
            n_cases += 1
    print("cases", n_cases)

    def kernel(radius_km):
        rad = int(math.ceil(radius_km / (STEP * 90.0))) + 1
        yy, xx = np.mgrid[-rad:rad + 1, -rad:rad + 1]
        dy = yy * STEP * 110.57
        dx = xx * STEP * 111.32 * math.cos(math.radians(35))
        disk = ((dx * dx + dy * dy) <= radius_km * radius_km).astype(float)
        K = np.zeros((ny, nx), dtype=float)
        rows = (np.arange(-rad, rad + 1)) % ny
        cols = (np.arange(-rad, rad + 1)) % nx
        K[np.ix_(rows, cols)] = disk
        return K

    kernels = {r: kernel(r) for r in RADII}
    kf = {r: np.fft.rfft2(kernels[r]) for r in RADII}
    wconv = {r: np.fft.irfft2(np.fft.rfft2(weights) * kf[r], s=(ny, nx)) for r in RADII}
    e = {r: np.maximum(n_cases * wconv[r] / wsum, 1e-9) for r in RADII}
    print("e range", min(float(e[r].min()) for r in RADII), max(float(e[r].max()) for r in RADII))
    print("wconv max", max(float(wconv[r].max()) for r in RADII), "wsum", wsum)
    obs = {}
    ll = {}
    for r in RADII:
        o = np.fft.irfft2(np.fft.rfft2(cases) * kf[r], s=(ny, nx))
        obs[r] = o
        with np.errstate(divide="ignore", invalid="ignore"):
            v = o * np.log(o / e[r]) - (o - e[r])
        v[~np.isfinite(v)] = 0
        v[o <= e[r]] = 0
        ll[r] = v
        print("r", r, "max LL", round(float(v.max()), 2))

    # 候选圆心：每个半径取 LL 最高的若干格，再按空间间隔去重
    cands = []
    for r in RADII:
        flat = np.where(mask & (cases > 0), ll[r], -1.0).ravel()
        idx = np.argpartition(flat, -300)[-300:]
        for k in idx:
            v = float(flat[k])
            if v <= 0:
                continue
            i, j = divmod(int(k), nx)
            if not mask[i, j]:
                continue
            cands.append((v, r, i, j))
    cands.sort(reverse=True)
    chosen = []
    for v, r, i, j in cands:
        cy, cx = lat[i], lon[j]
        ok = True
        for cv, cr, ci, cj in chosen:
            yy, xx = lat[ci], lon[cj]
            d = math.hypot((cx - xx) * 111.32 * math.cos(math.radians((cy + yy) / 2)),
                           (cy - yy) * 110.57)
            if d < max(r, cr):
                ok = False
                break
        if ok:
            chosen.append((v, r, i, j))
        if len(chosen) >= 12:
            break
    print("chosen", len(chosen), [(round(v, 1), r) for v, r, i, j in chosen[:6]])

    rng = np.random.default_rng(SEED)
    probs = (weights / wsum).ravel()
    sim_max = []
    for s in range(N_SIM):
        pick = rng.choice(nx * ny, size=n_cases, p=probs)
        sim = np.bincount(pick, minlength=nx * ny).reshape(ny, nx).astype(float)
        sf = np.fft.rfft2(sim)
        mx = 0.0
        for r in RADII:
            o = np.fft.irfft2(sf * kf[r], s=(ny, nx))
            with np.errstate(divide="ignore", invalid="ignore"):
                v = o * np.log(o / e[r]) - (o - e[r])
            v[~np.isfinite(v)] = 0
            v[o <= e[r]] = 0
            mx = max(mx, float(v.max()))
        sim_max.append(mx)
        if (s + 1) % 25 == 0:
            print("sim", s + 1, "max", round(mx, 2))
    sim_max = np.array(sim_max)

    feats = []
    for n, (v, r, i, j) in enumerate(chosen):
        p = (1 + int(np.sum(sim_max >= v))) / (1 + len(sim_max))
        if p >= P_THRESHOLD:
            continue
        o = float(obs[r][i, j])
        ex = float(e[r][i, j])
        props = {"cluster_id": "K%02d" % (len(feats) + 1), "center_lng": round(float(lon[j]), 4),
                 "center_lat": round(float(lat[i]), 4), "radius_km": r, "observed": int(round(o)),
                 "expected": round(ex, 2), "rr": round(o / ex, 2) if ex > 0 else None,
                 "p_value": round(p, 4), "category": "all", "n_projects": int(round(o))}
        feats.append({"type": "Feature", "properties": props,
                      "geometry": {"type": "Point", "coordinates": [props["center_lng"], props["center_lat"]]}})
    fc = {"type": "FeatureCollection", "features": feats,
          "meta": {"model": "Poisson", "background": "area", "background_detail": "0.1° grid inside China, cos(lat) weighted",
                   "radii_km": RADII, "n_sim": N_SIM, "p_threshold": P_THRESHOLD,
                   "n_cases": n_cases, "seed": SEED, "note": "p 值为该圆统计量在模拟最大统计量分布中的经验 p，偏保守"}}
    (OUT / "kulldorff-clusters.geojson").write_text(json.dumps(fc, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    meta = {"generated": True, "model": "Poisson", "background": "area", "radii_km": RADII,
            "n_sim": N_SIM, "p_threshold": P_THRESHOLD, "n_cases": n_cases, "n_clusters": len(feats),
            "max_ll": round(float(max(v for v, r, i, j in chosen)), 2) if chosen else None,
            "seed": SEED, "note": "p 值为该圆统计量在模拟最大统计量分布中的经验 p，偏保守"}
    (OUT / "kulldorff-meta.json").write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")
    print("clusters", len(feats), [f["properties"] for f in feats])
    print("sec", round(time.time() - t0, 1))

if __name__ == "__main__":
    main()
