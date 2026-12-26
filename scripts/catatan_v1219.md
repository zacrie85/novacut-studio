# NovaCut Studio v1.2.19 — NAMA FILE HASIL EXPORT & SPLIT: "JUDUL N" (tanpa "-", tanpa "bagian")

## Yang kamu minta, kawan

Nama video hasil **export & split** diubah total. Dulu untuk judul "DARA MANIS JEMBATAN ANCOL" dengan 37 bagian:

- `DARA-MANIS-JEMBATAN-ANCOL-bagian-1-37`
- `DARA-MANIS-JEMBATAN-ANCOL-bagian-2-37`
- … `DARA-MANIS-JEMBATAN-ANCOL-bagian-37-37`

Sekarang menjadi **persis seperti permintaanmu**:

- `DARA MANIS JEMBATAN ANCOL 1`
- `DARA MANIS JEMBATAN ANCOL 2`
- … `DARA MANIS JEMBATAN ANCOL 37`

**Tanpa tanda "-", tanpa kata "bagian", tanpa angka total** — hanya judul asli (huruf besar/kecil apa adanya, spasi dipertahankan) + nomor bagian.

## Berlaku di semua jalur export

- Split batch desktop (simpan langsung ke folder hasil) ✓
- Split batch mode download/blob & mesin software ✓
- Mode MP3 ✓
- Export penuh per bagian (non-batch) ✓ — dan export tunggal pun kini memakai judul asli dengan spasi
- Pratinjau nama file di panel Export ikut format baru ("JUDUL 1")

## Aman & kompatibel

- **Resume tetap mengenali file lama**: bila kamu melanjutkan batch yang dibuat versi sebelumnya, aplikasi mengecek nama baru dulu, lalu fallback ke nama lama `judul-bagian-n-total` — file lama tidak dirender ulang, dan tetap tampil di daftar hasil dengan nama aslinya.
- Karakter ilegal nama file (`\ / : * ? " < > |`) diganti spasi, spasi/tab berurutan dirapatkan, nama dibatasi 80 karakter, judul kosong → "video".
- Label "Bagian n/total" **di dalam video** (overlay) tetap utuh — yang berubah hanya NAMA FILE.
- Template jembatan Mivo tetap TERKUNCI persis teks v1.0.61 — tidak tersentuh (kunci uji asli lulus tanpa diubah).
- Seluruh perilaku export/split v1.2.16–v1.2.18 (tanpa pembuangan otomatis, 2 box prompt + ceklis) utuh.

## Uji

- Suite baru `uji_nama_file.js`: **29 aserti** — fungsi `namaFileBersih` (spasi/huruf asli/karakter ilegal/tab/80 char/fallback), 5 situs batch + 2 situs export penuh → "JUDUL n", pola lama hilang, resume kompatibel (fallback nama lama + nama asli di daftar hasil), pratinjau UI, jaminan keras Mivo, dan simulasi persis contohmu 1…37.
- **SEMUA 19 suite exit=0** ✓; tsc: 5 error lama covers.ts persis sama (0 baru) ✓; eslint bersih ✓; build desktop hijau ✓.

## Instalasi

Unduh di *Assets* (`NOVACUT-Studio-Setup-1.2.19.exe` / Portable). Render batch seperti biasa — file di folder hasil kini bernama `JUDUL 1`, `JUDUL 2`, dst.
