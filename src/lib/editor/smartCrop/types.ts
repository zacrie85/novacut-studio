// ============================================================
// NOVACUT Studio — AI Smart Auto-Crop (Tahap 1)
// Tipe bersama untuk pelacakan subjek & penghalusan kamera.
// Semua koordinat kotak (Box) DINORMALISASI 0..1 terhadap frame
// agar bebas dari resolusi sumber.
// ============================================================

/** Kotak wajah/subjek ternormalisasi 0..1 (x, y = sudut kiri-atas). */
export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
  score: number;
}

/**
 * Grid luminance kecil (32×18) per sampel — bahan *motion saliency*
 * saat TIDAK ada wajah terdeteksi. Hanya 576 byte/sampel, jadi murah.
 */
export interface LumaGrid {
  w: number;
  h: number;
  data: Uint8Array;
}

/** Satu sampel deteksi pada waktu tMs (hasil worker / pengukuran). */
export interface CropSample {
  tMs: number;
  boxes: Box[];
  luma?: LumaGrid;
  /** true bila sampel ini tepat setelah pergantian scene/cut. */
  potongan?: boolean;
  frameW: number;
  frameH: number;
}

/** Kebijakan saat dua wajah berjauhan (podcast/wawancara). */
export type SplitPolicy = "activeSpeaker" | "splitScreen";

export interface SmootherOpts {
  /** Ukuran jendela crop dalam px frame sumber (mis. 9:16 dari 16:9). */
  cropW: number;
  cropH: number;
  /** FPS kurva hasil (default 30). */
  fpsTarget?: number;
  /** Konstanta waktu EMA dalam detik (default 0.8 — makin besar makin halus/lambat). */
  halfLifeS?: number;
  /** Zona mati px: gerakan lebih kecil dari ini tidak menggerakkan kamera (default 0.02 × frameW). */
  deadzonePx?: number;
  /** default "activeSpeaker" (ikut wajah dominan). */
  splitPolicy?: SplitPolicy;
  /** Jarak relatif pusat dua wajah untuk dianggap "berjauhan" (default 0.35). */
  ambangDuaWajah?: number;
}

/** Satu titik kurva crop: posisi PUSAT jendela crop dalam px frame. */
export interface CurvePoint {
  tMs: number;
  x: number;
  y: number;
}

export type TrackMode = "wajah" | "duaWajahSplit" | "gerak" | "tengah";

/** Hasil akhir analisa: kurva cropX(t)/cropY(t) siap dipakai mesin ekspor. */
export interface CropCurve {
  mode: TrackMode;
  fps: number;
  durasiMs: number;
  cropW: number;
  cropH: number;
  frameW: number;
  frameH: number;
  points: CurvePoint[];
  /** Untuk mode duaWajahSplit: dua kotak wajah (kiri, kanan). */
  splitBoxes?: [Box, Box];
}

// ---------- pesan worker deteksi wajah ----------
export interface WorkerInitMsg {
  type: "init";
  /** Folder berisi vision_wasm_internal.js/.wasm (lokal atau CDN). */
  wasmBase: string;
  /** URL model .tflite BlazeFace. */
  modelUrl: string;
}

export interface WorkerDetectMsg {
  type: "detect";
  id: number;
  /** Timestamp ms monotonik (dibutuhkan mode VIDEO MediaPipe). */
  tMs: number;
  /** Bitmap frame (ditransfer — kepemilikan pindah ke worker). */
  bitmap: ImageBitmap;
  frameW: number;
  frameH: number;
}

export interface WorkerSampleMsg {
  type: "sample";
  id: number;
  tMs: number;
  boxes: Box[];
  luma: LumaGrid;
  error?: string;
}

export type WorkerControlMsg = { type: "ready"; delegate: string } | { type: "gagal"; pesan: string };
