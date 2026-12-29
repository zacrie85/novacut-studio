"use client";

// NOVACUT Studio - Bagian "UKURAN, POSISI & FONT TULISAN":
// pratinjau langsung (realtime) + 16 font sinematik + slider ukuran huruf
// + geser posisi per 1% (kiri/kanan/atas/bawah + reset).
// Dipakai bersama: menu Teks (Mode Pro) dan langkah 3 TEKS (Mode Sederhana).
// Semua setelan dipakai hasil Export & Split dan diingat otomatis (localStorage).

import { useEffect, useRef, useState } from "react";
import { ALargeSmall, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Film, Frame, MoveVertical, MonitorPlay, Pause, Play, RotateCcw, Volume2, VolumeX } from "lucide-react";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { fmtTime, partLabel, TEXT_FONTS } from "@/lib/editor/constants";
import { drawTextOverlay } from "@/lib/editor/engine";
import { ensureAppFonts } from "@/lib/editor/fonts";
import { normalizeEnhance } from "@/lib/editor/playlistExport";
import { useEditor } from "@/lib/editor/store";
import { isCompositeFrame } from "@/lib/editor/titleFrames";
import { TEXT_STYLE_DEFAULTS, posisiPartEfektif, saveTextStyle, type TextStyle } from "@/lib/editor/textStyle";
import { fillZoomFor, framingLayout } from "@/lib/editor/visual";
import { VIDEO_FRAMES, drawVideoFrame, ensureVideoFrame } from "@/lib/editor/videoFrames";
import { TitleFramePicker } from "@/components/editor/TitleFramePicker";
import type { MediaAsset, Ratio } from "@/lib/editor/types";

type OffKey = "titleX" | "titleY" | "descX" | "descY" | "partX" | "partY";

/** tombol geser kecil (atas/bawah/kiri/kanan) */
function NudgeBtn({ dir, onClick, label }: { dir: "l" | "r" | "u" | "d"; onClick: () => void; label: string }) {
  const Icon = dir === "l" ? ChevronLeft : dir === "r" ? ChevronRight : dir === "u" ? ChevronUp : ChevronDown;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="flex h-6 w-6 shrink-0 items-center justify-center rounded border border-blue-500/30 bg-blue-500/10 text-blue-300 hover:bg-blue-500/25 active:bg-blue-500/40"
    >
      <Icon className="h-3.5 w-3.5" />
    </button>
  );
}

/** satu baris pengatur posisi: geser kiri/kanan (X) & atas/bawah (Y) + reset */
function PosRow({ name, x, y, onMove, onReset }: { name: string; x: number; y: number; onMove: (dx: number, dy: number) => void; onReset: () => void }) {
  return (
    <div className="flex items-center gap-1 text-[11px] text-gray-400">
      <span className="w-16 shrink-0 font-semibold text-gray-300">{name}</span>
      <NudgeBtn dir="l" onClick={() => onMove(-1, 0)} label={`Geser ${name} ke kiri`} />
      <span className="w-10 text-center font-mono text-blue-400">{x > 0 ? `+${x}` : x}%</span>
      <NudgeBtn dir="r" onClick={() => onMove(1, 0)} label={`Geser ${name} ke kanan`} />
      <span className="ml-1.5 w-3 text-center text-gray-600">|</span>
      <NudgeBtn dir="u" onClick={() => onMove(0, -1)} label={`Geser ${name} ke atas`} />
      <span className="w-10 text-center font-mono text-blue-300">{y > 0 ? `+${y}` : y}%</span>
      <NudgeBtn dir="d" onClick={() => onMove(0, 1)} label={`Geser ${name} ke bawah`} />
      <button
        type="button"
        onClick={onReset}
        className="ml-auto rounded p-1 text-gray-500 hover:bg-white/10 hover:text-gray-200"
        aria-label={`Reset posisi ${name}`}
        title={`Reset posisi ${name} ke tengah`}
      >
        <RotateCcw className="h-3 w-3" />
      </button>
    </div>
  );
}

/** pratinjau LANGSUNG: kanvas mini yang menggambar persis seperti hasil export.
 * v1.2.28: VIDEO ASLI DIPUTAR — bila sumberVideo diberikan (Mode Sederhana
 * langkah Teks), frame video yang sedang berjalan digambar ke kanvas, lalu
 * tulisan judul/deskripsi/part & bingkai digambar DI ATASNYA persis seperti
 * hasil Export & Split. Ada tombol Putar/Jeda, suara, dan geser posisi. */
