# -*- coding: utf-8 -*-
# v1.2.14 — POSTER TIDAK PERNAH KOSONG + JUDUL GAYA FILM LAYAR LEBAR
# Laporan pengguna: Template AI & Poster Hollywood (CloudFlare) kini membuat
# cover SESUAI URUTAN (v1.2.12 ✓) tetapi "tidak ada poster yg dibuat hanya
# blank layar kosong saja".
# AKAR: grabFrame gagal saat prep berjalan BARENG render Turbo aktif (decoder
# GPU sibuk — baru terjadi sejak v1.2.12 karena poster kini dibuat saat video
# lain merender) → frameUrl null → Hollywood MELEWATI AI sama sekali (dulu
# `if (posterOn) { if (frameUrl) {...} }` → gradasi polos) & Template AI
# (adegan) juga jatuh ke gradasi. + permintaan: judul poster gabungan huruf
# besar-kecil gaya poster film layar lebar (dulu .toUpperCase() KAPITAL SEMUA).
import io

ok = []

# ================= covers.ts =================
p = "/home/z/my-project/src/lib/editor/covers.ts"
s = io.open(p, encoding="utf-8").read()

# 1) judul gaya film (baris 600)
lama = "  const teks = bersihkanJudul(input.title).toUpperCase();"
baru = "  // v1.2.14: judul poster GAYA FILM LAYAR LEBAR — gabungan huruf besar & kecil\n  // ala poster bioskop (dulu .toUpperCase() kapital semua — permintaan pengguna)\n  const teks = judulGayaFilm(bersihkanJudul(input.title));"
assert s.count(lama) == 1, "anchor covers teks"
s = s.replace(lama, baru)

# 2) seekVideo: param waitMs
lama = """async function seekVideo(video: HTMLVideoElement, t: number) {"""
baru = """async function seekVideo(video: HTMLVideoElement, t: number, waitMs = 1200) {"""
assert s.count(lama) == 1, "anchor seekVideo sig"
s = s.replace(lama, baru)
lama = """    setTimeout(done, 3000);
  });
  await waitVideoFrame(video);
}"""
baru = """    setTimeout(done, 3000);
  });
  await waitVideoFrame(video, waitMs);
}"""
assert s.count(lama) == 1, "anchor seekVideo wait"
s = s.replace(lama, baru)

# 3) loadVideo: muat lebih sabar
lama = """    video.onerror = () => res();
    setTimeout(res, 5000);
  });
  return !!video.videoWidth;"""
baru = """    video.onerror = () => res();
    setTimeout(res, 8000); // v1.2.14: decoder sibuk render paralel — muat lebih sabar
  });
  return !!video.videoWidth;"""
assert s.count(lama) == 1, "anchor loadVideo"
s = s.replace(lama, baru)

# 4) grabFrame tahan banting
lama = """    try {
      const ok = await loadVideo(video);
      if (!ok || !video.videoWidth) continue;
      const t = attempt === 1 ? Math.max(0, time + 0.4) : time;
      await seekVideo(video, t);
      const scale = Math.min(1, maxW / video.videoWidth);
      const c = document.createElement("canvas");
      c.width = Math.max(2, Math.round(video.videoWidth * scale));
      c.height = Math.max(2, Math.round(video.videoHeight * scale));
      const ctx = c.getContext("2d");
      if (!ctx) continue;
      ctx.drawImage(video, 0, 0, c.width, c.height);
      if (!canvasIsBlack(c)) return c.toDataURL("image/jpeg", 0.92);
      // hitam → re-seek mundur sedikit (frame ini mungkin gagal decode) lalu gambar lagi
      await seekVideo(video, Math.max(0, t - 0.1));
      ctx.drawImage(video, 0, 0, c.width, c.height);
      if (!canvasIsBlack(c)) return c.toDataURL("image/jpeg", 0.92);
    } catch {"""
