// ============================================================
// UJI AI TRACK — regresi offline AI Smart Track (Tahap 2)
// Dijalankan dengan BUN (butuh transpile TS): bun scripts/uji_ai_track.js
// Menguji matematika MURNI frameLayout.ts (kurva → layout frame) +
// protokol statis jalur ekspor (engine/exporter/store/UI/runAnalysis).
// Tidak butuh model, jaringan, atau video sungguhan.
// ============================================================
const { aiCurveSaat, aiFrameLayout, jendelaCropUntuk } = require("../src/lib/editor/smartCrop/frameLayout.ts");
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
const baca = (p) => fs.readFileSync(p, "utf8");
const dekat = (a, b, eps = 1e-6) => Math.abs(a - b) <= eps;

// kurva uji: subjek pindah kiri (x=320) → kanan (x=960) pada 0..10 dtk
const KURVA = {
  points: [
    { tMs: 0, x: 320, y: 360 },
    { tMs: 10000, x: 960, y: 360 },
  ],
  cropW: 405,
  cropH: 720,
  frameW: 1280,
  frameH: 720,
};

console.log("(A) KURVA PER WAKTU (aiCurveSaat):");
harus(aiCurveSaat(KURVA, -500).x === 320, "sebelum sampel pertama → dijepit ke titik pertama");
harus(aiCurveSaat(KURVA, 12000).x === 960, "sesudah sampel terakhir → dijepit ke titik terakhir");
harus(dekat(aiCurveSaat(KURVA, 5000).x, 640), "tengah → interpolasi linier tepat (640)");
harus(dekat(aiCurveSaat(KURVA, 2500).x, 480), "kuartal → interpolasi tepat (480)");
harus(aiCurveSaat(KURVA, 5000).y === 360, "y tak berubah tetap 360");
harus(aiCurveSaat({ points: [] }, 123).x === 0 && aiCurveSaat({ points: [] }, 123).y === 0, "kurva kosong → (0,0) aman");
const banyak = { points: Array.from({ length: 21 }, (_, i) => ({ tMs: i * 500, x: i * 10, y: 0 })), cropW: 1, cropH: 1, frameW: 1, frameH: 1 };
harus(dekat(aiCurveSaat(banyak, 5320).x, 106.4, 0.01), "pencarian biner 21 titik presisi (5.32 dtk → 106.4)");

console.log("(B) LAYOUT FRAME (aiFrameLayout) — out 1080×1920:");
const L = aiFrameLayout(KURVA, { tMs: 0, x: 320, y: 360 }, 1080, 1920);
const skala = 1080 / KURVA.cropW; // jendela crop mengisi penuh lebar output
harus(dekat(L.dw, KURVA.frameW * skala, 1e-4), "lebar gambar = frame sumber × skala");
harus(dekat(L.dh, KURVA.frameH * skala, 1e-4), "tinggi gambar = frame sumber × skala");
harus(dekat(L.dx + 320 * skala, 540, 1e-4), "pusat jendela crop (x) → pusat output (540)");
harus(dekat(L.dy + 360 * skala, 960, 1e-4), "pusat jendela crop (y) → pusat output (960)");
const L2 = aiFrameLayout(KURVA, { tMs: 0, x: 320, y: 360 }, 1080, 1080); // aspek beda (1:1)
harus(dekat(Math.max(L2.dw / 1080, L2.dh / 1080) >= 1 ? 1 : 0, 1), "aspek mismatch → semantik cover (output tertutup penuh)");
harus(L2.dw >= 1080 && L2.dh >= 1080, "frame sumber tetap menutup keluaran 1:1 tanpa celah hitam");

console.log("(C) JENDELA CROP (jendelaCropUntuk):");
const j1 = jendelaCropUntuk(1280, 720, 1080, 1920);
harus(dekat(j1.cropH, 720) && dekat(j1.cropW, 405, 0.01), "sumber 16:9 → output 9:16: tinggi penuh, lebar 405");
const j2 = jendelaCropUntuk(720, 1280, 720, 1280);
harus(dekat(j2.cropW, 720) && dekat(j2.cropH, 1280), "sumber portrait = output → jendela penuh");
const j3 = jendelaCropUntuk(1000, 1000, 1080, 1920);
harus(dekat(j3.cropH, 1000) && dekat(j3.cropW, 562.5, 0.01), "sumber 1:1 → 9:16: jendela selebar 562.5");
const j4 = jendelaCropUntuk(720, 1280, 1080, 1080);
harus(dekat(j4.cropW, 720) && dekat(j4.cropH, 720), "sumber portrait → output 1:1: lebar penuh");

