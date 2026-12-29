# NovaCut Studio v1.2.28 — VIDEO ASLI DIPUTAR DI PANEL PRATINJAU

## Permintaanmu, kawan — MENGERTI & JADI!

Sekarang panel **PRATINJAU VIDEO** di langkah "Teks" (Mode Sederhana) **benar-benar memutar video ASLImu** — bukan cuma latar gelap:

- 🎬 **Video asli tampil & diputar langsung di pratinjau** — frame video yang sedang berjalan digambar ke kanvas, lalu **tulisan judul, deskripsi & part ditambah semua bingkai** (bingkai judul, bingkai part/episode, frame video yang mengelilingi) **digambar DI ATAS video** — persis seperti hasil Export & Split
- ▶️ **Putar otomatis (bisu)** begitu video siap + tombol **Putar/Jeda**, tombol **Suara** (bisu/bunyi), dan **slider geser posisi** lengkap dengan durasi `mm:ss / mm:ss` — kamu bisa menggeser ke bagian mana pun untuk melihat tampilannya
- 🖼️ **Kadro persis hasil export**: ikut rasio terpilih (9:16/16:9), mode **Isi penuh / Video utuh**, zoom & geser dari menu "Zoom & Posisi Video Utuh" — semua dihitung dengan kode yang sama dengan mesin export (WYSIWYG)
- 🔁 **Neon berputar tetap beranimasi** di atas video yang sedang diputar; ketebalan garisnya langsung terlihat di video
- 📹 Video yang dipakai = **video pertama yang kamu pilih untuk export** (fallback: video pertama di daftar); namanya ditampilkan di bawah kanvas
- 🧊 Mode Pro tak berubah: pratinjau kecil di menu Teks tetap memakai latar gelap (tanpa video)

## WYSIWYG tetap terjamin

Kadro video dihitung dengan **framingLayout + fillZoomFor + normalizeEnhance** — fungsi yang **sama persis** dengan `buildBatchClip` di mesin export. Urutan menggambar juga sama: video → tulisan judul/deskripsi/part → bingkai video teratas. Yang kamu lihat di pratinjau = persis hasil video.

## Uji

- `uji_pratinjau_video.js` BARU: **55 aserti** — prop sumberVideo, elemen `<video>` tersembunyi + 7 event pemutar, kadro WYSIWYG (normalizeEnhance/fillZoomFor/framingLayout/pan), urutan gambar video→tulisan→bingkai, loop rAF neon/videoputar, autoplay bisu, 4 kontrol (putar/jeda/suara/geser) + durasi, SimpleMode meneruskan video terpilih, Mode Pro tak berubah, + simulasi geometri kadro (fill 3.16x cover penuh, fit utuh, pan tepi pas) ✓
- **SEMUA 22 suite exit=0** ✓; tsc: 5 error lama covers.ts persis sama (0 baru) ✓; eslint bersih ✓; DESKTOP=1 next build hijau ✓

## Instalasi

Unduh di *Assets* (`NOVACUT-Studio-Setup-1.2.28.exe` / Portable). Sekarang kamu bisa melihat video aslimu berjalan bersama semua frame-nya di pratinjau, kawan! 🎬
