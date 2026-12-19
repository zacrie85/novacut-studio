# NovaCut Studio v1.2.13 — Lepas Tautan Akun Mivo (Bersihkan Sesi Login)

## Permintaanmu, kawan

Pada menu **Poster Hollywood (AI) - Mivo (QRIS, semi otomatis)** ada opsi **🌐 Studio Mivo dalam app (login tersimpan)**. Login memang tersimpan otomatis (cukup sekali) — tapi **dulu TIDAK ada cara melepas akun yang tertaut**: kalau sudah login dengan 1 akun Google/email, akun itu terpakai selamanya dan tidak bisa diganti.

## Solusi v1.2.13

Tombol baru di kartu Mivo (tepat di samping tombol Studio Mivo):

### 🔑 Lepas tautan akun (bersihkan sesi login)

Cara pakai:
1. Klik **🔑 Lepas tautan akun (bersihkan sesi login)** → muncul konfirmasi (tidak ada klik celaka)
2. App membersihkan **seluruh sesi login** partisi `persist:mivo`: cookie + localStorage + IndexedDB + service worker + cache storage + cache HTTP
3. Studio Mivo yang sedang terbuka ditutup otomatis
4. Status tampil: **"🔑 Sesi Mivo dibersihkan — akun sebelumnya DILEPAS..."**
5. Klik lagi **🌐 Studio Mivo dalam app (login tersimpan)** → halaman login **BERSIH** → login dengan akun Google/email **BARU** → login baru **tersimpan otomatis** seperti sebelumnya (cukup sekali)

Yang TIDAK berubah: semua perilaku lain — login tersimpan otomatis, otomasi poster, jeda antar video, mode poster urut v1.2.12 (poster satu per satu, tidak tertukar).

## Uji
- Suite baru `uji_lepas_akun.js`: **18 aserti** (handler IPC + partisi persist:mivo + penyapuan storage lengkap + cache + tutup studio + status jujur + preload/tipe + tombol UI + konfirmasi + feedback gagal + **simulasi**: kondisi lama tak bisa ganti akun → sesi dibersihkan → halaman login muncul → login akun baru tersimpan otomatis)
- 12 suite lama lulus ✓; tsc: 5 error lama covers.ts PERSIS sama (0 baru) ✓; DESKTOP=1 build hijau ✓

## Instalasi
Unduh di *Assets* (`NOVACUT-Studio-Setup-1.2.13.exe` / Portable). Buka kartu AI → penyedia Mivo → tombol 🔑 di samping Studio Mivo.
