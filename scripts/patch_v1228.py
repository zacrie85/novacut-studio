# -*- coding: utf-8 -*-
# v1.2.28 — VIDEO ASLI DIPUTAR DI PANEL PRATINJAU (permintaan pengguna:
# "berhasil kawan priview untuk frame judul video part dan frame videonya
# sudah ada semuanya di priview nya kawan, hanya saja videonya yang belum
# ada kawan,,,apakah bisa kamu buat juga agar videonya bisa di tampilkan
# dan di putar di priview itu kawan jadi aku bisa melihat semua tampilan
# video nya frame nya yang di gunakan untuk judul, part dan juga frame
# yang mengelilingi video"):
# (1) LivePreview — prop BARU `sumberVideo` (asset: url/name/width/height):
#     elemen <video> tersembunyi (loop, playsInline, muted bawaan) + frame
#     video yang sedang berjalan digambar ke kanvas dgn ctx.drawImage SEBELUM
#     tulisan judul/deskripsi/part & bingkai digambar DI ATASNYA (urutan
#     WYSIWYG = hasil export); kadro dihitung SAMA PERSIS dgn buildBatchClip
#     exporter.ts: normalizeEnhance(pl.enhance) + fillZoomFor saat 9:16 & fit
#     "fill" + framingLayout + panX/panY (overX/overY).
#     - PUTAR OTOMATIS bisu begitu video siap (kebijakan autoplay browser);
#     - tombol Putar/Jeda + tombol Suara (bisu/bunyi) + slider geser posisi
#       (currentTime) + durasi "mm:ss / mm:ss";
#     - loop rAF berjalan saat frame neon berputar ATAU video diputar;
#     - tanpa sumberVideo (Mode Pro / belum pilih video) = latar gelap lama.
# (2) SimpleMode langkah Teks — panel PRATINJAU VIDEO kini menerima
#     sumberVideo={selected[0] ?? videos[0]} (video terpilih utk export,
#     fallback video pertama) + keterangan diperbarui.
import io
import os
import sys

AKAR = sys.argv[1] if len(sys.argv) > 1 else "/tmp/nvwt"

def baca(p):
    return io.open(os.path.join(AKAR, p), encoding="utf-8").read()

def tulis(p, s):
    io.open(os.path.join(AKAR, p), "w", encoding="utf-8").write(s)

def ganti(s, lama, baru, nama, p):
    n = s.count(lama)
    assert n == 1, "anchor %s: %dx (harus 1) di %s" % (nama, n, p)
    return s.replace(lama, baru)

# ================= TextStyleSettings.tsx =================
P = "src/components/editor/panels/TextStyleSettings.tsx"
s = baca(P)

# (a) import react + ikon
s = ganti(s,
'import { useEffect, useRef } from "react";\nimport { ALargeSmall, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Frame, MoveVertical, MonitorPlay, RotateCcw } from "lucide-react";',
'import { useEffect, useRef, useState } from "react";\nimport { ALargeSmall, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Film, Frame, MoveVertical, MonitorPlay, Pause, Play, RotateCcw, Volume2, VolumeX } from "lucide-react";',
"import react+ikon", P)

# (b) import fmtTime
s = ganti(s,
'import { partLabel, TEXT_FONTS } from "@/lib/editor/constants";',
'import { fmtTime, partLabel, TEXT_FONTS } from "@/lib/editor/constants";',
"import fmtTime", P)

# (c) import normalizeEnhance
s = ganti(s,
'import { ensureAppFonts } from "@/lib/editor/fonts";\nimport { useEditor } from "@/lib/editor/store";',
'import { ensureAppFonts } from "@/lib/editor/fonts";\nimport { normalizeEnhance } from "@/lib/editor/playlistExport";\nimport { useEditor } from "@/lib/editor/store";',
"import normalizeEnhance", P)

# (d) import visual + tipe MediaAsset
s = ganti(s,
'import { TEXT_STYLE_DEFAULTS, posisiPartEfektif, saveTextStyle, type TextStyle } from "@/lib/editor/textStyle";\nimport { VIDEO_FRAMES, drawVideoFrame, ensureVideoFrame } from "@/lib/editor/videoFrames";\nimport { TitleFramePicker } from "@/components/editor/TitleFramePicker";\nimport type { Ratio } from "@/lib/editor/types";',
'import { TEXT_STYLE_DEFAULTS, posisiPartEfektif, saveTextStyle, type TextStyle } from "@/lib/editor/textStyle";\nimport { fillZoomFor, framingLayout } from "@/lib/editor/visual";\nimport { VIDEO_FRAMES, drawVideoFrame, ensureVideoFrame } from "@/lib/editor/videoFrames";\nimport { TitleFramePicker } from "@/components/editor/TitleFramePicker";\nimport type { MediaAsset, Ratio } from "@/lib/editor/types";',
"import visual+MediaAsset", P)

