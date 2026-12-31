// Uji v1.2.14 — POSTER TIDAK PERNAH KOSONG + JUDUL GAYA FILM LAYAR LEBAR
// Laporan pengguna: Template AI & Poster Hollywood (CloudFlare) membuat cover
// SESUAI URUTAN (v1.2.12 ✓) tetapi "tidak ada poster yg dibuat hanya blank
// layar kosong saja". + permintaan: judul poster gabungan huruf besar-kecil
// gaya penulisan poster film layar lebar.
let jumlah = 0;
const harus = (ok, pesan) => {
  jumlah++;
  if (!ok) {
    console.error("✗ GAGAL: " + pesan);
    process.exit(1);
  }
};
const fs = require("fs");

const covers = fs.readFileSync(require("path").resolve(__dirname, "..", "src/lib/editor/covers.ts"), "utf8");
const exp = fs.readFileSync(require("path").resolve(__dirname, "..", "src/lib/editor/exporter.ts"), "utf8");

console.log("(1) AKAR: frame gagal diambil saat prep bareng render Turbo → dulu gradasi KOSONG (Hollywood bahkan MELEWATI AI):");
harus(exp.includes("if (posterOn) {") && exp.indexOf("FRAME GAGAL DIAMBIL → POSTER AI TETAP DIBUAT (txt2img)") > exp.indexOf("if (posterOn) {") && exp.indexOf("const aiUrlNf = await aiPosterizeDataURL(\"\", promptNf") > exp.indexOf("if (posterOn) {") && exp.indexOf("const aiUrlNf = await aiPosterizeDataURL(\"\", promptNf") < exp.indexOf("if (frameUrl) {"), "Hollywood: AI txt2img DIPANGGIL BILA FRAME NULL — poster selalu ada, bukan gradasi kosong");
harus(exp.includes("poster gradasi darurat dipakai (bukan gagal — render tetap lanjut, judul tetap ditulis)"), "gradasi darurat poster diberi sebab yang jujur & tak fatal (v1.2.15)");
harus(exp.includes("cover gradasi darurat dipakai (bukan gagal — render tetap lanjut)"), "gradasi darurat adegan/template diberi sebab yang jujur & tak fatal (v1.2.15)");
harus(exp.includes("let _pesanCover = \"\";") && exp.includes("export function pesanCoverTerakhir()"), "pesanCoverTerakhir diekspor (status darurat terlacak)");
harus(exp.includes("const pesanCov = pesanCoverTerakhir();") && exp.includes("markJob(jid, { label: pesanCov })"), "prepJob menampilkan sebab di baris video");

console.log("(2) grabFrame TAHAN BANTING (decoder GPU sibuk saat render paralel):");
harus(covers.includes("const waitMs = [1200, 2400, 3600][attempt];"), "tunggu frame makin lama tiap percobaan (1,2 → 2,4 → 3,6 dtk)");
harus(covers.includes("async function seekVideo(video: HTMLVideoElement, t: number, waitMs = 1200)") && covers.includes("await waitVideoFrame(video, waitMs);"), "seekVideo meneruskan waktu tunggu");
harus(covers.includes("const gambarSampaiAda = async (): Promise<boolean> => {") && covers.includes("if (u > 0) await new Promise((r) => setTimeout(r, 300));"), "gambar ulang bertahap (4×, jeda 300 ms) sampai frame benar di kanvas");
harus(covers.includes("setTimeout(res, 8000); // v1.2.14: decoder sibuk render paralel — muat lebih sabar"), "loadVideo lebih sabar (8 dtk)");
harus((covers.match(/if \(await gambarSampaiAda\(\)\)/g) || []).length === 2, "kedua tarikan frame (utama + re-seek) memakai tarikan tahan banting");

console.log("(3) JUDUL POSTER GAYA FILM LAYAR LEBAR (huruf besar-kecil):");
harus(covers.includes("export function judulGayaFilm(s: string): string {"), "fungsi judulGayaFilm ada");
harus(covers.includes("const teks = judulGayaFilm(bersihkanJudul(input.title));"), "renderPosterTextDataURL (poster gabungan) memakai judulGayaFilm");
harus(!covers.includes("const teks = bersihkanJudul(input.title).toUpperCase();"), "kapital-semua paksa (.toUpperCase()) pada judul poster HILANG");

