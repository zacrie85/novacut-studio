# NovaCut Studio v1.2.16 — Export & Split SELALU Selesai (Poster Tak Pernah Menahan Batch)

## Bug yang kamu laporkan, kawan

"aplikasi nya jadi tidak bisa menyelesaikan export & split, selalu error."

## Hasil analisis (jujur & lengkap)

Perbaikan poster v1.2.14–v1.2.15 membuat jalur poster lebih pintar, **tetapi ada kelemahan yang kubuat sendiri**: beberapa tahap poster boleh **menunggu tanpa batas total** per film — pengambil frame lewat decoder Turbo (4×15 detik + baca MP4), panggilan AI (sampai 180 detik), dsb. Bila salah satu menggantung di komputermu, **persiapan film ikut menggantung** → batch tidak pernah selesai → yang terlihat: "selalu error".

## Perbaikan v1.2.16 — ATURAN BARU: poster TIDAK PERNAH boleh menahan batch

1. **Decoder Turbo dibatasi keras**: 8 detik per kandidat (Promise.race) dan hanya 2 kandidat — dulu 4×15 detik. Timer selalu dibersihkan (tidak bocor).
2. **AI poster tanpa frame dibatasi 60 detik** (dulu 180) — lewat → poster darurat, batch lanjut.
3. **Batas keras persiapan cover: 8 menit per film** — lewat → **cover darurat LOKAL dibuat seketika** (gradasi + bingkai, tanpa AI/tanpa decoder, <1 detik, judul tetap ditulis mesin render) → film **TETAP dirender**. Poster AI yang bagus tinggal dicoba lagi di export berikutnya.
4. **Diagnostik jujur**: bila poster jatuh ke darurat, label di baris video kini **membawa sebab AI apa adanya** (mis. "sebab AI: waktu tunggu habis…"). Kalau masih ada yang aneh, kirim teks di label itu ke aku — langsung ketahuan penyebabnya tanpa menebak.

## Jaminan perilaku

- Batch **selalu** berjalan sampai selesai: setiap tahap poster ada batas keras, setiap kegagalan punya jalur darurat lokal.
- Jendela boleh dikecilkan; film sehat tidak disentuh; tombol lewati manual tetap utuh.

## Uji

- Suite baru `uji_tahan_batch.js`: **19 aserti** — batas keras 8 dtk turbo (2 kandidat), AI 60 dtk, cap cover 8 mnt + cover darurat lokal + label sebab AI; **simulasi**: hang selamanya → batas menang → batch lanjut; decoder hang → kandidat ke-2 → gradasi darurat; persiapan sehat → hasil normal utuh.
- `uji_frame_turbo.js` (21 ✓) + `uji_poster_film.js` (24 ✓) diperbarui; **SEMUA 16 suite exit=0** ✓; tsc: 5 error lama covers.ts persis sama (0 baru) ✓; eslint bersih ✓; build desktop hijau ✓.

## Instalasi

Unduh di *Assets* (`NOVACUT-Studio-Setup-1.2.16.exe` / Portable). Kalau masih muncul keterangan error, **kirim teks labelnya** (ada sebab AI apa adanya di sana) ya kawan — dengan teks itu aku bisa menuntaskan sampai akar tanpa menebak.
