# NovaCut Studio v1.2.29 — Penyedia ke-7: Pollinations.ai (Model FLUX) + Kotak Kunci API

## Yang baru (permintaan kawan tercapai, kawan)

Pada menu **mode sederhana → Cover Otomatis di Depan → 🎬 Poster Hollywood (AI)**, kartu **Mesin Poster AI** kini punya pil ke-7: **Pollinations (FLUX)** — pembuat poster baru lewat pollinations.ai dengan **model FLUX**, lengkap dengan **kotak kunci API persis seperti di gambar referensi kawan** (ala kartu Z.ai):

- Kotak kunci: `Tempel kunci API Pollinations (sk_xxx…)` + tombol **Simpan**
- Tombol **🔑 Buka pollinations.ai → API Keys ↗** (langsung ke halaman kunci enter.pollinations.ai/keys)
- Tombol **Tes Koneksi** — menggambar gambar mini 64x64 model FLUX untuk memastikan kunci valid (murah & cepat)
- Tombol **Hapus Kunci** + badge status (● Pollinations siap (FLUX) / ○ Pollinations anonim (GRATIS))

## Dua cara pakai (pilih yang kawan mau)

1. **Dengan kunci (disarankan)** — daftar di enter.pollinations.ai (bisa Google, gratis) → halaman **Keys** → buat kunci (awalan `sk_`, hanya tampil sekali) → tempel → Simpan → Tes Koneksi. Poster digambar **model FLUX penuh** lewat endpoint resmi `gen.pollinations.ai` (Authorization Bearer) dengan **antrean prioritas** (batas ±1 permintaan/7 detik).
2. **Tanpa kunci (GRATIS)** — langsung bisa! Poster dibuat lewat jalur **anonim** `image.pollinations.ai` (batas ±1 gambar/45 detik per IP, model standar, bukan FLUX).

## Pengaman agar batch Export & Split tetap lancar

- **429 (batas laju) otomatis diulang SEKALI**: dengan kunci jeda 8 detik, tanpa kunci jeda 46 detik — poster satu-per-satu (pola poster-urut) tidak lagi gugup karena limit.
- **Kunci bermasalah? Poster tetap jadi**: bila kunci ditolak (401/403), otomatis jatuh ke jalur anonim supaya poster tidak kosong; alasannya tetap dilaporkan di status.
- **Pesan galat berbahasa Indonesia** yang jelas untuk masalah pollinations (kunci salah, batas laju, koneksi) — dicek sebelum pesan galat Z.ai supaya tidak tertukar.
- Kunci disimpan **lokal di PC kawan** (`pollinations_key.json`, mode 0600) — tak dikirim ke mana pun selain pollinations.ai, pola persis kunci MiniMax/Mage.
- Pilihan penyedia **Pollinations disimpan sungguhan**: dikenali saat disimpan DAN saat dibaca ulang (pelajaran bug v1.0.61 & v1.1.8 tidak diulang).

## Ukuran poster & kompatibilitas

- Poster sejajar 1344x768, tegak 768x1344 — mengikuti ratio video yang dipilih, tanpa tanda air (`nologo`).
- Prompt poster tetap dirakit renderer (judul video + prompt default/Box 1/Box 2 dari fitur v1.2.17-v1.2.26) — jadi fitur **2 box prompt + ceklis** tetap berlaku penuh di penyedia Pollinations.
- Penyedia lain tidak tersentuh: Z.ai, Cloudflare, Mage, Mage Web, MiniMax, Mivo, dan template jembatan Mivo tetap persis seperti sebelumnya.

## Uji

- Jarum baru `scripts/uji_pollinations.js` (43 asersi ✓) + `uji_mage_web` disegarkan (166 asersi ✓) — terdaftar di suite rilis `scripts/release.mjs`.
- `tsc --noEmit` = 5 galat baseline lama (tidak bertambah), `DESKTOP=1 npx next build` hijau.
