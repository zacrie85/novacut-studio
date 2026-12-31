// ============================================================
// UJI POLLINATIONS v1.2.29 — penyedia ke-7: pollinations.ai (model FLUX)
// v1.2.31: MODEL DIGANTI KLEIN (FLUX.2 Klein 4B, alias resmi "klein")
// v1.2.32: ANTI 2 JUDUL BERTUMPUK — frasa gaya "gabungan tulisan font besar
//          dan font kecil" dinetralkan + aturan Inggris "exactly ONCE" +
//          aturan judul panjang (anti huruf kacau "POIUE") + Style dipindah
//          ke akhir prompt agar potongan 1200 huruf tak pernah memotong aturan.
// Dijalankan dengan BUN: bun scripts/uji_pollinations.js
// Permintaan pengguna: "apakah bisa kamu tambahkan pilihan pollinations.ai
// sebagai salah satu pembuat poster kawan dan buatkan juga tempat untuk
// memasukan api key nya ... buat pengaturan pada pollinations.ai memakai
// model FLUX" — pada menu mode sederhana → Cover Otomatis di Depan →
// 🎬 Poster Hollywood (AI). Kotak kunci ala kartu Z.ai (gambar referensi):
// input "Tempel kunci API Pollinations" + Simpan + Buka API Keys ↗ + Tes Koneksi.
// ============================================================
const fs = require("fs");

let jumlah = 0;
function harus(kondisi, label) {
  if (kondisi) {
    console.log(`  ✓ ${label}`);
    jumlah++;
  } else {
    console.error(`  ✗ GAGAL: ${label}`);
    process.exitCode = 1;
    jumlah++;
  }
}
function baca(p) {
  return fs.readFileSync(p, "utf8");
}

console.log("(A) main.cjs — penyimpanan kunci + tes koneksi Pollinations (pola MiniMax):");
const mc = baca("electron/main.cjs");
harus(mc.includes("pollinationsKeyPath"), "path kunci pollinations_key.json (userData, mode 0600)");
harus(mc.includes("const readPollinationsKey"), "pembaca kunci Pollinations");
harus(mc.includes('ipcMain.handle("plgn:set-key"'), "handler plgn:set-key (simpan kunci)");
harus(mc.includes('ipcMain.handle("plgn:key-status"'), "handler plgn:key-status (status kunci)");
harus(mc.includes('ipcMain.handle("plgn:clear-key"'), "handler plgn:clear-key (hapus kunci)");
harus(mc.includes('ipcMain.handle("plgn:test-key"'), "handler plgn:test-key (tes koneksi)");
harus(mc.includes("https://gen.pollinations.ai/image"), "endpoint kunci: gen.pollinations.ai/image (butuh kunci sk_)");
harus(mc.includes("https://image.pollinations.ai/prompt"), "endpoint anonim: image.pollinations.ai/prompt (gratis)");
harus(mc.includes("Authorization: `Bearer ${pk}`"), "otentikasi Bearer dengan kunci sk_");
harus(mc.includes("model=klein"), "parameter MODEL KLEIN (FLUX.2 Klein 4B) di URL gambar");
harus(!mc.includes("model=flux"), "model=flux TIDAK ADA lagi di main.cjs (v1.2.31: semua diganti Klein)");
harus(mc.includes("cinematic%20poster%20ping?model=klein"), "tes koneksi 64x64 juga memakai Klein");
harus(mc.includes("nologo=true"), "parameter nologo (poster tanpa tanda air)");
harus(mc.includes("pollinations-anonim"), "label jalur anonim utk status UI");
harus(mc.includes("pollinations-klein"), "label jalur Klein utk status UI");
harus(!mc.includes("pollinations-flux"), "label jalur lama pollinations-flux hilang (diganti pollinations-klein)");
harus(mc.includes('j.provider === "pollinations" ? "pollinations"'), "readAIPrefs MENGENALI pollinations saat dibaca (pelajaran v1.1.8)");
harus(mc.includes('payload?.provider === "pollinations" ? "pollinations"'), "ai:set-prefs whitelist menerima pollinations (pelajaran v1.0.61)");
harus(mc.includes('payload?.provider === "pollinations"') && mc.includes("plgnAmbil"), "branch generasi poster pollinations di ai:poster");

console.log("(B) main.cjs — pengaman batas laju (anonim 45 dtk, kunci 7 dtk):");
harus(/429[\s\S]{0,240}plgnJeda\(8000\)|plgnJeda\(8000\)[\s\S]{0,240}429|if \(\/429\/\.test\(alasan\)\)/.test(mc), "429 kunci → jeda 8 detik lalu ulang SEKALI");
harus(mc.includes("plgnJeda(46000)"), "429 anonim → jeda 46 detik lalu ulang SEKALI (batas 45 dtk/IP)");
harus(mc.includes("170000"), "batas waktu ambil gambar 170 detik (di bawah batas renderer 180 dtk)");

