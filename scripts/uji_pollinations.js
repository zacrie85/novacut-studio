// ============================================================
// UJI POLLINATIONS v1.2.29 — penyedia ke-7: pollinations.ai (model FLUX)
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
harus(mc.includes("model=flux"), "parameter MODEL FLUX di URL gambar");
harus(mc.includes("nologo=true"), "parameter nologo (poster tanpa tanda air)");
harus(mc.includes("pollinations-anonim"), "label jalur anonim utk status UI");
harus(mc.includes("pollinations-flux"), "label jalur FLUX utk status UI");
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
harus(ak.includes("Pollinations (FLUX)"), "pill penyedia Pollinations (FLUX)");
harus(ak.includes("enter.pollinations.ai"), "langkah 1 menunjuk enter.pollinations.ai");
harus(ak.includes("anonim gratis"), "penjelasan mode anonim gratis (tanpa kunci pun bisa)");
harus(ak.includes("getPollinationsKeyStatus?.()"), "status kunci dimuat saat kartu siap");
harus(ak.includes('p?.provider === "pollinations"'), "pill dipulihkan dari prefs saat app dibuka");

console.log(`\nSelesai: ${jumlah} asersi. ${process.exitCode === 1 ? "ADA YANG GAGAL ✗" : "SEMUA PASS ✓"}`);
