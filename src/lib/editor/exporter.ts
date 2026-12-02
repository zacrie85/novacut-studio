// NOVACUT Studio - Export & Split: dua mesin render
//  1) MODE KILAT (bawaan): WebCodecs offscreen — video TIDAK diputar, 5-10x lebih
//     cepat, bisa beberapa video sekaligus (paralel). Lihat fastExport.ts.
//     v1.0.17: MESIN TURBO (turboExport.ts) — decode WebCodecs murni + audio
//     stream-copy, dan antrean render GLOBAL PER BAGIAN (semua bagian dari
//     seluruh batch dirender bersamaan sesuai anggaran RAM, bukan per film).
//  2) MODE KOMPATIBEL: rekam real-time via MediaRecorder (jalur lama).
// Fitur: cover otomatis, teks judul/deskripsi/part, subtitle AI (bahasa Indonesia).

import { bersihkanJudul, grabFrame, aiRecommendTemplates, analyzeVideoFrames, buildBackdropPrompt, buildKisahPrompt, buildPosterPrompt, drawCoverFrame, gradientImage, kesalahanPosterAI, loadImage, plainCoverDataURL, posterKompositCineDataURL, posterFallbackDataURL, posterRetouchLokalDataURL, posterTimeRange, renderCoverToDataURL, renderPosterTextDataURL, thumbnailPartDataURL, aiPosterizeDataURL, resolvePosterTemplateId, jalurPosterAI } from "./covers";
import { COVER_TEMPLATES, partLabel, slugify, uid } from "./constants";
import { engine } from "./engine";
import { adjustRangesToSilence, exportRangeFast, fastSupported, AudioDecodeCache } from "./fastExport";
import { ensureAppFonts } from "./fonts";
import { fileSizeInDir, isDesktopFS, notifyDesktop, saveBlobToDir, shutdownPC } from "./fsBridge";
import { normalizeEnhance } from "./playlistExport";
import { posisiPartEfektif } from "./textStyle";
import { dimsFor, useEditor, totalDuration } from "./store";
import { transcribeAsset, type SubSegment } from "./subtitles";
import { audioCopyAllowed, exportSegmentTurbo, releaseTurboParse, turboEligible } from "./turboExport";
import { isCompositeFrame } from "./titleFrames";
import type { BatchJobView, Clip, CoverConfig, CoverFrameStyle, MediaAsset, Track } from "./types";
import { ensureWatermark } from "./watermark";
import { fillZoomFor } from "./visual";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// =====================================================================
// v1.0.77: KONTROL MANUAL BATCH — tombol di panel Export & Split:
//  - "Lewati Video Ini" (Next): bagian-bagian video yang sedang dirender
//    DILEWATI (tidak jadi dibuat filenya) → batch langsung lanjut ke video
//    berikutnya. Penyelamat saat video macet di beberapa bagian akhir.
//  - "Stop Render": seluruh batch dihentikan — bagian berjalan dibatalkan,
//    tidak ada pekerjaan baru dimulai.
// Sinyal `aborted` dipegang tiap segmen berjalan; mesin Turbo/kilat memeriksa
// sinyal ini dan berhenti bersih (writer di-abort, tidak ada file korup).
// =====================================================================
export interface BatchAbortSignal {
  aborted: boolean;
}
const batchCtl: {
  stopReq: boolean;
  signals: Set<BatchAbortSignal>;
  /** peta sinyal → indeks film pemiliknya (agar tombol Lewati tahu sinyal film mana) */
  signalFilm: Map<BatchAbortSignal, number>;
  skipCurrent: (() => void) | null;
  stop: (() => void) | null;
} = { stopReq: false, signals: new Set(), signalFilm: new Map(), skipCurrent: null, stop: null };

/** v1.0.77: LEWATI video yang sedang diproses — lanjut ke video berikutnya (tombol Next) */
export function batchSkipCurrentVideo() {
  batchCtl.skipCurrent?.();
}
/** v1.0.77: HENTIKAN seluruh render export & split (tombol Stop) */
export function batchStopRender() {
  batchCtl.stop?.();
}
/** batch sedang berjalan & tombol manual aktif? (utk UI) */
export function batchManualActive(): boolean {
  return !!(batchCtl.skipCurrent || batchCtl.stop);
}

// ===== v1.0.16: bunyi "ting" — AudioContext dibuat sekali, dipakai sepanjang batch =====
let chimeCtx: AudioContext | null = null;
/** Bunyi pendek saat satu film selesai ("film") dan saat seluruh batch tuntas ("done") */
function chime(kind: "film" | "done") {
  try {
    chimeCtx ??= new AudioContext();
    if (chimeCtx.state === "suspended") void chimeCtx.resume();
    const t = chimeCtx.currentTime;
    const tones: [number, number][] = kind === "film" ? [[880, 0]] : [[659.25, 0], [987.77, 0.15]];
    for (const [freq, dt] of tones) {
      const o = chimeCtx.createOscillator();
      const g = chimeCtx.createGain();
      o.type = "sine";
      o.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, t + dt);
      g.gain.exponentialRampToValueAtTime(0.18, t + dt + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dt + 0.4);
      o.connect(g);
      g.connect(chimeCtx.destination);
      o.start(t + dt);
      o.stop(t + dt + 0.45);
    }
  } catch {
    /* audio tidak tersedia — abaikan */
  }
}

/** batasi ukuran huruf relatif (0.012–0.2) dengan bawaan aman */
function clampPct(v: number | undefined, def: number): number {
  const n = typeof v === "number" && isFinite(v) ? v : def;
  return Math.max(0.012, Math.min(0.2, n));
}

/** posisi geser teks (% layar, -45..45) -> fraksi (aman untuk data lama) */
function clampOffPct(v: number | undefined): number {
  const n = typeof v === "number" && isFinite(v) ? Math.round(v) : 0;
  return Math.max(-45, Math.min(45, n)) / 100;
}

/** v1.0.22: posisi vertikal langsung (% layar 0..100) -> fraksi 0..1.
 * Setelan lama tanpa nilai otomatis memakai default (judul = 100 bawah,
 * part = 0 atas) sesuai posisi bawaan baru. */
function clampV(v: number | undefined, def: number): number {
  const n = typeof v === "number" && isFinite(v) ? Math.round(v) : def;
  return Math.max(0, Math.min(100, n)) / 100;
}

/**
 * Petakan segmen subtitle (waktu SUMBER video) ke waktu timeline.
 * Memakai rumus kebalikan srcTime engine: t = clip.start + ((S - inPoint) % srcSeg) / speed
 */
function mapSubsToTimeline(segs: SubSegment[], clips: Clip[]): SubSegment[] {
  const out: SubSegment[] = [];
  const videoClips = clips.filter((c) => c.kind === "video").sort((a, b) => a.start - b.start);
  for (const seg of segs) {
    const mid = (seg.start + Math.max(seg.start, seg.end - 0.05)) / 2;
    const clip = videoClips.find((c) => {
      const srcSeg = (c.duration * c.speed) / Math.max(1, c.loopCount);
      return mid >= c.inPoint && mid < c.inPoint + Math.max(0.033, srcSeg);
    });
    if (!clip) continue;
    const srcSeg = Math.max(0.033, (clip.duration * clip.speed) / Math.max(1, clip.loopCount));
    const span = Math.max(0.2, seg.end - seg.start);
    const local = (t: number) => clip.start + (((t - clip.inPoint) % srcSeg + srcSeg) % srcSeg) / Math.max(0.25, clip.speed);
    const t0 = local(Math.max(clip.inPoint, seg.start));
    const t1 = t0 + span / Math.max(0.25, clip.speed);
    if (t1 - t0 < 0.2) continue;
    out.push({ start: t0, end: Math.min(t1, clip.start + clip.duration), text: seg.text });
  }
  return out.sort((a, b) => a.start - b.start);
}

/** v1.0.30: cocokkan cue subtitle MANUAL (file .srt/.vtt dari menu Teks) dengan
 * film — nama file subtitle sama (tanpa ekstensi/tanda baca) dengan nama video
 * → hanya film itu yang memakai; playlist berisi SATU film → selalu dipakai;
 * tidak cocok → film ini tanpa subtitle manual ( hindari srt episode-1 menempel
 * di episode-2 ). */
function manualSubsForJob(job: { asset: MediaAsset }, srtName: string | undefined, cues: SubSegment[], single: boolean): SubSegment[] {
  if (single || !srtName) return cues;
  const norm = (s: string) => s.replace(/\.[^.]+$/, "").toLowerCase().replace(/[^a-z0-9]+/g, "");
  const base = norm(srtName);
  const film = norm(job.asset.name);
  if (!base || !film) return cues;
  return base === film || film.includes(base) || base.includes(film) ? cues : [];
}

/** Sisipkan klip teks SUBTITLE (waktu timeline) ke proyek mentah — dipakai mode
 * "export saja" (tanpa split) karena proyek itu tidak lewat buildSplitProject. */
function appendSubtitleClips(
  clips: Clip[],
  tracks: Track[],
  subs: SubSegment[]
): { clips: Clip[]; tracks: Track[] } {
  if (!subs.length) return { clips, tracks };
  const tt = ensureTextTrack(tracks);
  const fontAuto = useEditor.getState().texts.fontAuto || "condensed";
  const subSize = 0.028;
  const extra: Clip[] = subs
    .filter((s) => s.end - s.start >= 0.25)
    .map((seg) =>
      baseClip({
        trackId: tt.textTrack.id,
        kind: "text",
        start: seg.start,
        duration: seg.end - seg.start,
        text: {
          content: seg.text,
          size: subSize,
          color: "#ffffff",
          font: fontAuto,
          anim: "fade",
          pos: "bottom",
          bg: "bar",
          stroke: true,
          offY: -0.06,
        },
      })
    );
  return { clips: [...clips, ...extra], tracks: tt.tracks };
}

// MP4 diprioritaskan (H.264 + AAC untuk kompatibilitas terbaik,
// lalu H.264 + Opus, lalu default bawaan browser)
const MP4_CANDIDATES = [
  "video/mp4;codecs=avc1.640028,mp4a.40.2",
  "video/mp4;codecs=avc1.42E01E,mp4a.40.2",
  "video/mp4;codecs=avc1,mp4a.40.2",
  "video/mp4;codecs=avc1,opus",
  "video/mp4",
];
const WEBM_CANDIDATES = ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"];

export interface ExportFormat {
  mime: string;
  ext: ".mp4" | ".webm";
  label: string;
}

let cachedFormat: ExportFormat | null = null;

/** Pilih format rekaman terbaik: MP4 dulu, WebM sebagai fallback */
export function pickExportFormat(): ExportFormat {
  if (cachedFormat) return cachedFormat;
  if (typeof MediaRecorder !== "undefined") {
    for (const mime of MP4_CANDIDATES) {
      if (MediaRecorder.isTypeSupported(mime)) {
        cachedFormat = { mime, ext: ".mp4", label: "MP4 (H.264)" };
        return cachedFormat;
      }
    }
    for (const mime of WEBM_CANDIDATES) {
      if (MediaRecorder.isTypeSupported(mime)) {
        cachedFormat = { mime, ext: ".webm", label: "WebM (VP9/VP8)" };
        return cachedFormat;
      }
    }
  }
  cachedFormat = { mime: "video/webm", ext: ".webm", label: "WebM" };
  return cachedFormat;
}

/** Rekam rentang timeline menjadi blob video (MP4/WebM) */
export async function exportRange(start: number, end: number, onProgress?: (p: number) => void): Promise<Blob> {
  const canvas = engine.canvas;
  if (!canvas) throw new Error("Canvas belum siap");
  await ensureAppFonts(); // pastikan font sinematik bundel siap sebelum merekam
  engine.ensureAudio();
  // Tunggu AudioContext siap MAKSIMAL 0.9 detik — di perangkat tanpa output audio
  // resume() bisa menggantung selamanya sehingga export macet di awal.
  await Promise.race([engine.audioCtx?.resume().catch(() => {}), sleep(900)]);
  await sleep(150);

  const fmt = pickExportFormat();
  const stream = engine.captureStream(30);
  if (!stream) throw new Error("Browser tidak mendukung perekaman canvas");
  // Sumber audio senyap: WAJIB agar track audio mengalir sejak detik pertama rekaman.
  // Tanpa ini muxer MP4 baru "mengunci" timeline saat sampel audio pertama benar-benar
  // masuk (mis. video tanpa musik: suara baru ada setelah layar cover) sehingga
  // beberapa detik pertama hasil render bisa hilang.
  let silent: OscillatorNode | null = null;
  if (engine.recDest && engine.audioCtx) {
    try {
      silent = engine.audioCtx.createOscillator();
      const sg = engine.audioCtx.createGain();
      sg.gain.value = 0;
      silent.connect(sg);
      sg.connect(engine.recDest);
      silent.start();
    } catch {
      silent = null;
    }
  }
  if (engine.recDest) {
    for (const tr of engine.recDest.stream.getAudioTracks()) stream.addTrack(tr);
  }
  const rec = new MediaRecorder(stream, {
    mimeType: fmt.mime,
    videoBitsPerSecond: 9_000_000,
    audioBitsPerSecond: 192_000,
  });
  const chunks: BlobPart[] = [];
  rec.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };
  const stopped = new Promise<Blob>((resolve) => {
    rec.onstop = () => {
      try {
        silent?.stop();
        silent?.disconnect();
      } catch {
        /* ignore */
      }
      resolve(new Blob(chunks, { type: fmt.mime }));
    };
  });

  engine.pause();
  engine.seek(start);
  await sleep(450); // beri waktu seek
  // SIAPKAN frame video sejak SEKARANG (saat cover masih tampil): elemen video
  // sudah di-seek ke posisi sumber yang benar, jadi begitu cover selesai konten
  // langsung tampil tanpa layar hitam — detik cover TIDAK memakan detik video.
  await engine.prepareUpcoming(12);
  rec.start(400);
  await sleep(300); // pre-roll singkat: bingkai pertama & aliran audio terkunci dulu sebelum playback
  const dur = Math.max(0.1, end - start);
  engine.play({
    stopAt: end,
    onDone: () => {
      setTimeout(() => {
        if (rec.state !== "inactive") rec.stop();
      }, 200);
    },
  });
  // pantau progres
  await new Promise<void>((resolve) => {
    const iv = setInterval(() => {
      const t = useEditor.getState().playhead;
      onProgress?.(Math.min(1, (t - start) / dur));
      if (!engine.playing) {
        clearInterval(iv);
        resolve();
      }
    }, 200);
  });
  const blob = await stopped;
  return blob;
}

function ensureTextTrack(tracks: Track[]): { tracks: Track[]; textTrack: Track } {
  let textTrack = tracks.find((t) => t.kind === "text");
  let out = tracks;
  if (!textTrack) {
    textTrack = { id: uid("tr"), kind: "text", name: "Teks Export", muted: false, hidden: false };
    out = [...tracks, textTrack];
  }
  return { tracks: out, textTrack };
}

function ensureVideoTrack(tracks: Track[]): { tracks: Track[]; videoTrack: Track } {
  let videoTrack = tracks.find((t) => t.kind === "video");
  let out = tracks;
  if (!videoTrack) {
    videoTrack = { id: uid("tr"), kind: "video", name: "Video Export", muted: false, hidden: false };
    out = [videoTrack, ...tracks];
  }
  return { tracks: out, videoTrack };
}

function baseClip(patch: Partial<Clip>): Clip {
  return {
    id: uid("cl"),
    trackId: "",
    kind: "video",
    start: 0,
    duration: 1,
    inPoint: 0,
    speed: 1,
    loopCount: 1,
    volume: 1,
    fadeIn: 0,
    fadeOut: 0,
    effects: [],
    zoom: 1,
    panX: 0,
    panY: 0,
    ...patch,
  };
}

export interface SplitProject {
  clips: Clip[];
  tracks: Track[];
  assets: MediaAsset[];
  duration: number;
}

export interface SplitProjectOptions {
  /** teks judul/deskripsi/part tampil selama SELURUH video berjalan (bukan hanya beberapa detik di awal) */
  persistText?: boolean;
  /** subtitle AI (waktu TIMELINE, sudah termasuk geser cover) — di-burn-in ke hasil */
  subs?: SubSegment[];
  /** v1.0.69: id ASSET gambar THUMBNAIL part (poster + badge part/episode besar
   * ber-frame) — disisipkan ±1 dtk di DETIK PERTAMA video SEBELUM cover
   * (permintaan pengguna: "thumbnailnya ada di dalam video di bagian detik
   * pertama baru kemudian di ikuti dengan cover setelah itu videonya") */
  thumbnailAssetId?: string;
}

