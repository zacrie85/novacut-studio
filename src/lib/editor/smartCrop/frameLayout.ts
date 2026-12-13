// ============================================================
// NOVACUT Studio — smartCrop/frameLayout.ts (Tahap 2 AI Smart Track)
// Matematika MURNI kurva → layout frame: dipakai engine.drawMediaFrame
// (mesin kilat & Turbo). TANPA import DOM/browser apa pun sehingga
// bisa diuji langsung dari bun/node (uji_ai_track.js).
// ============================================================

/** Titik kurva: PUSAT jendela crop dalam px frame sumber pada tMs. */
export interface AiCurvePoint {
  tMs: number;
  x: number;
  y: number;
}

/** Kurva crop hasil analisa AI — bentuk ramping yang menempel di Clip. */
export interface AiCurveSlim {
  points: AiCurvePoint[];
  /** Ukuran jendela crop dalam px frame sumber (aspek = aspek frame output). */
  cropW: number;
  cropH: number;
  frameW: number;
  frameH: number;
}

/**
 * Titik kurva pada waktu tMs: interpolasi linier antar sampel, dijepit di
 * tepi (sebelum sampel pertama / sesudah terakhir = posisi tepi dipakai).
 * Pencarian biner — points diurutkan naik berdasarkan tMs.
 */
export function aiCurveSaat(curve: Pick<AiCurveSlim, "points">, tMs: number): AiCurvePoint {
  const pts = curve.points;
  if (!pts.length) return { tMs, x: 0, y: 0 };
  if (tMs <= pts[0].tMs) return { tMs, x: pts[0].x, y: pts[0].y };
  const last = pts[pts.length - 1];
  if (tMs >= last.tMs) return { tMs, x: last.x, y: last.y };
  let lo = 0;
  let hi = pts.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (pts[mid].tMs <= tMs) lo = mid;
    else hi = mid;
  }
  const a = pts[lo];
  const b = pts[hi];
  const span = b.tMs - a.tMs;
  const r = span > 0 ? (tMs - a.tMs) / span : 0;
  return { tMs, x: a.x + (b.x - a.x) * r, y: a.y + (b.y - a.y) * r };
}

/**
 * Layout gambar satu frame dgn kurva AI: jendela crop (aspeknya = aspek
 * frame output) dipetakan MENGISSI penuh frame output — semantik cover
 * bila aspek sumber/jendela tak persis — pusat jendela → pusat output.
 */
export function aiFrameLayout(
  curve: Pick<AiCurveSlim, "cropW" | "cropH" | "frameW" | "frameH">,
  p: AiCurvePoint,
  outW: number,
  outH: number,
): { dx: number; dy: number; dw: number; dh: number } {
  const skala = Math.max(outW / Math.max(1, curve.cropW), outH / Math.max(1, curve.cropH));
  const dw = curve.frameW * skala;
  const dh = curve.frameH * skala;
  const dx = outW / 2 - p.x * skala;
  const dy = outH / 2 - p.y * skala;
  return { dx, dy, dw, dh };
}

/**
 * Ukuran jendela crop utk frame output W×H dari sumber fw×fh: jendela
 * sebesar mungkin yang aspeknya sama dengan output (tinggi penuh utk
 * sumber 16:9 → output 9:16; lebar penuh utk sumber lebih sempit).
 */
export function jendelaCropUntuk(fw: number, fh: number, outW: number, outH: number): { cropW: number; cropH: number } {
  const rOut = outW / Math.max(1, outH);
  if (fw / Math.max(1, fh) >= rOut) {
    return { cropW: Math.min(fw, fh * rOut), cropH: fh };
  }
  return { cropW: fw, cropH: Math.min(fh, fw / rOut) };
}
