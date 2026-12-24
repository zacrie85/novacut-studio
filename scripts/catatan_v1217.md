# NovaCut Studio v1.2.17 — Prompt Default Poster Hollywood (AI) – Mivo (QRIS) Diganti Sesuai Permintaan

## Yang kamu minta, kawan

Ganti prompt DEFAULT yang dipakai menu **"Cover otomatis di depan — Poster Hollywood (AI) — Mivo (QRIS, semi otomatis)"** menjadi:

> buat poster untuk promosi film DARI GAMBAR INI dengan gambar orang sungguhan dan gabungan tulisan huruf besar dan kecil menggunakan "font cinematik 3d" dengan frame di sekeliling poster, untuk background nya berikan efek sesuai dengan tema judul posternya dan efek bokeh

## Yang diganti (2 tempat, 1 gaya yang sama)

1. **`POSTER_PROMPT_DEFAULT`** — prompt default jalur **Poster Hollywood (AI)** saat kolom prompt kosong, sekaligus **placeholder tulisan abu-abu** di panel Cover dan Simple Mode (jadi contoh teksnya ikut berubah).
2. **Template prompt jembatan Mivo** — teks yang benar-benar dikirim ke studio Mivo untuk setiap film. Judul tiap video **tetap disematkan otomatis** di prompt (dengan judul "…") dan **ekor fotorealistis** ("hasil harus tampak seperti FOTO ASLI — bukan kartun/anime/3D render") **dipertahankan**.

Catatan kecil: ejaan "sekiling" kutulis **"sekeliling"** (typo) — makna prompt sama persis.

## Yang TIDAK berubah

- Bridge **Mage** (menu lain) tetap memakai prompt lamanya.
- Aturan penting tetap menyatu otomatis: semua tulisan harus di dalam area gambar (tidak terpotong tepi) + judul video selalu jadi judul poster.
- Semua perilaku export/split v1.2.16 (batas keras poster) utuh.

## Uji

- Suite baru `uji_prompt_default.js`: **10 aserti** — teks default persis permintaan + teks lama hilang, template Mivo baru dengan judul otomatis + ekor fotoreal, placeholder 2 panel mengikuti konstanta, aturan margin & penyisipan judul utuh.
- **SEMUA 17 suite exit=0** ✓; tsc: 5 error lama covers.ts persis sama (0 baru) ✓; build desktop hijau ✓.

## Instalasi

Unduh di *Assets* (`NOVACUT-Studio-Setup-1.2.17.exe` / Portable). Buka menu cover → kolom Poster (AI): prompt default barumu sudah tampil di sana — dan poster Mivo/Hollywood langsung mengikuti gaya baru: **orang sungguhan, huruf besar-kecil font cinematik 3D, frame di sekeliling, background mengikuti tema judul, efek bokeh**.