export function LivePreview({ ratioOverride, ukuran, sumberVideo }: { ratioOverride?: Ratio; ukuran?: "kecil" | "besar"; sumberVideo?: Pick<MediaAsset, "url" | "name" | "width" | "height"> }) {
  const texts = useEditor((s) => s.texts);
  const storeRatio = useEditor((s) => s.project.ratio);
  const ratio: Ratio = ratioOverride ?? storeRatio;
  // v1.2.28: setelan playlist (rasio/fitMode/zoom/pan) agar kadro pratinjau
  // SAMA PERSIS dengan kadro saat export (buildBatchClip di exporter.ts)
  const pl = useEditor((s) => s.playlistExport);
  const ref = useRef<HTMLCanvasElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const drawRef = useRef<(t: number) => void>(() => {});
  const [mainkan, setMainkan] = useState(false);
  const [bisu, setBisu] = useState(true);
  const [pos, setPos] = useState(0);
  const [dur, setDur] = useState(0);

  useEffect(() => {
    let alive = true;
    const draw = (tSek: number) => {
      const c = ref.current;
      if (!c || !alive) return;
      // v1.2.24: ukuran "besar" utk panel pratinjau samping Mode Sederhana
      const besar = ukuran === "besar";
      const w = ratio === "9:16" ? (besar ? 320 : 288) : (besar ? 568 : 512);
      const h = ratio === "9:16" ? (besar ? 568 : 512) : (besar ? 320 : 288);
      c.width = w;
      c.height = h;
      const ctx = c.getContext("2d");
      if (!ctx) return;
      // v1.2.28: VIDEO ASLI — bila sumber video tersedia & sudah siap, frame
      // video SEKARANG digambar ke kanvas (kadro = framingLayout + zoom "isi
      // penuh" + pan — persis buildBatchClip di exporter.ts); kalau belum ada
      // atau belum siap, pakai latar gelap ala video seperti sebelumnya.
      const vEl = videoRef.current;
      const videoSiap = !!(sumberVideo && vEl && vEl.readyState >= 2 && vEl.videoWidth > 0 && vEl.videoHeight > 0);
      if (videoSiap && vEl) {
        ctx.fillStyle = "#000000";
        ctx.fillRect(0, 0, w, h);
        const en = normalizeEnhance(pl.enhance);
        const fillZoom = ratio === "9:16" && pl.fitMode === "fill" ? (fillZoomFor(sumberVideo.width, sumberVideo.height, w, h) ?? 1) : 1;
        const zoom = Math.min(8, (en.zoom || 1) * fillZoom);
        const L = framingLayout(vEl.videoWidth, vEl.videoHeight, w, h, zoom, 1);
        const px = Math.max(-1, Math.min(1, en.panX || 0));
        const py = Math.max(-1, Math.min(1, en.panY || 0));
        ctx.drawImage(vEl, (w - L.dw) / 2 + px * L.overX, (h - L.dh) / 2 + py * L.overY, L.dw, L.dh);
      } else {
        // latar gelap ala video (contoh adegan)
        const g = ctx.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, "#141a30");
        g.addColorStop(0.55, "#0b0f22");
        g.addColorStop(1, "#05060f");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = "rgba(120,180,255,0.07)";
        ctx.beginPath();
        ctx.ellipse(w / 2, h * 0.52, w * 0.42, h * 0.14, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      const fontAuto = texts.fontAuto || "condensed";
      const rel = (v: number | undefined, def: number) => (typeof v === "number" && isFinite(v) && v > 0 ? Math.max(0.012, Math.min(0.2, v)) : def);
      const pct = (v: number | undefined) => (typeof v === "number" && isFinite(v) ? Math.max(-0.45, Math.min(0.45, v / 100)) : 0);
      const title = texts.title.trim() || "Judul Video Muncul Di Sini";
      const desc = texts.description.trim() || "Deskripsi video di bawah judul";
      const n = Math.max(1, texts.parts || 1);
      // v1.0.25/26: gaya komposit PITA GANDA (t7 & g1-g10) — teks part masuk ke
      // pita atas judul (satu kesatuan), bukan digambar terpisah
      const partTxt = partLabel(texts.labelStyle || "Part", n, n, true);
      const dualTitle = isCompositeFrame(texts.titleFrame || "");
      drawTextOverlay(
        ctx,
        w,
        h,
        {
          content: title,
          sub: desc,
          size: rel(texts.titleSize, TEXT_STYLE_DEFAULTS.titleSize),
          subSize: rel(texts.descSize, TEXT_STYLE_DEFAULTS.descSize),
          color: "#ffffff",
          font: fontAuto,
          subFont: fontAuto,
          anim: "rise",
          pos: "top",
          bg: "none",
          stroke: true,
          offX: pct(texts.titleX),
          offY: pct(texts.titleY),
          subOffX: pct(texts.descX),
          subOffY: pct(texts.descY),
          // v1.0.22: posisi vertikal (default PALING BAWAH) + bingkai judul
          posV: (typeof texts.titleV === "number" ? texts.titleV : 100) / 100,
          frame: texts.titleFrame || undefined,
          frameW: texts.titleFrameW,
          frameH: texts.titleFrameH,
          // v1.0.25: teks part utk slot pita merah gaya komposit t7
          partLine: dualTitle ? partTxt : undefined,
        },
        10,
        0,
        12
      );
      if (!dualTitle) {
        drawTextOverlay(
          ctx,
          w,
          h,
          {
            content: partTxt,
            size: rel(texts.partSize, TEXT_STYLE_DEFAULTS.partSize),
            color: "#ffffff",
            font: fontAuto,
            anim: "slam",
            pos: "bottom",
            // v1.0.25: bingkai part menggantikan bar hitam sebagai latar
            bg: texts.partFrame ? "none" : "bar",
            stroke: true,
            offX: pct(texts.partX),
            offY: pct(texts.partY),
            // v1.0.53: pratinjau ikut mode part otomatis berlawanan judul
            posV: posisiPartEfektif(texts, !dualTitle) / 100,
            // v1.0.25: bingkai teks part/episode
            frame: texts.partFrame || undefined,
            frameW: texts.partFrameW,
            frameH: texts.partFrameH,
          },
          10,
          0,
          12
        );
      }
      // v1.2.24: FRAME VIDEO terpilih digambar di atas video & tulisan — urutan
      // SAMA dgn composeFrame (WYSIWYG); neon berputar mengikuti waktu tSek
      if (texts.videoFrame) drawVideoFrame(ctx, w, h, texts.videoFrame, texts.videoFrameTebal, tSek);
    };
    // v1.2.28: draw tersimpan di ref — pemutar video (tombol geser posisi)
    // bisa memanggil gambar ulang satu frame tanpa mengubah state teks
    drawRef.current = draw;
    void ensureAppFonts().then(() => draw(0));
    draw(0);
    // v1.2.24: tema PNG di-decode lalu digambar ulang sekali siap
    if (texts.videoFrame && texts.videoFrame !== "neon") {
      void ensureVideoFrame(texts.videoFrame).then(() => draw(0));
    }
    // v1.2.24: NEON BERPUTAR — pratinjau beranimasi (garis benar-benar berputar)
    // v1.2.28: loop juga berjalan saat video asli DIPUTAR — frame video terbaru
    // digambar terus-menerus + tulisan & bingkai di atasnya (WYSIWYG realtime)
    let raf = 0;
    const t0 = performance.now();
    if (texts.videoFrame === "neon" || mainkan) {
      const loop = () => {
        if (!alive) return;
        draw((performance.now() - t0) / 1000);
        raf = requestAnimationFrame(loop);
      };
      loop();
    }
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
    };
  }, [texts, ratio, ukuran, sumberVideo, mainkan, pl]);

  // v1.2.28: PUTAR OTOMATIS (bisu) begitu video sumber siap — kebijakan autoplay
  // browser hanya mengizinkan video BISU diputar tanpa klik; suara bisa dibuka
  // lewat tombol pengeras di bawah kanvas.
  useEffect(() => {
    const v = videoRef.current;
    if (!v || !sumberVideo) {
      setMainkan(false);
      setPos(0);
      setDur(0);
      return;
    }
    const cobaPutar = () => {
      v.play().then(() => setMainkan(true)).catch(() => setMainkan(false));
    };
    if (v.readyState >= 2) cobaPutar();
    else {
      v.addEventListener("loadeddata", cobaPutar, { once: true });
      return () => v.removeEventListener("loadeddata", cobaPutar);
    }
  }, [sumberVideo]);

  return (
    <div className="space-y-1">
      <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-emerald-300">
        <MonitorPlay className="h-3.5 w-3.5" /> PRATINJAU LANGSUNG (REALTIME)
      </div>
      {/* v1.2.28: elemen video ASLI (tersembunyi) — framennya digambar ke kanvas;
          tulisan & bingkai digambar DI ATAS video persis seperti hasil export */}
      {sumberVideo && (
        <video
          ref={videoRef}
          src={sumberVideo.url}
          loop
          playsInline
          preload="auto"
          muted={bisu}
          className="hidden"
          aria-hidden="true"
          tabIndex={-1}
          onPlay={() => setMainkan(true)}
          onPause={() => setMainkan(false)}
          onLoadedMetadata={(e) => setDur(e.currentTarget.duration || 0)}
          onTimeUpdate={(e) => {
            const el = e.currentTarget;
            if (el.duration > 0) setPos(Math.min(100, (el.currentTime / el.duration) * 100));
          }}
          onSeeked={() => drawRef.current(0)}
        />
      )}
      <canvas
        ref={ref}
        className={`w-full rounded-md border border-emerald-400/25 bg-black ${ratio === "9:16" ? "mx-auto" : ""} ${ukuran === "besar" ? "max-w-[300px]" : "max-w-[190px]"}`}
        aria-label="Pratinjau langsung tulisan judul, deskripsi dan part"
      />
      {/* v1.2.28: PUTAR/JEDA + SUARA + geser posisi — lihat & dengar video asli */}
      {sumberVideo && (
        <div className="space-y-1 rounded-md border border-white/10 bg-white/[0.03] px-1.5 py-1">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                const v = videoRef.current;
                if (!v) return;
                if (v.paused) void v.play().catch(() => {});
                else v.pause();
              }}
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded border border-emerald-500/30 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/25"
              aria-label={mainkan ? "Jeda video pratinjau" : "Putar video pratinjau"}
              title={mainkan ? "Jeda video" : "Putar video"}
            >
              {mainkan ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => {
                const v = videoRef.current;
                if (!v) return;
                v.muted = !v.muted;
                setBisu(v.muted);
              }}
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded border border-emerald-500/30 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/25"
              aria-label={bisu ? "Bunyikan suara video pratinjau" : "Bisukan suara video pratinjau"}
              title={bisu ? "Bunyikan suara" : "Bisukan suara"}
            >
              {bisu ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
            </button>
            <input
              type="range"
              min={0}
              max={100}
              step={0.1}
              value={pos}
              onChange={(e) => {
                const v = videoRef.current;
                const p = Number(e.target.value);
                setPos(p);
                if (v && v.duration > 0) v.currentTime = (p / 100) * v.duration;
              }}
              className="h-1 min-w-0 flex-1 accent-emerald-400"
              aria-label="Geser posisi video pratinjau"
            />
            <span className="shrink-0 font-mono text-[10px] text-gray-400">{dur > 0 ? `${fmtTime((pos / 100) * dur)} / ${fmtTime(dur)}` : "--:--"}</span>
          </div>
          <div className="truncate text-[10px] leading-snug text-gray-500" title={sumberVideo.name}>
            <Film className="mr-1 inline h-3 w-3 align-[-2px] text-emerald-400" />
            {sumberVideo.name} — video asli diputar, tulisan &amp; frame digambar di atasnya
          </div>
        </div>
      )}
      <p className="text-[11px] leading-relaxed text-gray-500">
        Tampilan ini <b className="text-gray-400">persis sama</b> dengan di dalam video hasil Export &amp; Split — berubah seketika saat ukuran/posisi diubah. Frame video terpilih juga ikut tampil{ukuran === "besar" ? ", dan video asli ikut diputar di sini" : ""}.
      </p>
    </div>
  );
}

