// NOVACUT Studio - "Aplikasi mengingat setelan terakhir" (v1.0.79)
// Setiap perubahan setelan di Mode Sederhana / Mode Pro / menu manapun OTOMATIS
// tersimpan ke localStorage (debounce 600ms) dan dipulihkan saat aplikasi dibuka
// lagi — tanpa perlu menekan tombol apa pun. Tombol "Terapkan & Simpan Setelan"
// tetap ada sebagai konfirmasi manual, tapi tidak lagi wajib.
//
// Yang DIINGAT: setelan export playlist (termasuk Batas Waktu Per Video & Gerbang
// Video Berikutnya), setelan panel Export (single/split, potong, mesin, subtitle,
// folder tujuan), setelan Cover (template, rasio gaya, prompt poster AI), preferensi
// kecil (snap, pratinjau teks, kualitas 720p/1080p) dan menu/tab terakhir di Mode Pro.
//
// Yang TIDAK diingat (state sementara sesi): media di timeline, antrean & hasil
// render, ID asset, pesan error cover, posisi playhead.

import { useEditor } from "./store";
import { savePlaylistExportConfig } from "./playlistExport";
import type { CoverConfig, ExportSettings } from "./types";

const KEY_EXPORT = "novacut.setelan.exportSettings";
const KEY_COVER = "novacut.setelan.cover";
const KEY_PREFS = "novacut.setelan.prefs"; // snap + pratinjau teks + kualitas
const TAB_LEFT_KEY = "novacut.setelan.tabLeft"; // menu kiri terakhir (Mode Pro)
const TAB_RIGHT_KEY = "novacut.setelan.tabRight"; // menu kanan terakhir (Mode Pro)
const DEBOUNCE_MS = 600;

/** jepit angka ke rentang aman (fallback default bila tidak valid) — sama gaya dgn playlistExport.ts */
function clampNum(v: unknown, min: number, max: number, def: number): number {
  const n = typeof v === "number" ? v : Number(v);
  if (!isFinite(n)) return def;
  return Math.max(min, Math.min(max, n));
}

function pickBool(v: unknown, def: boolean): boolean {
  return typeof v === "boolean" ? v : def;
}

function pickEnum<T extends string>(v: unknown, allowed: readonly T[], def: T): T {
  return allowed.includes(v as T) ? (v as T) : def;
}

// ===== NORMALISASI (validasi sebelum disimpan / setelah dibaca) =====

/** exportSettings tervalidasi penuh — aman dari data lama/rusak */
export function normalizeExportSettings(s: Partial<ExportSettings>): ExportSettings {
  return {
    mode: pickEnum(s.mode, ["single", "split"] as const, "split"),
    splitBy: pickEnum(s.splitBy, ["count", "duration"] as const, "duration"),
    parts: clampNum(s.parts, 1, 100, 5),
    partSeconds: clampNum(s.partSeconds, 5, 3600, 30),
    includeCover: pickBool(s.includeCover, true),
    coverDuration: clampNum(s.coverDuration, 1, 10, 3),
    autoPartText: pickBool(s.autoPartText, true),
    showTitleText: pickBool(s.showTitleText, false),
    // folder tujuan ikut diingat (path absolut desktop); "" = folder unduhan bawaan
    exportDir: typeof s.exportDir === "string" ? s.exportDir : "",
    engineMode: pickEnum(s.engineMode, ["fast", "compat"] as const, "fast"),
    autoSub: pickBool(s.autoSub, false),
    subLevel: pickEnum(s.subLevel, ["ringan", "sedang", "akurat"] as const, "ringan"),
    trimOn: pickBool(s.trimOn, false),
    trimStart: clampNum(s.trimStart, 0, 1e9, 0),
    trimEnd: clampNum(s.trimEnd, 0, 1e9, 0),
  };
}

/** cover tervalidasi — TANPA ID asset sesi (frameAssetId/manualAssetId) & TANPA
 * pesan error (coverAIError) karena itu state sementara, bukan pilihan pengguna */
export function normalizeCover(c: Partial<CoverConfig>): Partial<CoverConfig> {
  return {
    frameTime: clampNum(c.frameTime, 0, 1e9, 0),
    templateId: typeof c.templateId === "string" && c.templateId ? c.templateId : "impact--cyber",
    duration: clampNum(c.duration, 1, 10, 3),
    useAI: pickBool(c.useAI, true),
    mode: pickEnum(c.mode, ["auto", "manual"] as const, "auto"),
    manualPlain: pickBool(c.manualPlain, false),
    bgStyle: pickEnum(c.bgStyle, ["adegan", "hitam", "poster"] as const, "adegan"),
    bgScope: pickEnum(c.bgScope, ["sama", "beda"] as const, "sama"),
    frameStyle: pickEnum(c.frameStyle, ["none", "klasik", "modern", "futuristik"] as const, "none"),
    posterPrompt: typeof c.posterPrompt === "string" ? c.posterPrompt.slice(0, 2000) : "",
  };
}