/** Bangun proyek sementara untuk satu bagian hasil split (dengan cover + teks part) */
export function buildSplitProject(
  st: ReturnType<typeof useEditor.getState>,
  partIndex: number,
  totalParts: number,
  rangeStart: number,
  rangeEnd: number,
  opts?: SplitProjectOptions
): SplitProject {
  const s = st.exportSettings;
  const shift = s.includeCover && st.cover.coverAssetId ? Math.max(2, Math.min(5, s.coverDuration)) : 0;
  // v1.0.69: INTRO THUMBNAIL DI DALAM VIDEO — ±1 dtk gambar thumbnail (poster +
  // badge part/episode besar ber-frame) di DETIK
  // PERTAMA, lalu cover 2-5 dtk, baru isi video. Aktif hanya saat cover aktif
  // dan asset thumbnail berhasil dibuat; gagal → langsung cover seperti dulu.
  const intro = shift > 0 && opts?.thumbnailAssetId ? 1 : 0;
  const persist = !!opts?.persistText;
  // durasi isi video bagian ini (tanpa cover)
  const contentLen = Math.max(0.1, rangeEnd - rangeStart);
  // gaya tulisan otomatis dari menu Teks (ukuran huruf & font, bisa diatur pengguna)
  const titleSize = clampPct(st.texts.titleSize, 0.042);
  const descSize = clampPct(st.texts.descSize, 0.026);
  const partSize = clampPct(st.texts.partSize, 0.052);
  const fontAuto = st.texts.fontAuto || "condensed";
  let tracks = st.tracks.map((t) => ({ ...t }));
  let assets = [...st.assets];

  const clips: Clip[] = [];
  for (const clip of st.clips) {
    const cEnd = clip.start + clip.duration;
    // potong klip HANYA sepanjang rentang bagian ini (interseksi) —
    // sebelumnya klip tidak dipotong + inPoint diberi offset rentang sehingga
    // posisi sumber terhitung DOBEL: bagian ke-2 dst. melompati/mengulang isi
    // video (bagian tidak nyambung) dan bagian akhir layar hitam.
    const os = Math.max(clip.start, rangeStart);
    const oe = Math.min(cEnd, rangeEnd);
    if (oe - os < 0.05) continue;
    const nc = baseClip({
      ...clip,
      start: os - rangeStart + shift + intro,
      duration: oe - os,
      transition: os <= clip.start + 0.05 ? clip.transition : undefined,
    });
    if ((clip.kind === "video" || clip.kind === "audio") && os > clip.start + 0.001) {
      // posisi sumber saat konten bagian ini dimulai; modulo menangani klip loop (>1)
      const srcSeg = (clip.duration * clip.speed) / Math.max(1, clip.loopCount);
      nc.inPoint = clip.inPoint + (((os - clip.start) * clip.speed) % Math.max(0.04, srcSeg));
    }
    clips.push(nc);
  }

  // gaya teks part mengikuti pilihan pengguna (Episode/Bagian/Eps/EP/Part);
  // sebelumnya selalu "Part" karena membaca field yang salah
  const label = partLabel(st.texts?.labelStyle || "Part", partIndex, totalParts, true);

  // v1.0.54: posisi part OTOMATIS BERLAWANAN JUDUL (keluhan: label part selalu di
  // atas → bertumpuk dgn judul template Hollywood Zombieland & Komik HUMOR #BAPER
  // yang juga di ATAS). Zona judul poster (covers.ts): Hollywood & Komik = ATAS,
  // Gala Malam & Neon Panggung = BAWAH. Judul MESIN tampil saat video → berlawanan
  // titleV. Flip mati → slider Part manual (partV).
  const aiPoster = !!st.assets.find((a) => a.id === st.cover.coverAssetId)?.aiMade && !st.cover.posterTitleOverlay;
  const posterAdaJudulTpl = aiPoster && (st.cover.posterTextMode ?? "app") === "app" && (st.cover.posterTextIsi ?? "judul") !== "part";
  const posterTplIdP = resolvePosterTemplateId(st.cover, st.texts.title || st.project.name || "");
  const judulPosterAtas = !(posterTplIdP === "poster-gala" || posterTplIdP === "poster-neon");
  const judulMesinTampil = s.showTitleText && !!st.texts.title;
  // v1.0.59: posisi bawah 100 → 84 (v1.0.58 kelupaan — klip COVER punya logika
  // posisi sendiri terpisah dari posisiPartEfektif video → part di cover masih 100)
  const partVCover = posterAdaJudulTpl && st.texts.partFlip !== false ? (judulPosterAtas ? 84 : 0) : typeof st.texts.partV === "number" ? st.texts.partV : 0;
  const posisiPartVideo = judulMesinTampil
    ? posisiPartEfektif(st.texts, true)
    : posterAdaJudulTpl && st.texts.partFlip !== false
      ? judulPosterAtas ? 100 : 0
      : typeof st.texts.partV === "number" ? st.texts.partV : 0;

  // v1.0.69: klip THUMBNAIL part — DETIK PERTAMA video (0..intro), tanpa efek
  // agar badge part tetap tajam & terbaca; fade halus masuk ke cover
  if (intro > 0 && opts?.thumbnailAssetId) {
    const vtI = ensureVideoTrack(tracks);
    tracks = vtI.tracks;
    clips.push(
      baseClip({
        trackId: vtI.videoTrack.id,
        kind: "image",
        assetId: opts.thumbnailAssetId,
        start: 0,
        duration: intro,
        label: "Thumbnail Part",
        fadeOut: 0.25,
      })
    );
  }

  if (shift > 0 && st.cover.coverAssetId) {
    const vt = ensureVideoTrack(tracks);
    tracks = vt.tracks;
    clips.push(
      baseClip({
        trackId: vt.videoTrack.id,
        kind: "image",
        assetId: st.cover.coverAssetId,
        start: intro,
        duration: shift,
        effects: ["fx-kenburns"],
        label: "Cover",
        fadeOut: 0.3,
      })
    );
    const tt = ensureTextTrack(tracks);
    tracks = tt.tracks;
    // v1.0.43: poster AI menulis judul di gambar → overlay judul besar dilewati
    // agar tidak dobel. TAPI tulisan PART WAJIB ada di setiap bagian — kini
    // digambar di zona BERLAWANAN judul poster (v1.0.54), ukuran mengikuti
    // "Ukuran Part" di menu Teks. Bila pengguna mengaktifkan "Overlay Judul"
    // (posterTitleOverlay), teks penuh tetap dibuat. (aiPoster dihitung di atas)
    clips.push(
      baseClip({
        trackId: tt.textTrack.id,
        kind: "text",
        start: 0.15 + intro,
        duration: Math.max(1.2, shift - 0.25),
        text: aiPoster
          ? {
              content: label,
              size: partSize,
              color: "#ffffff",
              font: fontAuto,
              anim: "slam",
              pos: "top",
              bg: "bar",
              stroke: true,
              offX: clampOffPct(st.texts.partX),
              offY: clampOffPct(st.texts.partY),
              // v1.0.54: BERLAWANAN judul poster — Hollywood/Komik (judul atas) →
              // part turun ke BAWAH; Gala/Neon (judul bawah) → part tetap ATAS.
              // Dulu hardcoded selalu di atas → nabrak judul Hollywood/Komik.
              posV: partVCover / 100,
            }
          : {
              content: st.texts.title || st.project.name,
              sub: `${st.texts.description ? st.texts.description + "  ·  " : ""}${label}`,
              size: clampPct(titleSize * 1.5, 0.063),
              subSize: clampPct(descSize * 1.15, 0.03),
              color: "#ffffff",
              font: fontAuto,
              subFont: fontAuto,
              anim: "slam",
              pos: "center",
              bg: "gradient",
              stroke: true,
              // posisi dari kolom geser di menu Teks
              offX: clampOffPct(st.texts.titleX),
              offY: clampOffPct(st.texts.titleY),
              subOffX: clampOffPct(st.texts.descX),
              subOffY: clampOffPct(st.texts.descY),
            },
      })
    );
  }

  const contentStart = shift + intro;
  // v1.0.25: bingkai teks PART/EPISODE — pilihan sendiri di menu Teks ("" = tanpa).
  // Latar bar hitam digantikan bingkai (bingkai sudah jadi "latarnya").
  const partFrameId = (st.texts.partFrame || "").trim();
  // v1.0.25/26: gaya komposit PITA GANDA (t7 & g1-g10) — teks part DIGAMBAR di
  // pita yang menempel di atas pita judul (satu kesatuan persis seperti
  // referensi pengguna), jadi klip teks part terpisah TIDAK dibuat.
  const dualTitle = isCompositeFrame(st.texts.titleFrame) && s.showTitleText && !!st.texts.title;
  if (s.autoPartText && !dualTitle) {
    const tt = ensureTextTrack(tracks);
    tracks = tt.tracks;
    clips.push(
      baseClip({
        trackId: tt.textTrack.id,
        kind: "text",
        start: contentStart + 0.4,
        // mode persisten: teks part tampil terus sampai video selesai
        duration: persist ? Math.max(0.8, contentLen - 0.4) : 2.4,
        text: {
          content: label,
          // ukuran part mengikuti kolom "Ukuran Part" di menu Teks (default 5.2% layar)
          size: partSize,
          color: "#ffffff",
          font: fontAuto,
          anim: "slam",
          pos: "bottom",
          bg: partFrameId ? "none" : "bar",
          stroke: true,
          // posisi dari kolom geser Part di menu Teks
          offX: clampOffPct(st.texts.partX),
          offY: clampOffPct(st.texts.partY),
          // v1.0.54: part berlawanan judul MESIN (bila tampil saat video) atau
          // judul POSTER (Hollywood/Komik atas → part bawah; Gala/Neon sebaliknya);
          // keduanya tak ada → slider Part manual (partV)
          posV: clampV(posisiPartVideo, 0),
          // v1.0.25: bingkai part (gaya baru t7-t12 + gaya lama) — ukuran
          // otomatis ikut tulisan + skala manual dari menu BINGKAI PART
          frame: partFrameId || undefined,
          frameW: st.texts.partFrameW,
          frameH: st.texts.partFrameH,
        },
      })
    );
  }
  if (s.showTitleText && st.texts.title) {
    const tt = ensureTextTrack(tracks);
    tracks = tt.tracks;
    clips.push(
      baseClip({
        trackId: tt.textTrack.id,
        kind: "text",
        start: contentStart + 0.3,
        // mode persisten: judul + deskripsi tampil terus sampai video selesai
        duration: persist ? Math.max(0.8, contentLen - 0.3) : 3.2,
        text: {
          content: st.texts.title,
          sub: st.texts.description || undefined,
          // ukuran judul & deskripsi mengikuti kolom di menu Teks (default 4.2% / 2.6%)
          size: titleSize,
          subSize: descSize,
          color: "#ffffff",
          font: fontAuto,
          subFont: fontAuto,
          anim: "rise",
          pos: "top",
          bg: "none",
          stroke: true,
          // posisi dari kolom geser Judul & Deskripsi di menu Teks
          offX: clampOffPct(st.texts.titleX),
          offY: clampOffPct(st.texts.titleY),
          subOffX: clampOffPct(st.texts.descX),
          subOffY: clampOffPct(st.texts.descY),
          // v1.0.22: posisi vertikal judul+deskripsi — 100 = paling bawah
          // (DEFAULT), 0 = paling atas, bisa digeser bebas dari menu Teks
          posV: clampV(st.texts.titleV, 100),
          // v1.0.22: bingkai judul — ukuran otomatis ikut tulisan
          // + skala manual dari menu BINGKAI JUDUL
          frame: st.texts.titleFrame || undefined,
          frameW: st.texts.titleFrameW,
          frameH: st.texts.titleFrameH,
          // v1.0.25: teks part utk slot pita merah gaya komposit "t7" (Pita
          // Ganda TV) — gaya lain mengabaikan field ini
          partLine: s.autoPartText ? label : undefined,
        },
      })
    );
  }

  // SUBTITLE AI otomatis — burn-in di bagian bawah layar (di atas teks part)
  if (opts?.subs?.length) {
    const tt = ensureTextTrack(tracks);
    tracks = tt.tracks;
    const subSize = clampPct(0.028, 0.028);
    for (const seg of opts.subs) {
      const s0 = Math.max(seg.start, rangeStart);
      const s1 = Math.min(seg.end, rangeEnd);
      if (s1 - s0 < 0.25) continue;
      clips.push(
        baseClip({
          trackId: tt.textTrack.id,
          kind: "text",
          start: s0 - rangeStart + shift + intro,
          duration: s1 - s0,
          text: {
            content: seg.text,
            size: subSize,
            color: "#ffffff",
            font: fontAuto,
            anim: "fade",
            pos: "bottom",
            bg: "bar",
            stroke: true,
            offY: -0.06,
          },
        })
      );
    }
  }

  return { clips, tracks, assets, duration: intro + shift + (rangeEnd - rangeStart) };
}

export function splitRanges(duration: number, mode: "count" | "duration", parts: number, partSeconds: number): { start: number; end: number }[] {
  const ranges: { start: number; end: number }[] = [];
  if (duration <= 0.05) return ranges;
  if (mode === "count") {
    const n = Math.max(1, Math.min(50, Math.round(parts)));
    const len = duration / n;
    for (let i = 0; i < n; i++) ranges.push({ start: i * len, end: Math.min(duration, (i + 1) * len) });
  } else {
    const len = Math.max(1, partSeconds);
    for (let s = 0; s < duration; s += len) ranges.push({ start: s, end: Math.min(duration, s + len) });
  }
  return ranges;
}

/** Simpan/unduh satu hasil render.
 * Mode desktop + folder terpilih -> file langsung ditulis ke folder itu (tanpa dialog unduh).
 * Selain itu -> unduh otomatis ke folder unduhan bawaan.
 * v1.0.14: bila file SUDAH tersimpan langsung ke disk (tulis streaming directSave),
 * blob TIDAK diubah jadi objectURL — memori tetap rendah saat batch puluhan video
 * (dulu 50 hasil × ratusan MB tertahan di RAM → aplikasi hang). */
async function blobResult(blob: Blob | null, name: string, part: number, total: number, duration: number, savedPath?: string, size?: number) {
  const dir = useEditor.getState().exportSettings.exportDir;
  if (!savedPath && blob && dir && isDesktopFS()) {
    try {
      useEditor.getState().patchExportState({ label: `Menyimpan ${name} ke folder...` });
      savedPath = await saveBlobToDir(dir, name, blob);
    } catch {
      savedPath = undefined; // gagal simpan -> fallback unduh
    }
  }
  const url = savedPath || !blob ? "" : URL.createObjectURL(blob);
  useEditor.getState().addExportResult({ id: uid("exp"), name, url, size: size ?? blob?.size ?? 0, part, total, duration, savedPath });
  if (!savedPath && url) triggerDownload(url, name);
}

/** v1.0.69: buat ASSET gambar THUMBNAIL part — poster/cover video itu sendiri +
 * label part/episode BESAR dgn frame mengelilinginya (fungsi thumbnailPartDataURL).
 * Asset ini dipakai utk INTRO ±1 dtk DI DALAM video (sebelum cover). v1.0.71:
 * file *-thumb.jpg TIDAK lagi ditulis ke folder hasil split — thumbnail cukup
 * hidup di dalam video. Return undefined bila gagal → intro dilewati, video tetap jalan. */
async function buatAssetThumbnail(cov: MediaAsset | undefined, badge: string, nama: string): Promise<MediaAsset | undefined> {
  try {
    if (!cov?.url) return undefined;
    const url = await thumbnailPartDataURL(cov.url, badge);
    if (!url) return undefined;
    return { id: uid("ast"), name: nama, type: "image", url, duration: 0, width: cov.width, height: cov.height };
  } catch {
    return undefined;
  }
}

/** true bila hasil render otomatis tersimpan ke folder pilihan pengguna */
export function isAutoSaveActive(): boolean {
  return !!useEditor.getState().exportSettings.exportDir && isDesktopFS();
}

