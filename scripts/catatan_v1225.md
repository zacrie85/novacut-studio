# NovaCut Studio v1.2.25 — ATAS & BAWAH 9 FRAME TEMA TIPIS POLOS

## Laporanmu, kawan — DIPERBAIKI!

"Bagian atas dan bawahnya terlalu tebal... hilangkan hiasan di atas dan bawahnya, hanya garis saja seperti di kiri dan kanan frame" → **JADI!**

Semua **hiasan pita atas & bawah dihapus** dari 9 frame tema — sekarang atas & bawahnya **garis tipis polos saja**, serasi dengan kiri-kanannya:

| Frame | Hiasan atas/bawah yang DIHAPUS | Garis atas/bawah sekarang |
|---|---|---|
| Batik | baris motif kawung + parang diagonal | 6 px (dulu pita penuh motif) |
| Dangdut | zigzag lampu + bintang + titik merah | 4–8 px |
| Horor | pita berombak + tetesan merah | 12 px polos |
| Pesta | konfeti atas/bawah (kini hanya sisi) | 4 px emas |
| Festival | 48 bendera bunting atas & bawah | 4–6 px |
| Hollywood | pita film + deretan bintang emas | 2–8 px |
| Drama | deretan wajik emas atas/bawah | 4–8 px |
| Movie | pita film + lubang film | 14 px polos |
| Sinema | pita marquee tebal 26px + lampu | 10 px navy + garis merah |

**Tetap dipertahankan**: hiasan sisi kiri-kanan (kawung, bintang, sulur, konfeti, pita film, lampu marquee) + ornamen pojok — jadi frame tetap cantik dari sisi.

## Kenapa dulu terlihat SANGAT tebal?

Frame dibuat di kanvas 16:9 (1920×1080). Saat dipakai di **video 9:16** (TikTok/Shorts), pita atas/bawah ikut melar tinggi **±1,8×** — pita 54px jadi ±96px! Kini garisnya 10–14px → di video 9:16 tetap tipis.

## Terverifikasi angka (bukan kira-kira)

Skrip cek otomatis mengukur tiap PNG: garis atas/bawah **2–14 px** (lolos ambang <20px), zona hiasan atas/bawah **0,00% piksel**, tengah tetap **transparan** (video terlihat), sisi tetap berhias ✓

## Uji

- `uji_frame_sederhana.js`: **107 aserti** — +15 aserti baru memastikan tiap hiasan atas/bawah benar-benar hilang dari generator + garis tipis penggantinya ada.
- **SEMUA 20 suite exit=0** ✓; tsc: 5 error lama covers.ts persis sama (0 baru) ✓; eslint bersih ✓; build desktop hijau ✓.

## Instalasi

Unduh di *Assets* (`NOVACUT-Studio-Setup-1.2.25.exe` / Portable). Frame tema sekarang ramping atas-bawahnya, kawan! 🎨
