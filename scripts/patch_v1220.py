# -*- coding: utf-8 -*-
# v1.2.20 — PANJANG NAMA VIDEO HASIL EXPORT & SPLIT SAMPAI 150 HURUF
# (permintaan pengguna: "buat agar panjang nama video hasil export & split bisa
# sampai dengan 150 huruf... sehingga tidak ada nama video yang terpotong").
# Dulu: namaFileBersih memotong di 80 (v1.2.19) — judul panjang terpotong sebagian.
# Jadi: batas default 150. slugify (48) TIDAK disentuh — itu pola file lama
# v≤1.2.18 yang harus tetap bisa dicocokkan oleh resume.
# Resume kini mengecek 3 generasi nama: v1.2.20 (150) → v1.2.19 (80) → lama (48).
import io

def baca(p): return io.open(p, encoding="utf-8").read()
def tulis(p, s): io.open(p, "w", encoding="utf-8").write(s)
def ganti(s, lama, baru, nama, p):
    n = s.count(lama)
    assert n == 1, f"anchor {nama}: {n}x (harus 1) di {p}"
    return s.replace(lama, baru)

# ============ 1) constants.ts — batas 80 → 150 (param maks) ============
p = "src/lib/editor/constants.ts"
s = baca(p)
s = ganti(s, 'export function namaFileBersih(s: string): string {',
             'export function namaFileBersih(s: string, maks = 150): string {', "sig", p)
s = ganti(s, '  return t.slice(0, 80).trim() || "video";',
             '  return t.slice(0, maks).trim() || "video";', "slice", p)
s = ganti(s, ' * menurunkan semua ke huruf kecil + tanda hubung). Kosong → "video". */',
             ''' * menurunkan semua ke huruf kecil + tanda hubung). Kosong → "video".
 * v1.2.20: batas panjang 80 → 150 huruf (permintaan pengguna — judul panjang
 * tidak terpotong lagi). Param maks dipakai resume untuk mencocokkan nama
 * v1.2.19 (judul dipotong 80) agar batch lama tetap bisa dilanjutkan. */''', "komentar", p)
tulis(p, s); print("constants.ts ✓")

# ============ 2) exporter.ts — resume cek 3 generasi nama ============
p = "src/lib/editor/exporter.ts"
s = baca(p)
lama = '''          const nm = `${namaFileBersih(job.title)} ${i + 1}${ext}`;
          const nmLama = `${slugify(job.title)}-${slugify(partLabel(pl.labelStyle, i + 1, ranges.length, true))}${ext}`;
          let sz = await fileSizeInDir(direct.dir, nm);
          let pakai = nm;
          if (sz < 1024) {
            sz = await fileSizeInDir(direct.dir, nmLama);
            if (sz >= 1024) pakai = nmLama;
          }'''
baru = '''          const nm = `${namaFileBersih(job.title)} ${i + 1}${ext}`;
          // v1.2.20: cek juga nama v1.2.19 (judul dipotong 80) dan nama lama
          // v≤1.2.18 "judul-bagian-n-total" — batch versi mana pun tetap bisa
          // dilanjutkan tanpa render ulang.
          const nm80 = `${namaFileBersih(job.title, 80)} ${i + 1}${ext}`;
          const nmLama = `${slugify(job.title)}-${slugify(partLabel(pl.labelStyle, i + 1, ranges.length, true))}${ext}`;
          let sz = await fileSizeInDir(direct.dir, nm);
          let pakai = nm;
          if (sz < 1024) {
            sz = await fileSizeInDir(direct.dir, nm80);
            if (sz >= 1024) pakai = nm80;
          }
          if (sz < 1024) {
            sz = await fileSizeInDir(direct.dir, nmLama);
            if (sz >= 1024) pakai = nmLama;
          }'''
s = ganti(s, lama, baru, "resume 3 generasi", p)
tulis(p, s); print("exporter.ts ✓")

print("SEMUA PATCH v1.2.20 MASUK ✓")
