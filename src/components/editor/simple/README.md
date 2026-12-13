# src/components/editor/simple/ — pecahan SimpleMode.tsx (Tahap 4)

SimpleMode.tsx (821 baris) dipecah jadi komponen kecil (< 400 baris):

- `MediaDropzone.tsx`     — area jatuhkan video + daftar antrean media
- `SplitConfigPanel.tsx`  — mode export, durasi/jumlah part, gerbang video
- `OverlayStylePanel.tsx` — judul part, cover, watermark, subtitle, rasio
- `BatchQueuePanel.tsx`   — progres per video, tombol lewati/stop, hasil

SimpleMode.tsx tinggal orkestrator tipis (state + navigasi langkah).
