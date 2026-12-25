# -*- coding: utf-8 -*-
# v1.2.18 (lanjutan) — SISIPKAN Box 1 setelah judul seksi yang SUDAH diedit
# ("— 2 BOX, CEKLIS = DEFAULT"). Patch pertama gagal diam: anchor pembandingnya
# pakai judul lama. Skrip ini idempoten + gagal keras bila tidak ketemu.
import io, re

box1_tmpl = '''
{I1}<div className={`rounded-md border px-2 py-1.5 ${sumberPosterAktif(cover) === "default" ? "border-amber-500/60 bg-amber-500/[0.08]" : "border-white/10 bg-white/[0.03]"}`}>
{I2}<label className="flex cursor-pointer items-center gap-1.5">
{I3}<input type="checkbox" checked={sumberPosterAktif(cover) === "default"} onChange={() => useEditor.getState().setCover({ posterSumber: "default" })} className="h-3 w-3 shrink-0 accent-amber-500" aria-label="Ceklis Box 1 sebagai default" />
{I2}<span className="text-[11px] font-bold text-amber-300">BOX 1 — PROMPT DEFAULT (TERKUNCI)</span>
{I2}</label>
{I2}<textarea readOnly value={POSTER_PROMPT_DEFAULT} rows={4} className="mt-1 w-full resize-none rounded border border-white/5 bg-black/20 px-2 py-1.5 text-[11px] leading-relaxed text-gray-400" aria-label="Box 1: prompt default terkunci (tidak bisa diedit)" />
{I1}</div>'''

for p, frag in [
    ("src/components/editor/panels/CoverPanel.tsx", '">PROMPT POSTER AI — 2 BOX, CEKLIS = DEFAULT</div>'),
    ("src/components/editor/SimpleMode.tsx", '">Prompt Poster AI — 2 BOX, CEKLIS = DEFAULT</div>'),
]:
    s = io.open(p, encoding="utf-8").read()
    if s.count("<textarea readOnly value={POSTER_PROMPT_DEFAULT}") >= 1:
        print(p.split("/")[-1], ": Box 1 sudah ada — lewati")
        continue
    m = re.search(r'(?m)^(\s*)<div className="text-\[11px\] font-bold uppercase tracking-wider text-gray-400' + re.escape(frag), s)
    assert m, "header v1.2.18 tidak ketemu di " + p
    indent = m.group(1)
    box1 = box1_tmpl.replace("{I1}", indent + "  ").replace("{I2}", indent + "    ").replace("{I3}", indent + "      ")
    s = s.replace(m.group(0), m.group(0) + "\n" + box1)
    io.open(p, "w", encoding="utf-8").write(s)
    print(p.split("/")[-1], ": Box 1 DISISIPKAN ✓")

for p in ["src/components/editor/panels/CoverPanel.tsx", "src/components/editor/SimpleMode.tsx"]:
    s = io.open(p, encoding="utf-8").read()
    assert s.count("<textarea readOnly value={POSTER_PROMPT_DEFAULT}") == 1, "Box 1 belum utuh di " + p
    assert s.count('setCover({ posterSumber: "default" })') == 1 and s.count('setCover({ posterSumber: "baru" })') == 1, "ceklis belum utuh di " + p
print("verifikasi akhir: Box 1 + 2 ceklis utuh di dua panel ✓")
