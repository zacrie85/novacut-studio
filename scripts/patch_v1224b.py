# -*- coding: utf-8 -*-
# v1.2.24 (lanjutan) — hanya SimpleMode.tsx (TextStyleSettings sudah ter-patch
# oleh patch_v1224.py jalan ke-2 sebelum crash di tulis P2).
import io

P2 = "src/components/editor/SimpleMode.tsx"
s = io.open(P2, encoding="utf-8").read()

def ganti(s, lama, baru, nama):
    n = s.count(lama)
    assert n == 1, f"anchor {nama}: {n}x (harus 1)"
    return s.replace(lama, baru)

s = ganti(s, 'import { TextStyleSettings } from "./panels/TextStyleSettings";',
             'import { LivePreview, TextStyleSettings } from "./panels/TextStyleSettings";', "import")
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
              </div>''', "layout langkah 3")

io.open(P2, "w", encoding="utf-8").write(s)
print("SimpleMode.tsx ✓ — PATCH v1.2.24 LENGKAP")
