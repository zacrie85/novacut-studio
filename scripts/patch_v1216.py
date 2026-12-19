# -*- coding: utf-8 -*-
# v1.2.16 — POSTER TIDAK PERNAH MENAHAN BATCH (batas keras total) + DIAGNOSTIK SEBAB
# Laporan pengguna: "aplikasi nya jadi tidak bisa menyelesaikan export & split, selalu error".
# Analisis: jalur baru v1.2.15 bisa memuai persiapan (turbo grab 4×15 dtk = 60 dtk +
# parse MP4 + AI frameless 180 dtk per film) dan bila decoder AI/hang, persiapan
# menunggu TANPA batas total → batch tak selesai. Kini SEMUA tahap poster dibatasi
# keras: turbo grab 8 dtk/kandidat (2 kandidat), AI frameless 60 dtk, persiapan
# cover total 8 mnt → lewat = cover darurat LOKAL seketika → batch SELALU lanjut.
# Label darurat kini membawa SEBAB AI (teks nyata utk dikirim pengguna bila error).
import io

ok = []
p = "/home/z/my-project/src/lib/editor/exporter.ts"
s = io.open(p, encoding="utf-8").read()

# ---------- 1) helper denganBatas + coverDaruratLokal ----------
anchor = "async function makeCoverAsset(sourceAsset: MediaAsset | undefined, frameTime?: number, opts?: { tanpaAI?: boolean }): Promise<MediaAsset | undefined> {"
assert s.count(anchor) == 1, "anchor makeCoverAsset"
helper = """/** v1.2.16: RACE DENGAN BATAS KERAS — `p` tetap berjalan di belakang, tapi pemanggil
 * TIDAK PERNAH menunggu lebih dari `ms`. Tak pernah melempar (gagal/lewat → null). */
async function denganBatas<T>(p: Promise<T>, ms: number): Promise<T | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      p.catch(() => null as T | null),
      new Promise<null>((resolve) => {
        timer = setTimeout(() => resolve(null), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/** v1.2.16: COVER DARURAT LOKAL — gradasi gelap + bingkai TANPA AI/tanpa decoder/
 * tanpa menyentuh video (<1 dtk, praktis tak bisa gagal) — dipakai bila persiapan
 * cover lewat batas keras 8 mnt. aiMade=false → mesin render menulis judul overlay. */
async function coverDaruratLokal(): Promise<string | undefined> {
  try {
    const st = useEditor.getState();
    const { width, height } = st.project;
    const url = renderCoverToDataURL({ img: null, title: "", template: COVER_TEMPLATES[0], frame: st.cover.frameStyle }, width, height);
    if (!url) return undefined;
    const aset: MediaAsset = { id: uid("as"), name: "Cover darurat (lokal)", type: "image", url, duration: 0, width, height, aiMade: false };
    useEditor.getState().addAsset(aset);
    return aset.id;
  } catch {
    return undefined;
  }
}

async function makeCoverAsset(sourceAsset: MediaAsset | undefined, frameTime?: number, opts?: { tanpaAI?: boolean }): Promise<MediaAsset | undefined> {"""
s = s.replace(anchor, helper)
ok.append("helper ✓")

# ---------- 2) turbo grab: 2 kandidat × batas 8 dtk ----------
lama = """  if (!frameUrl && sourceAsset && sourceAsset.type === "video") {
    for (const f of [0.3, 0.62, 0.15, 0.85]) {
      const t = range.lo + (range.hi - range.lo) * f;
      frameUrl = await frameTurboDataURL(sourceAsset, Math.max(0, Math.min(t, dur - 0.2)), 1280);
      if (frameUrl) break;
    }
  }"""
baru = """  if (!frameUrl && sourceAsset && sourceAsset.type === "video") {
    // v1.2.16: BATAS KERAS 8 dtk/kandidat (denganBatas) + 2 kandidat saja — decoder
    // Turbo TIDAK PERNAH boleh menahan persiapan (dulu 4×15 dtk = 60 dtk + parse
    // MP4 per film → persiapan memuai → batch "tidak selesai-selesai / error").
    for (const f of [0.35, 0.7]) {
      const t = range.lo + (range.hi - range.lo) * f;
      frameUrl = await denganBatas(frameTurboDataURL(sourceAsset, Math.max(0, Math.min(t, dur - 0.2)), 1280), 8000);
      if (frameUrl) break;
    }
  }"""
assert s.count(lama) == 1, "anchor turbo call"
s = s.replace(lama, baru)
ok.append("turbo 8dtk ✓")

