# NovaCut Studio v1.2.4 — Prompt Mage Murni Tanpa Tambahan + Anti Prompt Tergandakan

## Laporan pengguna (v1.2.3, screenshot teks di komposer Mage)
"Kamu belum memperbaiki promptnya — lihat prompt yang kamu masukan ke Mage: 'buat gambar ini … dan dengan **b**buat gambar ini menjadi … no CGI.**ackground** cerah Estetik cinematik bokeh … no CGI.' — teksnya TERGANDAKAN dan tersisap. Aku bilang prompt-nya cukup seperti ini saja: 'buat gambar ini menjadi sebuah poster untuk film dengan judul "…" untuk tulisan judulnya buat kombinasi huruf besar dan kecil yang estetik dan dengan background cerah Estetik cinematik bokeh' — **jangan ditambahkan apa apa lagi**."

## Dua akar masalah
1. **Ekor masih ditambahkan** — handler `mage:web-start` menyisipkan ekor "REAL PHOTOGRAPH…" + aturan tanpa-teks di belakang template. Maunya pengguna: PERSIS template saja.
2. **Prompt TERGANDAKAN/tersisap** — runtime skrip otomasi kini bisa >15 detik (langkah pilih model yang pelan), sementara poll mencoba ulang tiap 15 dtk + event navigasi juga memanggil otomasi → DUA skrip berjalan BERSAMAAN dan mengisi komposer bertumpuk → teks dobel tersisap di tengah kata.

## Perbaikan v1.2.4
1. **Prompt Mage MURNI** — `promptFinal = mp` SAJA di handler Mage: tanpa aturanTanpaTeks, tanpa ekor fotoreal apa pun. `promptMageKhusus` di covers.ts juga berakhir persis di "…cinematik bokeh" (ekorFotorealMage DIHAPUS). Yang masuk Mage kini 1:1 permintaan pengguna:
   > buat gambar ini menjadi sebuah poster untuk film dengan judul "…" untuk tulisan judulnya buat kombinasi huruf besar dan kecil yang estetik dan dengan background cerah Estetik cinematik bokeh
2. **PENJAGA JALAN** — flag `o.jalan`: saat skrip otomasi masih berjalan, panggilan kedua (poll 15 dtk / event navigasi / timer buka) DITOLAK. Flag turun di jalur sukses & jalur gagal (tidak pernah macet).
3. **isiPrompt HAPUS-DULU-LALU-ISI** — untuk komposer contenteditable: `selectAll → delete → insertText` (dulu insertText menyisip di posisi kursor TANPA menghapus isi lama — sumber sisipan tengah kata).
4. **VERIFIKASI duplikat** — setelah isi, potongan awal prompt dihitung: harus muncul **TEPAT 1×**; bila 2× (tergandakan) dianggap gagal → loop mengulang dengan isi bersih.

## Uji
- `uji_mage_web.js` kini **96 aserti** (+9 v1.2.4: promptFinal=mp, penjaga jalan 3 titik, selectAll+delete, cacah===1, template murni berakhir di "bokeh", template Mivo tetap dengan ekor).
- 9 suite lain lulus ✓; tsc 5 error lama covers.ts PERSIS sama (0 baru) ✓; DESKTOP=1 build hijau ✓.

## Instalasi
Unduh di *Assets* (`NOVACUT-Studio-Setup-1.2.4.exe` / Portable). Cek di komposer Mage: teks prompt kini bersih, satu salinan, persis template — tanpa kalimat bahasa Inggris apa pun.
