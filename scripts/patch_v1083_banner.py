#!/usr/bin/env python3
# v1.0.83: banner "MERENDER..." di 3 komponen menampilkan versi app
# ("MERENDER... (v1.0.83)") — screenshot laporan = build yang dijalankan jelas.
import re

TARGETS = [
    ("src/components/editor/SimpleMode.tsx", '{running ? "MERENDER..." :', '{running ? `MERENDER... (${LABEL_VERSI})` :'),
    ("src/components/editor/panels/PlaylistExportPanel.tsx", '{running ? "MERENDER..." :', '{running ? `MERENDER... (${LABEL_VERSI})` :'),
    ("src/components/editor/panels/ExportPanel.tsx", '{ex.running ? "MERENDER..." :', '{ex.running ? `MERENDER... (${LABEL_VERSI})` :'),
]

for path, lama, baru in TARGETS:
    s = open(path, encoding="utf-8").read()
    assert lama in s, f"anchor tidak ketemu di {path}"
    if 'from "../../lib/versi"' in s or 'from "../../../lib/versi"' in s or 'from "@/lib/versi"' in s:
        print(f"  {path}: import sudah ada")
    else:
        depth = "../.." if "/panels/" not in path else "../../.."
        imp = f'import {{ LABEL_VERSI }} from "{depth}/lib/versi";\n'
        # sisipkan setelah baris import pertama
        m = re.search(r'^import .*;\n', s, flags=re.M)
        s = s[: m.end()] + imp + s[m.end():]
        print(f"  {path}: import ditambahkan ({imp.strip()})")
    s = s.replace(lama, baru, 1)
    open(path, "w", encoding="utf-8").write(s)
    print(f"  {path}: banner → {baru.strip()}")
print("OK")
