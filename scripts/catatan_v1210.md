# NovaCut Studio v1.2.10 — Generate Diklik Nyata + Verifikasi Submit + Panen Anti-Salah Ambil

## Kabar baik dulu (dari screenshot pengguna)
**v1.2.9 SUKSES untuk gambar referensi** — Mage menerima frame video dan menghasilkan poster yang BENAR (adegan sesuai referensi). Masalah berikutnya murni di langkah akhir.

## Laporan pengguna (v1.2.9)
1. "Gambar referensi pertama itu hasil generate dari Mage web; gambar kedua yang masuk ke aplikasi malah gambar yang berbeda."
2. "Sepertinya kamu aplikasi tidak menekan tombol generate-nya."

## Akar (dari kode + screenshot)
- **Generate tidak menyala**: verifikasi lama menganggap klik sukses bila "teks tombol berubah" — padahal teks tombol Generate TIDAK berubah setelah submit → 3 klik dianggap gagal ATAU popup konfirmasi Gems muncul dan tombolnya tak pernah diklik → generasi tak pernah jalan.
- **Panen kosong** → tunggu 12 menit habis → aplikasi jatuh ke **"Frame klasik (AI gagal)"** (poster hamster lokal) — itulah "gambar berbeda" yang masuk ke aplikasi.
- **Celah panen tambahan**: thumbnail REFERENSI di komposer (https CDN, ≥512px, muncul setelah otomasi) lolos semua filter panen lama → bisa dipanen sebagai "hasil" (poster berbeda).

## Perbaikan v1.2.10
### 1. Generate: klik NYATA + verifikasi submit yang benar
- **Klik nyata CDP** pada koordinat tombol Generate (terpercaya — seperti jari pengguna) SEBELUM skrip verifikasi
- **Verifikasi submit = bukti nyata**, bukan teks tombol: prompt **KOSONG** (komposer dibersihkan saat kirim) / tombol generate hilang / **gambar hasil baru muncul di luar komposer**
- **Popup/modal konfirmasi (Gems) diklik otomatis** — hanya tombol DI DALAM dialog yang tampak (bukan tombol nav halaman)
- Tombol **disabled** (unggahan belum selesai) terdeteksi & dilaporkan; dicoba ulang

### 2. Otomasi hanya selesai bila Generate TERVERIFIKASI
- `o.selesai` HANYA bila verifikasi lolos → poll otomatis mencoba ulang (tiap ±15 dtk) sampai 12 menit window panen
- **Anti duplikat**: pada percobaan lanjutan, bila thumbnail referensi SUDAH ada di komposer → gambar TIDAK dikirim ulang (langsung ke prompt/model/generate)

### 3. Panen anti-salah ambil
- img **DI DALAM komposer** (thumbnail referensi/preview unggahan) dikecualikan dari kandidat hasil
- Hasil hanya: img ≥512px, https, muncul setelah otomasi, **di luar komposer**, belum pernah terpanen (byte + sidik piksel)

## Uji
- `uji_mage_web.js` kini **157 aserti** (+10 v1.2.10: koordinat Generate, klik nyata, verifikasi kosong/hasil-baru, aria-disabled, dialog konfirmasi, selesai-terverifikasi, anti kirim-ulang, panen exclude komposer, feed jujur).
- 10 suite lain exit=0 ✓; tsc 5 error lama covers.ts PERSIS sama (0 baru) ✓; DESKTOP=1 build hijau ✓.

## Instalasi
Unduh di *Assets* (`NOVACUT-Studio-Setup-1.2.10.exe` / Portable). Feed fase 4 kini: "🤖 (4/4): klik tombol Generate/Buat (klik NYATA + verifikasi submit)…" → "✓ Generate TERKIRIM & TERVERIFIKASI (komposer kosong — prompt terkirim)" atau "⚠ Generate BELUM terverifikasi (…) — otomasi mencoba ulang otomatis".
