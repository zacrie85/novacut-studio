# NovaCut Studio v1.2.20 — PANJANG NAMA VIDEO HASIL EXPORT & SPLIT SAMPAI 150 HURUF

## Yang kamu minta, kawan — dan jawabannya: BENAR!

Benar, nama video yang panjang **terpotong sebagian** di versi sebelumnya:
- v1.2.19: dipotong di **80 huruf**
- v1.2.18 ke bawah: dipotong di **48 huruf**

Sekarang (v1.2.20): **batas 150 huruf** — judul panjang tidak terpotong lagi (selama ≤ 150 huruf, nama tampil UTUH).

Contoh: judul 150 huruf → file bernama `JUDUL-SANGAT-PANJANG...150-huruf-utuh 1`, `... 2`, dst. Judul di atas 150 huruf dipotong rapi di batas 150 (tidak ada lagi pemotongan di 48/80).

## Resume makin pintar — cek 3 generasi nama

Saat melanjutkan batch, aplikasi mengecek nama **baru (150)** dulu, lalu **nama v1.2.19 (dipotong 80)**, lalu **nama lama v≤1.2.18 (`judul-bagian-n-total`)** — batch yang dibuat versi mana pun tetap bisa dilanjutkan tanpa render ulang, dan file yang sudah ada tetap tampil di daftar hasil dengan nama aslinya.

## Aman

- Format "JUDUL N" (tanpa "-", tanpa "bagian", tanpa total) **tidak berubah** — hanya batas panjangnya dinaikkan.
- Karakter ilegal nama file tetap dibersihkan, spasi/tab berurutan tetap dirapatkan, judul kosong tetap fallback "video".
- `slugify` (48) **tidak disentuh** — dipakai khusus untuk mencocokkan file lama.
- Label "Bagian n/total" di dalam video, template jembatan Mivo (teks v1.0.61 terkunci), prompt default + 2 box prompt, dan seluruh perilaku export/split v1.2.16–v1.2.19 tetap utuh.
- Catatan kecil: Windows menyimpan file dengan batas panjang total folder+nama ~260 karakter — bila folder hasil sangat dalam, pakai folder pendek (mis. `D:\HASIL`) agar nama 150 huruf aman tersimpan.

## Uji

- `uji_nama_file.js` diperbarui: **37 aserti** — batas 150 + param maks, judul 150 huruf UTUH, judul 200 huruf → potong di 150, resume 3 generasi (150/80/lama), slugify tetap 48, format "JUDUL N" utuh, jaminan keras Mivo.
- **SEMUA 19 suite exit=0** ✓; tsc: 5 error lama covers.ts persis sama (0 baru) ✓; eslint bersih ✓; build desktop hijau ✓.

## Instalasi

Unduh di *Assets* (`NOVACUT-Studio-Setup-1.2.20.exe` / Portable). Render batch seperti biasa — judul panjang kini utuh sampai 150 huruf.
