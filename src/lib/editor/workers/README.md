# src/lib/editor/workers/ — rendering di Web Worker (Tahap 4)

- `renderWorker.ts` — seluruh gambar Title Frame & Cover Frame dipindah ke
  OffscreenCanvas dalam Worker (logika covers.ts 1.926 + titleFrames.ts 1.877),
  agar UI utama (SimpleMode/EditorShell) tidak pernah lag saat antrean jalan.
  Font lokal public/fonts dimuat via fetch → FontFace di dalam worker.
