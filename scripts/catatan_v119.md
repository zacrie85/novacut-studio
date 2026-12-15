# NovaCut Studio v1.1.9 — Otomasi Mage Web BENAR-BENAR Semi-Otomatis (ala Mivo)

## Laporan pengguna
"Kenapa browsernya tidak semi-otomatis seperti Mivo (QRIS · semi-otomatis)? Harusnya sama: begitu Export & Split ditekan, browser terbuka, kemudian aplikasi memasukkan gambar referensi DAN prompt-nya otomatis."

## Akar (dibuktikan lewat inspeksi DOM ASLI mage.space dengan browser headless)
1. **v1.1.8 hanya menyentuh input file yang TERLIHAT** — komposer mage.space menyembunyikan input aslinya di balik tombol ikon → unggahan otomatis tidak pernah kena.
2. **Otomasi v1.1.8 ditandai "selesai" padahal komposer belum ketemu** (halaman marketing/login belum siap) → tidak pernah dicoba ulang → pengguna hanya melihat browser kosong.
3. **v1.1.8 memuat landing marketing** (`https://mage.space/`) — padahal komposer (prompt + referensi) hanya ada di **shell app untuk pengguna LOGIN** (komposer Mage gaya chat: "Ask for a video, an ad, a campaign, anything…").

## Perbaikan v1.1.9 (multi-strategi + gerbang, hasil inspeksi nyata)
- **Muat langsung shell app**: `https://www.mage.space/explore` — komposer ada di sini setelah login (login tersimpan di sesi persist:mage, cukup sekali).
- **GERBANG OTOMASI**: komposer dicari dengan skor (terlihat di viewport + bukan kartu contoh di dalam `<a>/<article>` + terbesar). **Bila belum ketemu → otomasi TIDAK ditandai selesai** → status "⏳ Komposer belum ketemu — login dulu bila diminta (login tersimpan)" → poll mencoba ulang otomatis tiap 15 dtk sampai siap (persis alur coba-ulang Mivo v1.0.65).
- **Prompt otomatis**: React setter (textarea/input) ATAU `execCommand('insertText')` (contenteditable) — diverifikasi dari nilai.
- **Gambar referensi 3 strategi berurutan**:
  1. **SEMUA `input[type=file]` termasuk TERSEMBUNYI** (perbaikan akar #1);
  2. klik tombol Reference/Upload/Attach (klik nyata pointer+mouse+click) → cari input lagi;
  3. **PASTE `ClipboardEvent` + DROP `DragEvent` langsung ke komposer** — komposer gaya chat hampir selalu menerima gambar dari clipboard.
- **Generate/Send otomatis**: tombol dicari di DALAM kontainer komposer dulu, lalu di PARUH BAWAH layar (aria/teks Generate/Dream/Create/Send/Run/Submit) — klik nyata + verifikasi 3×.
- Langkah yang tidak kena tetap ada jalur manual (prompt di clipboard, frame di folder NOVACUT-Mage, hasil tetap dipanen otomatis — panen 3 lapis + folder + will-download v1.1.8 utuh).

## Uji
- Suite `uji_mage_web.js` diperluas: **57 aserti** (+9 aserti v1.1.9: /explore, skor komposer, bukan kartu contoh, execCommand, paste/drop, paste-komposer, unggahSemua tersembunyi, gerbang, kirimDalam+bottom-half, regex kirim).
- 11 suite lulus ✓; tsc 5 error lama covers.ts PERSIS sama (0 baru) ✓; DESKTOP=1 build hijau ✓; sintaks main.cjs OK (node --check) ✓.

## Instalasi
Unduh installer di *Assets* (`NOVACUT-Studio-Setup-1.1.9.exe` / Portable).

## Catatan
Tahap 3 (auto-upload: safeStorage, chunked resumable, YouTube/TikTok/Instagram/Webhook) & Tahap 4 (UploadPanel + metadata/hashtag) menyusul.