export function triggerDownload(url: string, name: string) {
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

/** Export utama sesuai pengaturan (export saja / export & split).
 * Mode kilat: offscreen tanpa memutar video. Mode kompatibel: rekam real-time. */
export async function runExport() {
  const st0 = useEditor.getState();
  if (st0.exportState.running) return;
  const D = totalDuration(st0.clips);
  if (D < 0.3) {
    useEditor.getState().patchExportState({ label: "Timeline masih kosong" });
    return;
  }
  const s = st0.exportSettings;
  // gaya label (Part/Episode/Bagian/Eps/EP) pilihan pengguna ada di setelan TEKS
  const labelStyle = st0.texts?.labelStyle || "Part";
  useEditor.getState().patchExportState({ running: true, progress: 0, results: [], label: "Menyiapkan render..." });
  const snapshot = { clips: st0.clips, tracks: st0.tracks, assets: st0.assets };
  const baseName = slugify(st0.texts.title || st0.project.name);

  // mesin render: kilat (WebCodecs offscreen) bila tersedia
  const fast = s.engineMode === "fast" ? await fastSupported() : null;

  try {
    // v1.0.25: decode gambar watermark sebelum render (satu jalur composeFrame)
    if (st0.playlistExport.wmOn && st0.playlistExport.wmSrc) await ensureWatermark(st0.playlistExport.wmSrc);
    // v1.0.34: pastikan semua gambar yang sudah ada (cover, dsb.) ter-decode dulu
    await engine.preloadImages(st0.assets);
    const firstVideo = st0.clips.map((c) => snapshot.assets.find((a) => a.id === c.assetId)).find((a) => a?.type === "video");
    // mode "tiap bagian beda": AI analisis sekali, tiap bagian hasil split pakai adegan berbeda
    let frameTimes: number[] | null = null;
    if (s.includeCover) {
      frameTimes = await pickFrameTimes(firstVideo);
      if (frameTimes) useEditor.getState().patchExportState({ label: "AI memilih adegan berbeda untuk tiap bagian..." });
    }
    // v1.0.32: coverAssetReady kini cek TANDA GAYA juga — cover lama dgn gaya beda
    // (mis. masih hitam padahal pengguna pilih Poster Hollywood) dibuat ulang
    // v1.0.71: PENJAGA TERTUKAR — cover gaya poster WAJIB hasil AI (aiMade:true).
    // Contoh cover PRATINJAU LOKAL (aiMade:false — dibuat saat pengguna memilih
    // gaya dgn penyedia Mivo agar studio TIDAK terbuka sebelum render) TIDAK
    // BOLEH dipakai sbg cover final export → poster asli dibuat AI saat export.
    const covLama = st0.cover.coverAssetId ? st0.assets.find((a) => a.id === st0.cover.coverAssetId) : undefined;
    const coverAssetReady =
      !!st0.cover.coverAssetId && !!covLama && st0.cover.coverSig === coverSignature(st0.cover) &&
      (st0.cover.bgStyle !== "poster" || !!covLama.aiMade);
    if (s.includeCover && !coverAssetReady && !frameTimes) {
      useEditor.getState().patchExportState({ label: "AI membuat cover otomatis..." });
      await ensureCoverAsset(firstVideo);
    }

    // SUBTITLE AI: salin suara tiap klip video -> segmen waktu timeline
    const tlSubs: SubSegment[] = [];
    if (s.autoSub) {
      for (const c of st0.clips.filter((x) => x.kind === "video")) {
        const asset = st0.assets.find((a) => a.id === c.assetId);
        if (!asset || asset.musicId) continue;
        useEditor.getState().patchExportState({ label: "AI menyimak suara video (subtitle)..." });
        try {
          const segs = await transcribeAsset(asset.url, s.subLevel || "ringan", (p) => {
            useEditor.getState().patchExportState({ label: p.label || "Subtitle AI..." });
          });
          tlSubs.push(...mapSubsToTimeline(segs, st0.clips));
        } catch (e) {
          console.warn("Subtitle AI dilewati:", e);
          useEditor.getState().patchExportState({ label: "Subtitle AI dilewati (model gagal dimuat)" });
        }
      }
    }

    if (s.mode === "single") {
      useEditor.getState().patchExportState({ label: fast ? "Merender video penuh (mode kilat)..." : "Merender video penuh..." });
      // subtitle AI ditempel langsung ke proyek mentah (mode tanpa split)
      const withSubs = appendSubtitleClips(snapshot.clips, snapshot.tracks, tlSubs);
      if (fast) {
        const stNow = useEditor.getState();
        const rs = { clips: withSubs.clips, tracks: withSubs.tracks, assets: stNow.assets, project: { width: st0.project.width, height: st0.project.height } };
        const res = await exportRangeFast({ start: 0, end: D, rs, onProgress: (p) => useEditor.getState().patchExportState({ progress: p }) });
        await blobResult(res.blob, `${baseName}${res.ext}`, 1, 1, D);
      } else {
        useEditor.setState({ clips: withSubs.clips, tracks: withSubs.tracks });
        const fmt = pickExportFormat();
        const blob = await exportRange(0, D, (p) => useEditor.getState().patchExportState({ progress: p }));
        await blobResult(blob, `${baseName}${fmt.ext}`, 1, 1, D);
      }
    } else {
      const ranges = splitRanges(D, s.splitBy, s.parts, s.partSeconds);
      const total = ranges.length;
      for (let i = 0; i < total; i++) {
        const r = ranges[i];
        useEditor.getState().patchExportState({ label: `Merender ${partLabel(labelStyle, i + 1, total, true)}...`, batchIndex: i, batchTotal: total });
        const stNow = useEditor.getState();
        let assets = stNow.assets;
        let coverForPart = stNow.cover.coverAssetId;
        // latar "tiap bagian beda" -> cover baru dari adegan berbeda untuk bagian ini
        if (frameTimes && firstVideo) {
          if (fast) {
            const cov = await makeCoverAsset(firstVideo, frameTimes[i % frameTimes.length]);
            if (cov) {
              coverForPart = cov.id;
              assets = [...assets, cov];
            }
          } else {
            await ensureCoverAsset(firstVideo, true, frameTimes[i % frameTimes.length]);
            coverForPart = useEditor.getState().cover.coverAssetId;
            assets = useEditor.getState().assets;
          }
        }
        // v1.0.69: gambar thumbnail part (poster + badge ber-frame) utk INTRO ±1 dtk
        // DI DALAM video (export & split tunggal); gagal → tanpa intro
        const thSingle = await buatAssetThumbnail(
          assets.find((a) => a.id === coverForPart),
          partLabel(labelStyle, i + 1, total, false),
          `Thumbnail ${partLabel(labelStyle, i + 1, total, true)}`,
        );
        if (thSingle) assets = [...assets, thSingle];
        // proyek bagian ini selalu dibangun dari timeline ASLI (snapshot)
        const srcState = { ...stNow, clips: snapshot.clips, tracks: snapshot.tracks, assets, cover: { ...stNow.cover, coverAssetId: coverForPart } };
        const proj = buildSplitProject(srcState, i + 1, total, r.start, r.end, { subs: tlSubs, thumbnailAssetId: thSingle?.id });
        const label = partLabel(labelStyle, i + 1, total, true);
        if (fast) {
          const rs = { clips: proj.clips, tracks: proj.tracks, assets: proj.assets, project: { width: stNow.project.width, height: stNow.project.height } };
          const res = await exportRangeFast({ start: 0, end: proj.duration, rs, onProgress: (p) => useEditor.getState().patchExportState({ progress: (i + p) / total }) });
          await blobResult(res.blob, `${baseName}-${slugify(label)}${res.ext}`, i + 1, total, proj.duration);
        } else {
          useEditor.setState({ clips: proj.clips, tracks: proj.tracks, assets: proj.assets });
          engine.pause();
          engine.seek(0);
          await sleep(120);
          const fmt = pickExportFormat();
          const blob = await exportRange(0, proj.duration, (p) => {
            useEditor.getState().patchExportState({ progress: (i + p) / total });
          });
          await blobResult(blob, `${baseName}-${slugify(label)}${fmt.ext}`, i + 1, total, proj.duration);
        }
      }
    }
  } catch (e) {
    const msg = e instanceof Error ? e.message : "error";
    console.error("Export gagal:", e);
    useEditor.getState().patchExportState({ label: `Gagal: ${msg}` });
  } finally {
    useEditor.setState({ clips: snapshot.clips, tracks: snapshot.tracks, assets: snapshot.assets });
    engine.pruneElements();
    engine.pause();
    engine.seek(0);
    const auto = isAutoSaveActive();
    const stEnd = useEditor.getState();
    if (!stEnd.exportState.label.startsWith("Gagal")) {
      stEnd.patchExportState({ running: false, label: auto ? "Selesai — semua file tersimpan di folder pilihanmu ✓" : "Selesai", progress: 1 });
    } else {
      stEnd.patchExportState({ running: false, progress: 1 });
    }
  }
}

/** Pastikan cover asset tersedia; buat otomatis bila perlu (force = buat ulang walau sudah ada).
 * frameTime opsional: pakai frame spesifik — untuk mode latar "tiap bagian beda".
 * Latar "hitam" tidak butuh frame video sama sekali. */
/** Buat asset cover TANPA menyentuh store global (aman dipanggil paralel).
 * Pemanggil memutuskan: dimasukkan ke store (jalur lama) atau dipakai lokal (mode kilat). */
/** v1.0.71: opts.tanpaAI — bangun cover 100% LOKAL (frame ter-grade + template)
 * TANPA memanggil mesin AI: pratinjau otomatis saat pengguna memilih gaya dgn
 * penyedia MIVO tidak boleh membuka studio Mivo (browser + kredit) sebelum
 * Export & Split diklik. Poster AI asli tetap dibuat saat export dimulai. */
async function makeCoverAsset(sourceAsset: MediaAsset | undefined, frameTime?: number, opts?: { tanpaAI?: boolean }): Promise<MediaAsset | undefined> {
  const st = useEditor.getState();
  if (st.cover.bgStyle !== "hitam" && (!sourceAsset || sourceAsset.type !== "video")) return undefined;
  // v1.0.44: judul poster = NAMA VIDEO YANG DIPROSES (bukan texts.title global!) —
  // dulu texts.title (otomatis terisi nama video PERTAMA) selalu menang, akibatnya
  // batch 2+ video: semua poster memakai judul video pertama walau adegannya beda
  // (keluhan: "pengalaman 5 menit" + "ngamen 5" → semua poster tertulis ngamen pertama).
  // Urutan judul untuk overlay klasik pun kini per-video; pengguna tetap bisa
  // memaksakan judul sendiri lewat prompt manual: judul "...".
  const title = bersihkanJudul(sourceAsset?.name.replace(/\.[^.]+$/, "") || st.texts.title || "Video");
  const { width, height } = st.project;

  // Latar hitam polos — pilihan pengguna, tanpa adegan video
  if (st.cover.bgStyle === "hitam") {
    const tpl = aiRecommendTemplates(title, 40, 1)[0] ?? COVER_TEMPLATES[0];
    const dataUrl = renderCoverToDataURL({ img: null, title: "", template: tpl, bgStyle: "hitam", frame: st.cover.frameStyle }, width, height);
    if (!dataUrl) return undefined;
    return { id: uid("as"), name: `Cover - ${title}`, type: "image", url: dataUrl, duration: 0, width, height };
  }

  let frameUrl: string | null = null;
  let brightness = 128;
  const dur = Math.max(1, sourceAsset!.duration);
  // v1.0.34: frame cover dicari di detik 5–30 (permintaan pengguna — hindari
  // intro/bukaan awal video; video pendek menyesuaikan otomatis)
  const range = posterTimeRange(dur);
  try {
    if (typeof frameTime === "number") {
      // adegan spesifik untuk bagian ini (mode "tiap bagian beda")
      frameUrl = await grabFrame(sourceAsset!.url, Math.max(0, Math.min(frameTime, dur - 0.2)), 1280);
    } else {
      const analysis = await analyzeVideoFrames(sourceAsset!.url, sourceAsset!.duration, 6, range);
      if (analysis.best) {
        brightness = analysis.best.brightness;
        frameUrl = await grabFrame(sourceAsset!.url, analysis.best.time, 1280);
      }
    }
  } catch {
    /* fallback di bawah */
  }
  // v1.0.33: grabFrame kini MENOLAK frame hitam (decoder GPU gagal offscreen) —
  // coba kandidat waktu lain (di dalam rentang 5–60) sebelum menyerah
  if (!frameUrl) {
    for (const f of [0.3, 0.62, 0.15, 0.85]) {
      const t = range.lo + (range.hi - range.lo) * f;
      frameUrl = await grabFrame(sourceAsset!.url, Math.max(0, Math.min(t, dur - 0.2)), 1280);
      if (frameUrl) break;
    }
  }
  const tpl = aiRecommendTemplates(title, brightness, 1)[0] ?? COVER_TEMPLATES[0];
  const posterOn = st.cover.bgStyle === "poster";
  // v1.0.49: mode "asli" — adegan video ASLI langsung jadi dasar poster (grade
  // sinematik + vignette lokal, TANPA panggilan AI → 0 Neuron, identitas 100%).
  // v1.0.50: mode "aslihitam" — adegan ASLI + background hitam sinematik + bingkai
  // film (posterAsliCineDataURL). "part" = TANPA judul di poster (video sdh ada
  // tulisan judul bawaan) — hanya label part dari mesin render yang tampil.
  const artAsli = st.cover.posterArtMode === "asli" || st.cover.posterArtMode === "aslihitam";
  const tanpaJudul = (st.cover.posterTextIsi ?? "judul") === "part";
  if (posterOn) {
    if (frameUrl) {
      // v1.0.54: POSTER KISAH — adegan film BARU digarap dari judul video (ala
      // gpt-image-2.5-flare): frame dikirim sbg referensi tokoh (img2img Mage/Z.ai
      // mempertahankan wajah asli; CF txt2img langsung — karakter karangan, 0
      // Neuron). Judul tetap ditulis template app → tidak mungkin hilang.
      if (st.cover.posterArtMode === "kisah" && !opts?.tanpaAI) {
        const textFreeK = (st.cover.posterTextMode ?? "app") === "app";
        // v1.0.61: judul video dibawa ke jalur Mivo → prompt template "buat gambar
        // ini menjadi sebuah poster untuk film dengan judul …" diisi otomatis
        const aiUrlK = await aiPosterizeDataURL(frameUrl, buildKisahPrompt(st.cover.posterPrompt, title), width > height ? "1344x768" : "768x1344", 180000, { direct: true, judul: title });
        if (aiUrlK) {
          // v1.0.61: jalur Mivo — template prompt sudah memerintahkan Mivo menulis
          // judul di dalam poster (huruf besar/kecil estetik) → JANGAN ditimpa judul
          // template app lagi (akan dobel)
          const viaMivoK = jalurPosterAI().includes("mivo");
          if (textFreeK && !tanpaJudul && !viaMivoK) {
            const posterTplIdK = resolvePosterTemplateId(st.cover, title);
            const imgK = await loadImage(aiUrlK).catch(() => null);
            if (imgK) {
              const composedK = renderPosterTextDataURL({ img: imgK, title, posterTplId: posterTplIdK, frame: st.cover.frameStyle }, width, height);
              if (composedK) return { id: uid("ks"), name: `Cover - ${title}`, type: "image", url: composedK, duration: 0, width, height, aiMade: true };
            }
          }
          return { id: uid("ks"), name: `Cover - ${title}`, type: "image", url: aiUrlK, duration: 0, width, height, aiMade: true };
        }
        // AI gagal → jatuh ke jalur klasik di bawah
      }
      if (artAsli) {
        const asliHitam = st.cover.posterArtMode === "aslihitam";
        // v1.0.52: KOMPOSIT DIJAMIN IDENTITAS — AI HANYA melukis LATAR KOSONG
        // (plate sinematik tanpa orang, bgOnly); adegan ASLI digambar DI ATAS latar
        // dgn tepi menyatu + judul selalu dari template. v1.0.51 gagal total:
        // seluruh frame dikirim ke model edit CF (outpaint) → hasil dipenuhi gambar
        // AI & identitas hilang + judul tak tampak (keluhan pengguna).
        if (asliHitam) {
          const textFreeO = (st.cover.posterTextMode ?? "app") === "app";
          const bgUrl = opts?.tanpaAI ? null : await aiPosterizeDataURL("", buildBackdropPrompt(st.cover.posterPrompt), width > height ? "1344x768" : "768x1344", 180000, { bgOnly: true });
          const cineUrl = await posterKompositCineDataURL(frameUrl, bgUrl, width, height);
          if (cineUrl) {
            if (textFreeO && !tanpaJudul) {
              const posterTplIdO = resolvePosterTemplateId(st.cover, title);
              const imgO = await loadImage(cineUrl).catch(() => null);
              if (imgO) {
                const composed = renderPosterTextDataURL({ img: imgO, title, posterTplId: posterTplIdO, frame: st.cover.frameStyle }, width, height);
                if (composed) return { id: uid("as"), name: `Cover - ${title}`, type: "image", url: composed, duration: 0, width, height, aiMade: true };
              }
            }
            return { id: uid("as"), name: `Cover - ${title}`, type: "image", url: cineUrl, duration: 0, width, height, aiMade: true };
          }
          // frame gagal di-decode → jatuh ke fallback klasik di bawah
        }
        // v1.0.59: mode "asli" kembali 100% LOKAL — jalur AI edit CF (v1.0.58)
        // TERBUKTI MENGUBAH gambar asli (flux-2 klein/dev melukis ulang adegan
        // mengikuti teks prompt: penyanyi diganti orang lain — pelajaran sama
        // dgn v1.0.51). Retouch studio digambar kanvas: lebih terang + warna
        // dipoles + kilau + BINGKAI EMAS DEKORATIF di tepi — identitas 100%
        // terjamin (piksel tokoh asli dipakai langsung), 0 Neuron.
        const dasar =
          (st.cover.posterArtMode === "asli" ? await posterRetouchLokalDataURL(frameUrl, width, height) : null) ||
          (await posterFallbackDataURL(frameUrl, width, height));
        if (dasar) {
          // part saja: gambar polos + aiMade:true → mesin render hanya menulis
          // label PART di atas poster (judul tidak dobel)
          if (tanpaJudul) {
            return { id: uid("as"), name: `Cover - ${title}`, type: "image", url: dasar, duration: 0, width, height, aiMade: true };
          }
          if ((st.cover.posterTextMode ?? "app") === "app") {
            const posterTplId = resolvePosterTemplateId(st.cover, title);
            const imgFb = await loadImage(dasar).catch(() => null);
            if (imgFb) {
              const composed = renderPosterTextDataURL({ img: imgFb, title, posterTplId, frame: st.cover.frameStyle }, width, height);
              // v1.0.50 FIX DOBEL JUDUL: aiMade WAJIB true — judul sudah ditulis
              // template di dalam gambar; dulu false → mesin render menulis judul
              // PENUH lagi di tengah poster (nama file mentah + part, persis kasus
              // gambar referensi pengguna)
              if (composed) return { id: uid("as"), name: `Cover - ${title}`, type: "image", url: composed, duration: 0, width, height, aiMade: true };
            }
          }
          return { id: uid("as"), name: `Cover - ${title}`, type: "image", url: dasar, duration: 0, width, height, aiMade: true };
        }
      }
      const size = width > height ? "1344x768" : "768x1344";
      // v1.0.46: mode "app" (default) — AI melukis art TANPA teks, judul ditulis
      // aplikasi via template (ejaan 100% benar); mode "ai" = perilaku lama
      const textFree = (st.cover.posterTextMode ?? "app") === "app";
      const prompt = buildPosterPrompt(st.cover.posterPrompt, title, textFree);
      // v1.0.61: judul video dibawa ke jalur Mivo → prompt template judul otomatis
      // v1.0.71: tanpaAI → lewati panggilan AI (pratinjau lokal penyedia Mivo)
      const aiUrl = opts?.tanpaAI ? null : await aiPosterizeDataURL(frameUrl, prompt, size, 180000, { judul: title });
      if (aiUrl) {
        // v1.0.61: jalur Mivo — judul sudah ditulis Mivo di dalam poster (template
        // prompt) → jangan tulis judul template app lagi (dobel)
        const viaMivo = jalurPosterAI().includes("mivo");
        // v1.0.50: "part saja" — art polos tanpa judul template; label part tetap
        // ditulis mesin render di atas poster (aiMade:true)
        if (textFree && !tanpaJudul && !viaMivo) {
          // v1.0.46: art AI polos + frame tulisan gaya referensi (judul = nama video)
          const posterTplId = resolvePosterTemplateId(st.cover, title);
          const imgAI = await loadImage(aiUrl).catch(() => null);
          if (imgAI) {
            const composed = renderPosterTextDataURL({ img: imgAI, title, posterTplId, frame: st.cover.frameStyle }, width, height);
            if (composed) return { id: uid("as"), name: `Cover AI - ${title}`, type: "image", url: composed, duration: 0, width, height, aiMade: true };
          }
        }
        return { id: uid("as"), name: `Cover AI - ${title}`, type: "image", url: aiUrl, duration: 0, width, height, aiMade: true };
      }
      const fbUrl = await posterFallbackDataURL(frameUrl, width, height);
      if (fbUrl) {
        return { id: uid("as"), name: `Cover - ${title}`, type: "image", url: fbUrl, duration: 0, width, height, aiMade: false };
      }
    }
    // tanpa frame sama sekali → gradasi gelap sebagai dasar (aiMade=false → overlay judul aktif)
    const gUrl = renderCoverToDataURL({ img: null, title: "", template: tpl, frame: st.cover.frameStyle }, width, height);
    if (!gUrl) return undefined;
    return { id: uid("as"), name: `Cover - ${title}`, type: "image", url: gUrl, duration: 0, width, height, aiMade: false };
  }
  let img = frameUrl ? await loadImage(frameUrl).catch(() => null) : null;
  if (!img) img = await gradientImage(width, height);
  if (!img) return undefined;
  // cover dibuat TANPA tulisan (latar saja) — judul/deskripsi/part ditulis oleh
  // clip teks di buildSplitProject agar judul panjang otomatis wrap & tak terpotong
  // v1.0.19: bingkai cover ikut ditanam sesuai pilihan pengguna
  const dataUrl = renderCoverToDataURL({ img, title: "", template: tpl, frame: st.cover.frameStyle }, width, height);
  if (!dataUrl) return undefined;
  return { id: uid("as"), name: `Cover - ${title}`, type: "image", url: dataUrl, duration: 0, width, height };
}

/** v1.0.32: tanda tangan gaya cover — bila berubah (mis. pilih Poster Hollywood
 * setelah cover lama ada), cover lama TIDAK dipakai ulang lagi tapi dibuat ulang
 * otomatis saat export. Bug v1.0.31: cover lama (mis. gaya hitam) dipakai
 * selamanya walau pengguna sudah ganti gaya → cover poster keluar hitam. */
export function coverSignature(c: CoverConfig): string {
  return [
    // v1.0.59: bump versi gaya — mode "asli" retouch studio lokal + bingkai emas,
    // huruf part diperbesar & posisi dinaikkan → cover lama dibuat ulang otomatis
    "v59",
    c.mode,
    c.bgStyle,
    (c.posterPrompt ?? "").trim() ? "prompt" : "default",
    c.posterTitleOverlay ? "ovl" : "ov0",
    // v1.0.46: mode teks & template poster ikut kunci — ganti setelan → cover lama basi
    c.posterTextMode ?? "app",
    c.posterArtMode ?? "ai",
    c.posterTextIsi ?? "judul",
    c.posterTemplateId ?? "auto",
    c.templateId,
    c.frameStyle ?? "none",
    c.bgScope,
    c.manualAssetId ?? "-",
    c.manualPlain ? "plain" : "tpl",
    c.frameAssetId ?? "-",
  ].join("|");
}

/** v1.0.33: dieksport — Mode Sederhana membuat CONTOH cover segera saat pengguna
 * memilih gaya (dulu cover baru muncul saat export, pengguna tak bisa memastikan).
 * v1.0.71: opts.tanpaAI — contoh digambar LOKAL (tanpa panggilan AI) saat penyedia
 * Mivo aktif, agar studio Mivo tidak terbuka sebelum Export & Split diklik. */
export async function ensureCoverAsset(sourceAsset: MediaAsset | undefined, force = false, frameTime?: number, opts?: { tanpaAI?: boolean }): Promise<string | undefined> {
  const st = useEditor.getState();
  const sig = coverSignature(st.cover);
  const existing = st.cover.coverAssetId ? st.assets.find((a) => a.id === st.cover.coverAssetId) : undefined;
  // v1.0.32: cover lama dianggap basi bila tandanya tidak cocok dgn gaya sekarang
  if (!force && st.cover.coverAssetId && existing && st.cover.coverSig === sig) return st.cover.coverAssetId;
  // mode manual: cover dibangun dari gambar unggahan pengguna (bukan adegan video)
  if (st.cover.mode === "manual") {
    if (existing) {
      useEditor.getState().setCover({ coverSig: sig });
      return st.cover.coverAssetId;
    }
    const m = st.assets.find((a) => a.id === st.cover.manualAssetId);
    if (!m) return undefined;
    const { width, height } = st.project;
    const title = bersihkanJudul(st.texts.title || m.name.replace(/\.[^.]+$/, "") || "Judul Video");
    const dataUrl = st.cover.manualPlain
      ? await plainCoverDataURL(m.url, width, height, st.cover.frameStyle)
      : renderCoverToDataURL({ img: await loadImage(m.url), title, template: COVER_TEMPLATES.find((t) => t.id === st.cover.templateId) ?? COVER_TEMPLATES[0], frame: st.cover.frameStyle }, width, height);
    if (!dataUrl) return undefined;
    const manualAsset: MediaAsset = { id: uid("as"), name: `Cover - ${title}`, type: "image", url: dataUrl, duration: 0, width, height };
    useEditor.getState().addAsset(manualAsset);
    useEditor.getState().setCover({ coverAssetId: manualAsset.id, previewUrl: dataUrl, coverSig: sig });
    return manualAsset.id;
  }
  const asset = await makeCoverAsset(sourceAsset, frameTime, { tanpaAI: opts?.tanpaAI });
  if (!asset) return undefined;
  useEditor.getState().addAsset(asset);
  useEditor.getState().setCover({ coverAssetId: asset.id, previewUrl: asset.url, frameTime: 0, coverSig: sig });
  return asset.id;
}

/** v1.0.35: TOMBOL "Terapkan ke semua video" — buat poster AI untuk SETIAP video
 * di daftar export memakai prompt yang aktif sekarang (default/manual). Hasil masuk
 * cache cover batch → saat export poster yang persis sama dipakai ulang (tidak
 * dibuat dua kali). Mengembalikan jumlah poster yang berhasil dibuat. */
export async function regenAllCoverPrompts(): Promise<number> {
  const st = useEditor.getState();
  const ids = st.exportList.length ? st.exportList : st.clips.map((c) => c.assetId).filter((x): x is string => !!x);
  const vids = st.assets.filter((a) => a.type === "video" && ids.includes(a.id));
  if (!vids.length) return 0;
  let ok = 0;
  let last: MediaAsset | undefined;
  for (let i = 0; i < vids.length; i++) {
    useEditor.getState().patchExportState({ label: `Poster AI ${i + 1}/${vids.length}: ${vids[i].name.slice(0, 44)}...` });
    try {
      const cov = await makeCoverAssetCached(vids[i]);
      if (cov) {
        ok++;
        last = cov;
        useEditor.getState().addAsset(cov);
        useEditor.getState().setCover({ coverAssetId: cov.id, previewUrl: cov.url, frameTime: 0, coverSig: coverSignature(useEditor.getState().cover) });
      }
    } catch {
      /* lanjut video berikutnya */
    }
  }
  // pratinjau menampilkan poster TERAKHIR yang dibuat (video urut atas di daftar)
  if (last) useEditor.getState().setCover({ previewUrl: last.url });
  useEditor.getState().patchExportState({ label: `Poster AI selesai: ${ok}/${vids.length} video` });
  return ok;
}

/** v1.0.19: buat ulang cover yang SUDAH ADA setelah gaya bingkai diubah, agar
 * bingkai baru langsung terlihat tanpa menunggu export. Return true bila cover diperbarui.
 * @param prevFrame gaya bingkai SEBELUM perubahan (untuk deteksi jalur overlay instan)
 *  - cover lama tanpa bingkai + bingkai baru → cukup tumpangkan bingkai di atas gambar lama (instan, latar persis sama)
 *  - selain itu → buat ulang dari sumber (gambar unggahan untuk mode manual, adegan video untuk mode auto)
 *  - belum ada cover sama sekali → false (nanti dibuat otomatis saat export, bingkai ikut) */
export async function regenCoverWithFrame(prevFrame: CoverFrameStyle = "none", opts?: { tanpaAI?: boolean }): Promise<boolean> {
  const st = useEditor.getState();
  const { cover, project, texts, assets } = st;
  if (!cover.coverAssetId || !assets.some((a) => a.id === cover.coverAssetId)) return false;
  const frame = cover.frameStyle ?? "none";
  const { width, height } = project;
  const putAsset = (dataUrl: string, name: string) => {
    const asset: MediaAsset = { id: uid("as"), name, type: "image", url: dataUrl, duration: 0, width, height };
    useEditor.getState().addAsset(asset);
    useEditor.getState().setCover({ coverAssetId: asset.id, previewUrl: dataUrl, coverSig: coverSignature(useEditor.getState().cover) });
  };
  try {
    if (cover.mode === "manual") {
      // mode gambar unggahan — bangun ulang dari gambar asli pengguna
      const m = assets.find((a) => a.id === cover.manualAssetId);
      if (!m) return false;
      const title = bersihkanJudul(texts.title || m.name.replace(/\.[^.]+$/, "") || "Judul Video");
      const dataUrl = cover.manualPlain
        ? await plainCoverDataURL(m.url, width, height, frame)
        : renderCoverToDataURL({ img: await loadImage(m.url), title, template: COVER_TEMPLATES.find((t) => t.id === cover.templateId) ?? COVER_TEMPLATES[0], frame }, width, height);
      if (!dataUrl) return false;
      putAsset(dataUrl, `Cover - ${title}`);
      return true;
    }
    // mode otomatis (adegan video / hitam polos)
    if (cover.bgStyle === "hitam") {
      const src = assets.find((a) => a.type === "video" && (a.id === cover.frameAssetId || cover.frameAssetId === undefined));
      const asset = await makeCoverAsset(src, undefined, { tanpaAI: opts?.tanpaAI });
      if (!asset) return false;
      putAsset(asset.url, asset.name);
      return true;
    }
    const old = assets.find((a) => a.id === cover.coverAssetId);
    if (old && prevFrame === "none" && frame !== "none") {
      // jalur instan: tumpangkan bingkai di atas cover lama yang masih "bersih"
      const img = await loadImage(old.url).catch(() => null);
      if (img) {
        const c = document.createElement("canvas");
        c.width = width;
        c.height = height;
        const ctx = c.getContext("2d");
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          drawCoverFrame(ctx, width, height, frame);
          const dataUrl = c.toDataURL("image/jpeg", 0.92);
          if (dataUrl) {
            putAsset(dataUrl, old.name);
            return true;
          }
        }
      }
    }
    // buat ulang dari adegan video (analisis ulang — hasil adegan sama karena deterministik)
    const vids = assets.filter((a) => a.type === "video");
    const src = vids.find((v) => v.id === cover.frameAssetId) ?? vids[0];
    if (!src) return false;
    const asset = await makeCoverAsset(src, undefined, { tanpaAI: opts?.tanpaAI });
    if (!asset) return false;
    putAsset(asset.url, asset.name);
    return true;
  } catch {
    return false;
  }
}

