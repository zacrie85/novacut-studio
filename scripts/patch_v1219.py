# -*- coding: utf-8 -*-
# v1.2.19 — NAMA FILE HASIL EXPORT & SPLIT: "JUDUL N" (permintaan pengguna).
# Dulu: slugify(judul) + "-" + slugify("Bagian n/total") → "dara-manis-jembatan-ancol-bagian-1-37"
# Jadi: judul ASLI dgn SPASI + " n" → "DARA MANIS JEMBATAN ANCOL 1"
# Tanpa "-", tanpa kata "bagian", tanpa angka total. Resume tetap bisa
# melanjutkan file LAMA (nama lama dicek sebagai fallback).
# Semua replace count-checked (gagal keras bila anchor tidak tepat 1×).
import io

def baca(p): return io.open(p, encoding="utf-8").read()
def tulis(p, s): io.open(p, "w", encoding="utf-8").write(s)
def ganti(s, lama, baru, nama, p):
    n = s.count(lama)
    assert n == 1, f"anchor {nama}: {n}x (harus 1) di {p}"
    return s.replace(lama, baru)

# ============ 1) constants.ts — namaFileBersih ============
p = "src/lib/editor/constants.ts"
s = baca(p)
anchor = "export function partLabel(style: string, index: number, total: number, withTotal: boolean): string {"
assert s.count(anchor) == 1
baru = '''/** v1.2.19: NAMA FILE HASIL EXPORT & SPLIT DENGAN SPASI (permintaan pengguna) —
 * "DARA MANIS JEMBATAN ANCOL 1" bukan lagi "dara-manis-jembatan-ancol-bagian-1-37".
 * Karakter ilegal nama file (\\ / : * ? " < > |) diganti spasi, garis bawah & pipe
 * juga jadi spasi, spasi ganda dirapatkan. Huruf ASLI dipertahankan (slugify lama
 * menurunkan semua ke huruf kecil + tanda hubung). Kosong → "video". */
export function namaFileBersih(s: string): string {
  const t = (s || "")
    .replace(/[\\\\/:*?"<>|]+/g, " ")
    .replace(/[_|]+/g, " ")
    .replace(/\\s{2,}/g, " ")
    .trim();
  return t.slice(0, 80).trim() || "video";
}

'''
s = s.replace(anchor, baru + anchor)
tulis(p, s); print("constants.ts ✓")

# ============ 2) exporter.ts — 7 situs penamaan + import + resume ============
p = "src/lib/editor/exporter.ts"
s = baca(p)
s = ganti(s, 'import { COVER_TEMPLATES, partLabel, slugify, uid } from "./constants";',
             'import { COVER_TEMPLATES, namaFileBersih, partLabel, slugify, uid } from "./constants";', "import", p)
# 738: dasar nama export penuh (single + per-bagian) — judul asli dgn spasi
s = ganti(s, "const baseName = slugify(st0.texts.title || st0.project.name);",
             "const baseName = namaFileBersih(st0.texts.title || st0.project.name);", "baseName", p)
# 842 + 852: export penuh per bagian → "JUDUL n"
s = ganti(s, "await blobResult(res.blob, `${baseName}-${slugify(label)}${res.ext}`, i + 1, total, proj.duration);",
             "await blobResult(res.blob, `${baseName} ${i + 1}${res.ext}`, i + 1, total, proj.duration);", "blob fast penuh", p)
s = ganti(s, "await blobResult(blob, `${baseName}-${slugify(label)}${fmt.ext}`, i + 1, total, proj.duration);",
             "await blobResult(blob, `${baseName} ${i + 1}${fmt.ext}`, i + 1, total, proj.duration);", "blob software penuh", p)
# label 838 kini tak terpakai → hapus barisnya
s = ganti(s, "        const label = partLabel(labelStyle, i + 1, total, true);\n", "", "label penuh", p)
# resume: nama BARU dulu, fallback nama LAMA (kompatibel batch lama)
lama_resume = '''        const have: { i: number; size: number; path?: string }[] = [];
        for (let i = 0; i < ranges.length; i++) {
          const nm = `${slugify(job.title)}-${slugify(partLabel(pl.labelStyle, i + 1, ranges.length, true))}${ext}`;
          const sz = await fileSizeInDir(direct.dir, nm);
          if (sz >= 1024) have.push({ i, size: sz, path: `${direct.dir}/${nm}` });
        }
        const addResult = (h: { i: number; size: number; path?: string }) => {
          useEditor.getState().addExportResult({
            id: uid("exp"),
            name: `${slugify(job.title)}-${slugify(partLabel(pl.labelStyle, h.i + 1, ranges.length, true))}${ext}`,'''
