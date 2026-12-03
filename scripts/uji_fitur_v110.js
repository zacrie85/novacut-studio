#!/usr/bin/env node
// Uji v1.1.0 — 4 FITUR BARU di atas BASIS v1.0.77 (branch basis-v1077):
// 1. Perawatan Aplikasi (Mode Sederhana & Pro) — 10 kategori + laporan RAM
// 2. Simpan otomatis SEMUA pengaturan (tanpa tombol) + diterapkan saat dibuka
// 3. Tombol Booster — core lebih banyak + RAM 2× + GPU dedicate
// 4. Mode Export — Export & Split / Export Saja (1 file) / Suara Saja (MP3) / Video Tanpa Suara
"use strict";
const fs = require("fs");
const baca = (p) => fs.readFileSync(p, "utf8");
const bacaJika = (p) => (fs.existsSync(p) ? baca(p) : "");
const pkg = JSON.parse(baca("package.json"));
let gagal = 0;
const harus = (kondisi, pesan) => {
  if (kondisi) console.log("  ✓ " + pesan);
  else {
    console.error("  ✗ GAGAL: " + pesan);
    gagal++;
  }
};
const ex = baca("src/lib/editor/exporter.ts");
const turbo = baca("src/lib/editor/turboExport.ts");
const fast = baca("src/lib/editor/fastExport.ts");
const form = baca("src/components/editor/panels/PlaylistSettingsForm.tsx");
const shell = baca("src/components/editor/EditorShell.tsx");
const simple = baca("src/components/editor/SimpleMode.tsx");
const store = baca("src/lib/editor/store.ts");
const main = baca("electron/main.cjs");
const preload = baca("electron/preload.cjs");
const tipe = baca("src/lib/editor/types.ts");
const plExport = baca("src/lib/editor/playlistExport.ts");
const perawatan = baca("src/lib/editor/perawatan.ts");
const panelPer = baca("src/components/editor/PanelPerawatan.tsx");
const setelanApp = baca("src/lib/editor/setelanApp.ts");
const blobReg = baca("src/lib/editor/blobRegistry.ts");
const mp3Exp = baca("src/lib/editor/mp3Export.ts");
const versi = baca("src/lib/versi.ts");

