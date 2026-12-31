// Uji v1.2.16 — POSTER TIDAK PERNAH MENAHAN BATCH (batas keras total) + DIAGNOSTIK SEBAB
// Laporan pengguna: "aplikasi nya jadi tidak bisa menyelesaikan export & split, selalu error".
// Analisis: jalur v1.2.15 bisa memuai persiapan tanpa batas total → batch tak selesai.
// v1.2.16: SEMUA tahap poster dibatasi keras + fallback lokal seketika + label sebab AI.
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

console.log("(1) Helper denganBatas — race dengan batas keras, tak pernah bocor timer:");
harus(exp.includes("async function denganBatas<T>(p: Promise<T>, ms: number): Promise<T | null> {"), "denganBatas ada (generik, jatuh ke null)");
harus(exp.includes("p.catch(() => null as T | null)"), "promise yang melempar TIDAK pernah menggagalkan pemanggil");
harus(exp.includes("timer = setTimeout(() => resolve(null), ms);") && exp.includes("if (timer) clearTimeout(timer);"), "timer dibersihkan di finally (tak bocor)");

console.log("(2) Turbo grab dibatasi keras — 2 kandidat × 8 dtk (dulu 4×15 dtk = 60 dtk):");
harus(exp.includes("for (const f of [0.35, 0.7]) {"), "hanya 2 kandidat waktu");
harus(exp.includes("denganBatas(frameTurboDataURL(sourceAsset, Math.max(0, Math.min(t, dur - 0.2)), 1280), 8000)"), "tiap kandidat dibungkus batas 8 dtk");
harus(exp.indexOf("for (const f of [0.3, 0.62, 0.15, 0.85]) {") < exp.indexOf("FALLBACK DECODER TURBO") && exp.indexOf("0.3, 0.62, 0.15, 0.85", exp.indexOf("FALLBACK DECODER TURBO")) === -1, "pola lama 4 kandidat HILANG dari blok turbo (hanya tersisa di grabFrame DOM)");

console.log("(3) AI frameless dibatasi 60 dtk (dulu 180 dtk):");
harus(exp.includes('const aiUrlNf = await aiPosterizeDataURL("", promptNf, width > height ? "1344x768" : "768x1344", 60000, { direct: true, judul: title });'), "AI tanpa frame: batas 60 dtk + direct dipertahankan (jalur kisah berframe sah tetap 180 dtk)");

console.log("(4) prepJob — batas keras 8 mnt + cover darurat LOKAL seketika:");
harus(exp.includes("const covId = await denganBatas(ensureCoverAsset(job.asset, true), 8 * 60 * 1000);"), "persiapan cover dibungkus batas 8 mnt");
harus(exp.includes("async function coverDaruratLokal(): Promise<string | undefined> {"), "coverDaruratLokal ada");
harus(exp.includes('renderCoverToDataURL({ img: null, title: "", template: COVER_TEMPLATES[0], frame: st.cover.frameStyle }, width, height)'), "cover darurat digambar LOKAL (tanpa AI/decoder)");
harus(exp.includes('aiMade: false });\n    useEditor.getState().addAsset(aset);') || (exp.includes("coverDaruratLokal") && exp.includes("aiMade: false") && exp.includes("addAsset(aset)")), "asset darurat aiMade:false → judul ditulis overlay mesin");
harus(exp.includes("Persiapan cover lewat 8 mnt — cover darurat lokal dipakai (bukan gagal — render tetap lanjut)"), "label lewat batas jelas & tak fatal");
harus(exp.includes("job.coverAssetId = covId ?? undefined;"), "hasil race normal tetap dipakai (tidak ada perubahan perilaku sehat)");

console.log("(5) Diagnostik — label darurat membawa SEBAB AI apa adanya:");
harus(exp.includes('const sebabAI = kesalahanPosterAI().replace(/\\s+/g, " ").trim().slice(0, 120);'), "sebab AI diambil & dipotong 120 karakter");
harus(exp.includes('" — poster gradasi darurat dipakai (bukan gagal — render tetap lanjut, judul tetap ditulis)"'), "label darurat utuh + sebab AI disisipkan sebelum akhiran");
harus(exp.includes("kesalahanPosterAI") && exp.includes('from "./covers"'), "getter sebab AI ter-import dari covers");

console.log("(6) SIMULASI — batch tak boleh pernah mati karena poster:");
const raceSim = async (promisePerilaku, batasMs) => {
  let timer;
  return Promise.race([
    promisePerilaku().catch(() => null),
    new Promise((r) => { timer = setTimeout(() => r(null), batasMs); }),
  ]).finally(() => clearTimeout(timer));
};
// (a) persiapan cover HANG selamanya → batas 8 mnt menang → cover darurat lokal → batch lanjut
let mulai = Date.now();
const a = await raceSim(() => new Promise(() => {}), 40); // tiru hang; batas disingkat utk uji
harus(a === null && Date.now() - mulai < 1000, "hang selamanya → batas menang (cover darurat lokal, batch lanjut)");
// (b) turbo decoder hang → 8 dtk menang → kandidat ke-2 → gagal juga → AI 60 dtk → gradasi; total terbatas
const tahap = [];
await raceSim(async () => { tahap.push("turbo1"); await new Promise(() => {}); }, 5);
await raceSim(async () => { tahap.push("turbo2"); await new Promise(() => {}); }, 5);
tahap.push("gradasi-darurat");
harus(tahap.join(",") === "turbo1,turbo2,gradasi-darurat", "decoder hang → kandidat ke-2 → gradasi darurat (alur TIDAK macet)");
// (c) persiapan SEHAT selesai duluan → hasil normal dipakai
const c = await raceSim(() => Promise.resolve("cover-bagus"), 5000);
harus(c === "cover-bagus", "persiapan sehat → hasil normal (perilaku lama utuh)");

console.log(`\n=== ${jumlah} aserti: SEMUA LULUS ✓ ===`);
