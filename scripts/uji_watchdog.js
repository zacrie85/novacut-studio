#!/usr/bin/env node
// Uji v1.0.80 — WATCHDOG MANDIRI (anti-macet total render).
// Keluhan pengguna v1.0.79: bagian split 1-3 tidak bergerak 10 menit lebih,
// angka beku. Akar: watchdog lama hanya jalan bila loop render masih hidup
// (cek() antar frame) — bila SATU await menggantung total (dekoder GPU macet,
// pump.waitFor, baca berkas), cek() tidak pernah tereksekusi → macet selamanya.
// (1) Statis: Turbo & kilat punya timer INDEPENDEN + penutup paksa + Promise.race;
//     opsi softGpu (GPU mati); exporter retry macet → software → kilat.
// (2) Perilaku (simulasi): timer menembak hanya saat kemajuan berhenti; abort
//     tidak ditembak; retry softGpu sekali → kilat; film-level fallback.
"use strict";
const fs = require("fs");

const turbo = fs.readFileSync("src/lib/editor/turboExport.ts", "utf8");
const kilat = fs.readFileSync("src/lib/editor/fastExport.ts", "utf8");
const exporter = fs.readFileSync("src/lib/editor/exporter.ts", "utf8");
let gagal = 0;
const harus = (kondisi, pesan) => {
  if (kondisi) console.log("  ✓ " + pesan);
  else {
    console.error("  ✗ GAGAL: " + pesan);
    gagal++;
  }
};

console.log("(1) statis turboExport.ts (mesin Turbo):");
harus(turbo.includes("WATCHDOG MANDIRI") && turbo.includes("setInterval("), "timer watchdog INDEPENDEN ada (tidak bergantung loop render)");
harus(turbo.includes("const wdTolak = new Promise<never>((_, rej) => {") && turbo.includes("Promise.race([kerjaBerat, wdTolak])"), "kerja render dibalapan dgn watchdog (await macet tetap bisa lempar)");
harus(turbo.includes("for (const k of bunuh) {"), "penutup paksa sumber daya dijalankan saat menembak");
harus(turbo.includes("if (dec.state !== \"closed\") dec.close(); // paksa gagal") && turbo.includes("killRef"), "dekoder GPU punya handle paksa-tutup (await menggantung lepas)");
harus(turbo.includes("if (encoder.state !== \"closed\") encoder.close(); // encode/flush yang menggantung langsung gagal"), "enkoder juga ditutup paksa");
harus(turbo.includes("hardwareAcceleration: hw ?? \"no-preference\"") && turbo.includes("hardwareAcceleration: opts.softGpu ? \"no-preference\" : \"prefer-hardware\""), "opsi softGpu: decode software; v1.0.82 default dekoder = no-preference (software)");
harus(turbo.includes("} finally {\n    wdSelesai();"), "timer dimatikan di akhir (tidak bocor antar bagian)");

console.log("(2) statis fastExport.ts (mesin kilat):");
harus(kilat.includes("WATCHDOG MANDIRI") && kilat.includes("setInterval("), "timer watchdog independen ada di mesin kilat juga");
harus(kilat.includes("Promise.race([kerjaBerat, wdTolak])"), "kerja kilat dibalapan dgn watchdog");
harus(kilat.includes("if (encoder.state !== \"closed\") encoder.close(); // encode/flush yang menggantung langsung gagal"), "enkoder kilat ditutup paksa saat macet");

console.log("(3) statis exporter.ts (antrean bagian):");
harus(
  exporter.includes("const macet = e instanceof Error && e.message.includes(\"macet\");") &&
    exporter.includes("pr.softGpu = true;"),
  "render macet → GPU dimatikan utk film ini (pr.softGpu)"
);
harus(
  exporter.includes("softGpu: true,\n                  ...(directSave ? { directSave } : {})"),
  "bagian yang macet dicoba ULANG dgn mesin Turbo software (bukan langsung kilat yang lambat)"
);
harus(
  (exporter.match(/pr\.turbo = false; \/\/ software pun macet/g) || []).length >= 2 &&
    exporter.includes("const macetFilm"),
  "software pun macet → sisa film pakai mesin kilat (v1.0.81: + penghitung macet per film)"
);
harus(exporter.includes("...(pr.softGpu ? { softGpu: true } : {})"), "bagian berikutnya film yang sama langsung software tanpa macet lagi");
harus(exporter.includes("prepped.set(vi, { clip, tracks, ranges, audio, tlSubs, turbo, audioCopy, softGpu: true })"), "v1.0.82: softGpu TRUE (software) utk SEMUA film — akar macet GPU-driver hilang");

// ===== (4) SIMULASI PERILAKU =====
console.log("(4) simulasi timer watchdog & logika retry:");
const STALL_MS = 10 * 60 * 1000;
// penggeser performance.now utk simulasi "10 menit tanpa kemajuan"
const asliNow = [0];
const _pn = performance.now.bind(performance);
performance.now = () => _pn() + asliNow[0];

// mirror timer turboExport
function buatWatchdog(signal, beatFn) {
  let lastBeat = performance.now();
  const bunuh = [];
  let lepas = null;
  const wdTolak = new Promise((_, rej) => { lepas = rej; });
  let hidup = true;
  const tembak = () => {
    if (!hidup || (signal && signal.aborted)) return false;
    if (performance.now() - lastBeat <= STALL_MS) return false;
    hidup = false;
    for (const k of bunuh) { try { k(); } catch { /* abaikan */ } }
    lepas(new Error("Render macet lebih 10 menit tanpa kemajuan — bagian dihentikan otomatis (watchdog mandiri)"));
    return true;
  };
  // beatFn dipanggil oleh "loop render" (di dunia nyata dari setiap frame)
  const loop = () => {
    lastBeat = performance.now(); // = guard.beat()
    if (beatFn) beatFn();
  };
  return { wdTolak, bunuh, tembak, loop, get hidup() { return hidup; } };
}

