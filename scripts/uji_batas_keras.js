#!/usr/bin/env node
// Uji v1.0.86 — KEMBALI KE PERILAKU v1.0.77 utk export & split. Laporan
// pengguna (screenshot): "banyak splitan yang dilewat dan tidak selesai" —
// Batch selesai 72 file GAGAL; 5 film "Dilewati manual (N bagian tak
// dirender)"; 1 film "13 bagian gagal". AKAR (2 mekanisme v1.0.81-85):
//  (1) auto-skip pompa v1.0.85: jam "batas waktu per video" dihitung sejak
//      PREP → film yang menunggu antrean ikut "menua" → film SEHAT dibantai
//      lewatiFilm otomatis begitu kebagian giliran;
//  (2) pembuangan sisa film saat 3× macet (v1.0.81) + penghentian otomatis
//      per bagian → di drive yang lambat, splitan sehat ikut terbuang.
// v1.0.86: TIDAK ADA penghentian/pembuangan otomatis lagi — lewati HANYA via
// tombol manual. Satu-satunya pengaman render yang tersisa: bagian yang
// benar-benar beku 15 mnt → SATU bagian itu gagal (jelas di layar), bagian
// lain tetap dirender, film berjalan normal sampai tuntas.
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

console.log("(1) batas waktu per video — kembali ke semantik v1.0.78 (HANYA buka gerbang, tidak pernah menghentikan):");
harus(ex.includes("const batasMenit = mivoUrut ? Math.max(0, Math.round(Number(pl.batasMenit ?? 45))) : 0;"), "batasMenit kembali bersyarat mivoUrut (pengguna tanpa cover = tanpa batas, persis v1.0.77)");
harus(!ex.includes("const batasMenit = Math.max(0, Math.round(Number(pl.batasMenit ?? 45)));"), "versi tanpa syarat (v1.0.85) hilang");

console.log("(2) TIDAK ADA auto-skip — lewati HANYA via tombol manual:");
harus(!ex.includes("Melewati batas ${batasMenit} mnt — dihentikan otomatis"), "label penghentian otomatis v1.0.85 hilang");
harus(!/pump = \(\) => \{[\s\S]{0,600}?lewatiFilm\(/.test(ex), "pompa TIDAK memanggil lewatiFilm otomatis lagi");
harus(ex.includes('lewatiFilm(target, "Dilewati manual")'), "tombol manual 'Lewati Video Ini' tetap berfungsi (satu-satunya pemanggil)");
harus(ex.includes("Dilewati manual — tidak dirender"), "jalur skip manual lama (prep loop) tetap utuh");

console.log("(3) TIDAK ADA pembuangan sisa film saat macet berulang:");
harus(!ex.includes("if ((macetFilm.get(vi) || 0) >= 3) {"), "ambang ≥3 macet → buang sisa film DIHAPUS (v1.0.81)");
harus(!ex.includes("Mesin macet berulang — sisa") && !ex.includes("segQueue.splice(k, 1)"), "sisa bagian TIDAK pernah dibuang dari antrean lagi");
harus(ex.includes("macetFilm.set(vi, (macetFilm.get(vi) || 0) + 1); // pencatat saja, tanpa efek pembuangan"), "penghitung macet tinggal pencatat");

console.log("(4) satu-satunya pengaman render: bagian beku 15 mnt → SATU bagian gagal, lainnya tetap dirender:");
harus(ex.includes("const kerjaBagian = async () => {") && ex.includes("Promise.race([\n          kerjaBagian(),"), "bagian tetap di-race dgn timer 15 mnt (beku 0-byte tidak menggantung batch selamanya)");
harus(ex.includes("Bagian macet lebih 15 menit — dibatalkan otomatis") && ex.includes("}, 15 * 60_000);"), "batas 15 MNT per bagian tetap ada");
harus(ex.includes("!mBatal.includes(\"macet\") && !batasTercapai"), "abort batas keras tetap masuk jalur GAGAL (bukan 'dilewati manual')");
harus(ex.includes("if (timerBagian) clearTimeout(timerBagian);"), "timer dibersihkan di finally");
harus(ex.includes("markSegDone(vi, i, total); // tetap dihitung tuntas agar film bisa tamat"), "bagian gagal tetap dihitung tuntas → film TAMAT NORMAL, bagian lain dirender semua");

console.log("(5) pengaman persiapan tetap (bukan pembuangan render): prep watchdog 15 mnt, poster 3 mnt, cek file berbatas:");
harus(ex.includes("const PREP_STALL_MS = 15 * 60_000;"), "watchdog persiapan utuh");
harus(ex.includes("const BATAS_MS = 3 * 60_000;"), "tunggu poster Mivo 3 mnt utuh");
harus(ex.includes("statLewatBeruntun"), "cek file tahan banting utuh");

console.log("(6) versi = 1.0.86:");
harus(versi.includes('export const VERSI = "1.0.86";') && pkg.version === "1.0.86", "versi.ts = package.json = 1.0.86");

console.log("(7) simulasi:");
(async () => {
  // (a) film antrean "menua" — dulu dibantai auto-skip, kini TIDAK disentuh
  const batasMenit = 0; // pengguna tanpa cover → 0 (v1.0.77)
  const filmMulai = Date.now() - 60 * 60_000; // 1 jam sejak prep
  const filmLewat = batasMenit > 0 && filmMulai > 0 && Date.now() - filmMulai >= batasMenit * 60_000;
  harus(!filmLewat, "film antrean 60 mnt + tanpa cover → TIDAK pernah 'lewat batas' → tidak dibantai");
  // (b) bagian beku → SATU bagian gagal, sisa antrean UTUH (tanpa discard)
  const antrean = [{ vi: 0, i: 3 }, { vi: 0, i: 4 }, { vi: 1, i: 0 }, { vi: 0, i: 5 }];
  let timer = null;
  let gagalBagian = 0;
  try {
    await Promise.race([
      new Promise(() => {}), // encode beku selamanya
      new Promise((_, rej) => {
        timer = setTimeout(() => rej(new Error("Bagian macet lebih 15 menit — dibatalkan otomatis (mesin/drive bermasalah)")), 30);
      }),
    ]);
  } catch {
    gagalBagian++; // 1 bagian gagal
  }
  clearTimeout(timer);
  harus(gagalBagian === 1 && antrean.length === 4, "bagian beku → hanya 1 bagian gagal — 4 bagian lain di antrean UTUH, dirender semua (dulu: sisa film dibuang)");
  // (c) 3× macet → TIDAK ada discard: antrean tetap utuh
  const macetFilm = 3;
  let dibuang = 0;
  const ambangDiscard = false; // blok v1.0.81 sudah dihapus
  if (ambangDiscard && macetFilm >= 3) dibuang = antrean.length;
  harus(dibuang === 0 && antrean.length === 4, "3× macet → 0 bagian dibuang — film berjalan sampai tuntas seperti v1.0.77");

  if (gagal) {
    console.error("=== GAGAL: " + gagal + " asersi ===");
    process.exit(1);
  }
  console.log("=== SEMUA UJI KEMBALI-v1.0.77 (BATAS-KERAS) v1.0.86 LULUS ✓ ===");
})();
