# NovaCut Studio v1.2.18 — DUA BOX PROMPT + CEKLIS PEMILIH DEFAULT (Poster Hollywood AI)

## Yang kamu minta, kawan

Pada menu **"Cover otomatis di depan — Poster Hollywood (AI) — Mivo (QRIS, semi otomatis)"**, dibuat **2 box prompt** dengan **ceklis** untuk memilih mana yang dijadikan default:

- **BOX 1 — PROMPT DEFAULT (TERKUNCI)**: menampilkan prompt default yang saat ini dipakai (teks v1.2.17: "buat poster untuk promosi film DARI GAMBAR INI dengan gambar orang sungguhan…"). **Readonly — tidak bisa diedit**, hanya untuk dilihat & diceklis.
- **BOX 2 — PROMPT BARU KAMU**: kolom kosong untuk menulis prompt baru sesukamu.
- **Ceklis di tiap box**: menceklis Box 1 → default terkunci yang dipakai; menceklis Box 2 → prompt barumu yang dipakai. Diceklisnya otomatis tersimpan (ikut proyek), dan kotak box yang aktif ikut menyala (amber = Box 1, biru = Box 2). Ada baris status "Dipakai: Box 1/Box 2" supaya jelas.

Tersedia di **dua tempat**: panel Cover (tab Cover Otomatis) dan Simple Mode.

## Aman & kompatibel

- Pengguna lama yang sudah menulis prompt manual: teksnya **tetap dipakai** (otomatis jadi Box 2 terceklis) — tidak ada perilaku yang berubah tanpa sadar.
- Ceklis Box 2 saat kolomnya masih kosong → aman: aplikasi jatuh ke default terkunci (tidak ada poster tanpa prompt).
- **Template jembatan Mivo tetap TERKUNCI** persis teks v1.0.61 — tidak disentuh sedikitpun (kunci uji "template Mivo TIDAK berubah/TIDAK tersentuh" lulus tanpa diubah).
- Bridge Mage, aturan margin tulisan, penyisipan judul, dan seluruh perilaku export/split v1.2.16–v1.2.17 utuh.

## Uji

- Suite baru `uji_box_prompt.js`: **31 aserti** — helper ceklis + kompatibilitas pengguna lama, 2 panggilan renderer lewat ceklis + label diagnostik, tipe/store/persist, UI dua panel (Box 1 readonly + 2 ceklis tepat 1×), **jaminan keras template Mivo v1.0.61 utuh**, plus simulasi logika (baru/lama/ceklis menang/kosong-aman).
- `uji_prompt_default.js` diperbarui ke UI 2 box (10 aserti ✓).
- **SEMUA 18 suite exit=0** ✓; tsc: 5 error lama covers.ts persis sama (0 baru) ✓; eslint bersih ✓; build desktop hijau ✓.

## Instalasi

Unduh di *Assets* (`NOVACUT-Studio-Setup-1.2.18.exe` / Portable). Buka Cover Otomatis → gaya 🎬 Poster Hollywood (AI): langsung tampak **BOX 1 (default terkunci)** dan **BOX 2 (prompt baru)** — ceklis salah satunya, dan poster dibuat sesuai box yang diceklis.
