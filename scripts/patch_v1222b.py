# -*- coding: utf-8 -*-
# v1.2.22 (perbaikan) — situs pre-decode 2 memakai `s` = ExportSettings (bukan
# store penuh) → ambil texts dari useEditor.getState(). ensureVideoFrame menerima
# "" dengan aman (balik null), jadi cukup satu baris tanpa cabang.
import io

p = "src/lib/editor/exporter.ts"
s = io.open(p, encoding="utf-8").read()
lama = '''    // v1.2.22: decode PNG frame video tema sebelum render paralel
    if (s.texts.videoFrame) await ensureVideoFrame(s.texts.videoFrame);'''
baru = '''    // v1.2.22: decode PNG frame video tema sebelum render paralel
    await ensureVideoFrame(useEditor.getState().texts.videoFrame || "");'''
assert s.count(lama) == 1, f"anchor: {s.count(lama)}x (harus 1)"
io.open(p, "w", encoding="utf-8").write(s.replace(lama, baru))
print("exporter.ts situs 2 diperbaiki ✓")
