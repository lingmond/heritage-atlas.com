# -*- coding: utf-8 -*-
"""把构建期环境/统计结果打包成单个前端可加载的 JS（file:// 双击可用）。
用法：python scripts/build_env_bundle.py
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ENV = ROOT / "data" / "env"

def load(name):
    return json.loads((ENV / name).read_text(encoding="utf-8"))

def main():
    proj = load("project-env.json")
    county = load("county-env.json")
    pref = load("prefecture-env.json")
    kde = load("kde-density.geojson")
    kde_cat = load("kde-by-category.geojson")
    kull = load("kulldorff-clusters.geojson")
    meta = load("env-meta.json")
    kde_meta = load("kde-meta.json")
    kull_meta = load("kulldorff-meta.json")
    meta["kde"] = kde_meta
    meta["kulldorff"] = kull_meta
    out = {
        "generated": meta.get("generated"),
        "counts": meta.get("counts"),
        "project": proj["project"],
        "county": county["county"],
        "prefecture": pref["prefecture"],
        "kde": kde,
        "kdeByCategory": kde_cat,
        "kull": kull,
        "meta": meta,
    }
    text = "window.__ENV_DATA=" + json.dumps(out, ensure_ascii=False, separators=(",", ":")) + ";"
    path = ENV / "env-data.js"
    path.write_text(text, encoding="utf-8")
    print("wrote", path, len(text.encode("utf-8")), "bytes")
    print("projects", len(out["project"]), "counties", len(out["county"]),
          "prefectures", len(out["prefecture"]), "kde", len(kde["features"]),
          "kdeByCat", len(kde_cat["features"]), "clusters", len(kull["features"]))

if __name__ == "__main__":
    main()
