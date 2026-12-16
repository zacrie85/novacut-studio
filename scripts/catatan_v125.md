# NovaCut Studio v1.2.5 — Gambar Referensi Masuk via Mesin Chrome + Urutan Baru Model → Gambar → Prompt

## Laporan pengguna (v1.2.4, screenshot + video "tidak ada gambar referensi yang masuk")
"Aku sudah lihat — kamu tidak memasukan (mempaste) gambar referensi ke dalam prompt-nya. Step by step-nya: pertama pilih dulu 'GPT Image 2.5 Flare', kasih jeda 1 detik; kedua masukkan dulu gambar referensinya, kasih jeda 1 detik lagi; ketiga baru masukkan prompt-nya, kemudian baru deh dibuat gambarnya (Generate) dan ambil gambarnya."

## Temuan dari video
- Model "GPT Image 2.5 Flare" ✓ dan prompt bersih satu salinan ✓ (v1.2.3/v1.2.4 SUKSES)
- TAPI **tidak ada thumbnail gambar referensi** di komposer — ketiga cara unggah lama (set File sintetis + change buatan, klik tombol, paste/drop) diabaikan Mage diam-diam; status sempat bilang "masuk" padahal tidak (tidak ada VERIFIKASI).

## Perbaikan v1.2.5
1. **URUTAN BARU persis permintaan pengguna** — otomasi dipecah 3 fase yang diorkestrasi main process:
   (1/4) pilih model "GPT Image 2.5 Flare" → **jeda 1 detik** → (2/4) masukkan gambar referensi → **jeda 1 detik** → (3/4) masukkan prompt → (4/4) Generate ("Generate"/"Buat" keduanya dicocokkan) → panen hasil. Tiap fase tercatat di feed status.
2. **Unggah via MESIN CHROME (CDP)** — cara utama kini `DOM.setFileInputFiles` lewat `webContents.debugger` (cara resmi Puppeteer `uploadFile`): **file ASLI** REFERENSI-frame.png disetel oleh mesin Chrome sendiri pada `input[type=file]` (termasuk yang tersembunyi) dan event `change`-nya **TERPERCAYA** — identik dengan hasil memilih file manual; Mage tidak bisa mengabaikannya. Debugger dipasang sekali dan dipakai ulang tiap giliran.
3. **Fallback in-page tetap ada**: set input → klik tombol **Reference**/**"+"** → paste/drop — tetap dicoba bila CDP tak menemukan input.
4. **VERIFIKASI NYATA (thumbnail)** — sebelum unggah, daftar `<img>` disnapshot; setelah unggah, dicari **`<img>` BARU yang muncul** (thumbnail pratinjau). Feed status kini hanya bilang "✓ Gambar referensi masuk & TERVERIFIKASI" kalau thumbnail benar-benar terlihat; kalau tidak → peringatan jelas + cek ulang hingga ~3 detik.
5. **Tanpa dialog native** — semua fase dijalankan TANPA userGesture (`executeJavaScript(..., false)`): klik sintetis TIDAK PERNAH membuka dialog pemilih file yang membekukan otomasi.
6. Tombol "Buat" (UI Indonesia) kini dicocokkan regex kirim selain "Generate".

## Uji
- `uji_mage_web.js` kini **108 aserti** (+12 v1.2.5: dasarMage 3 fase, CDP `DOM.setFileInputFiles`, debugger 1.3, snapshot img, verifikasi thumbnail, tombol Plus, lokasi file utk CDP, TANPA userGesture, jeda 1 dtk ×2 persis permintaan, status fase 1/4→2/4→3/4, lapor TERVERIFIKASI, tombol "Buat"; plus aserti urutan fase dari jalankanOtomasiMage).
- 9 suite lain lulus ✓; tsc 5 error lama covers.ts PERSIS sama (0 baru) ✓; DESKTOP=1 build hijau ✓.

## Instalasi
Unduh di *Assets* (`NOVACUT-Studio-Setup-1.2.5.exe` / Portable). Feed status kini: "(1/4) pilih model…" → jeda → "(2/4) memasukkan gambar referensi…" → **"✓ Gambar referensi masuk & TERVERIFIKASI (thumbnail terlihat) — CDP file asli"** → jeda → "(3/4) memasukkan prompt…" → "✓ Tombol Generate/Buat diklik…". Kalau gambar tak terverifikasi, feed memberi instruksi unggah manual yang jelas.
