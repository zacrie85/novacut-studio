# NovaCut Studio v1.2.26 — BOX 1 PROMPT DEFAULT KINI BISA DIEDIT & TERSIMPAN

## Lanjutan permintaanmu, kawan — 2 box prompt di menu "Cover otomatis didepan — Poster Hollywood (AI) — Mivo (QRIS, semi otomatis)"

Dulu Box 1 (prompt default) **TERKUNCI** — cuma bisa dilihat, tidak bisa diganti. Sekarang:

- ✏️ **BOX 1 — PROMPT DEFAULT (BISA DIEDIT)**: klik ke dalamnya, hapus/ganti/tempel teks apa pun — **otomatis tersimpan** (localStorage `novacut.posterPromptDefault`), tetap ada walau aplikasi ditutup-dibuka
- 📦 **BOX 2 — PROMPT BARU KAMU**: seperti sebelumnya, untuk prompt alternatifmu
- ✅ **Ceklis** menentukan box mana yang jadi prompt aktif saat poster AI dibuat (persis perilaku lama)
- 🔄 Tombol **"pulihkan bawaan"** di samping label Box 1 — kembalikan teks default pabrik kapan saja
- 🎬 **Kedua jalur render poster** (normal & NF) kini memakai isi Box 1 — bukan lagi teks pabrik terkunci
- 🛡️ Template jembatan **Mivo TIDAK disentuh sama sekali** — tetap terkunci persis teks lama (janji v1.0.61/v1.2.17 tetap dijaga)

## Penting, kawan — soal teks default baru

Catatan jujur: **teks persis yang kamu minta untuk mengganti default tidak kutemukan di catatan kerjaku** (percakapan sebelumnya terpotong). Solusinya sudah kusediakan: **langsung tempel saja teks barumu ke dalam Box 1** — sekali tempel, tersimpan permanen dan dipakai semua poster AI berikutnya. Atau kirim teksnya ke aku, nanti kubuat jadi bawaan pabrik di rilis berikutnya.

Kalau Box 1 kosongkan → otomatis kembali ke teks bawaan pabrik (pengaman).

## Uji

- `uji_box_prompt.js`: **55 aserti** — +18 aserti baru: Box 1 tidak lagi readonly, terikat `posterPromptDefault`, tersimpan via `simpanPromptDefault`, tombol pulihkan bawaan, muat-awal dari localStorage di 2 panel, `buildPosterPrompt` memakai `def` sebelum bawaan, kedua pemanggil exporter mengirim isi Box 1, tipe + store kompatibel, simulasi lengkap ceklis × Box 1 × Box 2.
- `uji_prompt_default.js`: 10 aserti — aserti readonly dibalik (kini WAJIB bisa diedit).
- **SEMUA 20 suite exit=0** ✓; tsc: 5 error lama covers.ts persis sama (0 baru) ✓; eslint bersih ✓; build desktop hijau ✓.

## Instalasi

Unduh di *Assets* (`NOVACUT-Studio-Setup-1.2.26.exe` / Portable). Tempel prompt-mu di Box 1, ceklis Box 1, buat poster — beres, kawan! 🎨