console.log("(D) STATIS engine.ts — kurva diterapkan per frame:");
const eng = baca("src/lib/editor/engine.ts");
harus(eng.includes('import { aiCurveSaat, aiFrameLayout } from "./smartCrop/frameLayout"'), "engine mengimpor matematika kurva");
harus(eng.includes("clip.aiCurve") && eng.includes("ai.points.length > 0"), "guard kurva per klip (ada & tak kosong)");
harus(eng.includes("src instanceof VideoFrame ? src.timestamp / 1000") , "mesin TURBO: waktu sumber dari VideoFrame.timestamp");
harus(eng.includes('"currentTime" in src'), "mesin kilat: waktu sumber dari elemen <video>.currentTime");
harus(eng.includes("} else {") && eng.includes("framingLayout(sw, sh, w, h, clip.zoom ?? 1, clip.kind === \"image\" ? ZOOM_GAMBAR_MIN : 1, clip.scaleW ?? 1, clip.scaleH ?? 1)"), "tanpa kurva → jalur lama (zoom/pan statis) UTUH (v1.1.6: minZoom + stretch gambar)");

console.log("(E) STATIS exporter.ts — analisa sekali per film + fallback aman:");
const exp = baca("src/lib/editor/exporter.ts");
harus(exp.includes('import { analisaFilmAi } from "./smartCrop/runAnalysis"'), "exporter mengimpor jembatan analisa");
harus(exp.includes("buildBatchClip = (job: BatchJob, aiCurve?: AiCurveSlim)") || exp.includes("buildBatchClip = (job: BatchJob, aiCurve?: AiCurveSlim)"), "buildBatchClip menerima kurva");
harus(exp.includes("...(aiCurve ? { aiCurve } : {})"), "kurva menempel pada klip batch");
harus(exp.includes("enAi.aiTrack && pl.modeExport !== \"mp3\"") && exp.includes('job.asset.type === "video"'), "analisa hanya saat AI aktif + video + bukan MP3");
harus(exp.includes("AI Smart Track: menganalisa"), "progres analisa terlihat di label pekerjaan");
harus(exp.includes("— pakai crop statis"), "gagal analisa → jatuh ke crop statis (batch tak berhenti)");
harus(exp.includes("clip.aiCurve = kurva"), "kurva siap dipasang ke klip");

console.log("(F) STATIS runAnalysis.ts — batas waktu + elemen dibersihkan:");
const ra = baca("src/lib/editor/smartCrop/runAnalysis.ts");
harus(ra.includes("Promise.race([kerja, batas])"), "analisa di-race dengan batas total");
harus(ra.includes("batasMs ?? 15 * 60_000"), "batas total bawaan 15 menit per film");
harus(ra.includes("el.removeAttribute(\"src\")") && ra.includes("el.load()") && ra.includes("el.remove()"), "elemen video dibersihkan di finally (tanpa dekoder bocor)");
harus(ra.includes("sampelPerDetik: o.sampelPerDetik ?? 0.5"), "bawaan 0.5 sampel/dtk (film panjang tak menua)");
harus(ra.includes("metadata film tidak termuat 30 dtk"), "metadata macet dibatasi 30 dtk");
harus(ra.includes("jendelaCropUntuk(el.videoWidth"), "jendela crop dihitung dari dimensi sumber & output");

console.log("(G) STATIS playlistExport.ts + store.ts — setelan tersimpan & aman data lama:");
const plx = baca("src/lib/editor/playlistExport.ts");
harus(plx.includes("aiTrack: false") && plx.includes('aiFocus: "activeSpeaker" as const'), "bawaan AI MATI (perilaku lama utuh)");
harus(plx.includes("aiTrack: !!e?.aiTrack") && plx.includes('aiFocus: e?.aiFocus === "splitScreen"'), "normalizeEnhance aman utk data lama");
const sto = baca("src/lib/editor/store.ts");
harus(sto.includes("setClipAiCurve: (id: string, curve: AiCurveSlim | null) => void"), "aksi setClipAiCurve bertipe");
harus(sto.includes("delete tanpaAi.aiCurve"), "null/reset MENGHAPUS kurva (bukan menyimpan undefined)");
harus(sto.split("delete tanpaAi.aiCurve").length - 1 >= 2, "reset framing & matikan AI keduanya menghapus kurva");

