# NovaCut Studio v1.1.5 — Gambar di Timeline Kini Bisa Diperkecil (Bukan Hanya Diperbesar)

## Keluhan pengguna
"Pada mode pro, gambar yang aku masukan ke timeline tidak bisa di perkecil hanya bisa di perbesar, itu kenapa ya?"

## Akar masalah
Zoom klip dijepit ke minimal **1.00x** di **tiga lapis sekaligus** (warisan desain video — 1.00x = ukuran asli):
1. **Mesin render** `visual.ts` — `framingLayout` menjepit `z = Math.max(1, ...)`;
2. **Store** `store.ts` — `setClipZoom` menjepit `Math.max(1, ...)`;
3. **UI** `FramingControls` — slider `min={1}` + tombol Perkecil mati saat `zoom ≤ 1`.

Untuk video itu masuk akal (memperkecil di bawah ukuran asli hanya memperbesar bar hitam), tapi untuk **gambar** jelas salah sasaran: gambar sering justru perlu diperkecil (logo/watermark, overlay foto, slide kecil di atas video). Bonus bug: karena `overX/overY = max(0, (dw−w)/2)`, gambar yang diperkecil pun **tidak bisa digeser** (drag mati saat ruang geser 0).

## Perbaikan
- **Konstanta baru** `ZOOM_GAMBAR_MIN = 0.2` di `visual.ts` — gambar boleh sampai **0.20x** (seperlima ukuran asli); **video tetap ≥ 1.00x** (perilaku lama 100% utuh).
- `framingLayout` menerima parameter `minZoom` (bawaan 1) — mesin render memanggil dengan `clip.kind === "image" ? ZOOM_GAMBAR_MIN : 1`.
- `setClipZoom` menjepit dinamis per jenis klip; slider & tombol Perkecil memakai `zMin` yang sama — slider gambar kini turun sampai 0.20x.
- **Geser bebas untuk gambar kecil**: `overX/overY = |dw−w|/2` — untuk zoom ≥ 1 nilainya **persis sama** seperti dulu (regresi nol), untuk zoom < 1 kini > 0 sehingga gambar yang diperkecil bisa diseret di pratinjau / d-pad sampai tepi frame — dan matematika `dx = tengah + panX·overX` menjamin gambar **tidak pernah keluar frame**.
- Hint UI: saat gambar diperkecil tampil "Gambar diperkecil 0.50x — dipasang di tengah frame; seret di pratinjau / d-pad untuk memindahkan posisinya."

## Uji
- Suite baru `uji_zoom_gambar.js` — **22 asersi**: konstanta; matematika perkecil 0.50x (540×960, over 270/480); pan ±1 tepat menyentuh tepi frame; **regresi zoom ≥ 1 persis nilai lama** (overX=(dw−w)/2, video 0.05 tetap dijepit ke 1.00x, clamp atas 5x, fillZoomFor 3.16x); statis 3 lapis pengunci dinamis; pendaftaran suite di release.mjs; simulasi slider 1.00→0.50 + geser 60% tetap di dalam frame.
- `uji_ai_track.js` diperbarui 1 asersi (pemanggilan framingLayout baru) — tetap 56 ✓. Total **9 suite** lulus; tsc 0 error baru; eslint bersih; DESKTOP=1 build hijau.

## Instalasi
Unduh installer di *Assets* (`NOVACUT-Studio-Setup-1.1.5.exe` / Portable).

## Catatan
Tahap 3 (auto-upload: safeStorage, chunked resumable, YouTube/TikTok/Instagram/Webhook) & Tahap 4 (UploadPanel + metadata/hashtag) menyusul.