# ---------- 3) AI frameless: batas 60 dtk ----------
lama = """      // v1.2.15: WAJIB { direct: true } — tanpa flag ini Cloudflare masuk jalur
      // normal describe/edit yang butuh FRAME → describe("") throw → fallback
      // mati (poster tetap gradasi kosong). direct = txt2img langsung (terbukti).
      const aiUrlNf = await aiPosterizeDataURL("", promptNf, width > height ? "1344x768" : "768x1344", 180000, { direct: true, judul: title });"""
baru = """      // v1.2.15: WAJIB { direct: true } — tanpa flag ini Cloudflare masuk jalur
      // normal describe/edit yang butuh FRAME → describe("") throw → fallback
      // mati (poster tetap gradasi kosong). direct = txt2img langsung (terbukti).
      // v1.2.16: batas 180 → 60 dtk — AI frameless tak boleh memuai persiapan;
      // lewat → gradasi darurat (bukan menunggu, batch tetap jalan).
      const aiUrlNf = await aiPosterizeDataURL("", promptNf, width > height ? "1344x768" : "768x1344", 60000, { direct: true, judul: title });"""
assert s.count(lama) == 1, "anchor aiUrlNf"
s = s.replace(lama, baru)
ok.append("AI 60dtk ✓")

# ---------- 4) label darurat membawa sebab AI ----------
lama = """    // tanpa frame sama sekali → gradasi gelap sebagai dasar (aiMade=false → overlay judul aktif)
    // v1.2.14: jalur darurat TERAKHIR — catat sebabnya agar tampil di baris video
    _pesanCover = "Frame & AI tak tersedia — poster gradasi darurat dipakai (bukan gagal — render tetap lanjut, judul tetap ditulis)";"""
baru = """    // tanpa frame sama sekali → gradasi gelap sebagai dasar (aiMade=false → overlay judul aktif)
    // v1.2.14: jalur darurat TERAKHIR — catat sebabnya agar tampil di baris video
    // v1.2.16: label membawa SEBAB AI apa adanya (diagnostik) — bila masih error,
    // pengguna bisa langsung mengirim teks sebabnya ke pengembang
    const sebabAI = kesalahanPosterAI().replace(/\\s+/g, " ").trim().slice(0, 120);
    _pesanCover = "Frame & AI tak tersedia" + (sebabAI ? ` — sebab AI: ${sebabAI}` : "") + " — poster gradasi darurat dipakai (bukan gagal — render tetap lanjut, judul tetap ditulis)";"""
assert s.count(lama) == 1, "anchor label darurat"
s = s.replace(lama, baru)
ok.append("label sebab ✓")

# ---------- 5) prepJob: batas keras 8 mnt + cover darurat lokal ----------
lama = """          } else {
            job.coverAssetId = await ensureCoverAsset(job.asset, true);
            // v1.2.14: feed jujur — cover darurat (gradasi) diberi tahu sebabnya
            const pesanCov = pesanCoverTerakhir();
            if (pesanCov) {
              markJob(jid, { label: pesanCov });
              useEditor.getState().patchExportState({ label: `${job.title} — ${pesanCov}` });
            }
          }"""
baru = """          } else {
            // v1.2.16: BATAS KERAS persiapan cover 8 mnt — poster TIDAK PERNAH
            // boleh menahan batch: lewat → cover darurat LOKAL dibuat seketika
            // (<1 dtk, tanpa AI/decoder) → film TETAP dirender dgn cover + judul
            // overlay (poster AI yang bagus dicoba lagi di export berikutnya).
            const covId = await denganBatas(ensureCoverAsset(job.asset, true), 8 * 60 * 1000);
            if (covId === null) {
              job.coverAssetId = await coverDaruratLokal();
              markJob(jid, { label: "Persiapan cover lewat 8 mnt — cover darurat lokal dipakai (bukan gagal — render tetap lanjut)" });
              useEditor.getState().patchExportState({ label: `${job.title} — persiapan cover lewat 8 mnt — cover darurat lokal (render tetap lanjut)` });
            } else {
              job.coverAssetId = covId ?? undefined;
              // v1.2.14: feed jujur — cover darurat (gradasi) diberi tahu sebabnya
              const pesanCov = pesanCoverTerakhir();
              if (pesanCov) {
                markJob(jid, { label: pesanCov });
                useEditor.getState().patchExportState({ label: `${job.title} — ${pesanCov}` });
              }
            }
          }"""
assert s.count(lama) == 1, "anchor prepJob"
s = s.replace(lama, baru)
ok.append("prepJob cap ✓")

io.open(p, "w", encoding="utf-8").write(s)
print(" | ".join(ok))