/** AI pilih beberapa adegan berbeda (waktu frame, diurut dari skor terbaik)
 * untuk mode latar "tiap bagian beda". Null bila tidak relevan. */
async function pickFrameTimes(sourceAsset: MediaAsset | undefined): Promise<number[] | null> {
  const st = useEditor.getState();
  if (!sourceAsset || sourceAsset.type !== "video") return null;
  if (st.cover.mode !== "auto" || st.cover.bgStyle !== "adegan" || st.cover.bgScope !== "beda") return null;
  try {
    const analysis = await analyzeVideoFrames(sourceAsset.url, sourceAsset.duration, 8, posterTimeRange(sourceAsset.duration));
    const times = analysis.scores.map((sc) => sc.time);
    return times.length ? times : null;
  } catch {
    return null;
  }
}

/** v1.0.14: cache cover per batch — bagian split yang memakai adegan yang sama
 * tidak membuat ulang cover (dulu tiap bagian buat baru = ratusan gambar di RAM) */
const batchCoverCache = new Map<string, MediaAsset>();

/** v1.0.78: buang cache cover batch (tombol Bersihkan Cache) */
export function bersihkanCacheCover(): number {
  const n = batchCoverCache.size;
  batchCoverCache.clear();
  return n;
}

function coverCacheKey(a: MediaAsset | undefined, ft?: number): string {
  const st = useEditor.getState();
  // v1.0.33: gaya cover ikut kunci — dulu cover cache gaya lama bisa dipakai
  // lagi setelah pengguna ganti gaya (poster/hitam/adegan bertukar)
  return `${a?.id ?? "-"}|${typeof ft === "number" ? ft.toFixed(2) : "auto"}|${st.project.width}x${st.project.height}|${st.cover.frameStyle ?? "none"}|${st.cover.mode}|${st.cover.bgStyle}|${(st.cover.posterPrompt ?? "").trim() ? "prompt" : "default"}`;
}

async function makeCoverAssetCached(a: MediaAsset | undefined, ft?: number): Promise<MediaAsset | undefined> {
  const k = coverCacheKey(a, ft);
  const hit = batchCoverCache.get(k);
  if (hit) return hit;
  const cov = await makeCoverAsset(a, ft);
  if (cov) batchCoverCache.set(k, cov);
  return cov;
}

/** v1.0.14: pembatas laju pembaruan UI — progres maksimal ~3x/detik.
 * Dulu SETIAP frame memicu 2 pembaruan store × 3 video paralel = ~180 render
 * ulang React per detik → antarmuka macet (hang). */
function makeTick(ms = 300) {
  let last = 0;
  return (fn: () => void, force = false) => {
    const now = Date.now();
    if (force || now - last >= ms) {
      last = now;
      fn();
    }
  };
}

/** Export & split batch untuk semua video di playlist.
 * v1.0.14 — AMAN UNTUK BATCH BESAR (50+ film):
 *  - Fase persiapan INSTAN; kerja berat (adegan/cover/subtitle AI) LAZY per giliran render
 *  - Cover di-cache, audio MONO + cache per film, file hasil TULIS LANGSUNG ke disk
 *  - Elemen video dibersihkan tiap film selesai (dekoder tidak menumpuk → tak layar hitam)
 *  - Pembaruan UI dibatasi ~3x/dtk (badai render ulang penyebab hang dihapus)
 *  - Paralel otomatis diturunkan bila film terlalu panjang (mode hemat memori)
 * FASE 2 (mode kilat): beberapa video dirender BERSAMAAN (paralel 1-5);
 * mode kompatibel: berurutan seperti versi lama (rekam real-time). */
