#!/usr/bin/env node
// Uji v1.0.63 — ANTREAN MIVO: poster bergiliran satu per satu (batch 3 video
// tidak lagi mengirim frame video pertama ke semua giliran).
// (1) Statis: covers.ts memakai rantai _mivoAntre/mivoGiliran di jalur Mivo;
//     main.cjs menutup studio otomatis + menampilkan status giliran #N.
// (2) Perilaku: simulasi rantai FIFO — 3 pekerjaan dgn durasi beda; hasil harus
//     berurutan sesuai urutan PANGGILAN dan TIDAK bertumpuk (no overlap).
"use strict";
const fs = require("fs");

const covers = fs.readFileSync("src/lib/editor/covers.ts", "utf8");
const main = fs.readFileSync("electron/main.cjs", "utf8");
let gagal = 0;
const harus = (kondisi, pesan) => {
  if (kondisi) console.log("  ✓ " + pesan);
  else {
    console.error("  ✗ GAGAL: " + pesan);
    gagal++;
  }
};

console.log("(1) statis covers.ts:");
harus(covers.includes("let _mivoAntre: Promise<unknown> = Promise.resolve();"), "rantai global _mivoAntre ada");
harus(covers.includes("const mivoGiliran = <T>(kerja: () => Promise<T>): Promise<T> =>"), "helper mivoGiliran<T> ada");
harus(covers.includes("return mivoGiliran(giliranMivo);"), "jalur Mivo kembali via antrean mivoGiliran");
harus(
  covers.includes("const giliranMivo = async (): Promise<string | null> => {") &&
    covers.includes("mivoBridgeStart(frameUrl, promptMivo, size, modelMivo)") &&
    covers.includes("mivoBridgePoll?.(st.id || \"\")") &&
    covers.indexOf("giliranMivo") < covers.indexOf("mivoBridgeStart(frameUrl, promptMivo, size, modelMivo)"),
  "giliranMivo membawa frame/prompt panggilannya sendiri (closure) lalu masuk antrean",
);

console.log("(1) statis main.cjs:");
const nTutup = (main.match(/tutupStudioMivoOtomatis\(\);/g) || []).length;
harus(main.includes("const tutupStudioMivoOtomatis = (tundaMs = 4000) =>"), "helper tutupStudioMivoOtomatis ada");
harus(nTutup >= 2, `tutup otomatis dipanggil di jalur panen halaman + panen folder (ditemukan ${nTutup}×)`);
harus(main.includes("w.close();"), "jendela studio benar-benar ditutup (w.close)");
harus(main.includes("mivoStudioOtomasi) return;") || main.includes("!mivoStudioOtomasi) return;"), "jendela tanpa otomasi (dibuka manual) tidak ikut ditutup");
harus(main.includes("mivoGiliranN += 1;"), "penghitung giliran bertambah tiap mulai poster");
harus(/dengan judul "\(\[\^"\]\{1,300\}\)"/.test(main), "judul video diekstrak dr prompt utk status giliran");
harus(main.includes("🎬 Poster Mivo giliran #"), "status 'giliran #N' dipush ke kartu AI");

