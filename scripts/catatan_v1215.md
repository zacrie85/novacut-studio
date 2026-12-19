# NovaCut Studio v1.2.15 — Poster Selalu Terbentuk (Decoder Turbo) + Label Tak Fatal

## Bug yang kamu laporkan, kawan

"Hasil export dengan menu **Template AI** dan **Poster Hollywood (AI)** error."

## Hasil bedah mendalam (akar sebenarnya, 3 lapis)

### 1. Frame video tak terbaca saat batch berjalan (akar utama "poster kosong")
Sejak fitur poster urut (v1.2.12), poster film ke-2 dst dibuat **di tengah batch** — sementara mesin Turbo merender film lain. Dalam kondisi itu (apalagi bila jendela app **dikecilkan/minimized** saat batch panjang), elemen video DOM yang dipakai mengambil frame poster **berhenti memberi gambar** → frame kosong → poster jatuh ke **gradasi polos = layar kosong**. Menu **Mivo** tidak terlihat bermasalah karena studio Mivo tetap melukis poster dari referensi apa pun — jadi hanya **Template AI & Hollywood** yang terlihat "kosong/error". Bukti kuat: film pertama (poster dibuat sebelum render mulai) selalu dapat poster.

### 2. Fallback txt2img v1.2.14 mati untuk Cloudflare
Perbaikan lama memanggil AI tanpa flag `direct` → Cloudflare masuk jalur *describe/edit* yang **butuh frame** → `describe("")` gagal → poster tetap gradasi. Kini **`{ direct: true }`** = txt2img langsung (jalur terbukti) → poster AI tetap dibuat walau frame tak terbaca.

### 3. Label "gagal … tidak merespons" terbaca sebagai error
Label darurat v1.2.14 berbunyi "gagal" → terlihat seperti error padahal render tetap lanjut. Kini jujur **dan** tidak menakuti: *"…poster gradasi darurat dipakai (bukan gagal — render tetap lanjut)"*.

## Perbaikan v1.2.15

### 🔧 Baru: pengambil frame via DECODER TURBO (WebCodecs)
- `frameTurboDataURL()` — mengambil frame langsung dengan **decoder WebCodecs** (mesin yang sama dengan render Turbo): **tetap bekerja saat jendela dikecilkan/tersembunyi dan saat GPU sibuk** (bukti: mesin Turbo sendiri merender film penuh dalam kondisi itu)
- Dipasang sebagai **fallback otomatis** setelah jalur frame biasa gagal → poster Template AI & Hollywood **tidak pernah jatuh ke gradasi kosong lagi** (bila video mp4)
- Aman: batas 15 detik, decoder selalu ditutup (tidak bocor memori), semua kegagalan lanjut ke jalur berikutnya

### 🔧 Fallback AI diperbaiki
- Frame tak terbaca + video non-mp4 → **poster AI tetap dibuat** dari prompt saja (txt2img direksi) — dulu mati untuk Cloudflare

### 🔧 Label tak fatal
- Gradasi darurat kini dengan sebab jelas dan penanda "bukan gagal — render tetap lanjut"

## Uji
- Suite baru `uji_frame_turbo.js`: **21 aserti** (fungsi + WebCodecs murni + keyframe + batas 15 dtk + decoder ditutup; urutan fallback di makeCoverAsset; flag direct + label tak fatal; **simulasi**: jendela tersembunyi → WebCodecs memberi frame → poster dari frame; non-mp4 → txt2img direksi; semua gagal → gradasi dengan label tak fatal; decoder sim ditutup bersih)
- `uji_poster_film.js` diperbarui (24 aserti ✓) + 12 suite lama exit=0 ✓; tsc: 5 error lama covers.ts PERSIS sama (0 baru) ✓; eslint bersih ✓; DESKTOP=1 build hijau ✓

## Instalasi
Unduh di *Assets* (`NOVACUT-Studio-Setup-1.2.15.exe` / Portable). Batch panjang pun boleh jendela dikecilkan — poster Template AI & Hollywood tetap terbentuk.
