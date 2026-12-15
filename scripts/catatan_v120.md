# NovaCut Studio v1.2.0 — Browser Mage TERBUKA OTOMATIS (4 akar dilaporkan pengguna, semuanya dibedah)

## Laporan pengguna
"Masih belum bisa — (1) browsernya belum terbuka otomatis saat Export & Split berjalan, (2) tidak ada proses apa-apa (tidak ada pembuatan poster di Mage), (3) muncul: ⚠️ Poster AI gagal — cover memakai frame klasik. Sebab: Cannot find package 'z-ai-web-dev-sdk' imported from ...app.asar\electron\main.cjs."

## Bedah akar (semuanya dibuktikan di kode, bukan tebakan)
1. **BUG v1.1.8 di handler BACA prefs (main.cjs readAIPrefs)** — handler SIMPAN menerima penyedia "mageweb" tetapi handler BACA melupakannya → pilihan "Mage Web" yang tersimpan dibaca balik sebagai **"zai"** → setiap poster jatuh ke jalur Z.ai → browser Mage TIDAK PERNAH terbuka. (Persis pola bug whitelist v1.0.61 dulu, kali ini pada arah baca.)
2. **Paket SDK Z.ai dibuang dari installer** — electron-builder.yml memuat `"!node_modules/**/*"` yang membuang SEMUA node_modules dari app.asar → `import("z-ai-web-dev-sdk")` di main.cjs mustahil resolve pada build desktop → "Cannot find package".
3. **Tidak ada jaring pengaman** — Z.ai gagal → poster langsung mati ke "frame klasik" tanpa mencoba Mage Web.
4. **Bawaan penyedia build desktop = zai** — pengguna baru tanpa kunci API langsung menabrak jalur yang rusak.

## Perbaikan v1.2.0
- **readAIPrefs mengenali "mageweb"** saat dibaca (Fix akar 1) — pilihan Mage Web tersimpan & dibaca utuh.
- **Bawaan penyedia build DESKTOP = Mage Web** (tanpa kunci API, langsung jalan); dev tetap zai.
- **z-ai-web-dev-sdk masuk kembali ke asar** (±112 KB, tanpa dependencies) — dibuktikan lokal: `npx asar list` menunjukkan `/node_modules/z-ai-web-dev-sdk/dist/index.js` ADA di dalam app.asar.
- **Pesan sebab jelas**: bila SDK hilang, pesan bukan lagi "Cannot find package…" mentah, tetapi penjelasan + arahan pilih Mage Web.
- **JARING PENGAMAN di covers.ts** — Z.ai gagal ATAU waktu tunggu habis → **LANJUT OTOMATIS ke Mage Web**: browser mage.space terbuka sendiri, prompt + gambar referensi diisi otomatis (otomasi v1.1.9), hasil dipanen otomatis. Apa pun yang terjadi pada Z.ai, poster TIDAK lagi mati di frame klasik — persis alur semi-otomatis Mivo.
- Antrean giliran global yang sama (mivoGiliran) menjamin satu browser dalam app pada satu waktu (batch = satu per satu).

## Uji
- `uji_mage_web.js` menjadi **63 aserti** (+6 aserti v1.2.0: readAIPrefs mageweb, bawaan terpaket, pesan SDK hilang, helper viaMageWeb, jaring pengaman ×2, z-ai masuk asar; 3 aserti lama disesuaikan ke refaktor).
- 11 suite lulus ✓; tsc 5 error lama covers.ts PERSIS sama (0 baru) ✓; eslint bersih ✓; DESKTOP=1 build hijau ✓; **verifikasi asar lokal**: z-ai-web-dev-sdk terbukti di dalam app.asar ✓.

## Instalasi
Unduh installer di *Assets* (`NOVACUT-Studio-Setup-1.2.0.exe` / Portable). Pilihan lama "Mage Web" di kartu Mesin Poster AI kini benar-benar dipakai — dan bila penyedia apa pun gagal, Mage Web mengambil alih otomatis.

## Catatan
Tahap 3 (auto-upload: safeStorage, chunked resumable, YouTube/TikTok/Instagram/Webhook) & Tahap 4 (UploadPanel + metadata/hashtag) menyusul.
