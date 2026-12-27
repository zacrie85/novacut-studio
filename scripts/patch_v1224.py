# -*- coding: utf-8 -*-
# v1.2.24 — PRATINJAU VIDEO DI RUANG SAMPING (permintaan pengguna: "buatkan
# priview video sesuai dengan ratio yang di pilih dan tampilkan priview frame
# yang di pilih di atas videonya... dikiri kanan ada ruang kosong buat di sana
# untuk priview ratio video yang di pilih dan frame yang akan di gunakan"):
# (1) LivePreview kini MENGGAMBAR FRAME TERPILIH di atas video & tulisan —
#     urutan SAMA dgn composeFrame (WYSIWYG); NEON BERANIMASI (rAF); tema PNG
#     di-decode lalu digambar ulang sekali siap.
# (2) LivePreview diekspor + prop ukuran "besar" (320×568 utk 9:16 / 568×320).
# (3) SimpleMode langkah 3: layout 2 kolom — form kiri + PANEL PRATINJAU
#     STICKY di ruang samping kanan (rasio pl.ratio, judul "PRATINJAU VIDEO
#     (RASIO & FRAME)"); pratinjau kecil dalam form disembunyikan (tak dobel);
#     di layar sempit panel pratinjau pindah ke ATAS (order-first).
import io

def baca(p): return io.open(p, encoding="utf-8").read()
def tulis(p, s): io.open(p, "w", encoding="utf-8").write(s)
def ganti(s, lama, baru, nama, p):
    n = s.count(lama)
    assert n == 1, f"anchor {nama}: {n}x (harus 1) di {p}"
    return s.replace(lama, baru)

P = "src/components/editor/panels/TextStyleSettings.tsx"
s = baca(P)

# (a) LivePreview diekspor + prop ukuran
s = ganti(s, 'function LivePreview({ ratioOverride }: { ratioOverride?: Ratio }) {',
             'export function LivePreview({ ratioOverride, ukuran }: { ratioOverride?: Ratio; ukuran?: "kecil" | "besar" }) {', "signature LivePreview", P)

# (b) ukuran kanvas: besar utk panel samping
s = ganti(s, '''      const w = ratio === "9:16" ? 288 : 512;
      const h = ratio === "9:16" ? 512 : 288;''', '''      // v1.2.24: ukuran "besar" utk panel pratinjau samping Mode Sederhana
      const besar = ukuran === "besar";
      const w = ratio === "9:16" ? (besar ? 320 : 288) : (besar ? 568 : 512);
      const h = ratio === "9:16" ? (besar ? 568 : 512) : (besar ? 320 : 288);''', "ukuran", P)

# (c) FRAME TERPILIH digambar di atas video & tulisan + animasi + decode
s = ganti(s, '''          10,
          0,
          12
        );
      }
    };
    void ensureAppFonts().then(draw);
    draw();
    return () => {
      alive = false;
    };
  }, [texts, ratio]);''', '''          10,
          0,
          12
        );
      }
      // v1.2.24: FRAME VIDEO terpilih digambar di atas video & tulisan — urutan
      // SAMA dgn composeFrame (WYSIWYG); neon berputar mengikuti waktu tSek
      if (texts.videoFrame) drawVideoFrame(ctx, w, h, texts.videoFrame, texts.videoFrameTebal, tSek);
    };
    void ensureAppFonts().then(() => draw(0));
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
  }, [texts, ratio]);''', "draw frame + animasi", P)

# (d) kanvas: batas lebar ikut ukuran
s = ganti(s, '        className={`w-full rounded-md border border-emerald-400/25 bg-black ${ratio === "9:16" ? "mx-auto max-w-[190px]" : ""}`}',
             '        className={`w-full rounded-md border border-emerald-400/25 bg-black ${ratio === "9:16" ? "mx-auto" : ""} ${ukuran === "besar" ? "max-w-[300px]" : "max-w-[190px]"}`}', "kelas kanvas", P)

# (e) keterangan: frame ikut tampil
s = ganti(s, 'Tampilan ini <b className="text-gray-400">persis sama</b> dengan di dalam video hasil Export &amp; Split — berubah seketika saat ukuran/posisi diubah.',
             'Tampilan ini <b className="text-gray-400">persis sama</b> dengan di dalam video hasil Export &amp; Split — berubah seketika saat ukuran/posisi diubah. Frame video terpilih juga ikut tampil.', "keterangan", P)

# (f) TextStyleSettings: prop sembunyikanPratinjau (panel samping SimpleMode)
s = ganti(s, 'export function TextStyleSettings({ ratioOverride }: { ratioOverride?: Ratio }) {',
             'export function TextStyleSettings({ ratioOverride, sembunyikanPratinjau }: { ratioOverride?: Ratio; sembunyikanPratinjau?: boolean }) {', "signature utama", P)
s = ganti(s, '      <LivePreview ratioOverride={ratioOverride} />',
             '      {!sembunyikanPratinjau && <LivePreview ratioOverride={ratioOverride} />}', "render dalam form", P)

tulis(P, s); print("TextStyleSettings.tsx ✓")

# ================= SimpleMode.tsx =================
P2 = "src/components/editor/SimpleMode.tsx"
s = baca(P2)
s = ganti(s, 'import { TextStyleSettings } from "./panels/TextStyleSettings";',
             'import { LivePreview, TextStyleSettings } from "./panels/TextStyleSettings";', "import", P2)
s = ganti(s, '              <TextStyleSettings ratioOverride={pl.ratio} />',
'''              {/* v1.2.24: pratinjau VIDEO di ruang samping — rasio terpilih +
                  frame terpilih digambar di atasnya (WYSIWYG, neon beranimasi);
                  pratinjau kecil di dalam form disembunyikan agar tak dobel */}
              <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
                <div className="min-w-0 flex-1">
                  <TextStyleSettings ratioOverride={pl.ratio} sembunyikanPratinjau />
                </div>
                <div className="order-first space-y-1 rounded-lg border border-emerald-500/25 bg-emerald-500/[0.05] p-2 lg:order-none lg:sticky lg:top-3 lg:w-[280px] lg:shrink-0">
                  <div className="text-[11px] font-semibold tracking-wider text-emerald-300">PRATINJAU VIDEO (RASIO &amp; FRAME)</div>
                  <LivePreview ratioOverride={pl.ratio} ukuran="besar" />
                  <p className="text-[11px] leading-relaxed text-gray-500">Ikut rasio yang dipilih di langkah Atur — frame terpilih digambar persis seperti hasil export.</p>
                </div>
              </div>''', "layout langkah 3", P2)
tulis(P2, s); print("SimpleMode.tsx ✓")
print("PATCH v1.2.24 MASUK ✓")
