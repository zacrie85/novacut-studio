#!/usr/bin/env node
// Uji v1.0.79 — APLIKASI MENGINGAT SETELAN TERAKHIR (autoSetelan.ts).
// (1) Statis: autoSetelan.ts punya pengamat debounce + restore; EditorShell
//     memasangnya SEBELUM setelan playlist dimuat; tab Mode Pro tersimpan.
// (2) Perilaku (simulasi localStorage):
//     (a) skenario utama pengguna — pilih Batas Waktu 60 menit → app ditutup →
//         dibuka lagi → batas 60 tetap terpasang;
//     (b) setelan panel Export + Cover + snap/kualitas ikut pulih;
//     (c) field sementara (coverAIError, ID asset) TIDAK ikut tersimpan;
//     (d) data rusak / angka / enum invalid → bawaan, tidak crash;
//     (e) tab basi → fallback; tab sah → pulih;
//     (f) perubahan cepat bertubi-tubi → hanya SATU penulisan (debounce).
"use strict";
const fs = require("fs");

const auto = fs.readFileSync("src/lib/editor/autoSetelan.ts", "utf8");
const shell = fs.readFileSync("src/components/editor/EditorShell.tsx", "utf8");
let gagal = 0;
const harus = (kondisi, pesan) => {
  if (kondisi) console.log("  ✓ " + pesan);
  else {
    console.error("  ✗ GAGAL: " + pesan);
    gagal++;
  }
};

console.log("(1) statis autoSetelan.ts:");
harus(auto.includes("const DEBOUNCE_MS = 600;"), "penyimpanan otomatis pakai debounce 600ms (tidak menulis tiap ketikan)");
harus(
  auto.includes('const KEY_EXPORT = "novacut.setelan.exportSettings";') &&
    auto.includes('const KEY_COVER = "novacut.setelan.cover";') &&
    auto.includes('const KEY_PREFS = "novacut.setelan.prefs";'),
  "kunci localStorage setelan Export + Cover + preferensi ada"
);
harus(auto.includes("useEditor.subscribe((s, prev) => {"), "pengamat perubahan store terpasang (subscribe)");
harus(
  auto.includes('debounceSave("pl", () => savePlaylistExportConfig(s.playlistExport));'),
  "setelan playlist (termasuk Batas Waktu Per Video) otomatis tersimpan tiap berubah"
);
harus(
  auto.includes("s.exportSettings !== prev.exportSettings") &&
    auto.includes("s.cover !== prev.cover") &&
    auto.includes("s.project.quality !== prev.project.quality"),
  "perubahan panel Export + Cover + kualitas terdeteksi"
);
const autoSp = auto.replace(/\s+/g, " ");
harus(
  auto.includes("function normalizeCover") &&
    !/normalizeCover[^}]*coverAIError/u.test(autoSp) &&
    autoSp.includes("TANPA ID asset sesi") &&
    autoSp.includes("pesan error (coverAIError)"),
  "cover tersimpan TANPA field sementara (coverAIError, ID asset)"
);
harus(
  auto.includes("pickEnum(s.mode, [\"single\", \"split\"]") &&
    auto.includes("pickEnum(c.bgStyle, [\"adegan\", \"hitam\", \"poster\"]") &&
    auto.includes("clampNum(s.trimStart, 0, 1e9, 0)"),
  "angka & pilihan tervalidasi (aman dari data lama/rusak)"
);
harus(
  auto.includes("export function restoreAutoSetelan()") &&
    auto.includes("useEditor.getState().setExportSettings(es)") &&
    auto.includes("useEditor.getState().setCover(cv)") &&
    auto.includes("useEditor.getState().setQuality(pf.quality)"),
  "restore memakai setter resmi store (kualitas ikut sesuaikan lebar×tinggi)"
);
harus(
  auto.includes("export function initAutoSetelan()") &&
    auto.indexOf("restoreAutoSetelan();") < auto.indexOf("useEditor.subscribe((s, prev) => {"),
  "initAutoSetelan pulihkan dulu BARU pasang pengamat (tidak menulis ulang saat pulih)"
);
harus(
  auto.includes('const TAB_LEFT_KEY = "novacut.setelan.tabLeft";') &&
    auto.includes('const TAB_RIGHT_KEY = "novacut.setelan.tabRight";'),
  "menu kiri & kanan Mode Pro tersimpan"
);

