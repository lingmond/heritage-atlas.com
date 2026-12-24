# -*- coding: utf-8 -*-
"""构建期环境变量提取：DEM 海拔、PFT 植被功能型、ChinaClim 气候。
只读 地图/ 下的原始栅格，输出 data/env/*.json；前端不解析 GeoTIFF。
用法：python scripts/build_env.py
"""
import json, math, os, struct, sys, time, statistics
from pathlib import Path
import numpy as np
from PIL import Image

Image.MAX_IMAGE_PIXELS = None
ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"
OUT = DATA / "env"
OUT.mkdir(parents=True, exist_ok=True)
MAP = ROOT / "地图"

DEM_PATH = MAP / "DEM" / "中国SRTMDEM 90m数据集" / "CHINA SRTMDEM 90m.tif.aux.tif"
PFT_DIR = MAP / "PFT" / "PFTs_China_1km" / "PFTs_China_1km" / "pfts"
CLIM_DIR = MAP / "气候"

BANDS = [
    ("plain", "平原", 0, 200),
    ("hill", "丘陵", 200, 500),
    ("low_mtn", "低山", 500, 1000),
    ("mid_mtn", "中山", 1000, 2000),
    ("high_mtn", "高山", 2000, 4000),
    ("extreme", "极高山", 4000, 99999),
]
PFT_NAMES = {
    1: "温带常绿针叶树", 2: "北方常绿针叶树", 3: "落叶针叶树", 4: "热带常绿阔叶树",
    5: "温带常绿阔叶树", 6: "热带落叶阔叶树", 7: "温带落叶阔叶树", 8: "寒带落叶阔叶树",
    9: "温带常绿阔叶灌木", 10: "温带落叶阔叶灌木", 11: "寒带落叶阔叶灌木",
    12: "北极C3草", 13: "C3草", 14: "C4草", 15: "作物", 16: "永久湿地",
    17: "城市和建筑用地", 18: "雪与冰", 19: "荒地或低植被覆盖地", 20: "水体",
}
PFT_GROUPS = [
    ("forest", "森林", range(1, 9)),
    ("shrub", "灌丛", range(9, 12)),
    ("grass", "草地", range(12, 15)),
    ("crop", "农田", [15]),
    ("other", "其他", range(16, 21)),
]
PFT_GROUP_OF = {c: g for g, _, codes in PFT_GROUPS for c in codes}


def load_projects():
    s = (DATA / "offline-data.js").read_text(encoding="utf-8")
    s = s[s.index("=") + 1:].strip()
    if s.endswith(";"):
        s = s[:-1]
    return json.loads(s)["data/projects.json"]["records"]


def elev_band(v):
    if v is None:
        return None
    for key, _, lo, hi in BANDS:
        if lo <= v < hi:
            return key
    return "extreme"


def pft_group(code):
    return PFT_GROUP_OF.get(code)


def pft_label(code):
    if code is None:
        return None
    return PFT_NAMES.get(code, "未知")


class DEMSampler:
    def __init__(self, path):
        self.im = Image.open(path)
        self.cache = {}

    def get(self, lon, lat):
        col = int((lon - 70.0) / 0.0008333333333333334)
        row = int((55.0 - lat) / 0.0008333333333333334)
        if col < 0 or row < 0 or col >= 78000 or row >= 66000:
            return None
        tx, ty = col // 128, row // 128
        key = (tx, ty)
        arr = self.cache.get(key)
        if arr is None:
            arr = np.array(self.im.crop((tx * 128, ty * 128, (tx + 1) * 128, (ty + 1) * 128)))
            self.cache[key] = arr
        v = int(arr[row % 128, col % 128])
        if v == 32767 or v <= -32768:
            return None
        return v


