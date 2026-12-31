// Uji v1.2.12 — POSTER URUT UNTUK SEMUA PENYEDIA (pola Mivo QRIS)
// Keluhan pengguna: "Template AI" & "Poster Hollywood (AI) - CloudFlare" membuat
// SELURUH poster di awal batch lalu poster tertukar antar video saat export&split.
// Permintaan: poster dibuat SATU PER SATU sesuai video yang sedang diproses (Mivo).
let jumlah = 0;
const harus = (ok, pesan) => {
  jumlah++;
  if (!ok) {
    console.error("✗ GAGAL: " + pesan);
    process.exit(1);
  }
};
const fs = require("fs");

const exp = fs.readFileSync(require("path").resolve(__dirname, "..", "src/lib/editor/exporter.ts"), "utf8");

console.log("(1) AKAR: penyedia non-Mivo dulu prep 2-3 video BERSAMAAN + gerbang DILEWATI (prep overlap) → semua poster dibuat duluan + setCover GLOBAL saling menimpa → poster tertukar:");
harus(exp.includes("const posterUrut = perluCover;"), "posterUrut = perluCover — SEMUA penyedia dgn cover ikut pola urut (bukan hanya Mivo)");
harus(exp.includes("const mivoUrut = prefsAI?.provider === \"mivo\" && posterUrut;"), "mivoUrut kini turunan posterUrut (ekstra Mivo tetap: jeda 3 dtk + tunggu poster)");
harus(exp.includes("Template AI & Poster Hollywood (CloudFlare) dulu prep 2-3 video") && exp.includes("setCover GLOBAL saling menimpa"), "komentar akar menyebut kedua menu + mekanisme tertukar (setCover global)");

console.log("(2) PREP satu per satu + gerbang utk semua penyedia dgn cover:");
harus(exp.includes("const PREP_CONC = posterUrut ? 1 :"), "PREP_CONC = 1 saat posterUrut — poster dibuat SATU PER SATU (pola Mivo)");
harus(exp.includes("const gateSisa = posterUrut ? Math.max(0, Math.round(Number(pl.gateSisa ?? 3))) : 0;"), "gerbang gateSisa aktif utk semua penyedia dgn cover");
harus(exp.includes("const bolehPrepPoster = (vi: number): boolean => {") && exp.includes("if (!posterUrut) return true; // tanpa cover: perilaku lama (prep overlap)"), "gerbang bolehPrepPoster — hanya dilewati bila TANPA cover (v1.0.77)");
harus(exp.includes("while (prepRunning < PREP_CONC && prepNext < jobs.length && !stopReq && bolehPrepPoster(prepNext))"), "pompa prep dijaga gerbang + Stop");
harus(!exp.includes("bolehPrepMivo"), "nama lama bolehPrepMivo hilang (diganti bolehPrepPoster)");

console.log("(3) cover per-film: NILAI BALIK ensureCoverAsset — bukan cover GLOBAL:");
harus(exp.includes("const covId = await ensureCoverAsset(job.asset, true, job.frameTimes[i % job.frameTimes.length]);") && exp.includes("if (covId) coverAssetId = covId;"), "jalur legacy frameTimes memakai nilai balik ensureCoverAsset (asset film INI)");
harus(!exp.includes("coverAssetId = useEditor.getState().cover.coverAssetId;"), "baca cover GLOBAL di jalur render batch HILANG (akar tertukar)");
harus(exp.includes("let coverAssetId = job.coverAssetId;"), "turbo path tetap dari job.coverAssetId (per film)");

console.log("(4) feed jujur + ekstra Mivo utuh:");
harus(exp.includes("Mode poster urut: poster tiap video dibuat SATU PER SATU sesuai video yang sedang diproses (pola Mivo) — poster tidak tertukar antar video..."), "label 'Mode poster urut' tampil utk penyedia non-Mivo");
harus(exp.includes('if (mivoUrut && useEditor.getState().cover.bgStyle === "poster")') && exp.includes("await tungguPosterAI(job, jid)"), "Mivo: tunggu poster benar-benar jadi (utuh)");
harus(exp.includes("if (mivoUrut && vi > 0)") && exp.includes("Jeda 3 dtk — memberi waktu poster Mivo video sebelumnya..."), "Mivo: jeda antar video 3 dtk (utuh)");
harus(exp.includes("v1.2.12: posterUrut (SEMUA penyedia dgn cover — pola Mivo) → prep 1 per 1"), "komentar PREP_CONC menjelaskan pola baru");

console.log("(5) simulasi URUT vs PARALEL — poster film N+1 tidak dibuat sebelum giliran (aturan persis runTurboQueue):");
const simulasikan = (pakaiGerbang, film = [2, 1, 2], gateSisa = 0) => {
  const jobParts = film;
  const segDone = film.map(() => new Set());
  const prepped = film.map(() => false);
  const mulaiPrep = [];
  const filmTuntas = (vi) => {
    const total = jobParts[vi];
    if (!total) return false;
    const d = segDone[vi];
    return !!d && d.size >= total;
  };
  const bolehPrepPoster = (vi) => {
    if (!pakaiGerbang) return true; // perilaku lama (prep overlap)
    for (let p = 0; p < vi; p++) {
      if (filmTuntas(p)) continue;
      const d = segDone[p];
      if (!d) return false;
      if (jobParts[p] - d.size > gateSisa) return false;
    }
    return true;
  };
  const PREP_CONC = pakaiGerbang ? 1 : 2, MAX_CONC = 3;
  let prepNext = 0, tick = 0;
  while (tick < 500 && segDone.some((d, vi) => d.size < jobParts[vi])) {
    tick++;
    // prep: pompa pakai WHILE seperti runTurboQueue (PREP_CONC slot per tick)
    let prepsTick = 0;
    while (prepsTick < PREP_CONC && prepNext < film.length && !prepped[prepNext] && bolehPrepPoster(prepNext)) {
      prepped[prepNext] = true;
      mulaiPrep.push({ vi: prepNext, tick });
      prepNext++;
      prepsTick++;
    }
    // segmen: pekerja menarik tugas dari film yang SUDAH prep (MAX_CONC paralel)
    let slots = MAX_CONC;
    while (slots > 0) {
      const vi = segDone.findIndex((d, k) => prepped[k] && d.size < jobParts[k]);
      if (vi < 0) break;
      segDone[vi].add(segDone[vi].size);
      slots--;
    }
  }
  return { prepped, mulaiPrep };
};
const urut = simulasikan(true);
const paralel = simulasikan(false);
harus(urut.prepped[0] && urut.prepped[1] && urut.prepped[2], "mode urut: SEMUA poster tetap dibuat (tidak ada yang tertinggal)");
harus(paralel.mulaiPrep[1].tick === 1, "mode paralel lama: poster video 2 dibuat di TICK PERTAMA bersama video 1 (semua poster dibuat di awal — perilaku yang dikeluhkan)");
harus(urut.mulaiPrep[0].tick === 1 && urut.mulaiPrep[1].tick === 2 && urut.mulaiPrep[2].tick === 3, "mode urut (gateSisa 0): poster video 2-3 baru dibuat SETELAH video sebelumnya tuntas — satu per satu sesuai giliran");
harus(paralel.mulaiPrep[2].tick < urut.mulaiPrep[2].tick, "kontras: mode urut menunda poster video berikutnya sampai gilirannya (paralel lama mengejar di awal)");

console.log(`\n=== ${jumlah} asersi: SEMUA LULUS ✓ ===`);
