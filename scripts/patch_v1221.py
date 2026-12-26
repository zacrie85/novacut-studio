# -*- coding: utf-8 -*-
# v1.2.21 — PANJANG NAMA VIDEO HASIL EXPORT & SPLIT: 150 → 300 HURUF
# (permintaan pengguna: batas panjang nama video hasil export & split menjadi 300).
# Resume kini mengecek 4 generasi nama: v1.2.21 (300) → v1.2.20 (150) →
# v1.2.19 (80) → lama v≤1.2.18 (slugify 48) — batch versi mana pun tetap jalan.
import io

def baca(p): return io.open(p, encoding="utf-8").read()
def tulis(p, s): io.open(p, "w", encoding="utf-8").write(s)
def ganti(s, lama, baru, nama, p):
    n = s.count(lama)
    assert n == 1, f"anchor {nama}: {n}x (harus 1) di {p}"
    return s.replace(lama, baru)

# ============ 1) constants.ts — batas 150 → 300 ============
p = "src/lib/editor/constants.ts"
s = baca(p)
s = ganti(s, 'export function namaFileBersih(s: string, maks = 150): string {',
             'export function namaFileBersih(s: string, maks = 300): string {', "sig", p)
s = ganti(s, ' * v1.2.19 (judul dipotong 80) agar batch lama tetap bisa dilanjutkan. */',
             ''' * v1.2.19 (judul dipotong 80) agar batch lama tetap bisa dilanjutkan.
 * v1.2.21: batas panjang 150 → 300 huruf (permintaan pengguna). Resume kini
 * mengecek 4 generasi nama: v1.2.21 (300) → v1.2.20 (150) → v1.2.19 (80) →
 * lama v≤1.2.18 (48) agar batch versi mana pun tetap bisa dilanjutkan. */''', "komentar", p)
tulis(p, s); print("constants.ts ✓")

# ============ 2) exporter.ts — resume cek 4 generasi nama ============
p = "src/lib/editor/exporter.ts"
s = baca(p)
lama = '''          const nm = `${namaFileBersih(job.title)} ${i + 1}${ext}`;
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
          }'''
baru = '''          const nm = `${namaFileBersih(job.title)} ${i + 1}${ext}`;
          // v1.2.21: cek 4 generasi nama — BARU (300), v1.2.20 (dipotong 150),
          // v1.2.19 (dipotong 80), dan lama v≤1.2.18 "judul-bagian-n-total" —
          // batch versi mana pun tetap bisa dilanjutkan tanpa render ulang.
          const nm150 = `${namaFileBersih(job.title, 150)} ${i + 1}${ext}`;
          const nm80 = `${namaFileBersih(job.title, 80)} ${i + 1}${ext}`;
          const nmLama = `${slugify(job.title)}-${slugify(partLabel(pl.labelStyle, i + 1, ranges.length, true))}${ext}`;
          let sz = await fileSizeInDir(direct.dir, nm);
          let pakai = nm;
          if (sz < 1024) {
            sz = await fileSizeInDir(direct.dir, nm150);
            if (sz >= 1024) pakai = nm150;
          }
          if (sz < 1024) {
            sz = await fileSizeInDir(direct.dir, nm80);
            if (sz >= 1024) pakai = nm80;
          }'''
s = ganti(s, lama, baru, "resume 4 generasi", p)
tulis(p, s); print("exporter.ts ✓")

print("SEMUA PATCH v1.2.21 MASUK ✓")
