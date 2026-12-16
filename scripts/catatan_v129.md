# NovaCut Studio v1.2.9 — Paste NATIF Electron + Detektor Event Paste + Verifikasi DOM-Containment

## Laporan pengguna (v1.2.8, video "masih gagal.mp4")
"Masih gagal — apakah proses loading web Mage yang lambat sehingga waktu memasukkan gambar referensi sampai terlewat, atau ada yang lain? Aku sudah tidak mengerti."

## Temuan dari video (frame per frame)
- 00:06 — jendela Mage terbuka, halaman masih loading (2-4 dtk — BUKAN penyebab; otomasi menunggu komposer siap)
- 00:08 — komposer Mage (overlay di halaman Explore) sudah berisi prompt lengkap — **TANPA thumbnail**
- 00:10-00:12 — model GPT Image 2.5 Flare ✓ terpilih — **masih tanpa thumbnail**
- 00:14 — poster jadi (tanpa frame video) → semua fase jalan KECUALI gambar

## Dua akar pasti
1. **Gerbang masih bocor (false positive)**: komposer Mage = overlay melayang di atas feed Explore. Verifikasi v1.2.8 memakai **tumpang-tindih posisi** → gambar-gambar feed **di belakang overlay** yang posisinya masuk kotak komposer ikut dihitung "gambar masuk" → gerbang terbuka palsu → prompt/model/generate jalan tanpa gambar.
2. **Ctrl+V via key-event CDP sering TIDAK memicu paste native** — event paste tak pernah sampai ke Mage.

## Perbaikan v1.2.9
### 1. Paste NATIF Electron — `wc.paste()`
Jalur yang SAMA dengan menu Edit > Paste / Ctrl+V fisik (bukan key-event sintetis). Setelah klik nyata kotak prompt + tulis clipboard → `wc.paste()` dipanggil. Key-event Ctrl+V tetap ada sebagai cadangan.

### 2. Detektor event paste — bukti sampai/tidaknya (feed jujur)
- Perekam `paste` dipasang SEBELUM paste → mencatat tipe data yang benar-benar diterima Mage
- Feed kini melaporkan: `📋 Detektor: event paste SAMPAI ke Mage (image/png)` / `sampai TANPA gambar (…)` / `TIDAK sampai — fokus bermasalah`
- Tidak ada lagi penembakan buta: kalau gagal, KITA TAHU di mana

### 3. Verifikasi DOM-CONTAINMENT (gerbang v1.2.8 ditutup TOTAL)
- Hanya `<img>` yang **anak kandung komposer** di DOM (`kot.querySelectorAll("img")`) yang dihitung — gambar feed di belakang overlay **mustahil** terhitung (mereka bukan turunan komposer)
- Sinyal kuat tambahan: thumbnail unggahan ber-sumber `blob:`/`data:image` — feed CDN tak mungkin lolos
- Alasan gerbang ditulis jelas di feed bila menutup

### 4. Klik item menu "Upload from computer"
Tombol "+" Mage kerap membuka MENU KUSTOM (bukan dialog native langsung) → item menu (upload/computer/galeri) **diklik nyata** ~1.2 dtk setelah "+" → dialog native yang muncul tetap diintersep → file asli disetel.

## Uji
- `uji_mage_web.js` kini **147 aserti** (+9 v1.2.9: wc.paste() natif, detektor+log paste, DOM-containment, blob/data, feed detektor, menu unggah, alasan gerbang).
- 10 suite lain exit=0 ✓; tsc 5 error lama covers.ts PERSIS sama (0 baru) ✓; DESKTOP=1 build hijau ✓.

## Instalasi
Unduh di *Assets* (`NOVACUT-Studio-Setup-1.2.9.exe` / Portable). Perhatikan baris feed **📋 Detektor** saat fase 1 — baris itu memberi tahu PASTI apakah paste sampai ke Mage; kirim screenshot feed itu kalau masih gagal (diagnosis tak perlu menebak lagi).
