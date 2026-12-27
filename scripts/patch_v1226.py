# -*- coding: utf-8 -*-
# v1.2.26 — BOX 1 PROMPT DEFAULT KINI BISA DIEDIT & TERSIMPAN (lanjutan keluhan
# pengguna tentang menu "cover otomatis didepan — poster hollywood (AI) — Mivo"):
# dulu (v1.2.18) Box 1 readOnly TERKUNCI → teks default tidak pernah bisa
# diganti pengguna. Kini: Box 1 terikat cover.posterPromptDefault (bawaan =
# POSTER_PROMPT_DEFAULT pabrik), edit langsung tersimpan ke localStorage
# novacut.posterPromptDefault (pola yang sama dgn novacut.mivoModel), tombol
# "pulihkan bawaan", dimuat saat komponen siap, dan KEDUA jalur render poster
# (exporter nf + utama) memakai isi Box 1 via buildPosterPrompt(..., def).
# Catatan jujur: teks default BARU yang diminta pengguna TIDAK tersedia di
# konteks — mekanisme edit-langsung ini membuat pengguna bisa menempel teksnya
# sendiri di Box 1 (tersimpan otomatis) tanpa menunggu rilis baru.
import io

def baca(p): return io.open(p, encoding="utf-8").read()
def tulis(p, s): io.open(p, "w", encoding="utf-8").write(s)
def ganti(s, lama, baru, nama, p, jumlah=1):
    n = s.count(lama)
    assert n == jumlah, f"anchor {nama}: {n}x (harus {jumlah}) di {p}"
    return s.replace(lama, baru)

# ================= types.ts =================
P = "src/lib/editor/types.ts"
s = baca(P)
s = ganti(s, '''  posterPrompt?: string;
  /** v1.2.18: DUA BOX PROMPT + ceklis default (permintaan pengguna) — "default" =
   * Box 1 (prompt DEFAULT terkunci POSTER_PROMPT_DEFAULT) dipakai; "baru" = Box 2
   * (teks posterPrompt pengguna) dipakai. undefined (pengguna lama) = kompatibel:
   * teks lama tetap dipakai, kosong → default terkunci. */''',
'''  posterPrompt?: string;
  /** v1.2.26: isi BOX 1 — prompt default yang KINI BISA DIEDIT & tersimpan
   * (dulu readOnly terkunci). undefined = pakai POSTER_PROMPT_DEFAULT bawaan. */
  posterPromptDefault?: string;
  /** v1.2.18: DUA BOX PROMPT + ceklis default (permintaan pengguna) — "default" =
   * Box 1 (prompt DEFAULT — sejak v1.2.26 bisa diedit, lihat posterPromptDefault)
   * dipakai; "baru" = Box 2 (teks posterPrompt pengguna) dipakai. undefined
   * (pengguna lama) = kompatibel: teks lama tetap dipakai, kosong → default. */''', "types", P)
tulis(P, s); print("types.ts ✓")

