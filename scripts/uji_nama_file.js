// Uji v1.2.19 + v1.2.20 + v1.2.21 — NAMA FILE HASIL EXPORT & SPLIT: "JUDUL N" (tanpa "-",
// tanpa "bagian") + PANJANG NAMA SAMPAI 300 HURUF (dulu 48 → 80 → 150 → sekarang 300).
// Contoh pengguna: judul "DARA MANIS JEMBATAN ANCOL" + 37 bagian →
//   BARU: "DARA MANIS JEMBATAN ANCOL 1" … "DARA MANIS JEMBATAN ANCOL 37"
//   (tanpa "-", tanpa kata "bagian", tanpa angka total)
//   LAMA (v≤1.2.18): "dara-manis-jembatan-ancol-bagian-1-37" — resume tetap mengenali.
let jumlah = 0;
const harus = (ok, pesan) => {
  jumlah++;
  if (!ok) {
    console.error("✗ GAGAL: " + pesan);
    process.exit(1);
  }
};
const fs = require("fs");
const baca = (p) => fs.readFileSync(require("path").resolve(__dirname, "..", p), "utf8");
const kon = baca("src/lib/editor/constants.ts");
const exp = baca("src/lib/editor/exporter.ts");
const epx = baca("src/components/editor/panels/ExportPanel.tsx");
const cov = baca("src/lib/editor/covers.ts");

console.log("(1) namaFileBersih — judul ASLI dgn spasi, huruf asli, karakter ilegal aman:");
harus(kon.includes("export function namaFileBersih(s: string, maks = 300): string {"), "namaFileBersih terdefinisi + batas 300 (v1.2.21)");
const fnKon = kon.slice(kon.indexOf("export function namaFileBersih"), kon.indexOf("export function partLabel"));
harus(fnKon.includes('.replace(/[\\\\/:*?"<>|]+/g, " ")'), "karakter ilegal nama file (\\ / : * ? \" < > |) → spasi");
harus(fnKon.includes('.replace(/[_|]+/g, " ")'), "garis bawah & pipe → spasi");
harus(fnKon.includes('.replace(/\\s+/g, " ")'), "spasi/tab/newline berurutan dirapatkan satu spasi");
harus(!fnKon.includes("toLowerCase"), "huruf ASLI dipertahankan (tidak dikecilkan)");
harus(fnKon.includes('|| "video"'), "judul kosong → fallback 'video'");
harus(fnKon.includes("maks = 300"), "batas panjang nama 300 huruf (v1.2.21)");
harus(fnKon.includes("t.slice(0, maks)"), "pemotongan memakai param maks");
harus(kon.includes('.slice(0, 48) || "video";'), "slugify (fallback resume lama) tetap 48 — nama lama tetap dikenali");

console.log("(2) Semua 7 situs penamaan export & split memakai format BARU:");
harus((exp.match(/\$\{namaFileBersih\(job\.title\)\} \$\{i \+ 1\}/g) || []).length === 5, "5 situs batch split/mp3/directSave/blob/software → 'JUDUL n'");
harus((exp.match(/\$\{baseName\} \$\{i \+ 1\}/g) || []).length === 2, "2 situs export penuh per bagian → 'JUDUL n'");
harus(exp.includes("const baseName = namaFileBersih(st0.texts.title || st0.project.name);"), "nama dasar export penuh → judul asli dgn spasi");
harus(!exp.includes("${slugify(job.title)}-${slugify(partTxt)}"), "pola LAMA 'judul-bagian-n' di split HILANG");
harus(!exp.includes("${baseName}-${slugify(label)}"), "pola LAMA 'base-label' di export penuh HILANG");
harus(!exp.includes("const label = partLabel(labelStyle, i + 1, total, true);"), "label terpakai di export penuh dibersihkan (tak ada variabel mati)");

console.log("(3) Resume kompatibel — nama BARU dicek dulu, file LAMA tetap dikenali:");
harus(exp.includes('const nmLama = `${slugify(job.title)}-${slugify(partLabel(pl.labelStyle, i + 1, ranges.length, true))}${ext}`;'), "fallback nama LAMA 'judul-bagian-n-total' ada");
harus(exp.includes("let pakai = nm;") && exp.includes("if (sz >= 1024) pakai = nmLama;"), "nama lama dipakai hanya bila file lama benar-benar ada");
harus(exp.includes('const nm150 = `${namaFileBersih(job.title, 150)} ${i + 1}${ext}`;'), "resume cek nama v1.2.20 (judul dipotong 150) — batch antar versi tetap jalan");
harus(exp.includes("if (sz >= 1024) pakai = nm150;"), "nama v1.2.20 dipakai bila file-nya benar-benar ada");
harus(exp.includes('const nm80 = `${namaFileBersih(job.title, 80)} ${i + 1}${ext}`;'), "resume cek nama v1.2.19 (judul dipotong 80) — batch antar versi tetap jalan");
harus(exp.includes("if (sz >= 1024) pakai = nm80;"), "nama v1.2.19 dipakai bila file-nya benar-benar ada");
harus(exp.includes("name: pakai"), "hasil resume membawa nama file yang benar-benar ada");
harus(exp.includes("name: h.name,"), "addResult memakai nama file asli (bukan rekonstruksi)");

