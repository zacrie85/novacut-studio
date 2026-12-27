# NovaCut Studio v1.2.24 — PRATINJAU VIDEO DI RUANG SAMPING (Rasio + Frame)

## Permintaanmu, kawan — MENGERTI & JADI!

Sekarang langkah "Teks" punya **panel PRATINJAU VIDEO** di **ruang kosong samping kanan**:

- 🎬 **Kanvas video sesuai RASIO yang kamu pilih** di langkah "Atur" (9:16 atau 16:9) — ukuran besar (320px), bukan thumbnail kecil
- 🖼️ **Frame terpilih DIGAMBAR DI ATAS videonya** — persis seperti hasil export:
  - **Neon Berputar** → garis neon benar-benar BERPUTAR mengelilingi video di pratinjau (beranimasi realtime!), ketebalannya ikut slider
  - **9 frame tema** (batik, dangdut, horor, dst.) → langsung tampil mengelilingi video
  - Judul, deskripsi & part juga ikut tampil — satu pratinjau lengkap
- 📌 Panel **menempel (sticky)** — tetap terlihat walau kamu menggulir form teks ke bawah
- 📱 Di layar sempit, panel pindah ke **atas** form supaya tetap terlihat
- Pratinjau kecil di dalam form disembunyikan di Mode Sederhana — tidak dobel

## WYSIWYG tetap terjamin

Pratinjau menggambar frame dengan kode yang **SAMA PERSIS** dengan mesin export (urutan gambar sama dengan composeFrame) — yang kamu lihat di panel = persis hasil video.

## Uji

- `uji_frame_sederhana.js`: **92 aserti** — +11 aserti baru: LivePreview diekspor, frame terpilih digambar di atas video & tulisan (urutan WYSIWYG), waktu diteruskan ke penggambar (neon beranimasi rAF), ukuran besar 320px, prop sembunyikan-pratinjau, SimpleMode memakai LivePreview dgn rasio `pl.ratio`, judul panel, sticky, pratinjau dalam form disembunyikan.
- **SEMUA 20 suite exit=0** ✓; tsc: 5 error lama covers.ts persis sama (0 baru) ✓; eslint bersih ✓; build desktop hijau ✓.

## Instalasi

Unduh di *Assets* (`NOVACUT-Studio-Setup-1.2.24.exe` / Portable). Sekarang kamu lihat video + frame-nya langsung di samping form, kawan! 🎨
