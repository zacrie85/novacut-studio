# -*- coding: utf-8 -*-
# v1.2.18 — DUA BOX PROMPT + CEKLIS DEFAULT (permintaan pengguna) pada menu
# "Cover otomatis di depan — Poster Hollywood (AI) — Mivo (QRIS, semi otomatis)".
# Box 1 = prompt DEFAULT terkunci (POSTER_PROMPT_DEFAULT, readonly, tampil apa adanya).
# Box 2 = prompt BARU pengguna (disimpan di posterPrompt — kolom lama, persist otomatis).
# Ceklis pada tiap box menentukan mana yang dipakai saat render (posterSumber:
# "default" | "baru"). KOMPATIBEL pengguna lama: tanpa setelan tersimpan, teks
# lama tetap dipakai, kosong → default terkunci.
# JAMINAN KERAS: template jembatan Mivo TIDAK disentuh (tetap teks v1.0.61).
import io, re

def baca(p):
    return io.open(p, encoding="utf-8").read()

def tulis(p, s):
    io.open(p, "w", encoding="utf-8").write(s)

def ganti(s, lama, baru, nama, p):
    n = s.count(lama)
    assert n == 1, f"anchor {nama}: ditemukan {n}x (harus 1) di {p}"
    return s.replace(lama, baru)

# ============ 1) types.ts — field posterSumber ============
p = "src/lib/editor/types.ts"
s = baca(p)
s = ganti(s, '''  posterPrompt?: string;''',
'''  posterPrompt?: string;
  /** v1.2.18: DUA BOX PROMPT + ceklis default (permintaan pengguna) — "default" =
   * Box 1 (prompt DEFAULT terkunci POSTER_PROMPT_DEFAULT) dipakai; "baru" = Box 2
   * (teks posterPrompt pengguna) dipakai. undefined (pengguna lama) = kompatibel:
   * teks lama tetap dipakai, kosong → default terkunci. */
  posterSumber?: "default" | "baru";''', "types posterSumber", p)
tulis(p, s); print("types.ts ✓")

# ============ 2) covers.ts — helper sumberPosterAktif + promptPosterKustom ============
p = "src/lib/editor/covers.ts"
s = baca(p)
anchor = '''/** Rakit prompt final: prompt manual pengguna ATAU default + judul video, lalu'''
assert s.count(anchor) == 1
helper = '''/** v1.2.18: DUA BOX PROMPT + CEKLIS DEFAULT (permintaan pengguna) — Box 1 =
 * prompt DEFAULT terkunci (POSTER_PROMPT_DEFAULT); Box 2 = prompt baru pengguna
 * (disimpan di posterPrompt). Ceklis (posterSumber) menentukan box mana yang
 * jadi default saat render poster Hollywood (AI). Template jembatan Mivo tetap
 * TERKUNCI teks v1.0.61 — tidak tersentuh fitur ini. */
export function sumberPosterAktif(cover: { posterSumber?: "default" | "baru"; posterPrompt?: string }): "default" | "baru" {
  return cover.posterSumber ?? ((cover.posterPrompt ?? "").trim() ? "baru" : "default");
}

/** custom utk buildPosterPrompt sesuai ceklis: "default" → "" (jatuh ke default
 * terkunci); "baru" → teks Box 2. Pengguna lama tanpa setelan: teks lama tetap
 * dipakai (kompatibel penuh), kosong → default terkunci. */
export function promptPosterKustom(cover: { posterSumber?: "default" | "baru"; posterPrompt?: string }): string {
  return sumberPosterAktif(cover) === "baru" ? (cover.posterPrompt ?? "") : "";
}

'''
s = s.replace(anchor, helper + anchor)
tulis(p, s); print("covers.ts ✓")

# ============ 3) exporter.ts — pakai helper di 2 panggilan + label ============
p = "src/lib/editor/exporter.ts"
s = baca(p)
s = ganti(s, "buildPosterPrompt, drawCoverFrame", "buildPosterPrompt, promptPosterKustom, drawCoverFrame", "import exporter", p)
s = ganti(s, "const promptNf = buildPosterPrompt(st.cover.posterPrompt, title, textFreeNf);",
             "const promptNf = buildPosterPrompt(promptPosterKustom(st.cover), title, textFreeNf);", "call nf", p)
