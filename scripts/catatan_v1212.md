# NovaCut Studio v1.2.12 — Poster Urut untuk Semua Penyedia (Pola Mivo QRIS)

## Masalah yang kamu hadapi (aku mengerti persis, kawan)

Saat Export & Split **banyak video sekaligus** dengan menu **Template AI** atau **Poster Hollywood (AI) - CloudFlare (gratis)**:
- Kedua menu **membuat SELURUH poster dulu** di awal batch, baru mulai merender
- Karena banyak poster dibuat bersamaan, **poster sering tertukar antar video** — video di-export & split dengan poster milik video lain

## Akar masalah (terdokumentasi di kode sendiri sejak v1.0.75)

1. **Penyedia non-Mivo: prep 2-3 video BERSAMAAN + gerbang DILEWATI** (prep overlap) → poster semua video dibuat duluan di awal batch
2. **setCover GLOBAL saling menimpa**: poster yang baru selesai selalu menimpa "cover global" → video yang sedang berjalan bisa terpasang poster video lain
3. **Jalur render lama membaca cover GLOBAL** (bukan poster milik filmnya sendiri) → tertukar saat prep paralel

Mivo (QRIS) tidak pernah bermasalah karena sejak v1.0.66/75/77: **prep antar-video 1 per 1 + gerbang** "poster video berikutnya baru dibuat saat video sekarang hampir tuntas".

## Perbaikan v1.2.12 — semua penyedia mengikuti pola Mivo

### 1. `posterUrut` = semua penyedia yang butuh cover
- `PREP_CONC = 1` — poster dibuat **SATU PER SATU**, hanya untuk video yang mendekati gilirannya
- **Gerbang Video Berikutnya (gateSisa, bawaan 3)** kini aktif untuk SEMUA penyedia — poster video N+1 baru dibuat saat video N tersisa ≤ gateSisa bagian (video macet tetap tidak menggantung batch — v1.0.77 utuh)
- Tanpa cover (layar judul mati / MP3) → perilaku paralel lama tetap (permintaanmu v1.0.77)

### 2. Poster per-film dari NILAI BALIK, bukan cover global
- Jalur render lama kini memakai **nilai balik `ensureCoverAsset`** (asset film INI) — bukan membaca cover global yang bisa tertimpa → **poster tidak tertukar lagi**

### 3. Feed jujur
- Label baru saat export: **"Mode poster urut: poster tiap video dibuat SATU PER SATU sesuai video yang sedang diproses (pola Mivo) — poster tidak tertukar antar video..."**

### 4. Ekstra Mivo tetap utuh
- Jeda 3 dtk antar video + tunggu poster benar-benar jadi + label "Mode MIVO" — semua tidak berubah

## Uji
- Suite baru `uji_poster_urut.js`: **19 aserti** (semua penyedia urut + PREP_CONC 1 + gerbang + nilai balik + baca cover global HILANG + label + ekstra Mivo utuh + **simulasi pompa**: paralel lama = poster video 2 dibuat di tick pertama; urut = poster video 2-3 baru dibuat setelah video sebelumnya tuntas)
- `uji_antrean_mivo.js` diperbarui (semantik posterUrut) — lulus ✓; 10+ suite lain lulus ✓
- tsc: 5 error lama covers.ts PERSIS sama (0 baru) ✓; DESKTOP=1 build hijau ✓

## Instalasi
Unduh di *Assets* (`NOVACUT-Studio-Setup-1.2.12.exe` / Portable). Jalankan Export & Split banyak video dgn Template AI / Poster Hollywood — label "Mode poster urut" akan tampil dan setiap video memakai poster miliknya sendiri.
