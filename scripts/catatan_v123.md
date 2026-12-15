# NovaCut Studio v1.2.3 — Anti Salah Klik 2.6 + Prompt Khusus Mage Anti-Kartun

## Dua laporan pengguna (v1.2.2)
1. "Kamu malah memilih 'GPT Image 2.6 Flare', bukan 'GPT Image 2.5 Flare' — dan kenapa hasil gambar yang dihasilkan menjadi cartoon?"
2. "Pertama pilih 'GPT Image 2.5 Flare'. Kedua prompt-nya diubah menjadi seperti ini khusus untuk Mage: 'buat gambar ini menjadi sebuah poster untuk film dengan judul "..." untuk tulisan judulnya buat kombinasi huruf besar dan kecil yang estetik dan dengan background cerah Estetik cinematik bokeh'"

## Akar salah klik 2.6
Filter lama `/2\.5/ + /flare/` bisa kena **elemen wadah** yang teksnya mencakup dua baris sekaligus ("GPT Image **2.6** Flare" berada di ATAS "2.5 Flare" dalam daftar tersaring) → klik di **titik tengah wadah** mendarat di baris 2.6. Verifikasi baca balik sebenarnya sudah menolak 2.6 (frasa "2.5" tak ada), tapi tiap percobaan ulang mengulang klik yang salah — akhirnya 2.6 tetap terpilih.

## Perbaikan v1.2.3
1. **Frasa utuh**: opsi dicari dengan `/gpt\s*image\s*2\.5\s*flare/i` (baris "2.6 Flare" tidak mungkin cocok frasa ini).
2. **Anti wadah**: elemen yang teksnya memuat "2.6" DITOLAK — wadah lintas-baris tereliminasi; elemen TERPENDEK = span judul/baris 2.5 Flare sendiri.
3. **Tanpa scrollIntoView** pada opsi model — daftar virtualized bisa mendaur ulang node saat scroll sehingga klik mendarat di baris lain; opsi hanya diklik saat benar-benar tampil.
4. **Verifikasi frasa**: tombol model dibaca ulang — harus frasa "GPT Image 2.5 Flare" utuh; "GPT Image 2.6 Flare" otomatis dianggap gagal → diulang (maks 3×) → catatan feed.
5. **Prompt khusus Mage** (PERSIS permintaan pengguna, judul diisi otomatis dari nama file video):
   > buat gambar ini menjadi sebuah poster untuk film dengan judul "…" **untuk tulisan judulnya buat kombinasi huruf besar dan kecil yang estetik** dan dengan background cerah Estetik cinematik bokeh
6. **Ekor anti-kartun diperkuat (khusus Mage)** — karena keluhan cartoon:
   > The result must look like a REAL PHOTOGRAPH (photorealistic): real people with natural skin texture, real hair and fabric, shot on a professional cinema camera — no cartoon, no anime, no illustration, no 3D render, no CGI.
7. **Mivo TIDAK berubah** (template v1.0.61 + ekor fotoreal lama).

## Uji
- `uji_mage_web.js` kini **87 aserti** (+7 v1.2.3: frasa+anti-2.6, verifikasi frasa, judulBersih, frasa baru "untuk tulisan judulnya buat kombinasi…", ekorMage diperkuat, promptMageKhusus, Mivo tak berubah; plus aserti negatif TANPA scrollIntoView).
- 10 suite lain lulus ✓; tsc 5 error lama covers.ts PERSIS sama (0 baru) ✓; DESKTOP=1 build hijau ✓.

## Instalasi
Unduh di *Assets* (`NOVACUT-Studio-Setup-1.2.3.exe` / Portable). Feed status akan menampilkan: "✓ Model Mage dipilih otomatis: GPT Image 2.5 Flare" — kalau masih ada klik yang meleset, tiap percobaan tercatat ("model coba 1/2/3: …").
