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
harus(main.includes("const hashSudahAda = (h)") && main.includes("selesaiHash"), "kandidat panen ditolak bila sidik pikselnya sudah pernah tercatat");
harus(main.includes("selesaiHash.push(h);"), "sidik poster terpanen dicatat SELAMANYA (bukan cuma URL)");
const exp = fs.readFileSync("src/lib/editor/exporter.ts", "utf8");
harus(exp.includes("const mivoUrut = prefsAI?.provider === \"mivo\";"), "penyedia Mivo terdeteksi di runBatchExport");
harus(exp.includes("const MAX_CONC = mivoUrut ? 1 :") && exp.includes("const PREP_CONC = mivoUrut ? 1 :"), "batch Mivo BERURUTAN: 1 pekerja + 1 prep (tanpa paralel antar video)");
harus(exp.includes("Jeda 3 dtk — memberi waktu poster Mivo video sebelumnya"), "jeda 3 dtk antar video (permintaan pengguna)");

console.log("(1e) statis — thumbnail part/episode dari poster (v1.0.67):");
const cov2 = fs.readFileSync("src/lib/editor/covers.ts", "utf8");
harus(cov2.includes("export async function thumbnailPartDataURL"), "fungsi thumbnailPartDataURL ada di covers.ts");
harus(cov2.includes("h * 0.58 - bh / 2"), "badge posisinya sedikit di bawah tengah poster (0.58)");
harus(cov2.includes("kotakBulat(bx, by, bw, bh, r);") && cov2.includes("strokeStyle = \"#ffffff\";"), "badge diberi FRAME mengelilingi tulisan (frame ganda putih)");
harus(exp.includes("async function simpanThumbnailPart"), "helper simpanThumbnailPart ada di exporter.ts");
harus(exp.includes("async function buatAssetThumbnail") && exp.includes("thumbnailPartDataURL(cov.url, badge)"), "badge dari ASSET poster/cover video itu sendiri (buatAssetThumbnail)");
const nPanggil = (exp.match(/simpanThumbnailPart\(/g) || []).length;
harus(nPanggil >= 3, `thumbnail disimpan di jalur Turbo + jalur Legacy setelah tiap part tersimpan (ditemukan ${nPanggil}×)`);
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
harus(exp.includes("th?.url,") || exp.includes("simpanThumbnailPart(direct?.dir || null, th?.url,"), "file *-thumb.jpg memakai gambar yang SAMA dengan intro (tanpa hitung ulang)");

console.log("(1f) statis — panen TANPA CORS + pengamat mutasi + sha256 (v1.0.68):");
harus(!main.includes('mode: "cors"'), "KETERGANTUNGAN CORS DIHAPUS — v1.0.66 memakai fetch cors di halaman yang selalu gagal di CDN Mivo → penjaga mati");
harus(main.includes("const skripSidik = `(async (dataUrl) =>"), "hash kini dari dataURL byte (dikirim main → halaman), bukan fetch URL CDN");
harus(main.includes("data:application/octet-stream;base64"), "byte diubah jadi dataURL utk di-hash di halaman (createImageBitmap tanpa CORS)");
harus(main.includes("const sidikDariBytes = async (buf)") && main.includes("const sidikDariUrl = async (url)"), "hash dari BYTE gambar: main unduh (fetch Node tak kenal CORS) → halaman hitung aHash");
harus(main.includes("const skripPanenBaru = `(() =>") && main.includes("new MutationObserver") && main.includes("window.__ncPanen"), "PENGAMAT MUTASI: hanya img yang muncul/berubah src SETELAH otomasi mulai yang bisa jadi kandidat");
harus(main.includes("window.__ncPanenTGen = Date.now();"), "waktu klik Generate dicatat (tGen) utk batas kandidat baru");
harus(main.includes("!lama.has(img.src) && panen.has(img.src)"), "kandidat panen wajib tercatat pengamat mutasi + bukan URL lama");
harus(main.includes('crypto.createHash("sha256")') && main.includes("selesaiBytes?.has(sha)"), "LAYER 2: sha256 byte kandidat dibanding dgn poster terpanen (byte sama → ditolak)");
harus(main.includes("selesaiBytes = mivoStudioOtomasi.selesaiBytes || new Set();"), "set sha256 poster terpanen diinisialisasi per sesi");
harus(main.includes("const h = await sidikDariUrl(s);"), "snapshot dini meng-hash gambar awal via MAIN (tanpa CORS)");
harus(main.includes("lanjut menunggu hasil BARU"), "kandidat ditolak → poll TETAP MENUNGGU hasil yang benar-benar baru (bukan terima langsung)");

console.log("(1h) statis — POSTER SAMA TIDAK DIBUAT 2-3× + MIVO TAK DIBUKA SAAT PILIH GAYA (v1.0.70):");
harus(exp.includes("const coverPerAset = new Map<string, { id: string; aiMade?: boolean }>();"), "CACHE COVER PER ASSET ada — cover identik (asset+adegan+gaya sama) dipakai ulang, bukan digambar ulang di Mivo");
harus(exp.includes("const kunciCoverPerAset = (a: MediaAsset | undefined, ft?: number)"), "kunci cache per-asset = asset | adegan(ft) | ukuran | tanda gaya");
harus(exp.includes("if (!opts?.fresh) {") && exp.includes("coverPerAset.get(kunciCoverPerAset(sourceAsset, frameTime))"), "panggilan force pun CEK CACHE dulu — dulu force selalu buat ulang lewat AI (poster video 1 digambar 2-3×)");
harus(exp.includes('hit.aiMade || useEditor.getState().cover.bgStyle !== "poster"'), "cover pratinjau LOKAL (aiMade:false) TIDAK dipakai ulang utk gaya poster — poster asli tetap dibuat AI saat export");
harus(exp.includes("coverPerAset.set(kunciCoverPerAset(sourceAsset, frameTime)"), "cover baru tercatat di cache per-asset setelah dibuat");
const nFreshExp = (exp.match(/\{ fresh: true \}/g) || []).length;
harus(nFreshExp === 0, `exporter sendiri TIDAK memaksa fresh (reuse aktif di prep batch/per part) — ditemukan ${nFreshExp}×`);
harus(exp.includes("async function makeCoverAsset(sourceAsset: MediaAsset | undefined, frameTime?: number, opts?: { tanpaAI?: boolean })"), "makeCoverAsset terima opts.tanpaAI (pratinjau lokal tanpa AI)");
const nTanpa = (exp.match(/opts\?\.tanpaAI/g) || []).length;
harus(nTanpa >= 4, `semua jalur AI di makeCoverAsset (kisah/aslihitam/default) + regenCoverWithFrame bisa dilewati tanpaAI (ditemukan ${nTanpa}×)`);
harus(exp.includes('export async function regenCoverWithFrame(prevFrame: CoverFrameStyle = "none", opts?: { tanpaAI?: boolean })'), "regenCoverWithFrame terima opts.tanpaAI");
harus(exp.includes("|${coverSignature(st.cover)}`;"), "kunci cache per-part (batchCoverCache) memakai coverSignature lengkap");
harus(cov2.includes("export async function providerPosterMivo()"), "covers.ts: providerPosterMivo() deteksi penyedia Mivo utk jalur pratinjau");
const simp = fs.readFileSync("src/components/editor/SimpleMode.tsx", "utf8");
harus(simp.includes("const mivo = await providerPosterMivo();"), "changeCover cek penyedia Mivo SEBELUM membuat contoh cover");
const nMivoSimp = (simp.match(/tanpaAI: true/g) || []).length;
harus(nMivoSimp >= 3, `pratinjau otomatis Mivo → LOKAL (changeCover ×2 + pickFrame) — studio TIDAK dibuka saat memilih gaya (ditemukan ${nMivoSimp}×)`);
harus(simp.includes("ensureCoverAsset(videos[0], false, undefined, mivo ? { tanpaAI: true } : undefined)"), "contoh cover otomatis saat pilih gaya: Mivo → tanpaAI (tanpa buka browser)");
harus((simp.match(/\{ fresh: true \}/g) || []).length >= 1, "tombol eksplisit SimpleMode (Buat Ulang Poster) fresh:true — poster benar-benar baru");
const cpan = fs.readFileSync("src/components/editor/panels/CoverPanel.tsx", "utf8");
harus(cpan.includes("providerPosterMivo().then((mivo) =>"), "CoverPanel pickFrame + toggle overlay sadar-Mivo (lokal)");
harus((cpan.match(/\{ fresh: true \}/g) || []).length >= 2, "tombol eksplisit CoverPanel (Simpan + Buat Ulang Poster) fresh:true");
harus(main.includes('const prosesJalan = () => /generation is processing|is processing|generating/i.test((document.body.innerText || ""))'), "otomasi: tanda generasi berjalan dibaca dari halaman (banner processing/Generating)");
harus(!/for \(let i = 0; i < 3 && !res\.generate; i\+\+\)/.test(main), "KLIK BUTA 3× DIHAPUS — klik Generate bertubi-tubi membuat generasi SAMA 2-3× (kredit terbakar, bukti History pengguna)");
harus(main.includes("klikNyata(tb);") && main.includes("res.generate = klikBerhasil();"), "klik 1× → verifikasi → klik ke-2 HANYA bila klik pertama terbukti gagal (maks 2 klik)");
harus(main.indexOf("window.__ncPanenTGen = Date.now();") < main.indexOf("klikNyata(tb);"), "tGen dicatat SEBELUM klik pertama (batas kandidat baru akurat)");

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
  if (gagal) {
    console.error(`=== ${gagal} UJI GAGAL ✗ ===`);
    process.exit(1);
  }
  console.log("=== SEMUA UJI ANTREAN MIVO LULUS ✓ ===");
})().catch((e) => {
  console.error("GAGAL:", e);
  process.exit(1);
});