/** preferensi kecil (snap + pratinjau teks + kualitas) */
export function normalizePrefs(p: { snap?: unknown; textPreview?: unknown; quality?: unknown }): {
  snap?: boolean;
  textPreview?: boolean;
  quality?: 720 | 1080;
} {
  const out: { snap?: boolean; textPreview?: boolean; quality?: 720 | 1080 } = {};
  if (typeof p.snap === "boolean") out.snap = p.snap;
  if (typeof p.textPreview === "boolean") out.textPreview = p.textPreview;
  if (p.quality === 720 || p.quality === 1080) out.quality = p.quality;
  return out;
}

// ===== BACA (dengan validasi; rusak = abaikan) =====

function readJson(key: string): unknown {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as unknown) : null;
  } catch {
    return null; // JSON rusak / penyimpanan diblokir — perlakukan sbg tidak ada
  }
}

export function loadSavedExportSettings(): Partial<ExportSettings> | null {
  const raw = readJson(KEY_EXPORT);
  return raw && typeof raw === "object" ? normalizeExportSettings(raw as Partial<ExportSettings>) : null;
}

export function loadSavedCover(): Partial<CoverConfig> | null {
  const raw = readJson(KEY_COVER);
  return raw && typeof raw === "object" ? normalizeCover(raw as Partial<CoverConfig>) : null;
}

export function loadSavedPrefs(): { snap?: boolean; textPreview?: boolean; quality?: 720 | 1080 } | null {
  const raw = readJson(KEY_PREFS);
  if (!raw || typeof raw !== "object") return null;
  const out = normalizePrefs(raw as { snap?: unknown; textPreview?: unknown; quality?: unknown });
  return Object.keys(out).length ? out : null;
}

// ===== MENU/TAB TERAKHIR (Mode Pro) =====

export function loadSavedTab(which: "left" | "right"): string | null {
  if (typeof window === "undefined") return null;
  try {
    const v = window.localStorage.getItem(which === "left" ? TAB_LEFT_KEY : TAB_RIGHT_KEY);
    return typeof v === "string" && v ? v : null;
  } catch {
    return null;
  }
}

export function saveTab(which: "left" | "right", v: string) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(which === "left" ? TAB_LEFT_KEY : TAB_RIGHT_KEY, v);
  } catch {
    /* penyimpanan penuh — abaikan */
  }
}

// ===== PULIHKAN SAAT APLIKASI DIBUKA =====

/** pulihkan semua setelan tersimpan (dipanggil sekali dari EditorShell, SEBELUM
 * setelan playlist dimuat, agar tidak tertimpa) */
export function restoreAutoSetelan() {
  if (typeof window === "undefined") return;
  const es = loadSavedExportSettings();
  if (es) useEditor.getState().setExportSettings(es);
  const cv = loadSavedCover();
  if (cv) useEditor.getState().setCover(cv);
  const pf = loadSavedPrefs();
  if (pf) {
    if (pf.quality) useEditor.getState().setQuality(pf.quality); // ikut sesuaikan lebar×tinggi
    const patch: { snap?: boolean; textPreview?: boolean } = {};
    if (typeof pf.snap === "boolean") patch.snap = pf.snap;
    if (typeof pf.textPreview === "boolean") patch.textPreview = pf.textPreview;
    if (Object.keys(patch).length) useEditor.setState(patch);
  }
}

// ===== PENGAMAT OTOMATIS (simpan tiap perubahan) =====

const timers: Partial<Record<string, ReturnType<typeof setTimeout>>> = {};

function debounceSave(k: string, fn: () => void) {
  const t = timers[k];
  if (t) clearTimeout(t);
  timers[k] = setTimeout(() => {
    timers[k] = undefined;
    try {
      fn();
    } catch {
      /* penyimpanan penuh / diblokir — abaikan */
    }
  }, DEBOUNCE_MS);
}

function writeJson(key: string, value: unknown) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(key, JSON.stringify(value));
}

/** pasang pengamat: setiap perubahan setelan otomatis disimpan (debounce 600ms).
 * Dipanggil SEKALI dari EditorShell setelah restoreAutoSetelan(). */
export function initAutoSetelan() {
  if (typeof window === "undefined") return;
  restoreAutoSetelan();
  useEditor.subscribe((s, prev) => {
    // setelan export playlist (bawaan tombol "Terapkan & Simpan" tetap jalan)
    if (s.playlistExport !== prev.playlistExport) {
      debounceSave("pl", () => savePlaylistExportConfig(s.playlistExport));
    }
    // panel Export (Mode Pro): single/split, potong, mesin, subtitle, folder
    if (s.exportSettings !== prev.exportSettings) {
      debounceSave("es", () => writeJson(KEY_EXPORT, normalizeExportSettings(s.exportSettings)));
    }
    // setelan cover: buang field sementara sebelum disimpan
    if (s.cover !== prev.cover) {
      debounceSave("cv", () => writeJson(KEY_COVER, normalizeCover(s.cover)));
    }
    // preferensi kecil: snap, pratinjau teks, kualitas 720p/1080p
    if (s.snap !== prev.snap || s.textPreview !== prev.textPreview || s.project.quality !== prev.project.quality) {
      debounceSave("pf", () =>
        writeJson(KEY_PREFS, { snap: s.snap, textPreview: s.textPreview, quality: s.project.quality })
      );
    }
  });
}
