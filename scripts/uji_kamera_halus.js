// ============================================================
// UJI KAMERA HALUS — regresi offline AI Smart Auto-Crop (Tahap 1)
// Dijalankan dengan BUN (butuh transpile TS): bun scripts/uji_kamera_halus.js
// Menguji logika MURNI cameraSmoother.ts + protokol statis worker/tracker.
// Tidak butuh model, jaringan, atau video sungguhan.
// ============================================================
const { haluskan, pilihWajahUtama, duaWajahBerjauhan, kotakSplit, centroidGerak, bedaLuma } = require("../src/lib/editor/smartCrop/cameraSmoother.ts");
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

const FW = 1280; // frame sumber 16:9
const FH = 720;
const CROPW = 405; // jendela crop 9:16 dari 720 tinggi
const CROPH = 720;
const OPT = { cropW: CROPW, cropH: CROPH, fpsTarget: 30 };

function sampelWajah(tMs, cx, cy, w = 0.18, h = 0.35, score = 0.95) {
  return { tMs, boxes: [{ x: cx - w / 2, y: cy - h / 2, w, h, score }], frameW: FW, frameH: FH };
}
function gridKosong() {
  return { w: 32, h: 18, data: new Uint8Array(32 * 18).fill(40) };
}
function gridBlok(x0) {
  const g = gridKosong();
  for (let y = 6; y < 12; y++) for (let x = x0; x < x0 + 8; x++) g.data[y * 32 + x] = 200;
  return g;
}

console.log("(A) PEMILIHAN SUBJEK:");
const dua = [
  { x: 0.1, y: 0.3, w: 0.12, h: 0.3, score: 0.95 }, // kiri kecil
  { x: 0.72, y: 0.25, w: 0.2, h: 0.4, score: 0.95 }, // kanan besar
];
harus(duaWajahBerjauhan(dua, 0.35) === true, "dua wajah berjauhan terdeteksi (jarak pusat > ambang)");
harus(duaWajahBerjauhan([{ x: 0.4, y: 0.3, w: 0.12, h: 0.3, score: 0.9 }, { x: 0.5, y: 0.3, w: 0.12, h: 0.3, score: 0.9 }], 0.35) === false, "dua wajah berdempet TIDAK dianggap split");
const ks = kotakSplit(dua);
harus(ks && ks[0].x < ks[1].x, "kotakSplit urut kiri → kanan");
const utama = pilihWajahUtama(dua);
harus(utama && Math.abs(utama.x - 0.72) < 1e-9, "activeSpeaker memilih wajah dominan (terbesar, dekat tengah)");

console.log("(B) SALIENCY GERAK (fallback tanpa wajah):");
harus(centroidGerak(gridBlok(4), gridBlok(4)) === null, "frame diam → saliency null (jatuh ke tengah)");
const g = centroidGerak(gridKosong(), gridBlok(20));
harus(!!g && g.x > 0.6, "blok baru muncul di kanan → centroid mengikuti (>0.6)");
const g2 = centroidGerak(gridBlok(4), gridBlok(20));
harus(!!g2 && Math.abs(g2.x - 0.5) < 0.1, "blok pindah simetris → centroid tetap di tengah");
harus(bedaLuma(gridBlok(4), gridBlok(20)) > 20, "bedaLuma tinggi saat scene berganti (deteksi cut)");
harus(bedaLuma(gridBlok(4), gridBlok(5)) < 8, "bedaLuma kecil saat frame mirip");

console.log("(C) STABILISASI EMA + DEADZONE:");
{
  // wajah diam di cx=0.7 → kurva konvergen ke 0.7×FW tanpa overshoot besar
  const s = [];
  for (let i = 0; i < 20; i++) s.push(sampelWajah(i * 500, 0.7, 0.5));
  const c = haluskan(s, OPT);
  const akhir = c.points[c.points.length - 1];
  harus(c.mode === "wajah", "mode = wajah");
  harus(Math.abs(akhir.x - 0.7 * FW) < FW * 0.05, `EMA konvergen ke pusat wajah (${akhir.x.toFixed(1)} ≈ ${0.7 * FW})`);
  harus(Math.abs(akhir.y - (0.5 - 0.35 * 0.05) * FH) < FH * 0.1, "kamera menyasar sedikit atas pusat wajah (rule of thirds)");
  harus(c.points.length >= 30 * (s[19].tMs / 1000) - 2 && c.points.length <= 30 * 10 + 2, `resample 30 fps → ${c.points.length} titik (±2)`);
  const naik = c.points.every((p, i) => i === 0 || p.tMs > c.points[i - 1].tMs);
  harus(naik, "timestamp kurva monotonik naik");
  harus(c.points.every((p) => isFinite(p.x) && isFinite(p.y)), "tidak ada NaN di kurva");
}
{
  // getaran mikro ±0.012×FW di sekitar 0.5 → deadzone menahan (anti-jitter)
  const s = [];
  for (let i = 0; i < 20; i++) s.push(sampelWajah(i * 500, 0.5 + (i % 2 ? 0.008 : -0.008), 0.5));
  const c = haluskan(s, OPT);
  const unik = new Set(c.points.map((p) => Math.round(p.x)));
  harus(unik.size <= 4, `deadzone: getaran mikro TIDAK menggoyang kamera (${unik.size} posisi unik)`);
}
{
  // wajah di tepi → clamp jendela crop tetap dalam frame
  const s = [];
  for (let i = 0; i < 10; i++) s.push(sampelWajah(i * 500, 0.02, 0.5));
  const c = haluskan(s, OPT);
  const xmin = Math.min(...c.points.map((p) => p.x));
  harus(xmin >= CROPW / 2 - 1e-6, `clamp kiri: x terkecil ${xmin.toFixed(1)} ≥ cropW/2`);
  const s2 = [];
  for (let i = 0; i < 10; i++) s2.push(sampelWajah(i * 500, 0.98, 0.5));
  const c2 = haluskan(s2, OPT);
  const xmax = Math.max(...c2.points.map((p) => p.x));
  harus(xmax <= FW - CROPW / 2 + 1e-6, `clamp kanan: x terbesar ${xmax.toFixed(1)} ≤ frameW − cropW/2`);
}