baru = """    try {
      // v1.2.14: TAHAN BANTING — saat prep berjalan BARENG render Turbo aktif
      // (posterUrut v1.2.12), decoder GPU sibuk → frame sering telat/beku → dulu
      // langsung dianggap gagal → poster jatuh ke gradasi KOSONG ("blank layar
      // kosong"). Kini tunggu makin lama tiap percobaan + gambar ulang bertahap
      // sampai frame benar-benar ada di kanvas.
      const waitMs = [1200, 2400, 3600][attempt];
      const ok = await loadVideo(video);
      if (!ok || !video.videoWidth) continue;
      const t = attempt === 1 ? Math.max(0, time + 0.4) : time;
      await seekVideo(video, t, waitMs);
      const scale = Math.min(1, maxW / video.videoWidth);
      const c = document.createElement("canvas");
      c.width = Math.max(2, Math.round(video.videoWidth * scale));
      c.height = Math.max(2, Math.round(video.videoHeight * scale));
      const ctx = c.getContext("2d");
      if (!ctx) continue;
      const gambarSampaiAda = async (): Promise<boolean> => {
        for (let u = 0; u < 4; u++) {
          if (u > 0) await new Promise((r) => setTimeout(r, 300));
          ctx.drawImage(video, 0, 0, c.width, c.height);
          if (!canvasIsBlack(c)) return true;
        }
        return false;
      };
      if (await gambarSampaiAda()) return c.toDataURL("image/jpeg", 0.92);
      // hitam → re-seek mundur sedikit (frame ini mungkin gagal decode) lalu gambar lagi
      await seekVideo(video, Math.max(0, t - 0.1), waitMs);
      if (await gambarSampaiAda()) return c.toDataURL("image/jpeg", 0.92);
    } catch {"""
assert s.count(lama) == 1, "anchor grabFrame"
s = s.replace(lama, baru)

# 5) judulGayaFilm — sebelum bersihkanJudul
lama = "export function bersihkanJudul(s: string): string {"
baru = """/** v1.2.14: gaya penulisan judul POSTER FILM LAYAR LEBAR — gabungan huruf besar
 * dan kecil ala poster bioskop (Title Case): kata penting kapital di awal, kata
 * sambung kecil (di/ke/dari/dan/the/of/…), kata pertama & terakhir SELALU kapital,
 * akronim pendek ALL-CAPS (AI/HD/BPK) dan camelCase (iPhone) dihormati.
 * Contoh: "ngamen keliling dunia" → "Ngamen Keliling Dunia";
 * "the lord of the rings" → "The Lord of the Rings". */
export function judulGayaFilm(s: string): string {
  const kecil = new Set([
    "di", "ke", "dari", "dan", "yang", "untuk", "pada", "dengan", "dalam", "oleh", "kepada", "terhadap", "antara", "seperti", "atau", "jika", "saat",
    "the", "a", "an", "of", "and", "to", "in", "on", "at", "for", "with", "by", "or", "nor", "as", "vs", "per",
  ]);
  const kata = String(s || "").trim().split(/\\s+/).filter(Boolean);
  return kata
    .map((k, i) => {
      const polos = k.replace(/[^\\p{L}\\p{N}]/gu, "");
      if (!/\\p{L}/u.test(polos)) return k; // angka/simbol — apa adanya (Part 2, X-)
      const adaKapitalDalam = /[A-Z]/.test(k.slice(1)); // camelCase/iPhone — hormati
      if (polos.length <= 3 && polos === polos.toUpperCase()) return k; // akronim pendek (AI, HD)
      if (polos.length > 3 && polos === polos.toUpperCase() && /\\d/.test(polos)) return k;
      if (adaKapitalDalam) return k;
      const minor = kecil.has(polos.toLowerCase());
      const ujung = i === 0 || i === kata.length - 1;
      if (minor && !ujung) return k.toLowerCase();
      return k.charAt(0).toUpperCase() + k.slice(1).toLowerCase();
    })
    .join(" ");
}

export function bersihkanJudul(s: string): string {"""
assert s.count(lama) == 1, "anchor bersihkanJudul"
s = s.replace(lama, baru)
io.open(p, "w", encoding="utf-8").write(s)
ok.append("covers.ts ✓")

# ================= exporter.ts =================
p = "/home/z/my-project/src/lib/editor/exporter.ts"
s = io.open(p, encoding="utf-8").read()

# 6) pesanCover state sebelum makeCoverAsset
lama = """async function makeCoverAsset(sourceAsset: MediaAsset | undefined, frameTime?: number, opts?: { tanpaAI?: boolean }): Promise<MediaAsset | undefined> {"""
baru = """// v1.2.14: PESAN COVER TERAKHIR — bila poster/cover jatuh ke jalur darurat
// (frame video gagal diambil & AI tidak merespons → gradasi polos), sebabnya
// terekspor agar baris video di batch MENAMPILKANNYA (feed jujur, tidak diam).
let _pesanCover = "";
export function pesanCoverTerakhir(): string {
  return _pesanCover;
}
async function makeCoverAsset(sourceAsset: MediaAsset | undefined, frameTime?: number, opts?: { tanpaAI?: boolean }): Promise<MediaAsset | undefined> {"""
assert s.count(lama) == 1, "anchor makeCoverAsset"
s = s.replace(lama, baru)

# 7) reset pesan di awal
lama = """  const title = bersihkanJudul(sourceAsset?.name.replace(/\\.[^.]+$/, "") || st.texts.title || "Video");
  const { width, height } = st.project;"""
