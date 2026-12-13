# src/lib/editor/export/ — Unified Export Engine (Tahap 3)

Menggabungkan exporter.ts (2.345) + fastExport.ts (990) + turboExport.ts (682)
menjadi mesin ekspor terpadu, tiap file < 400 baris. Smart Routing:

1. `streamCopy.ts`   — remux tanpa re-encode (padanan `-c copy`): hanya dipakai
   bila split murni tanpa filter/rasio/teks/cover; instant & lossless.
2. `hwEncoder.ts`    — deteksi & prioritas hardware VideoEncoder (padanan nvenc/
   qsv/amf/videotoolbox via VideoEncoder.isConfigSupported + hint platform),
   fallback mulus ke software encoder (padanan libx264 veryfast — OpenH264
   bawaan Chromium). Normalisasi CFR + bitrate cap dinamis di sini.
3. `webcodecsPipeline.ts` — pipeline overlay kompleks (judul/cover/subtitle/
   watermark) paralel; semua VideoFrame/AudioData/ImageBitmap di-.close()
   di try…finally; watchdog part macet; hapus temp part segera selesai.
4. `index.ts`        — Smart Router + worker pool 2–4 part paralel.

CATATAN ARSITEKTUR: aplikasi tidak memakai binary FFmpeg; mesin = WebCodecs
(VideoEncoder/AudioEncoder/VideoDecoder) + mp4-muxer/webm-muxer (WASM).
