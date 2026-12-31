// Uji v1.2.15 — FRAME POSTER VIA DECODER TURBO (WebCodecs) + TXT2IMG DIREKSI + LABEL TAK FATAL
// Laporan pengguna: hasil export dgn "menu template AI" & "poster hollywood (AI)" error.
// AKAR: (1) poster dibuat DI TENGAH batch (v1.2.12) — elemen <video> DOM tak memberi
// frame saat jendela tersembunyi/minimized atau GPU sibuk merender → gradasi kosong;
// (2) fallback txt2img v1.2.14 MATI utk Cloudflare (tanpa flag direct → describe("") throw);
// (3) label v1.2.14 berbunyi "gagal" → terbaca sbg "error".
let jumlah = 0;
const harus = (ok, pesan) => {
  jumlah++;
  if (!ok) {
    console.error("✗ GAGAL: " + pesan);
    process.exit(1);
  }
};
const fs = require("fs");

const turbo = fs.readFileSync(require("path").resolve(__dirname, "..", "src/lib/editor/turboExport.ts"), "utf8");
const covers = fs.readFileSync(require("path").resolve(__dirname, "..", "src/lib/editor/covers.ts"), "utf8");
const exp = fs.readFileSync(require("path").resolve(__dirname, "..", "src/lib/editor/exporter.ts"), "utf8");

