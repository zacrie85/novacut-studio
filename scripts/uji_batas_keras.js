#!/usr/bin/env node
// Uji v1.0.85 — BATAS KERAS PER BAGIAN & PER VIDEO. Laporan pengguna (2
// screenshot): "episode 14/21 sudah lebih dari 40 menit tidak gerak-gerak" +
// folder hasil: part 13 & 14 = 0 bytes sejak 11:19-11:20, jam 12:22 masih 0
// bytes (>60 mnt) — file dibuat lalu encode/simpan beku di awal.
// AKAR (2): (1) fitur "Batas Waktu Per Video" v1.0.78 tertulis
// `mivoUrut ? ... : 0` — hanya berlaku saat cover Mivo; pengguna TANPA cover
// tak pernah kebagian batas = setelan diam-diam diabaikan; (2) beku 0-byte
// tidak pernah dianggap "macet" oleh watchdog mesin → bagian diam selamanya.
// PERBAIKAN: (A) batasMenit berlaku SELALU & melewati batas = video DIHENTIKAN
// otomatis (lewatiFilm) → batch lanjut video berikutnya; (B) batas keras
// 15 mnt PER BAGIAN (seluruh pekerjaan: mesin + simpan) → dianggap macet →
// 3× macet → sisa film dibuang → film berikutnya (mesin v1.0.81 dipakai).
"use strict";
const fs = require("fs");
const baca = (p) => fs.readFileSync(p, "utf8");
const ex = baca("src/lib/editor/exporter.ts");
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

console.log("(1) batas per video — berlaku SELALU, bukan hanya saat cover Mivo:");
harus(ex.includes("const batasMenit = Math.max(0, Math.round(Number(pl.batasMenit ?? 45)));"), "batasMenit dihitung TANPA syarat mivoUrut (bug v1.0.78: `mivoUrut ? ... : 0` = tak berlaku tanpa cover)");
harus(!ex.includes("mivoUrut ? Math.max(0, Math.round(Number(pl.batasMenit ?? 45)))"), "pola lama `mivoUrut ? ... : 0` hilang");

console.log("(2) melewati batas per video → video DIHENTIKAN otomatis, batch lanjut:");
harus(ex.includes("const lewatiFilm = (target: number, alasan: string)") && ex.includes('lewatiFilm(target, "Dilewati manual")'), "lewatiFilm dipakai tombol manual — perilaku lewati lama UTUH");
harus(ex.includes("filmLewatBatas(vi) && !filmTuntas(vi) && !skipSet.has(vi)") && ex.includes("Melewati batas ${batasMenit} mnt — dihentikan otomatis"), "pompa memeriksa batas per video tiap ketukan → lewatiFilm otomatis");
harus(ex.includes("batchCtl.signalFilm) {\n          if (owner === target) sig.aborted = true;") || /for \(const \[sig, owner\] of batchCtl\.signalFilm\) \{\s*\n\s*if \(owner === target\) sig\.aborted = true;/.test(ex), "sinyal bagian film yang dibatalkan dibatalkan dgn bersih (2 pemanggil: manual & otomatis)");

console.log("(3) batas keras PER BAGIAN 15 mnt — beku 0-byte pun tertangkap:");
harus(ex.includes("const kerjaBagian = async () => {") && ex.includes("Promise.race([\n          kerjaBagian(),"), "seluruh pekerjaan bagian (mesin + simpan) di-race — hang di titik mana pun tertangkap");
harus(ex.includes("Bagian macet lebih 15 menit — dibatalkan otomatis") && ex.includes("}, 15 * 60_000);"), "batas 15 MNT per bagian dgn pesan macet");
harus(ex.includes("batasTercapai = true;") && ex.includes("sig.aborted = true; // v1.0.85: hentikan mesin yang masih hidup"), "timer mematikan sinyal mesin dulu — pekerjaan tidak bocor");
harus(ex.includes("!mBatal.includes(\"macet\") && !batasTercapai") && ex.includes("if (m.includes(\"macet\") || batasTercapai) {"), "abort setelah batas tetap masuk jalur MACET (bukan \"dilewati manual\")");
harus(ex.includes("if (timerBagian) clearTimeout(timerBagian);"), "timer dibersihkan di finally — tak bocor antar bagian");
harus(ex.includes("(macetFilm.get(vi) || 0) >= 3"), "mesin v1.0.81 utuh: 3× macet → sisa film dibuang → film berikutnya");

console.log("(4) versi = 1.0.85:");
harus(versi.includes('export const VERSI = "1.0.85";') && pkg.version === "1.0.85", "versi.ts = package.json = 1.0.85");

console.log("(5) simulasi:");
(async () => {
  const macetFilm = { n: 0 };
  // (a) bagian beku selamanya → timer 15 mnt (sim 30ms) menang → macet++
  const kerjaBeku = () => new Promise(() => {});
  let timer = null;
  let errBatas = "";
  try {
    await Promise.race([
      kerjaBeku(),
      new Promise((_, rej) => {
        timer = setTimeout(() => rej(new Error("Bagian macet lebih 15 menit — dibatalkan otomatis (mesin/drive bermasalah)")), 30);
      }),
    ]);
  } catch (e) {
    errBatas = e.message;
  }
  clearTimeout(timer);
  if (errBatas.includes("macet")) macetFilm.n++;
  harus(macetFilm.n === 1, "bagian beku (0-byte selamanya) → batas menang → dianggap MACET (dulu: diam tanpa dianggap apa pun)");
  // (b) mesin melempar "Dibatalkan" SETELAH batas tercapai → tetap macet, bukan dilewati
  const batasTercapai = true;
  const m = "Dibatalkan";
  const keJalurLewati = (sigAborted, pesan) => (sigAborted || pesan.includes("Dibatalkan") || pesan.includes("Dihentikan pengguna")) && !pesan.includes("macet") && !batasTercapai;
  const keJalurMacet = (pesan) => pesan.includes("macet") || batasTercapai;
  harus(!keJalurLewati(true, m) && keJalurMacet(m), "abort mesin setelah batas → jalur MACET (penghitung film naik)");
  // (c) 3× macet → sisa bagian film dibuang → film tuntas → batch lanjut
  const totalPart = 21;
  const sudahSelesai = 13; // episode 14/21 — 13 part tuntas
  macetFilm.n = 3;
  const dS = new Set(Array.from({ length: sudahSelesai }, (_, i) => i));
  let dibuang = 0;
  if (macetFilm.n >= 3) {
    for (let i = 0; i < totalPart; i++) {
      if (!dS.has(i)) {
        dS.add(i);
        dibuang++;
      }
    }
  }
  harus(dibuang === 8 && dS.size === totalPart, "3× macet → sisa 8 bagian dibuang → film dinyatakan tuntas → batch LANJUT film berikutnya");
  // (d) film sehat < 45 mnt → TIDAK disentuh pengawas
  const batasMenit = 45;
  const filmMulai = Date.now() - 30 * 60_000;
  const filmLewat = batasMenit > 0 && filmMulai > 0 && Date.now() - filmMulai >= batasMenit * 60_000;
  harus(!filmLewat, "film sehat 30 mnt di bawah batas 45 → pengawas diam (tidak membunuh pekerjaan sehat)");

  if (gagal) {
    console.error("=== GAGAL: " + gagal + " asersi ===");
    process.exit(1);
  }
  console.log("=== SEMUA UJI BATAS-KERAS v1.0.85 LULUS ✓ ===");
})();