/** satu baris slider POSISI VERTIKAL (0 = paling atas, 100 = paling bawah) */
function VRow({ name, value, onChange, onReset, def }: { name: string; value: number; onChange: (v: number) => void; onReset: () => void; def: number }) {
  const ket = value <= 20 ? "Atas" : value >= 80 ? "Bawah" : `${value}%`;
  return (
    <div className="flex items-center gap-2 text-[11px] text-gray-400">
      <span className="w-16 shrink-0 font-semibold text-gray-300">{name}</span>
      <span className="w-8 shrink-0 text-center text-[9px] uppercase tracking-wide text-gray-500">Atas</span>
      <Slider value={[value]} min={0} max={100} step={1} onValueChange={([v]) => onChange(v)} className="flex-1" aria-label={`Posisi vertikal ${name}`} />
      <span className="w-8 shrink-0 text-center text-[9px] uppercase tracking-wide text-gray-500">Bawah</span>
      <span className="w-12 shrink-0 text-right font-mono text-blue-400">{value === def ? "Default" : ket}</span>
      <button type="button" onClick={onReset} className="rounded p-1 text-gray-500 hover:bg-white/10 hover:text-gray-200" aria-label={`Reset posisi ${name}`} title={`Reset posisi ${name} ke posisi bawaan`}>
        <RotateCcw className="h-3 w-3" />
      </button>
    </div>
  );
}