console.log("(4) Pratinjau UI ikut format baru:");
harus(epx.includes("{namaFileBersih(texts.title || \"proyek\")} 1</div>"), "ExportPanel: pratinjau 'JUDUL 1'");
harus(!epx.includes("slugify(texts.title"), "pratinjau lama slugify HILANG");

console.log("(5) JAMINAN KERAS — on-video label & template Mivo tidak tersentuh:");
harus(kon.includes('return withTotal ? `Bagian ${index}/${total}` : `Bagian ${index}`;'), "partLabel (label DI DALAM video) tetap utuh");
const blokBridge = cov.slice(cov.indexOf("const promptPosterBridges"), cov.indexOf("const promptMageKhusus"));
harus(blokBridge.includes('buat gambar ini menjadi sebuah poster untuk film dengan judul "${judulBersih}" dengan huruf besar dan kecil yang estetik dan dengan background cerah Estetik cinematik bokeh${ekorFotoreal}'), "template Mivo PERSIS teks v1.0.61");
harus((cov.match(/promptPosterBridges/g) || []).length === 2, "promptPosterBridges tetap 2 kemunculan");
harus(cov.includes("buat poster untuk promosi film DARI GAMBAR INI dengan gambar orang sungguhan"), "prompt default poster v1.2.17 tetap utuh");

console.log("(6) Simulasi — contoh PERSIS pengguna (37 bagian):");
const namaFileBersih = (s, maks = 300) => {
  const t = (s || "").replace(/[\\/:*?"<>|]+/g, " ").replace(/[_|]+/g, " ").replace(/\s+/g, " ").trim();
  return t.slice(0, maks).trim() || "video";
};
const slugify = (s) => (s || "video").toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "").slice(0, 48) || "video";
const judul = "DARA MANIS JEMBATAN ANCOL";
const baru1 = `${namaFileBersih(judul)} ${1}`;
const baru37 = `${namaFileBersih(judul)} ${37}`;
harus(baru1 === "DARA MANIS JEMBATAN ANCOL 1", "hasil ke-1: 'DARA MANIS JEMBATAN ANCOL 1' (persis permintaan)");
harus(baru37 === "DARA MANIS JEMBATAN ANCOL 37", "hasil ke-37: 'DARA MANIS JEMBATAN ANCOL 37'");
harus(!baru1.includes("-") && !baru1.includes("bagian"), "tanpa tanda '-' dan tanpa kata 'bagian'");
const lama1 = `${slugify(judul)}-${slugify("Bagian 1/37")}`;
harus(lama1 === "dara-manis-jembatan-ancol-bagian-1-37", "nama LAMA direkonstruksi persis (bukti fallback resume mengenali file lama)");
harus(namaFileBersih('DARA: MANIS/ANCOL? *FINAL*') === "DARA MANIS ANCOL FINAL", "karakter ilegal dibuang jadi spasi, nama tetap rapi");
harus(namaFileBersih("") === "video", "judul kosong → 'video'");
harus(namaFileBersih("DARA  MANIS\tANCOL") === "DARA MANIS ANCOL", "spasi ganda/tab dirapatkan");
const judul150 = "A".repeat(150);
const judul200 = "B".repeat(200);
const judul300 = "C".repeat(300);
const judul400 = "D".repeat(400);
harus(namaFileBersih(judul150) === judul150, "judul 150 huruf UTUH");
harus(namaFileBersih(judul200) === judul200, "judul 200 huruf UTUH — tidak terpotong lagi (v1.2.21)");
harus(namaFileBersih(judul300) === judul300, "judul 300 huruf UTUH — batas baru (v1.2.21)");
harus(namaFileBersih(judul400).length === 300, "judul 400 huruf → memotong di batas 300");
harus(namaFileBersih(judul400, 150).length === 150, "param maks=150 merekonstruksi nama v1.2.20 (resume kompatibel)");
harus(namaFileBersih(judul400, 80).length === 80, "param maks=80 merekonstruksi nama v1.2.19 (resume kompatibel)");

console.log(`\n=== ${jumlah} aserti: SEMUA LULUS ✓ ===`);