baru_resume = '''        // v1.2.19: nama BARU "JUDUL n" dicek lebih dulu; bila tidak ada, cek nama
        // LAMA (v≤1.2.18) "judul-bagian-n-total" — batch lama tetap bisa dilanjutkan
        // tanpa render ulang, dan hasilnya tetap tampil di daftar dengan nama aslinya.
        const have: { i: number; size: number; path?: string; name: string }[] = [];
        for (let i = 0; i < ranges.length; i++) {
          const nm = `${namaFileBersih(job.title)} ${i + 1}${ext}`;
          const nmLama = `${slugify(job.title)}-${slugify(partLabel(pl.labelStyle, i + 1, ranges.length, true))}${ext}`;
          let sz = await fileSizeInDir(direct.dir, nm);
          let pakai = nm;
          if (sz < 1024) {
            sz = await fileSizeInDir(direct.dir, nmLama);
            if (sz >= 1024) pakai = nmLama;
          }
          if (sz >= 1024) have.push({ i, size: sz, path: `${direct.dir}/${pakai}`, name: pakai });
        }
        const addResult = (h: { i: number; size: number; path?: string; name: string }) => {
          useEditor.getState().addExportResult({
            id: uid("exp"),
            name: h.name,'''
s = ganti(s, lama_resume, baru_resume, "resume", p)
# 1994: mp3
s = ganti(s, "await blobResult(resMp3.blob, `${slugify(job.title)}-${slugify(partTxt)}${resMp3.ext}`, i + 1, total, resMp3.duration, undefined, resMp3.size);",
             "await blobResult(resMp3.blob, `${namaFileBersih(job.title)} ${i + 1}${resMp3.ext}`, i + 1, total, resMp3.duration, undefined, resMp3.size);", "mp3", p)
# 2033: directSave (jalur utama split desktop)
s = ganti(s, "const directSave = direct ? { dir: direct.dir, name: `${slugify(job.title)}-${slugify(partTxt)}` } : undefined;",
             "const directSave = direct ? { dir: direct.dir, name: `${namaFileBersih(job.title)} ${i + 1}` } : undefined;", "directSave", p)
# 2125: blob split (bukan direct save)
s = ganti(s, "await blobResult(res.blob, `${slugify(job.title)}-${slugify(partTxt)}${res.ext}`, i + 1, total, proj.duration, res.savedPath, res.size);",
             "await blobResult(res.blob, `${namaFileBersih(job.title)} ${i + 1}${res.ext}`, i + 1, total, proj.duration, res.savedPath, res.size);", "blob split", p)
# 2412: blob mesin software per bagian + hapus label 2411 yang jadi tak terpakai
s = ganti(s, "          const label = partLabel(pl.labelStyle, i + 1, ranges.length, true);\n          await blobResult(blob, `${slugify(job.title)}-${slugify(label)}${fmt.ext}`, i + 1, ranges.length, proj.duration);",
             "          await blobResult(blob, `${namaFileBersih(job.title)} ${i + 1}${fmt.ext}`, i + 1, ranges.length, proj.duration);", "blob software split", p)
tulis(p, s); print("exporter.ts ✓")

# ============ 3) ExportPanel.tsx — pratinjau nama file ikut format baru ============
p = "src/components/editor/panels/ExportPanel.tsx"
s = baca(p)
s = ganti(s, 'import { fmtSize, fmtTime, partLabel, slugify } from "@/lib/editor/constants";',
             'import { fmtSize, fmtTime, namaFileBersih, partLabel, slugify } from "@/lib/editor/constants";', "import ExportPanel", p)
s = ganti(s, '<div className="text-[10px] text-gray-600">Nama file dari judul: {slugify(texts.title || "proyek")}</div>',
             '<div className="text-[10px] text-gray-600">Nama file dari judul: {namaFileBersih(texts.title || "proyek")} 1</div>', "preview", p)
tulis(p, s); print("ExportPanel.tsx ✓")

print("SEMUA PATCH v1.2.19 MASUK ✓")
