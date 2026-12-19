# NovaCut Studio v1.2.14 — Poster Tidak Pernah Kosong + Judul Gaya Film Layar Lebar

## Bug yang kamu laporkan, kawan

"Template AI" dan "Poster Hollywood (AI) - CloudFlare" kini membuat cover **sesuai urutan** (perbaikan v1.2.12 berhasil ✓) — tetapi **poster tidak muncul: hanya layar kosong**.

## Akar masalah (dicek mendetail)

Sejak v1.2.12 poster dibuat **satu per satu saat video lain masih merender** (pola Mivo). Di momen itu **decoder GPU sibuk** merender → pengambilan frame video (`grabFrame`) sering gagal/beku →
- **Poster Hollywood**: dulu kode `if (frameUrl) {...}` membuat **AI DILEWATI SAMA SEKALI** bila frame gagal → jatuh ke **gradasi polos = layar kosong**
- **Template AI (klasik)**: bila adegan gagal diambil → juga **gradasi polos**

## Perbaikan v1.2.14 — poster TIDAK PERNAH kosong

### 1. grabFrame tahan banting
- Tunggu frame makin lama tiap percobaan: **1,2 → 2,4 → 3,6 detik**
- **Gambar ulang bertahap** (4×, jeda 300 ms) sampai frame benar-benar ada di kanvas
- Muat video lebih sabar (8 detik) — decoder sibuk tak lagi membuat poster gagal

### 2. Hollywood tanpa frame → poster AI TETAP dibuat
- Bila frame gagal diambil, AI kini **tetap dipanggil dengan PROMPT SAJA** (pola txt2img yang sudah terbukti di jalur latar) → poster Hollywood selalu ada, bukan layar kosong

### 3. Feed jujur
- Bila benar-benar jatuh ke gradasi darurat (AI juga tidak merespons), sebabnya **tampil di baris video**: *"Frame video gagal diambil & AI tidak merespons — poster gradasi darurat digunakan (judul tetap ditulis)"* — tidak ada lagi poster kosong diam-diam

### 4. BARU: Judul poster gaya FILM LAYAR LEBAR
- Dulu judul poster **KAPITAL SEMUA** (`.toUpperCase()`)
- Kini **gabungan huruf besar-kecil ala poster bioskop**: kata penting kapital, kata sambung kecil, kata pertama & terakhir selalu kapital
  - "NGAMEN KELILING DUNIA" → **Ngamen Keliling Dunia**
  - "the lord of the rings" → **The Lord of the Rings**
  - "surat untuk ibu di desa" → **Surat untuk Ibu di Desa**
  - akronim tetap kapital: **AI**, **HD**; gaya **iPhone** dihormati

## Uji
- Suite baru `uji_poster_film.js`: **24 aserti** (txt2img tanpa frame + urutan jalur; grabFrame tahan banting 2 tarikan; pesan darurat jujur; judulGayaFilm 7 kasus nyata; **simulasi**: frame gagal + AI ok → POSTER AI; decoder telat 3× → gambar ulang mendapat frame)
- 13 suite lama exit=0 ✓; tsc: 5 error lama covers.ts PERSIS sama (0 baru) ✓; eslint bersih ✓; DESKTOP=1 build hijau ✓

## Instalasi
Unduh di *Assets* (`NOVACUT-Studio-Setup-1.2.14.exe` / Portable). Export & Split banyak video dengan Template AI / Poster Hollywood → poster selalu terbentuk + judul bergaya poster film.
