# NovaCut Studio v1.1.8 — Mage Web: Browser mage.space dalam App (Gems Gratis Berlaku!)

## Permintaan pengguna
"Buatakan browser tersendiri untuk menu Mage agar bisa mengakses web mage.space" — seperti menu Mivo (QRIS · semi-otomatis) yang punya browser sendiri yang terbuka otomatis. Alasannya tepat: **bonus Gems pendaftaran hanya berlaku di APLIKASI WEB mage.space** (API butuh pembayaran — v1.1.7), jadi lewat web, Gems gratis pengguna bisa dipakai.

## Solusi: JEMBATAN MAGE WEB (penyedia ke-6)
Pill baru **"Mage Web (browser · Gems gratis)"** di kartu Mesin Poster AI — pola PERSIS Mivo v1.0.56:

- **Browser mage.space dalam app** (BrowserWindow, sesi `persist:mage`) — **login & Gems tersimpan**, cukup login sekali.
- Klik 🎨 **Buat Ulang Poster** → app otomatis: bersihkan folder **NOVACUT-Mage** → tulis **REFERENSI-frame.png** → salin prompt ke clipboard → buka mage.space → **otomasi best-effort**: unggah frame (input file) → isi prompt → klik Generate.
- **Hasil dipanen otomatis** 2 jalur: (1) pengamat mutasi di halaman — hanya gambar yang MUNCUL SETELAH otomasi, dengan **penjaga 3 lapis anti poster tertukar** (muncul-setelah-otomasi + sha256 byte + sidik piksel aHash 8×8 — sama persis dengan Mivo v1.0.62/68); (2) **unduhan diarahkan otomatis ke folder NOVACUT-Mage** (`will-download` → `HASIL-download-*`) — klik Download di browser pun terpanen.
- **Browser ditutup otomatis** setelah hasil masuk; giliran batch berikutnya membuka browser baru (folder dibersihkan tiap giliran).
- **Antrean giliran global yang SAMA dengan Mivo** — satu browser dalam app pada satu waktu; banyak video diproses BERURUTAN.
- Langkah otomasi yang tidak kena (selector mage.space berubah) dilanjutkan **manual** — prompt di clipboard, frame di folder, status langkah tampil live di kartu; hasil tetap dipanen.
- Tanpa kunci API sama sekali; hanya dipakai saat Export & Split / Buat Ulang Poster ditekan (pratinjau gaya tidak membuka browser — aturan v1.0.71 utuh).
- Tombol: 🌐 **Buka Browser Mage** (login manual) + 📁 **Buka folder NOVACUT-Mage**.

## Detail teknis
- `mage:web-start` / `mage:web-poll` / `mage:open-folder` / `mage:web-open` (main) + `mageWebStart/mageWebPoll/mageWebOpen/openMageFolder/onMageWebStatus` (preload).
- Helper panen Mivo digeneralisasi (`sidikDariBytes(buf, win)`, `sidikDariUrl(url, win)`, `hashSudahAda(h, daftar)`) — perilaku Mivo tetap via bawaan parameter.
- `providerPosterMivo()` kini True utk `mageweb` juga (pratinjau tidak membuka browser).
- **Whitelist prefs**: `"mageweb"` masuk `ai:set-prefs` — pelajaran bug v1.0.61 (pill yang tak masuk whitelist DIABAIKAN diam-diam) tidak diulang.

## Uji
- Suite baru `uji_mage_web.js` — **48 asersi**: handler lengkap, folder, persist:mage, will-download, clipboard, skrip otomasi, snapshot dini, penjaga 3 lapis, timeout 12 menit, antrean giliran, whitelist, preload/tipe/UI/pendaftaran.
- `uji_antrean_mivo.js` disesuaikan 2 aserti (signature helper tergeneralisasi) — tetap lulus ✓. Total **11 suite** lulus; tsc 5 error lama covers.ts PERSIS sama (0 baru); eslint bersih; DESKTOP=1 build hijau.

## Instalasi
Unduh installer di *Assets* (`NOVACUT-Studio-Setup-1.1.8.exe` / Portable).

## Catatan
Tahap 3 (auto-upload: safeStorage, chunked resumable, YouTube/TikTok/Instagram/Webhook) & Tahap 4 (UploadPanel + metadata/hashtag) menyusul.
