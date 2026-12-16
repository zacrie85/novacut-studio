# NovaCut Studio v1.2.7 — Urutan Baru: Gambar Dulu → Gerbang → Prompt → Model Terakhir + Ctrl+V Nyata

## Permintaan pengguna (v1.2.6)
1. "Bagaimana kalau kamu rubah urutannya — masukan dulu gambar, dan jika gambarnya tidak masuk maka proses memasukan promptnya tidak bisa jalan; jika gambar dan prompt sudah masuk barulah memilih model GPT 2.5 nya."
2. "Pertama kamu pasti mengambil gambar referensi dari video yang akan diproses — gambar referensi itu kamu CTRL+C dan kemudian CTRL+V di magenya, baru kemudian masukan promptnya."

## Perubahan v1.2.7
### Urutan baru (persis permintaan)
1. **(1/4) GAMBAR** — frame referensi dimasukkan lebih dulu
2. **GERBANG KERAS** — jika gambar belum masuk: **prompt TIDAK dikirim** (percobaan dihitung maksimal 3; gagal semua → otomasi berhenti total + instruksi manual, hasil tetap dipanen otomatis)
3. **(2/4) PROMPT** — Generate DITAHAN (tidak diklik di fase ini)
4. **(3/4) MODEL GPT Image 2.5 Flare** — dipilih TERAKHIR, setelah gambar+prompt masuk
5. **(4/4) GENERATE** — baru diklik setelah gambar+prompt+model lengkap

### Jalur clipboard (persis cara manual pengguna)
- Frame dari video **disalin ke clipboard OS** (`clipboard.writeImage` — setara Ctrl+C otomatis)
- Komposer difokus → **Ctrl+V ASLI** dikirim via CDP `Input.dispatchKeyEvent` (input terpercaya level mesin Chrome — perintah paste native browser berjalan dengan data gambar clipboard)
- **Diverifikasi langsung** (diff snapshot): thumbnail muncul → lanjut; belum → lapis lama tetap dicoba (input-file langsung, klik nyata "+" + intersep dialog, fallback in-page)

## Uji
- `uji_mage_web.js` kini **128 aserti** (+11 v1.2.7: clipboard+nativeImage, Ctrl+V nyata 4 event V/Ctrl, fokus komposer, verifikasi Ctrl+V, urutan kode gambar→prompt→model→generate, gerbang "prompt TIDAK dikirim", berhenti total + instruksi manual, Generate ditahan di fase prompt, skripGenerateMage terpisah, gerbang komposer).
- 10 suite lain lulus ✓; tsc 5 error lama covers.ts PERSIS sama (0 baru) ✓; DESKTOP=1 build hijau ✓.

## Instalasi
Unduh di *Assets* (`NOVACUT-Studio-Setup-1.2.7.exe` / Portable). Feed kini: "(1/4): memasukkan gambar referensi — clipboard Ctrl+C → Ctrl+V nyata…" → bila gambar belum masuk: "⚠ otomasi BERHENTI DI SINI: prompt TIDAK dikirim…" → setelah gambar masuk: "(2/4) prompt → (3/4) model → (4/4) Generate".
