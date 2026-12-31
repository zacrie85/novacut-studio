// Uji v1.2.17 — PROMPT DEFAULT baru (permintaan pengguna) untuk menu
// "Cover otomatis di depan — Poster Hollywood (AI) — Mivo (QRIS, semi otomatis)".
let jumlah = 0;
const harus = (ok, pesan) => {
  jumlah++;
  if (!ok) {
    console.error("✗ GAGAL: " + pesan);
    process.exit(1);
  }
};
const fs = require("fs");
const cov = fs.readFileSync(require("path").resolve(__dirname, "..", "src/lib/editor/covers.ts"), "utf8");

console.log("(1) POSTER_PROMPT_DEFAULT — teks persis permintaan pengguna (HANYA ini yang berubah; Mivo tidak disentuh):");
harus(cov.includes('menggunakan \\"font cinematik 3d\\" dengan frame di sekeliling poster, untuk background nya berikan efek sesuai dengan tema judul posternya dan efek bokeh'), "teks default = permintaan pengguna (font cinematik 3d, frame sekeliling, tema judul, bokeh)");
harus(!cov.includes("BUAT POSTER FOTOREALISTIS DARI ADEGAN"), "teks lama HILANG");
harus(cov.includes('const dasar = (custom || "").trim() || (def ?? "").trim() || POSTER_PROMPT_DEFAULT;'), "kolom prompt kosong → isi Box 1 (def) → default terpakai (logika buildPosterPrompt utuh, v1.2.26)");

console.log("(2) TEMPLATE MIVO TERKUNCI — TIDAK diubah sedikitpun (permintaan tegas pengguna v1.2.17):");
const blokBridge = cov.slice(cov.indexOf("const promptPosterBridges"), cov.indexOf("const promptMageKhusus"));
harus(blokBridge.includes('buat gambar ini menjadi sebuah poster untuk film dengan judul "${judulBersih}" dengan huruf besar dan kecil yang estetik dan dengan background cerah Estetik cinematik bokeh${ekorFotoreal}'), "template Mivo PERSIS teks v1.0.61 (judul otomatis + huruf besar-kecil estetik + background cerah Estetik cinematik bokeh + ekor fotoreal)");
harus(!blokBridge.includes("font cinematik 3d"), "teks prompt baru TIDAK masuk ke jalur Mivo (hanya default Hollywood)");
harus(cov.includes('const ekorFotoreal = " The result must look like a REAL PHOTOGRAPH (photorealistic)'), "ekor fotoreal Mivo tetap ada");

console.log("(3) UI — Box 1 (kini BISA DIEDIT, v1.2.26) menampilkan POSTER_PROMPT_DEFAULT di dua panel:");
harus(!fs.readFileSync(require("path").resolve(__dirname, "..", "src/components/editor/SimpleMode.tsx"), "utf8").includes("readOnly value={POSTER_PROMPT_DEFAULT}"), "SimpleMode: Box 1 TIDAK lagi readonly (bisa diedit)");
harus(!fs.readFileSync(require("path").resolve(__dirname, "..", "src/components/editor/panels/CoverPanel.tsx"), "utf8").includes("readOnly value={POSTER_PROMPT_DEFAULT}"), "CoverPanel: Box 1 TIDAK lagi readonly (bisa diedit)");

console.log("(4) Aturan tambahan tetap menyatu — margin tulisan & judul sebagai judul poster:");
harus(cov.includes("PENTING: semua tulisan pada poster harus berada di dalam area gambar"), "aturan margin tetap dirakit di buildPosterPrompt");
harus(cov.includes('sebagai judul di poster'), "penyisipan judul tetap berjalan");

console.log(`\n=== ${jumlah} aserti: SEMUA LULUS ✓ ===`);
