# NovaCut Studio v1.1.6 — Lebar & Tinggi Gambar Bisa Diatur Terpisah (Stretch Manual)

## Keluhan pengguna
"Berhasil, gambarnya bisa dikecilkan, akan tetapi masih terlalu besar. Bisakah kamu tambahkan pengaturan agar gambar yang dimasukan bisa dilebarkan, dipendekkan, atau ditinggikan secara manual untuk lebar dan panjangnya?"

## Solusi
Panel **ZOOM & GESER** klip gambar di timeline (Mode Pro) kini punya dua slider baru — **LEBAR** dan **TINGGI** (10% – 500%, langkah 5%):

- **100% = mengikuti zoom** — bawaan, perilaku lama utuh.
- **Lebar & tinggi bebas diatur sendiri**: lebarkan (mis. 200%), dipendekkan (10%), ditinggikan — bentuk gambar bisa distretch bebas (logo strip, banner, overlay miring).
- Khusus **klip gambar**; klip video tidak berubah (zoom seragam 1.00x–5x tetap).
- **RESET** kini juga mengembalikan lebar & tinggi ke 100%.
- **Seret di pratinjau / d-pad tetap bekerja** pada gambar yang sudah distretch — ruang geser mengikuti ukuran render nyata, gambar tak pernah keluar frame.

## Detail teknis
- `Clip.scaleW / scaleH` (opsional, bawaan 1 — aman proyek lama).
- `framingLayout(sw, sh, w, h, zoom, minZoom, scaleW, scaleH)` — semua clamp (zoom 0.2–5 gambar / 1–5 video, stretch 0.1–5) di **satu tempat**; `overX/overY = |dw−w|/2` otomatis mengikuti ukuran hasil stretch.
- Mesin render (`engine.ts`) & **drag pratinjau** (`Preview.tsx`) memakai fungsi yang sama — dan drag pratinjau kini ikut memperhitungkan `minZoom` + stretch (memperbaiki sensitivitas geser gambar kecil dari v1.1.5).
- `store.setClipScale(id, "w"|"h", nilai)` — aksi baru; `resetClipFraming` mereset semuanya (zoom, pan, stretch, kurva AI).

## Uji
- `uji_zoom_gambar.js` bertambah **14 asersi → total 36**: LEBAR 200% (lebar dobel, tinggi tetap), TINGGI 10% (strip pendek 1080×192), TINGGI 200% (tinggi penuh), clamp stretch 0.1–5, **tanpa stretch = persis v1.1.5**, stretch 80%/120% + pan penuh tetap di dalam frame, statis 6 lapis (tipe, engine, store, UI slider LEBAR/TINGGI, drag pratinjau).
- `uji_ai_track.js` disesuaikan 1 asersi (signature framingLayout) — tetap 56 ✓. Total **9 suite** lulus; tsc 0 error baru; eslint bersih; DESKTOP=1 build hijau.

## Instalasi
Unduh installer di *Assets* (`NOVACUT-Studio-Setup-1.1.6.exe` / Portable).

## Catatan
Tahap 3 (auto-upload: safeStorage, chunked resumable, YouTube/TikTok/Instagram/Webhook) & Tahap 4 (UploadPanel + metadata/hashtag) menyusul.
