# NovaCut Studio v1.2.23 — PRATINJAU VISUAL FRAME VIDEO

## Laporanmu, kawan — DIPERBAIKI!

Frame sudah ada di menu 3 teks, tapi tombolnya cuma tulisan. Sekarang **setiap pilihan frame menampilkan GAMBAR PRATINJAU**:

- 🖼️ **9 frame tema** (batik, dangdut, horor, pesta, festival, hollywood, drama, movie, sinema) → thumbnail menampilkan **PNG aslinya** di atas latar ala adegan video — persis seperti hasilnya nanti
- 🌈 **Neon Berputar** → thumbnail-nya **BERANIMASI** — garis neon benar-benar berputar terus di dalam tombolnya, dan **ketebalan garisnya ikut slider** (geser slider → gambar langsung menebal/menipis!)
- **WYSIWYG**: thumbnail digambar dengan kode penggambar yang SAMA PERSIS dengan mesin export — apa yang kamu lihat di tombol = yang jadi di video

## Bonus

- Klik pilihan tema → PNG langsung ter-decode → **pratinjau utama video pun langsung menampilkan frame** tanpa jeda
- Tombol kini 2–3 kolom (gambar di atas, label di bawah) — rapi di layar kecil maupun besar

## Aman

- Pratinjau live (LivePreview), slider ketebalan 2–60 px, persistensi setelan, jalur export satu jalur (WYSIWYG), perawatan cache "Frame Video" — semua tetap utuh
- Nama file 300 huruf, template Mivo terkunci, fitur lama tak tersentuh

## Uji

- `uji_frame_sederhana.js`: **81 aserti** — +5 aserti baru: komponen FrameVideoThumb, thumbnail neon memakai renderer export yang sama (WYSIWYG), animasi rAF (berputar), setiap tombol menampilkan `<FrameVideoThumb>` dengan tebal ikut slider, klik langsung decode PNG.
- **SEMUA 20 suite exit=0** ✓; tsc: 5 error lama covers.ts persis sama (0 baru) ✓; eslint bersih ✓; build desktop hijau ✓.

## Instalasi

Unduh di *Assets* (`NOVACUT-Studio-Setup-1.2.23.exe` / Portable). Sekarang kamu bisa LIHAT frame-nya sebelum dipakai, kawan! 🎨
