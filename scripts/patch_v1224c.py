# -*- coding: utf-8 -*-
# v1.2.24 (perbaikan) — signature draw() harus menerima waktu tSek utk neon
# berputar (terlewat pada patch_v1224.py).
import io

P = "src/components/editor/panels/TextStyleSettings.tsx"
s = io.open(P, encoding="utf-8").read()
lama = "    const draw = () => {"
baru = "    const draw = (tSek: number) => {"
n = s.count(lama)
assert n == 1, f"anchor: {n}x (harus 1)"
io.open(P, "w", encoding="utf-8").write(s.replace(lama, baru))
print("signature draw(tSek) ✓")