# ================= covers.ts =================
P = "src/lib/editor/covers.ts"
s = baca(P)
s = ganti(s, '''export function promptPosterKustom(cover: { posterSumber?: "default" | "baru"; posterPrompt?: string }): string {
  return sumberPosterAktif(cover) === "baru" ? (cover.posterPrompt ?? "") : "";
}''',
'''export function promptPosterKustom(cover: { posterSumber?: "default" | "baru"; posterPrompt?: string }): string {
  return sumberPosterAktif(cover) === "baru" ? (cover.posterPrompt ?? "") : "";
}

/** v1.2.26: isi BOX 1 aktif — teks default yang KINI BISA DIEDIT pengguna
 * (cover.posterPromptDefault, tersimpan di localStorage novacut.posterPromptDefault);
 * kosong/undefined → POSTER_PROMPT_DEFAULT bawaan pabrik. */
export function posterDefaultAktif(cover: { posterPromptDefault?: string }): string {
  return (cover.posterPromptDefault ?? "").trim() || POSTER_PROMPT_DEFAULT;
}

const KUNCI_PROMPT_DEFAULT = "novacut.posterPromptDefault";
/** v1.2.26: simpan isi Box 1 (pola localStorage yang sama dgn novacut.mivoModel). */
export function simpanPromptDefault(teks: string): void {
  try {
    localStorage.setItem(KUNCI_PROMPT_DEFAULT, teks);
  } catch {
    /* penyimpanan tidak tersedia — teks tetap hidup di store sesi ini */
  }
}
/** v1.2.26: muat isi Box 1 tersimpan; undefined = belum pernah diedit. */
export function muatPromptDefaultTersimpan(): string | undefined {
  try {
    const v = localStorage.getItem(KUNCI_PROMPT_DEFAULT);
    return v === null ? undefined : v;
  } catch {
    return undefined;
  }
}''', "helpers", P)
s = ganti(s, '''export function buildPosterPrompt(custom: string | undefined, title: string, textFree = false): string {
  const judul = bersihkanJudul((title || "").trim());
  const dasar = (custom || "").trim() || POSTER_PROMPT_DEFAULT;''',
'''export function buildPosterPrompt(custom: string | undefined, title: string, textFree = false, def?: string): string {
  const judul = bersihkanJudul((title || "").trim());
  // v1.2.26: def = isi Box 1 yang bisa diedit (posterDefaultAktif); kosong → bawaan pabrik
  const dasar = (custom || "").trim() || (def ?? "").trim() || POSTER_PROMPT_DEFAULT;''', "buildPosterPrompt", P)
tulis(P, s); print("covers.ts ✓")

# ================= exporter.ts =================
P = "src/lib/editor/exporter.ts"
s = baca(P)
s = ganti(s, "buildPosterPrompt, promptPosterKustom, drawCoverFrame",
             "buildPosterPrompt, promptPosterKustom, posterDefaultAktif, drawCoverFrame", "import", P)
s = ganti(s, "buildPosterPrompt(promptPosterKustom(st.cover), title, textFreeNf)",
             "buildPosterPrompt(promptPosterKustom(st.cover), title, textFreeNf, posterDefaultAktif(st.cover))", "panggil nf", P)
s = ganti(s, "buildPosterPrompt(promptPosterKustom(st.cover), title, textFree)",
             "buildPosterPrompt(promptPosterKustom(st.cover), title, textFree, posterDefaultAktif(st.cover))", "panggil utama", P)
tulis(P, s); print("exporter.ts ✓")

# ================= store.ts =================
P = "src/lib/editor/store.ts"
s = baca(P)
s = ganti(s, 'posterSumber: undefined as "default" | "baru" | undefined, coverAIError: "" }',
             'posterSumber: undefined as "default" | "baru" | undefined, posterPromptDefault: undefined as string | undefined, coverAIError: "" }', "store initial", P)
tulis(P, s); print("store.ts ✓")

# ================= CoverPanel.tsx =================
P = "src/components/editor/panels/CoverPanel.tsx"
s = baca(P)
s = ganti(s, "plainCoverDataURL, POSTER_PROMPT_DEFAULT, posterTimeRange,",
             "muatPromptDefaultTersimpan, plainCoverDataURL, POSTER_PROMPT_DEFAULT, posterTimeRange, simpanPromptDefault,", "import", P)
s = ganti(s, '''export function CoverPanel() {''',
'''export function CoverPanel() {
  // v1.2.26: isi Box 1 dimuat dari localStorage (atau bawaan pabrik) sekali saat panel siap
  useEffect(() => {
    if (useEditor.getState().cover.posterPromptDefault === undefined) {
      const tersimpan = muatPromptDefaultTersimpan();
      useEditor.getState().setCover({ posterPromptDefault: tersimpan ?? POSTER_PROMPT_DEFAULT });
    }
  }, []);''', "seed effect", P)
