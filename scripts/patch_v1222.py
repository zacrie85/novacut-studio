# -*- coding: utf-8 -*-
# v1.2.22 — FRAME VIDEO: neon berputar (tebal manual) + 9 frame transparan
# bertema. Integrasi: types.ts, textStyle.ts (persist), engine.ts (satu jalur
# composeFrame), exporter.ts (pre-decode 2 situs), perawatan.ts (cache bersih),
# TextStyleSettings.tsx (menu FRAME VIDEO di langkah "Teks" mode sederhana).
import io

def baca(p): return io.open(p, encoding="utf-8").read()
def tulis(p, s): io.open(p, "w", encoding="utf-8").write(s)
def ganti(s, lama, baru, nama, p):
    n = s.count(lama)
    assert n == 1, f"anchor {nama}: {n}x (harus 1) di {p}"
    return s.replace(lama, baru)

# ============ 1) types.ts — field TextsConfig ============
p = "src/lib/editor/types.ts"
s = baca(p)
s = ganti(s, '''  /** v1.0.25: skala TINGGI bingkai part (0.6–2.5; 1 = otomatis ikut tulisan) */
  partFrameH?: number;
}''', '''  /** v1.0.25: skala TINGGI bingkai part (0.6–2.5; 1 = otomatis ikut tulisan) */
  partFrameH?: number;
  /** v1.2.22: FRAME VIDEO mengelilingi video — "neon" (garis neon berputar,
   * ketebalan diatur videoFrameTebal) atau frame transparan bertema: batik,
   * dangdut, horor, pesta, festival, hollywood, drama, movie, sinema
   * (lihat videoFrames.ts). "" / tidak ada = tanpa frame. HANYA garis &
   * dekorasi — tanpa tulisan. */
  videoFrame?: string;
  /** v1.2.22: ketebalan garis frame NEON dalam px (2–60; bawaan 10) */
  videoFrameTebal?: number;
}''', "types", p)
tulis(p, s); print("types.ts ✓")

# ============ 2) textStyle.ts — persist (defaults + load) ============
p = "src/lib/editor/textStyle.ts"
s = baca(p)
s = ganti(s, 'import { saneFrameScale, saneTitleFrame } from "./titleFrames";',
             'import { saneFrameScale, saneTitleFrame } from "./titleFrames";\nimport { saneTebalNeon, saneVideoFrame } from "./videoFrames";', "import", p)
s = ganti(s, '''  /** v1.0.25: skala tinggi bingkai part (1 = otomatis ikut tinggi tulisan) */
  partFrameH: 1,
};''', '''  /** v1.0.25: skala tinggi bingkai part (1 = otomatis ikut tinggi tulisan) */
  partFrameH: 1,
  /** v1.2.22: frame video mengelilingi video — "neon" (garis berputar, tebal
   * manual) atau frame transparan bertema (batik/dangdut/horor/pesta/festival/
   * hollywood/drama/movie/sinema). "" = tanpa frame. */
  videoFrame: "",
  /** v1.2.22: ketebalan garis frame NEON dalam px (2–60; bawaan 10) */
  videoFrameTebal: 10,
};''', "defaults", p)
s = ganti(s, '''      partFrameH: saneFrameScale(parsed.partFrameH),
    };''', '''      partFrameH: saneFrameScale(parsed.partFrameH),
      // v1.2.22: frame video — setelan lama tanpa field ini otomatis tanpa frame
      videoFrame: saneVideoFrame(parsed.videoFrame),
      videoFrameTebal: saneTebalNeon(parsed.videoFrameTebal),
    };''', "load", p)
tulis(p, s); print("textStyle.ts ✓")

# ============ 3) engine.ts — satu jalur composeFrame ============
p = "src/lib/editor/engine.ts"
s = baca(p)
s = ganti(s, 'import { drawWatermark } from "./watermark";',
             'import { drawWatermark } from "./watermark";\nimport { drawVideoFrame } from "./videoFrames";', "import", p)
s = ganti(s, '    // v1.0.25 WATERMARK', '''    // v1.2.22: FRAME VIDEO — garis neon berputar (ketebalan manual) / frame
    // transparan bertema mengelilingi video. Satu jalur pratinjau + kilat +
    // Turbo (WYSIWYG) — pola WATERMARK; PNG tema dari cache (decode di awal
    // export & saat menu dipakai), neon digambar langsung per-frame (animasi).
    if (st.texts.videoFrame) drawVideoFrame(ctx, w, h, st.texts.videoFrame, st.texts.videoFrameTebal, tt);

    // v1.0.25 WATERMARK''', "draw", p)
tulis(p, s); print("engine.ts ✓")

