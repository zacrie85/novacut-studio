# NovaCut Studio v1.2.21 — PANJANG NAMA VIDEO SAMPAI 300 HURUF

## Yang kamu minta, kawan — BISA!

Batas panjang nama video hasil export & split naik lagi: **150 → 300 huruf**.

- Judul ≤ 300 huruf → nama file tampil **UTUH, tidak terpotong sama sekali**
- Judul di atas 300 huruf dipotong rapi di batas 300
- Format "JUDUL N" (tanpa "-", tanpa "bagian", tanpa total) **tidak berubah**

Riwayat batas: v≤1.2.18 → 48 huruf · v1.2.19 → 80 · v1.2.20 → 150 · **v1.2.21 → 300**.

## Resume makin pintar — cek 4 generasi nama

Saat melanjutkan batch, aplikasi mengecek: nama **baru (300)** → **v1.2.20 (150)** → **v1.2.19 (80)** → **lama v≤1.2.18 (judul-bagian-n-total)**. Batch yang dibuat **versi mana pun** tetap bisa dilanjutkan tanpa render ulang, dan file yang sudah ada tetap tampil di daftar hasil dengan nama aslinya.

## ⚠️ Penting soal Windows (baca dulu, kawan)

Windows sendiri punya batas panjang **folder + nama + .mp4 ≈ 260 karakter** (nama 300 + ".mp4" sudah 304, belum termasuk folder). Jadi:

- **Nama di atas ~250 huruf bisa GAGAL TERSIMPAN** di Windows standar — ini batas Windows, bukan aplikasi.
- Solusi resmi Windows (sekali saja, butuh jalankan sebagai Administrator, lalu restart PC):
  1. Tekan Win, ketik `cmd` → klik kanan **Run as administrator**
  2. Jalankan: `reg add "HKLM\SYSTEM\CurrentControlSet\Control\FileSystem" /v LongPathsEnabled /t REG_DWORD /d 1 /f`
  3. Restart komputer
- Setelah itu nama 300 huruf aman tersimpan, terutama bila folder hasil pendek (mis. `D:\HASIL`).
- Bila tidak aktifkan, saran aman: simpan di folder pendek & biarkan judul ≤ ~240 huruf.

## Aman

- `slugify` (48) tetap tidak disentuh — khusus mengenali file lama
- Label "Bagian n/total" di dalam video, template jembatan Mivo (teks v1.0.61 terkunci), prompt default + 2 box prompt — semua utuh
- Seluruh perilaku export/split v1.2.16–v1.2.20 tetap sama

## Uji

- `uji_nama_file.js`: **42 aserti** — batas 300 + param maks, judul 150/200/300 huruf UTUH, judul 400 → potong di 300, resume 4 generasi (300/150/80/lama), slugify tetap 48, format "JUDUL N" utuh, jaminan keras Mivo.
- **SEMUA 19 suite exit=0** ✓; tsc: 5 error lama covers.ts persis sama (0 baru) ✓; eslint bersih ✓; build desktop hijau ✓.

## Instalasi

Unduh di *Assets* (`NOVACUT-Studio-Setup-1.2.21.exe` / Portable). Render batch seperti biasa — judul panjang kini utuh sampai 300 huruf (aktifkan Long Paths Windows bila perlu nama super panjang).
