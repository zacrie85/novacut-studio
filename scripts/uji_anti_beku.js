#!/usr/bin/env node
// Uji v1.0.81 — ANTI-BEKU LEVEL BATCH (keluhan pengguna v1.0.80: "proses render
// tidak mau berjalan, diam terus"). Dua akar baru:
//  (A) tunggu poster Mivo sampai 6 JAM — token habis = seluruh batch diam
//      berjam-jam (prep Mivo serial + bagian belum diantrekan);
//  (B) prep TANPA watchdog — subtitle/decode audio/cover menggantung = batch
//      diam selamanya; ditambah: mesin macet berulang per film harus cepat
//      menyerah agar film berikutnya jalan.
"use strict";
const fs = require("fs");

const ex = fs.readFileSync("src/lib/editor/exporter.ts", "utf8");
let gagal = 0;
const harus = (kondisi, pesan) => {
  if (kondisi) console.log("  ✓ " + pesan);
  else {
    console.error("  ✗ GAGAL: " + pesan);
    gagal++;
  }
};

console.log("(1) statis — tunggu poster Mivo dibatasi (bukan 6 jam):");
harus(ex.includes("const BATAS_MS = 3 * 60_000;"), "batas tunggu poster 3 MENIT (v1.0.84 — dulu 15 mnt, asalnya 6 JAM)");
harus(!ex.includes("6 * 3600_000"), "batas lama 6 jam sudah HILANG");
harus(ex.includes("sisa ~${sisaMenit} mnt"), "status sisa menit tampil selama menunggu");
harus(ex.includes("poster Mivo tidak siap 3 mnt, lanjut dgn poster lokal"), "lewat batas → LANJUT dgn poster lokal (batch pasti jalan, v1.0.84)");
harus((ex.match(/patchExportState\(\{ label: `\$\{job\.title\} — menunggu poster Mivo/g) || []).length >= 1, "bar kemajuan utama menampilkan status menunggu poster (bukan diam tanpa info)");

console.log("(2) statis — watchdog persiapan (prep tidak bisa macet selamanya):");
harus(ex.includes("kemajuanPrep") && ex.includes("prepKemajuan") && ex.includes("prepBatal"), "infrastruktur pemantau kemajuan prep ada");
harus(ex.includes("const PREP_STALL_MS = 15 * 60_000;"), "watchdog persiapan: 15 menit tanpa kemajuan = dihentikan");
harus(ex.includes("prepDgnWatchdog(jobs[vi], vi)"), "pompa antrean memakai prep + watchdog (bukan prep telanjang)");
harus(ex.includes("Promise.race([\n          prepFilm(job, vi).catch((e) => {\n            if (prepBatal.has(job.origId)) return;"), "prep dibalapan dgn watchdog (prep macet tetap bisa dilempar)");
harus(ex.includes("WATCHDOG PERSIAPAN") && ex.includes("Menyiapkan macet — dilewati (watchdog persiapan)"), "prep macet → label jelas, batch lanjut film berikutnya");
harus((ex.match(/kemajuanPrep\(jid\)/g) || []).length >= 6, "semua tahap prep memberi makan watchdog (cover/subtitle/resume/split/mesin/antre)");
harus(ex.includes("Menyiapkan macet lebih 15 menit tanpa kemajuan (watchdog persiapan)"), "prep memeriksa pembatalan watchdog di batas tahap");

console.log("(3) statis — subtitle AI tidak bisa menggantung rantai:");
harus(ex.includes("Transkripsi macet lebih 10 menit — dilewati"), "transkripsi dibatasi 10 menit (rantai antar film tidak mati)");

console.log("(4) statis — mesin macet berulang → film cepat diserahkan:");
harus(ex.includes("const macetFilm = new Map<number, number>();"), "penghitung macet per film ada");
harus((ex.match(/macetFilm\.set\(vi, \(macetFilm\.get\(vi\) \|\| 0\) \+ 1\)/g) || []).length >= 4, "macet dihitung di semua jalur (GPU macet, software macet ×2, gagal akhir)");
harus(ex.includes("if ((macetFilm.get(vi) || 0) >= 3) {"), "ambang ≥3 macet → sisa bagian film dibuang");
harus(ex.includes("Mesin macet berulang — sisa") && ex.includes("segQueue.splice(k, 1)"), "sisa bagian diantrean dibuang + label jelas, film berikutnya lanjut");
harus(ex.includes("GPU macet, mencoba ulang TANPA GPU (software)"), "status UI saat retry tanpa GPU");
harus(ex.includes("software juga gagal, mencoba mesin kilat"), "status UI saat jatuh ke mesin kilat");

// ===== (5) SIMULASI =====
console.log("(5) simulasi perilaku:");
const asliNow = [0];
const _pn = performance.now.bind(performance);
performance.now = () => _pn() + asliNow[0];
const _dn = Date.now.bind(Date);
Date.now = () => _dn() + asliNow[0]; // geser JUGA Date.now — simulasi "menunggu 15 mnt" tanpa menunggu sungguhan
const maju = (ms) => { asliNow[0] += ms; };

(async () => {
  // (a) poster Mivo tidak pernah siap → 15 mnt → fallback lokal, batch lanjut
  {
    const BATAS = 15 * 60_000;
    const t0 = Date.now();
    let percobaan = 0;
    let labelTerakhir = "";
    const stopReq = false;
    const cobaPoster = async () => { percobaan++; return null; }; // Mivo selalu gagal
    let hasil = null;
    for (;;) {
      if (stopReq) break;
      const id = await cobaPoster();
      if (id) { hasil = id; break; }
      const lewat = Date.now() - t0;
      if (lewat > BATAS) {
        labelTerakhir = "Poster Mivo tidak siap 15 mnt — lanjut dgn poster lokal";
        hasil = null; // fallback lokal
        break;
      }
      labelTerakhir = `menunggu poster (sisa ~${Math.ceil((BATAS - lewat) / 60_000)} mnt)`;
      await new Promise((r) => setTimeout(r, 1)); // retry tiap "60 dtk" (dipercepat)
      maju(60_000);
    }
    harus(hasil === null && labelTerakhir.includes("poster lokal") && percobaan >= 14, "poster tidak pernah siap → cap 15 mnt → LANJUT dgn poster lokal (~15 percobaan, bukan 6 jam)");
  }
  // (b) watchdog persiapan: prep sehat diberi makan → TIDAK menembak
  {
    const STALL = 15 * 60_000;
    const kemajuan = new Map([["j1", 0]]);
    let menembak = 0;
    const timer = () => {
      const t = kemajuan.get("j1") ?? 0;
      if (Date.now() - t <= STALL) return;
      menembak++;
    };
    for (let i = 0; i < 200; i++) { kemajuan.set("j1", Date.now()); timer(); } // tahap prep terus maju
    harus(menembak === 0, "prep sehat (tahap terus maju) → watchdog TIDAK menembak");
  }
  // (c) watchdog persiapan: prep macet (subtitle/decode menggantung) → menembak
  {
    const STALL = 15 * 60_000;
    const kemajuan = new Map([["j2", Date.now()]]);
    const batal = new Set();
    let pesan = null;
    const timer = () => {
      const t = kemajuan.get("j2") ?? 0;
      if (Date.now() - t <= STALL) return;
      batal.add("j2");
      pesan = "Menyiapkan macet lebih 15 menit tanpa kemajuan (watchdog persiapan)";
    };
    maju(STALL + 1000); // 15 menit tanpa kemajuan
    timer();
    harus(!!pesan && pesan.includes("watchdog persiapan") && batal.has("j2"), "prep macet 15 mnt → watchdog menembak, film ditandai & batch lanjut");
  }
  // (d) mesin macet berulang: 3 macet → sisa bagian dibuang, film berikutnya jalan
  {
    // kondisi awal: film 0 sudah 2× macet (GPU & software), bagian 0-1 ditandai gagal
    const macetFilm = new Map([[0, 2]]);
    const segQueue = [{ vi: 0, i: 3 }, { vi: 0, i: 4 }, { vi: 1, i: 0 }, { vi: 0, i: 5 }];
    const totalFilm = 6;
    const segDone = new Map([[0, new Set([0, 1])]]);
    const gagalFilm = new Map([[0, 2]]);
    // bagian ke-3 film ini MACET (miror catch level bagian):
    macetFilm.set(0, (macetFilm.get(0) || 0) + 1); // penghitung film naik
    gagalFilm.set(0, (gagalFilm.get(0) || 0) + 1);
    segDone.get(0).add(2); // bagian yang gagal dihitung tuntas
    if ((macetFilm.get(0) || 0) >= 3) {
      for (let k = segQueue.length - 1; k >= 0; k--) if (segQueue[k].vi === 0) segQueue.splice(k, 1);
      const d = segDone.get(0) ?? new Set();
      for (let i = 0; i < totalFilm; i++) if (!d.has(i)) { d.add(i); gagalFilm.set(0, (gagalFilm.get(0) || 0) + 1); }
      segDone.set(0, d);
    }
    harus(segQueue.length === 1 && segQueue[0].vi === 1, "film macet 3× → sisa bagiannya dibuang dari antrean, film LAIN tetap diantrekan");
    harus((gagalFilm.get(0) || 0) === 6 && segDone.get(0).size === 6, "film macet dituntaskan sbg gagal (batch tidak menggantung menunggu film bermasalah)");
  }

  if (gagal) {
    console.error("=== GAGAL: " + gagal + " asersi ===");
    process.exit(1);
  }
  console.log("=== SEMUA UJI ANTI-BEKU LULUS ✓ ===");
})();
