# NovaCut Studio v1.2.11 — Cermin Alur Manual (dari Video Contoh) + Bukti Submit Nyata

## Terima kasih untuk video contohnya — ini pelajaran terpenting sepanjang fitur ini

Dari 43 detik video (frame per frame), alur asli di mage.space yang berhasil terdokumentasi penuh:

| Waktu | Yang terjadi |
|---|---|
| 00:00-00:06 | **HOME mage.space** (feed "Model" + panel kanan "Hasil generasi"), komposer melayang di bawah, model awal "MOSS-image", tombol oranye **"Buat"** |
| 00:08-00:14 | Klik pil model → **ketik "gpt" di pencarian dropdown** → pilih "GPT Image 2.5 Flare 🔥38" (pil Character/Reference muncul) |
| 00:16-00:20 | Klik tombol oranye **"Buat"** → **Gems 121 → 93** (biaya dipotong) |
| 00:20-00:34 | Entri **"1 berjalan"** + progress di panel Hasil generasi |
| 00:36-00:42 | **Hasil muncul** di panel "Hasil generasi" (+ tombol Unduh/Simpan) |

## Tiga kebenaran yang menjelaskan SEMUA kegagalan sebelumnya

1. **Prompt TIDAK dikosongkan setelah Buat** (terlihat di video: prompt masih utuh saat generasi berjalan). Verifikasi v1.2.10 "komposer kosong = terkirim" **mustahil pernah lolos** — jadi walau klik masuk, otomasi selalu menyimpulkan "BELUM terverifikasi".
2. **Bukti submit = sinyal nyata di halaman**: "Sisa N Gems" **berkurang** / entri **"berjalan"** / **hasil baru** di luar komposer. Semua teksnya persis ada di UI Mage.
3. **Gerbang gambar 3× gagal → jembatan diputus** → aplikasi **langsung** jatuh ke gambar lokal — persis keluhan "aplikasi langsung memutuskan menggunakan gambar lokal".

## Perbaikan v1.2.11 (cermin video, bukan lagi menebak)

### 1. Tombol "Buat" ditembak PERSIS
- Dicari dengan **teks eksak** `/^(buat|generate|create|run)$/i` di bawah 45% viewport — tombol oranye komposer; "+ Buat" di navigasi atas **tidak mungkin tertukar**
- Klik nyata CDP membawa **label tombol** (diagnostik jujur)

### 2. TIGA CARA submit berurutan (feed menyebut semuanya)
1. **Klik nyata CDP** pada koordinat tombol Buat
2. **Klik sintetis** + klik konfirmasi dialog (popup Gems) + sinyal
3. **ENTER (VK 13)** di kolom prompt via CDP — komposer chat: Enter = kirim

### 3. Verifikasi submit dari SINYAL NYATA (bukan "komposer kosong")
- **Sisa Gems berkurang** (video: 121 → 93) → "✓ GENERASI MULAI — bukti nyata: Gems 121 → 93 (biaya dipotong — generasi mulai)"
- entri **"berjalan"** muncul di panel Hasil generasi
- **hasil baru** (img ≥512px) di luar komposer (dicatat SEBELUM klik sebagai dasar diff)
- Feed gagal jujur: "⚠ Tombol Buat BELUM menyala setelah 3 cara (klik nyata ✓/gagal + klik sintetis + Enter) tanpa sinyal — otomasi mencoba ulang otomatis; hasil dari klik MANUAL pengguna tetap dipanen"

### 4. Jembatan tidak cepat putus
- Gerbang gambar **3 → 6 percobaan**; pesan berhenti menjanjikan panen tetap jalan ±12 mnt — **hasil klik MANUAL pengguna di Mage ikut dipanen otomatis**

### 5. URL = HOME mage.space
- Browser memuat `https://www.mage.space/` — persis halaman di video (feed Model + komposer Buat + panel Hasil generasi), bukan /explore

## Uji
- `uji_mage_web.js` kini **166 aserti** (+9 v1.2.11).
- 10 suite lain exit=0 ✓; tsc 5 error lama covers.ts PERSIS sama (0 baru) ✓; DESKTOP=1 build hijau ✓.

## Instalasi
Unduh di *Assets* (`NOVACUT-Studio-Setup-1.2.11.exe` / Portable). Feed fase 4 kini memberi **bukti nyata**: "✓ GENERASI MULAI — bukti nyata: Gems 121 → 93 …". Kalau masih gagal, baris feed itulah yang menentukan diagnosis — tidak perlu menebak lagi.
