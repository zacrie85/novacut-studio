// ============================================================
// NOVACUT Studio — smartCrop/index.ts (Tahap 1 AI Smart Auto-Crop)
// Pintu masuk modul: konstanta aset lokal/CDN + helper sekali-jalan.
//
// Aset LOKAL (public/mediapipe) ikut terkemas ke desktop via static
// export (out/**) — target 100% offline. CDN hanya fallback bila
// pemuatan lokal gagal (mis. protokol file:// memblokir wasm).
// ============================================================
export const WASM_BASE = "/mediapipe/wasm";
export const MODEL_URL = "/mediapipe/blaze_face_short_range.tflite";
export const CDN_WASM_BASE = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.4.0/wasm";
export const CDN_MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/latest/blaze_face_short_range.tflite";

export type { Box, CropCurve, CropSample, CurvePoint, LumaGrid, SmootherOpts, SplitPolicy, TrackMode } from "./types";
export { haluskan, pilihWajahUtama, duaWajahBerjauhan, kotakSplit, centroidGerak, bedaLuma } from "./cameraSmoother";

import { SubjectTracker, SAMPEL_PER_DETIK } from "./subjectTracker";
import type { AnalyzeOpts } from "./subjectTracker";
import type { CropCurve, SmootherOpts } from "./types";

export { SubjectTracker, SAMPEL_PER_DETIK };
export type { AnalyzeOpts };

/**
 * Helper sekali-jalan: init worker (lokal → fallback CDN), analisa video,
 * selalu tutup worker di finally (tidak ada worker bocor).
 */
export async function analisaAutoCrop(video: HTMLVideoElement, o: AnalyzeOpts & { onStatus?: (s: string) => void }): Promise<CropCurve> {
  const { onStatus, ...opsi } = o;
  const t = new SubjectTracker();
  try {
    try {
      onStatus?.("Memuat model AI lokal...");
      await t.init(WASM_BASE, MODEL_URL);
    } catch {
      onStatus?.("Model lokal gagal — coba CDN...");
      await t.init(CDN_WASM_BASE, CDN_MODEL_URL);
    }
    onStatus?.("Melacak subjek (2 sampel/dtk)...");
    return await t.analisa(video, opsi);
  } finally {
    t.tutup();
  }
}