baru = """  const title = bersihkanJudul(sourceAsset?.name.replace(/\\.[^.]+$/, "") || st.texts.title || "Video");
  const { width, height } = st.project;
  _pesanCover = ""; // v1.2.14: reset — pesan darurat hanya utk kondisi panggilan ini"""
assert s.count(lama) == 1, "anchor reset pesan"
s = s.replace(lama, baru)

# 8) txt2img tanpa frame (Hollywood selalu ada poster)
lama = """  if (posterOn) {
    if (frameUrl) {"""
baru = """  if (posterOn) {
    // v1.2.14: FRAME GAGAL DIAMBIL → POSTER AI TETAP DIBUAT (txt2img) — permintaan
    // pengguna: "tidak ada poster yg dibuat hanya blank layar kosong saja". Dulu
    // grabFrame gagal (decoder sibuk saat render paralel) → Hollywood LANGSUNG
    // gradasi polos. Kini AI tetap dipanggil DENGAN PROMPT SAJA (frameUrl kosong
    // sah — pola bgOnly) → poster Hollywood selalu ada, bukan layar kosong.
    if (!frameUrl && !opts?.tanpaAI) {
      const textFreeNf = (st.cover.posterTextMode ?? "app") === "app";
      const promptNf = buildPosterPrompt(st.cover.posterPrompt, title, textFreeNf);
      const aiUrlNf = await aiPosterizeDataURL("", promptNf, width > height ? "1344x768" : "768x1344", 180000, { judul: title });
      if (aiUrlNf) {
        if (textFreeNf && !tanpaJudul && !jalurPosterAI().includes("mivo")) {
          const imgNf = await loadImage(aiUrlNf).catch(() => null);
          if (imgNf) {
            const composedNf = renderPosterTextDataURL({ img: imgNf, title, posterTplId: resolvePosterTemplateId(st.cover, title), frame: st.cover.frameStyle }, width, height);
            if (composedNf) return { id: uid("as"), name: `Cover AI - ${title}`, type: "image", url: composedNf, duration: 0, width, height, aiMade: true };
          }
        }
        return { id: uid("as"), name: `Cover AI - ${title}`, type: "image", url: aiUrlNf, duration: 0, width, height, aiMade: true };
      }
    }
    if (frameUrl) {"""
assert s.count(lama) == 1, "anchor posterOn"
s = s.replace(lama, baru)

# 9) pesan darurat poster gradasi
lama = """    // tanpa frame sama sekali → gradasi gelap sebagai dasar (aiMade=false → overlay judul aktif)
    const gUrl = renderCoverToDataURL({ img: null, title: "", template: tpl, frame: st.cover.frameStyle }, width, height);"""
baru = """    // tanpa frame sama sekali → gradasi gelap sebagai dasar (aiMade=false → overlay judul aktif)
    // v1.2.14: jalur darurat TERAKHIR — catat sebabnya agar tampil di baris video
    _pesanCover = "Frame video gagal diambil & AI tidak merespons — poster gradasi darurat digunakan (judul tetap ditulis)";
    const gUrl = renderCoverToDataURL({ img: null, title: "", template: tpl, frame: st.cover.frameStyle }, width, height);"""
assert s.count(lama) == 1, "anchor gUrl"
s = s.replace(lama, baru)

# 10) pesan darurat adegan/template gradasi
lama = """  let img = frameUrl ? await loadImage(frameUrl).catch(() => null) : null;
  if (!img) img = await gradientImage(width, height);"""
baru = """  let img = frameUrl ? await loadImage(frameUrl).catch(() => null) : null;
  if (!img) img = await gradientImage(width, height);
  // v1.2.14: feed jujur — gradasi darurat (adegan/template) tidak diam-diam
  if (!frameUrl) _pesanCover = _pesanCover || "Adegan video gagal diambil — cover gradasi darurat digunakan (judul tetap ditulis)";"""
assert s.count(lama) == 1, "anchor adegan gradasi"
s = s.replace(lama, baru)

# 11) prepJob: tampilkan pesan darurat di baris video
lama = """          } else {
            job.coverAssetId = await ensureCoverAsset(job.asset, true);
          }"""
baru = """          } else {
            job.coverAssetId = await ensureCoverAsset(job.asset, true);
            // v1.2.14: feed jujur — cover darurat (gradasi) diberi tahu sebabnya
            const pesanCov = pesanCoverTerakhir();
            if (pesanCov) {
              markJob(jid, { label: pesanCov });
              useEditor.getState().patchExportState({ label: `${job.title} — ${pesanCov}` });
            }
          }"""
assert s.count(lama) == 1, "anchor prepJob"
s = s.replace(lama, baru)

io.open(p, "w", encoding="utf-8").write(s)
ok.append("exporter.ts ✓")
print(" | ".join(ok))