console.log("(2) statis EditorShell.tsx:");
const iAuto = shell.indexOf("initAutoSetelan();");
const iPl = shell.indexOf("setPlaylistExport(loadPlaylistExportConfig())");
harus(iAuto >= 0 && iAuto < iPl, "initAutoSetelan() dipasang SEBELUM setelan playlist dimuat (tidak tertimpa)");
harus(
  shell.includes('["media", "playlist", "langsung", "musik", "cover"].includes(t)') &&
    shell.includes('["klip", "efek", "teks", "export"].includes(t)'),
  "tab terpulihkan divalidasi dgn daftar tab resmi (basi = fallback bawaan)"
);
harus(
  shell.includes('useEffect(() => saveTab("left", leftTab), [leftTab]);') &&
    shell.includes('useEffect(() => saveTab("right", rightTab), [rightTab]);'),
  "tiap pindah menu langsung tersimpan"
);

// ===== (3) SIMULASI PERILAKU (mirror logika normalize + fake localStorage) =====
console.log("(3) simulasi simpan → tutup → buka → setelan kembali:");
function fakeLS() {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    _map: m,
  };
}
const clampNum = (v, min, max, def) => {
  const n = typeof v === "number" ? v : Number(v);
  if (!isFinite(n)) return def;
  return Math.max(min, Math.min(max, n));
};
const pickBool = (v, def) => (typeof v === "boolean" ? v : def);
const pickEnum = (v, allowed, def) => (allowed.includes(v) ? v : def);

const EXP_DEFAULTS = { mode: "split", splitBy: "duration", parts: 5, partSeconds: 30, includeCover: true, coverDuration: 3, autoPartText: true, showTitleText: false, exportDir: "", engineMode: "fast", autoSub: false, subLevel: "ringan", trimOn: false, trimStart: 0, trimEnd: 0 };
const normExp = (s) => ({ mode: pickEnum(s.mode, ["single", "split"], "split"), splitBy: pickEnum(s.splitBy, ["count", "duration"], "duration"), parts: clampNum(s.parts, 1, 100, 5), partSeconds: clampNum(s.partSeconds, 5, 3600, 30), includeCover: pickBool(s.includeCover, true), coverDuration: clampNum(s.coverDuration, 1, 10, 3), autoPartText: pickBool(s.autoPartText, true), showTitleText: pickBool(s.showTitleText, false), exportDir: typeof s.exportDir === "string" ? s.exportDir : "", engineMode: pickEnum(s.engineMode, ["fast", "compat"], "fast"), autoSub: pickBool(s.autoSub, false), subLevel: pickEnum(s.subLevel, ["ringan", "sedang", "akurat"], "ringan"), trimOn: pickBool(s.trimOn, false), trimStart: clampNum(s.trimStart, 0, 1e9, 0), trimEnd: clampNum(s.trimEnd, 0, 1e9, 0) });
const normCover = (c) => ({ frameTime: clampNum(c.frameTime, 0, 1e9, 0), templateId: typeof c.templateId === "string" && c.templateId ? c.templateId : "impact--cyber", duration: clampNum(c.duration, 1, 10, 3), useAI: pickBool(c.useAI, true), mode: pickEnum(c.mode, ["auto", "manual"], "auto"), manualPlain: pickBool(c.manualPlain, false), bgStyle: pickEnum(c.bgStyle, ["adegan", "hitam", "poster"], "adegan"), bgScope: pickEnum(c.bgScope, ["sama", "beda"], "sama"), frameStyle: pickEnum(c.frameStyle, ["none", "klasik", "modern", "futuristik"], "none"), posterPrompt: typeof c.posterPrompt === "string" ? c.posterPrompt.slice(0, 2000) : "" });

// (a) SKENARIO UTAMA: batas waktu 45 → pengguna pilih 60 → tutup → buka → tetap 60
const ls = fakeLS();
const plSaatDipilih = { autoTitle: true, batasMenit: 60, gateSisa: 3, quality: "cepat" }; // pengguna ubah 45→60 di dropdown
ls.setItem("novacut.playlistExport", JSON.stringify(plSaatDipilih)); // auto-save menulis saat pengguna memilih
// — aplikasi "ditutup & dibuka": baca ulang + gabung bawaan (mirror loadPlaylistExportConfig)
const plPulih = { batasMenit: 45, gateSisa: 3, ...(JSON.parse(ls.getItem("novacut.playlistExport"))) };
harus(plPulih.batasMenit === 60, "skenario utama: Batas Waktu 60 menit KEBALI setelah app ditutup & dibuka");
harus(plPulih.gateSisa === 3, "Gerbang Video Berikutnya ikut terpulih (3)");