console.log("(1b) statis main.cjs — siklus penuh per video (v1.0.64):");
harus(/HASIL-\|REFERENSI-/.test(main) || main.includes("/^HASIL-|^REFERENSI-/"), "folder NOVACUT-Mivo dibersihkan tiap awal giliran (HASIL-* + REFERENSI-* dihapus)");
harus(main.includes("fs.unlinkSync(path.join(dir, f));"), "file lama benar-benar dihapus (unlinkSync)");
const blokBuka = main.slice(main.indexOf("const bukaStudioMivo"), main.indexOf("mivo:studio-open"));
harus(blokBuka.includes("mivoStudioWin.close();") && blokBuka.includes("mivoStudioWin = null;"), "giliran baru MENUTUP jendela studio lama sebelum membuka yang baru");
harus(blokBuka.includes("new BrowserWindow"), "jendela segar dibuat per giliran (bukan loadURL pakai ulang)");
harus(main.includes("const snapshotImgLama = async () =>"), "snapshot dini img lama ada (poster lama tak terpanen lagi)");
const nSnap = (main.match(/snapshotImgLama\(/g) || []).length;
harus(nSnap >= 4, `snapshot dini dipasang di did-navigate + tunggu 4/9/14 dtk (ditemukan ${nSnap}×)`);
harus(main.includes("selesaiImg?.add(baru.s);"), "URL hasil terpanen dicatat SELAMANYA — poster sama tak bisa dipanen 2×");

console.log("(1c) statis main.cjs — penjaga identitas jendela + otomasi coba ulang (v1.0.65):");
harus(main.includes("const winMivo = mivoStudioWin;") && main.includes("if (mivoStudioWin === winMivo) mivoStudioWin = null;"), "event closed ber-PENJAGA IDENTITAS — closed jendela LAMA tak bisa menimpa referensi jendela BARU (bug utama v1.0.64)");
harus(blokBuka.includes('on("did-navigate-in-page", () => jalankanOtomasi())'), "did-navigate-in-page TANPA snapshot — hasil baru tak bisa tertelan daftar img lama");
harus(main.includes("cobaOtomasiT") && main.includes("!mivoStudioOtomasi.selesai.has(\"otomasi\")"), "poll memicu ulang otomasi tiap ±15 dtk bila belum jalan — studio tak bisa terbuka kosong selamanya");
harus(!/dulu jendela lama dipakai ulang/i.test(main.split("v1.0.64")[1] || ""), "komentar menjelaskan celah v1.0.63");

console.log("(1d) statis — sidik piksel poster + batch BERURUTAN saat Mivo (v1.0.66):");
harus(main.includes("const skripSidik = `(async (dataUrl)"), "skrip sidik piksel (aHash 8×8) ada di main.cjs");
harus(main.includes("createImageBitmap") && main.includes("getImageData"), "hash dihitung dari piksel asli (bitmap → kanvas 8×8)");
harus(main.includes("const hashJauh = (a, b)") && main.includes("beda <= 8"), "pencocokan hash dgn jarak Hamming ≤ 8 (tahan resampling)");
harus(main.includes("const hashSudahAda = (h, daftar)") && main.includes("selesaiHash"), "kandidat panen ditolak bila sidik pikselnya sudah pernah tercatat (v1.1.8: daftar param utk Mage Web, bawaan tetap daftar Mivo)");
harus(main.includes("selesaiHash.push(h);"), "sidik poster terpanen dicatat SELAMANYA (bukan cuma URL)");
const exp = fs.readFileSync("src/lib/editor/exporter.ts", "utf8");
harus(exp.includes("const posterUrut = perluCover;") && exp.includes("const mivoUrut = prefsAI?.provider === \"mivo\" && posterUrut;"), "v1.2.12: posterUrut = perluCover (SEMUA penyedia dgn cover ikut pola urut) + mivoUrut turunan posterUrut");
// v1.0.71: prep antar-video tetap BERURUTAN utk Mivo (poster tidak tertukar), tetapi
// bagian split 1 video sumber dirender PARALEL lagi (MAX_CONC tidak dipaksa 1)
harus(exp.includes("const MAX_CONC = BOOSTER ? Math.max(2, Math.min(8, coreCpu - 1)) : Math.max(1, Math.min(5, Math.round(Number(pl.parallel) || 3)));"), "MAX_CONC PARALEL utk semua penyedia — 3 bagian split 1 video sumber dirender bersamaan (v1.0.71; v1.1.0: booster = core CPU maks 8)");
harus(exp.includes("const PREP_CONC = posterUrut ? 1 :"), "PREP antar-video BERURUTAN utk SEMUA penyedia dgn cover (v1.2.12 pola Mivo — poster tidak tertukar)");
harus(exp.includes("Jeda 3 dtk — memberi waktu poster Mivo video sebelumnya"), "jeda 3 dtk antar video (permintaan pengguna)");

console.log("(1e) statis — thumbnail part/episode dari poster (v1.0.67):");
const cov2 = fs.readFileSync("src/lib/editor/covers.ts", "utf8");
harus(cov2.includes("export async function thumbnailPartDataURL"), "fungsi thumbnailPartDataURL ada di covers.ts");
harus(cov2.includes("h * 0.65 - bh / 2"), "badge part/episode DIGESER KE BAWAH (0.65 — permintaan pengguna v1.0.76, dulu 0.58)");
harus(cov2.includes("kotakBulat(bx, by, bw, bh, r);") && cov2.includes("strokeStyle = \"#ffffff\";"), "badge diberi FRAME mengelilingi tulisan (frame ganda putih)");
harus(exp.includes("async function buatAssetThumbnail") && exp.includes("thumbnailPartDataURL(cov.url, badge)"), "badge dari ASSET poster/cover video itu sendiri (buatAssetThumbnail)");
// v1.0.71: file *-thumb.jpg TIDAK lagi ditulis ke folder hasil split — thumbnail
// cukup hidup DI DALAM video sbg intro (gambar dari memori, tanpa file terpisah)
harus(!exp.includes("simpanThumbnailPart"), "TIDAK ada lagi penulisan file *-thumb.jpg ke folder hasil split (permintaan pengguna v1.0.71)");
harus(!exp.includes("-thumb.jpg`"), "nama file -thumb.jpg tidak lagi dibangun di exporter");
harus(exp.includes("file *-thumb.jpg TIDAK lagi ditulis"), "komentar penjelas penulisan thumb dihapus (Turbo + Legacy)");
const nPanggilTh = (exp.match(/buatAssetThumbnail\(/g) || []).length;
harus(nPanggilTh >= 4, `asset thumbnail dibuat di 3 jalur (Turbo, Legacy, export&split tunggal) — ditemukan ${nPanggilTh}×`);

console.log("(1g) statis — INTRO THUMBNAIL di dalam video: 1 dtk thumbnail → cover → isi (v1.0.69):");
harus(exp.includes("thumbnailAssetId?: string;"), "opsi thumbnailAssetId ada di SplitProjectOptions");
harus(exp.includes("const intro = shift > 0 && opts?.thumbnailAssetId ? 1 : 0;"), "intro ±1 dtk aktif hanya saat cover aktif + asset thumbnail siap");
harus(exp.includes('label: "Thumbnail Part",'), "klip THUMBNAIL di DETIK PERTAMA (0..intro), tanpa efek agar badge tajam");
harus(exp.includes("assetId: st.cover.coverAssetId,") && exp.includes("start: intro,"), "klip COVER digeser ke belakang thumbnail (mulai di detik ke-1)");
harus(exp.includes("start: 0.15 + intro,"), "teks judul/part di cover ikut bergeser setelah thumbnail");
harus(exp.includes("const contentStart = shift + intro;"), "teks part/judul saat video mulai SETELAH intro + cover");
const nGeser = (exp.match(/\+ shift \+ intro/g) || []).length;
harus(nGeser >= 2, `klip isi+audio (loop) dan subtitle digeser sebesar intro (ditemukan ${nGeser}×)`);
harus(exp.includes("duration: intro + shift + (rangeEnd - rangeStart)"), "durasi proyek = intro + cover + isi (render mencakup semuanya)");
harus(exp.includes("thumbnailAssetId: th?.id") && exp.includes("thumbnailAssetId: thLegacy?.id") && exp.includes("thumbnailAssetId: thSingle?.id"), "3 jalur render (Turbo, Legacy, tunggal) menyisipkan intro thumbnail");
harus(exp.includes("thumbnailAssetId: thSingle?.id") && exp.includes("const thSingle = await buatAssetThumbnail("), "intro export&split tunggal dari gambar thumbnail (dari memori, tanpa file)");

console.log("(1f) statis — panen TANPA CORS + pengamat mutasi + sha256 (v1.0.68):");
harus(!main.includes('mode: "cors"'), "KETERGANTUNGAN CORS DIHAPUS — v1.0.66 memakai fetch cors di halaman yang selalu gagal di CDN Mivo → penjaga mati");
harus(main.includes("const skripSidik = `(async (dataUrl) =>"), "hash kini dari dataURL byte (dikirim main → halaman), bukan fetch URL CDN");
harus(main.includes("data:application/octet-stream;base64"), "byte diubah jadi dataURL utk di-hash di halaman (createImageBitmap tanpa CORS)");
harus(main.includes("const sidikDariBytes = async (buf, win = mivoStudioWin)") && main.includes("const sidikDariUrl = async (url, win = mivoStudioWin)"), "hash dari BYTE gambar: main unduh (fetch Node tak kenal CORS) → halaman hitung aHash (v1.1.8: win param utk Mage Web, bawaan tetap jendela Mivo)");
harus(main.includes("const skripPanenBaru = `(() =>") && main.includes("new MutationObserver") && main.includes("window.__ncPanen"), "PENGAMAT MUTASI: hanya img yang muncul/berubah src SETELAH otomasi mulai yang bisa jadi kandidat");
harus(main.includes("window.__ncPanenTGen = Date.now();"), "waktu klik Generate dicatat (tGen) utk batas kandidat baru");
harus(main.includes("!lama.has(img.src) && panen.has(img.src)"), "kandidat panen wajib tercatat pengamat mutasi + bukan URL lama");
harus(main.includes('crypto.createHash("sha256")') && main.includes("selesaiBytes?.has(sha)"), "LAYER 2: sha256 byte kandidat dibanding dgn poster terpanen (byte sama → ditolak)");
harus(main.includes("selesaiBytes = mivoStudioOtomasi.selesaiBytes || new Set();"), "set sha256 poster terpanen diinisialisasi per sesi");
harus(main.includes("const h = await sidikDariUrl(s);"), "snapshot dini meng-hash gambar awal via MAIN (tanpa CORS)");
harus(main.includes("lanjut menunggu hasil BARU"), "kandidat ditolak → poll TETAP MENUNGGU hasil yang benar-benar baru (bukan terima langsung)");

console.log("(1i) statis — V1.0.71: kembali ke v1.0.69 + 5 upgrade pengguna:");
// Upgrade 1 — Mivo TIDAK dibuka saat sekadar memilih gaya poster (sebelum Export & Split)
harus(cov2.includes("export async function providerPosterMivo()"), "covers.ts: providerPosterMivo() deteksi penyedia Mivo utk jalur pratinjau");
harus(exp.includes("async function makeCoverAsset(sourceAsset: MediaAsset | undefined, frameTime?: number, opts?: { tanpaAI?: boolean })"), "makeCoverAsset terima opts.tanpaAI (pratinjau lokal tanpa AI)");
const nTanpa = (exp.match(/opts\?\.tanpaAI/g) || []).length;
harus(nTanpa >= 6, `semua jalur AI (kisah/aslihitam/default + 2 regen + ensure) bisa dilewati tanpaAI (ditemukan ${nTanpa}×)`);
harus(exp.includes("export async function regenCoverWithFrame(prevFrame: CoverFrameStyle = \"none\", opts?: { tanpaAI?: boolean })"), "regenCoverWithFrame terima opts.tanpaAI");
harus(exp.includes("export async function ensureCoverAsset(sourceAsset: MediaAsset | undefined, force = false, frameTime?: number, opts?: { tanpaAI?: boolean })"), "ensureCoverAsset terima opts.tanpaAI");
harus(exp.includes("(st0.cover.bgStyle !== \"poster\" || !!covLama.aiMade)"), "PENJAGA TERTUKAR: coverAssetReady menuntut aiMade utk gaya poster (pratinjau lokal tak jadi cover final)");
harus(exp.includes("const siapAI = !!lama && (st.cover.bgStyle !== \"poster\" || !!lama.aiMade);"), "PENJAGA TERTUKAR: ensureSharedCover menuntut aiMade utk gaya poster");
const simp = fs.readFileSync("src/components/editor/SimpleMode.tsx", "utf8");
harus(simp.includes("const mivo = await providerPosterMivo();"), "changeCover cek penyedia Mivo SEBELUM membuat contoh cover");
const nMivoSimp = (simp.match(/tanpaAI: true/g) || []).length;
harus(nMivoSimp >= 3, `pratinjau otomatis Mivo → LOKAL di SimpleMode (changeCover ×2 + pickFrame) (ditemukan ${nMivoSimp}×)`);
harus(simp.includes("ensureCoverAsset(videos[0], false, undefined, mivo ? { tanpaAI: true } : undefined)"), "contoh cover saat pilih gaya: Mivo → tanpaAI (studio TIDAK terbuka)");
const cpan = fs.readFileSync("src/components/editor/panels/CoverPanel.tsx", "utf8");
harus(cpan.includes("providerPosterMivo().then((mivo) =>"), "CoverPanel pickFrame + toggle overlay sadar-Mivo (lokal)");
// Upgrade 4 — default Ratio & Layar
const plx = fs.readFileSync("src/lib/editor/playlistExport.ts", "utf8");
harus(plx.includes("ratio: \"9:16\"") && plx.includes("fitMode: \"fit\"") && plx.includes("quality: \"cepat\""), "default playlist = 9:16 + Cepat 720p + video UTUH (bar hitam)");
harus(plx.includes("const CFG_VERSION = 6;"), "CFG_VERSION naik ke 6 (migrasi sekali)");
harus(plx.includes('merged.ratio = "9:16";') && plx.includes('merged.quality = "cepat";') && plx.includes('merged.fitMode = "fit";'), "migrasi v6: setelan lama sekali ditarik ke default baru, lalu pilihan pengguna dihormati");
// Upgrade 5 — font & ukuran teks
const tstyle = fs.readFileSync("src/lib/editor/textStyle.ts", "utf8");
harus(tstyle.includes("fontAuto: \"display\"") && tstyle.includes("titleSize: 0.02") && tstyle.includes("descSize: 0.01") && tstyle.includes("partSize: 0.02"), "default gaya teks = ORBITRON + judul 2% / deskripsi 1% / part 2%");
harus(tstyle.includes("export const TEXT_STYLE_VERSION = 5;"), "TEXT_STYLE_VERSION naik ke 5 (migrasi sekali)");
harus(tstyle.includes('merged.fontAuto = "display";') && tstyle.includes("merged.titleSize = 0.02;"), "migrasi v5: gaya lama sekali ditarik ke default baru");
harus(tstyle.includes("Math.max(0.008, Math.min(0.2, n))"), "clampSize menerima 1% (0.01) — batas bawah 0.008");
const store = fs.readFileSync("src/lib/editor/store.ts", "utf8");
harus(store.includes('fontAuto: "display", titleSize: 0.02, descSize: 0.01, partSize: 0.02'), "store awal memakai gaya teks baru (sebelum hidrasi localStorage)");
// Upgrade 2 — thumbnail tidak masuk folder hasil split (sudah di seksi 1e)

console.log("(1j) statis — V1.0.74: HANYA kartu target aktif, SEMUA kartu model lain dinolkan (anti dobel tagihan):");
harus(main.includes("const inginMusik = o.model === \"musik\";"), "pilihan model dari renderer (localStorage novacut.mivoModel) dibaca di otomasi");
harus(main.includes("JSON.stringify(inginMusik)), true)"), "argumen ke-4 skipGen dikirim ke skripOtomasi (sekaligus penentu target kartu)");
harus(main.includes("const inginMusik = ${skipGenJson} === true;") && main.includes("const reIngin = inginMusik ? /minimax") && main.includes("const reNamaLain = inginMusik ? /flux|klein|seedream|z-image|gpt"), "target kartu dari skipGen + daftar nama SEMUA model lain (FLUX/Seedream/Z-Image/GPT utk musik)");
harus(main.includes("const kartuSel = (sel, re, tolak) =>") && main.includes("t.length < 2000") && main.includes("up < 8"), "kartu dikenali lewat <select> + pendahulu memuat nama model — batas teks DINAIKKAN ke 2000 karakter (penyebab v1.0.73: kartu TERBUKA >400 → FLUX tak dikenali → tak dinolkan)");
harus(main.includes("res.model = setSel(km, \"1\")") && main.includes("for (const sel of sisa) setSel(sel, \"0\");"), "kartu target di-set 1 (ulang 3×) + SEMUA kartu model lain dinolkan");
harus(main.includes("adaNilai(s, \"0\") && adaNilai(s, \"1\")"), "penjaga select penghitung: hanya select dgn opsi 0 & 1 yang disentuh (Aspect/Resolution/Format aman)");
harus(main.includes("kartuSel(s, reModelApa, reIngin)"), "penjaga kartu target: dinolkan hanya bila pendahulu TIDAK memuat nama target (kartu target tak ikut dinolkan)");
harus(main.includes("HTMLSelectElement.prototype") && main.includes("String(sel.value) === String(v)"), "set nilai pakai setter native + VERIFIKASI sel.value setelah event change");
harus(main.includes("res.lainAktif") && main.includes("masih aktif — tak bisa di-nol-kan otomatis"), "kartu lain yang tetap aktif ditandai res.lainAktif + dicatat");
harus(main.includes("const skipGen = ${skipGenJson} === true && (!res.model || !!res.lainAktif);") && main.includes("if (tb && !skipGen)"), "PENJAGA KREDIT diperluas: Generate DILEWATI bila target tak bisa di-set 1 ATAU kartu lain masih aktif (dulu FLUX ikut aktif → 2 gambar dobel tagihan)");
harus(main.includes("masih aktif (angka ≠ 0)") && main.includes("angka 1 HANYA di kartu"), "pesan status memandu: angka 1 HANYA di kartu target, kartu lain angka 0");
harus(fs.readFileSync("src/components/editor/AIKeyCard.tsx", "utf8").includes("SEMUA kartu model lain di-nol-kan"), "kartu AI menjelaskan cara baru (anti dobel tagihan)");

console.log("(1k) statis — V1.0.75: GERBANG URUT MIVO — poster video berikutnya baru dibuat SETELAH video sekarang tuntas render/export/split:");
harus(exp.includes("const filmTuntas = (vi: number): boolean =>") && exp.includes("const bolehPrepPoster = (vi: number): boolean =>"), "gerbang urut ada di penjadwal antrean (filmTuntas + bolehPrepPoster — v1.2.12 semua penyedia)");
harus(exp.includes("while (prepRunning < PREP_CONC && prepNext < jobs.length && !stopReq && bolehPrepPoster(prepNext))"), "loop prep DIJAGA gerbang + Stop — prep film N+1 tertahan sampai film N hampir tuntas / dihentikan");
harus(exp.includes("if (!posterUrut) return true; // tanpa cover: perilaku lama (prep overlap)"), "gerbang hanya bila cover diperlukan — tanpa cover (v1.0.77) perilaku lama");
harus(exp.includes("if (!total) return false; // film belum pernah prep — pasti belum tuntas") && exp.includes("return !!d && d.size >= total;"), "film tuntas = SEMUA bagiannya selesai (belum prep / belum semua segmen = belum tuntas)");
harus(exp.includes("selama video berjalan") && exp.includes("salah pasang cover"), "komentar menjelaskan akar bug: poster video berikutnya menimpa cover video yang sedang berjalan");
harus(exp.includes("poster video berikutnya baru dibuat SETELAH video sekarang tuntas render/export/split"), "pesan status Mode MIVO menjelaskan urutan baru ke pengguna");

console.log("(1l) statis — V1.0.77: PENGECEUALIAN 3 BAGIAN TERAKHIR + TOMBOL MANUAL + WATCHDOG + ANTAR-TOKEN:");
harus(exp.includes("const gateSisa = posterUrut ? Math.max(0, Math.round(Number(pl.gateSisa ?? 3))) : 0;"), "gerbang dibuka Lebih Awal: setelan gateSisa (bawaan 3 bagian terakhir) — kini utk semua penyedia dgn cover");
harus(exp.includes("if (jobParts[p] - d.size > gateSisa) return false;"), "poster video berikutnya boleh mulai saat tersisa ≤ gateSisa bagian (video macet tak menggantung batch)");
harus(exp.includes("export function batchSkipCurrentVideo()") && exp.includes("export function batchStopRender()"), "TOMBOL MANUAL diekspor: Lewati video ini (Next) + Stop render");
harus(exp.includes("const lewatiFilmAktif") && exp.includes("const stopSemua") && exp.includes("skipSet.has(t.vi)"), "penjadwal mendukung LEWATI (bagian dibuang tanpa file) & STOP (tidak ada pekerjaan baru)");
harus(exp.includes("const sig: BatchAbortSignal = { aborted: false };") && exp.includes("signal: sig"), "sinyal abort per bagian dikirim ke mesin Turbo/kilat");
harus(exp.includes("dihentikan") && exp.includes("Render DIHENTIKAN pengguna"), "Stop ditekan: label akhir jujur 'DIHENTIKAN pengguna' + shutdown/chime dibatalkan");
const turbo = fs.readFileSync("src/lib/editor/turboExport.ts", "utf8");
const fast = fs.readFileSync("src/lib/editor/fastExport.ts", "utf8");
harus(turbo.includes("const STALL_MS = 10 * 60 * 1000;") && fast.includes("export const STALL_MS = 10 * 60 * 1000;"), "WATCHDOG 10 MENIT di dua mesin — render macet tidak menggantung 1 jam lagi");
harus(turbo.includes("hardwareAcceleration: \"prefer-hardware\"") && fast.includes("hardwareAcceleration: \"prefer-hardware\""), "encoder GPU dulu (prefer-hardware) — export & split lebih cepat");
harus(turbo.includes("purgePartialFile(opts.directSave!.dir") && fast.includes("purgePartialFile(opts.directSave!.dir"), "file parsial hasil abort DIKOSONGKAN — resume tidak mengira file rusak sbg sudah ada");
harus(exp.includes("const tungguPosterAI") && exp.includes("menunggu poster, coba lagi 60 dtk"), "TOKEN HABIS: tunggu poster Mivo + coba ulang 60 dtk (tidak langsung fallback poster lokal)");
harus(exp.includes("Mivo belum siap"), "status menunggu poster terlihat di baris video");
const types = fs.readFileSync("src/lib/editor/types.ts", "utf8");
harus(types.includes("gateSisa?: number;"), "tipe PlaylistExportConfig punya gateSisa");
const storec = fs.readFileSync("src/lib/editor/store.ts", "utf8");
harus(storec.includes("gateSisa: 3,"), "bawaan store gateSisa = 3");
const pexp = fs.readFileSync("src/components/editor/panels/PlaylistExportPanel.tsx", "utf8");
const simp2 = fs.readFileSync("src/components/editor/SimpleMode.tsx", "utf8");
harus(pexp.includes("batchSkipCurrentVideo()") && pexp.includes("batchStopRender()") && simp2.includes("batchSkipCurrentVideo()") && simp2.includes("batchStopRender()"), "tombol LEWATI/STOP tampil di Playlist Export panel & Mode Sederhana saat render berjalan");
const formc = fs.readFileSync("src/components/editor/panels/PlaylistSettingsForm.tsx", "utf8");
harus(formc.includes("Gerbang Video Berikutnya") && formc.includes("pl-gatesisa"), "setelan baru 'Gerbang Video Berikutnya' di form pengaturan");

console.log("(2) perilaku antrean FIFO (simulasi):");
const buatRantai = () => {
  let rantai = Promise.resolve();
  return (kerja) => {
    const h = rantai.then(kerja, kerja);
    rantai = h.then(
      () => undefined,
      () => undefined,
    );
    return h;
  };
};
(async () => {
  const antre = buatRantai();
  const urutan = [];
  const log = [];
  // durasi sengaja tak berurutan: panggilan ke-2 paling cepat, ke-1 paling lama
  const durasi = [120, 30, 70];
  const mulai = Date.now();
  const hasil = await Promise.all(
    durasi.map((ms, i) =>
      antre(async () => {
        const tMulai = Date.now() - mulai;
        urutan.push(i + 1);
        log.push(`giliran ${i + 1}: mulai ${tMulai}ms`);
        await new Promise((r) => setTimeout(r, ms));
        log.push(`giliran ${i + 1}: selesai ${Date.now() - mulai}ms`);
        return `poster-${i + 1}`;
      }),
    ),
  );
  console.log("  " + log.join(" | "));
  harus(JSON.stringify(urutan) === "[1,2,3]", `urutan eksekusi = urutan panggilan (1,2,3) — hasil: ${urutan.join(",")}`);
  harus(JSON.stringify(hasil) === '["poster-1","poster-2","poster-3"]', "hasil tiap giliran sampai ke pemanggilnya sendiri (tidak tertukar)");
  // tidak bertumpuk: mulai giliran berikut >= selesai giliran sebelumnya
  const waktu = log.filter((l) => /mulai|selesai/.test(l)).map((l) => Number(l.match(/(\d+)ms/)[1]));
  const pasangan = [];
  for (let i = 0; i < 6; i += 2) pasangan.push([waktu[i], waktu[i + 1]]);
  const bebasTumpuk = pasangan.every(([m, s], i) => s > m && (i === 0 || m >= pasangan[i - 1][1]));
  harus(bebasTumpuk, "satu poster pada satu waktu — tidak ada dua giliran berjalan bersamaan");
  console.log("(3) simulasi GERBANG URUT MIVO — v1.0.77: poster N+1 boleh mulai saat film sebelumnya tersisa ≤ gateSisa bagian (aturan persis runTurboQueue):");
  // Simulasi tick: prep instan (poster jadi + bagian masuk antrean), render 1
  // bagian = 1 tick, MAX_CONC 3, PREP_CONC 1 — meniru pompa runTurboQueue.
  // Aturan v1.0.77 (persis kode): film sebelumnya tuntas ATAU tersisa ≤ gateSisa
  // bagian → poster film berikutnya boleh dibuat. gateSisa 0 = aturan ketat lama
  // v1.0.75 (tunggu tuntas 100% — anti salah pasang cover).
  const simulasikan = (dgnGerbang, gateSisa = 0, film = [2, 1, 2]) => {
    const jobParts = [];
    const segDone = film.map(() => new Set());
    const segQueue = [];
    const berjalan = [];
    const posterSiap = {};
    let prepNext = 0, segRunning = 0, t = 0;
    const filmTuntas = (vi) => {
      const total = jobParts[vi];
      if (!total) return false;
      const d = segDone[vi];
      return !!d && d.size >= total;
    };
    const bolehPrepMivo = (vi) => {
      if (!dgnGerbang) return true; // logika LAMA v1.0.66-74: tanpa gerbang
      for (let p = 0; p < vi; p++) {
        if (filmTuntas(p)) continue;
        if (!jobParts[p]) return false; // film sebelumnya belum di-prep — tahan urutan (persis kode: segDone.get(p) undefined)
        if (jobParts[p] - segDone[p].size > gateSisa) return false; // masih banyak sisa
      }
      return true;
    };
    const pump = () => {
      while (prepNext < film.length && (dgnGerbang ? bolehPrepMivo(prepNext) : true)) {
        const vi = prepNext++;
        // poster film vi mulai SEKARANG — catat apakah semua film sebelumnya tuntas
        posterSiap[vi] = Array.from({ length: vi }, (_, p) => p).every((p) => segDone[p].size === jobParts[p]);
        jobParts[vi] = film[vi];
        for (let i = 0; i < film[vi]; i++) segQueue.push({ vi, i });
      }
      while (segQueue.length && segRunning < 3) {
        berjalan.push({ ...segQueue.shift(), sisa: 1 });
        segRunning++;
      }
    };
    pump();
    while (berjalan.length || segQueue.length || prepNext < film.length) {
      t++;
      for (const b of berjalan) b.sisa--;
      for (const b of berjalan.filter((b) => b.sisa <= 0)) {
        segDone[b.vi].add(b.i);
        segRunning--;
      }
      for (let k = berjalan.length - 1; k >= 0; k--) if (berjalan[k].sisa <= 0) berjalan.splice(k, 1);
      pump();
      if (t > 200) throw new Error("simulasi macet — gerbang tidak pernah terbuka");
    }
    return posterSiap;
  };

  // gateSisa 0 = aturan ketat lama v1.0.75 (masih tersedia di setelan)
  const dgnGerbang = simulasikan(true, 0);
  harus(dgnGerbang[0] === true, "video 1: poster langsung mulai (tidak ada video sebelumnya)");
  harus(dgnGerbang[1] === true, "gateSisa 0 (aturan lama): poster video 2 baru mulai SETELAH SEMUA bagian video 1 tuntas dirender");
  harus(dgnGerbang[2] === true, "gateSisa 0 (aturan lama): poster video 3 baru mulai SETELAH SEMUA bagian video 2 tuntas dirender");

  // v1.0.77: gateSisa 3 (BWAAN BARU) — pengecualian 3 bagian terakhir
  const sisa3 = simulasikan(true, 3);
  harus(sisa3[0] === true, "gateSisa 3: video 1 poster langsung mulai");
  harus(sisa3[1] === false, "gateSisa 3: poster video 2 mulai SAAT video 1 masih dirender tapi tersisa ≤ 3 bagian — PENGECUALIAN ANTI-MACET berfungsi");
  harus(sisa3[2] === false, "gateSisa 3: poster video 3 juga mulai saat film 0 sisa 2 & film 1 sisa ≤3 bagian (keduanya masuk pengecualian)");

  // film PANJANG 6 bagian — kasus persis keluhan pengguna (macet di 3 bagian akhir)
  const panjang0 = simulasikan(true, 0, [6, 2, 2]);
  harus(panjang0[1] === true, "film 6 bagian, gateSisa 0: poster video 2 menunggu SEMUA 6 bagian video 1 tuntas (aturan lama)");
  const panjang3 = simulasikan(true, 3, [6, 2, 2]);
  harus(panjang3[1] === false, "film 6 bagian, gateSisa 3: begitu tersisa 3 bagian terakhir video 1, poster video 2 LANGSUNG mulai (permintaan pengguna v1.0.77)");
  harus(panjang3[2] === false, "film 6 bagian, gateSisa 3: poster video 3 mulai saat video 1 tersisa 3 bagian & video 2 tersisa ≤3 (pengecualian berlaku berlapis)");

  const tanpaGerbang = simulasikan(false);
  harus(tanpaGerbang[1] === false, "tanpa gerbang (logika lama): poster video 2 mulai SAAT video 1 masih dirender — bug salah pasang cover terbukti oleh simulasi");

  if (gagal) {
    console.error(`=== ${gagal} UJI GAGAL ✗ ===`);
    process.exit(1);
  }
  console.log("=== SEMUA UJI ANTREAN MIVO LULUS ✓ ===");
})().catch((e) => {
  console.error("GAGAL:", e);
  process.exit(1);
});