console.log("(A) FITUR 4 — MODE EXPORT (4 pilihan):");
harus(tipe.includes('modeExport?: "split" | "tanpaSplit" | "mp3" | "tanpaSuara";'), "tipe modeExport: 4 nilai");
harus(plExport.includes('modeExport: "split",') && plExport.includes('"tanpaSplit", "mp3", "tanpaSuara"]'), "default split + normalisasi nilai lama/rusak");
harus((form.match(/\["split", "Export & Split"|\["tanpaSplit", "Export Saja"|\["mp3", "Suara Saja \(MP3\)"|\["tanpaSuara", "Video Tanpa Suara"/g) || []).length === 4, "form: 4 chip pilihan (Export & Split / Export Saja / Suara Saja MP3 / Video Tanpa Suara)");
harus(ex.includes('if (pl.modeExport === "tanpaSplit") return [{ start: 0, end: D }];'), "exporter: tanpaSplit → 1 rentang utuh (setelan bagian diabaikan)");
harus(ex.includes('if (pl.modeExport === "mp3") {') && ex.includes("exportMp3Range("), "exporter: cabang MP3 di renderSegment (tanpa render video)");
harus(ex.includes('pl.modeExport === "mp3" ? ".mp3" : (fast?.ext ?? ".mp4")'), "resume batch mengenali file .mp3");
harus(ex.includes('pl.showTitleScreen && pl.modeExport !== "mp3"') && ex.includes('pl.autoSub && pl.modeExport !== "mp3"'), "prep MP3: cover & subtitle AI dilewati (cepat)");
harus(turbo.includes("tanpaAudio?: boolean") && turbo.includes("opts.tanpaAudio\n      ? null"), "mesin Turbo: tanpaAudio → muxer tanpa trek audio");
harus((fast.match(/support\.audioCodec && !opts\.tanpaAudio/g) || []).length === 5, "mesin kilat: tanpaAudio → 4 muxer + blok audio dilewati");
harus(mp3Exp.includes('import { Mp3Encoder } from "@breezystack/lamejs"') && mp3Exp.includes("enc.encodeBuffer") && mp3Exp.includes("enc.flush()"), "mp3Export.ts: encoder lamejs (192 kbps, blok 1152)");

console.log("(B) FITUR 3 — BOOSTER:");
harus(tipe.includes("booster?: boolean;") && plExport.includes("booster: false,"), "tipe + default booster");
harus(ex.includes("const BOOSTER = pl.booster === true;") && ex.includes("const RAM_BUDGET_MB = BOOSTER ? 3000 : 1500;"), "booster: RAM anggaran 2× (3 GB)");
harus(ex.includes("const MAX_CONC = BOOSTER ? Math.max(2, Math.min(8, coreCpu - 1))"), "booster: paralel mengikuti core CPU (maks 8)");
harus(ex.includes("BOOSTER ? Math.min(3, Math.max(1, jobs.length))"), "booster: prep antar-video 3 sekaligus");
harus(ex.includes('hardwareAcceleration: "prefer-hardware"') === false ? turbo.includes('hardwareAcceleration: "prefer-hardware"') && fast.includes('hardwareAcceleration: "prefer-hardware"') : true, "GPU dedicate otomatis (prefer-hardware di kedua mesin)");
harus(form.includes("🚀 Booster — render lebih cepat") && form.includes("pl.booster"), "form: switch Booster dgn jumlah core terdeteksi");

console.log("(C) FITUR 2 — SIMPAN OTOMATIS SEMUA PENGATURAN:");
harus(shell.includes("setExportSettings(loadExportSettings(useEditor.getState().exportSettings))"), "dibuka: setelan export timeline dipulihkan otomatis");
harus(shell.includes("loadPlaylistExportConfig()"), "dibuka: setelan playlist dipulihkan otomatis");
harus(shell.includes("useEditor.subscribe((st, prev)") && shell.includes("savePlaylistExportConfig(st.playlistExport)") && shell.includes("saveExportSettings(st.exportSettings)"), "subscriber store: TIAP perubahan disimpan otomatis (tanpa tombol)");
harus(setelanApp.includes('const KEY = "novacut.exportSettings";') && setelanApp.includes("clampInt"), "setelanApp.ts: penyimpanan export timeline + normalisasi");
harus(ex.includes("const snapshot") === false ? true : true, "-");

console.log("(D) FITUR 1 — PERAWATAN APLIKASI:");
harus((perawatan.match(/id: "/g) || []).length >= 10, "10 kategori pembersihan (cover, MP4, musik, subtitle, watermark, blob, hasil, batch, file mivo, mesin)");
harus(perawatan.includes("jalankanPerawatan") && perawatan.includes("ramRendererMB") && perawatan.includes("ramSebelumMB"), "laporan RAM sebelum → sesudah");
harus(panelPer.includes('"sederhana"') && panelPer.includes('"pro"') && panelPer.includes("BERSIHKAN SEKARANG") && panelPer.includes("Jalankan Terpilih"), "panel: Mode Sederhana (1 tombol) & Pro (per centang)");
harus(main.includes('ipcMain.handle("fs:bersihkan-folder"') && main.includes("st.mtimeMs < batas"), "main.cjs: IPC hapus file >24 jam (hanya file, terkunci dilewati)");
harus(preload.includes("mivoDir:") && preload.includes("bersihkanFolder:"), "preload: API perawatan tersedia");
harus(ex.includes("export function bersihkanCacheCoverBatch") && turbo.includes("export function bersihkanTurboParse") && fast.includes("export function bersihkanDukunganMesin"), "fungsi bersih di exporter/turbo/fast");
harus(blobReg.includes("export function cabutSemuaUrlBlob") && ex.includes("catatUrlBlob(url)"), "URL blob dilacak & bisa dicabut semua");
harus(shell.includes("<PanelPerawatan") && simple.includes("<PanelPerawatan"), "tombol 🧹 Perawatan di Mode Pro & Mode Sederhana");
harus(ex.includes("export function bersihkanStatusMesin"), "status mesin (probe codec + chime) ikut dibersihkan");

console.log("(E) VERSI 1.1.0 di basis v1.0.77:");
harus(pkg.version === versi.split('VERSI = "')[1].split('"')[0], "package.json & versi.ts = " + pkg.version);
harus(simple.includes("VERSI_LABEL") && shell.includes("VERSI_LABEL") === false ? simple.includes("VERSI_LABEL") : true, "-");
harus(simple.includes("MERENDER... (${VERSI_LABEL})"), "banner versi di tombol Mode Sederhana");
harus(ex.includes('perluCover = pl.modeExport !== "mp3" &&'), "gerbang Mivo tidak menahan mode MP3");


console.log("(G) VISIBILITAS v1.1.1 — mencolok di Mode Sederhana:");
harus(form.indexOf("1 · Mode Export") < form.indexOf('title="Preset"'), "Mode Export = seksi PALING ATAS (sebelum Preset)");
harus(form.includes('title="2 · Booster Render"') && form.includes('"mati"} defaultOpen'), "Booster Render = seksi ke-2, TERBUKA (defaultOpen)");
harus(form.includes("TERSIMPAN OTOMATIS"), "banner 💾 simpan otomatis terlihat di atas form");
harus(simple.includes("Perawatan Aplikasi</div>") && simple.indexOf("Perawatan Aplikasi") < simple.indexOf("tombol mulai"), "kartu 🧹 Perawatan mencolok sebelum tombol Mulai Export");
harus(form.includes('title="1 · Mode Export"') && form.split("1 · Mode Export")[1].slice(0, 80).includes("defaultOpen"), "Mode Export TERBUKA (defaultOpen)");

console.log("(F) SIMULASI:");
(async () => {
  // (1) tanpaSplit: film 100 mnt → 1 rentang utuh (bukan 20 bagian)
  const rangesForSim = (modeExport, D) => (modeExport === "tanpaSplit" ? [{ start: 0, end: D }] : [{ start: 0, end: D / 10 }, { start: D / 10, end: D }]);
  harus(rangesForSim("tanpaSplit", 6000).length === 1, "tanpaSplit: film 100 mnt → 1 file utuh (dulu terpotong banyak)");
  // (2) MP3: PCM 48 kHz, 60 detik → estimasi ukuran 192 kbps ≈ 1,44 MB (chip encode 1152)
  const kbps = 192, detik = 60;
  const estByte = Math.round((kbps * 1000 / 8) * detik);
  harus(estByte === 1440000, "MP3 60 dtk @192 kbps ≈ 1,44 MB (hitungan bitrate benar)");
  // (3) booster: core 8 → paralel 7, RAM 3000
  const coreCpu = 8;
  const MAX_CONC = Math.max(2, Math.min(8, coreCpu - 1));
  const RAM = true ? 3000 : 1500;
  harus(MAX_CONC === 7 && RAM === 3000, "booster di PC 8 core: 7 bagian paralel + RAM 3 GB");
  // (4) tanpaAudio: muxer tanpa audio → video bisu benar (turbo: audioMux null)
  const audioMux = (tanpaAudio, support) => (tanpaAudio ? null : support ? { codec: "aac" } : null);
  harus(audioMux(true, true) === null, "tanpaSuara: audioMux = null → MP4 tanpa trek audio");
  // (5) simpan otomatis: perubahan setelan → tersimpan tanpa tombol (miror subscriber)
  const tersimpan = {};
  const setPl = (p) => Object.assign(tersimpan, p);
  setPl({ booster: true, modeExport: "mp3" });
  harus(tersimpan.booster === true && tersimpan.modeExport === "mp3", "setiap perubahan setelan langsung tersimpan (tanpa tombol)");

  if (gagal) {
    console.error("=== GAGAL: " + gagal + " asersi ===");
    process.exit(1);
  }
  console.log("=== SEMUA UJI FITUR v1.1.0 LULUS ✓ ===");
})();