s = ganti(s, '''                    <div className={`rounded-md border px-2 py-1.5 ${sumberPosterAktif(cover) === "default" ? "border-amber-500/60 bg-amber-500/[0.08]" : "border-white/10 bg-white/[0.03]"}`}>
                      <label className="flex cursor-pointer items-center gap-1.5">
                        <input type="checkbox" checked={sumberPosterAktif(cover) === "default"} onChange={() => useEditor.getState().setCover({ posterSumber: "default" })} className="h-3 w-3 shrink-0 accent-amber-500" aria-label="Ceklis Box 1 sebagai default" />
                      <span className="text-[11px] font-bold text-amber-300">BOX 1 — PROMPT DEFAULT (TERKUNCI)</span>
                      </label>
                      <textarea readOnly value={POSTER_PROMPT_DEFAULT} rows={4} className="mt-1 w-full resize-none rounded border border-white/5 bg-black/20 px-2 py-1.5 text-[11px] leading-relaxed text-gray-400" aria-label="Box 1: prompt default terkunci (tidak bisa diedit)" />
                    </div>''',
'''                    <div className={`rounded-md border px-2 py-1.5 ${sumberPosterAktif(cover) === "default" ? "border-amber-500/60 bg-amber-500/[0.08]" : "border-white/10 bg-white/[0.03]"}`}>
                      <div className="flex items-center gap-1.5">
                        <label className="flex flex-1 cursor-pointer items-center gap-1.5">
                          <input type="checkbox" checked={sumberPosterAktif(cover) === "default"} onChange={() => useEditor.getState().setCover({ posterSumber: "default" })} className="h-3 w-3 shrink-0 accent-amber-500" aria-label="Ceklis Box 1 sebagai default" />
                          <span className="text-[11px] font-bold text-amber-300">BOX 1 — PROMPT DEFAULT (BISA DIEDIT)</span>
                        </label>
                        <button type="button" className="shrink-0 text-[10px] font-semibold text-gray-500 underline hover:text-amber-300" onClick={() => { useEditor.getState().setCover({ posterPromptDefault: POSTER_PROMPT_DEFAULT }); simpanPromptDefault(POSTER_PROMPT_DEFAULT); }} aria-label="Pulihkan prompt default bawaan">pulihkan bawaan</button>
                      </div>
                      <textarea value={cover.posterPromptDefault ?? POSTER_PROMPT_DEFAULT} onChange={(e) => { useEditor.getState().setCover({ posterPromptDefault: e.target.value }); simpanPromptDefault(e.target.value); }} rows={4} className="mt-1 w-full resize-none rounded-md border border-white/10 bg-white/[0.04] px-2 py-1.5 text-[11px] leading-relaxed text-gray-200 focus:border-amber-500/50 focus:outline-none" aria-label="Box 1: prompt default (bisa diedit & tersimpan)" />
                    </div>''', "box1 CoverPanel", P)
s = ganti(s, '<b className="text-amber-400/90">Box 1 (default terkunci) aktif</b> — poster Hollywood modern sinematik, judul video ditulis AI di poster.',
             '<b className="text-amber-400/90">Box 1 (prompt default) aktif</b> — teks Box 1 bisa langsung diedit &amp; tersimpan; poster Hollywood modern sinematik, judul video ditulis AI di poster.', "footer CoverPanel", P)
tulis(P, s); print("CoverPanel.tsx ✓")

# ================= SimpleMode.tsx =================
P = "src/components/editor/SimpleMode.tsx"
s = baca(P)
s = ganti(s, 'providerPosterMivo, sumberPosterAktif } from "@/lib/editor/covers";',
             'muatPromptDefaultTersimpan, providerPosterMivo, simpanPromptDefault, sumberPosterAktif } from "@/lib/editor/covers";', "import", P)
