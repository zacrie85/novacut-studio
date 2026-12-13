// ============================================================
// NOVACUT Studio — smartCrop/runAnalysis.ts (Tahap 2 AI Smart Track)
// Jembatan analisa → export: buka elemen <video> tersembunyi, jalankan
// analisaAutoCrop (worker lokal → CDN), kembalikan kurva ramping utk Clip.
// Elemen video SELALU dibersihkan di finally — tanpa dekoder bocor;
// analisa di-race dgn batas total agar batch tidak menunggu selamanya.
// ============================================================
import type { AiCurveSlim } from "./frameLayout";
import { jendelaCropUntuk } from "./frameLayout";
import { analisaAutoCrop } from "./index";
import type { SplitPolicy } from "./types";

export interface AnalisaFilmOpts {
  /** Ukuran frame output (mis. 1080×1920) — menentukan jendela crop. */
  outW: number;
  outH: number;
  /** Kebijakan dua wajah (default "activeSpeaker"). */
  fokus?: SplitPolicy;
  /** Sampel/dtk analisa: bawaan 0.5 (seimbang — kualitas vs durasi batch). */
  sampelPerDetik?: number;
  /** Umpan balik progres 0..1 (per sampel). */
  onProgress?: (fraksi: number) => void;
  /** Umpan balik status teks ("Memuat model...", dll). */
  onStatus?: (s: string) => void;
  /** Batas total analisa (ms) — lewat = gagal → pemanggil jatuh ke crop statis. */
  batasMs?: number;
}

/**
 * Analisa SATU film (URL) → kurva crop utk mesin ekspor.
 * Race dgn batas total (bawaan 15 mnt): yang molor dilaporkan gagal dan
 * batch lanjut dgn crop statis — tidak pernah menggantung.
 */
export async function analisaFilmAi(url: string, o: AnalisaFilmOpts): Promise<AiCurveSlim> {
  const el = document.createElement("video");
  el.preload = "auto";
  el.muted = true;
  el.style.display = "none";
  document.body.appendChild(el);
  const bersih = () => {
    try {
      el.removeAttribute("src");
      el.load();
      el.remove();
    } catch {
      /* elemen mungkin sudah dilepas — abaikan */
    }
  };
  try {
    await new Promise<void>((res, rej) => {
      const timer = setTimeout(() => rej(new Error("metadata film tidak termuat 30 dtk")), 30000);
      el.onloadedmetadata = () => {
        clearTimeout(timer);
        res();
      };
      el.onerror = () => {
        clearTimeout(timer);
        rej(new Error("film gagal dimuat"));
      };
      el.src = url;
    });
    if (!el.videoWidth || !el.videoHeight) throw new Error("dimensi film tidak diketahui");
    const jendela = jendelaCropUntuk(el.videoWidth, el.videoHeight, o.outW, o.outH);
    // dibungkus .then(...,...) → tak pernah reject liar setelah batas menang
    const kerja = analisaAutoCrop(el, {
      ...jendela,
      splitPolicy: o.fokus ?? "activeSpeaker",
      sampelPerDetik: o.sampelPerDetik ?? 0.5,
      onProgress: o.onProgress,
      onStatus: o.onStatus,
    }).then((c) => ({ ok: true as const, c }), (e) => ({ ok: false as const, e }));
    let timer: ReturnType<typeof setTimeout> | undefined;
    const batas = new Promise<never>((_, rej) => {
      timer = setTimeout(() => rej(new Error("analisa melewati batas waktu")), o.batasMs ?? 15 * 60_000);
    });
    try {
      const r = await Promise.race([kerja, batas]);
      if (!r.ok) throw r.e instanceof Error ? r.e : new Error(String(r.e));
      return { points: r.c.points, cropW: r.c.cropW, cropH: r.c.cropH, frameW: r.c.frameW, frameH: r.c.frameH };
    } finally {
      if (timer) clearTimeout(timer);
    }
  } finally {
    bersih();
  }
}
