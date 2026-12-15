# NovaCut Studio v1.2.1 — Model GPT Image 2.5 Flare + Prompt Sama dengan Mivo

## Laporan pengguna (v1.2.0 berhasil jalan!)
"Berhasil — akan tetapi pilihan modelnya dan promptnya belum sesuai: harusnya modelnya 'GPT Image 2.5 flare' tetapi yang dipakai 'Mango 4', dan promptnya harusnya disamakan dengan prompt yang di pakai di Mivo: 'buat gambar ini menjadi sebuah poster untuk film dengan judul "..." dengan huruf besar dan kecil yang estetik dan dengan background cerah Estetik cinematik bokeh The result must look like a REAL PHOTOGRAPH (photorealistic) — no cartoon, no anime, no illustration, no 3D render.'"

## Perbaikan v1.2.1
1. **Pilih model otomatis** — skrip otomasi Mage kini MENCET tombol model (pemicu "Mango 4 ▾" / pemicu model apa pun di komposer), menunggu daftar terbuka, lalu memilih **"GPT Image 2.5 Flare"** (opsi *flare* didahulukan; cadangan: opsi "GPT Image" mana pun). Bila daftar/tombol tak ketemu: dicatat di feed status danGenerate tetap jalan dengan model bawaan — otomasi tidak pernah macet karena langkah ini.
2. **Prompt Mivo & Mage kini IDENTIK** — template dengan **judul video otomatis** + ekor fotoreal `The result must look like a REAL PHOTOGRAPH (photorealistic) — no cartoon, no anime, no illustration, no 3D render.` kini DIPAKAI BERSAMA dua jembatan (`promptPosterBridges` di covers.ts). Dulu: Mage memakai prompt poster panjang generik (tanpa judul) — itulah yang terlihat di screenshot.
3. **Pengaman ekor ganda** — handler jembatan (Mivo & Mage) hanya menambah ekor fotoreal bila prompt belum membawanya (template v1.2.1 sudah membawa ekor → tidak terjadi "REAL PHOTOGRAPH… REAL PHOTOGRAPH…").
4. **Status tampil di feed**: "✓ Model Mage dipilih otomatis: GPT Image 2.5 Flare" — pengguna melihat model yang benar terpilih, bukan menebak.

## Uji
- `uji_mage_web.js` kini **72 aserti** (+9 aserti v1.2.1: pengaman ekor ×2 handler, pilihModel, target GPT Image + Flare, urutan sebelum Generate, status model, ekorFotoreal, template bersama, Mage memakai template judul).
- 8 suite lain lulus ✓; tsc 5 error lama covers.ts PERSIS sama (0 baru) ✓; eslint bersih ✓; DESKTOP=1 build hijau ✓.

## Instalasi
Unduh di *Assets* (`NOVACUT-Studio-Setup-1.2.1.exe` / Portable). Setelah update: Export & Split → browser Mage terbuka → model otomatis GPT Image 2.5 Flare → prompt Mivo (judul otomatis) terisi → Generate diklik otomatis.