console.log("(H) STATIS UI — tombol AI SMART TRACK di kedua panel:");
const fr = baca("src/components/editor/FramingControls.tsx");
harus(fr.split("AI SMART TRACK").length - 1 >= 2, "tombol AI SMART TRACK muncul di klip timeline & playlist");
harus(fr.includes("patch({ aiTrack: !en.aiTrack })"), "playlist: toggle AI menulis ke setelan tersimpan");
harus(fr.includes('patch({ aiFocus: "activeSpeaker" })') && fr.includes('patch({ aiFocus: "splitScreen" })'), "dua kebijakan fokus bisa dipilih");
harus(fr.includes("setClipAiCurve(clip.id, kurva)"), "timeline: kurva hasil analisa dipasang ke klip");
harus(fr.includes("sampelPerDetik: 1"), "klip timeline: 1 sampel/dtk (interaktif, progres terlihat)");
harus(fr.includes("st.setClipAiCurve(clip.id, null)"), "klik ulang tombol = matikan AI");

console.log("(I) STATIS subjectTracker.ts — loler sampel 0.25:");
const stx = baca("src/lib/editor/smartCrop/subjectTracker.ts");
harus(stx.includes("Math.max(0.25, Math.min(4,"), "clamp sampelPerDetik 0.25..4 (batch 0.5 sah)");

console.log("(J) SIMULASI ALUR — subjek pindah kiri→kanan, kamera mengikuti:");
let subjekTetapTengah = true;
for (let f = 0; f <= 300; f += 30) {
  const tMs = (f / 300) * 10000; // f 0..300 → 0..10 dtk (kurva uji berakhir di 10000 ms)
  const titik = aiCurveSaat(KURVA, tMs); // kamera di posisi subjek
  const Lf = aiFrameLayout(KURVA, titik, 1080, 1920);
  // posisi subjek di layar output = (x_subjek) × skala + dx
  const subjekX = (320 + (960 - 320) * (tMs / 10000)) * skala;
  const layarX = subjekX + Lf.dx;
  if (Math.abs(layarX - 540) > 1.5) subjekTetapTengah = false;
}
harus(subjekTetapTengah, "subjek tetap di tengah layar sepanjang kurva (±1.5 px)");
const Lstatis = aiFrameLayout(KURVA, { tMs: 99999, x: 960, y: 360 }, 1080, 1920);
harus(dekat(Lstatis.dx + 960 * skala, 540, 1e-4), "ujung kurva (dijepit) juga tepat di tengah");

console.log("(L) STATIS v1.1.4 — AI SMART TRACK tampil SELALU di mode sederhana (tanpa syarat 9:16+fit):");
const fr4 = baca("src/components/editor/FramingControls.tsx");
harus(fr4.includes("export function PlaylistAiTrackControls"), "komponen mandiri PlaylistAiTrackControls diekspor");
harus(fr4.includes("patch({ aiTrack: !en.aiTrack })"), "seksi mandiri menulis setelan aiTrack tersimpan");
const psf = baca("src/components/editor/panels/PlaylistSettingsForm.tsx");
harus(psf.split("<PlaylistAiTrackControls").length - 1 === 1, "seksi AI dipasang TEPAT SEKALI di form setelan (tak dobel)");
harus(!/pl\.ratio === "9:16" && pl\.fitMode === "fit" && \(\s*\n?\s*<PlaylistAiTrackControls/.test(psf), "seksi AI TIDAK terbungkus syarat 9:16+fit (16:9/Isi penuh pun tampil)");
harus(fr4.includes("TIDAK lagi di sini"), "PlaylistFramingControls kembali zoom-only (tanpa AI dobel)");
const sim = baca("src/components/editor/SimpleMode.tsx");
harus(sim.includes("AI SMART TRACK"), "langkah 2 mode sederhana menyebut AI SMART TRACK di kotak info");

console.log("(K) VERSI — package.json ↔ versi.ts:");
const pkg = JSON.parse(fs.readFileSync("package.json", "utf8"));
const versi = baca("src/lib/versi.ts");
harus(versi.includes(`export const VERSI = "${pkg.version}"`), `versi.ts = package.json (${pkg.version})`);

console.log(`\n=== ${jumlah} asersi: ${process.exitCode ? "ADA YANG GAGAL ✗" : "SEMUA LULUS ✓"} ===`);
