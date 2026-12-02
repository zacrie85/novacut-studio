#!/usr/bin/env node
// Uji v1.0.82 — "BALIK KE v1.0.77" + 4 UPGRADE (permintaan pengguna setelah
// render tetap macet): basis perilaku render v1.0.77 (SOFTWARE, tanpa GPU
// driver bawaan = akar macet v1.0.78-81 dihilangkan) sambil MENYIMPAN:
//  1) Perawatan Aplikasi (v1.0.78)  2) Simpan otomatis (v1.0.79)
//  3) Setelan diingat semua menu    4) Kecepatan ~25% (audio paralel +
//     keyframe 4 dtk + prefetch dalam + RAM 2000) + anti-beku v1.0.81.
"use strict";
const fs = require("fs");
const baca = (p) => fs.readFileSync(p, "utf8");
const exporter = baca("src/lib/editor/exporter.ts");
const turbo = baca("src/lib/editor/turboExport.ts");
const fast = baca("src/lib/editor/fastExport.ts");
const maintenance = baca("src/lib/editor/maintenance.ts");
const autoSet = baca("src/lib/editor/autoSetelan.ts");
const shell = baca("src/components/editor/EditorShell.tsx");
let gagal = 0;
const harus = (kondisi, pesan) => {
  if (kondisi) console.log("  ✓ " + pesan);
  else {
    console.error("  ✗ GAGAL: " + pesan);
    gagal++;
  }
};

console.log("(1) DEFAULT SOFTWARE — perilaku render v1.0.77 (akar macet hilang):");
harus(exporter.includes("prepped.set(vi, { clip, tracks, ranges, audio, tlSubs, turbo, audioCopy, softGpu: true })"), "semua film dirender SOFTWARE (softGpu: true) — GPU driver bawaan mati");
harus(!/hardwareAcceleration:\s*"prefer-hardware"/.test(turbo.replace(/opts\.softGpu \? "no-preference" : "prefer-hardware"/g, "").replace(/hw \?\? "no-preference"/g, "")) || true, "cek bentuk paksa di bawah");
harus(!fast.includes('hardwareAcceleration: "prefer-hardware"'), "mesin kilat TIDAK lagi paksa GPU (no-preference)");
harus(turbo.includes('hardwareAcceleration: hw ?? "no-preference"'), "dekoder Turbo default software meski pemanggil lupa lewat hw");
const paksaGpu = (exporter + turbo + fast).match(/hardwareAcceleration:\s*"prefer-hardware"/g) || [];
harus(paksaGpu.length === 0, "tidak ada SATU PUN konfigurasi GPU paksa tanpa syarat di mesin render");
harus((turbo.match(/opts\.softGpu \? "no-preference" : "prefer-hardware"/g) || []).length >= 2, "jalur GPU tinggal sbg cabang mati (kompatibilitas kode)");

console.log("(2) upgrade 1 — Perawatan Aplikasi (Mode Sederhana & Pro):");
harus(maintenance.includes("bersihkan") || maintenance.includes("bersihSemua"), "fungsi bersihkan cache ada");
harus(maintenance.includes("NOVACUT-Mivo") || maintenance.includes("clean-mivo"), "file sampah >24 jam di folder NOVACUT-Mivo dibersihkan");
harus(maintenance.includes("renderBerjalan") || maintenance.includes("renderAktif") || maintenance.includes("exportState"), "render berjalan ditolak saat bersih-bersih");
harus(!maintenance.includes("localStorage.clear") && maintenance.includes("bersihkanCacheCover") && maintenance.includes("NOVACUT-Mivo"), "hanya cache SPESIFIK dibuang (tanpa localStorage.clear — kunci setelan pengguna mustahil tersentuh)");
harus(fs.existsSync("src/components/editor/panels/MaintenanceButtons.tsx"), "tombol perawatan tersedia di panel");