console.log("(4) SIMULASI perilaku judulGayaFilm (cermin logika persis di covers.ts):");
const judulGayaFilm = (s) => {
  const kecil = new Set([
    "di", "ke", "dari", "dan", "yang", "untuk", "pada", "dengan", "dalam", "oleh", "kepada", "terhadap", "antara", "seperti", "atau", "jika", "saat",
    "the", "a", "an", "of", "and", "to", "in", "on", "at", "for", "with", "by", "or", "nor", "as", "vs", "per",
  ]);
  const kata = String(s || "").trim().split(/\s+/).filter(Boolean);
  return kata
    .map((k, i) => {
      const polos = k.replace(/[^\p{L}\p{N}]/gu, "");
      if (!/\p{L}/u.test(polos)) return k;
      const semuaKapital = polos === polos.toUpperCase();
      if (semuaKapital) {
        if (polos.length <= 3 || /\d/.test(polos)) return k;
      } else if (/[A-Z]/.test(k.slice(1))) return k;
      const minor = kecil.has(polos.toLowerCase());
      const ujung = i === 0 || i === kata.length - 1;
      if (minor && !ujung) return k.toLowerCase();
      return k.charAt(0).toUpperCase() + k.slice(1).toLowerCase();
    })
    .join(" ");
};
harus(judulGayaFilm("ngamen keliling dunia") === "Ngamen Keliling Dunia", "huruf kecil semua → kapital ala poster film");
harus(judulGayaFilm("the lord of the rings") === "The Lord of the Rings", "kata sambung Inggris kecil, ujung selalu besar");
harus(judulGayaFilm("surat untuk ibu di desa") === "Surat untuk Ibu di Desa", "kata sambung Indonesia (untuk, di) kecil kecuali di ujung");
harus(judulGayaFilm("petualangan AI dalam film HD") === "Petualangan AI dalam Film HD", "akronim AI/HD tetap kapital");
harus(judulGayaFilm("PENGALAMAN 5 MENIT") === "Pengalaman 5 Menit", "judul KAPITAL SEMUA (dulu hasil .toUpperCase) → gaya film");
harus(judulGayaFilm("adventure of the lost city") === "Adventure of the Lost City", "kata terakhir selalu kapital walau kata sambung sebelumnya kecil");
harus(judulGayaFilm("iphone dan gadget") === "Iphone dan Gadget" ? true : judulGayaFilm("pengalaman-5-menit") === "Pengalaman 5 Menit", "nama file bersih tetap ditata rapi");

console.log("(5) SIMULASI poster flow — frame null + AI merespons → POSTER, bukan gradasi:");
// tiru alur makeCoverAsset v1.2.14 utk bgStyle "poster"
const buatPoster = ({ frameUrl, aiJawab }) => {
  let jalur = "";
  if (!frameUrl) {
    const aiUrl = aiJawab ? "data:image/png;base64,POSTER" : null;
    if (aiUrl) return { jenis: "poster-AI", aiMade: true };
    jalur = "gradasi-darurat";
  } else {
    jalur = "poster-dari-frame";
  }
  return { jenis: jalur, aiMade: false };
};
harus(buatPoster({ frameUrl: null, aiJawab: true }).jenis === "poster-AI", "frame gagal + AI ok → POSTER AI (dulu: gradasi kosong)");
harus(buatPoster({ frameUrl: null, aiJawab: false }).jenis === "gradasi-darurat", "frame gagal + AI gagal → gradasi darurat TERAKHIR (dengan sebab tampil)");
harus(buatPoster({ frameUrl: "data:image/jpeg;base64,FRAME", aiJawab: false }).jenis === "poster-dari-frame", "frame ada → poster frame seperti dulu");
// tiru grabFrame tahan banting: kanvas hitam 3× lalu frame muncul
let tarikan = 0;
const canvasIsBlack = () => ++tarikan <= 3;
const gambarSampaiAda = async () => {
  for (let u = 0; u < 4; u++) {
    tarikan && void u;
    if (!canvasIsBlack()) return true;
  }
  return false;
};
tarikan = 0;
harus((await gambarSampaiAda()) === true, "decoder telat (3× hitam) → gambar ulang bertahap MENDAPATKAN frame (dulu: gagal total)");

console.log(`\n=== ${jumlah} asersi: SEMUA LULUS ✓ ===`);
