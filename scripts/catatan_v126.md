# NovaCut Studio v1.2.6 — Klik NYATA tombol "+" + Intersep Dialog Pilih File (referensi pasti masuk)

## Laporan pengguna (v1.2.5, 2 screenshot)
"Masih belum ada gambar referensi yang kamu masukan ke dalam mage nya — hanya ada prompt saja. Karena tidak ada gambar referensi jadinya cover yang dibuat tidak sesuai. Tanda + itu untuk memasukan gambar referensi tapi kamu tidak memasukannya."
Feed hasil: "⚠ Poster AI teks-saja — edit frame gagal" (poster tanpa frame video).

## Akar masalah (kenapa v1.2.5 masih gagal)
Klik sintetis (`dispatchEvent`) **tidak dianggap klik pengguna oleh Chromium** → Mage tidak pernah membuka pemilih file → `input[type=file]` bahkan **belum ada di DOM** saat cara lama mencari/menyetelnya. Semua cara suntik (File sintetis, paste, drop) diabaikan; tombol "+" tidak pernah benar-benar "diklik".

## Perbaikan v1.2.6 — unggah 2 lapis via mesin Chrome (CDP)
1. **Lapis cepat**: bila `input[type=file]` sudah ada → `DOM.setFileInputFiles` (file ASLI, event change terpercaya).
2. **Lapis utama — KLIK NYATA + INTERSEP DIALOG** (persis alur Puppeteer file chooser):
   - `Page.enable` + `Page.setInterceptFileChooserDialog {enabled: true}`
   - Tombol **"+"** (jalur pilihan pengguna), **"Reference"**, dan ikon unggah dicari otomatis (koordinat pusat elemen) lalu **diklik dengan `Input.dispatchMouseEvent`** (mousePressed + mouseReleased) — input **terpercaya level mesin Chrome**; Mage melihatnya sebagai klik pengguna sungguhan
   - Mage meminta pemilih file → **dialog native DITANGKAP** (tidak pernah muncul/membekukan) → event **`Page.fileChooserOpened`** memberi `backendNodeId`
   - `DOM.setFileInputFiles({files: [REFERENSI-frame.png], backendNodeId})` → file masuk pada input yang **baru dibuat Mage saat itu juga** → thumbnail muncul
3. **Intersep dimatikan** (`enabled: false`) setelah fase unggah — klik "+" manual pengguna tetap normal.
4. Feed status jujur: "✓ Frame referensi disetel mesin Chrome — CDP klik '+' + intersep dialog" → "✓ Gambar referensi masuk & TERVERIFIKASI (thumbnail terlihat)"; kalau gagal, alasannya diberi tahu apa adanya + instruksi manual.
5. Urutan tetap permintaan pengguna: (1/4) model → jeda 1 dtk → (2/4) gambar → jeda 1 dtk → (3/4) prompt → (4/4) Generate + panen.

## Uji
- `uji_mage_web.js` kini **117 aserti** (+9 v1.2.6: intersep dialog, event fileChooserOpened, klik nyata 2 fase, backendNodeId, koordinat tombol, intersep off setelah unggah, feed klik nyata, lapor cara CDP nyata).
- 9 suite lain lulus ✓; tsc 5 error lama covers.ts PERSIS sama (0 baru) ✓; DESKTOP=1 build hijau ✓.

## Instalasi
Unduh di *Assets* (`NOVACUT-Studio-Setup-1.2.6.exe` / Portable). Feed fase 2 kini: "🤖 (2/4): memasukkan gambar referensi — klik tombol + secara NYATA via mesin Chrome…" lalu "✓ Frame referensi disetel mesin Chrome — CDP klik '+' + intersep dialog" dan thumbnail terlihat di komposer sebelum prompt diketik.
