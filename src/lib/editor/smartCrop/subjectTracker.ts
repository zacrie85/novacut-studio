// ============================================================
// NOVACUT Studio — subjectTracker.ts (Tahap 1 AI Smart Auto-Crop)
// Orkestrator thread utama: sampling KEYFRAME 2×/detik (bukan tiap
// frame!), deteksi scene-cut, kirim bitmap ke faceWorker, kumpulkan
// sampel, lalu bangun kurva crop via cameraSmoother.haluskan().
//
// Anti memory leak: bitmap DITRANSFER ke worker (postMessage transfer)
// dan ditutup di worker; promise antrean dibersihkan dgn timeout;
// tracker ditutup lewat tutup() (terminate worker).
// ============================================================
import type { CropCurve, CropSample, SmootherOpts, WorkerDetectMsg, WorkerSampleMsg, WorkerControlMsg } from "./types";
import { bedaLuma, haluskan } from "./cameraSmoother";

/** Kecepatan sampling wajib: 2 sampel/detik (spesifikasi keyframe). */
export const SAMPEL_PER_DETIK = 2;
/** Lebar frame turunan untuk deteksi cepat (deteksi tak butuh 1080p). */
const LEBAR_SAMPEL = 320;
/** Rata-rata |Δluma| yang dianggap pergantian scene. */
const AMBANG_POTONGAN = 26;
/** Batas waktu satu deteksi (ms) sebelum dianggap macet. */
const BATAS_DETECT_MS = 15000;

export interface AnalyzeOpts extends SmootherOpts {
  sampelPerDetik?: number;
  onProgress?: (fraksi: number) => void;
}

interface AntreanCb {
  (m: WorkerSampleMsg): void;
}

export class SubjectTracker {
  private worker: Worker | null = null;
  private antrean = new Map<number, AntreanCb>();
  private idBerikut = 1;
  private siap: Promise<void> | null = null;

  /**
   * Muat worker + model. wasmBase/modelUrl lokal (default public/mediapipe)
   * sudah terkemas di desktop; pemanggil bisa memakai CDN sebagai fallback.
   */
  async init(wasmBase: string, modelUrl: string): Promise<void> {
    if (this.siap) return this.siap;
    this.worker = new Worker(new URL("./faceWorker.ts", import.meta.url), { type: "module" });
    this.siap = new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("smartCrop: worker init melewati 30 dtk")), 30000);
      this.worker!.onmessage = (ev: MessageEvent) => {
        const m = ev.data as WorkerControlMsg;
        if (m.type === "ready") {
          clearTimeout(timer);
          resolve();
        } else if (m.type === "gagal") {
          clearTimeout(timer);
          reject(new Error(`smartCrop: ${m.pesan}`));
        }
      };
    });
    this.worker.postMessage({ type: "init", wasmBase, modelUrl });
    try {
      await this.siap;
    } catch (err) {
      this.tutup();
      throw err;
    }
  }

  /**
   * Analisa satu video (elemen <video> yang sudah memuat sumber):
   * seek per 0,5 dtk → tangkap frame → deteksi → kurva crop.
   * Posisi & status play video dikembalikan seperti semula.
   */
  async analisa(video: HTMLVideoElement, o: AnalyzeOpts): Promise<CropCurve> {
    if (!this.siap) throw new Error("smartCrop: panggil init() dulu");
    if (!isFinite(video.duration) || video.duration <= 0) {
      throw new Error("smartCrop: durasi video tidak diketahui — tunggu metadata termuat");
    }
    // v1.1.3: bawah dilerengkan ke 0.25 — analisa batch export memakai 0.5
    // sampel/dtk agar film panjang tak menua (kualitas tetap dijaga EMA)
    const perDetik = Math.max(0.25, Math.min(4, o.sampelPerDetik ?? SAMPEL_PER_DETIK));
    const durasiMs = Math.floor(video.duration * 1000);
    const langkah = 1000 / perDetik;

    const t0 = video.currentTime;
    const semulaJeda = video.paused;
    const sampel: CropSample[] = [];
    video.pause();
    try {
      for (let tMs = 0; tMs < durasiMs; tMs += langkah) {
        const s = await this.sampelSatu(video, tMs, sampel[sampel.length - 1], false);
        sampel.push(s);
        // tepat setelah scene-cut: satu sampel ekstra +150 ms (spesifikasi)
        if (s.potongan && tMs + 150 < durasiMs) {
          sampel.push(await this.sampelSatu(video, tMs + 150, s, true));
        }
        o.onProgress?.(Math.min(1, tMs / durasiMs));
      }
    } finally {
      // pulihkan posisi & status putar — UI tidak kaget
      try {
        video.currentTime = t0;
        if (!semulaJeda) void video.play();
      } catch {
        /* elemen mungkin sudah dilepas — abaikan */
      }
    }
    return haluskan(sampel, o);
  }

  /** Tangkap 1 frame di tMs → deteksi di worker → CropSample. */
  private async sampelSatu(video: HTMLVideoElement, tMs: number, prev: CropSample | undefined, ekstra: boolean): Promise<CropSample> {
    await seek(video, tMs / 1000);
    const fw = video.videoWidth;
    const fh = video.videoHeight;
    const skala = Math.min(1, LEBAR_SAMPEL / fw);
    const cw = Math.max(64, Math.round(fw * skala));
    const ch = Math.max(36, Math.round(fh * skala));
    const c = new OffscreenCanvas(cw, ch);
    c.getContext("2d")!.drawImage(video, 0, 0, cw, ch);
    const bitmap = await createImageBitmap(c); // ditransfer — thread utama tak memegang lagi

    const id = this.idBerikut++;
    const p = new Promise<WorkerSampleMsg>((resolve, reject) => {
      this.antrean.set(id, resolve as unknown as AntreanCb);
      setTimeout(() => {
        if (this.antrean.delete(id)) reject(new Error(`smartCrop: deteksi macet > ${BATAS_DETECT_MS / 1000} dtk`));
      }, BATAS_DETECT_MS);
    });
    const msg: WorkerDetectMsg = { type: "detect", id, tMs: Math.round(tMs), bitmap, frameW: fw, frameH: fh };
    this.worker!.postMessage(msg, [bitmap]); // transfer bitmap → nol salinan

    const m = await p;
    const s: CropSample = {
      tMs: Math.round(tMs),
      boxes: m.boxes ?? [],
      luma: m.luma,
      frameW: fw,
      frameH: fh,
    };
    if (!ekstra && prev && bedaLuma(prev.luma, s.luma) > AMBANG_POTONGAN) s.potongan = true;
    return s;
  }

  /** Matikan worker & buang seluruh state antrean. */
  tutup(): void {
    this.worker?.terminate();
    this.worker = null;
    this.siap = null;
    this.antrean.clear();
  }
}

/** Tunggu event seeked video (fallback resolve bila seek tak memicu event). */
function seek(video: HTMLVideoElement, t: number): Promise<void> {
  return new Promise((resolve) => {
    let selesai = false;
    const tutup = () => {
      if (selesai) return;
      selesai = true;
      video.removeEventListener("seeked", tutup);
      resolve();
    };
    video.addEventListener("seeked", tutup);
    video.currentTime = t;
    setTimeout(tutup, 2000); // jaga-jaga: frame sasaran = frame yang sama
  });
}
