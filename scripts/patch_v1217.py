# -*- coding: utf-8 -*-
# v1.2.17 — GANTI PROMPT DEFAULT poster (permintaan pengguna) untuk menu
# "Cover otomatis di depan — Poster Hollywood (AI) — Mivo (QRIS, semi otomatis)".
# Dua tempat diganti: (1) POSTER_PROMPT_DEFAULT (dipakai jalur Hollywood AI saat
# kolom prompt kosong + tampil sbg placeholder di SimpleMode & CoverPanel);
# (2) template promptPosterBridges — prompt yang DIKIRIM langsung ke studio Mivo
# per film (judul video tetap disematkan otomatis + ekor fotoreal dipertahankan).
# Teks pengguna dipakai persis; typo "sekiling" → "sekeliling".
import io

p = "/home/z/my-project/src/lib/editor/covers.ts"
s = io.open(p, encoding="utf-8").read()

# ---------- 1) POSTER_PROMPT_DEFAULT ----------
lama = '''export const POSTER_PROMPT_DEFAULT =
  "BUAT POSTER FOTOREALISTIS DARI ADEGAN YANG DIAMBIL DARI VIDEO — hasil harus tampak seperti FOTO ASLI (bukan kartun, bukan ilustrasi, bukan anime): orang nyata dengan kulit, rambut, dan tekstur alami, sesuai adegan yang ada di video (adegan diambil dari detik 5 sampai detik 30). SENTUHAN AI REALISTIS hanya pada gaya: pencahayaan sinematik dramatis, gradasi warna ala film bioskop, sedikit rim light dan atmosfer halus, komposisi poster profesional. Rasio poster 9:16, area atas dan bawah agak lega untuk judul yang akan ditambahkan aplikasi.";'''
baru = '''// v1.2.17: prompt DEFAULT ganti sesuai permintaan pengguna (menu Poster Hollywood
// (AI) — Mivo QRIS semi otomatis): orang sungguhan + tulisan huruf besar-kecil
// dgn "font cinematik 3d" + frame di sekeliling poster + background sesuai tema
// judul + efek bokeh. Placeholder UI (SimpleMode & CoverPanel) ikut otomatis.
export const POSTER_PROMPT_DEFAULT =
  "buat poster untuk promosi film DARI GAMBAR INI dengan gambar orang sungguhan dan gabungan tulisan huruf besar dan kecil menggunakan \\"font cinematik 3d\\" dengan frame di sekeliling poster, untuk background nya berikan efek sesuai dengan tema judul posternya dan efek bokeh";'''
assert s.count(lama) == 1, "anchor POSTER_PROMPT_DEFAULT"
s = s.replace(lama, baru)
print("default ✓")

# ---------- 2) template promptPosterBridges (jalur Mivo) ----------
lama = '''      ? `buat gambar ini menjadi sebuah poster untuk film dengan judul "${judulBersih}" dengan huruf besar dan kecil yang estetik dan dengan background cerah Estetik cinematik bokeh${ekorFotoreal}`'''
baru = '''      ? `buat poster untuk promosi film dari gambar ini dengan judul "${judulBersih}" dengan gambar orang sungguhan dan gabungan tulisan huruf besar dan kecil menggunakan "font cinematik 3d", dengan frame di sekeliling poster, untuk background nya berikan efek sesuai dengan tema judul posternya dan efek bokeh${ekorFotoreal}`'''
assert s.count(lama) == 1, "anchor promptPosterBridges"
s = s.replace(lama, baru)
print("mivo ✓")

io.open(p, "w", encoding="utf-8").write(s)
print("selesai")