class PFTSampler:
    def __init__(self, folder):
        self.folder = Path(folder)
        h = (self.folder / "hdr.adf").read_bytes()
        b = (self.folder / "dblbnd.adf").read_bytes()
        self.px = struct.unpack_from(">d", h, 256)[0]
        self.py = struct.unpack_from(">d", h, 264)[0]
        self.left = struct.unpack_from(">d", b, 0)[0]
        self.bottom = struct.unpack_from(">d", b, 8)[0]
        self.right = struct.unpack_from(">d", b, 16)[0]
        self.top = struct.unpack_from(">d", b, 24)[0]
        self.ix = (self.folder / "w001001x.adf").read_bytes()
        self.data = (self.folder / "w001001.adf").read_bytes()
        self.cache = {}
        a = 6378245.0
        f = 1 / 298.3
        self.e2 = 2 * f - f * f
        self.e = math.sqrt(self.e2)
        self.lat1, self.lat2, self.lat0 = map(math.radians, (25, 47, 0))
        self.lon0 = math.radians(105)
        m = self._m
        q = self._q
        n = (m(self.lat1) ** 2 - m(self.lat2) ** 2) / (q(self.lat2) - q(self.lat1))
        self.n = n
        self.C = m(self.lat1) ** 2 + n * q(self.lat1)
        self.rho0 = a * math.sqrt(self.C - n * q(self.lat0)) / n
        self.a = a

    def _q(self, phi):
        s = math.sin(phi)
        return (1 - self.e2) * (s / (1 - self.e2 * s * s) - (1 / (2 * self.e)) * math.log((1 - self.e * s) / (1 + self.e * s)))

    def _m(self, phi):
        s = math.sin(phi)
        return math.cos(phi) / math.sqrt(1 - self.e2 * s * s)

    def albers(self, lon, lat):
        phi, lam = math.radians(lat), math.radians(lon)
        rho = self.a * math.sqrt(self.C - self.n * self._q(phi)) / self.n
        th = self.n * (lam - self.lon0)
        return rho * math.sin(th), self.rho0 - rho * math.cos(th)

    def decode(self, t):
        if t in self.cache:
            return self.cache[t]
        off, size = struct.unpack_from(">ii", self.ix, 100 + t * 8)
        b = self.data[off * 2: off * 2 + size * 2]
        if size <= 4:
            self.cache[t] = None
            return None
        typ = b[2]
        ms = b[3]
        mn = int.from_bytes(b[4:4 + ms], "big", signed=True)
        i = 4 + ms
        out = []
        while len(out) < 1024 and i < len(b):
            if typ == 0xD7:
                c = b[i]; i += 1
                if c < 128:
                    out.extend([x + mn for x in b[i:i + c]]); i += c
                else:
                    out.extend([mn] * (256 - c))
            elif typ in (0xFC, 0xF8):
                c = b[i]; i += 1
                v = b[i] if i < len(b) else 0; i += 1
                if c < 128:
                    out.extend([v + mn] * c)
                else:
                    out.extend([mn] * (256 - c))
            elif typ == 0xDF:
                c = b[i]; i += 1
                out.extend([mn] * ((256 - c) if c > 127 else c))
            elif typ == 0xE0:
                c = b[i]; i += 1
                v = int.from_bytes(b[i:i + 4], "big", signed=False); i += 4
                # 32bit RLE 以 0x80000000 为标志位，低 8 位是类别码。
                out.extend([(v & 0xFF) if (v & 0x80000000) else (v + mn)] * c)
            elif typ == 0x04:
                for x in b[i:i + 512]:
                    out.append((x >> 4) + mn)
                    out.append((x & 15) + mn)
                i += 512
            elif typ == 0x08:
                out.extend([x + mn for x in b[i:i + 1024]])
                i += 1024
            else:
                break
        out = out[:1024]
        # ArcInfo Grid 的 RLE 块常以 1023 个像素收尾（末像素与边界共享），补 nodata。
        if len(out) < 1024:
            out.extend([255] * (1024 - len(out)))
        self.cache[t] = out
        return self.cache[t]

    def get(self, lon, lat):
        x, y = self.albers(lon, lat)
        col = int((x - self.left) // self.px)
        row = int((self.top - y) // self.py)
        if col < 0 or row < 0 or col >= 8055 or row >= 5175:
            return None
        t = (row // 4) * 32 + col // 256
        vals = self.decode(t)
        if not vals:
            return None
        v = vals[(row % 4) * 256 + col % 256]
        if v in (0, 255, -2147483647):
            return None
        return v


class ClimateSampler:
    def __init__(self, tavg_path, prec_path):
        self.f1 = open(tavg_path, "rb")
        self.f2 = open(prec_path, "rb")
        self.lon0 = 73.45112711590004
        self.lat0 = 53.554166475099954
        self.step = 0.008333333800054077
        self.begin = 94736
        self.vsize = 127583456
        self.nx, self.ny = 7397, 4312

    def _v(self, f, month, col, row):
        f.seek(self.begin + month * self.vsize + (row * self.nx + col) * 4)
        raw = f.read(4)
        if len(raw) != 4:
            return None
        v = struct.unpack(">f", raw)[0]
        if abs(v) > 1e30:
            return None
        return v

    def get(self, lon, lat):
        col = int(round((lon - self.lon0) / self.step))
        row = int(round((self.lat0 - lat) / self.step))
        if col < 0 or row < 0 or col >= self.nx or row >= self.ny:
            return None
        tvals = [self._v(self.f1, m, col, row) for m in range(12)]
        pvals = [self._v(self.f2, m, col, row) for m in range(12)]
        tv = [v for v in tvals if v is not None]
        pv = [v for v in pvals if v is not None]
        if len(tv) < 12 or len(pv) < 12:
            return None
        # tavg 单位 0.1°C；prec 原始值按 0.01mm 计（与台江/北京/上海月值气候量级核对）。
        return {"tavg": round(sum(tv) / 12 / 10, 2), "prec": round(sum(pv) / 100, 1)}


def main():
    t0 = time.time()
    recs = load_projects()
    dem = DEMSampler(DEM_PATH)
    pft = PFTSampler(PFT_DIR)
    cli = ClimateSampler(CLIM_DIR / "ChinaClim_baseline_tavg.nc", CLIM_DIR / "ChinaClim_baseline_prec.nc")
    project = {}
    county = {}
    pref = {}
    n_loc = n_elev = n_pft = n_cli = 0
    for k, r in enumerate(recs):
        loc = r.get("location") or {}
        lon, lat = loc.get("lon"), loc.get("lat")
        item = {"elev": None, "elev_band": None, "pft": None, "pft_group": None,
                "pft_dominant": None, "climate": None}
        if lon is not None and lat is not None:
            n_loc += 1
            ev = dem.get(lon, lat)
            if ev is not None:
                n_elev += 1
                item["elev"] = ev
                item["elev_band"] = elev_band(ev)
            pv = pft.get(lon, lat)
            if pv is not None:
                n_pft += 1
                item["pft"] = pv
                item["pft_group"] = pft_group(pv)
                item["pft_dominant"] = pft_label(pv)
            cv = cli.get(lon, lat)
            if cv is not None:
                n_cli += 1
                item["climate"] = cv
        project[str(r["id"])] = item

        code = str(loc.get("code") or "unknown")
        c = county.setdefault(code, {"code": code, "name": loc.get("anchorName") or r.get("declareArea"),
                                     "province": r.get("province"), "n": 0, "n_env": 0,
                                     "elev": [], "pft": [], "climate": []})
        c["n"] += 1
        if item["elev"] is not None:
            c["elev"].append(item["elev"])
        if item["pft_group"]:
            c["pft"].append(item["pft_group"])
        if item["climate"]:
            c["climate"].append(item["climate"])

        pname = r.get("prefecture")
        pk = (r.get("province") or "") + "|" + (pname or "")
        p = pref.setdefault(pk, {"province": r.get("province"), "name": pname, "n": 0,
                                 "elev": [], "pft": [], "climate": []})
        p["n"] += 1
        if item["elev"] is not None:
            p["elev"].append(item["elev"])
        if item["pft_group"]:
            p["pft"].append(item["pft_group"])
        if item["climate"]:
            p["climate"].append(item["climate"])

    def finish(group, with_bands=True):
        out = {}
        for key, c in group.items():
            elev = c.pop("elev")
            pftv = c.pop("pft")
            clim = c.pop("climate")
            n = c["n"]
            c["n_env"] = len(elev)
            c["mean_elev"] = round(sum(elev) / len(elev), 1) if elev else None
            c["elev_sd"] = round(statistics.pstdev(elev), 1) if len(elev) > 1 else (0.0 if elev else None)
            if with_bands:
                c["elev_bands"] = {}
                for k, _, _, _ in BANDS:
                    c["elev_bands"][k] = round(sum(1 for v in elev if elev_band(v) == k) / len(elev), 4) if elev else None
            c["pft_means"] = {}
            for k, _, _ in PFT_GROUPS:
                c["pft_means"][k] = round(pftv.count(k) / len(pftv), 4) if pftv else None
            c["pft_dominant"] = max(c["pft_means"], key=lambda k: c["pft_means"][k]) if pftv else None
            c["mean_tavg"] = round(sum(x["tavg"] for x in clim) / len(clim), 2) if clim else None
            c["mean_prec"] = round(sum(x["prec"] for x in clim) / len(clim), 1) if clim else None
            out[key] = c
        return out

    county_out = finish(county)
    pref_out = finish(pref, False)

    meta = {
        "generated": time.strftime("%Y-%m-%dT%H:%M:%S%z"),
        "counts": {"projects": len(recs), "located": n_loc, "elev": n_elev, "pft": n_pft, "climate": n_cli},
        "dem": {"file": str(DEM_PATH.relative_to(ROOT)), "crs": "WGS84 经纬度", "resolution": "3 arc-sec (~90 m)",
                "size": [78000, 66000], "extent": [70.0, 135.0, 0.0, 55.0], "nodata": 32767},
        "pft": {"file": str(PFT_DIR.relative_to(ROOT)), "crs": "Albers / Krasovsky / meters",
                "standard_parallels": [25, 47], "central_meridian": 105, "resolution_m": round(pft.px, 2),
                "size": [8055, 5175], "nodata": 255, "classes": PFT_NAMES,
                "groups": {g: {"name": n, "codes": list(c)} for g, n, c in PFT_GROUPS}},
        "climate": {"tavg": "ChinaClim_baseline_tavg.nc", "prec": "ChinaClim_baseline_prec.nc",
                    "crs": "WGS84", "resolution": "0.008333° (~1 km)", "size": [7397, 4312],
                    "tavg_unit": "0.1 °C", "prec_unit": "0.01 mm", "period": "1981-2010"},
        "bands": [{"key": k, "name": n, "min": lo, "max": hi} for k, n, lo, hi in BANDS],
        "kde": {"bandwidth_km": 120, "kernel": "gaussian", "cell_km": 10,
                "level_count": 5, "level_mode": "all: 5 absolute fractions of max; by-category: 5 relative fractions per category",
                "max_density": 0.0026711406706984454,
                "levels": [0.00013356, 0.00032054, 0.00064107, 0.00106846, 0.00160268]},
        "kulldorff": {"model": "Poisson", "background": "area",
                       "background_detail": "0.1 degree grid inside China, cos(lat) weighted",
                       "radii_km": [100, 150, 200, 300, 400, 500], "n_sim": 199,
                       "p_threshold": 0.05, "seed": 42, "candidate_centers": 12,
                       "n_clusters": 12, "p_floor": 0.005},
    }
    (OUT / "project-env.json").write_text(json.dumps({"meta": meta, "project": project}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    (OUT / "county-env.json").write_text(json.dumps({"meta": meta, "county": county_out}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    (OUT / "prefecture-env.json").write_text(json.dumps({"meta": meta, "prefecture": pref_out}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    (OUT / "env-meta.json").write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")
    print("done", meta["counts"], "counties", len(county_out), "prefectures", len(pref_out), "sec", round(time.time() - t0, 1))
    for f in ["project-env.json", "county-env.json", "prefecture-env.json", "env-meta.json"]:
        print(f, (OUT / f).stat().st_size)


if __name__ == "__main__":
    main()
