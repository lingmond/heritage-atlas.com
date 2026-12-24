# -*- coding: utf-8 -*-
import json, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src = os.path.join(ROOT, "data", "earth", "kde-voxels.json")
dst = os.path.join(ROOT, "data", "earth", "kde-voxels.js")
with open(src, encoding="utf-8") as f:
    data = json.load(f)
with open(dst, "w", encoding="utf-8") as f:
    f.write("window.__KDE_VOXELS = " + json.dumps(data, ensure_ascii=False) + ";\n")
print(os.path.getsize(dst))
