# NovaCut Studio v1.2.27 — BINGKAI JUDUL BARU "LIVE NEON" (banner Part di bawah)

## Permintaanmu, kawan — IYA, MENGERTI & SUDAH JADI! ✅

Yang kamu maksud: frame seperti gambar referensi "LIVE STREAMING" (neon magenta-biru + banner hexagon menyala), tapi:
1. Tulisan "LIVE STREAMING" diganti **slot Part/Episode/Bagian** → otomatis mengikuti setelan label di menu Teks (Part N/M, Episode N/M, Bagian N/M, EPS NN, EP NN)
2. **Posisinya pindah ke BAWAH** → banner hexagon menggantung di bawah kotak judul
3. **Ukuran frame mengikuti tulisan judul** → kotak otomatis melebar/meninggi mengikuti panjang & banyak baris judul (bisa diatur juga lewat slider Lebar/Tinggi)

## Jadi begini hasilnya

Bingkai baru bernama **"Live Neon"** di menu **BINGKAI JUDUL** (langkah Teks, sekarang 27 gaya):
- 🟣🔵 Bingkai neon **dua warna** persis referensi: magenta di kiri menyambung biru di kanan, plus garis neon dalam samar & efek bersinar
- ⬢ **Banner hexagon ber-chevron** (»> ... <<<) menggantung **di bawah** kotak judul, diisi gelap agar teks jelas, bordir neon magenta→biru
- 🔢 Isi banner = **teks Part/Episode/Bagian otomatis** ("»> PART 12/21 <<<") — aktifkan "Teks Part Otomatis" di menu Teks; label mengikuti pilihan Part/Episode/Bagian/Eps/EP kamu
- 📐 Kotak bingkai **mengikuti panjang & lebar tulisan judul** (perilaku bingkai judul) — judul 2 baris → kotak memanjang tinggi, banner tetap menempel di bawahnya
- 🛡️ Posisi judul dijepit pintar: banner **tidak pernah terpotong tepi bawah layar** (ruang banner ikut dihitung)

## Cara pakai

Langkah **Teks** → **BINGKAI JUDUL** → pilih **"Live Neon"** (paling bawah deretan) → aktifkan **Teks Part Otomatis** + pilih label (Part/Episode/Bagian) → judul & banner langsung tampil di pratinjau. Sama persis hasilnya di Export & Split (satu jalur gambar, WYSIWYG).

## Uji

- Suite baru `uji_bingkai_live.js`: **29 aserti** — pendaftaran gaya, frameBottomExtraFrac 0.72, bentuk hexagon + chevron kiri/kanan, gradien dua warna, banner hanya saat teks part ada, interior tetap kosong (video terlihat), jepitan bawah engine, jalur komposit otomatis exporter/UI, thumbnail WYSIWYG, simulasi geometri ruang banner tepat muat.
- **SEMUA 21 suite exit=0** ✓; tsc: 5 error lama covers.ts persis sama (0 baru) ✓; eslint bersih ✓; build desktop hijau ✓.

## Instalasi

Unduh di *Assets* (`NOVACUT-Studio-Setup-1.2.27.exe` / Portable). Selamat mencoba, kawan! 🎬
