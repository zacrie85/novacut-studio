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
const cov = fs.readFileSync("/home/z/my-project/src/lib/editor/covers.ts", "utf8");

console.log("(1) POSTER_PROMPT_DEFAULT — teks persis permintaan pengguna:");
harus(cov.includes('menggunakan \\"font cinematik 3d\\" dengan frame di sekeliling poster, untuk background nya berikan efek sesuai dengan tema judul posternya dan efek bokeh'), "teks default = permintaan pengguna (font cinematik 3d, frame sekeliling, tema judul, bokeh)");
harus(!cov.includes("BUAT POSTER FOTOREALISTIS DARI ADEGAN"), "teks lama HILANG");
harus(cov.includes('const dasar = (custom || "").trim() || POSTER_PROMPT_DEFAULT;'), "kolom prompt kosong → default terpakai (logika buildPosterPrompt utuh)");

console.log("(2) Jalur Mivo (promptPosterBridges) — prompt baru + judul otomatis + ekor fotoreal:");
harus(cov.includes('buat poster untuk promosi film dari gambar ini dengan judul "${judulBersih}" dengan gambar orang sungguhan dan gabungan tulisan huruf besar dan kecil menggunakan "font cinematik 3d", dengan frame di sekeliling poster, untuk background nya berikan efek sesuai dengan tema judul posternya dan efek bokeh${ekorFotoreal}'), "prompt Mivo baru (judul tetap disematkan otomatis)");
const blokBridge = cov.slice(cov.indexOf("const promptPosterBridges"), cov.indexOf("const promptMageKhusus"));
harus(!blokBridge.includes("buat gambar ini menjadi sebuah poster untuk film dengan judul"), "template Mivo lama HILANG (bridge Mage = menu lain, sah tetap utuh)");
harus(cov.includes('const ekorFotoreal = " The result must look like a REAL PHOTOGRAPH (photorealistic)'), "ekor fotoreal dipertahankan (hasil tetap foto asli)");

console.log("(3) UI — placeholder dua panel ikut konstanta (ganti sekali, berlaku semua):");
harus(fs.readFileSync("/home/z/my-project/src/components/editor/SimpleMode.tsx", "utf8").includes("placeholder={POSTER_PROMPT_DEFAULT"), "SimpleMode: placeholder dari POSTER_PROMPT_DEFAULT");
harus(fs.readFileSync("/home/z/my-project/src/components/editor/panels/CoverPanel.tsx", "utf8").includes("placeholder={POSTER_PROMPT_DEFAULT"), "CoverPanel: placeholder dari POSTER_PROMPT_DEFAULT");

console.log("(4) Aturan tambahan tetap menyatu — margin tulisan & judul sebagai judul poster:");
harus(cov.includes("PENTING: semua tulisan pada poster harus berada di dalam area gambar"), "aturan margin tetap dirakit di buildPosterPrompt");
harus(cov.includes('sebagai judul di poster'), "penyisipan judul tetap berjalan");

console.log(`\n=== ${jumlah} aserti: SEMUA LULUS ✓ ===`);