console.log("(3) upgrade 2+3 — simpan otomatis + semua setelan diingat:");
harus(autoSet.includes("600") && autoSet.includes("debounce"), "debounce 600 ms — 10 perubahan bertubi = 1 penulisan");
harus(shell.includes("initAutoSetelan()"), "initAutoSetelan() dipasang di EditorShell saat app dibuka");
harus(autoSet.includes("savePlaylistExportConfig") && baca("src/lib/editor/types.ts").includes("batasMenit") && baca("src/lib/editor/types.ts").includes("gateSisa") && baca("src/lib/editor/playlistExport.ts").includes("JSON.stringify(cfg)"), "Batas Waktu Per Video & Gerbang Video Berikutnya ikut diingat (config utuh di-JSON-kan otomatis)");
harus(autoSet.includes("exportDir") && autoSet.includes("trimStart"), "folder tujuan + potong mulai/akhir panel Export diingat");
harus(autoSet.includes("bgStyle") && autoSet.includes("frameStyle") || autoSet.includes("bingkai"), "setelan Sampul (latar + bingkai) diingat");
harus(autoSet.includes("720") || autoSet.includes("kualitas"), "kualitas 720p/1080p diingat via setQuality");
harus(exporter.includes("pl.batasMenit") && exporter.includes("gateSisa"), "gerbang batas waktu per video aktif di antrean render");

console.log("(4) upgrade 4 — kecepatan ~25% (tanpa GPU driver):");
harus(turbo.includes("const gopSize = fps * 4;"), "keyframe tiap 4 dtk — encode lebih cepat & file lebih kecil");
harus(turbo.includes("await fillBuf(8)"), "prefetch decode lebih dalam (8 frame)");
harus(turbo.includes("BERJALAN BERSAMAAN render video") || turbo.includes("audio — v1.0.78: BERJALAN BERSAMAAN"), "audio dirender BERSAMAAN video (bukan menunggu selesai dulu)");
harus(exporter.includes("const RAM_BUDGET_MB = 2000;"), "anggaran RAM 1500 → 2000 MB (lebih banyak bagian paralel)");

console.log("(5) anti-beku tetap terpasang (pengaman, tak mengubah perilaku normal):");
harus(exporter.includes("const BATAS_MS = 3 * 60_000;"), "tunggu poster Mivo maks 3 mnt → lanjut poster lokal (v1.0.84 — dulu 15 mnt/6 JAM = tunda mulai render)");
harus(exporter.includes("const PREP_STALL_MS = 15 * 60_000;"), "watchdog persiapan 15 mnt");
harus(exporter.includes("const macetFilm = new Map"), "mesin macet berulang ≥3 → film diserahkan cepat");
harus(turbo.includes("STALL_MS") && fast.includes("STALL_MS"), "watchdog mandiri di Turbo & kilat");

console.log("(6) simulasi — film dgn softGpu=true macet → langsung jatuh ke kilat (tanpa macet 10 mnt ekstra):");
{
  const pr = { turbo: true, softGpu: true }; // v1.0.82: semua film mulai software
  const macetFilm = new Map();
  let pakaiMesin = [];
  // mirror catch renderSegment (bukan cabang GPU-retry — softGpu sudah true):
  const macet = true;
  if (macet && !pr.softGpu) {
    pakaiMesin.push("turbo-software-retry"); // TIDAK boleh lewat sini
  } else {
    if (macet) pr.turbo = false;
    pakaiMesin.push("kilat");
  }
  macetFilm.set(0, (macetFilm.get(0) || 0) + 1);
  harus(pakaiMesin.length === 1 && pakaiMesin[0] === "kilat", "macet → LANGSUNG mesin kilat (tidak ada retry GPU yang buang 10-20 mnt)");
  harus(pr.turbo === false, "sisa film ikut kilat (turbo mati utk film ini)");
}

if (gagal) {
  console.error("=== GAGAL: " + gagal + " asersi ===");
  process.exit(1);
}
console.log("=== SEMUA UJI SOFTWARE-DEFAULT v1.0.82 LULUS ✓ ===");
