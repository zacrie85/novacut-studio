# -*- coding: utf-8 -*-
# v1.2.18 (lanjutan 2) — TAMBAH ceklis Box 2 di depan textarea prompt baru.
# Anchor: <textarea yang memuat value={cover.posterPrompt ?? ""} — sisip blok
# label+checkbox tepat sebelum <textarea, indentasi mengikuti baris textarea.
# Idempoten: lewati bila ceklis Box 2 sudah ada; gagal keras bila anchor hilang.
import io

BLOCK_TMPL = '''{I}<label className="flex cursor-pointer items-center gap-1.5">
{I}  <input type="checkbox" checked={sumberPosterAktif(cover) === "baru"} onChange={() => useEditor.getState().setCover({ posterSumber: "baru" })} className="h-3 w-3 shrink-0 accent-blue-400" aria-label="Ceklis Box 2 sebagai default" />
{I}<span className="text-[11px] font-bold text-blue-300">BOX 2 — PROMPT BARU KAMU</span>
{I}</label>
'''

for p in ["src/components/editor/panels/CoverPanel.tsx", "src/components/editor/SimpleMode.tsx"]:
    s = io.open(p, encoding="utf-8").read()
    if s.count('setCover({ posterSumber: "baru" })') >= 1:
        print(p.split("/")[-1], ": ceklis Box 2 sudah ada — lewati")
        continue
    idx = s.index('value={cover.posterPrompt ?? ""}')
    ta = s.rindex("<textarea", 0, idx)
    line_start = s.rindex("\n", 0, ta) + 1
    indent = s[line_start:ta]
    assert indent.strip() == "", "indentasi textarea tidak bersih"
    blok = BLOCK_TMPL.replace("{I}", indent)
    s = s[:line_start] + blok + s[line_start:]
    io.open(p, "w", encoding="utf-8").write(s)
    print(p.split("/")[-1], ": ceklis Box 2 DISISIPKAN ✓")

for p in ["src/components/editor/panels/CoverPanel.tsx", "src/components/editor/SimpleMode.tsx"]:
    s = io.open(p, encoding="utf-8").read()
    assert s.count('setCover({ posterSumber: "default" })') == 1, "ceklis default tidak tepat 1 di " + p
    assert s.count('setCover({ posterSumber: "baru" })') == 1, "ceklis baru tidak tepat 1 di " + p
    assert s.count('checked={sumberPosterAktif(cover) === "baru"}') == 1, "checked baru tidak tepat 1 di " + p
    assert s.count('checked={sumberPosterAktif(cover) === "default"}') == 1, "checked default tidak tepat 1 di " + p
print("verifikasi akhir: 2 ceklis (Box 1 default + Box 2 baru) tepat 1× di dua panel ✓")