s = ganti(s, "const prompt = buildPosterPrompt(st.cover.posterPrompt, title, textFree);",
             "const prompt = buildPosterPrompt(promptPosterKustom(st.cover), title, textFree);", "call main", p)
s = ganti(s, '''    (c.posterPrompt ?? "").trim() ? "prompt" : "default",''',
             '''    promptPosterKustom(c).trim() ? "prompt" : "default",''', "label prompt/default", p)
tulis(p, s); print("exporter.ts ✓")

# ============ 4) store.ts — initial posterSumber ============
p = "src/lib/editor/store.ts"
s = baca(p)
s = ganti(s, 'posterPrompt: "", coverAIError: ""',
             'posterPrompt: "", posterSumber: undefined as "default" | "baru" | undefined, coverAIError: ""',
             "store cover", p)
tulis(p, s); print("store.ts ✓")

# ============ 5) CoverPanel.tsx + SimpleMode.tsx — UI 2 box ============
box1_tmpl = '''
{I1}<div className={`rounded-md border px-2 py-1.5 ${sumberPosterAktif(cover) === "default" ? "border-amber-500/60 bg-amber-500/[0.08]" : "border-white/10 bg-white/[0.03]"}`}>
{I2}<label className="flex cursor-pointer items-center gap-1.5">
{I3}<input type="checkbox" checked={sumberPosterAktif(cover) === "default"} onChange={() => useEditor.getState().setCover({ posterSumber: "default" })} className="h-3 w-3 shrink-0 accent-amber-500" aria-label="Ceklis Box 1 sebagai default" />
{I2}<span className="text-[11px] font-bold text-amber-300">BOX 1 — PROMPT DEFAULT (TERKUNCI)</span>
{I2}</label>
{I2}<textarea readOnly value={POSTER_PROMPT_DEFAULT} rows={4} className="mt-1 w-full resize-none rounded border border-white/5 bg-black/20 px-2 py-1.5 text-[11px] leading-relaxed text-gray-400" aria-label="Box 1: prompt default terkunci (tidak bisa diedit)" />
{I1}</div>'''

for p, header in [
    ("src/components/editor/panels/CoverPanel.tsx", '">PROMPT POSTER AI</div>'),
    ("src/components/editor/SimpleMode.tsx", '">Prompt Poster AI</div>'),
]:
    s = baca(p)
    # a) judul seksi
    m = re.search(r'(?m)^(\s*)<div className="text-\[11px\] font-bold uppercase tracking-wider text-gray-400' + re.escape(header), s)
    assert m, f"header tidak ketemu di {p}"
    indent = m.group(1)
    s = s.replace(m.group(0), m.group(0).replace(header, header.replace("</div>", " — 2 BOX, CEKLIS = DEFAULT</div>")))
    # b) sisipkan Box 1 tepat setelah baris header
    box1 = box1_tmpl.replace("{I1}", indent + "  ").replace("{I2}", indent + "    ").replace("{I3}", indent + "      ")
    s = s.replace(m.group(0), m.group(0) + "\n" + box1)
    # c) import helper
    s = ganti(s, "providerPosterMivo } from \"@/lib/editor/covers\";",
                 "providerPosterMivo, sumberPosterAktif } from \"@/lib/editor/covers\";", "import " + p, p)
    # d) textarea lama → Box 2
    s = ganti(s, "placeholder={POSTER_PROMPT_DEFAULT + ' dengan menggunakan judul video sebagai judul di poster'}",
                 'placeholder="Tulis prompt baru di sini, lalu CEKLIS BOX 2 di atas — contoh: buat poster untuk promosi film DARI GAMBAR INI dengan gambar orang sungguhan…"',
                 "placeholder box2 " + p, p)
    s = ganti(s, 'aria-label="Prompt poster AI"', 'aria-label="Box 2: prompt baru pengguna"', "aria box2 " + p, p)
    # e) status mengikuti ceklis
    s = ganti(s, "{cover.posterPrompt?.trim() ? (", "{sumberPosterAktif(cover) === \"baru\" ? (", "ternary " + p, p)
    s = ganti(s, "Prompt manual aktif.", "Box 2 (prompt baru) aktif.", "status baru " + p, p)
    s = ganti(s, ">Prompt default</b>", ">Box 1 (default terkunci) aktif</b>", "status default " + p, p)
    tulis(p, s); print(p.split("/")[-1] + " ✓")

print("SEMUA PATCH v1.2.18 MASUK ✓")
