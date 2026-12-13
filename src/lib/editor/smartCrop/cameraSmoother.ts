// ============================================================
// NOVACUT Studio — cameraSmoother.ts (Tahap 1 AI Smart Auto-Crop)
// Logika MURNI (tanpa DOM/worker): pilih subjek, kebijakan dua wajah,
// fallback saliency gerak, stabilisasi EMA + deadzone, dan resample
// kurva per-frame. 100% bisa diuji offline (uji_kamera_halus.js).
// ============================================================
import type { Box, CropCurve, CropSample, CurvePoint, LumaGrid, SmootherOpts, TrackMode } from "./types";

// ---------------- pemilihan subjek ----------------

/**
 * Skor dominansi wajah: luas × kepercayaan, dengan bonus di dekat
 * pusat horizontal (wajah paling tengah biasanya pembicara aktif).
 */
export function skorWajah(b: Box): number {
  const pusatX = b.x + b.w / 2;
  const pusatY = b.y + b.h / 2;
  return b.w * b.h * b.score * (1 - Math.abs(pusatX - 0.5) * 0.8 - Math.abs(pusatY - 0.5) * 0.4);
}

/** Wajah dengan skor dominansi tertinggi, atau null bila kosong. */
export function pilihWajahUtama(boxes: Box[]): Box | null {
  let terbaik: Box | null = null;
  let skorTerbaik = -1;
  for (const b of boxes) {
    const s = skorWajah(b);
    if (s > skorTerbaik) {
      skorTerbaik = s;
      terbaik = b;
    }
  }
  return terbaik;
}

/** Dua wajah terbesar (urut luas), atau null bila kurang dari 2. */
function duaTerbesar(boxes: Box[]): [Box, Box] | null {
  if (boxes.length < 2) return null;
  const urut = [...boxes].sort((a, b) => b.w * b.h - a.w * a.h);
  return [urut[0], urut[1]];
}

/** True bila 2 wajah terbesar berjauhan secara horizontal (podcast). */
export function duaWajahBerjauhan(boxes: Box[], ambang: number): boolean {
  const dua = duaTerbesar(boxes);
  if (!dua) return false;
  const kiri = dua[0].x + dua[0].w / 2;
  const kanan = dua[1].x + dua[1].w / 2;
  return Math.abs(kanan - kiri) > ambang;
}

/** Dua wajah terbesar urut kiri → kanan (untuk komposit split-screen). */
export function kotakSplit(boxes: Box[]): [Box, Box] | null {
  const dua = duaTerbesar(boxes);
  if (!dua) return null;
  return dua[0].x <= dua[1].x ? [dua[0], dua[1]] : [dua[1], dua[0]];
}

// ---------------- saliency gerak (fallback tanpa wajah) ----------------

/**
 * Centroid pergerakan antar dua grid luminance: rata-rata berbobot
 * |Δluma|. Mengembalikan null bila gerakan terlalu kecil (dianggap
 * statis → jatuh ke center-crop).
 */
export function centroidGerak(a: LumaGrid | undefined, b: LumaGrid | undefined): { x: number; y: number; energi: number } | null {
  if (!a || !b || a.w !== b.w || a.h !== b.h) return null;
  let sx = 0;
  let sy = 0;
  let tot = 0;
  for (let y = 0; y < a.h; y++) {
    for (let x = 0; x < a.w; x++) {
      const i = y * a.w + x;
      const d = Math.abs(b.data[i] - a.data[i]);
      if (d > 8) {
        sx += x * d;
        sy += y * d;
        tot += d;
      }
    }
  }
  if (tot < a.w * a.h * 0.5) return null; // gerakan global terlalu kecil
  return {
    x: (sx / tot + 0.5) / a.w,
    y: (sy / tot + 0.5) / a.h,
    energi: tot / (a.w * a.h),
  };
}

/** Beda rata-rata |Δluma| antar grid — detektor scene-cut murah. */
export function bedaLuma(a: LumaGrid | undefined, b: LumaGrid | undefined): number {
  if (!a || !b || a.w !== b.w || a.h !== b.h) return 0;
  let tot = 0;
  const n = a.w * a.h;
  for (let i = 0; i < n; i++) tot += Math.abs(b.data[i] - a.data[i]);
  return tot / n;
}

// ---------------- inti: stabilisasi & kurva ----------------

/**
 * Ubah sampel mentah menjadi kurva crop per-frame yang halus:
 *  1) tentukan mode global (wajah / duaWajahSplit / gerak / tengah),
 *  2) target pusat kamera per sampel,
 *  3) stabilisasi EMA (konstanta waktu halfLife) + deadzone anti-jitter,
 *  4) clamp agar jendela crop tidak keluar frame,
 *  5) resample linear ke fpsTarget.
 */