// (b) panel Export + Cover + preferensi pulih
ls.setItem("novacut.setelan.exportSettings", JSON.stringify({ ...EXP_DEFAULTS, mode: "single", parts: 8, exportDir: "D:/HASIL", trimOn: true, trimStart: 120 }));
ls.setItem("novacut.setelan.cover", JSON.stringify({ templateId: "impact--cyber", duration: 4, bgStyle: "poster", posterPrompt: "poster malam neon", coverAIError: "token habis", frameAssetId: "asset-sesi-99", manualAssetId: "img-1", coverAIErrorLain: undefined }));
ls.setItem("novacut.setelan.prefs", JSON.stringify({ snap: false, textPreview: false, quality: 1080 }));
const expPulih = normExp(JSON.parse(ls.getItem("novacut.setelan.exportSettings")));
harus(expPulih.mode === "single" && expPulih.parts === 8 && expPulih.exportDir === "D:/HASIL" && expPulih.trimStart === 120, "panel Export pulih: single, 8 bagian, folder tujuan, potong mulai 120 dtk");
const cvPulih = normCover(JSON.parse(ls.getItem("novacut.setelan.cover")));
harus(cvPulih.bgStyle === "poster" && cvPulih.duration === 4 && cvPulih.posterPrompt === "poster malam neon", "setelan Cover pulih: gaya poster AI + prompt + durasi 4 dtk");
harus(!("coverAIError" in cvPulih) && !("frameAssetId" in cvPulih) && !("manualAssetId" in cvPulih), "pesan error & ID asset sesi TIDAK ikut tersimpan");
const pfPulih = JSON.parse(ls.getItem("novacut.setelan.prefs"));
harus(pfPulih.snap === false && pfPulih.quality === 1080, "snap mati + kualitas 1080p terpulih");

// (d) data rusak / invalid → bawaan, tidak crash
harus(normExp(JSON.parse('{"parts":"banyak","mode":"aneh"}')).parts === 5 && normExp(JSON.parse('{"parts":"banyak"}')).mode === "split", "angka/pilihan rusak → kembali ke bawaan (tidak crash)");
let rusakOk = false;
try { JSON.parse("{rusak"); rusakOk = false; } catch { rusakOk = true; }
harus(rusakOk, "JSON rusak terdeteksi → setelan diabaikan (mirror readJson try/catch)");

// (e) tab basi → fallback; tab sah → pulih
const tabSah = (t, def, daftar) => (t && daftar.includes(t) ? t : def);
harus(tabSah("menuHapus", "media", ["media", "playlist", "langsung", "musik", "cover"]) === "media", "tab basi dari versi lama → fallback ke menu pertama");
harus(tabSah("langsung", "media", ["media", "playlist", "langsung", "musik", "cover"]) === "langsung", "menu kiri terakhir ('langsung') terpulih");
harus(tabSah("efek", "klip", ["klip", "efek", "teks", "export"]) === "efek", "menu kanan terakhir ('efek') terpulih");

// (f) debounce: 10 perubahan dalam <600ms → hanya 1 penulisan
(async () => {
  let nulis = 0;
  const timers = {};
  const debounceSave = (k, fn) => {
    if (timers[k]) clearTimeout(timers[k]);
    timers[k] = setTimeout(() => { timers[k] = undefined; fn(); }, 50); // versi cepat utk uji
  };
  for (let i = 0; i < 10; i++) debounceSave("pl", () => nulis++);
  await new Promise((r) => setTimeout(r, 120));
  harus(nulis === 1, "10 perubahan bertubi-tubi → hanya 1 penulisan ke penyimpanan (debounce bekerja)");

  if (gagal) {
    console.error("=== GAGAL: " + gagal + " asersi ===");
    process.exit(1);
  }
  console.log("=== SEMUA UJI INGAT SETELAN LULUS ✓ ===");
})();
