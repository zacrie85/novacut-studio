// NOVACUT Studio — v1.1.0 FITUR: PERAWATAN APLIKASI (Mode Sederhana & Mode Pro)
// Bersih-bersih memori & file sampah dalam SATU tempat:
//  - Mode Sederhana: satu tombol "BERSIHKAN SEKARANG" = semua kategori
//  - Mode Pro: pilih kategori satu per satu + laporan RAM sebelum → sesudah
// Kategori mengikuti permintaan pengguna: cache cover batch, analisis MP4,
// buffer musik, model subtitle di memori, watermark, URL blob, hasil ekspor
// lama, daftar tugas batch, dan file sampah >24 jam di folder NOVACUT-Mivo.

import { bersihkanCacheCoverBatch, bersihkanStatusMesin, bersihkanUrlBlobExport } from "./exporter";
import { bersihkanTurboParse } from "./turboExport";
import { bersihkanDukunganMesin } from "./fastExport";
import { bersihkanBufferMusik } from "./music";
import { bersihkanWatermark } from "./watermark";
import { bersihkanVideoFrame } from "./videoFrames";
import { bersihkanModelSubtitle } from "./subCore";
import { cabutSemuaUrlBlob } from "./blobRegistry";
import { useEditor } from "./store";

export interface HasilPerawatan {
  id: string;
  label: string;
  detail: string;
  ok: boolean;
}

export interface LaporanPerawatan {
  hasil: HasilPerawatan[];
  ramSebelumMB: number | null;
  ramSesudahMB: number | null;
}

/** RAM renderer yang dipakai sekarang (Chromium/Electron) — null bila tak tersedia */
export function ramRendererMB(): number | null {
  try {
    const m = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
    if (m && m.usedJSHeapSize > 0) return Math.round(m.usedJSHeapSize / (1024 * 1024));
  } catch {
    /* tidak tersedia */
  }
  return null;
}

export interface KategoriPerawatan {
  id: string;
  label: string;
  deskripsi: string;
  jalankan: () => Promise<string>;
}

const fmtMB = (b: number) => `${(b / (1024 * 1024)).toFixed(1)} MB`;

/** 10 kategori pembersihan — urutan = urutan tampil di panel */
export const KATEGORI_PERAWATAN: KategoriPerawatan[] = [
  {
    id: "cover-batch",
    label: "Cache cover batch",
    deskripsi: "Asset gambar cover/thumbnail batch lama di memori",
    jalankan: async () => bersihkanCacheCoverBatch(),
  },
  {
    id: "analisis-mp4",
    label: "Analisis MP4",
    deskripsi: "Info decode MP4 film yang sudah selesai dirender",
    jalankan: async () => bersihkanTurboParse(),
  },
  {
    id: "buffer-musik",
    label: "Buffer musik",
    deskripsi: "AudioBuffer lagu perpustakaan musik yang ter-decode",
    jalankan: async () => bersihkanBufferMusik(),
  },
  {
    id: "model-subtitle",
    label: "Model subtitle di memori",
    deskripsi: "Pipeline AI whisper + cache model di disk (diunduh ulang saat dipakai lagi)",
    jalankan: async () => bersihkanModelSubtitle(),
  },
  {
    id: "watermark",
    label: "Watermark",
    deskripsi: "Gambar & kanvas tint tanda air yang ter-decode",
    jalankan: async () => bersihkanWatermark(),
  },
  {
    id: "frame-video",
    label: "Frame Video",
    deskripsi: "PNG frame transparan bertema yang ter-decode",
    jalankan: async () => bersihkanVideoFrame(),
  },
  {
    id: "url-blob",
    label: "URL blob (memori hasil)",
    deskripsi: "URL unduhan hasil export yang masih menahan RAM",
    jalankan: async () => {
      const viaRegistry = cabutSemuaUrlBlob();
      const viaExporter = bersihkanUrlBlobExport();
      const total = Math.max(viaRegistry, viaExporter);
      return total ? `${total} URL blob dicabut` : "tidak ada URL blob aktif";
    },
  },
  {
    id: "hasil-ekspor",
    label: "Hasil ekspor lama",
    deskripsi: "Daftar baris hasil export yang sudah selesai di panel (file & playlist TIDAK dihapus)",
    jalankan: async () => {
      const st = useEditor.getState();
      const n = st.exportState.results.length;
      st.clearExportResults();
      return `${n} baris hasil export dibersihkan (file di folder tetap aman)`;
    },
  },
  {
    id: "daftar-batch",
    label: "Daftar tugas batch",
    deskripsi: "Baris status video batch yang sudah selesai/gagal",
    jalankan: async () => {
      const st = useEditor.getState();
      const n = st.batchJobs.length;
      if (st.exportState.running) return "batch sedang berjalan — daftar tidak dibersihkan";
      st.clearBatchJobs();
      return n ? `${n} baris tugas batch dibersihkan` : "daftar sudah kosong";
    },
  },
  {
    id: "file-sampah-mivo",
    label: "File sampah >24 jam (folder NOVACUT-Mivo)",
    deskripsi: "Poster referensi & hasil harvest Mivo lebih tua dari 24 jam di Documents/NOVACUT-Mivo",
    jalankan: async () => {
      const fs = (window as unknown as { novacutFS?: { mivoDir?: () => Promise<string>; bersihkanFolder?: (dir: string, ms: number) => Promise<{ ok: boolean; hapus?: number; byte?: number; catatan?: string; error?: string }> } }).novacutFS;
      if (!fs?.bersihkanFolder || !fs?.mivoDir) return "hanya di aplikasi desktop";
      const dir = await fs.mivoDir();
      if (!dir) return "folder NOVACUT-Mivo tidak ditemukan";
      const res = await fs.bersihkanFolder(dir, 24 * 60 * 60 * 1000);
      if (!res.ok) return `gagal: ${res.error ?? "?"}`;
      if (res.catatan) return "folder belum ada — tidak ada yang perlu dibuang";
      return `${res.hapus ?? 0} file dibuang (${fmtMB(res.byte ?? 0)}) dari NOVACUT-Mivo`;
    },
  },
  {
    id: "mesin-render",
    label: "Status mesin render",
    deskripsi: "Probe codec & AudioContext bunyi selesai — diprobe ulang saat render",
    jalankan: async () => bersihkanStatusMesin() + (await bersihkanDukunganMesin()),
  },
];

/** Jalankan kategori terpilih satu per satu + laporan RAM sebelum → sesudah */
export async function jalankanPerawatan(ids: string[]): Promise<LaporanPerawatan> {
  const ramSebelumMB = ramRendererMB();
  const pilih = new Set(ids);
  const hasil: HasilPerawatan[] = [];
  for (const k of KATEGORI_PERAWATAN) {
    if (!pilih.has(k.id)) continue;
    try {
      const detail = await k.jalankan();
      hasil.push({ id: k.id, label: k.label, detail, ok: true });
    } catch (e) {
      hasil.push({ id: k.id, label: k.label, detail: e instanceof Error ? e.message : String(e), ok: false });
    }
  }
  const ramSesudahMB = ramRendererMB();
  return { hasil, ramSebelumMB, ramSesudahMB };
}

/** Semua id kategori (Mode Sederhana = bersihkan semuanya) */
export const SEMUA_KATEGORI = KATEGORI_PERAWATAN.map((k) => k.id);
