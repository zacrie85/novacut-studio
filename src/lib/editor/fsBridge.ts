// NOVACUT Studio - Jembatan filesystem desktop (Electron preload)
// Di aplikasi desktop (NOVACUT Studio.exe) window.novacutFS tersedia:
//   - pilih folder hasil render lewat dialog native Windows
//   - tulis file hasil render langsung ke folder tersebut
// Di browser biasa API ini tidak ada -> fallback ke unduhan bawaan.

const LS_KEY = "novacut.exportDir";

interface DirPickResult {
  canceled: boolean;
  path?: string;
}

interface SaveResult {
  ok: boolean;
  path?: string;
  id?: string;
  error?: string;
}

interface NovacutFS {
  isDesktop: boolean;
  chooseDirectory: (current?: string) => Promise<DirPickResult>;
  saveFile: (dir: string, name: string, data: ArrayBuffer) => Promise<SaveResult>;
  /** v1.0.14: tulis file streaming per potongan (hemat memori utk export batch besar) */
  saveFileBegin?: (dir: string, name: string) => Promise<SaveResult>;
  saveFileChunk?: (id: string, data: ArrayBuffer, position?: number) => Promise<SaveResult>;
  saveFileEnd?: (id: string) => Promise<SaveResult>;
  openFolder: (dir: string) => Promise<SaveResult>;
  /** v1.0.16: cek keberadaan & ukuran file di folder (resume batch) */
  statFile?: (dir: string, name: string) => Promise<SaveResult & { size?: number }>;
  /** v1.0.60: ukuran file di path absolut (preset kualitas pas/pasSetengah) */
  fileSize?: (path: string) => Promise<number>;
  /** v1.0.16: notifikasi Windows dari main process */
  notify?: (title: string, body: string) => Promise<SaveResult>;
  /** v1.0.16: matikan PC (Windows) dengan jeda 60 detik */
  shutdownPC?: () => Promise<SaveResult>;
}

/** v1.0.31: API AI dari main process (z-ai-web-dev-sdk) — opsional, gagal = fallback lokal.
 * v1.0.36: kunci API publik Z.ai milik pengguna + tes koneksi + buka halaman kunci.
 * v1.0.38: penyedia poster Z.ai/Cloudflare + preferensi kualitas HD/Hemat. */
