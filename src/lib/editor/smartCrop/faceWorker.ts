// ============================================================
// NOVACUT Studio — faceWorker.ts (Tahap 1 AI Smart Auto-Crop)
// Web Worker modul: deteksi wajah BlazeFace via @mediapipe/tasks-vision
// di OffscreenCanvas, sehingga UI utama TIDAK PERNAH freeze.
//
// Anti memory leak: bitmap yang DITRANSFER ke worker SELALU di-.close()
// di blok finally (kepemilikan sudah pindah ke worker). Grid luminance
// dikirim balik sebagai Uint8Array transferable (tanpa salinan).
// ============================================================
import { FaceDetector, FilesetResolver } from "@mediapipe/tasks-vision";
import type { Box, LumaGrid, WorkerDetectMsg, WorkerInitMsg } from "./types";

interface WorkerCtx {
  postMessage: (m: unknown, transfer?: Transferable[]) => void;
  onmessage: ((ev: MessageEvent) => void) | null;
}
const ctx = self as unknown as WorkerCtx;

let detektor: FaceDetector | null = null;
let kanvasDet: OffscreenCanvas | null = null;
let kanvasLuma: OffscreenCanvas | null = null;
let tsTerakhir = 0;

// ukuran grid luminance utk saliency gerak & deteksi scene-cut
const GW = 32;
const GH = 18;

async function init(m: WorkerInitMsg): Promise<void> {
  const vision = await FilesetResolver.forVisionTasks(m.wasmBase);
  const opsi = (delegate: "GPU" | "CPU") => ({
    baseOptions: { modelAssetPath: m.modelUrl, delegate },
    runningMode: "VIDEO" as const,
    minDetectionConfidence: 0.4,
  });
  // GPU lebih cepat; bila driver/VRAM menolak → fallback CPU mulus
  let delegate: "GPU" | "CPU" = "GPU";
  try {
    detektor = await FaceDetector.createFromOptions(vision, opsi("GPU"));
  } catch {
    delegate = "CPU";
    detektor = await FaceDetector.createFromOptions(vision, opsi("CPU"));
  }
  kanvasDet = new OffscreenCanvas(320, 180);
  kanvasLuma = new OffscreenCanvas(GW, GH);
  ctx.postMessage({ type: "ready", delegate });
}

function kotakNormal(bb: { originX: number; originY: number; width: number; height: number }, fw: number, fh: number): Box {
  return {
    x: Math.max(0, bb.originX / fw),
    y: Math.max(0, bb.originY / fh),
    w: Math.min(1, bb.width / fw),
    h: Math.min(1, bb.height / fh),
    score: 1,
  };
}

function lumaDari(bitmap: ImageBitmap): LumaGrid {
  const kl = kanvasLuma!;
  const c = kl.getContext("2d", { willReadFrequently: true })!;
  c.drawImage(bitmap, 0, 0, GW, GH);
  const px = c.getImageData(0, 0, GW, GH).data;
  const data = new Uint8Array(GW * GH);
  for (let i = 0; i < GW * GH; i++) {
    const r = px[i * 4];
    const g = px[i * 4 + 1];
    const b = px[i * 4 + 2];
    data[i] = (r * 299 + g * 587 + b * 114) / 1000;
  }
  return { w: GW, h: GH, data };
}

function kirim(m: WorkerDetectMsg, boxes: Box[], luma: LumaGrid, error?: string): void {
  // transfer buffer array ke thread utama — tanpa salinan, tanpa bocor
  ctx.postMessage({ type: "sample", id: m.id, tMs: m.tMs, boxes, luma, error }, [luma.data.buffer]);
}

ctx.onmessage = (ev: MessageEvent) => {
  const m = ev.data as WorkerInitMsg | WorkerDetectMsg;
  if (m.type === "init") {
    init(m).catch((err) => ctx.postMessage({ type: "gagal", pesan: String(err) }));
    return;
  }
  if (m.type === "detect") {
    try {
      if (!detektor || !kanvasDet || !kanvasLuma) throw new Error("worker belum init");
      // mode VIDEO MediaPipe butuh timestamp MONOTONIK — paksa naik bila perlu
      const tMs = m.tMs <= tsTerakhir ? tsTerakhir + 1 : m.tMs;
      tsTerakhir = tMs;
      kanvasDet.width = m.bitmap.width;
      kanvasDet.height = m.bitmap.height;
      const kd = kanvasDet.getContext("2d", { willReadFrequently: true })!;
      kd.drawImage(m.bitmap, 0, 0);
      const res = detektor.detectForVideo(kanvasDet, tMs);
      // boundingBox opsional di tipe MediaPipe — lewati deteksi tanpa kotak
      const boxes = (res.detections ?? []).flatMap((d) =>
        d.boundingBox ? [kotakNormal(d.boundingBox, m.frameW, m.frameH)] : [],
      );
      const luma = lumaDari(m.bitmap);
      kirim(m, boxes, luma);
    } catch (err) {
      kirim(m, [], { w: 32, h: 18, data: new Uint8Array(32 * 18) }, String(err));
    } finally {
      // kepemilikan bitmap ada di worker → tutup di SEMUA jalur (anti leak)
      m.bitmap.close();
    }
  }
};