export async function runBatchExport(assetIds: string[]) {
  const st0 = useEditor.getState();
  if (st0.exportState.running || !assetIds.length) return;
  useEditor.getState().patchExportState({ running: true, progress: 0, results: [], label: "Menyiapkan batch...", batchTotal: assetIds.length, batchIndex: 0 });
  const snapshot = { clips: st0.clips, tracks: st0.tracks, assets: st0.assets, project: st0.project };
  const s = st0.exportSettings;
  // setelan teks khusus Playlist Export (judul otomatis, deskripsi, teks part)
  const pl = st0.playlistExport;

  // v1.0.66: penyedia poster MIVO → SELURUH batch berjalan BERURUTAN satu per
  // satu (permintaan pengguna: "proses export&split banyak video diproses nya
  // benar-benar secara berurutan, dari video pertama ke video kedua di beri jeda
  // dulu agar video ke dua bisa ada waktu untuk memproses posternya di mivo").
  // Dulu 2 film disiapkan BERSAMAAN (PREP_CONC 2) + segmen paralel → prep video
  // berikutnya menumpuk di atas video yang sedang dirender → cover bisa tertukar.
  // Penyedia lain (Z.ai/Mage/Minimax) tetap paralel seperti biasa.
  const prefsAI = await window.novacutAI?.getAIPrefs?.().catch(() => null);
  // v1.0.77: gerbang urut Mivo hanya berlaku bila memang ADA pembuatan cover
  // (poster AI di studio Mivo). Bila pengaturan TIDAK memerlukan cover video
  // (layar judul mati) → video berikutnya LANGSUNG diproses bersamaan seperti
  // permintaan pengguna: "bisa langsung ke video selanjutnya jika di pengaturan
  // nya dia tidak memerlukan video cover".
  const perluCover = pl.showTitleScreen !== false;
  const mivoUrut = prefsAI?.provider === "mivo" && perluCover;
  if (mivoUrut) {
    const sisa = Math.max(0, Math.round(Number(pl.gateSisa ?? 3)));
    const bm = Math.max(0, Math.round(Number(pl.batasMenit ?? 45)));
    useEditor.getState().patchExportState({
      label:
        sisa > 0 && bm > 0
          ? `Mode MIVO: poster video berikutnya mulai saat tersisa ${sisa} bagian terakhir ATAU saat video sekarang melewati ${bm} menit (video lambat TETAP berjalan, tidak dihentikan)...`
          : sisa > 0
            ? `Mode MIVO: poster video berikutnya sudah mulai dibuat saat video sekarang tersisa ${sisa} bagian terakhir (cover tak tertukar — prep tetap satu per satu)...`
            : bm > 0
              ? `Mode MIVO: poster video berikutnya mulai setelah video sekarang tuntas ATAU melewati ${bm} menit (video lambat tetap berjalan sampai selesai)...`
              : "Mode MIVO: poster tiap video dibuat berurutan di studio Mivo — poster video berikutnya baru dibuat SETELAH video sekarang tuntas render/export/split (cover tak tertukar)...",
    });
  }
  // v1.0.77: aktifkan tombol manual (Lewati / Stop) — dibersihkan di finally
  batchCtl.stopReq = false;
  batchCtl.signals.clear();
  batchCtl.signalFilm.clear();
  batchCtl.skipCurrent = null;
  batchCtl.stop = null;

  // status per video (progres per baris di panel) — diinisialisasi dari daftar video
  const initJobs: BatchJobView[] = assetIds
    .map((id) => ({ id, asset: snapshot.assets.find((a) => a.id === id) }))
    .filter((x): x is { id: string; asset: MediaAsset } => !!x.asset && x.asset.type === "video")
    .map(({ id, asset }) => ({ id, name: asset.name, status: "antre" as const, progress: 0 }));
  useEditor.getState().setBatchJobs(initJobs);
  const markJob = (id: string, p: Partial<BatchJobView>) => useEditor.getState().patchBatchJob(id, p);

  // v1.0.15: hitung pekerjaan yang gagal supaya pesan akhir TIDAK bohong
  // "semua file tersimpan ✓" padahal ada yang gagal (bug tampilan v1.0.14)
  let failedCount = 0;

  try {
    // rasio video hasil (pilihan di Menu Export Playlist): ganti ukuran proyek sementara
    // 16:9 = seperti aslinya; 9:16 = vertikal untuk Shorts/TikTok/Reels
    // v1.0.16: preset kualitas menentukan resolusi hasil (cepat/ringan=720p, tajam/maksimal=1080p)
    const targetDims = dimsFor(pl.ratio, pl.quality === "ringan" || pl.quality === "cepat" ? 720 : 1080);
    useEditor.getState().setProject({ ratio: pl.ratio, ...targetDims });
    engine.syncSize();
    // v1.0.25: pastikan gambar watermark sudah ter-decode SEBELUM render paralel
    // (drawWatermark menggambar dari cache — decode asinkron dilakukan di sini)
    if (pl.wmOn && pl.wmSrc) await ensureWatermark(pl.wmSrc);
    const fast = s.engineMode === "fast" ? await fastSupported() : null;
    useEditor.getState().setExportSettings({ includeCover: pl.showTitleScreen, autoPartText: pl.showPartText, showTitleText: pl.titleDuringVideo });

    // cover bersama (mode manual) — dianalisis SEKALI untuk seluruh batch (50x lebih hemat)
    let sharedCoverId: string | undefined;
    let sharedCoverP: Promise<string | undefined> | null = null;
    const ensureSharedCover = (asset: MediaAsset) => {
      if (sharedCoverId) return Promise.resolve(sharedCoverId);
      sharedCoverP ??= (async () => {
        const st = useEditor.getState();
        // v1.0.71: PENJAGA TERTUKAR — cover gaya poster WAJIB hasil AI (aiMade:true);
        // contoh pratinjau LOKAL (aiMade:false, dibuat saat memilih gaya dgn penyedia
        // Mivo) tidak boleh dipakai sbg cover batch → buat poster AI sekarang (export
        // sudah dimulai → membuka studio Mivo SAH saat ini, sesuai permintaan).
        const lama = st.cover.coverAssetId ? st.assets.find((a) => a.id === st.cover.coverAssetId) : undefined;
        const siapAI = !!lama && (st.cover.bgStyle !== "poster" || !!lama.aiMade);
        if (st.cover.coverAssetId && lama && siapAI) {
          sharedCoverId = st.cover.coverAssetId;
        } else {
          sharedCoverId = await ensureCoverAsset(asset);
        }
        return sharedCoverId;
      })();
      return sharedCoverP;
    };

    // antre subtitle AI GLOBAL — hanya SATU transkripsi berjalan bersamaan
    // (model AI & PCM 16k besar; dulu bisa 3 film sekaligus → memori meledak)
    let subChain: Promise<void> = Promise.resolve();

    // ========== FASE 1 — DAFTAR PEKERJAAN (INSTAN, tanpa kerja berat) ==========
    // v1.0.14: dulu SEMUA video dianalisis (adegan+cover+subtitle AI) di depan
    // → 50 film = aplikasi tampak beku berlama-lama di "Menyiapkan 23/50".
    // Sekarang hanya menyusun daftar; kerja berat pindah ke giliran render (LAZY).
    type BatchJob = {
      asset: MediaAsset;
      /** id asset ASLI (asset bisa dikloning utk batch paralel) */
      origId: string;
      title: string;
      coverAssetId?: string;
      frameTimes: number[] | null;
      prepped: boolean;
      /** id cover bagian yang sedang dirender (agar tak ikut dibersihkan) */
      curCoverId?: string;
      /** cache decode audio MILIK film ini — dipakai ulang semua bagian split */
      audio?: AudioDecodeCache;
      subs: SubSegment[]; // waktu SUMBER video
    };
    const jobs: BatchJob[] = [];
    for (let vi = 0; vi < assetIds.length; vi++) {
      const asset = snapshot.assets.find((a) => a.id === assetIds[vi]);
      if (!asset || asset.type !== "video") continue;
      const autoName = asset.name.replace(/\.[^.]+$/, "");
      const title = pl.autoTitle ? autoName : pl.titleCustom.trim() || autoName;
      // bila video yang SAMA muncul lagi dalam batch paralel, kloning identitas
      // assetnya (URL tetap sama) supaya tiap pekerjaan punya elemen decode sendiri
      let jobAsset = asset;
      if (jobs.some((j) => j.asset.id === asset.id)) jobAsset = { ...asset, id: `${asset.id}-p${vi}` };
      jobs.push({ asset: jobAsset, origId: asset.id, title, frameTimes: null, prepped: false, subs: [] });
      markJob(asset.id, { status: "antre", label: "Menunggu giliran render..." });
    }
    useEditor.getState().patchExportState({ label: `${jobs.length} video siap — mulai merender...` });

    /** v1.0.81: pemantau kemajuan PREP per film — prep yang macet total (poster/
     * subtitle/decode audio menggantung) TIDAK BOLEH membekukan seluruh batch.
     * Dulu: satu prep macet → batch diam SELAMANYA tanpa angka bergerak. */
    const prepKemajuan = new Map<string, number>(); // jid → epoch ms kemajuan terakhir
    const prepBatal = new Set<string>(); // film yang dihentikan watchdog prep
    const kemajuanPrep = (jid: string) => prepKemajuan.set(jid, Date.now());

    /** v1.0.77: TUNGGU POSTER MIVO — permintaan pengguna: saat token Mivo habis,
     * dulu poster AI gagal → aplikasi LANGSUNG memakai poster lokal & lanjut
     * export (cover bukan hasil Mivo). Kini bila penyedia Mivo aktif & gaya
     * poster dipakai, poster WAJIB hasil AI (aiMade): Mivo gagal → TUNGGU dan
     * coba lagi tiap 60 dtk, lalu lanjut render.
     * v1.0.81: batas tunggu 6 JAM → 15 MENIT — keluhan pengguna: "proses render
     * tidak mau berjalan, diam terus" — dulu token Mivo habis = prep menunggu
     * poster sampai 6 JAM sambil menahan SELURUH antrean (prep Mivo serial,
     * bagian film belum diantrekan) → batch tampak mati total tanpa angka
     * bergerak. Kini maksimal 15 menit dgn status sisa menit, lalu LANJUT dgn
     * poster lokal — batch pasti jalan; poster AI bisa diulang belakangan.
     * Tombol Stop membatalkan penantian. */
    const tungguPosterAI = async (job: BatchJob, jid: string): Promise<string | undefined> => {
      const t0 = Date.now();
      // v1.0.81: 6 jam → 15 menit; v1.0.84: 15 mnt → 3 MNT — keluhan pengguna:
      // "menunggu 20-30 menitan sebelum jalan... ini kan tidak pakai cover,
      // harusnya langsung jalan" — poster AI yang macet TIDAK BOLEH menua
      // persiapan; 3 mnt cukup utk poster sehat, lebih → poster lokal & lanjut
      // (poster AI bisa diulang belakangan dgn tombol cover).
      const BATAS_MS = 3 * 60_000;
      for (;;) {
        if (batchCtl.stopReq || prepBatal.has(jid)) throw new Error("Menyiapkan macet lebih 15 menit tanpa kemajuan (watchdog persiapan)");
        kemajuanPrep(jid);
        const id = await ensureCoverAsset(job.asset, true);
        const as = id ? useEditor.getState().assets.find((a) => a.id === id) : undefined;
        if (id && as?.aiMade) return id;
        const lewat = Date.now() - t0;
        if (lewat > BATAS_MS) {
          markJob(jid, { label: "Poster Mivo tidak siap 3 mnt — lanjut dgn poster lokal" });
          useEditor.getState().patchExportState({ label: `${job.title} — poster Mivo tidak siap 3 mnt, lanjut dgn poster lokal (render langsung jalan)...` });
          return id; // serah ke fallback lokal — batch LANJUT, bukan diam berlama-lama
        }
        const sisaMenit = Math.max(1, Math.ceil((BATAS_MS - lewat) / 60_000));
        const err = (kesalahanPosterAI() || "poster AI gagal").slice(0, 70);
        markJob(jid, { label: `Mivo belum siap (${err}) — tunggu poster (sisa ~${sisaMenit} mnt), coba lagi 30 dtk...` });
        useEditor.getState().patchExportState({ label: `${job.title} — menunggu poster Mivo (sisa ~${sisaMenit} mnt): ${err}` });
        for (let s = 0; s < 30 && !batchCtl.stopReq; s++) await sleep(1000);
      }
    };

    /** kerja berat per video (adegan AI / cover / subtitle AI) — LAZY di awal
     * giliran render masing-masing video, dengan status jelas di barisnya */
    const prepJob = async (job: BatchJob, jid: string) => {
      if (job.prepped) return;
      if (prepBatal.has(jid)) throw new Error("Menyiapkan macet lebih 15 menit tanpa kemajuan (watchdog persiapan)");
      if (pl.showTitleScreen) {
        if (useEditor.getState().cover.mode === "manual") {
          markJob(jid, { label: "Menyiapkan cover..." });
          kemajuanPrep(jid);
          job.coverAssetId = await ensureSharedCover(job.asset);
        } else if (useEditor.getState().cover.bgStyle === "adegan" && useEditor.getState().cover.bgScope === "beda") {
          markJob(jid, { label: "Menganalisis adegan (AI)..." });
          kemajuanPrep(jid);
          job.frameTimes = await pickFrameTimes(job.asset);
        }
        if (!job.frameTimes && !job.coverAssetId) {
          markJob(jid, { label: "Menyiapkan cover..." });
          kemajuanPrep(jid);
          // v1.0.77: penyedia Mivo + gaya poster AI → tunggu poster beneran jadi
          // (token habis = TUNGGU, bukan langsung fallback poster lokal)
          if (mivoUrut && useEditor.getState().cover.bgStyle === "poster") {
            job.coverAssetId = await tungguPosterAI(job, jid);
          } else {
            job.coverAssetId = await ensureCoverAsset(job.asset, true);
          }
        }
      }
      if (prepBatal.has(jid)) throw new Error("Menyiapkan macet lebih 15 menit tanpa kemajuan (watchdog persiapan)");
      // v1.0.30: subtitle MANUAL dari file (.srt/.vtt — menu Teks) — prioritas
      // di atas subtitle AI; AI hanya jalan bila tidak ada cue manual
      if (pl.subFileOn && pl.subCues?.length && !job.subs.length) {
        job.subs = manualSubsForJob(job, pl.subFileName, pl.subCues, jobs.length === 1);
        if (job.subs.length) markJob(jid, { label: `Subtitle file: ${pl.subFileName} (${job.subs.length} baris)` });
      }
      if (pl.autoSub && !job.subs.length) {
        await (subChain = subChain.then(async () => {
          if (job.subs.length) return;
          try {
            // v1.0.81: transkripsi dibatasi 10 menit — rantai subtitle (berurutan
            // antar film) tidak boleh menggantung selamanya: satu transkripsi
            // macet = prep SEMUA film berikutnya ikut tertahan → batch diam total
            job.subs = await Promise.race([
              transcribeAsset(job.asset.url, pl.subLevel || "ringan", (p) => {
                markJob(jid, { label: p.label || "Subtitle AI..." });
                kemajuanPrep(jid);
              }),
              new Promise<never>((_, rej) =>
                setTimeout(() => rej(new Error("Transkripsi macet lebih 10 menit — dilewati")), 10 * 60_000),
              ),
            ]);
          } catch (e) {
            console.warn("Subtitle AI dilewati:", e);
          }
        }));
      }
      kemajuanPrep(jid);
      job.prepped = true;
    };

    // ========== FASE 2 — RENDER ==========
    const jobProgress = new Array(jobs.length).fill(0) as number[];
    /** v1.0.17: film yang SEDANG berjalan (prep/segmen) — elemen medianya tidak
     * ikut dibersihkan. Elemen video kini hanya dibuat jalur kompatibel & fallback;
     * mesin Turbo bekerja tanpa elemen <video> sama sekali. */
    const filmActive = new Set<number>();
    let doneCount = 0;
    /** v1.0.16: bobot per pekerjaan = jumlah bagian split — film 2 jam beratnya
     * lebih besar daripada video pendek 1 bagian, supaya ETA akurat */
    const jobParts = new Array(jobs.length).fill(1) as number[];
    const t0 = performance.now();
    const report = () => {
      let sum = 0;
      let wsum = 0;
      for (let i = 0; i < jobs.length; i++) {
        const w = Math.max(1, jobParts[i] || 1);
        sum += (jobProgress[i] || 0) * w;
        wsum += w;
      }
      const prog = Math.min(0.99, sum / Math.max(1, wsum));
      // v1.0.16: estimasi waktu tersisa — makin akurat setelah ±5% pekerjaan tuntas
      const elapsed = (performance.now() - t0) / 1000;
      const eta = prog > 0.02 && elapsed > 8 ? Math.max(0, (elapsed / prog) * (1 - prog)) : undefined;
      useEditor.getState().patchExportState({ progress: prog, ...(eta !== undefined ? { eta } : {}) });
    };

    /** v1.0.14: bersihkan elemen video/gambar film yang SUDAH selesai.
     * Dulu elemen hanya dibersihkan SETELAH SEMUA film selesai — 50 film = 50
     * dekoder video terbuka bersamaan → layar hitam & memori habis. */
    const pruneFinished = () => {
      const keep = new Set<string>();
      for (const vi of filmActive) {
        const j = jobs[vi];
        if (!j) continue;
        keep.add(`video:${j.asset.id}`);
        if (j.curCoverId) keep.add(`image:${j.curCoverId}`);
      }
      engine.pruneElements(keep);
    };

    /** klip video batch + track utk satu pekerjaan (memakai setelan Efek & Klip "Video Playlist") */
    const buildBatchClip = (job: BatchJob) => {
      const vt = ensureVideoTrack([{ id: "batch-video", kind: "video", name: "V", muted: false, hidden: false }]);
      const fillZoom = pl.ratio === "9:16" && pl.fitMode === "fill" ? fillZoomFor(job.asset.width, job.asset.height, targetDims.width, targetDims.height) ?? 1 : 1;
      const en = normalizeEnhance(pl.enhance);
      const enOn = !!en.enabled;
      const speed = enOn ? en.speed : 1;
      const loop = enOn ? en.loopCount : 1;
      // v1.0.25 POTONG MULAI & AKHIR: hanya rentang sumber trimStart..trimEnd
      // yang dirender (di luar rentang diabaikan). trimEnd 0 = sampai habis.
      // Dicangkok di sini (inPoint + durasi) sehingga SEMUA turunannya ikut:
      // pembagian bagian, durasi tiap part, smart split, cover & teks —
      // mesin kilat maupun Turbo sudah menghormati inPoint sejak awal.
      const D = Math.max(0.1, job.asset.duration || 0);
      const tOn = !!s.trimOn;
      const tStart = tOn ? Math.max(0, Math.min(s.trimStart || 0, Math.max(0, D - 0.1))) : 0;
      const tEnd = tOn && (s.trimEnd || 0) > tStart ? Math.min(s.trimEnd, D) : D;
      const clip = baseClip({
        trackId: "batch-video",
        kind: "video",
        assetId: job.asset.id,
        start: 0,
        duration: (Math.max(0.1, tEnd - tStart) / speed) * loop,
        inPoint: tStart,
        speed,
        loopCount: loop,
        volume: enOn ? en.volume : 1,
        fadeIn: enOn ? en.fadeIn : 0,
        fadeOut: enOn ? en.fadeOut : 0,
        effects: enOn ? [...en.effects] : [],
        // v1.0.20: ZOOM & GESER berdiri SENDIRI — selalu diterapkan walau toggle
        // "efek & klip" mati (menu ZOOM & POSISI VIDEO UTUH di Rasio & Layar
        // menulis ke sini). Bawaan 1x/0/0 = perilaku lama, tanpa perubahan.
        zoom: Math.min(8, en.zoom * fillZoom),
        panX: en.panX,
        panY: en.panY,
      });
      if (enOn && en.transitionType) clip.transition = { type: en.transitionType, duration: en.transitionDuration };
      const textTrack: Track = { id: "batch-text", kind: "text", name: "T", muted: false, hidden: false };
      return { clip, tracks: [...vt.tracks, textTrack] };
    };

    const rangesFor = (clip: Clip) => {
      const D = clip.duration;
      return s.mode === "single" ? [{ start: 0, end: D }] : splitRanges(D, s.splitBy, s.parts, s.partSeconds);
    };

    // =====================================================================
    // v1.0.17 — ANTREAN GLOBAL PER BAGIAN (#7) + MESIN TURBO (#8)
    // Dulu: 1 film = 1 pekerjaan; bagian-bagiannya dirender BERGILIRAN sehingga
    // pekerja menganggur menunggu satu bagian panjang.
    // Kini: SEMUA bagian dari SEMUA film masuk SATU antrean kerja global;
    // pekerja menarik tugas selama anggaran RAM masih cukup — bagian film mana
    // pun bisa berjalan bersamaan. Setiap bagian dirender dengan MESIN TURBO
    // (WebCodecs murni + audio stream-copy) bila filmnya didukung; bila tidak,
    // bagian itu otomatis memakai mesin kilat lama. Satu bagian Turbo yang
    // gagal juga jatuh ke mesin lama — hasil tetap benar, batch tidak berhenti.
    // =====================================================================
    type PrepResult = {
      clip: Clip;
      tracks: Track[];
      ranges: { start: number; end: number }[];
      audio: AudioDecodeCache;
      tlSubs: SubSegment[];
      turbo: boolean;
      audioCopy: boolean;
      /** v1.0.80: GPU dimatikan utk film ini (watchdog menembak = driver curiga) */
      softGpu: boolean;
    };
    const prepped = new Map<number, PrepResult>();
    /** bagian yang sudah tuntas per film (termasuk yang dilewati resume) */
    const segDone = new Map<number, Set<number>>();
    const failedSegs = new Map<number, number>();
    /** v1.0.81: penghitung "macet" per film (watchdog mandiri menembak) —
     * macet berulang = file sumber/mesin bermasalah terus-menerus: sisa bagian
     * film ini dibuang cepat agar batch lanjut ke film berikutnya (dulu: tiap
     * bagian macet 10-30 menit satu per satu = batch tampak mati berjam-jam) */
    const macetFilm = new Map<number, number>();
    /** v1.0.77: bagian yang DILEWATI manual (tombol Next/Stop) per film */
    const skippedSegs = new Map<number, number>();
    const segQueue: { vi: number; i: number }[] = [];
    let failedSegments = 0;
    /** terpakai RAM (MB): cache audio PCM film aktif + segmen berjalan */
    let ramUsed = 0;

    /** berat RAM cache audio PCM satu film (0 bila audio stream-copy) */
    const filmRamMB = (vi: number): number => {
      const pr = prepped.get(vi);
      if (!pr || (pr.turbo && pr.audioCopy)) return 0;
      return (jobs[vi]?.asset.duration || 0) * 0.19;
    };
    /** berat RAM satu segmen yang sedang dirender */
    const segRamMB = (vi: number, partLen: number): number => {
      const pr = prepped.get(vi);
      const streaming = !!s.exportDir && isDesktopFS();
      if (pr?.turbo) return 240 + partLen * 0.02; // decoder+encoder+kanvas
      return 150 + partLen * 0.19 + (streaming ? 0 : partLen * 1.125);
    };

    /** film tamat bila semua bagiannya sudah tuntas (render/skip/gagal) */
    const finishFilmIfDone = (vi: number, total: number) => {
      const done = segDone.get(vi);
      if (!done || done.size < total) return;
      filmActive.delete(vi);
      ramUsed -= filmRamMB(vi);
      if (ramUsed < 0) ramUsed = 0;
      jobProgress[vi] = 1;
      doneCount++;
      report();
      const fails = failedSegs.get(vi) || 0;
      const skips = skippedSegs.get(vi) || 0;
      const job = jobs[vi];
      if (fails > 0) {
        failedSegments += fails;
        markJob(job.origId, { status: "gagal", label: `${fails} bagian gagal ✗` });
      } else if (skips > 0) {
        // v1.0.77: film yang dilewati manual — jujur di label, bukan "Selesai ✓"
        markJob(job.origId, { status: "selesai", progress: 1, label: `Dilewati manual (${skips} bagian tak dirender)` });
      } else {
        markJob(job.origId, { status: "selesai", progress: 1, label: "Selesai ✓" });
        if (pl.soundDone) chime("film");
      }
      // bebaskan cache audio & catatan Turbo film ini SEKARANG
      job.audio?.dispose();
      job.audio = undefined;
      releaseTurboParse(job.asset.url);
      pruneFinished();
    };

    const markSegDone = (vi: number, i: number, total: number) => {
      const done = segDone.get(vi) ?? new Set<number>();
      done.add(i);
      segDone.set(vi, done);
      jobProgress[vi] = done.size / total;
      finishFilmIfDone(vi, total);
    };

    /** Siapkan satu film (LAZY di gilirannya): cek resume → cover/subtitle AI →
     * smart split → putuskan mesin → antrekan semua bagiannya ke antrean global */
    const prepFilm = async (job: BatchJob, vi: number): Promise<void> => {
      const jid = job.origId;
      markJob(jid, { status: "jalan", progress: 0, label: "Menyiapkan..." });
      kemajuanPrep(jid); // v1.0.81: mulai hitung kemajuan prep (watchdog)
      // v1.0.66: JEDA ANTAR VIDEO saat penyedia Mivo — video N+1 tak langsung
      // menindak video N (permintaan pengguna: "dari video pertama ke video kedua
      // di beri jeda dulu agar video ke dua bisa ada waktu untuk memproses
      // posternya di mivo"); studio Mivo juga sempat tertutup rapi dulu
      if (mivoUrut && vi > 0) {
        markJob(jid, { label: "Jeda 3 dtk — memberi waktu poster Mivo video sebelumnya..." });
        await new Promise((r) => setTimeout(r, 3000));
      }
      if (prepBatal.has(jid)) throw new Error("Menyiapkan macet lebih 15 menit tanpa kemajuan (watchdog persiapan)");
      const direct = s.exportDir && isDesktopFS() ? { dir: s.exportDir } : null;
      const { clip, tracks } = buildBatchClip(job);
      let ranges = rangesFor(clip);
      jobParts[vi] = ranges.length;
      const done = new Set<number>();
      segDone.set(vi, done);
      // ===== v1.0.16: RESUME BATCH — bagian yang filenya sudah ada dilewati
      // SEBELUM analisis berat (cover/subtitle AI) =====
      if (direct && pl.skipExisting !== false && fast) {
        const ext = fast.ext;
        // v1.0.83: CEK FILE TIDAK BOLEH MENGGANTUNG BATCH — laporan pengguna:
        // "sudah jalan 30 menit tapi tidak ada yang bergerak", semua video diam
        // di "Memeriksa file yang sudah ada..." → satu fs.stat yang menggantung
        // (drive D: mati/USB lepas/antivirus mengunci) membekukan prep SELURUH
        // film. 3 lapis: (1) batas 10 dtk PER FILE — lewat → anggap file tak
        // ada (bagian dirender ulang, bukan salah lewat); (2) anggaran total
        // 3 mnt PER FILM — habis → cek dihentikan, SEMUA bagian dirender ulang,
        // batch pasti jalan; (3) kemajuanPrep + label per file — watchdog 15
        // mnt melihat liveness & pengguna melihat file ke-berapa sedang dicek.
        const CEK_FILE_MS = 10_000;
        const CEK_TOTAL_MS = 3 * 60_000;
        const cekMulai = Date.now();
        let cekLewat = false;
        markJob(jid, { label: "Memeriksa file yang sudah ada..." });
        kemajuanPrep(jid);
        const have: { i: number; size: number; path?: string }[] = [];
        let statLewatBeruntun = 0; // v1.0.84: stat timeout beruntun = drive tujuan mati
        for (let i = 0; i < ranges.length; i++) {
          const nm = `${slugify(job.title)}-${slugify(partLabel(pl.labelStyle, i + 1, ranges.length, true))}${ext}`;
          markJob(jid, { label: `Memeriksa file ${i + 1}/${ranges.length}...` });
          kemajuanPrep(jid); // v1.0.83: liveness per file utk watchdog persiapan
          const sisaCek = CEK_TOTAL_MS - (Date.now() - cekMulai);
          if (sisaCek <= 0) {
            cekLewat = true; // anggaran cek habis — jangan biarkan batch diam
            break;
          }
          const hasil = await Promise.race([
            fileSizeInDir(direct.dir, nm).then((v) => ({ v, lewat: false })),
            new Promise<{ v: number; lewat: boolean }>((res) => setTimeout(() => res({ v: -1, lewat: true }), Math.min(CEK_FILE_MS, sisaCek))),
          ]);
          if (hasil.lewat) {
            // v1.0.84: 3 file beruntun tak ter-cek = drive mati/salah — sisa cek
            // DIBUANG sekarang (dulu tetap cek 1-per-1 sampai anggaran habis =
            // 3 mnt terbuang PER FILM di drive setengah mati)
            statLewatBeruntun++;
            if (statLewatBeruntun >= 3) {
              cekLewat = true;
              break;
            }
          } else {
            statLewatBeruntun = 0;
            if (hasil.v >= 1024) have.push({ i, size: hasil.v, path: `${direct.dir}/${nm}` });
          }
        }
        if (cekLewat) markJob(jid, { label: "Cek file lama — render ulang semua bagian..." });
        kemajuanPrep(jid);
        const addResult = (h: { i: number; size: number; path?: string }) => {
          useEditor.getState().addExportResult({
            id: uid("exp"),
            name: `${slugify(job.title)}-${slugify(partLabel(pl.labelStyle, h.i + 1, ranges.length, true))}${ext}`,
            url: "",
            size: h.size,
            part: h.i + 1,
            total: ranges.length,
            duration: Math.max(0.1, ranges[h.i].end - ranges[h.i].start),
            savedPath: h.path,
          });
        };
        if (have.length === ranges.length) {
          for (const h of have) addResult(h);
          for (let i = 0; i < ranges.length; i++) done.add(i);
          finishFilmIfDone(vi, ranges.length);
          markJob(jid, { label: "Sudah ada — dilewati ✓" });
          return;
        }
        if (have.length) {
          for (const h of have) {
            addResult(h);
            done.add(h.i);
          }
          markJob(jid, { label: `${have.length}/${ranges.length} bagian sudah ada — lanjut sisanya` });
        }
      }
      await prepJob(job, jid);
      if (prepBatal.has(jid)) throw new Error("Menyiapkan macet lebih 15 menit tanpa kemajuan (watchdog persiapan)");
      kemajuanPrep(jid);
      // v1.0.14: cache audio MILIK film ini — SEMUA bagian split memakai ulang
      const audio = new AudioDecodeCache(new OfflineAudioContext(1, 1, 48000));
      job.audio = audio;
      // ===== v1.0.16: SMART SPLIT — geser tiap batas ke jeda sunyi audio =====
      if (pl.smartSplit && ranges.length > 1) {
        markJob(jid, { label: "Mencari jeda sunyi (audio)..." });
        kemajuanPrep(jid);
        // v1.0.84: decode audio se-film DIBATASI 2 MNT — keluhan pengguna:
        // "menunggu 20-30 menitan sebelum jalan" — fetch+decodeAudioData film
        // episode 1-2 jam (1-2 GB) bisa puluhan menit & menahan bagian pertama
        // TANPA batas. Lewat batas → pembagian rata biasa, render LANGSUNG jalan
        // (jeda sunyi kualitas tambahan — tidak layak menua batch 30 mnt).
        let timerAudio: ReturnType<typeof setTimeout> | null = null;
        try {
          const asrc = await Promise.race([
            audio.get(job.asset.id, job.asset.url),
            new Promise<never>((_, rej) => {
              timerAudio = setTimeout(() => rej(new Error("audio lambat lebih 2 menit")), 2 * 60_000);
            }),
          ]);
          clearTimeout(timerAudio);
          timerAudio = null;
          kemajuanPrep(jid);
          const sr = asrc.sampleRate || 48000;
          if (asrc.mono && asrc.mono.length > sr) {
            // v1.0.25: srcOffset = inPoint (mulai potong) — cari jeda sunyi pada
            // audio SUMBER yang benar (batas rentang timeline + offset potongan)
            ranges = adjustRangesToSilence(ranges, asrc.mono, sr, clip.speed, asrc.mono.length / sr, clip.inPoint);
          }
        } catch {
          clearTimeout(timerAudio ?? undefined);
          markJob(jid, { label: "Audio lambat — pakai pembagian rata, langsung render..." }); // v1.0.84
          /* analisis gagal/lambat — pakai pembagian rata biasa */
        }
      }
      if (prepBatal.has(jid)) throw new Error("Menyiapkan macet lebih 15 menit tanpa kemajuan (watchdog persiapan)");
      const tlSubs = mapSubsToTimeline(job.subs, [clip]);
      // ===== keputusan mesin: sekali per film, bukan per bagian =====
      const chk = await turboEligible(job.asset);
      kemajuanPrep(jid);
      const turbo = !!chk.ok && clip.loopCount === 1;
      const copyOk = audioCopyAllowed({ clips: [clip], tracks, assets: [job.asset], project: { width: targetDims.width, height: targetDims.height } }, clip, job.asset);
      // v1.0.29 FIX SUARA "cepat": SEMUA preset (termasuk cepat) memakai salinan
      // audio asli bila memungkinkan — jalur stream-copy yang sudah terbukti
      // bersuara. Re-encode audio menuntut decode PCM se-film (bisa ±2 GB utk
      // film panjang) yang terbukti bisa GAGAL SENYAP: AudioDecodeCache menelan
      // error → encodeAudioRange meng-encode HENUNGA MURNI tanpa pesan (video
      // tampak "sukses" tapi bisu — laporan pengguna v1.0.27/v1.0.28).
      // Batas ukuran preset cepat tetap dijaga lewat reservasi bitrate audio di
      // rumus bitrate (320 kbps utk salinan, 192 kbps bila terpaksa re-encode).
      const audioCopy = turbo ? copyOk : false;
      // v1.0.82: DEFAULT SOFTWARE (no-preference) — permintaan pengguna "balik ke
      // v1.0.77": GPU driver bawaan (prefer-hardware, v1.0.78) = AKAR MACET di
      // komputernya (dekoder/enkoder GPU-driver menggantung, bagian beku 10-30
      // mnt). Kini decode+encode software utk SEMUA film — perilaku render
      // persis v1.0.77 yang stabil — sambil kecepatan tetap naik dr audio
      // paralel + keyframe 4 dtk + prefetch dalam. Jalur GPU tinggal sbg jalur
      // mati (tak pernah dipakai) untuk kompatibilitas kode.
      prepped.set(vi, { clip, tracks, ranges, audio, tlSubs, turbo, audioCopy, softGpu: true });
      if (prepBatal.has(jid)) throw new Error("Menyiapkan macet lebih 15 menit tanpa kemajuan (watchdog persiapan)"); // v1.0.81: batal sebelum antre — pump sudah menandai film gagal
      if (turbo) {
        useEditor.getState().patchExportState({
          label: `${job.title} — mesin TURBO aktif (WebCodecs murni${audioCopy ? ", audio asli disalin" : ", audio di-encode ulang"})`,
        });
      } else if (chk.reason) {
        markJob(jid, { label: `Mode kilat (Turbo mati: ${chk.reason})` });
      }
      // antrekan bagian yang belum ada filenya — SATU ANTREAN UNTUK SEMUA FILM
      for (let i = 0; i < ranges.length; i++) {
        if (!done.has(i)) segQueue.push({ vi, i });
      }
      kemajuanPrep(jid);
    };

    /** Render SATU bagian — unit kerja antrean global. Mesin Turbo dulu;
     * bila gagal, bagian ini otomatis diulang dengan mesin kilat lama.
     * v1.0.77: tiap bagian memegang sinyal abort — tombol Lewati/Stop dan
     * watchdog "render macet" menghentikannya dengan bersih. */
    const renderSegment = async (vi: number, i: number) => {
      const pr = prepped.get(vi)!;
      const job = jobs[vi];
      const jid = job.origId;
      const r = pr.ranges[i];
      const total = pr.ranges.length;
      const partTxt = partLabel(pl.labelStyle, i + 1, total, true);
      const tick = makeTick();
      const sig: BatchAbortSignal = { aborted: false };
      batchCtl.signals.add(sig);
      batchCtl.signalFilm.set(sig, vi);
      // v1.0.85: seluruh pekerjaan bagian (mesin + simpan ke folder hasil) dibalapan
      // dgn batas keras 15 MENIT — keluhan pengguna (screenshot folder hasil):
      // part 13 & 14 = 0 bytes lebih 60 menit (file dibuat, encode/simpan beku di
      // awal) → dulu bagian diam SELAMANYA tanpa pernah dianggap macet oleh
      // watchdog mesin. Lewat batas → sinyal abort + error berisi "macet" →
      // penghitung film naik (≥3 → sisa film dibuang, lanjut film berikutnya).
      const kerjaBagian = async () => {
        useEditor.getState().patchExportState({
          label: `${job.title} — ${partTxt} (${doneCount + 1}/${jobs.length} berjalan)`,
          batchIndex: vi,
          batchTotal: jobs.length,
        });
        markJob(jid, { label: total > 1 ? partTxt : "Merender..." });
        // cover bagian ini — asset LOKAL + CACHE (tanpa race store antar pekerja)
        let coverAssetId = job.coverAssetId;
        let assets = useEditor.getState().assets;
        if (job.frameTimes) {
          const cov = await makeCoverAssetCached(job.asset, job.frameTimes[i % job.frameTimes.length]);
          if (cov) {
            coverAssetId = cov.id;
            job.curCoverId = cov.id;
            assets = [...assets, cov];
          }
        }
        const cur = useEditor.getState();
        // v1.0.69: gambar thumbnail part (poster + badge ber-frame) → asset utk
        // INTRO ±1 dtk DI DALAM video (tanpa file terpisah); gagal → tanpa intro
        const th = await buatAssetThumbnail(
          assets.find((a) => a.id === coverAssetId),
          partLabel(pl.labelStyle, i + 1, total, false),
          `Thumbnail ${partTxt}`,
        );
        if (th) assets = [...assets, th];
        const srcState = {
          ...cur,
          clips: [pr.clip] as Clip[],
          tracks: pr.tracks,
          assets,
          cover: { ...cur.cover, coverAssetId },
          texts: { ...cur.texts, title: job.title, description: pl.description, labelStyle: pl.labelStyle },
        };
        const proj = buildSplitProject(srcState, i + 1, total, r.start, r.end, {
          persistText: pl.titleDuringVideo,
          subs: pr.tlSubs,
          thumbnailAssetId: th?.id,
        });
        const rs = { clips: proj.clips, tracks: proj.tracks, assets: proj.assets, project: { width: targetDims.width, height: targetDims.height } };
        const direct = s.exportDir && isDesktopFS() ? { dir: s.exportDir } : null;
        const directSave = direct ? { dir: direct.dir, name: `${slugify(job.title)}-${slugify(partTxt)}` } : undefined;
        // v1.0.27: preset "cepat" — ukuran file DIJAGA ≤ ~50 MB per bagian:
        // bitrate video dihitung dari DURASI bagian ini (reservasi audio
        // + margin container), dibatasi maksimum setara "ringan" (4,5 Mbps) dan
        // minimum 600 kbps agar tetap layak ditonton. Bagian pendek otomatis
        // memakai 4,5 Mbps (tidak mungkin lebih besar dari Ringan).
        // v1.0.28: reservasi audio mengikuti cara audio film ini diproses —
        // 192 kbps bila re-encode AAC (Turbo 128k / kilat 192k), 320 kbps bila
        // audio asli disalin (bitrate sumber tak diketahui, aman s.d. 320k).
        const segDur = Math.max(1, r.end - r.start);
        const cepatReserve = pr.audioCopy ? 320_000 : 192_000;
        // v1.0.60: preset "pas" / "pasSetengah" — TOTAL ukuran semua split mengikuti
        // file asli (atau setengahnya), dibagi rata per bagian: bitrate video =
        // (targetTotal ×8 × 0.97 margin container ÷ durasi total) − reservasi audio.
        // Ukuran file asli dibaca dari disk (desktop); tak tersedia → target 47 MB.
        let bitrate: number;
        if (pl.quality === "pas" || pl.quality === "pasSetengah") {
          let sizeAsli = -1;
          try {
            if (isDesktopFS() && job.asset?.url) sizeAsli = (await window.novacutFS?.fileSize?.(String(job.asset.url).replace(/^file:\/\//, ""))) ?? -1;
          } catch {}
          const durTotal = Math.max(1, pr.ranges.reduce((a, z) => a + Math.max(0.1, z.end - z.start), 0));
          const targetTotal = sizeAsli > 0 ? sizeAsli * (pl.quality === "pasSetengah" ? 0.5 : 1) : 47_000_000;
          bitrate = Math.round(Math.min(20_000_000, Math.max(600_000, (targetTotal * 8 * 0.97) / durTotal - cepatReserve)));
        } else if (pl.quality === "cepat") {
          bitrate = Math.round(Math.min(4_500_000, Math.max(600_000, (47_000_000 * 8 - cepatReserve * segDur) / segDur)));
        } else if (pl.quality === "ringan") {
          bitrate = 4_500_000;
        } else if (pl.quality === "maksimal") {
          bitrate = 14_000_000;
        } else {
          bitrate = 9_000_000;
        }
        // v1.0.23 ANTI-KEDIP: panjang cover (shift) diambil dari KLIP VIDEO proyek
        // yang baru dibangun — satu sumber kebenaran. Dulu dihitung ulang dari
        // snapshot setelan `s` yang sudah BASI (includeCover ditimpa dari
        // pl.showTitleScreen di awal batch) sehingga bisa BEDA dengan
        // buildSplitProject: mesin Turbo mengira konten mulai di detik 0, padahal
        // klip video mulai di detik ke-2 → 60 frame pertama bagian tergambar
        // bukan isi video (gambar cover/layar kosong) → video hasil KEDIP-KEDIP.
        const vclipProj = proj.clips.find((c) => c.kind === "video");
        const shift = vclipProj ? vclipProj.start : 0;
        const onProgress = (p: number) => {
          const frac = ((segDone.get(vi)?.size ?? 0) + p) / total;
          jobProgress[vi] = frac;
          tick(
            () => {
              report();
              markJob(jid, { progress: frac });
            },
            p >= 1,
          );
        };
        let res: { blob: Blob; ext: ".mp4" | ".webm"; savedPath?: string; size?: number; mime: string };
        if (pr.turbo) {
          try {
            const t = await exportSegmentTurbo({
              rs,
              clip: vclipProj!,
              asset: job.asset,
              start: r.start,
              end: r.end,
              shift,
              bitrate,
              // keputusan copy vs re-encode audio sudah dibuat di prepFilm
              // (cek dukungan encoder AAC platform) — ikuti saja di sini
              audioCopy: pr.audioCopy,
              // v1.0.80: bila GPU film ini dimatikan watchdog, lanjutkan software
              ...(pr.softGpu ? { softGpu: true } : {}),
              ...(directSave ? { directSave } : {}),
              audioCache: pr.audio,
              onProgress,
              signal: sig,
            });
            res = t;
          } catch (e) {
            // v1.0.77: bagian DIBATALKAN (tombol Lewati/Stop) → jangan diulang dgn
            // mesin kilat — langsung dilempar agar tercatat "dilewati"
            if (sig.aborted || (e instanceof Error && e.message.includes("Dibatalkan"))) throw e;
            // v1.0.29: gagal DECODE AUDIO → JANGAN jatuh ke mesin kilat (bisa
            // menghasilkan video bisu juga) — lempar agar bagian tercatat gagal
            // dengan pesan jelas. Gagal lain (dekoder video, dsb.) tetap dicoba
            // dengan mesin kilat lama seperti biasa. "Render macet" (watchdog)
            // ikut dicoba dgn mesin kilat — jalur decode-nya berbeda.
            if (e instanceof Error && e.message.includes("Audio sumber gagal")) throw e;
            // v1.0.80: "MACET" (watchdog, termasuk watchdog mandiri) → GPU curiga
            // bermasalah (driver). Dulu langsung jatuh ke mesin kilat yang
            // real-time (JAUH lebih lambat); kini mesin Turbo dicoba ulang
            // SEKALI dengan GPU MATI (decode+encode software) — kecepatan
            // hampir sama — dan sisa bagian film ini langsung software juga.
            // Bila software pun macet → mesin kilat utk bagian & sisa film.
            const macet = e instanceof Error && e.message.includes("macet");
            if (macet && !pr.softGpu) {
              console.warn(`Turbo macet (${partTxt}) — GPU dimatikan untuk film ini, coba ulang dengan software:`, e);
              macetFilm.set(vi, (macetFilm.get(vi) || 0) + 1); // v1.0.81
              pr.softGpu = true;
              // v1.0.81: status JELAS di bar kemajuan — pengguna tidak lagi melihat
              // angka diam tanpa tahu apa yang terjadi
              useEditor.getState().patchExportState({ label: `${job.title} ${partTxt} — GPU macet, mencoba ulang TANPA GPU (software)...` });
              try {
                res = await exportSegmentTurbo({
                  rs,
                  clip: vclipProj!,
                  asset: job.asset,
                  start: r.start,
                  end: r.end,
                  shift,
                  bitrate,
                  audioCopy: pr.audioCopy,
                  softGpu: true,
                  ...(directSave ? { directSave } : {}),
                  audioCache: pr.audio,
                  onProgress,
                  signal: sig,
                });
              } catch (e2) {
                if (sig.aborted || (e2 instanceof Error && e2.message.includes("Dibatalkan"))) throw e2;
                if (e2 instanceof Error && e2.message.includes("Audio sumber gagal")) throw e2;
                if (e2 instanceof Error && e2.message.includes("macet")) {
                  pr.turbo = false; // software pun macet — sisa film pakai mesin kilat
                  macetFilm.set(vi, (macetFilm.get(vi) || 0) + 1); // v1.0.81
                }
                // v1.0.81: status jelas — mesin kilat dicoba utk bagian ini
                useEditor.getState().patchExportState({ label: `${job.title} ${partTxt} — software juga gagal, mencoba mesin kilat...` });
                console.warn(`Turbo software juga gagal (${partTxt}) — pakai mesin kilat lama:`, e2);
                res = await exportRangeFast({ start: 0, end: proj.duration, rs, audioCache: pr.audio, bitrate, ...(directSave ? { directSave } : {}), onProgress, signal: sig });
              }
            } else {
              if (macet) {
                pr.turbo = false; // software pun macet — sisa film pakai mesin kilat
                macetFilm.set(vi, (macetFilm.get(vi) || 0) + 1); // v1.0.81
              }
              // Turbo gagal untuk bagian ini — mesin kilat lama mengerjakan bagian ini
              console.warn(`Turbo gagal (${partTxt}) — pakai mesin kilat lama:`, e);
              res = await exportRangeFast({ start: 0, end: proj.duration, rs, audioCache: pr.audio, bitrate, ...(directSave ? { directSave } : {}), onProgress, signal: sig });
            }
          }
        } else {
          res = await exportRangeFast({ start: 0, end: proj.duration, rs, audioCache: pr.audio, bitrate, ...(directSave ? { directSave } : {}), onProgress, signal: sig });
        }
        await blobResult(res.blob, `${slugify(job.title)}-${slugify(partTxt)}${res.ext}`, i + 1, total, proj.duration, res.savedPath, res.size);
        // v1.0.71: file *-thumb.jpg TIDAK lagi ditulis ke folder hasil split
        // (permintaan pengguna: thumbnail cukup hidup DI DALAM video sbg intro;
        // gambar SAMA terpasang dari memori lewat asset, tanpa file terpisah)
        markSegDone(vi, i, total);
      };
      let timerBagian: ReturnType<typeof setTimeout> | null = null;
      let batasTercapai = false; // v1.0.85: abort dari mesin setelah batas = tetap macet
      try {
        await Promise.race([
          kerjaBagian(),
          new Promise<never>((_, rej) => {
            timerBagian = setTimeout(() => {
              batasTercapai = true;
              sig.aborted = true; // v1.0.85: hentikan mesin yang masih hidup
              rej(new Error("Bagian macet lebih 15 menit — dibatalkan otomatis (mesin/drive bermasalah)"));
            }, 15 * 60_000);
          }),
        ]);
      } catch (e) {
        // v1.0.77: bagian yang DIBATALKAN manual dihitung "dilewati" — BUKAN gagal
        // v1.0.85: abort dari batas keras per bagian (pesan mengandung "macet")
        // tetap masuk jalur GAGAL-MACET — penghitung film naik, bukan "dilewati"
        const mBatal = e instanceof Error ? e.message : "";
        if ((sig.aborted || mBatal.includes("Dibatalkan") || mBatal.includes("Dihentikan pengguna")) && !mBatal.includes("macet") && !batasTercapai) {
          skippedSegs.set(vi, (skippedSegs.get(vi) || 0) + 1);
          markJob(jid, { label: `${partTxt} dilewati (manual)` });
        } else {
          console.error(`Export gagal: ${job.title} ${partTxt}`, e);
          failedSegs.set(vi, (failedSegs.get(vi) || 0) + 1);
          const m = e instanceof Error ? e.message : "error";
          markJob(jid, { label: `${partTxt} gagal ✗ (${m})` });
          // v1.0.81: MACET BERULANG (penghitung film ≥3 — GPU+software+kilat):
          // file sumber/mesin macet terus-menerus — sisa bagian film ini dibuang
          // cepat; dulu tiap bagian macet 10-30 mnt satu per satu = batch tampak
          // mati berjam-jam. Kini batch langsung lanjut ke film berikutnya.
          if (m.includes("macet") || batasTercapai) { // v1.0.85: abort batas keras juga dihitung
            macetFilm.set(vi, (macetFilm.get(vi) || 0) + 1);
            if ((macetFilm.get(vi) || 0) >= 3) {
              let buang = 0;
              for (let k = segQueue.length - 1; k >= 0; k--) {
                if (segQueue[k].vi === vi) {
                  segQueue.splice(k, 1);
                  buang++;
                }
              }
              const totalS = prepped.get(vi)?.ranges.length ?? Math.max(1, jobParts[vi] || 1);
              const dS = segDone.get(vi) ?? new Set<number>();
              for (let i = 0; i < totalS; i++) {
                if (!dS.has(i)) {
                  dS.add(i);
                  failedSegs.set(vi, (failedSegs.get(vi) || 0) + 1);
                }
              }
              segDone.set(vi, dS);
              markJob(jid, { label: `Mesin macet berulang — sisa ${buang} bagian dilewati, lanjut film berikutnya` });
              useEditor.getState().patchExportState({ label: `${job.title} — mesin macet berulang, sisa bagian dilewati (lanjut film berikutnya)...` });
              finishFilmIfDone(vi, totalS); // pompa otomatis lanjut lewat finally renderSegment
            }
          }
        }
        markSegDone(vi, i, total); // tetap dihitung tuntas agar film bisa tamat
      } finally {
        if (timerBagian) clearTimeout(timerBagian); // v1.0.85: timer tak bocor antar bagian
        batchCtl.signals.delete(sig);
        batchCtl.signalFilm.delete(sig);
      }
    };

    /** Penjadwal antrean global: prep film (maks 2 bersamaan, kerja AI/IO) +
     * segmen (maks sesuai setelan PARALEL pengguna, clamp 1-5, & anggaran RAM ~1,5 GB).
     * v1.0.77: + tombol manual LEWATI video ini & STOP seluruh render. */
    const runTurboQueue = async (): Promise<number> => {
      const RAM_BUDGET_MB = 2000; // v1.0.78: 1500 → 2000 (lebih banyak bagian Turbo paralel; watchdog menjaga)
      // v1.0.24: hormati setelan PARALEL pengguna (dulu selalu 5 paksa dan setelan
      // tidak pernah dipakai — makin besar paralel makin banyak dekoder aktif)
      // v1.0.66: penyedia Mivo → prep antar-video 1 (poster tiap video dibuat di
      // studio Mivo BERURUTAN — cover TIDAK tertukar antar video).
      // v1.0.71: PERMINTAAN PENGGUNA — bagian-bagian split dari video yang SAMA
      // dirender BERSAMAAN lagi seperti dulu (3 bagian paralel utk 1 video sumber):
      // MAX_CONC kini TIDAK lagi dipaksa 1 saat Mivo. Poster tiap video tetap aman
      // karena prep antar-video tetap BERURUTAN (PREP_CONC 1 saat Mivo) dan semua
      // bagian 1 video memakai job.coverAssetId yang sama.
      const MAX_CONC = Math.max(1, Math.min(5, Math.round(Number(pl.parallel) || 3)));
      const PREP_CONC = mivoUrut ? 1 : Math.min(2, Math.max(1, jobs.length));
      // v1.0.75: GERBANG URUT MIVO — prep film N+1 (poster cover di studio Mivo)
      // hanya boleh mulai setelah bagian-bagian film N hampir selesai.
      // (Akar gerbang v1.0.75: dulu poster video berikutnya dibuat selama video berjalan
      // — studio Mivo terbuka lagi → state cover global tertimpa poster
      // baru → salah pasang cover di video yang sedang berjalan. gateSisa 0 =
      // aturan ketat lama v1.0.75; gateSisa > 0 = pengecualian yang diminta
      // pengguna v1.0.77.)
      // v1.0.77 — PENGECEUALIAN 3 BAGIAN TERAKHIR (permintaan pengguna): film yang
      // macet di beberapa bagian akhir TIDAK BOLEH menggantung seluruh batch 1 jam.
      // Bila tersisa ≤ gateSisa bagian (setelan "Gerbang Video Berikutnya", bawaan 3),
      // poster video berikutnya sudah dibuat & bagiannya langsung dirender bersamaan.
      // gateSisa 0 = perilaku lama v1.0.75 (tunggu tuntas 100%).
      const filmTuntas = (vi: number): boolean => {
        const total = jobParts[vi];
        if (!total) return false; // film belum pernah prep — pasti belum tuntas
        const d = segDone.get(vi);
        return !!d && d.size >= total;
      };
      const gateSisa = mivoUrut ? Math.max(0, Math.round(Number(pl.gateSisa ?? 3))) : 0;
      // v1.0.78: BATAS WAKTU PER VIDEO — bila video tidak selesai dalam N menit
      // (bawaan 45), video berikutnya tetap mulai diproses (overlap paralel).
      // v1.0.85: berlaku SELALU (dulu HANYA saat cover Mivo — pengguna tanpa
      // cover tak pernah kebagian batas ini: `mivoUrut ? ... : 0` = setelan
      // diam-diam diabaikan!) dan melewati batas = video DIHENTIKAN otomatis &
      // batch lanjut ke video berikutnya — permintaan pengguna: "jika di suatu
      // video proses yang sedang berjalannya terlalu lama maka bisa lanjut di
      // proses video yang selanjutnya". 0 = tanpa batas waktu.
      const batasMenit = Math.max(0, Math.round(Number(pl.batasMenit ?? 45)));
      const filmMulai = new Array<number>(jobs.length).fill(0); // epoch ms — kapan prep film mulai
      const filmLewatBatas = (p: number): boolean =>
        batasMenit > 0 && filmMulai[p] > 0 && Date.now() - filmMulai[p] >= batasMenit * 60_000;
      // v1.0.78: anggaran RAM NAIK OTOMATIS +900 MB per video yang lewat batas waktu —
      // bagian video lambat TETAP berjalan + bagian video baru ikut dirender bersamaan
      // (permintaan pengguna: "ada 6 video paralel yang berjalan sampai 3 video
      // paralel yang tadi kelamaan selesai")
      const anggaranRam = () =>
        RAM_BUDGET_MB +
        900 * jobs.reduce((n, _, p) => n + (filmLewatBatas(p) && !filmTuntas(p) ? 1 : 0), 0);
      const bolehPrepMivo = (vi: number): boolean => {
        if (!mivoUrut) return true; // penyedia lain: perilaku lama (prep overlap)
        for (let p = 0; p < vi; p++) {
          if (filmTuntas(p)) continue;
          if (filmLewatBatas(p)) continue; // v1.0.78: video berjalan melewati batas waktu → TIDAK menahan batch lagi
          const d = segDone.get(p);
          if (!d) return false; // film sebelumnya belum disiapkan — tahan urutan
          if (jobParts[p] - d.size > gateSisa) return false; // masih banyak sisa
        }
        return true;
      };
      // ===== v1.0.77: kontrol manual =====
      const skipSet = new Set<number>(); // film yang diminta dilewati pengguna
      const prepAktif = new Set<number>(); // film yang sedang disiapkan
      let stopReq = false;
      let prepNext = 0;
      let prepRunning = 0;
      let segRunning = 0;
      /** pompa antrean — didefinisikan di bawah (penunjuk awal kosong) */
      let pump: () => void = () => undefined;
      /** LEWATI video TERTENTU: semua bagiannya dibatalkan/dibuang (tanpa file),
       * film dinyatakan tuntas → batch langsung lanjut ke video berikutnya.
       * Dipakai tombol manual "Lewati Video Ini" DAN — v1.0.85 — pengawas batas
       * waktu per video (otomatis, tanpa tombol). */
      const lewatiFilm = (target: number, alasan: string) => {
        if (skipSet.has(target) || filmTuntas(target)) return;
        skipSet.add(target);
        markJob(jobs[target].origId, { label: `${alasan} — lanjut video berikutnya...` });
        // batalkan segmen film target yang sedang berjalan
        for (const [sig, owner] of batchCtl.signalFilm) {
          if (owner === target) sig.aborted = true;
        }
        useEditor.getState().patchExportState({ label: `${jobs[target].title} — ${alasan}, lanjut video berikutnya...` });
        pump();
      };
      const lewatiFilmAktif = () => {
        if (stopReq) return;
        let target = -1;
        for (let vi = 0; vi < jobs.length; vi++) {
          const d = segDone.get(vi);
          const sudahDisentuh = !!d || prepAktif.has(vi);
          if (!sudahDisentuh) continue; // belum diproses — bukan "yang sedang berjalan"
          if (d && filmTuntas(vi)) continue; // sudah tuntas
          target = vi;
          break;
        }
        if (target < 0) {
          // tidak ada film aktif — ambil film pertama yang belum tuntas
          for (let vi = 0; vi < jobs.length; vi++) {
            if (!filmTuntas(vi)) {
              target = vi;
              break;
            }
          }
        }
        if (target < 0) return;
        lewatiFilm(target, "Dilewati manual");
      };
      /** STOP seluruh render export & split (permintaan pengguna): bagian berjalan
       * dibatalkan bersih, tidak ada pekerjaan baru, batch ditutup. */
      const stopSemua = () => {
        if (stopReq) return;
        stopReq = true;
        for (const sig of batchCtl.signals) sig.aborted = true;
        useEditor.getState().patchExportState({ label: "STOP ditekan — menghentikan render export & split, menunggu bagian berjalan berhenti..." });
        pump();
      };
      batchCtl.skipCurrent = lewatiFilmAktif;
      batchCtl.stop = stopSemua;
      // ===== v1.0.81: WATCHDOG PERSIAPAN — prep film dibalapan dgn timer mandiri:
      // bila 15 menit TANPA kemajuan apa pun (poster/subtitle/decode audio
      // menggantung), persiapan DIHENTIKAN: film ditandai gagal jelas & batch
      // langsung lanjut ke film berikutnya. Dulu satu prep macet = seluruh batch
      // diam selamanya tanpa angka bergerak (keluhan pengguna v1.0.80: "proses
      // render tidak mau berjalan, diam terus").
      const PREP_STALL_MS = 15 * 60_000;
      const prepDgnWatchdog = (job: BatchJob, vi: number): Promise<void> => {
        kemajuanPrep(job.origId);
        let lepas: ((e: Error) => void) | null = null;
        const tolak = new Promise<never>((_, rej) => {
          lepas = rej;
        });
        const timer = setInterval(() => {
          if (stopReq || batchCtl.stopReq) return;
          const t = prepKemajuan.get(job.origId) ?? 0;
          if (Date.now() - t <= PREP_STALL_MS) return;
          clearInterval(timer);
          prepBatal.add(job.origId);
          console.warn(`WATCHDOG PERSIAPAN: ${job.title} tanpa kemajuan 15 menit — prep dihentikan, lanjut film berikutnya`);
          lepas?.(new Error("Menyiapkan macet lebih 15 menit tanpa kemajuan (watchdog persiapan)"));
        }, 15_000);
        return Promise.race([
          prepFilm(job, vi).catch((e) => {
            if (prepBatal.has(job.origId)) return; // sudah dihentikan watchdog — jangan timpa label
            throw e;
          }),
          tolak,
        ]).finally(() => clearInterval(timer));
      };
      await new Promise<void>((resolve) => {
        let settled = false;
        // v1.0.78: pompa ditendang tiap 30 dtk JUGA — batas waktu per video harus
        // membuka gerbang walau tidak ada bagian yang selesai (semua bagian lambat)
        const jam = setInterval(() => pump(), 30_000);
        const selesai = () => {
          if (settled) return;
          settled = true;
          clearInterval(jam);
          resolve();
        };
        // pompa antrean — ditetapkan ke variabel luar agar tombol manual
        // (lewatiFilmAktif/stopSemua) bisa memanggilnya kapan pun
        pump = () => {
          if (settled) return;
          // v1.0.85: PENGAWAS BATAS WAKTU PER VIDEO — film yang melewati setelan
          // "Batas Waktu Per Video" DIHENTIKAN otomatis & batch lanjut ke video
          // berikutnya. Dulu batas v1.0.78 hanya berlaku saat cover Mivo (mivoUrut)
          // dan hanya MEMBUKA gerbang tanpa menghentikan — film beku memegang
          // batch selamanya bagi pengguna tanpa cover (keluhan: "episode 14/21
          // sudah lebih dari 40 menit tidak gerak-gerak").
          if (batasMenit > 0) {
            for (let vi = 0; vi < jobs.length; vi++) {
              if (filmLewatBatas(vi) && !filmTuntas(vi) && !skipSet.has(vi)) {
                lewatiFilm(vi, `Melewati batas ${batasMenit} mnt — dihentikan otomatis`);
                break; // satu film per ketukan — lewatiFilm memanggil pompa ulang
              }
            }
          }
          // mulai prep film berikutnya — v1.0.75: DIJAGA GERBANG URUT MIVO
          // (bolehPrepMivo); v1.0.77: + pengecualian "tersisa ≤ gateSisa bagian"
          // + tombol manual (Stop menahan pekerjaan baru; film yang dilewati
          // tidak disiapkan sama sekali); v1.0.78: + batas waktu per video
          while (prepRunning < PREP_CONC && prepNext < jobs.length && !stopReq && bolehPrepMivo(prepNext)) {
            if (skipSet.has(prepNext)) {
              const vi = prepNext++;
              const total = Math.max(1, jobParts[vi] || 1);
              const done = segDone.get(vi) ?? new Set<number>();
              for (let i = 0; i < total; i++) done.add(i);
              segDone.set(vi, done);
              skippedSegs.set(vi, total);
              markJob(jobs[vi].origId, { label: "Dilewati manual — tidak dirender" });
              finishFilmIfDone(vi, total);
              continue;
            }
            const vi = prepNext++;
            prepRunning++;
            prepAktif.add(vi);
            filmActive.add(vi);
            filmMulai[vi] = Date.now(); // v1.0.78: catat mulai — dasar batas waktu per video
            void prepDgnWatchdog(jobs[vi], vi)
              .catch((e) => {
                console.error("Persiapan film gagal:", jobs[vi].title, e);
                const batal = e instanceof Error && (e.message.includes("Dibatalkan") || e.message.includes("Dihentikan pengguna"));
                const macetPrep = e instanceof Error && e.message.includes("watchdog persiapan");
                if (batal) skippedSegs.set(vi, (skippedSegs.get(vi) || 0) + 1);
                else failedSegs.set(vi, (failedSegs.get(vi) || 0) + 1);
                const total = Math.max(1, jobParts[vi] || 1);
                const done = segDone.get(vi) ?? new Set<number>();
                for (let i = 0; i < total; i++) done.add(i);
                segDone.set(vi, done);
                // v1.0.81: label jelas utk prep yang dibekukan watchdog — batch
                // terlihat LANJUT, bukan diam tanpa penjelasan
                markJob(jobs[vi].origId, { label: macetPrep ? "Menyiapkan macet — dilewati (watchdog persiapan)" : batal ? "Dihentikan pengguna" : `Gagal: ${e instanceof Error ? e.message : "error"}` });
                if (macetPrep) useEditor.getState().patchExportState({ label: `${jobs[vi].title} — persiapan macet 15 mnt, dilewati (lanjut film berikutnya)...` });
                finishFilmIfDone(vi, total);
              })
              .finally(() => {
                prepRunning--;
                prepAktif.delete(vi);
                ramUsed += filmRamMB(vi);
                pump();
              });
          }
          // tarik segmen dari antrean selama anggaran masih cukup
          while (segQueue.length && segRunning < MAX_CONC) {
            const t = segQueue[0];
            // v1.0.77: film yang DILEWATI manual — bagian antreannya dibuang tanpa dirender
            if (skipSet.has(t.vi)) {
              segQueue.shift();
              const totalSk = prepped.get(t.vi)?.ranges.length ?? Math.max(1, jobParts[t.vi] || 1);
              skippedSegs.set(t.vi, (skippedSegs.get(t.vi) || 0) + 1);
              markJob(jobs[t.vi].origId, { label: `${partLabel(pl.labelStyle, t.i + 1, totalSk, true)} dilewati (manual)` });
              markSegDone(t.vi, t.i, totalSk);
              continue;
            }
            if (stopReq) break; // Stop: tidak ada bagian baru dimulai
            const pr = prepped.get(t.vi);
            if (!pr) break; // film belum selesai disiapkan — tunggu
            const w = segRamMB(t.vi, Math.max(0.1, pr.ranges[t.i].end - pr.ranges[t.i].start));
            if (segRunning > 0 && ramUsed + w > anggaranRam()) break;
            segQueue.shift();
            ramUsed += w;
            segRunning++;
            void renderSegment(t.vi, t.i).finally(() => {
              segRunning--;
              ramUsed -= w;
              if (ramUsed < 0) ramUsed = 0;
              pump();
            });
          }
          if (
            prepRunning === 0 &&
            segRunning === 0 &&
            (stopReq || (prepNext >= jobs.length && segQueue.length === 0))
          ) {
            selesai();
          }
        };
        pump();
      });
      return failedSegments;
    };

    /** MODE KOMPATIBEL: jalur lama berurutan (rekam real-time via MediaRecorder) */
    const renderJobLegacy = async (job: BatchJob, vi: number) => {
      const jid = job.origId;
      try {
        markJob(jid, { status: "jalan", progress: 0, label: "Menyiapkan..." });
        await prepJob(job, jid);
        const { clip, tracks } = buildBatchClip(job);
        const ranges = rangesFor(clip);
        const tlSubs = mapSubsToTimeline(job.subs, [clip]);
        const fmt = pickExportFormat();
        const tick = makeTick();
        for (let i = 0; i < ranges.length; i++) {
          const r = ranges[i];
          const partTxt = partLabel(pl.labelStyle, i + 1, ranges.length, true);
          useEditor.getState().patchExportState({
            label: `${job.title} — ${partTxt} (${vi + 1}/${jobs.length})`,
            batchIndex: vi,
            batchTotal: jobs.length,
          });
          markJob(jid, { label: ranges.length > 1 ? partTxt : "Merender..." });
          let coverAssetId = job.coverAssetId;
          if (job.frameTimes) {
            await ensureCoverAsset(job.asset, true, job.frameTimes[i % job.frameTimes.length]);
            coverAssetId = useEditor.getState().cover.coverAssetId;
          }
          // v1.0.69/71: gambar thumbnail part (poster + badge ber-frame) utk INTRO
          // ±1 dtk DI DALAM video (tanpa file terpisah); gagal → tanpa intro
          const thLegacy = await buatAssetThumbnail(
            useEditor.getState().assets.find((a) => a.id === coverAssetId),
            partLabel(pl.labelStyle, i + 1, ranges.length, false),
            `Thumbnail ${partTxt}`,
          );
          const tempState = {
            ...useEditor.getState(),
            clips: coverAssetId ? [clip, baseClip({ trackId: "batch-video", kind: "image", assetId: coverAssetId, start: 0, duration: 0, label: "cover-holder" })] : ([clip] as Clip[]),
            tracks,
            assets: (() => {
              // v1.0.69: asset thumbnail part utk intro di dalam video (jalur legacy)
              const thL = thLegacy;
              return thL ? [...useEditor.getState().assets, thL] : useEditor.getState().assets;
            })(),
            cover: { ...useEditor.getState().cover, coverAssetId },
            texts: { ...useEditor.getState().texts, title: job.title, description: pl.description, labelStyle: pl.labelStyle },
          };
          const proj = buildSplitProject(tempState, i + 1, ranges.length, r.start, r.end, {
            persistText: pl.titleDuringVideo,
            subs: tlSubs,
            thumbnailAssetId: thLegacy?.id,
          });
          useEditor.setState({ clips: proj.clips, tracks: proj.tracks, assets: proj.assets });
          engine.pause();
          engine.seek(0);
          await sleep(120);
          const blob = await exportRange(0, proj.duration, (p) => {
            const frac = (i + p) / ranges.length;
            jobProgress[vi] = frac;
            tick(
              () => {
                report();
                markJob(jid, { progress: frac });
              },
              frac >= 1,
            );
          });
          const label = partLabel(pl.labelStyle, i + 1, ranges.length, true);
          await blobResult(blob, `${slugify(job.title)}-${slugify(label)}${fmt.ext}`, i + 1, ranges.length, proj.duration);
          // v1.0.71: file *-thumb.jpg TIDAK lagi ditulis ke folder hasil split
          // (thumbnail cukup hidup DI DALAM video sbg intro — tanpa file terpisah)
        }
        jobProgress[vi] = 1;
        doneCount++;
        markJob(jid, { status: "selesai", progress: 1, label: "Selesai ✓" });
        if (pl.soundDone) chime("film");
      } catch (e) {
        const m = e instanceof Error ? e.message : "error";
        console.error(`Export gagal: ${job.title}`, e);
        markJob(jid, { status: "gagal", label: `Gagal: ${m}` });
        throw e;
      } finally {
        // bersihkan elemen antar video pada mode berurutan
        engine.pruneElements();
      }
    };

    if (fast) {
      // v1.0.17: ANTREAN GLOBAL PER BAGIAN — semua bagian dari seluruh batch
      // dikerjakan bersamaan sesuai anggaran RAM (maks 5 bagian berjalan).
      // v1.0.24 ANTI-KEDIP: kunci pratinjau selama batch paralel — syncMedia
      // pratinjau tidak boleh men-seek elemen yang dipakai pompa render.
      engine.exportLock = true;
      try {
        failedCount = await runTurboQueue();
      } finally {
        engine.exportLock = false;
      }
    } else {
      for (let vi = 0; vi < jobs.length; vi++) {
        await renderJobLegacy(jobs[vi], vi);
      }
    }
  } catch (e) {
    const msg = e instanceof Error ? e.message : "error";
    console.error("Batch export gagal:", e);
    useEditor.getState().patchExportState({ label: `Gagal: ${msg}` });
  } finally {
    useEditor.setState({ clips: snapshot.clips, tracks: snapshot.tracks, assets: snapshot.assets, project: snapshot.project });
    // lepaskan elemen media sisa batch (hemat memori/dekoder) + bersihkan cache cover
    batchCoverCache.clear();
    engine.pruneElements();
    engine.syncSize();
    engine.pause();
    engine.seek(0);
    // tandai pekerjaan yang tak sempat selesai (batch berhenti karena error / tombol Stop)
    const dihentikan = batchCtl.stopReq;
    for (const j of useEditor.getState().batchJobs) {
      if (j.status === "jalan" || j.status === "antre") useEditor.getState().patchBatchJob(j.id, { status: "gagal", label: dihentikan ? "Dihentikan pengguna" : "Terhenti" });
    }
    // v1.0.77: matikan tombol manual (batch sudah berakhir)
    batchCtl.skipCurrent = null;
    batchCtl.stop = null;
    batchCtl.signals.clear();
    batchCtl.signalFilm.clear();
    const auto = isAutoSaveActive();
    const stEnd = useEditor.getState();
    if (dihentikan) {
      // v1.0.77: STOP ditekan pengguna — jangan bilang "selesai" / jangan shutdown
      stEnd.patchExportState({ running: false, label: `Render DIHENTIKAN pengguna ⏹ — file yang sudah jadi tetap tersimpan di folder hasil${failedCount > 0 ? ` (${failedCount} file gagal sebelum dihentikan)` : ""}`, progress: stEnd.exportState.progress });
    } else if (!stEnd.exportState.label.startsWith("Gagal")) {
      // v1.0.15: bila ada file yang gagal, jangan bilang "semua tersimpan ✓"
      if (failedCount > 0) {
        stEnd.patchExportState({ running: false, label: `Batch selesai — ${failedCount} file GAGAL ✗ (lihat keterangan merah di daftar)`, progress: 1 });
      } else {
        stEnd.patchExportState({ running: false, label: auto ? "Batch selesai — semua file tersimpan di folder pilihanmu ✓" : "Batch selesai", progress: 1 });
      }
    } else {
      stEnd.patchExportState({ running: false, progress: 1 });
    }
    // v1.0.16: bunyi tuntas + notifikasi Windows + auto-shutdown (bila diaktifkan)
    if (pl.soundDone && !dihentikan) chime("done");
    const shutOk = pl.autoShutdown && isDesktopFS() && failedCount === 0 && !dihentikan;
    if (!shutOk && isDesktopFS() && !dihentikan && (pl.soundDone || failedCount > 0)) {
      void notifyDesktop("NOVACUT Studio", failedCount > 0 ? `Batch selesai — ${failedCount} file gagal ✗` : "Batch selesai — semua file tersimpan ✓");
    }
    if (shutOk) {
      const st3 = useEditor.getState();
      st3.patchExportState({ label: `${st3.exportState.label} — PC akan mati dalam 60 detik` });
      void shutdownPC();
    }
  }
}
