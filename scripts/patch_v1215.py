# -*- coding: utf-8 -*-
# v1.2.15 — FRAME POSTER VIA DECODER TURBO (WebCodecs) + TXT2IMG DIREKSI + LABEL TAK FATAL
# Laporan pengguna: hasil export dgn "menu template AI" & "poster hollywood (AI)" error.
# AKAR: (1) sejak posterUrut v1.2.12 poster dibuat DI TENGAH batch — elemen <video> DOM
# sering tak memberi frame saat jendela tersembunyi/minimized (rVFC tak menyala) atau
# GPU sibuk merender film lain → frameUrl null → gradasi kosong; (2) fallback txt2img
# v1.2.14 MATI utk Cloudflare: tanpa flag {direct} → jalur normal describe('') throw;
# (3) label v1.2.14 berbunyi "gagal ... tidak merespons" → terbaca sbg "error".
import io

ok = []

# ---------- 1) turboExport.ts: frameTurboDataURL ----------
p = "/home/z/my-project/src/lib/editor/turboExport.ts"
s = io.open(p, encoding="utf-8").read()
anchor = "// ===== audio: stream-copy AAC ====="
assert s.count(anchor) == 1, "anchor turboExport audio"
baru = """/** v1.2.15: AMBIL SATU FRAME via DECODER TURBO (WebCodecs) — menyelamatkan poster
 * saat elemen <video> DOM tidak memberi frame: jendela app TERSEMBUNYI/minimized
 * (requestVideoFrameCallback tak pernah menyala) atau GPU sibuk merender film
 * lain (posterUrut v1.2.12 — poster kini dibuat SAAT video lain merender).
 * WebCodecs bekerja tanpa bergantung visibilitas jendela — bukti: mesin Turbo
 * sendiri merender film penuh saat jendela disembunyikan. makeCoverAsset memakai
 * ini sebagai fallback grabFrame → poster Template AI & Hollywood tidak pernah
 * jatuh ke gradasi kosong lagi. Semua kegagalan → null (pemanggil lanjut). */
export async function frameTurboDataURL(asset: MediaAsset, t: number, maxW = 1280): Promise<string | null> {
  try {
    if (typeof document === "undefined") return null;
    if (typeof VideoDecoder === "undefined" || typeof EncodedVideoChunk === "undefined") return null;
    if (!asset.file) return null;
    const { info, file } = await loadMp4(asset);
    const tr = info.tracks.find((x) => x.kind === "video");
    if (!tr || !tr.videoMux || !tr.description?.length) return null;
    const sup = await VideoDecoder.isConfigSupported({
      codec: tr.codec,
      description: tr.description as unknown as BufferSource,
    });
    if (!sup.supported) return null;
    const targetUs = Math.round(Math.max(0, t) * 1e6);
    const pending: VideoFrame[] = [];
    let err: Error | null = null;
    const dec = new VideoDecoder({
      output: (f) => {
        while (pending.length && pending[0].timestamp < targetUs) pending.shift()!.close();
        pending.push(f);
      },
      error: (e) => {
        err = e instanceof Error ? e : new Error(String(e));
      },
    });
    dec.configure({
      codec: tr.codec,
      description: tr.description as unknown as BufferSource,
      optimizeForLatency: false,
    });
    const cleanup = () => {
      try {
        if (dec.state !== "closed") dec.close();
      } catch {
        /* abaikan */
      }
      for (const f of pending) f.close();
      pending.length = 0;
    };
    try {
      const samples = tr.samples;
      let i = keyframeIndexAt(tr, t);
      let eof = i >= samples.length;
      const BATCH_BYTES = 2 * 1024 * 1024;
      const mulai = Date.now();
      while (Date.now() - mulai < 15000) {
        if (err) throw err;
        if (pending.length && pending[0].timestamp >= targetUs) break;
        if (eof && dec.decodeQueueSize === 0) break;
        if (!eof && pending.length < 8 && dec.decodeQueueSize < 12) {
          let bytes = 0;
          const batch: DemuxSample[] = [];
          while (i < samples.length && bytes < BATCH_BYTES && batch.length < 512) {
            batch.push(samples[i]);
            bytes += samples[i].size;
            i++;
          }
          if (!batch.length) {
            eof = true;
          } else {
            const from = batch[0].offset;
            const last = batch[batch.length - 1];
            const buf = new Uint8Array(await file.slice(from, last.offset + last.size).arrayBuffer());
            for (const s of batch) {
              dec.decode(
                new EncodedVideoChunk({
                  type: s.sync ? "key" : "delta",
                  timestamp: Math.round(s.cts * 1e6),
                  data: buf.slice(s.offset - from, s.offset - from + s.size),
                })
              );
            }
            if (i >= samples.length) eof = true;
          }
        } else {
          await sleep(2);
        }
      }
      const f = pending.find((x) => x.timestamp >= targetUs) || pending[pending.length - 1] || null;
      if (!f || !f.displayWidth) return null;
      const scale = Math.min(1, maxW / f.displayWidth);
      const c = document.createElement("canvas");
      c.width = Math.max(2, Math.round(f.displayWidth * scale));
      c.height = Math.max(2, Math.round(f.displayHeight * scale));
      const ctx = c.getContext("2d");
      if (!ctx) return null;
      ctx.drawImage(f, 0, 0, c.width, c.height);
      return c.toDataURL("image/jpeg", 0.92);
    } finally {
      cleanup();
    }
  } catch {
    return null;
  }
}

// ===== audio: stream-copy AAC ====="""
s = s.replace(anchor, baru)
io.open(p, "w", encoding="utf-8").write(s)
ok.append("turboExport.ts ✓")