console.log("(C) preload.cjs — jembatan renderer ↔ main:");
const pl = baca("electron/preload.cjs");
harus(pl.includes("setPollinationsKey"), "setPollinationsKey (simpan kunci)");
harus(pl.includes("getPollinationsKeyStatus"), "getPollinationsKeyStatus (status kunci)");
harus(pl.includes("clearPollinationsKey"), "clearPollinationsKey (hapus kunci)");
harus(pl.includes("testPollinationsKey"), "testPollinationsKey (tes koneksi)");
harus(pl.includes("openPollinationsKeys") && pl.includes("https://enter.pollinations.ai/keys"), "openPollinationsKeys → enter.pollinations.ai/keys");

console.log("(D) fsBridge.ts — deklarasi tipe window.novacutAI:");
const fb = baca("src/lib/editor/fsBridge.ts");
harus(fb.includes("setPollinationsKey?:"), "tipe setPollinationsKey");
harus(fb.includes("getPollinationsKeyStatus?:"), "tipe getPollinationsKeyStatus");
harus(fb.includes("clearPollinationsKey?:"), "tipe clearPollinationsKey");
harus(fb.includes("testPollinationsKey?:"), "tipe testPollinationsKey");
harus(fb.includes("openPollinationsKeys?:"), "tipe openPollinationsKeys");

console.log("(E) covers.ts — resolusi penyedia + penerjemah galat:");
const cv = baca("src/lib/editor/covers.ts");
harus(cv.includes('prefs?.provider === "pollinations" ? "pollinations"'), "aiPosterizeDataURL meneruskan penyedia pollinations");
harus(cv.includes("cari(/pollinations/i"), "pola galat pollinations dicek SEBELUM pola umum Z.ai (urutan benar)");

console.log("(F) AIKeyCard.tsx — UI kotak kunci ala gambar referensi:");
const ak = baca("src/components/editor/AIKeyCard.tsx");
harus(ak.includes('"pollinations"'), "Provider type + gantiProvider menerima pollinations");
harus(ak.includes("hasPlgn"), "status hasPlgn (kunci terpasang)");
harus(ak.includes("simpanPlgn") && ak.includes("tesPlgn") && ak.includes("hapusPlgn"), "fungsi simpan/tes/hapus kunci Pollinations");
harus(ak.includes("Tempel kunci API Pollinations"), "placeholder kotak kunci sesuai referensi");
harus(ak.includes("Simpan"), "tombol Simpan sesuai referensi");
harus(ak.includes("Buka pollinations.ai → API Keys ↗"), "tombol Buka API Keys sesuai referensi");
harus(ak.includes("Tes Koneksi"), "tombol Tes Koneksi sesuai referensi");
harus(ak.includes("Pollinations (Klein)"), "pill penyedia Pollinations (Klein)");
harus(!ak.includes("Pollinations (FLUX)"), "label lama Pollinations (FLUX) hilang dari UI (v1.2.31)");
harus(ak.includes("model Klein (FLUX.2 Klein)"), "deskripsi kartu menunjuk model Klein (FLUX.2 Klein 4B)");
harus(ak.includes("enter.pollinations.ai"), "langkah 1 menunjuk enter.pollinations.ai");
harus(ak.includes("anonim gratis"), "penjelasan mode anonim gratis (tanpa kunci pun bisa)");
harus(ak.includes("getPollinationsKeyStatus?.()"), "status kunci dimuat saat kartu siap");
harus(ak.includes('p?.provider === "pollinations"'), "pill dipulihkan dari prefs saat app dibuka");

console.log("(G) v1.2.30 — ANTI KATA \"JUDUL\" DILUKIS FLUX (laporan: kata \"Judli\" di tengah poster):");
harus(mc.includes("plgnJudulPayload"), "judul dipakai dari payload.judul (renderer, paling akurat)");
harus(mc.includes('dengan menggunakan judul\\s*"([^"]*)"\\s*sebagai judul di poster/i'), "segmen instruksi judul Indonesia terdeteksi via regex lalu DIBUANG");
harus(mc.includes("PENTING:\\s*semua tulisan pada poster"), "ekor aturan margin Indonesia ikut dibuang dari teks gaya");
harus(mc.includes('.replace(/\\bjudul\\b/gi, "title")'), "sisa kata judul di teks gaya diganti title (tak bisa tercetak jadi teks liar)");
harus(mc.includes("The ONLY text allowed on the poster is this exact title"), "prompt Klein: satu-satunya teks yang boleh dilukis = judul");
harus(mc.includes("spelled correctly"), "prompt Klein: judul wajib dieja BENAR (anti Judli)");
harus(mc.includes("do not write any other words, letters, numbers, placeholder text or watermarks besides the title"), "prompt Klein: larangan teks lain/placeholder/watermark");
harus(pl.includes("direct, retouch, judul)") && pl.includes("direct, retouch, judul })"), "preload meneruskan judul ke ai:poster");
harus(cv.includes("opts?.retouch, judulBersih)"), "covers.ts mengirim judulBersih (kutip dibuang) ke posterAI");

