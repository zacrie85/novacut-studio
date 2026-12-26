# -*- coding: utf-8 -*-
# v1.2.19 (lanjutan) — slugify tidak lagi dipakai di ExportPanel → keluarkan dari
# import (eslint no-unused-vars). Gagal keras bila slugify ternyata masih dipakai.
import io

p = "src/components/editor/panels/ExportPanel.tsx"
s = io.open(p, encoding="utf-8").read()
assert s.count("slugify(") == 0, "slugify masih dipakai di ExportPanel!"
lama = 'import { fmtSize, fmtTime, namaFileBersih, partLabel, slugify } from "@/lib/editor/constants";'
baru = 'import { fmtSize, fmtTime, namaFileBersih, partLabel } from "@/lib/editor/constants";'
assert s.count(lama) == 1, "import ExportPanel tidak persis 1×"
io.open(p, "w", encoding="utf-8").write(s.replace(lama, baru))
print("ExportPanel import dirapikan ✓")