interface NovacutAI {
  // v1.2.30: judul? (judul video) ikut dikirim — dipakai jalur Pollinations utk
  // prompt FLUX berstruktur Inggris (anti kata "Judul" dilukis di poster).
  posterAI?: (image: string, prompt: string, size: string, provider?: string, quality?: string, expand?: boolean, bgOnly?: boolean, direct?: boolean, retouch?: boolean, judul?: string) => Promise<{ ok: boolean; image?: string; error?: string; via?: string }>;
  setAIKey?: (apiKey: string) => Promise<{ ok: boolean; error?: string }>;
  getAIKeyStatus?: () => Promise<{ hasKey: boolean }>;
  clearAIKey?: () => Promise<{ ok: boolean; error?: string }>;
  testAIKey?: () => Promise<{ ok: boolean; error?: string }>;
  openAIKeyPage?: () => Promise<{ ok: boolean; error?: string }>;
  setCFKey?: (account: string, token: string) => Promise<{ ok: boolean; error?: string }>;
  getCFKeyStatus?: () => Promise<{ hasKey: boolean }>;
  clearCFKey?: () => Promise<{ ok: boolean; error?: string }>;
  testCFKey?: () => Promise<{ ok: boolean; error?: string }>;
  openCFDash?: () => Promise<{ ok: boolean; error?: string }>;
  openCFHome?: () => Promise<{ ok: boolean; error?: string }>;
  // v1.0.47: penyedia ke-3 Mage (mage.space) — per gambar ±9 Gems ≈ Rp145
  setMageKey?: (apiKey: string) => Promise<{ ok: boolean; error?: string }>;
  getMageKeyStatus?: () => Promise<{ hasKey: boolean }>;
  clearMageKey?: () => Promise<{ ok: boolean; error?: string }>;
  testMageKey?: () => Promise<{ ok: boolean; error?: string; gems?: number }>; // v1.1.7: + saldo Gems bila tersedia
  openMageAPI?: () => Promise<{ ok: boolean; error?: string }>;
  // v1.0.55: penyedia ke-4 MiniMax H3 (platform.minimax.io — mesin "Minimax H3" di mivo.com)
  setMiniMaxKey?: (apiKey: string) => Promise<{ ok: boolean; error?: string }>;
  getMiniMaxKeyStatus?: () => Promise<{ hasKey: boolean }>;
  clearMiniMaxKey?: () => Promise<{ ok: boolean; error?: string }>;
  testMiniMaxKey?: () => Promise<{ ok: boolean; error?: string }>;
  openMiniMaxAPI?: () => Promise<{ ok: boolean; error?: string }>;
  // v1.2.29: penyedia ke-7 Pollinations.ai (FLUX) — kunci sk_ dari enter.pollinations.ai,
  // tanpa kunci pun bisa (anonim gratis, batas ±1 gambar/45 detik per IP)
  setPollinationsKey?: (apiKey: string) => Promise<{ ok: boolean; error?: string }>;
  getPollinationsKeyStatus?: () => Promise<{ hasKey: boolean }>;
  clearPollinationsKey?: () => Promise<{ ok: boolean; error?: string }>;
  testPollinationsKey?: () => Promise<{ ok: boolean; error?: string }>;
  openPollinationsKeys?: () => Promise<{ ok: boolean; error?: string }>;
  // v1.0.56: JEMBATAN MIVO — semi-otomatis via web mivo.com (tanpa kunci API)
  // v1.0.60: +model + studio dalam app (login tersimpan) + status langkah otomasi
  mivoBridgeStart?: (image: string, prompt: string, size: string, model?: string) => Promise<{ ok: boolean; id?: string; dir?: string; prompt?: string; error?: string }>;
  mivoBridgePoll?: (id: string) => Promise<{ done: boolean; image?: string; error?: string }>;
  mivoStudioOpen?: (model?: string) => Promise<{ ok: boolean; error?: string }>;
  /** v1.2.13: bersihkan sesi login Studio Mivo (partisi persist:mivo) — lepas
   * tautan akun Google/email lama → bisa login akun baru (tersimpan otomatis) */
  clearMivoSession?: () => Promise<{ ok: boolean; error?: string }>;
  onMivoStudioStatus?: (cb: (d: { pesan: string; ok?: boolean; t?: number }) => void) => void;
  openMivoFolder?: () => Promise<{ ok: boolean; dir?: string; error?: string }>;
  openMivoStudio?: () => Promise<{ ok: boolean; error?: string }>;
  // v1.1.8: JEMBATAN MAGE WEB — semi-otomatis via web mage.space (Gems web, tanpa kunci API)
  mageWebStart?: (image: string, prompt: string, size: string) => Promise<{ ok: boolean; id?: string; dir?: string; prompt?: string; error?: string }>;
  mageWebPoll?: (id: string) => Promise<{ done: boolean; image?: string; error?: string }>;
  mageWebOpen?: () => Promise<{ ok: boolean; error?: string }>;
  openMageFolder?: () => Promise<{ ok: boolean; dir?: string; error?: string }>;
  onMageWebStatus?: (cb: (d: { pesan: string; ok?: boolean; t?: number }) => void) => void;
  getAIPrefs?: () => Promise<{ provider: string; quality: string }>;
  setAIPrefs?: (prefs: { provider?: string; quality?: string }) => Promise<{ ok: boolean; error?: string }>;
}

declare global {
  interface Window {
    novacutFS?: NovacutFS;
    novacutAI?: NovacutAI;
  }
}

/** true bila berjalan di dalam aplikasi desktop NOVACUT Studio (Electron) */
export function isDesktopFS(): boolean {
  return typeof window !== "undefined" && !!window.novacutFS?.isDesktop;
}

/** Buka dialog native pilih folder (desktop). Di browser selalu dibatalkan. */
export async function pickExportDir(current?: string): Promise<DirPickResult> {
  if (!window.novacutFS) return { canceled: true };
  return window.novacutFS.chooseDirectory(current);
}

/** Tulis blob hasil render langsung ke folder terpilih. Mengembalikan path file. */
export async function saveBlobToDir(dir: string, name: string, blob: Blob): Promise<string> {
  if (!window.novacutFS) throw new Error("Hanya tersedia di aplikasi desktop");
  // v1.0.14: bila dukungan streaming ada, tulis per potongan 4 MB supaya
  // blob besar tidak disalin utuh ke ArrayBuffer dulu (hemat memori 2x).
  if (window.novacutFS.saveFileBegin) {
    const w = await DiskFileWriter.begin(dir, name);
    if (w) {
      try {
        const CH = 4 * 1024 * 1024;
        for (let off = 0; off < blob.size; off += CH) {
          const slice = blob.slice(off, Math.min(blob.size, off + CH));
          await w.write(await slice.arrayBuffer());
        }
        return await w.finish();
      } catch {
        await w.abort();
        // jatuh ke jalur lama di bawah
      }
    }
  }
  const data = await blob.arrayBuffer();
  const res = await window.novacutFS.saveFile(dir, name, data);
  if (!res.ok || !res.path) throw new Error(res.error || "Gagal menyimpan file");
  return res.path;
}

