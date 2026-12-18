# -*- coding: utf-8 -*-
# v1.2.12 — POSTER URUT UNTUK SEMUA PENYEDIA (pola Mivo QRIS)
# Permintaan pengguna: "Template AI" & "Poster Hollywood (AI) - CloudFlare"
# dibuat SATU PER SATU sesuai video yang sedang diproses — seperti Mivo.
# AKAR MASALAH (terdokumentasi sendiri di komentar v1.0.75):
#   penyedia non-Mivo: PREP_CONC 2-3 + gerbang DILEWATI (prep overlap) →
#   SEMUA poster dibuat duluan di awal batch + setCover GLOBAL saling menimpa
#   → poster video B terpasang di video A (poster tertukar).
# FIX: posterUrut = perluCover → PREP_CONC 1 + gerbang gateSisa utk SEMUA
# penyedia saat cover diperlukan; baca nilai balik ensureCoverAsset (bukan
# cover global) di jalur legacy; Mivo tetap punya ekstra (jeda 3 dtk, tunggu).
import io

p = "/home/z/my-project/src/lib/editor/exporter.ts"
s = io.open(p, encoding="utf-8").read()

# 1a) posterUrut = perluCover + mivoUrut turunan
lama = '''  const perluCover = pl.modeExport !== "mp3" && pl.showTitleScreen !== false;
  const mivoUrut = prefsAI?.provider === "mivo" && perluCover;
  if (mivoUrut) {'''
baru = '''  const perluCover = pl.modeExport !== "mp3" && pl.showTitleScreen !== false;
  // v1.2.12: POSTER URUT UNTUK SEMUA PENYEDIA (permintaan pengguna: "poster di
  // buat satu persatu saja sesuai dengan video yang lagi di proses" — pola Mivo
  // QRIS). Template AI & Poster Hollywood (CloudFlare) dulu prep 2-3 video
  // BERSAMAAN tanpa gerbang → SEMUA poster dibuat duluan di awal batch lalu
  // setCover GLOBAL saling menimpa → poster video B terpasang di video A.
  // Kini semua penyedia dgn cover: PREP_CONC 1 + gerbang gateSisa (pola Mivo).
  const posterUrut = perluCover;
  const mivoUrut = prefsAI?.provider === "mivo" && posterUrut;
  if (mivoUrut) {'''
assert s.count(lama) == 1, "anchor 1a mivoUrut"
s = s.replace(lama, baru)

# 1b) label utk posterUrut non-Mivo
lama = '''    });
  }
  // v1.1.0: label awal sesuai mode export & booster — pengguna langsung tahu'''
baru = '''    });
  } else if (posterUrut) {
    useEditor.getState().patchExportState({
      label: "Mode poster urut: poster tiap video dibuat SATU PER SATU sesuai video yang sedang diproses (pola Mivo) — poster tidak tertukar antar video...",
    });
  }
  // v1.1.0: label awal sesuai mode export & booster — pengguna langsung tahu'''
assert s.count(lama) == 1, "anchor 1b label"
s = s.replace(lama, baru)

# 2) PREP_CONC 1 utk semua penyedia dgn cover
lama = "      const PREP_CONC = mivoUrut ? 1 : BOOSTER ? Math.min(3, Math.max(1, jobs.length)) : Math.min(2, Math.max(1, jobs.length));"
baru = '''      // v1.2.12: posterUrut (SEMUA penyedia dgn cover — pola Mivo) → prep 1 per 1;
      // poster video berikutnya dibuat saat video sekarang hampir tuntas
      const PREP_CONC = posterUrut ? 1 : BOOSTER ? Math.min(3, Math.max(1, jobs.length)) : Math.min(2, Math.max(1, jobs.length));'''
assert s.count(lama) == 1, "anchor 2 PREP_CONC"
s = s.replace(lama, baru)

# 3) gerbang utk semua penyedia dgn cover
lama = '''      const gateSisa = mivoUrut ? Math.max(0, Math.round(Number(pl.gateSisa ?? 3))) : 0;
      const bolehPrepMivo = (vi: number): boolean => {
        if (!mivoUrut) return true; // penyedia lain: perilaku lama (prep overlap)'''
baru = '''      const gateSisa = posterUrut ? Math.max(0, Math.round(Number(pl.gateSisa ?? 3))) : 0;
      const bolehPrepPoster = (vi: number): boolean => {
        if (!posterUrut) return true; // tanpa cover: perilaku lama (prep overlap)'''
assert s.count(lama) == 1, "anchor 3 gerbang"
s = s.replace(lama, baru)

# 4) pompa: panggil bolehPrepPoster
lama = '''          // mulai prep film berikutnya — v1.0.75: DIJAGA GERBANG URUT MIVO
          // (bolehPrepMivo); v1.0.77: + pengecualian "tersisa ≤ gateSisa bagian"
          // + tombol manual (Stop menahan pekerjaan baru; film yang dilewati
          // tidak disiapkan sama sekali)
          while (prepRunning < PREP_CONC && prepNext < jobs.length && !stopReq && bolehPrepMivo(prepNext)) {'''