/** Bagian lengkap "UKURAN, POSISI & FONT TULISAN" (dipakai Mode Pro & Mode Sederhana) */
/** v1.2.23: pratinjau mini frame video — digambar dgn drawVideoFrame yang SAMA
 * PERSIS dgn hasil export (WYSIWYG). Neon BERANIMASI berputar (ketebalan ikut
 * slider); frame tema menampilkan PNG transparannya di atas latar ala adegan
 * video — persis pola thumbnail TitleFramePicker. */
function FrameVideoThumb({ id, tebal }: { id: string; tebal: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    const w = c.width;
    const h = c.height;
    // latar contoh: gradasi adegan sinematik (seperti video)
    const gambarLatar = () => {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, "#1b2a4a");
      g.addColorStop(0.55, "#3d2f63");
      g.addColorStop(1, "#0b0d14");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "rgba(255,196,88,0.85)";
      ctx.beginPath();
      ctx.arc(w * 0.72, h * 0.3, h * 0.16, 0, Math.PI * 2);
      ctx.fill();
    };
    gambarLatar();
    if (!id) return; // "Tanpa Frame" — hanya latar
    if (id === "neon") {
      // BERANIMASI: garis neon benar-benar berputar di thumbnail
      let raf = 0;
      const t0 = performance.now();
      const loop = () => {
        gambarLatar();
        drawVideoFrame(ctx, w, h, "neon", tebal, (performance.now() - t0) / 1000);
        raf = requestAnimationFrame(loop);
      };
      loop();
      return () => cancelAnimationFrame(raf);
    }
    // frame tema: PNG asli di atas latar (decode dari cache videoFrames)
    void ensureVideoFrame(id).then((img) => {
      if (!img) return;
      gambarLatar();
      ctx.drawImage(img, 0, 0, w, h);
    });
  }, [id, tebal]);
  return <canvas ref={ref} width={132} height={74} className="h-auto w-full rounded" aria-hidden="true" />;
}