/**
 * v1.0.14 — Penulis file STREAMING langsung ke disk (desktop saja).
 * Video hasil render ditulis per potongan seiring di-encode, sehingga file
 * ratusan MB TIDAK pernah ditahan utuh di memori — memecahkan hang & layar
 * hitam saat export batch banyak video. Bila API tak tersedia / gagal,
 * begin() mengembalikan null dan pemanggil memakai jalur lama (blob).
 */
export class DiskFileWriter {
  private constructor(private id: string) {}

  /** total byte yang sudah tertulis (utk laporan ukuran file hasil) */
  bytes = 0;

  /** Mulai sesi tulis; null = tidak tersedia (fallback jalur lama) */
  static async begin(dir: string, name: string): Promise<DiskFileWriter | null> {
    if (!window.novacutFS?.saveFileBegin || !window.novacutFS.saveFileChunk || !window.novacutFS.saveFileEnd) return null;
    try {
      const res = await window.novacutFS.saveFileBegin(dir, name);
      if (res.ok && res.id) return new DiskFileWriter(res.id);
      return null;
    } catch {
      return null;
    }
  }

  /** Tulis satu potongan (mendukung posisi acak utk muxer MP4/WebM) */
  async write(data: Uint8Array | ArrayBuffer, position?: number): Promise<void> {
    const buf = data instanceof ArrayBuffer ? data : data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer;
    // v1.0.15: tulis berposisi (patch muxer, mis. ukuran mdat) TIDAK menambah
    // panjang file — ukuran = posisi terjauh yang pernah tertulis
    this.bytes = Math.max(this.bytes, (typeof position === "number" ? position : this.bytes) + buf.byteLength);
    const res = await window.novacutFS!.saveFileChunk!(this.id, buf, position);
    if (!res.ok) throw new Error(res.error || "Gagal menulis potongan file");
  }

  /** Tutup file; kembalikan path final di disk */
  async finish(): Promise<string> {
    const res = await window.novacutFS!.saveFileEnd!(this.id);
    if (!res.ok || !res.path) throw new Error(res.error || "Gagal menutup file");
    return res.path;
  }

  /** Tutup tanpa melempar error (pembenahan) */
  async abort(): Promise<void> {
    try {
      await window.novacutFS?.saveFileEnd?.(this.id);
    } catch {
      /* abaikan */
    }
  }
}

/** Buka folder hasil render di Windows Explorer. */
export async function openInFolder(dir: string): Promise<boolean> {
  if (!window.novacutFS) return false;
  const res = await window.novacutFS.openFolder(dir);
  return !!res.ok;
}

/**
 * v1.0.16 — RESUME BATCH: ukuran file di folder hasil (byte), atau -1 bila
 * tidak ada. Dipakai untuk melewatkan bagian yang filenya SUDAH lengkap
 * (lanjutkan batch yang terputus listrik/aplikasi ditutup).
 */
export async function fileSizeInDir(dir: string, name: string): Promise<number> {
  if (!window.novacutFS?.statFile) return -1;
  try {
    const r = await window.novacutFS.statFile(dir, name);
    return r.ok ? r.size ?? 0 : -1;
  } catch {
    return -1;
  }
}

/** v1.0.77: KOSONGKAN file parsial hasil render yang dibatalkan/gagal — file
 * dibuka ulang dengan flag "w" (memotong jadi 0 byte) lalu langsung ditutup.
 * Tanpa ini file setengah jadi tertinggal di folder hasil dan RESUME batch
 * bisa mengira file rusak itu "sudah ada" (ukuran ≥ 1 KB) → bagian terlewat. */
export async function purgePartialFile(dir: string, name: string): Promise<void> {
  try {
    const w = await DiskFileWriter.begin(dir, name);
    if (w) await w.finish();
  } catch {
    /* abaikan — file parsial biarkan tertinggal */
  }
}

/** v1.0.16: notifikasi Windows (dari main process — tampil walau jendela minim) */
export async function notifyDesktop(title: string, body: string): Promise<void> {
  try {
    await window.novacutFS?.notify?.(title, body);
  } catch {
    /* abaikan */
  }
}

/** v1.0.16: matikan PC (Windows) — dipanggil hanya bila user mengaktifkannya */
export async function shutdownPC(): Promise<void> {
  try {
    await window.novacutFS?.shutdownPC?.();
  } catch {
    /* abaikan */
  }
}

/** Lokasi folder terakhir yang dipilih (diingat antar sesi aplikasi). */
export function loadSavedExportDir(): string {
  try {
    return localStorage.getItem(LS_KEY) || "";
  } catch {
    return "";
  }
}

export function rememberExportDir(path: string): void {
  try {
    localStorage.setItem(LS_KEY, path);
  } catch {
    /* abaikan */
  }
}

export function forgetExportDir(): void {
  try {
    localStorage.removeItem(LS_KEY);
  } catch {
    /* abaikan */
  }
}
