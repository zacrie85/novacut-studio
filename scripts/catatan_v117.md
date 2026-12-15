# NovaCut Studio v1.1.7 — Mage Jujur: 402 Dijelaskan + Fallback Model flux2

## Keluhan pengguna
Kunci Mage BARU (akun baru dengan Gems gratis) dimasukkan → "Tes Koneksi" bilang **"Koneksi Mage OK — kunci valid"** → tapi saat Export & Split: **"⚠️ Poster AI gagal — Masalah mage.space: kunci salah atau saldo Gems habis"**. Hanya Mage yang bermasalah; penyedia lain lancar.

## Akar (TERBAYKTI LANGSUNG dari server Mage — HTTP 402)
`The Mage API and MCP server need a successful payment on this account first: buy any Gem pack or start a plan at https://www.mage.space/gems, then retry. **Signup bonus Gems work in the Mage app only.**`

1. **Mage mengubah kebijakan**: bonus Gems pendaftaran (Gems gratis akun baru) **hanya berlaku di aplikasi web mage.space, TIDAK di API**. API butuh 1 pembayaran (Gem pack/plan) sekali. Kunci pengguna VALID — API akunnya terkunci sampai bayar.
2. **Tes kunci lama melaporkan "OK" palsu**: tes POST ke model palsu lalu "selain 401/403 = kunci valid" — HTTP 402 (payment_required) ikut dianggap "auth lolos". Kunci valid memang, tapi API belum aktif — pengguna dibiarkan tidak tahu.
3. **Bonus temuan**: model `gpt-image-2.5-flare` sudah dipensiunkan Mage — dokumen resmi kini hanya menyediakan **flux2** untuk gambar. Tanpa fallback, generasi akan tetap gagal bahkan setelah membayar.

## Perbaikan
- **Tes kunci jujur & tetap gratis** — kini via `GET /v1/account` (endpoint saldo resmi, 0 Gems terpakai): 401/403 = "Kunci salah"; **402 = GAGAL dengan pesan yang benar** ("Kunci VALID, tapi API belum aktif: bonus Gems pendaftaran web-only — lakukan 1 pembayaran di mage.space/gems"); OK + **tampilkan saldo Gems** bila server mengirim. Endpoint saldo hilang → jatuh ke cara lama.
- **Generasi dengan fallback model**: coba `gpt-image-2.5-flare` (±9 Gems) dulu → bila model tak dikenal (404) otomatis coba **flux2 / flux2-dev** (±40 Gems; field `image`, `aspect_ratio`, respons async `status_url` → `result.url` SAMA dengan skema lama — dok resmi flux2). Galat AKUN (402/429) langsung berhenti — tidak diulang per model.
- **Pesan galat spesifik** (`terjemahkanKesalahanAI`): "Mage HTTP 402 (payment_required)…" → *"API Mage belum aktif di akun ini: bonus Gems pendaftaran HANYA berlaku di aplikasi web mage.space… kunci kamu valid, ini bukan soal kunci"*; "Mage HTTP 404…" → pesan fallback flux2. Pola lama (Z.ai, saldo, rate limit, timeout) utuh — dicek agar tidak dibajak.
- **UI kartu Mage**: badge "Mage siap (per gambar)" (harga kini dinamis 9–40 Gems), pill "Mage (mage.space)", deskripsi menjelaskan dua model + syarat 1 pembayaran API.

## Yang harus dilakukan pengguna ( Mage)
Buka **https://www.mage.space/gems** → beli Gem pack/plan mana saja (sekali saja; paket standar $1 = 1.000 Gems) → klik 🎨 **Buat Ulang Poster**. Kunci yang sudah terpasang TIDAK perlu diganti.

## Uji
- Suite baru `uji_mage_v117.js` — **27 asersi**: perilaku terjemahan asli (402 → pesan pembayaran, bukan tuduhan kunci; 404 → flux2; regresi Z.ai/saldo/rate/timeout/poll "Insufficient gems" utuh); statis main.cjs (GET /v1/account, pesan 402 jujur, MAGE_MODELS + flux2-dev, mageStop/mageModel, urutan coba); urutan pola terjemahan; UI kartu; pendaftaran suite.
- Total **10 suite** lulus; tsc 0 error baru; eslint bersih; DESKTOP=1 build hijau.

## Instalasi
Unduh installer di *Assets* (`NOVACUT-Studio-Setup-1.1.7.exe` / Portable).

## Catatan
Tahap 3 (auto-upload: safeStorage, chunked resumable, YouTube/TikTok/Instagram/Webhook) & Tahap 4 (UploadPanel + metadata/hashtag) menyusul.
