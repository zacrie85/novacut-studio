// NOVACUT Studio v1.2.22 - FRAME VIDEO (bingkai mengelilingi video).
// Permintaan pengguna: menu baru di Mode Sederhana langkah "Teks" —
// (1) frame GARIS NEON BERPUTAR mengelilingi video — ketebalan garis diatur
//     MANUAL (px), dan (9) frame TRANSPARAN berTema: batik, dangdut, horor,
//     pesta, festival, hollywood, drama, movie, sinema.
//     Semua frame HANYA GARIS & DEKORASI — tanpa tulisan apa pun.
// Satu jalur untuk semua: pratinjau langsung, mesin kilat & mesin Turbo —
// composeFrame memanggil drawVideoFrame (pola yang sama dengan watermark).
// PNG tema (public/frames/<id>.png, 1920×1080 transparan) di-decode SEKALI
// lalu di-cache (ensureVideoFrame di awal export & saat menu dipakai); NEON
// digambar langsung per-frame (animasi mengikuti waktu render).

export type VideoFrameId =
  | "neon"
  | "batik"
  | "dangdut"
  | "horor"
  | "pesta"
  | "festival"
  | "hollywood"
  | "drama"
  | "movie"
  | "sinema";

/** daftar pilihan menu FRAME VIDEO — "" (tanpa frame) selalu pilihan pertama */
export const VIDEO_FRAMES: { id: VideoFrameId | ""; label: string }[] = [
  { id: "", label: "Tanpa Frame" },
  { id: "neon", label: "Neon Berputar" },
  { id: "batik", label: "Batik" },
  { id: "dangdut", label: "Dangdut" },
  { id: "horor", label: "Horor" },
  { id: "pesta", label: "Pesta" },
  { id: "festival", label: "Festival" },
  { id: "hollywood", label: "Hollywood" },
  { id: "drama", label: "Drama" },
  { id: "movie", label: "Movie" },
  { id: "sinema", label: "Sinema" },
];

/** id frame tema yang dipasang sebagai PNG (neon digambar kanvas, bukan PNG) */
export const FRAME_TEMA_IDS: string[] = [
  "batik",
  "dangdut",
  "horor",
  "pesta",
  "festival",
  "hollywood",
  "drama",
  "movie",
  "sinema",
];

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** id frame video yang valid (utk sane saat memuat setelan) — selain daftar ini → "" */
export function saneVideoFrame(v: unknown): string {
  return typeof v === "string" && (v === "neon" || FRAME_TEMA_IDS.includes(v)) ? v : "";
}

/** ketebalan garis neon (px) — diatur manual pengguna: bulat 2..60, bawaan 10 */
export function saneTebalNeon(v: unknown): number {
  const n = typeof v === "number" ? v : Number(v);
  if (!isFinite(n) || n <= 0) return 10;
  return Math.round(clamp(n, 2, 60));
}

/** cache gambar frame tema per id */
const imgCache = new Map<string, HTMLImageElement>();

/** v1.2.22: PERAWATAN — buang cache PNG frame video di memori */
export function bersihkanVideoFrame(): string {
  const n = imgCache.size;
  imgCache.clear();
  return n ? `${n} cache frame video dibebaskan` : "sudah bersih";
}

/** Decode PNG frame tema (public/frames/<id>.png) — dipanggil di awal export
 * & saat setelan dipakai. Aman dipanggil berulang (cache). Neon TIDAK butuh
 * decode (digambar kanvas). Resolve null bila gagal dibaca. */
export async function ensureVideoFrame(id: string): Promise<HTMLImageElement | null> {
  if (!id || !FRAME_TEMA_IDS.includes(id)) return null;
  const hit = imgCache.get(id);
  if (hit) return hit.complete && hit.naturalWidth ? hit : null;
  try {
    const img = new Image();
    img.decoding = "async";
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error(`frame video ${id} gagal dimuat`));
      img.src = `/frames/${id}.png`;
    });
    if (imgCache.size > 12) imgCache.clear();
    imgCache.set(id, img);
    return img;
  } catch {
    return null;
  }
}

/** Gambar frame video di seluruh kanvas (w×h).
 * NEON: rangka neon samar mengikuti tepi + DUA segmen garis bercahaya yang
 * BERPUTAR mengelilingi video (biru sian searah, magenta berlawanan) —
 * ketebalan = tebal px (manual). TEMA: PNG transparan diregangkan penuh
 * mengikuti tepi layar. Bila PNG belum ter-decode, decode dipicu diam-diam —
 * frame berikutnya langsung tergambar (persis pola watermark). */
export function drawVideoFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  id: string,
  tebal: number | undefined,
  t: number,
) {
  if (!id) return;
  if (id === "neon") {
    const tb = saneTebalNeon(tebal);
    const inset = tb * 0.75 + Math.min(w, h) * 0.006;
    const x = inset;
    const y = inset;
    const ww = Math.max(10, w - inset * 2);
    const hh = Math.max(10, h - inset * 2);
    const r = Math.min(tb * 1.8, 28);
    const kel = 2 * (ww + hh) + 2 * Math.PI * r - 8 * r; // keliling rounded-rect
    ctx.save();
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    // rangka neon samar — jalur penuh mengikuti tepi video
    ctx.beginPath();
    ctx.roundRect(x, y, ww, hh, r);
    ctx.strokeStyle = "rgba(34,230,255,0.28)";
    ctx.lineWidth = Math.max(1, tb * 0.5);
    ctx.stroke();
    // GARIS NEON BERPUTAR — segmen bercahaya berjalan mengelilingi video
    ctx.beginPath();
    ctx.roundRect(x, y, ww, hh, r);
    ctx.setLineDash([kel * 0.16, kel * 0.84]);
    ctx.lineDashOffset = -((t * kel * 0.1) % kel);
    ctx.shadowColor = "rgba(34,230,255,0.95)";
    ctx.shadowBlur = tb * 1.6;
    ctx.strokeStyle = "#22e6ff";
    ctx.lineWidth = tb;
    ctx.stroke();
    // ular kedua — magenta, arah berlawanan, lebih tipis
    ctx.lineDashOffset = kel / 2 + ((t * kel * 0.07) % kel);
    ctx.shadowColor = "rgba(255,61,240,0.95)";
    ctx.strokeStyle = "#ff3df0";
    ctx.lineWidth = Math.max(1, tb * 0.6);
    ctx.stroke();
    ctx.restore();
    return;
  }
  const img = imgCache.get(id);
  if (!img || !img.complete || !img.naturalWidth) {
    void ensureVideoFrame(id);
    return;
  }
  ctx.drawImage(img, 0, 0, w, h);
}
