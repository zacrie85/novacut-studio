# NovaCut Studio v1.1.4 — AI SMART TRACK Kini Selalu Tampil di Mode Sederhana

## Keluhan pengguna
"AI SMART TRACK → pilih fokus 'Pembicara aktif' / 'Split 2 wajah' dan Panel Garis Waktu (ZOOM & GESER) tidak tampil pada mode sederhana."

## Akar masalah
Di langkah "Atur" mode sederhana, panel ZOOM & POSISI (yang memuat tombol AI SMART TRACK) hanya dirender bila **rasio 9:16** DAN **cara pas "Video utuh"** — syarat warisan v1.0.20 (zoom hanya relevan untuk video utuh vertikal). Pengguna dengan rasio 16:9 atau "Isi penuh" tidak pernah melihat tombol AI. Padahal AI Smart Track bekerja **independen** dari zoom/geser manual (kurva per frame menggantikan crop statis di mesin ekspor), jadi syarat itu salah sasaran.

## Perbaikan
- **Seksi AI mandiri**: `PlaylistAiTrackControls` (komponen baru di FramingControls.tsx) — tombol **AI SMART TRACK** + kebijakan **Pembicara aktif** / **Split 2 wajah** + status — kini dipasang **langsung di seksi "Rasio & Layar"** `PlaylistSettingsForm` **tanpa syarat apa pun** (16:9 / 9:16, isi penuh / video utuh, semua tampil).
- **Tidak dobel**: `PlaylistFramingControls` kembali zoom-only murni — bila panel ZOOM & POSISI muncul (9:16 + video utuh), tombol AI tidak ikut terduplikasi di dalamnya.
- **Bonus konsistensi**: karena `PlaylistExportPanel` (Mode Pro) juga memakai `PlaylistSettingsForm`, seksi AI yang sama kini tampil rapi di Mode Pro — satu sumber kebenaran.
- **Kotak info langkah 2** (mode sederhana) kini menjelaskan: kamera virtual mengikuti wajah/subjek via AI SMART TRACK di seksi Rasio & Layar; garis waktu (ZOOM & GESER per klip, tombol AI per klip) memang **khusus Mode Pro** — sekarang tertulis jelas di info box.

## Uji
- `uji_ai_track.js` bertambah 6 asersi (total **56**): komponen mandiri diekspor; dipasang **tepat sekali** di form setelan; **tidak terbungkus** syarat 9:16+fit; PlaylistFramingControls zoom-only; kotak info menyebut AI SMART TRACK; toggle tetap menulis setelan tersimpan.
- 8 suite regresi lulus; tsc 0 error baru (baseline covers.ts tak berubah); eslint bersih; DESKTOP=1 next build hijau.

## Instalasi
Unduh installer di *Assets* (`NOVACUT-Studio-Setup-1.1.4.exe` / Portable).

## Catatan
Tahap 3 (auto-upload: safeStorage, chunked resumable, YouTube/TikTok/Instagram/Webhook) & Tahap 4 (UploadPanel + metadata/hashtag) menyusul.