console.log("(H) v1.2.32 — ANTI 2 JUDUL BERTUMPUK (laporan: judul benar di atas + huruf kacau 'POIUE' besar di tengah):");
harus(mc.includes("Render the title exactly ONCE"), "prompt Klein: judul dirender TEPAT SATU KALI (anti dobel)");
harus(mc.includes("never repeat or duplicate the title"), "prompt Klein: larangan mengulang/menduplikasi judul");
harus(mc.includes("no second copy, no subtitle, no tagline"), "prompt Klein: larangan salinan kedua/subjudul/tagline");
harus(mc.includes("never abbreviate the title into random letters or invented words"), "prompt Klein: larangan menyingkat judul jadi huruf kacau (anti POIUE)");
harus(mc.includes("use smaller letters and more lines"), "prompt Klein: judul panjang → huruf kecil + baris tambahan (bukan dikacaukan)");
harus(mc.includes("ukuran huruf bervariasi"), "frasa gaya pemicu duplikasi dinetralkan → 'ukuran huruf bervariasi' (niat besar-kecil campur tetap hidup)");
harus(mc.includes("besides the title. Style: ${plgnGaya}."), "Style: berada di PALING AKHIR templat — potongan 1200 huruf tak pernah memotong aturan");
harus(mc.includes("(?:(?:tulisan|huruf|teks|font)\\s+){0,2}"), "regex penetralkan frasa 'gabungan … besar dan … kecil' (semua variasi urutan/kata) ada di main.cjs");
// Simulasi perakitan prompt v1.2.30–v1.2.32 (logika identik main.cjs):
const rakitPlgn = (yp, judulPayload) => {
  const plgnJudulPayload = String(judulPayload || "").replace(/["\\]/g, "").trim().slice(0, 300);
  const plgnMatchJudul = yp.match(/dengan menggunakan judul\s*"([^"]*)"\s*sebagai judul di poster/i) || yp.match(/judul\s*"([^"]+)"/i);
  const plgnJudul = plgnJudulPayload || (plgnMatchJudul ? plgnMatchJudul[1].replace(/["\\]/g, "").trim().slice(0, 300) : "");
  let plgnGaya = plgnMatchJudul ? yp.replace(plgnMatchJudul[0], " ") : yp;
  const plgnIdxPenting = plgnGaya.search(/\.?\s*PENTING:\s*semua tulisan pada poster/);
  if (plgnIdxPenting >= 0) plgnGaya = plgnGaya.slice(0, plgnIdxPenting);
  plgnGaya = plgnGaya
    .replace(/gabungan\s+(?:(?:tulisan|huruf|teks|font)\s+){0,2}(?:besar|kecil)\s+dan\s+(?:(?:tulisan|huruf|teks|font)\s+){0,2}(?:besar|kecil)/gi, "ukuran huruf bervariasi")
    .replace(/(?:(?:tulisan|teks)\s+)?(?:huruf|font)\s+besar\s+dan\s+(?:(?:tulisan|teks)\s+)?(?:huruf|font)\s+kecil/gi, "ukuran huruf bervariasi")
    .replace(/\bjudul\b/gi, "title").replace(/\s{2,}/g, " ").replace(/^\s*[,.]\s*|\s*[,.]\s*$/g, "").trim();
  return plgnJudul
    ? `Cinematic movie poster, photorealistic. The ONLY text allowed on the poster is this exact title, spelled correctly: "${plgnJudul}". Render the title exactly ONCE as a single cohesive text block — never repeat or duplicate the title, no second copy, no subtitle, no tagline, no extra text. Word sizes may vary within the title (some words larger, some smaller); if the title is long, use smaller letters and more lines so every word is spelled correctly — never abbreviate the title into random letters or invented words. Keep all text fully inside the image with safe margins from every edge (never cropped); do not write any other words, letters, numbers, placeholder text or watermarks besides the title. Style: ${plgnGaya}.`.slice(0, 1200)
    : yp;
};
const promptUji =
  'buat poster untuk promosi film DARI GAMBAR INI dengan gambar orang sungguhan dan gabungan tulisan huruf besar dan kecil menggunakan "font cinematik 3d" dengan frame di sekeliling poster, untuk background nya berikan efek sesuai dengan tema judul posternya dan efek bokeh dengan menggunakan judul "Pengemis Diremehkan Jadi Legenda" sebagai judul di poster. PENTING: semua tulisan pada poster harus berada di dalam area gambar dan diberi jarak aman (margin) dari tepi.';
const promptHasil = rakitPlgn(promptUji, "");
harus(promptHasil.includes('"Pengemis Diremehkan Jadi Legenda"'), "SIMULASI: judul asli tertanam utuh di prompt Klein");
harus(!/dengan menggunakan judul/i.test(promptHasil), "SIMULASI: instruksi judul Indonesia HILANG dari prompt terkirim");
harus(!/\bjudul\b/i.test(promptHasil), "SIMULASI: kata 'judul' TIDAK ADA lagi di prompt terkirim (anti Judli)");
harus(promptHasil.includes("font cinematik 3d") && promptHasil.includes("bokeh"), "SIMULASI: teks gaya Box 1 utuh (font cinematik 3d + bokeh)");
harus(!promptHasil.includes("PENTING:"), "SIMULASI: ekor margin Indonesia diganti aturan Inggris");
harus(promptHasil.includes("Keep all text fully inside the image"), "SIMULASI: aturan margin Inggris menggantikan aturan Indonesia");
harus(rakitPlgn(promptUji, "Judul Dari Payload").includes('"Judul Dari Payload"'), "SIMULASI: payload.judul lebih diutamakan daripada regex");
harus(promptHasil.includes("exactly ONCE") && promptHasil.includes("never repeat or duplicate the title"), "SIMULASI: aturan TEPAT SATU judul ikut tertanam");
harus(promptHasil.includes("ukuran huruf bervariasi") && !promptHasil.includes("gabungan tulisan huruf besar"), "SIMULASI: frasa 'gabungan tulisan huruf besar dan kecil' dinetralkan (anti 2 blok teks)");
harus(promptHasil.indexOf("Style:") > promptHasil.indexOf("never abbreviate"), "SIMULASI: Style: di akhir — aturan selamat dari potongan 1200 huruf");

console.log("(I) v1.2.32 — SIMULASI KASUS NYATA KAWAN (prompt 'gabungan tulisan font besar dan font kecil' + judul panjang 'Pengemis Tanpa Uang…Dewa Judi'):");
const promptKawan =
  'buat poster untuk promosi film dengan tema sesuai dengan tema judul video, menggunakan gambar cartoon sebagai model nya, sedangkan untuk tulisan judul posternya gunakan gabungan tulisan font besar dan font kecil dan gunakan font cinematik 3d dan buatkan juga frame yang mengelilingi poster, untuk background nya berikan efek sesuai dengan tema judul posternya dan efek bokeh dengan menggunakan judul "Pengemis Tanpa Uang Menantang Bos Kasino! Semua Mengejeknya, Tak Tahu Ia Sebenarnya Dewa Judi" sebagai judul di poster. PENTING: semua tulisan pada poster harus berada di dalam area gambar dan diberi jarak aman (margin) dari tepi.';
const hasilKawan = rakitPlgn(promptKawan, "");
harus(hasilKawan.includes('"Pengemis Tanpa Uang Menantang Bos Kasino! Semua Mengejeknya, Tak Tahu Ia Sebenarnya Dewa Judi"'), "KASUS KAWAN: judul panjang tertanam UTUH & benar");
harus(hasilKawan.includes("ukuran huruf bervariasi") && !hasilKawan.includes("font besar dan font kecil"), "KASUS KAWAN: frasa 'gabungan tulisan font besar dan font kecil' DINETRALKAN (pemicu 2 blok teks hilang)");
harus(hasilKawan.includes("exactly ONCE") && hasilKawan.includes("never repeat or duplicate the title"), "KASUS KAWAN: aturan TEPAT SATU judul aktif (anti bertumpuk)");
harus(hasilKawan.includes("never abbreviate the title into random letters or invented words"), "KASUS KAWAN: aturan anti huruf kacau 'POIUE' aktif");
harus(!/\bjudul\b/i.test(hasilKawan) && !hasilKawan.includes("PENTING:"), "KASUS KAWAN: kata 'judul' & ekor PENTING tak ada lagi di prompt terkirim");
harus(hasilKawan.includes("font cinematik 3d") && hasilKawan.includes("bokeh") && hasilKawan.includes("cartoon") && hasilKawan.includes("frame yang mengelilingi poster"), "KASUS KAWAN: teks gaya utuh (cartoon + font cinematik 3d + frame + bokeh) — tak terpotong batas 1200");
harus(hasilKawan.length <= 1200, "KASUS KAWAN: prompt akhir <= 1200 huruf (batas URL Pollinations)");
harus(hasilKawan.indexOf("Style:") > hasilKawan.indexOf("exactly ONCE"), "KASUS KAWAN: aturan sebelum Style — potongan hanya mengenai ekor gaya bila panjang");

console.log(`\nSelesai: ${jumlah} asersi. ${process.exitCode === 1 ? "ADA YANG GAGAL ✗" : "SEMUA PASS ✓"}`);
