# NovaCut Studio v1.2.2 — Pilih Model Kini Pelan, Alur Manual Pengguna & Terverifikasi

## Laporan pengguna (v1.2.1: poster BERHASIL dibuat, tetapi model masih Mango 4)
"Gambar referensi — model yang dipakai masih Mango 4, bukan GPT. Begitu masuk ke Mage proses kliknya sangat cepat sehingga belum mengklik kolom pencarian, tidak memasukan kata kunci GPT, dan tidak memilih 'GPT Image 2.5 Flare'. Bisa kasih jeda? Dan bagaimana jika menambahkan OCR untuk memilih kata 'GPT Image 2.5 Flare' — masuk akal atau tidak?"

## Jawaban soal OCR
OCR (baca screenshot dgn mesin teks) masuk akal tapi **tidak perlu & lebih lemah**: butuh mesin OCR tambahan, lambat, dan sering salah baca teks UI kecil. Semua teks itu (kotak pencarian, nama model) **ada di DOM halaman** — dibaca 100% akurat lewat JavaScript. Yang benar-benar kurang di v1.2.1: menunggu daftar terbuka, alur ketik-pencarian, dan verifikasi. Semuanya kini ada.

## Perbaikan v1.2.2 (alur PERSIS manual pengguna, pelan & terverifikasi)
1. **Klik tombol model → TUNGGU daftar muncul** (polling 8×700ms, bukan sleep tetap 900ms yang terlalu cepat).
2. **Ketik "gpt" di KOTAK PENCARIAN** (alur manual pengguna di screenshot) → tunggu daftar tersaring.
3. **Klik PERSIS "GPT Image 2.5 Flare"** — pencocokan `/2\.5/ + /flare/` SEKALIGUS. PENTING (dari screenshot): ada "GPT Image **2.6** Flare" (💎38) dan "GPT Image 2.5 Flare" (💎9) — pencocokan lama bisa salah klik 2.6 yang 5× lebih mahal! Kini tepat 2.5 Flare, **9 Gems/poster**.
4. **VERIFIKASI baca balik**: setelah klik, tombol model dibaca ulang — harus berbunyi "GPT Image 2.5 Flare". Bila masih Mango: **diulang otomatis sampai 3×** dengan jeda; tiap percobaan dicatat di feed status.
5. Opsi digulir ke tengah sebelum diklik; menu ditutup rapi (Escape) bila percobaan gagal; poster TETAP dibuat walaupun 3 percobaan gagal (catatan mengarahkan pilih manual).

## Uji
- `uji_mage_web.js` kini **80 aserti** (+8 v1.2.2: kotakCari, ketik "gpt", poll 8×700ms, ulang 3×, verifikasi baca balik, pesan akhir, scrollIntoView, target PERSIS 2.5 Flare bukan 2.6).
- 10 suite lain lulus ✓; tsc 5 error lama covers.ts PERSIS sama (0 baru) ✓; DESKTOP=1 build hijau ✓.

## Instalasi
Unduh di *Assets* (`NOVACUT-Studio-Setup-1.2.2.exe` / Portable). Feed status kini menampilkan tiap langkah: model terbuka → "gpt" diketik → "✓ Model Mage dipilih otomatis: GPT Image 2.5 Flare".
