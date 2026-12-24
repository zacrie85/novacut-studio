# NovaCut Studio v1.2.17 — Prompt DEFAULT Poster Hollywood (AI) Diganti; Template Mivo (QRIS) TIDAK Disentuh Sedikitpun

## Yang kamu minta, kawan

- Ganti **prompt DEFAULT** pada menu cover otomatis ("Poster Hollywood (AI)") menjadi:

> buat poster untuk promosi film DARI GAMBAR INI dengan gambar orang sungguhan dan gabungan tulisan huruf besar dan kecil menggunakan "font cinematik 3d" dengan frame di sekeliling poster, untuk background nya berikan efek sesuai dengan tema judul posternya dan efek bokeh

- **Mivo QRIS: hanya prompt default yang disinggung — dan yang TERUTAMA, TEMPLATE yang sudah DIKUNCI jangan dirubah sedikitpun.**

## Yang berubah (1 tempat saja)

1. **`POSTER_PROMPT_DEFAULT`** — prompt default jalur **Poster Hollywood (AI)** saat kolom prompt kosong, sekaligus **placeholder tulisan abu-abu** di panel Cover dan Simple Mode. Ejaan "sekiling" kutulis **"sekeliling"** (typo) — makna sama persis.

## Yang TIDAK berubah sama sekali

1. **TEMPLATE jembatan Mivo** — tetap **PERSIS teks semula** v1.0.61: `buat gambar ini menjadi sebuah poster untuk film dengan judul "<judul video>" dengan huruf besar dan kecil yang estetik dan dengan background cerah Estetik cinematik bokeh` + ekor fotorealistis — satu karakter pun tidak berubah (perubahan pertama sudah kusuling balik sebelum rilis).
2. **Kunci uji template Mivo** (`uji_mage_web`) — tetap teks aslinya: "template Mivo TIDAK berubah (v1.0.61 + ekor)" & "template Mivo TIDAK tersentuh (tetap dgn ekor fotoreal)" — tidak disentuh sedikitpun.
3. Bridge **Mage** (menu lain) tetap prompt lamanya.
4. Aturan penting tetap menyatu otomatis di prompt Hollywood: semua tulisan di dalam area gambar (tidak terpotong tepi) + judul video selalu jadi judul poster.
5. Seluruh perilaku export/split v1.2.16 (batas keras poster) utuh.

## Uji

- Suite `uji_prompt_default.js`: **10 aserti** — teks default baru persis permintaan, **template Mivo persis teks v1.0.61 + teks baru TIDAK masuk ke jalur Mivo**, ekor fotoreal Mivo utuh, placeholder 2 panel mengikuti konstanta, aturan margin & judul utuh.
- `uji_mage_web` (166 aserti) dengan kunci template Mivo semula — lulus tanpa diubah.
- **SEMUA 17 suite exit=0** ✓; tsc: 5 error lama covers.ts persis sama (0 baru) ✓; build desktop hijau ✓.

## Instalasi

Unduh di *Assets* (`NOVACUT-Studio-Setup-1.2.17.exe` / Portable). Buka menu cover → kolom Poster (AI): prompt default barumu tampil di sana (gaya baru: orang sungguhan, huruf besar-kecil font cinematik 3D, frame di sekeliling, background mengikuti tema judul, efek bokeh). **Poster Mivo QRIS tetap memakai template terkunci yang lama, tidak berubah sedikitpun.**