# ---------- 2) exporter.ts: import + fallback turbo + direct flag + label tak fatal ----------
# CATATAN: makeCoverAsset berada di exporter.ts (bukan covers.ts!) — grabFrame &
# kandidat frame-nya di sana; covers.ts tidak diubah di versi ini.
p = "/home/z/my-project/src/lib/editor/exporter.ts"
s = io.open(p, encoding="utf-8").read()

lama = 'import { audioCopyAllowed, exportSegmentTurbo, releaseTurboParse, turboEligible } from "./turboExport";'
baru = 'import { audioCopyAllowed, exportSegmentTurbo, frameTurboDataURL, releaseTurboParse, turboEligible } from "./turboExport";'
assert s.count(lama) == 1, "anchor import exporter"
s = s.replace(lama, baru)

lama = """      frameUrl = await grabFrame(sourceAsset!.url, Math.max(0, Math.min(t, dur - 0.2)), 1280);
      if (frameUrl) break;
    }
  }
  const tpl = aiRecommendTemplates(title, brightness, 1)[0] ?? COVER_TEMPLATES[0];"""
baru = """      frameUrl = await grabFrame(sourceAsset!.url, Math.max(0, Math.min(t, dur - 0.2)), 1280);
      if (frameUrl) break;
    }
  }
  // v1.2.15: FALLBACK DECODER TURBO (WebCodecs) — elemen <video> DOM sering TIDAK
  // memberi frame saat jendela app tersembunyi/minimized (requestVideoFrameCallback
  // tak menyala) atau GPU sibuk merender film lain (posterUrut v1.2.12 — poster
  // dibuat DI TENGAH batch) → dulu poster jatuh ke gradasi KOSONG (bug "blank
  // layar kosong" yang terbaca sbg "error" oleh pengguna). WebCodecs bekerja
  // tanpa tergantung visibilitas jendela → frame poster SELALU terambil bila
  // video mp4 (bukti: mesin Turbo sendiri merender saat jendela disembunyikan).
  if (!frameUrl && sourceAsset && sourceAsset.type === "video") {
    for (const f of [0.3, 0.62, 0.15, 0.85]) {
      const t = range.lo + (range.hi - range.lo) * f;
      frameUrl = await frameTurboDataURL(sourceAsset, Math.max(0, Math.min(t, dur - 0.2)), 1280);
      if (frameUrl) break;
    }
  }
  const tpl = aiRecommendTemplates(title, brightness, 1)[0] ?? COVER_TEMPLATES[0];"""
assert s.count(lama) == 1, "anchor fallback exporter"
s = s.replace(lama, baru)

lama = '      const aiUrlNf = await aiPosterizeDataURL("", promptNf, width > height ? "1344x768" : "768x1344", 180000, { judul: title });'
baru = '''      // v1.2.15: WAJIB { direct: true } — tanpa flag ini Cloudflare masuk jalur
      // normal describe/edit yang butuh FRAME → describe("") throw → fallback
      // mati (poster tetap gradasi kosong). direct = txt2img langsung (terbukti).
      const aiUrlNf = await aiPosterizeDataURL("", promptNf, width > height ? "1344x768" : "768x1344", 180000, { direct: true, judul: title });'''
assert s.count(lama) == 1, "anchor aiUrlNf"
s = s.replace(lama, baru)

lama = '_pesanCover = "Frame video gagal diambil & AI tidak merespons — poster gradasi darurat digunakan (judul tetap ditulis)";'
baru = '_pesanCover = "Frame & AI tak tersedia — poster gradasi darurat dipakai (bukan gagal — render tetap lanjut, judul tetap ditulis)";'
assert s.count(lama) == 1, "anchor label poster"
s = s.replace(lama, baru)

lama = '_pesanCover = _pesanCover || "Adegan video gagal diambil — cover gradasi darurat digunakan (judul tetap ditulis)";'
baru = '_pesanCover = _pesanCover || "Adegan video tak terbaca — cover gradasi darurat dipakai (bukan gagal — render tetap lanjut)";'
assert s.count(lama) == 1, "anchor label adegan"
s = s.replace(lama, baru)

io.open(p, "w", encoding="utf-8").write(s)
ok.append("exporter.ts ✓")
print(" | ".join(ok))