# ============ 4) exporter.ts — pre-decode 2 situs + import ============
p = "src/lib/editor/exporter.ts"
s = baca(p)
lines = s.split("\n")
idxs = [i for i, l in enumerate(lines) if 'from "./watermark"' in l]
assert len(idxs) == 1, f"import watermark: {len(idxs)}x (harus 1)"
lines.insert(idxs[0] + 1, 'import { ensureVideoFrame } from "./videoFrames";')
s = "\n".join(lines)
s = ganti(s, '    if (st0.playlistExport.wmOn && st0.playlistExport.wmSrc) await ensureWatermark(st0.playlistExport.wmSrc);',
             '''    if (st0.playlistExport.wmOn && st0.playlistExport.wmSrc) await ensureWatermark(st0.playlistExport.wmSrc);
    // v1.2.22: decode PNG frame video tema sebelum render (satu jalur composeFrame)
    if (st0.texts.videoFrame) await ensureVideoFrame(st0.texts.videoFrame);''', "predecode 1", p)
s = ganti(s, '    if (pl.wmOn && pl.wmSrc) await ensureWatermark(pl.wmSrc);',
             '''    if (pl.wmOn && pl.wmSrc) await ensureWatermark(pl.wmSrc);
    // v1.2.22: decode PNG frame video tema sebelum render paralel
    if (s.texts.videoFrame) await ensureVideoFrame(s.texts.videoFrame);''', "predecode 2", p)
tulis(p, s); print("exporter.ts ✓")

# ============ 5) perawatan.ts — entri bersih-bersih cache ============
p = "src/lib/editor/perawatan.ts"
s = baca(p)
s = ganti(s, 'import { bersihkanWatermark } from "./watermark";',
             'import { bersihkanWatermark } from "./watermark";\nimport { bersihkanVideoFrame } from "./videoFrames";', "import", p)
s = ganti(s, '''    jalankan: async () => bersihkanWatermark(),
  },''', '''    jalankan: async () => bersihkanWatermark(),
  },
  {
    id: "frame-video",
    label: "Frame Video",
    deskripsi: "PNG frame transparan bertema yang ter-decode",
    jalankan: async () => bersihkanVideoFrame(),
  },''', "entri", p)
tulis(p, s); print("perawatan.ts ✓")

# ============ 6) TextStyleSettings.tsx — menu FRAME VIDEO ============
p = "src/components/editor/panels/TextStyleSettings.tsx"
s = baca(p)
s = ganti(s, 'import { TEXT_STYLE_DEFAULTS, posisiPartEfektif, saveTextStyle, type TextStyle } from "@/lib/editor/textStyle";',
             'import { TEXT_STYLE_DEFAULTS, posisiPartEfektif, saveTextStyle, type TextStyle } from "@/lib/editor/textStyle";\nimport { VIDEO_FRAMES } from "@/lib/editor/videoFrames";', "import", p)
s = ganti(s, '  const partFrameH = typeof texts.partFrameH === "number" ? texts.partFrameH : 1;',
             '''  const partFrameH = typeof texts.partFrameH === "number" ? texts.partFrameH : 1;
  // v1.2.22: FRAME VIDEO — neon berputar (tebal garis manual) / frame transparan bertema
  const videoFrame = texts.videoFrame || "";
  const tebalNeon = typeof texts.videoFrameTebal === "number" ? texts.videoFrameTebal : 10;''', "konstanta", p)
s = ganti(s, '      partFrameH: typeof t.partFrameH === "number" ? t.partFrameH : 1,',
             '''      partFrameH: typeof t.partFrameH === "number" ? t.partFrameH : 1,
      // v1.2.22: frame video (neon berputar / frame transparan bertema)
      videoFrame: t.videoFrame ?? "",
      videoFrameTebal: typeof t.videoFrameTebal === "number" ? t.videoFrameTebal : 10,''', "persist", p)
s = ganti(s, '''      <p className="text-[11px] leading-relaxed text-gray-400">
        ✓ Ukuran &amp; posisi dalam % layar — diingat otomatis untuk export berikutnya juga.
      </p>''', '''      {/* ===== v1.2.22: FRAME VIDEO — NEON BERPUTAR & FRAME TRANSPARAN BERTEMA ===== */}
      <div className="space-y-2 rounded-md border border-fuchsia-500/25 bg-fuchsia-500/[0.06] p-2">
        <div className="text-[11px] font-semibold tracking-wider text-fuchsia-300">FRAME VIDEO (MENGELILINGI VIDEO)</div>
        <p className="text-[10px] leading-snug text-gray-400">Hanya garis &amp; dekorasi — tanpa tulisan apa pun. Neon berputar: ketebalan garisnya diatur manual.</p>
        <div className="grid grid-cols-3 gap-1.5">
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
      </p>''', "seksi", p)
tulis(p, s); print("TextStyleSettings.tsx ✓")

print("SEMUA PATCH v1.2.22 MASUK ✓")
