// NOVACUT Studio - PERAWATAN APLIKASI (v1.0.78)
//
// Tombol manual di Mode Sederhana & Mode Pro:
//  - BERSIHKAN CACHE — membuang semua cache runtime sisa pekerjaan (cover batch,
//    parse MP4, buffer musik, pipeline subtitle AI, watermark, hasil export lama
//    dgn URL blob-nya, daftar tugas batch) + file sampah lama di folder
//    NOVACUT-Mivo (desktop). RAM & memori browser kembali lega.
//  - OPTIMASI APLIKASI — semua di atas + laporan pemakaian RAM sebelum/sesudah
//    (bila browser menyediakan) untuk memastikan aplikasi kembali ringan.
//
// Aman: TIDAK menyentuh hasil render di folder pilihan pengguna, tampilan,
// pengaturan, maupun file cache model subtitle di browser (tidak perlu unduh
// ulang model saat dipakai lagi). Render yang sedang berjalan DIJAGA —
// pembersihan ditolak selama export & split berjalan.

import { useEditor } from "./store";
import { bersihkanCacheCover } from "./exporter";
import { bersihkanTurboParse } from "./turboExport";
import { bersihkanCacheMusik } from "./music";
import { bersihkanPipelineSub } from "./subCore";
import { bersihkanCacheWatermark } from "./watermark";
import { bersihkanSampahMivo } from "./fsBridge";

export interface HasilPerawatan {
  /** daftar apa saja yang dibersihkan (utk toast) */
  rincian: string[];
  /** pemakaian RAM JS sebelum → sesudah (MB; hanya bila browser menyediakan) */
  ramSebelum?: number;
  ramSesudah?: number;
}

const ramTerpakai = (): number | undefined => {
  const m = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
  return m ? Math.round(m.usedJSHeapSize / 1_048_576) : undefined;
};

/** inti pembersihan — dipakai kedua tombol */
const bersihkanInti = async (): Promise<string[]> => {
  const st = useEditor.getState();
  const rincian: string[] = [];

  // 1) cache runtime per modul
  const nCover = bersihkanCacheCover();
  if (nCover) rincian.push(`${nCover} cache cover batch`);
  const nParse = bersihkanTurboParse();
  if (nParse) rincian.push(`${nParse} cache analisis MP4`);
  const nMusik = bersihkanCacheMusik();
  if (nMusik) rincian.push(`${nMusik} buffer musik`);
  const nSub = bersihkanPipelineSub();
  if (nSub) rincian.push(`${nSub} model subtitle dari memori`);
  const nWm = bersihkanCacheWatermark();
  if (nWm) rincian.push(`${nWm} cache watermark`);

  // 2) hasil export lama — URL blob dibebaskan (memori besar), daftar dibersihkan
  const hasil = st.exportState.results;
  if (hasil.length) {
    let blob = 0;
    for (const r of hasil) {
      if (r.url && r.url.startsWith("blob:")) {
        try {
          URL.revokeObjectURL(r.url);
          blob++;
        } catch {
          /* sudah terlepas */
        }
      }
    }
    st.clearExportResults();
    rincian.push(`${hasil.length} daftar hasil export lama${blob ? ` (${blob} URL blob dibebaskan)` : ""}`);
  }

  // 3) daftar tugas batch lama
  if (st.batchJobs.length) {
    const n = st.batchJobs.length;
    st.clearBatchJobs();
    rincian.push(`${n} daftar tugas batch lama`);
  }

  // 4) sampah disk: file lama di folder NOVACUT-Mivo (desktop)
  const nMivo = await bersihkanSampahMivo();
  if (nMivo) rincian.push(`${nMivo} file sampah lama di folder NOVACUT-Mivo`);

  if (!rincian.length) rincian.push("Sudah bersih — tidak ada sampah yang perlu dibuang");
  return rincian;
};

/** v1.0.78: TOMBOL "Bersihkan Cache" — buang semua cache sisa pekerjaan */
export async function bersihkanCacheAplikasi(): Promise<HasilPerawatan> {
  const st = useEditor.getState();
  if (st.exportState.running) {
    return { rincian: ["Render sedang berjalan — selesaikan / Stop dulu, baru bersihkan cache"] };
  }
  const rincian = await bersihkanInti();
  return { rincian };
}

/** v1.0.78: TOMBOL "Optimasi Aplikasi" — bersihkan cache + laporan RAM */
export async function optimasiAplikasi(): Promise<HasilPerawatan> {
  const st = useEditor.getState();
  if (st.exportState.running) {
    return { rincian: ["Render sedang berjalan — selesaikan / Stop dulu, baru optimasi aplikasi"] };
  }
  const sebelum = ramTerpakai();
  const rincian = await bersihkanInti();
  // beri GC satu kesempatan merespons pelepasan referensi
  await new Promise((r) => setTimeout(r, 400));
  const sesudah = ramTerpakai();
  const hasil: HasilPerawatan = { rincian };
  if (typeof sebelum === "number" && typeof sesudah === "number") {
    hasil.ramSebelum = sebelum;
    hasil.ramSesudah = sesudah;
    if (sesudah < sebelum) rincian.push(`RAM JS turun ${sebelum} → ${sesudah} MB`);
  }
  return hasil;
}