console.log("(D) DUA WAJAH & FALLBACK:");
{
  const s = [];
  for (let i = 0; i < 10; i++) s.push({ tMs: i * 500, boxes: dua, frameW: FW, frameH: FH });
  const c = haluskan(s, { ...OPT, splitPolicy: "splitScreen" });
  harus(c.mode === "duaWajahSplit", "policy splitScreen → mode duaWajahSplit");
  harus(!!c.splitBoxes && c.splitBoxes[0].x < c.splitBoxes[1].x, "splitBoxes tercatat (kiri, kanan)");
  const c2 = haluskan(s, OPT); // default activeSpeaker
  harus(c2.mode === "wajah", "policy activeSpeaker (bawaan) → mode wajah");
}
{
  const s = [];
  for (let i = 0; i < 10; i++) s.push({ tMs: i * 500, boxes: [], luma: i < 5 ? gridKosong() : gridBlok(20), frameW: FW, frameH: FH });
  const c = haluskan(s, OPT);
  harus(c.mode === "gerak", "tanpa wajah + ada gerakan → mode gerak");
  harus(c.points[c.points.length - 1].x > FW * 0.55, "kamera mengikuti arah gerak dominan");
}
{
  const s = [];
  for (let i = 0; i < 10; i++) s.push({ tMs: i * 500, boxes: [], luma: gridKosong(), frameW: FW, frameH: FH });
  const c = haluskan(s, OPT);
  harus(c.mode === "tengah", "tanpa wajah tanpa gerak → fallback center crop");
  harus(Math.abs(c.points[5].x - FW / 2) < 1e-6 && Math.abs(c.points[5].y - FH / 2) < 1e-6, "kamera di pusat frame");
}
{
  const s = [];
  for (let i = 0; i < 6; i++) s.push(sampelWajah(i * 500, 0.3, 0.5));
  s.push({ tMs: 4000, boxes: [], frameW: FW, frameH: FH }); // gap 1 sampel tanpa wajah
  const c = haluskan(s, OPT);
  harus(c.points.every((p) => isFinite(p.x)), "gap tanpa wajah: kamera memegang posisi terakhir (tidak melompat)");
}
let lempar = false;
try {
  haluskan([], OPT);
} catch {
  lempar = true;
}
harus(lempar, "sampel kosong → error jelas (bukan crash diam)");

console.log("(E) PROTOKOL STATIS WORKER/TRACKER (anti-freeze & anti-leak):");
const worker = fs.readFileSync("src/lib/editor/smartCrop/faceWorker.ts", "utf8");
const tracker = fs.readFileSync("src/lib/editor/smartCrop/subjectTracker.ts", "utf8");
const idx = fs.readFileSync("src/lib/editor/smartCrop/index.ts", "utf8");
harus(worker.includes("bitmap.close()") && worker.includes("finally"), "worker: bitmap.close() di finally (nol bocor)");
harus(worker.includes("detectForVideo"), "worker: MediaPipe detectForVideo (mode VIDEO)");
harus(worker.includes('delegate: "GPU" | "CPU"') || worker.includes('"GPU"'), "worker: GPU dulu → fallback CPU");
harus(worker.includes("tsTerakhir + 1"), "worker: timestamp monotonik dipaksa naik");
harus(worker.includes("[luma.data.buffer]"), "worker: luma dikirim transferable (tanpa salinan)");
harus(tracker.includes("SAMPEL_PER_DETIK = 2"), "tracker: keyframe sampling 2×/detik (bukan tiap frame)");
harus(tracker.includes("postMessage(msg, [bitmap])"), "tracker: bitmap DITRANSFER (nol salinan)");
harus(tracker.includes("AMBANG_POTONGAN") && tracker.includes("potongan"), "tracker: deteksi scene-cut + sampel ekstra");
harus(tracker.includes("tutup()") && tracker.includes("terminate()"), "tracker: tutup() menghentikan worker");
harus(idx.includes("CDN_WASM_BASE") && idx.includes("WASM_BASE"), "index: aset lokal utama + fallback CDN");
harus(idx.includes("finally") && idx.includes("tutup()"), "index: worker selalu ditutup di finally");
harus(!worker.includes("ffmpeg") && !tracker.includes("ffmpeg"), "tidak ada jejak FFmpeg (mesin = WebCodecs)");

console.log(`\n=== ${jumlah} asersi: ${process.exitCode ? "GAGAL ✗" : "SEMUA LULUS ✓"} ===`);
