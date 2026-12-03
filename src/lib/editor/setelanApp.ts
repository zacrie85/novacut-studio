// NOVACUT Studio — v1.1.0 FITUR: SIMPAN OTOMATIS SEMUA PENGATURAN (tanpa tombol)
// Setelan export timeline (Mode Pro — mode split, jumlah bagian, engine, folder hasil,
// trim, dll.) kini ikut diingat: disimpan otomatis SETIAP berubah dan diterapkan
// otomatis saat aplikasi dibuka lagi. Pengguna tinggal memasukkan video.
// (Setelan playlist sudah punya simpanannya sendiri: playlistExport.ts)

import type { ExportSettings } from "./types";

const KEY = "novacut.exportSettings";

/** Muat setelan export timeline yang tersimpan — gabung dengan bawaan store
 * (dipanggil dengan objek bawaan sebagai dasar agar selalu lengkap). */
export function loadExportSettings(defaults: ExportSettings): ExportSettings {
  if (typeof window === "undefined") return defaults;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return defaults;
    const p = JSON.parse(raw) as Partial<ExportSettings>;
    // normalisasi tipe — aman dari data lama/rusak
    const mode = p.mode === "single" || p.mode === "split" ? p.mode : defaults.mode;
    const splitBy = p.splitBy === "count" || p.splitBy === "duration" ? p.splitBy : defaults.splitBy;
    const engineMode = p.engineMode === "fast" || p.engineMode === "compat" ? p.engineMode : defaults.engineMode;
    const subLevel = p.subLevel === "ringan" || p.subLevel === "sedang" || p.subLevel === "akurat" ? p.subLevel : defaults.subLevel;
    return {
      ...defaults,
      mode,
      splitBy,
      engineMode,
      subLevel,
      parts: clampInt(p.parts, 1, 500, defaults.parts),
      partSeconds: clampInt(p.partSeconds, 5, 3600, defaults.partSeconds),
      coverDuration: clampNum(p.coverDuration, 1, 10, defaults.coverDuration),
      includeCover: typeof p.includeCover === "boolean" ? p.includeCover : defaults.includeCover,
      autoPartText: typeof p.autoPartText === "boolean" ? p.autoPartText : defaults.autoPartText,
      showTitleText: typeof p.showTitleText === "boolean" ? p.showTitleText : defaults.showTitleText,
      exportDir: typeof p.exportDir === "string" ? p.exportDir : defaults.exportDir,
      autoSub: typeof p.autoSub === "boolean" ? p.autoSub : defaults.autoSub,
      trimOn: typeof p.trimOn === "boolean" ? p.trimOn : defaults.trimOn,
      trimStart: clampNum(p.trimStart, 0, 1e9, defaults.trimStart),
      trimEnd: clampNum(p.trimEnd, 0, 1e9, defaults.trimEnd),
    };
  } catch {
    return defaults;
  }
}

/** Simpan setelan export timeline — dipanggil OTOMATIS oleh subscriber store
 * (EditorShell) setiap setelan berubah; tidak butuh tombol. */
export function saveExportSettings(es: ExportSettings) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(es));
  } catch {
    /* penyimpanan penuh / diblokir — abaikan */
  }
}

function clampInt(v: unknown, min: number, max: number, def: number): number {
  const n = typeof v === "number" ? v : Number(v);
  if (!isFinite(n)) return def;
  return Math.max(min, Math.min(max, Math.round(n)));
}

function clampNum(v: unknown, min: number, max: number, def: number): number {
  const n = typeof v === "number" ? v : Number(v);
  if (!isFinite(n)) return def;
  return Math.max(min, Math.min(max, n));
}