export function TextStyleSettings({ ratioOverride, sembunyikanPratinjau }: { ratioOverride?: Ratio; sembunyikanPratinjau?: boolean }) {
  const texts = useEditor((s) => s.texts);
  const textPreview = useEditor((s) => s.textPreview);
  const st = useEditor.getState();

  const titleSize = texts.titleSize ?? TEXT_STYLE_DEFAULTS.titleSize;
  const descSize = texts.descSize ?? TEXT_STYLE_DEFAULTS.descSize;
  const partSize = texts.partSize ?? TEXT_STYLE_DEFAULTS.partSize;
  const fontAuto = texts.fontAuto ?? TEXT_STYLE_DEFAULTS.fontAuto;
  const titleX = texts.titleX ?? 0;
  const titleY = texts.titleY ?? 0;
  const descX = texts.descX ?? 0;
  const descY = texts.descY ?? 0;
  const partX = texts.partX ?? 0;
  const partY = texts.partY ?? 0;
  // v1.0.22: posisi vertikal + bingkai judul
  const titleV = typeof texts.titleV === "number" ? texts.titleV : 100;
  const partV = typeof texts.partV === "number" ? texts.partV : 0;
  // v1.0.53: part otomatis berlawanan judul (default AKTIF)
  const partFlip = texts.partFlip !== false;
  const titleFrame = texts.titleFrame || "";
  const frameW = typeof texts.titleFrameW === "number" ? texts.titleFrameW : 1;
  const frameH = typeof texts.titleFrameH === "number" ? texts.titleFrameH : 1;
  // v1.0.25: bingkai teks part/episode
  const partFrame = texts.partFrame || "";
  const partFrameW = typeof texts.partFrameW === "number" ? texts.partFrameW : 1;
  const partFrameH = typeof texts.partFrameH === "number" ? texts.partFrameH : 1;
  // v1.2.22: FRAME VIDEO — neon berputar (tebal garis manual) / frame transparan bertema
  const videoFrame = texts.videoFrame || "";
  const tebalNeon = typeof texts.videoFrameTebal === "number" ? texts.videoFrameTebal : 10;

  /** simpan gaya tulisan ke localStorage agar bertahan setelah aplikasi ditutup */
  const persistStyle = (p: Partial<TextStyle>) => {
    const t = useEditor.getState().texts;
    saveTextStyle({
      titleSize: t.titleSize ?? TEXT_STYLE_DEFAULTS.titleSize,
      descSize: t.descSize ?? TEXT_STYLE_DEFAULTS.descSize,
      partSize: t.partSize ?? TEXT_STYLE_DEFAULTS.partSize,
      fontAuto: t.fontAuto ?? TEXT_STYLE_DEFAULTS.fontAuto,
      titleX: t.titleX ?? 0,
      titleY: t.titleY ?? 0,
      descX: t.descX ?? 0,
      descY: t.descY ?? 0,
      partX: t.partX ?? 0,
      partY: t.partY ?? 0,
      titleV: typeof t.titleV === "number" ? t.titleV : 100,
      partV: typeof t.partV === "number" ? t.partV : 0,
      // v1.0.53: part otomatis berlawanan judul
      partFlip: t.partFlip !== false,
      titleFrame: t.titleFrame ?? "",
      titleFrameW: typeof t.titleFrameW === "number" ? t.titleFrameW : 1,
      titleFrameH: typeof t.titleFrameH === "number" ? t.titleFrameH : 1,
      // v1.0.25: bingkai teks part/episode
      partFrame: t.partFrame ?? "",
      partFrameW: typeof t.partFrameW === "number" ? t.partFrameW : 1,
      partFrameH: typeof t.partFrameH === "number" ? t.partFrameH : 1,
      // v1.2.22: frame video (neon berputar / frame transparan bertema)
      videoFrame: t.videoFrame ?? "",
      videoFrameTebal: typeof t.videoFrameTebal === "number" ? t.videoFrameTebal : 10,
      ...p,
    });
  };

  const setOff = (key: OffKey, delta: number) => {
    const cur = Math.max(-45, Math.min(45, (texts[key] ?? 0) + delta));
    st.setTexts({ [key]: cur });
    persistStyle({ [key]: cur } as Partial<TextStyle>);
  };
  const resetOff = (keys: [OffKey, OffKey]) => {
    st.setTexts({ [keys[0]]: 0, [keys[1]]: 0 });
    persistStyle({ [keys[0]]: 0, [keys[1]]: 0 } as Partial<TextStyle>);
  };

  return (
    <div className="space-y-2.5 rounded-lg border border-blue-500/20 bg-blue-500/[0.05] p-2.5">
      <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-blue-400">
        <ALargeSmall className="h-4 w-4" /> UKURAN, POSISI &amp; FONT TULISAN
      </div>
      <p className="text-[11px] leading-relaxed text-gray-500">
        Atur besar &amp; posisi huruf <b className="text-gray-400">judul</b>, <b className="text-gray-400">deskripsi</b> &amp; <b className="text-gray-400">part/episode</b> — dipakai di hasil Export &amp; Split dari Playlist. Tulisan kepanjangan otomatis turun ke bawah dan <b className="text-blue-400">tidak melewati batas kiri/kanan video</b>.
      </p>

      {!sembunyikanPratinjau && <LivePreview ratioOverride={ratioOverride} />}

      <div className="flex items-center justify-between gap-2 rounded-md border border-emerald-400/20 bg-emerald-400/[0.05] px-2 py-1.5">
        <Label className="text-[11px] leading-snug text-gray-300">Tampilkan tulisan di layar preview</Label>
        <Switch checked={textPreview} onCheckedChange={(v) => useEditor.getState().setTextPreview(v)} className="data-[state=checked]:bg-blue-500" />
      </div>

      <div className="space-y-1">
        <label className="text-[11px] font-bold uppercase tracking-wider text-gray-400">FONT TULISAN (16 FONT SINEMATIK &amp; IKLAN)</label>
        <select
          value={fontAuto}
          onChange={(e) => {
            st.setTexts({ fontAuto: e.target.value });
            persistStyle({ fontAuto: e.target.value });
          }}
          className="h-8 w-full rounded-md border border-white/10 bg-white/[0.04] px-2 text-xs text-gray-200"
          aria-label="Font tulisan otomatis"
        >
          {TEXT_FONTS.map((f) => (
            <option key={f.id} value={f.id}>
              {f.name}
            </option>
          ))}
        </select>
      </div>

      <div className="flex items-center gap-2 text-[11px] text-gray-400">
        <span className="w-16 shrink-0">Judul</span>
        <Slider value={[Math.round(titleSize * 1000)]} min={15} max={120} step={5} onValueChange={([v]) => { st.setTexts({ titleSize: v / 1000 }); persistStyle({ titleSize: v / 1000 }); }} className="flex-1" aria-label="Ukuran huruf judul" />
        <span className="w-10 text-right font-mono text-blue-400">{(titleSize * 100).toFixed(1)}%</span>
      </div>
      <div className="flex items-center gap-2 text-[11px] text-gray-400">
        <span className="w-16 shrink-0">Deskripsi</span>
        <Slider value={[Math.round(descSize * 1000)]} min={10} max={80} step={5} onValueChange={([v]) => { st.setTexts({ descSize: v / 1000 }); persistStyle({ descSize: v / 1000 }); }} className="flex-1" aria-label="Ukuran huruf deskripsi" />
        <span className="w-10 text-right font-mono text-blue-400">{(descSize * 100).toFixed(1)}%</span>
      </div>
      <div className="flex items-center gap-2 text-[11px] text-gray-400">
        <span className="w-16 shrink-0">Part/Eps</span>
        <Slider value={[Math.round(partSize * 1000)]} min={20} max={140} step={5} onValueChange={([v]) => { st.setTexts({ partSize: v / 1000 }); persistStyle({ partSize: v / 1000 }); }} className="flex-1" aria-label="Ukuran huruf part" />
        <span className="w-10 text-right font-mono text-blue-400">{(partSize * 100).toFixed(1)}%</span>
      </div>

      {/* ===== v1.0.22: POSISI VERTIKAL ===== */}
      <div className="space-y-1.5 rounded-md border border-fuchsia-500/25 bg-fuchsia-500/[0.06] p-2">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-fuchsia-300">
          <MoveVertical className="h-3.5 w-3.5" /> POSISI VERTIKAL (GESER ATAS ↔ BAWAH)
        </div>
        <p className="text-[11px] leading-relaxed text-gray-500">
          Judul &amp; deskripsi <b className="text-fuchsia-300">mulai di PALING BAWAH</b>, part/episode <b className="text-fuchsia-300">mulai di PALING ATAS</b> — geser slidernya sampai ke ujung sebaliknya sesuka hatimu. v1.0.53: part kini <b className="text-emerald-300">otomatis berlawanan judul</b> (lihat saklar di bawah).
        </p>
        <VRow
          name="Judul+Desc"
          value={titleV}
          def={100}
          onChange={(v) => {
            st.setTexts({ titleV: v });
            persistStyle({ titleV: v });
          }}
          onReset={() => {
            st.setTexts({ titleV: 100 });
            persistStyle({ titleV: 100 });
          }}
        />
        {/* v1.0.53: part OTOMATIS berlawanan judul — permintaan pengguna: judul di
        bawah → part muncul di atas, judul di atas → part muncul di bawah, sehingga
        keduanya tidak pernah bertumpuk. Matikan saklar utk geser part manual. */}
        <label className="flex cursor-pointer items-center gap-2 rounded-md border border-emerald-500/25 bg-emerald-500/[0.06] px-2 py-1.5 text-[11px] leading-snug text-emerald-300">
          <input
            type="checkbox"
            checked={partFlip}
            onChange={(e) => {
              st.setTexts({ partFlip: e.target.checked });
              persistStyle({ partFlip: e.target.checked });
            }}
            className="h-3.5 w-3.5 accent-emerald-400"
          />
          <span>
            Part/episode <b>otomatis berlawanan judul</b> (judul bawah → part atas, judul atas → part bawah)
          </span>
        </label>
        <div className={partFlip ? "pointer-events-none opacity-45" : ""}>
          <VRow
            name="Part/Eps"
            value={partV}
            def={0}
            onChange={(v) => {
              st.setTexts({ partV: v });
              persistStyle({ partV: v });
            }}
            onReset={() => {
              st.setTexts({ partV: 0 });
              persistStyle({ partV: 0 });
            }}
          />
        </div>
      </div>

      {/* ===== v1.0.22: BINGKAI JUDUL (10 GAYA) ===== */}
      <div className="space-y-1.5 rounded-md border border-amber-500/25 bg-amber-500/[0.05] p-2">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-amber-300">
          <Frame className="h-3.5 w-3.5" /> BINGKAI JUDUL (27 GAYA — INTERIOR KOSONG)
        </div>
        <p className="text-[11px] leading-relaxed text-gray-500">
          Pilih bingkai untuk tulisan judul di dalam video: <b className="text-amber-300">6 gaya referensi</b> + <b className="text-amber-300">4 futuristik</b> + <b className="text-amber-300">6 gaya referensi baru</b> + <b className="text-amber-300">10 Pita Ganda</b> + <b className="text-blue-300">Live Neon</b> — banner hexagon di bawah judul berisi Part/Episode/Bagian otomatis (Pita Ganda TV, Banner Hitam Merah, Bola Glossy Biru/Merah, Pita Oranye 3D, Neon Biru-Pink, Live Neon). Bagian dalam bingkai <b className="text-gray-400">kosong</b> — video tetap terlihat. Besar bingkai <b className="text-blue-400">otomatis mengikuti panjang &amp; lebar tulisan</b>, atau atur sendiri lewat slider di bawah.
        </p>
        <TitleFramePicker
          value={titleFrame}
          onChange={(id) => {
            st.setTexts({ titleFrame: id });
            persistStyle({ titleFrame: id });
          }}
        />
        <div className={`flex items-center gap-2 text-[11px] text-gray-400 ${titleFrame ? "" : "pointer-events-none opacity-40"}`}>
          <span className="w-16 shrink-0">Lebar</span>
          <Slider value={[Math.round(frameW * 100)]} min={60} max={250} step={5} onValueChange={([v]) => { st.setTexts({ titleFrameW: v / 100 }); persistStyle({ titleFrameW: v / 100 }); }} className="flex-1" aria-label="Lebar bingkai judul" />
          <span className="w-10 text-right font-mono text-blue-400">{frameW === 1 ? "Otomatis" : `${frameW.toFixed(2)}x`}</span>
        </div>
        <div className={`flex items-center gap-2 text-[11px] text-gray-400 ${titleFrame ? "" : "pointer-events-none opacity-40"}`}>
          <span className="w-16 shrink-0">Tinggi</span>
          <Slider value={[Math.round(frameH * 100)]} min={60} max={250} step={5} onValueChange={([v]) => { st.setTexts({ titleFrameH: v / 100 }); persistStyle({ titleFrameH: v / 100 }); }} className="flex-1" aria-label="Tinggi bingkai judul" />
          <span className="w-10 text-right font-mono text-blue-400">{frameH === 1 ? "Otomatis" : `${frameH.toFixed(2)}x`}</span>
          <button
            type="button"
            onClick={() => {
              st.setTexts({ titleFrameW: 1, titleFrameH: 1 });
              persistStyle({ titleFrameW: 1, titleFrameH: 1 });
            }}
            disabled={!titleFrame || (frameW === 1 && frameH === 1)}
            className="rounded p-1 text-gray-500 hover:bg-white/10 hover:text-gray-200 disabled:cursor-not-allowed disabled:opacity-30"
            aria-label="Reset ukuran bingkai ke otomatis"
            title="Kembalikan ukuran bingkai ke otomatis (ikut tulisan)"
          >
            <RotateCcw className="h-3 w-3" />
          </button>
        </div>
      </div>

      {/* ===== v1.0.25: BINGKAI PART/EPISODE (6 gaya referensi baru) ===== */}
      <div className="space-y-1.5 rounded-md border border-rose-500/25 bg-rose-500/[0.05] p-2">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-rose-300">
          <Frame className="h-3.5 w-3.5" /> BINGKAI PART/EPISODE (BARU)
        </div>
        <p className="text-[11px] leading-relaxed text-gray-500">
          Bingkai untuk tulisan <b className="text-rose-300">part/episode</b> — termasuk 6 gaya referensi baru (Pita Ganda TV, Banner Hitam Merah, Bola Glossy, Pita Oranye 3D, Neon). Catatan: bila BINGKAI JUDUL memakai <b className="text-amber-300">Pita Ganda TV</b>, teks part otomatis masuk ke pita merah di atasnya — setelan ini diabaikan saat itu.
        </p>
        <TitleFramePicker
          value={partFrame}
          onChange={(id) => {
            st.setTexts({ partFrame: id });
            persistStyle({ partFrame: id });
          }}
        />
        <div className={`flex items-center gap-2 text-[11px] text-gray-400 ${partFrame ? "" : "pointer-events-none opacity-40"}`}>
          <span className="w-16 shrink-0">Lebar</span>
          <Slider value={[Math.round(partFrameW * 100)]} min={60} max={250} step={5} onValueChange={([v]) => { st.setTexts({ partFrameW: v / 100 }); persistStyle({ partFrameW: v / 100 }); }} className="flex-1" aria-label="Lebar bingkai part" />
          <span className="w-10 text-right font-mono text-blue-400">{partFrameW === 1 ? "Otomatis" : `${partFrameW.toFixed(2)}x`}</span>
        </div>
        <div className={`flex items-center gap-2 text-[11px] text-gray-400 ${partFrame ? "" : "pointer-events-none opacity-40"}`}>
          <span className="w-16 shrink-0">Tinggi</span>
          <Slider value={[Math.round(partFrameH * 100)]} min={60} max={250} step={5} onValueChange={([v]) => { st.setTexts({ partFrameH: v / 100 }); persistStyle({ partFrameH: v / 100 }); }} className="flex-1" aria-label="Tinggi bingkai part" />
          <span className="w-10 text-right font-mono text-blue-400">{partFrameH === 1 ? "Otomatis" : `${partFrameH.toFixed(2)}x`}</span>
          <button
            type="button"
            onClick={() => {
              st.setTexts({ partFrameW: 1, partFrameH: 1 });
              persistStyle({ partFrameW: 1, partFrameH: 1 });
            }}
            disabled={!partFrame || (partFrameW === 1 && partFrameH === 1)}
            className="rounded p-1 text-gray-500 hover:bg-white/10 hover:text-gray-200 disabled:cursor-not-allowed disabled:opacity-30"
            aria-label="Reset ukuran bingkai part ke otomatis"
            title="Kembalikan ukuran bingkai part ke otomatis (ikut tulisan)"
          >
            <RotateCcw className="h-3 w-3" />
          </button>
        </div>
      </div>

      {/* ===== POSISI: GESER ATAS/BAWAH/KIRI/KANAN ===== */}
      <div className="space-y-1.5 rounded-md border border-blue-500/20 bg-blue-500/[0.05] p-2">
        <div className="text-[11px] font-semibold tracking-wider text-blue-300">GESER HALUS (KOREKSI PER 1%)</div>
        <PosRow name="Judul" x={titleX} y={titleY} onMove={(dx, dy) => { setOff("titleX", dx); setOff("titleY", dy); }} onReset={() => resetOff(["titleX", "titleY"])} />
        <PosRow name="Deskripsi" x={descX} y={descY} onMove={(dx, dy) => { setOff("descX", dx); setOff("descY", dy); }} onReset={() => resetOff(["descX", "descY"])} />
        <PosRow name="Part/Eps" x={partX} y={partY} onMove={(dx, dy) => { setOff("partX", dx); setOff("partY", dy); }} onReset={() => resetOff(["partX", "partY"])} />
      </div>

      {/* ===== v1.2.22: FRAME VIDEO — NEON BERPUTAR & FRAME TRANSPARAN BERTEMA ===== */}
      <div className="space-y-2 rounded-md border border-fuchsia-500/25 bg-fuchsia-500/[0.06] p-2">
        <div className="text-[11px] font-semibold tracking-wider text-fuchsia-300">FRAME VIDEO (MENGELILINGI VIDEO)</div>
        <p className="text-[10px] leading-snug text-gray-400">Hanya garis &amp; dekorasi — tanpa tulisan apa pun. Neon berputar: ketebalan garisnya diatur manual.</p>
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
          {VIDEO_FRAMES.map((f) => (
            <button
              key={f.id || "tanpa"}
              type="button"
              onClick={() => { st.setTexts({ videoFrame: f.id }); persistStyle({ videoFrame: f.id }); if (f.id) void ensureVideoFrame(f.id); }}
              className={`flex flex-col gap-1 rounded-md border p-1 text-[11px] font-semibold transition ${videoFrame === f.id ? "border-fuchsia-400/70 bg-fuchsia-400/15 text-fuchsia-200" : "border-white/10 bg-white/[0.03] text-gray-400 hover:border-white/25"}`}
              aria-label={`Frame video ${f.label}`}
              title={f.label}
            >
              <FrameVideoThumb id={f.id} tebal={tebalNeon} />
              <span className="text-center">{f.label}</span>
            </button>
          ))}
        </div>
        {videoFrame === "neon" && (
          <div className="flex items-center gap-2 text-[11px] text-gray-400">
            <span className="w-24 shrink-0">Ketebalan garis</span>
            <Slider value={[tebalNeon]} min={2} max={60} step={1} onValueChange={([v]) => { st.setTexts({ videoFrameTebal: v }); persistStyle({ videoFrameTebal: v }); }} className="flex-1" aria-label="Ketebalan garis neon" />
            <span className="w-12 text-right font-mono text-fuchsia-300">{tebalNeon}px</span>
          </div>
        )}
      </div>

      <p className="text-[11px] leading-relaxed text-gray-400">
        ✓ Ukuran &amp; posisi dalam % layar — diingat otomatis untuk export berikutnya juga.
      </p>
    </div>
  );
}