export function haluskan(sampel: CropSample[], o: SmootherOpts): CropCurve {
  if (!sampel.length) throw new Error("smartCrop: tidak ada sampel untuk dihaluskan");
  const frameW = sampel[0].frameW || 1;
  const frameH = sampel[0].frameH || 1;
  const fps = Math.max(1, Math.min(60, Math.round(o.fpsTarget ?? 30)));
  const halfLife = Math.max(0.05, o.halfLifeS ?? 0.8);
  const deadzone = o.deadzonePx ?? frameW * 0.02;
  const ambangDua = o.ambangDuaWajah ?? 0.35;
  const policy = o.splitPolicy ?? "activeSpeaker";
  const clampX = (x: number) => Math.min(frameW - o.cropW / 2, Math.max(o.cropW / 2, x));
  const clampY = (y: number) => Math.min(frameH - o.cropH / 2, Math.max(o.cropH / 2, y));

  // --- 1) keputusan mode dari statistik sampel
  const n = sampel.length;
  let nWajah = 0;
  let nDua = 0;
  for (const s of sampel) {
    if (s.boxes.length > 0) nWajah++;
    if (s.boxes.length >= 2 && duaWajahBerjauhan(s.boxes, ambangDua)) nDua++;
  }
  let mode: TrackMode;
  if (nWajah >= n * 0.3 && nDua >= n * 0.3 && policy === "splitScreen") mode = "duaWajahSplit";
  else if (nWajah >= n * 0.3) mode = "wajah";
  else mode = "gerak";

  const sampelSplit = sampel.find((s) => s.boxes.length >= 2 && duaWajahBerjauhan(s.boxes, ambangDua));
  const splitBoxes = mode === "duaWajahSplit" && sampelSplit ? kotakSplit(sampelSplit.boxes) ?? undefined : undefined;

  // --- 2) target pusat kamera per sampel (null = gap → pegang nilai terakhir)
  const targets: (CurvePoint | null)[] = sampel.map((s, i) => {
    if (mode === "wajah") {
      const f = pilihWajahUtama(s.boxes);
      if (!f) return null;
      // sedikit di atas pusat wajah (aturan komposisi rule-of-thirds)
      return { tMs: s.tMs, x: (f.x + f.w / 2) * frameW, y: (f.y + f.h * 0.45) * frameH };
    }
    if (mode === "duaWajahSplit") {
      const k = kotakSplit(s.boxes);
      if (!k) return null;
      // kamera diam di tengah; pemotongan atas-bawah dikerjakan mesin ekspor
      return { tMs: s.tMs, x: frameW / 2, y: ((k[0].y + k[0].h / 2 + k[1].y + k[1].h / 2) / 2) * frameH };
    }
    const g = centroidGerak(sampel[i - 1]?.luma, s.luma);
    return g ? { tMs: s.tMs, x: g.x * frameW, y: g.y * frameH } : null;
  });
  if (mode === "gerak" && targets.every((t) => t === null)) mode = "tengah";

  // --- 3) EMA + deadzone per sampel
  const halus: CurvePoint[] = [];
  let xs = NaN;
  let ys = NaN;
  let tPrev = NaN;
  for (let i = 0; i < sampel.length; i++) {
    const s = sampel[i];
    const t = targets[i];
    if (!t) {
      // gap tanpa wajah/gerak: pegang posisi terakhir (kamera tidak melompat)
      if (!isFinite(xs)) {
        xs = clampX(frameW / 2);
        ys = clampY(frameH / 2);
      }
      halus.push({ tMs: s.tMs, x: xs, y: ys });
      tPrev = s.tMs;
      continue;
    }
    const dt = isFinite(tPrev) ? Math.max(0.001, (s.tMs - tPrev) / 1000) : halfLife;
    const a = 1 - Math.exp((-Math.LN2 * dt) / halfLife); // EMA adaptif jarak antar-sampel
    if (!isFinite(xs)) {
      xs = t.x;
      ys = t.y;
    } else {
      // deadzone: getaran mikro diabaikan sepenuhnya (anti-jitter)
      if (Math.abs(t.x - xs) > deadzone) xs += a * (t.x - xs);
      if (Math.abs(t.y - ys) > deadzone * (frameH / frameW)) ys += a * (t.y - ys);
    }
    xs = clampX(xs);
    ys = clampY(ys);
    halus.push({ tMs: s.tMs, x: xs, y: ys });
    tPrev = s.tMs;
  }

  // --- 4) resample linear ke fps target
  const durasiMs = sampel[n - 1].tMs;
  const points: CurvePoint[] = [];
  let j = 0;
  for (let t = 0; t <= durasiMs + 1e-6; t += 1000 / fps) {
    while (j < halus.length - 1 && halus[j + 1].tMs < t) j++;
    const A = halus[j];
    const B = halus[Math.min(j + 1, halus.length - 1)];
    const span = Math.max(1, B.tMs - A.tMs);
    const u = Math.min(1, Math.max(0, (t - A.tMs) / span));
    const x = isFinite(A.x + (B.x - A.x) * u) ? A.x + (B.x - A.x) * u : A.x;
    const y = isFinite(A.y + (B.y - A.y) * u) ? A.y + (B.y - A.y) * u : A.y;
    points.push({ tMs: Math.round(t), x: clampX(x), y: clampY(y) });
  }
  // mode tengah: kamera tetap di pusat frame
  if (mode === "tengah") {
    for (const p of points) {
      p.x = clampX(frameW / 2);
      p.y = clampY(frameH / 2);
    }
  }

  return { mode, fps, durasiMs, cropW: o.cropW, cropH: o.cropH, frameW, frameH, points, splitBoxes };
}
