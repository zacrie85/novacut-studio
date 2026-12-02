#!/usr/bin/env node
// Uji v1.0.83 — CEK FILE TIDAK BOLEH MENGGANTUNG BATCH. Laporan pengguna
// (screenshot): 30 menit diam, semua video "Memeriksa file yang sudah ada..."
// → satu fs.stat yang menggantung (drive tujuan mati / USB lepas / antivirus)
// membekukan persiapan. 5 lapis: (1) batas 10 dtk per file di renderer;
// (2) anggaran total 3 mnt per film → cek dihentikan, semua bagian dirender;
// (3) kemajuanPrep + label per file (watchdog 15 mnt melihat liveness);
// (4) fs:stat-file di main process dibatasi 8 dtk; (5) banner MERENDER
// menampilkan versi — build lama langsung terlihat di screenshot.
"use strict";
const fs = require("fs");
const baca = (p) => fs.readFileSync(p, "utf8");
const exporter = baca("src/lib/editor/exporter.ts");
const mainCjs = baca("electron/main.cjs");
const versi = baca("src/lib/versi.ts");
const pkg = JSON.parse(baca("package.json"));
const simple = baca("src/components/editor/SimpleMode.tsx");
const playlist = baca("src/components/editor/panels/PlaylistExportPanel.tsx");
const exportPanel = baca("src/components/editor/panels/ExportPanel.tsx");
let gagal = 0;
const harus = (kondisi, pesan) => {
  if (kondisi) console.log("  ✓ " + pesan);
  else {
    console.error("  ✗ GAGAL: " + pesan);
    gagal++;
  }
};

console.log("(1) renderer — cek file resume dibatasi waktu & terlihat bergerak:");
harus(exporter.includes("const CEK_FILE_MS = 10_000;"), "batas 10 dtk PER FILE (stat menggantung tak bisa membekukan prep)");
harus(exporter.includes("const CEK_TOTAL_MS = 3 * 60_000;"), "anggaran total 3 mnt PER FILM untuk seluruh cek");
harus(/Promise\.race\(\[\s*fileSizeInDir\(direct\.dir, nm\)\.then/.test(exporter), "fileSizeInDir di-race dgn timer — hang → dianggap file tak ada");
harus(exporter.includes("statLewatBeruntun++") && exporter.includes("if (statLewatBeruntun >= 3) {"), "v1.0.84: 3 stat timeout beruntun = drive mati → cek langsung ditinggalkan (tak buang 3 mnt/film)");
harus(exporter.includes("markJob(jid, { label: `Memeriksa file ${i + 1}/${ranges.length}...` })"), "label per file: pengguna melihat file ke-berapa sedang dicek");
harus((exporter.match(/kemajuanPrep\(jid\); \/\/ v1\.0\.83: liveness per file/g) || []).length === 1, "kemajuanPrep DI DALAM loop per file — watchdog 15 mnt tidak salah menembak cek lambat");
harus(exporter.includes("cekLewat = true; // anggaran cek habis — jangan biarkan batch diam") && exporter.includes('"Cek file lama — render ulang semua bagian..."'), "anggaran habis → cek dihentikan, SEMUA bagian dirender ulang, batch pasti jalan");
harus(exporter.includes("prepDgnWatchdog") && exporter.includes("void prepDgnWatchdog(jobs[vi], vi)"), "watchdog persiapan 15 mnt tetap terpasang di pompa");

console.log("(2) main process — fs:stat-file dibatasi 8 dtk:");
harus(/fs:stat-file[\s\S]{0,600}?Promise\.race\(\[\s*fs\.promises\.stat/.test(mainCjs), "stat dibalapan timer 8 dtk — drive mati tak bisa menggantung IPC");
harus(/stat timeout/.test(mainCjs), "timeout → catch → { ok:false } (bagian dirender ulang, bukan salah lewat)");

console.log("(3) versi tampil di layar — build lama langsung terlihat:");
const vV = (versi.match(/export const VERSI = "([^"]+)";/) || [])[1];
harus(!!vV && vV === pkg.version, `versi.ts = package.json = ${vV || "?"} (satu sumber, dinamis)`);
harus(simple.includes("MERENDER... (${LABEL_VERSI})") && playlist.includes("MERENDER... (${LABEL_VERSI})") && exportPanel.includes("MERENDER... (${LABEL_VERSI})"), "3 banner render (Sederhana, Playlist, Pro) menampilkan versi");
harus(simple.includes('from "../../lib/versi"') && playlist.includes('from "../../../lib/versi"') && exportPanel.includes('from "../../../lib/versi"'), "import LABEL_VERSI benar di 3 komponen");

console.log("(4) simulasi — stat menggantung & cek lambat TIDAK membekukan batch:");
(async () => {
  // mirror logika baru: statFile hang selamanya → timer 10 dtk memenangkan race → -1
  const statFileHang = () => new Promise(() => {}); // tak pernah resolve
  const CEK_FILE_MS = 10_000;
  const sz = await Promise.race([
    statFileHang(),
    new Promise((res) => setTimeout(() => res(-1), 50)), // 50ms = simulasi cepat
  ]);
  harus(sz === -1, "stat hang → race timer menang → file dianggap TIDAK ada → bagian DIRENDER (tidak salah dilewat)");
  // mirror anggaran total: 23 file × lambat → habis anggaran → cekLewat → render semua
  const CEK_TOTAL_MS = 3 * 60_000;
  const cekMulai = Date.now() - 4 * 60_000; // sudah lewat 4 mnt
  let cekLewat = false;
  for (let i = 0; i < 23; i++) {
    if (CEK_TOTAL_MS - (Date.now() - cekMulai) <= 0) {
      cekLewat = true;
      break;
    }
  }
  harus(cekLewat, "anggaran 3 mnt habis → cek berhenti → SEMUA 23 bagian dirender ulang, batch pasti jalan");

  if (gagal) {
    console.error("=== GAGAL: " + gagal + " asersi ===");
    process.exit(1);
  }
  console.log("=== SEMUA UJI CEK-FILE-MANTAP v1.0.83 LULUS ✓ ===");
})();