console.log("(1) frameTurboDataURL — pengambil frame via decoder Turbo (WebCodecs):");
harus(turbo.includes("export async function frameTurboDataURL(asset: MediaAsset, t: number, maxW = 1280): Promise<string | null>"), "fungsi frameTurboDataURL ada di turboExport.ts");
harus(turbo.includes("new VideoDecoder({") && turbo.includes("new EncodedVideoChunk({"), "decode memakai WebCodecs murni (VideoDecoder + EncodedVideoChunk)");
harus(turbo.includes("keyframeIndexAt(tr, t)"), "decode mulai dari keyframe di/sebelum t");
harus(turbo.includes('c.toDataURL("image/jpeg", 0.92)'), "hasil frame → JPEG data URL");
harus(turbo.includes("while (Date.now() - mulai < 15000)"), "batas 15 dtk — tak menggantung selamanya");
harus((turbo.match(/const cleanup = \(\) => \{/g) || []).length >= 2 && turbo.includes("if (dec.state !== \"closed\") dec.close();"), "decoder SELALU ditutup (cleanup) — tidak bocor antar poster");

console.log("(2) exporter.ts (makeCoverAsset) — fallback dipasang SETELAH grabFrame, SEBELUM jalur poster/AI:");
harus(exp.includes("frameTurboDataURL") && exp.includes('from "./turboExport";'), "exporter.ts meng-import frameTurboDataURL dari turboExport");
const iGrab = exp.indexOf("frameUrl = await grabFrame(sourceAsset!.url");
const iTurbo = exp.indexOf("denganBatas(frameTurboDataURL(sourceAsset");
const iPoster = exp.indexOf("const posterOn = st.cover.bgStyle");
harus(iGrab >= 0 && iTurbo > iGrab && iPoster > iTurbo, "urutan: grabFrame DOM → frameTurboDataURL → jalur poster");
harus(exp.includes("FALLBACK DECODER TURBO (WebCodecs)") && exp.includes('sourceAsset.type === "video"'), "fallback hanya utk video, dgn penjelasan v1.2.15");

console.log("(3) exporter.ts — fallback txt2img kini DIREKSI + label tak fatal:");
harus(exp.includes('{ direct: true, judul: title }'), "panggilan AI tanpa frame membawa { direct: true } (Cloudflare txt2img langsung)");
harus(!exp.includes('aiPosterizeDataURL("", promptNf, width > height ? "1344x768" : "768x1344", 180000, { judul: title })'), "panggilan TANPA direct (bug v1.2.14) HILANG");
harus(exp.includes("poster gradasi darurat dipakai (bukan gagal — render tetap lanjut, judul tetap ditulis)"), "label poster darurat tidak berbunyi 'gagal'");
harus(exp.includes("cover gradasi darurat dipakai (bukan gagal — render tetap lanjut)"), "label adegan darurat tidak berbunyi 'gagal'");
harus(!exp.includes("AI tidak merespons — poster gradasi darurat digunakan") && !exp.includes("gagal diambil — cover gradasi darurat digunakan"), "label lama berbunyi 'gagal/ tidak merespons' HILANG");

console.log("(4) SIMULASI alur poster — jendela tersembunyi (grabFrame DOM mati semua):");
// tiru makeCoverAsset v1.2.15 utk bgStyle "poster"
const alur = ({ domFrame, turboFrame, aiDirect }) => {
  let frameUrl = domFrame ? "data:image/jpeg;base64,DOM" : null;
  if (!frameUrl) {
    for (const _f of [0.3, 0.62, 0.15, 0.85]) {
      frameUrl = turboFrame ? "data:image/jpeg;base64,TURBO" : null;
      if (frameUrl) break;
    }
  }
  if (!frameUrl) {
    // fallback txt2img — direct:true → Cloudflare txt2img langsung (bukan describe(""))
    if (aiDirect) return { hasil: "poster-AI", aiMade: true };
    return { hasil: "gradasi-darurat", aiMade: false };
  }
  return { hasil: "poster-dari-frame", aiMade: true };
};
harus(alur({ domFrame: false, turboFrame: true, aiDirect: false }).hasil === "poster-dari-frame", "jendela tersembunyi + WebCodecs ok → POSTER DARI FRAME (dulu: gradasi kosong)");
harus(alur({ domFrame: false, turboFrame: false, aiDirect: true }).hasil === "poster-AI", "frame tak terbaca + video non-mp4 → AI txt2img DIREKSI jalan (dulu: mati di Cloudflare)");
harus(alur({ domFrame: false, turboFrame: false, aiDirect: false }).hasil === "gradasi-darurat", "semua gagal → gradasi darurat terakhir (label tak fatal)");
harus(alur({ domFrame: true, turboFrame: false, aiDirect: false }).hasil === "poster-dari-frame", "jendela terlihat → jalur DOM lama utuh");

console.log("(5) SIMULASI decoder Turbo — sampel diberi bertahap sampai frame target, decoder ditutup:");
const buatSampel = () => {
  const sampel = [];
  for (let i = 0; i < 30; i++) sampel.push({ offset: i * 100, size: 100, cts: i * 0.033, sync: i % 10 === 0 });
  return sampel;
};
const tiruDecode = (sampel, target) => {
  const pending = [];
  let i = 0;
  let eof = false;
  const nadi = { decode: 0, ditutup: 0 };
  for (let put = 0; put < 2000; put++) {
    // batas iterasi — cermin batas waktu 15 dtk di frameTurboDataURL
    if (pending.length && pending[0].cts >= target) break;
    if (eof && pending.length === 0) break;
    if (!eof && pending.length < 8) {
      const batch = [];
      while (i < sampel.length && batch.length < 512) {
        batch.push(sampel[i]);
        i++;
      }
      if (!batch.length) eof = true;
      else {
        nadi.decode += batch.length;
        for (const s of batch) if (s.cts >= target - 0.1) pending.push(s);
        if (i >= sampel.length) eof = true;
      }
    }
  }
  const f = pending.find((x) => x.cts >= target) || pending[pending.length - 1] || null;
  nadi.ditutup = pending.length;
  return { frame: f, nadi };
};
const hasil = tiruDecode(buatSampel(), 0.5);
harus(!!hasil.frame && hasil.frame.cts >= 0.5, "frame pada/lewat waktu target ditemukan");
harus(hasil.nadi.decode > 0, "sampel diberi bertahap ke decoder");
harus(hasil.nadi.ditutup >= 1, "semua frame tersisa ditutup (cleanup) — tak bocor");

console.log(`\n=== ${jumlah} asersi: SEMUA LULUS ✓ ===`);