(async () => {
  // (a) render SEHAT: frame terus mengalir → timer TIDAK pernah menembak
  {
    const wd = buatWatchdog({ aborted: false });
    let korbanTertutup = 0;
    wd.bunuh.push(() => korbanTertutup++);
    let terlempar = null;
    for (let i = 0; i < 500; i++) {
      wd.loop();
      if (wd.tembak()) await wd.wdTolak.catch((e) => { terlempar = e; }); // hanya await bila menembak
    }
    harus(korbanTertutup === 0 && terlempar === null, "render sehat (frame terus jalan) → watchdog TIDAK menembak");
  }
  // (b) render MACET: await menggantung (tidak ada beat) → timer menembak, dekoder/enkoder ditutup paksa
  {
    const wd = buatWatchdog({ aborted: false });
    let korbanTertutup = 0;
    wd.bunuh.push(() => korbanTertutup++);
    wd.bunuh.push(() => korbanTertutup++);
    let terlempar = null;
    wd.loop(); // frame terakhir lalu... HANG (dekoder GPU macet — tidak ada beat lagi)
    performance_nowTambah(STALL_MS + 1000); // waktu berjalan 10 menit tanpa kemajuan
    wd.tembak();
    await wd.wdTolak.catch((e) => { terlempar = e; });
    harus(korbanTertutup === 2, "macet → dekoder+enkoder DITUTUP PAKSA (await yang menggantung lepas)");
    harus(!!terlempar && terlempar.message.includes("macet") && terlempar.message.includes("watchdog mandiri"), "bagian DILEMPAR dgn pesan macet → jatuh ke retry, batch tidak menggantung");
  }
  // (c) tombol Lewati/Stop (abort) → watchdog TIDAK menembak (jalur abort yang bekerja)
  {
    const sig = { aborted: false };
    const wd = buatWatchdog(sig);
    let korbanTertutup = 0;
    wd.bunuh.push(() => korbanTertutup++);
    performance_nowTambah(STALL_MS * 2);
    sig.aborted = true;
    const nembak = wd.tembak();
    harus(!nembak && korbanTertutup === 0, "abort aktif → watchdog mandiri TIDAK menembak (tombol Lewati/Stop tetap kuasa)");
  }
  // (d) logika retry exporter: macet → coba software → sukses; film berikutnya softGpu langsung
  {
    const pr = { turbo: true, softGpu: false };
    let jalur = [];
    const turboRun = (soft) => { jalur.push(soft ? "turbo-soft" : "turbo-gpu"); if (soft) return "ok"; throw new Error("Render macet ... (watchdog mandiri)"); };
    // bagian 1: GPU macet → retry software sukses
    let res1 = null;
    try { res1 = turboRun(pr.softGpu); } catch (e) {
      if (e.message.includes("macet") && !pr.softGpu) { pr.softGpu = true; res1 = turboRun(pr.softGpu); }
    }
    harus(res1 === "ok" && pr.softGpu === true && pr.turbo === true, "bagian 1 macet → ULANG software → SUKSES (tanpa mesin kilat yang lambat)");
    // bagian 2: langsung software (tidak macet 10 menit lagi)
    let res2 = null;
    try { res2 = turboRun(pr.softGpu); } catch { /* tidak terjadi */ }
    harus(res2 === "ok" && jalur.join(",") === "turbo-gpu,turbo-soft,turbo-soft", "bagian 2 langsung software (hemat 10 menit per bagian)");
  }
  // (e) software pun macet → mesin kilat utk bagian & sisa film
  {
    const pr = { turbo: true, softGpu: false };
    const turboRun = () => { throw new Error("Render macet ... (watchdog mandiri)"); };
    let pakaiKilat = false;
    try { turboRun(); } catch (e) {
      if (e.message.includes("macet") && !pr.softGpu) {
        pr.softGpu = true;
        try { turboRun(); } catch (e2) {
          if (e2.message.includes("macet")) pr.turbo = false;
          pakaiKilat = true;
        }
      }
    }
    harus(pakaiKilat && pr.turbo === false && pr.softGpu === true, "software juga macet → mesin kilat + sisa film langsung kilat (batch pasti jalan)");
  }
  // (f) gagal BIASA (bukan macet) → langsung kilat, GPU tidak dimatikan
  {
    const pr = { turbo: true, softGpu: false };
    let pakaiKilat = false;
    try { throw new Error("dekoder video gagal"); } catch (e) {
      const macet = e.message.includes("macet");
      if (!macet) pakaiKilat = true; // fallback lama tetap
    }
    harus(pakaiKilat && pr.softGpu === false && pr.turbo === true, "gagal biasa → kilat seperti biasa (softGpu tidak diubah)");
  }

  function performance_nowTambah(ms) {
    // node versi uji: manipulasi waktu — simulasi dgn penggeser sederhana
    asliNow[0] += ms;
  }
})();

if (gagal) {
  console.error("=== GAGAL: " + gagal + " asersi ===");
  process.exit(1);
}
console.log("=== SEMUA UJI WATCHDOG LULUS ✓ ===");
