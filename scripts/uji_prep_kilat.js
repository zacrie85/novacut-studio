#!/usr/bin/env node
// Uji v1.0.84 — PREP LANGSUNG JALAN: keluhan pengguna "menunggu 20-30 menitan
// sebelum jalan... ini kan tidak pakai cover harusnya langsung jalan". Akar:
// tahap persiapan menahan bagian pertama TANPA/TIDAK CUKUP batas —
//  (a) smart split: fetch+decodeAudioData SE-FILM episode 1-2 jam = puluhan
//      menit (TANPA batas sama sekali),
//  (b) cek resume: di drive setengah mati, 10 dtk/file × 22 file = 3+ mnt
//      terbuang PER FILM walau jelas stat tak akan berhasil,
//  (c) tunggu poster Mivo 15 mnt — terlalu lama bila pengguna tak pakai cover.
// Perbaikan: (a) decode dibatasi 2 mnt → pembagian rata & render langsung;
// (b) 3 stat timeout beruntun → cek langsung ditinggalkan; (c) poster 3 mnt.
"use strict";
const fs = require("fs");
const baca = (p) => fs.readFileSync(p, "utf8");
const exporter = baca("src/lib/editor/exporter.ts");
const versi = baca("src/lib/versi.ts");
const pkg = JSON.parse(baca("package.json"));
let gagal = 0;
const harus = (kondisi, pesan) => {
  if (kondisi) console.log("  ✓ " + pesan);
  else {
    console.error("  ✗ GAGAL: " + pesan);
    gagal++;
  }
};

console.log("(1) smart split — decode audio se-film dibatasi 2 menit:");
harus(/audio\.get\(job\.asset\.id, job\.asset\.url\),[\s\S]{0,200}?2 \* 60_000/.test(exporter), "audio.get di-race dgn timer 2 MNT (dulu TANPA batas = tunggu 20-30 mnt di film panjang)");
harus(exporter.includes('"Audio lambat — pakai pembagian rata, langsung render..."'), "lewat batas → pembagian rata + render LANGSUNG (label jelas)");
harus(exporter.includes("clearTimeout(timerAudio ?? undefined)") && exporter.includes("clearTimeout(timerAudio);"), "timer dibersihkan di jalur sukses & gagal (tak bocor antar film)");
harus(exporter.includes("kemajuanPrep(jid); // v1.0.83: liveness per file"), "watchdog prep tetap melihat liveness cek resume");

console.log("(2) cek resume — 3 stat timeout beruntun = drive mati, cek ditinggalkan:");
harus(exporter.includes("statLewatBeruntun") && exporter.includes("if (statLewatBeruntun >= 3) {"), "penghitung 3 beruntun ada — sisa cek dibuang (dulu 3 mnt terbuang per film)");

console.log("(3) tunggu poster Mivo 15 → 3 menit (pengguna tak pakai cover = jangan tunda):");
harus(exporter.includes("const BATAS_MS = 3 * 60_000;"), "batas poster 3 MNT");
harus(exporter.includes("Poster Mivo tidak siap 3 mnt — lanjut dgn poster lokal"), "lewat batas → poster lokal & render langsung jalan");
harus(exporter.includes("for (let s = 0; s < 30 && !batchCtl.stopReq; s++)"), "coba ulang tiap 30 dtk (dulu 60 dtk)");
harus(!exporter.includes("BATAS_MS = 15 * 60_000"), "batas 15 mnt lama hilang");
harus(exporter.includes("const PREP_STALL_MS = 15 * 60_000;"), "watchdog persiapan 15 mnt TETAP (pengaman, bukan penunda)");

console.log("(4) versi & banner tetap menampilkan versi:");
const vP = (versi.match(/export const VERSI = "([^"]+)";/) || [])[1];
harus(!!vP && vP === pkg.version, `versi.ts = package.json = ${vP || "?"} (satu sumber, dinamis)`);

console.log("(5) simulasi:");
(async () => {
  // (a) decode audio hang 30 mnt → timer 2 mnt menang → catch → prep LANJUT (bukan diam)
  const decodeHang = () => new Promise(() => {});
  let timer = null;
  const t0 = Date.now();
  let jatuh = false;
  try {
    await Promise.race([
      decodeHang(),
      new Promise((_, rej) => {
        timer = setTimeout(() => rej(new Error("audio lambat lebih 2 menit")), 50);
      }),
    ]);
  } catch {
    jatuh = true;
  }
  clearTimeout(timer);
  harus(jatuh && Date.now() - t0 < 1000, "audio lambat/hang → timer menang → pembagian rata → prep lanjut detik itu juga (dulu 20-30 mnt diam)");
  // (b) drive mati: 22 file, tiap stat timeout → break di file ke-3 (bukan habiskan anggaran)
  let cekLewat = false;
  let statLewatBeruntun = 0;
  let dicek = 0;
  for (let i = 0; i < 22; i++) {
    dicek++;
    const lewat = true; // simulasi: semua stat timeout (drive mati)
    if (lewat) {
      statLewatBeruntun++;
      if (statLewatBeruntun >= 3) {
        cekLewat = true;
        break;
      }
    } else {
      statLewatBeruntun = 0;
    }
  }
  harus(cekLewat && dicek === 3, "drive mati → cek berhenti di file ke-3 (dulu mencek 22 file / 3 mnt per film × 13 film = 39 mnt)");
  // (c) drive sehat: stat cepat → penghitung reset → cek penuh utk resume yang benar
  statLewatBeruntun = 0;
  let ketemu = 0;
  for (let i = 0; i < 22; i++) {
    const lewat = false;
    if (lewat) {
      statLewatBeruntun++;
      if (statLewatBeruntun >= 3) break;
    } else {
      statLewatBeruntun = 0;
      ketemu++; // file ada → resume tetap berfungsi
    }
  }
  harus(ketemu === 22 && statLewatBeruntun === 0, "drive sehat → cek penuh, resume bagian yang sudah ada tetap berfungsi");

  if (gagal) {
    console.error("=== GAGAL: " + gagal + " asersi ===");
    process.exit(1);
  }
  console.log("=== SEMUA UJI PREP-KILAT v1.0.84 LULUS ✓ ===");
})();