# (e) signature LivePreview + ref/state video
s = ganti(s,
'''/** pratinjau LANGSUNG: kanvas mini yang menggambar persis seperti hasil export */
export function LivePreview({ ratioOverride, ukuran }: { ratioOverride?: Ratio; ukuran?: "kecil" | "besar" }) {
  const texts = useEditor((s) => s.texts);
  const storeRatio = useEditor((s) => s.project.ratio);
  const ratio: Ratio = ratioOverride ?? storeRatio;
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let alive = true;
    const draw = (tSek: number) => {''',
'''/** pratinjau LANGSUNG: kanvas mini yang menggambar persis seperti hasil export.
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
    const draw = (tSek: number) => {''',
"signature+state", P)

# (f) latar: gambar VIDEO ASLI bila siap, selain itu gradasi gelap lama
s = ganti(s,
'''      const ctx = c.getContext("2d");
      if (!ctx) return;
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
      ctx.fill();''',
'''      const ctx = c.getContext("2d");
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
      }''',
"gambar video asli", P)

# (g) drawRef + loop rAF (neon ATAU video diputar) + deps + autoplay effect
s = ganti(s,
'''    void ensureAppFonts().then(() => draw(0));
    draw(0);
    // v1.2.24: tema PNG di-decode lalu digambar ulang sekali siap
    if (texts.videoFrame && texts.videoFrame !== "neon") {
      void ensureVideoFrame(texts.videoFrame).then(() => draw(0));
    }
    // v1.2.24: NEON BERPUTAR — pratinjau beranimasi (garis benar-benar berputar)
    let raf = 0;
    const t0 = performance.now();
    if (texts.videoFrame === "neon") {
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
  }, [texts, ratio]);''',
'''    // v1.2.28: draw tersimpan di ref — pemutar video (tombol geser posisi)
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
  }, [sumberVideo]);''',
"drawRef+loop+autoplay", P)

# (h) JSX: video tersembunyi + kontrol putar/jeda/suara/geser + keterangan
s = ganti(s,
'''  return (
    <div className="space-y-1">
      <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-emerald-300">
        <MonitorPlay className="h-3.5 w-3.5" /> PRATINJAU LANGSUNG (REALTIME)
      </div>
      <canvas
        ref={ref}
        className={`w-full rounded-md border border-emerald-400/25 bg-black ${ratio === "9:16" ? "mx-auto" : ""} ${ukuran === "besar" ? "max-w-[300px]" : "max-w-[190px]"}`}
        aria-label="Pratinjau langsung tulisan judul, deskripsi dan part"
      />
      <p className="text-[11px] leading-relaxed text-gray-500">
        Tampilan ini <b className="text-gray-400">persis sama</b> dengan di dalam video hasil Export &amp; Split — berubah seketika saat ukuran/posisi diubah. Frame video terpilih juga ikut tampil.
      </p>
    </div>
  );''',
'''  return (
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
  );''',
"JSX pemutar", P)

tulis(P, s)
print("TextStyleSettings.tsx OK")

# ================= SimpleMode.tsx =================
P2 = "src/components/editor/SimpleMode.tsx"
s2 = baca(P2)
s2 = ganti(s2,
'''                  <LivePreview ratioOverride={pl.ratio} ukuran="besar" />
                  <p className="text-[11px] leading-relaxed text-gray-500">Ikut rasio yang dipilih di langkah Atur — frame terpilih digambar persis seperti hasil export.</p>''',
'''                  {/* v1.2.28: video ASLI terpilih ikut diputar di pratinjau */}
                  <LivePreview ratioOverride={pl.ratio} ukuran="besar" sumberVideo={selected[0] ?? videos[0]} />
                  <p className="text-[11px] leading-relaxed text-gray-500">Ikut rasio yang dipilih di langkah Atur — video asli diputar &amp; frame terpilih digambar persis seperti hasil export.</p>''',
"SimpleMode sumberVideo", P2)
tulis(P2, s2)
print("SimpleMode.tsx OK")
print("PATCH v1.2.28 MASUK OK")
