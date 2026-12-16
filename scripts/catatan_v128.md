# NovaCut Studio v1.2.8 — Gerbang Bocor Ditutup (Verifikasi Ketat) + Urutan Klik Persis Pengguna

## Laporan pengguna (v1.2.7)
"Masih gagal — gambar referensinya belum masuk juga, Akan tetapi prompt masuk dan model dipilih serta di-generate. Padahal seharusnya kamu tunggal mengklik box tempat memasukan prompt dan kemudian tinggal mem-paste gambar referensi; baru setelah itu kamu klik lagi kolom untuk memasukan prompt dan baru kemudian prompt dimasukan."

## Akar masalah yang ditemukan: GERBANG BOCOR (false positive)
Verifikasi lama menghitung **SEMUA `<img>` di seluruh halaman** untuk mendeteksi thumbnail referensi. Avatar/thumbnail halaman Mage yang kebetulan termuat saat pengecekan ikut dihitung → otomasi SALAH yakin "gambar sudah masuk" → gerbang terbuka → prompt/model/generate jalan TANPA gambar. Persis laporanmu.

## Perbaikan v1.2.8
### 1. Verifikasi KETAT (gerbang tak bisa bocor lagi)
- **Area komposer** didefinisikan (`kotKomposer`): kotak prompt + tombol-tombolnya
- Hanya `<img>` **di dalam area itu** yang dihitung, **ukuran ≥28px** (avatar/ikon halaman tak mungkin ikut dihitung)
- Snapshot awal & cek ulang sama-sama ketat (skripSnapImg, skripCekGambar, skripGambarMage)
- Komposer tak ketemu = TIDAK terverifikasi → gerbang MENUTUP (bukan lolos)
- Pola lama "semua-img halaman" DIHAPUS (diuji oleh suite)

### 2. Urutan klik persis deskripsimu
1. **KLIK NYATA kotak prompt** (CDP terpercaya) →
2. **Ctrl+V** (gambar referensi sudah di clipboard) → verifikasi ketat thumbnail di komposer
3. **Klik LAGI kolom prompt** (klik nyata CDP) →
4. **Prompt dimasukan** → model GPT Image 2.5 Flare → Generate (urutan v1.2.7 tetap)

## Uji
- `uji_mage_web.js` kini **138 aserti** (+10 v1.2.8: area komposer, ambang 28px, komposer-tak-ketemu=gerbang-tutup, snapshot/cek konsisten ketat, pola lama HILANG, koordinat kotak prompt, klik nyata ×3 pasang, urutan klik box→paste→klik-lagi→prompt).
- 10 suite lain lulus ✓; tsc 5 error lama covers.ts PERSIS sama (0 baru) ✓; DESKTOP=1 build hijau ✓.

## Instalasi
Unduh di *Assets* (`NOVACUT-Studio-Setup-1.2.8.exe` / Portable). Bila gambar benar-benar tak bisa masuk, feed kini WAJIB berkata "⚠ Gambar referensi BELUM masuk (percobaan N/3) — prompt TIDAK dikirim…" — prompt/model/generate tidak mungkin jalan tanpa gambar lagi.