baru = '''          // mulai prep film berikutnya — v1.0.75: DIJAGA GERBANG URUT (Mivo);
          // v1.2.12: gerbang utk SEMUA penyedia dgn cover (bolehPrepPoster —
          // poster dibuat satu per satu sesuai video yang diproses);
          // v1.0.77: + pengecualian "tersisa ≤ gateSisa bagian"
          // + tombol manual (Stop menahan pekerjaan baru; film yang dilewati
          // tidak disiapkan sama sekali)
          while (prepRunning < PREP_CONC && prepNext < jobs.length && !stopReq && bolehPrepPoster(prepNext)) {'''
assert s.count(lama) == 1, "anchor 4 pompa"
s = s.replace(lama, baru)

# 5) jalur legacy: NILAI BALIK ensureCoverAsset — bukan cover global
lama = '''          let coverAssetId = job.coverAssetId;
          if (job.frameTimes) {
            await ensureCoverAsset(job.asset, true, job.frameTimes[i % job.frameTimes.length]);
            coverAssetId = useEditor.getState().cover.coverAssetId;
          }'''
baru = '''          let coverAssetId = job.coverAssetId;
          if (job.frameTimes) {
            // v1.2.12: pakai NILAI BALIK ensureCoverAsset (asset film INI) —
            // dulu baca cover GLOBAL yang bisa tertimpa poster video lain
            // (akar "poster tertukar" saat prep paralel)
            const covId = await ensureCoverAsset(job.asset, true, job.frameTimes[i % job.frameTimes.length]);
            if (covId) coverAssetId = covId;
          }'''
assert s.count(lama) == 1, "anchor 5 legacy"
s = s.replace(lama, baru)

io.open(p, "w", encoding="utf-8").write(s)
print("exporter.ts dipatch v1.2.12 ✓")

# ---------- suite lama: uji_antrean_mivo.js ----------
p2 = "/home/z/my-project/scripts/uji_antrean_mivo.js"
t = io.open(p2, encoding="utf-8").read()
ganti = [
    (
        'harus(exp.includes("const mivoUrut = prefsAI?.provider === \\"mivo\\" && perluCover;"), "penyedia Mivo terdeteksi di runBatchExport — gerbang hanya bila cover memang perlu dibuat (v1.0.77: tanpa cover → video berikutnya langsung diproses)");',
        'harus(exp.includes("const posterUrut = perluCover;") && exp.includes("const mivoUrut = prefsAI?.provider === \\"mivo\\" && posterUrut;"), "v1.2.12: posterUrut = perluCover (SEMUA penyedia dgn cover ikut pola urut) + mivoUrut turunan posterUrut");',
    ),
    (
        'harus(exp.includes("const PREP_CONC = mivoUrut ? 1 :"), "PREP antar-video tetap BERURUTAN saat Mivo (poster tidak tertukar antar video)");',
        'harus(exp.includes("const PREP_CONC = posterUrut ? 1 :"), "PREP antar-video BERURUTAN utk SEMUA penyedia dgn cover (v1.2.12 pola Mivo — poster tidak tertukar)");',
    ),
    (
        'harus(exp.includes("const filmTuntas = (vi: number): boolean =>") && exp.includes("const bolehPrepMivo = (vi: number): boolean =>"), "gerbang urut ada di penjadwal antrean (filmTuntas + bolehPrepMivo)");',
        'harus(exp.includes("const filmTuntas = (vi: number): boolean =>") && exp.includes("const bolehPrepPoster = (vi: number): boolean =>"), "gerbang urut ada di penjadwal antrean (filmTuntas + bolehPrepPoster — v1.2.12 semua penyedia)");',
    ),
    (
        'harus(exp.includes("while (prepRunning < PREP_CONC && prepNext < jobs.length && !stopReq && bolehPrepMivo(prepNext))"), "loop prep DIJAGA gerbang + Stop — prep film N+1 tertahan sampai film N hampir tuntas / dihentikan");',
        'harus(exp.includes("while (prepRunning < PREP_CONC && prepNext < jobs.length && !stopReq && bolehPrepPoster(prepNext))"), "loop prep DIJAGA gerbang + Stop — prep film N+1 tertahan sampai film N hampir tuntas / dihentikan");',
    ),
    (
        'harus(exp.includes("if (!mivoUrut) return true; // penyedia lain: perilaku lama (prep overlap)"), "gerbang hanya untuk penyedia Mivo — penyedia lain perilaku lama");',
        'harus(exp.includes("if (!posterUrut) return true; // tanpa cover: perilaku lama (prep overlap)"), "gerbang hanya bila cover diperlukan — tanpa cover (v1.0.77) perilaku lama");',
    ),
    (
        'harus(exp.includes("const gateSisa = mivoUrut ? Math.max(0, Math.round(Number(pl.gateSisa ?? 3))) : 0;"), "gerbang dibuka Lebih Awal: setelan gateSisa (bawaan 3 bagian terakhir)");',
        'harus(exp.includes("const gateSisa = posterUrut ? Math.max(0, Math.round(Number(pl.gateSisa ?? 3))) : 0;"), "gerbang dibuka Lebih Awal: setelan gateSisa (bawaan 3 bagian terakhir) — kini utk semua penyedia dgn cover");',
    ),
]
for lama, baru in ganti:
    assert t.count(lama) == 1, "suite needle: " + lama[:60]
    t = t.replace(lama, baru)
io.open(p2, "w", encoding="utf-8").write(t)
print("uji_antrean_mivo.js diperbarui ✓")
