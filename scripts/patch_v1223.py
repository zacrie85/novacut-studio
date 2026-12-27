# -*- coding: utf-8 -*-
# v1.2.23 — PRATINJAU VISUAL FRAME VIDEO (laporan pengguna: frame sudah ada di
# menu 3 teks tapi TIDAK ADA PRATINJAU). Komponen FrameVideoThumb: mini kanvas
# per pilihan — digambar dgn drawVideoFrame/ensureVideoFrame yang SAMA PERSIS
# dgn hasil export (WYSIWYG). Neon BERANIMASI berputar (requestAnimationFrame,
# ketebalan ikut setelan slider); frame tema menampilkan PNG aslinya di atas
# latar ala adegan video. Tombol grid kini menampilkan gambar + label.
import io

def baca(p): return io.open(p, encoding="utf-8").read()
def tulis(p, s): io.open(p, "w", encoding="utf-8").write(s)
def ganti(s, lama, baru, nama, p):
    n = s.count(lama)
    assert n == 1, f"anchor {nama}: {n}x (harus 1) di {p}"
    return s.replace(lama, baru)

p = "src/components/editor/panels/TextStyleSettings.tsx"
s = baca(p)

# (1) import: tambah drawVideoFrame & ensureVideoFrame
s = ganti(s, 'import { VIDEO_FRAMES } from "@/lib/editor/videoFrames";',
             'import { VIDEO_FRAMES, drawVideoFrame, ensureVideoFrame } from "@/lib/editor/videoFrames";', "import", p)

# (2) komponen pratinjau mini — sebelum TextStyleSettings
s = ganti(s, 'export function TextStyleSettings({ ratioOverride }: { ratioOverride?: Ratio }) {',
'''/** v1.2.23: pratinjau mini frame video — digambar dgn drawVideoFrame yang SAMA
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

export function TextStyleSettings({ ratioOverride }: { ratioOverride?: Ratio }) {''', "komponen", p)

# (3) grid tombol → gambar pratinjau + label; klik juga memicu decode PNG
s = ganti(s, '''        <div className="grid grid-cols-3 gap-1.5">
          {VIDEO_FRAMES.map((f) => (
            <button
              key={f.id || "tanpa"}
              type="button"
              onClick={() => { st.setTexts({ videoFrame: f.id }); persistStyle({ videoFrame: f.id }); }}
              className={`rounded-md border px-2 py-1.5 text-[11px] font-semibold transition ${videoFrame === f.id ? "border-fuchsia-400/70 bg-fuchsia-400/15 text-fuchsia-200" : "border-white/10 bg-white/[0.03] text-gray-400 hover:border-white/25"}`}
              aria-label={`Frame video ${f.label}`}
              title={f.label}
            >
              {f.label}
            </button>
          ))}
        </div>''', '''        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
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
        </div>''', "grid", p)

tulis(p, s)
print("TextStyleSettings.tsx v1.2.23 ✓ (pratinjau visual frame)")