s = ganti(s, '''export function SimpleMode() {''',
'''export function SimpleMode() {
  // v1.2.26: isi Box 1 dimuat dari localStorage (atau bawaan pabrik) sekali saat wizard siap
  useEffect(() => {
    if (useEditor.getState().cover.posterPromptDefault === undefined) {
      const tersimpan = muatPromptDefaultTersimpan();
      useEditor.getState().setCover({ posterPromptDefault: tersimpan ?? POSTER_PROMPT_DEFAULT });
    }
  }, []);''', "seed effect", P)
s = ganti(s, '''                            <div className={`rounded-md border px-2 py-1.5 ${sumberPosterAktif(cover) === "default" ? "border-amber-500/60 bg-amber-500/[0.08]" : "border-white/10 bg-white/[0.03]"}`}>
                              <label className="flex cursor-pointer items-center gap-1.5">
                                <input type="checkbox" checked={sumberPosterAktif(cover) === "default"} onChange={() => useEditor.getState().setCover({ posterSumber: "default" })} className="h-3 w-3 shrink-0 accent-amber-500" aria-label="Ceklis Box 1 sebagai default" />
                              <span className="text-[11px] font-bold text-amber-300">BOX 1 — PROMPT DEFAULT (TERKUNCI)</span>
                              </label>
                              <textarea readOnly value={POSTER_PROMPT_DEFAULT} rows={4} className="mt-1 w-full resize-none rounded border border-white/5 bg-black/20 px-2 py-1.5 text-[11px] leading-relaxed text-gray-400" aria-label="Box 1: prompt default terkunci (tidak bisa diedit)" />
                            </div>''',
'''                            <div className={`rounded-md border px-2 py-1.5 ${sumberPosterAktif(cover) === "default" ? "border-amber-500/60 bg-amber-500/[0.08]" : "border-white/10 bg-white/[0.03]"}`}>
                              <div className="flex items-center gap-1.5">
                                <label className="flex flex-1 cursor-pointer items-center gap-1.5">
                                  <input type="checkbox" checked={sumberPosterAktif(cover) === "default"} onChange={() => useEditor.getState().setCover({ posterSumber: "default" })} className="h-3 w-3 shrink-0 accent-amber-500" aria-label="Ceklis Box 1 sebagai default" />
                                  <span className="text-[11px] font-bold text-amber-300">BOX 1 — PROMPT DEFAULT (BISA DIEDIT)</span>
                                </label>
                                <button type="button" className="shrink-0 text-[10px] font-semibold text-gray-500 underline hover:text-amber-300" onClick={() => { useEditor.getState().setCover({ posterPromptDefault: POSTER_PROMPT_DEFAULT }); simpanPromptDefault(POSTER_PROMPT_DEFAULT); }} aria-label="Pulihkan prompt default bawaan">pulihkan bawaan</button>
                              </div>
                              <textarea value={cover.posterPromptDefault ?? POSTER_PROMPT_DEFAULT} onChange={(e) => { useEditor.getState().setCover({ posterPromptDefault: e.target.value }); simpanPromptDefault(e.target.value); }} rows={4} className="mt-1 w-full resize-none rounded-md border border-white/10 bg-white/[0.04] px-2 py-1.5 text-[11px] leading-relaxed text-gray-200 focus:border-amber-500/50 focus:outline-none" aria-label="Box 1: prompt default (bisa diedit & tersimpan)" />
                            </div>''', "box1 SimpleMode", P)
s = ganti(s, '<b className="text-amber-400/90">Box 1 (default terkunci) aktif</b> — poster Hollywood modern sinematik, judul video ditulis AI di poster.',
             '<b className="text-amber-400/90">Box 1 (prompt default) aktif</b> — teks Box 1 bisa langsung diedit &amp; tersimpan; poster Hollywood modern sinematik, judul video ditulis AI di poster.', "footer SimpleMode", P)
tulis(P, s); print("SimpleMode.tsx ✓")
print("PATCH v1.2.26 MASUK ✓")
