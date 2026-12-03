// NOVACUT Studio — v1.1.0 FITUR: EXPORT SUARA SAJA (MP3)
// Encode PCM mono (dari AudioDecodeCache) menjadi file .mp3 dengan lamejs.
// Dipakai mode export "Suara Saja (MP3)" — video TIDAK dirender, proses jauh
// lebih cepat. Rentang (start/end timeline) diikuti: split aktif → 1 MP3 per
// bagian; tanpa split → 1 MP3 utuh.

import { Mp3Encoder } from "@breezystack/lamejs";

export interface Mp3ExportOptions {
  /** PCM mono hasil decode (AudioDecodeCache.get → AudioClipSrc.mono) */
  mono: Float32Array;
  /** sample rate PCM (48000 biasanya) */
  sampleRate: number;
  /** rentang TIMELINE yang di-export (detik) */
  start: number;
  end: number;
  /** bitrate MP3 kbps — bawaan 192 (kualitas bagus, file wajar) */
  kbps?: number;
  onProgress?: (p: number) => void;
  /** sinyal abort (tombol Lewati/Stop) */
  signal?: { aborted: boolean };
}

export interface Mp3ExportResult {
  blob: Blob;
  ext: ".mp3";
  mime: string;
  duration: number;
  size: number;
}

/** konversi Float32 → Int16 (PCM 16-bit, pembulatan + jepit aman) */
function floatTo16(input: Float32Array, offset: number, len: number): Int16Array {
  const out = new Int16Array(len);
  for (let i = 0; i < len; i++) {
    const s = Math.max(-1, Math.min(1, input[offset + i] || 0));
    out[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }
  return out;
}

/** Encode rentang audio menjadi Blob MP3. Jeda antar blok mikro agar sinyal
 * abort & progres tetap hidup (encode Buffer 1152 sampel per panggilan). */
export async function exportMp3Range(opts: Mp3ExportOptions): Promise<Mp3ExportResult> {
  const { mono, sampleRate, start, end } = opts;
  if (!mono || !mono.length) throw new Error("Audio sumber gagal — file MP3 tidak bisa dibuat");
  const kbps = Math.max(64, Math.min(320, Math.round(opts.kbps ?? 192)));
  const sr = Math.round(sampleRate) || 48000;
  const i0 = Math.max(0, Math.min(mono.length - 1, Math.floor(start * sr)));
  const i1 = Math.max(i0 + 1, Math.min(mono.length, Math.ceil(end * sr)));
  const enc = new Mp3Encoder(1, sr, kbps);
  const CH = 1152; // ukuran blok MP3 standar
  const potongan: Uint8Array[] = [];
  const total = i1 - i0;
  for (let o = i0; o < i1; o += CH) {
    if (opts.signal?.aborted) throw new Error("Dibatalkan pengguna");
    const len = Math.min(CH, i1 - o);
    const data = enc.encodeBuffer(floatTo16(mono, o, len));
    if (data.length) potongan.push(new Uint8Array(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength)));
    if ((o - i0) % (CH * 480) === 0) {
      opts.onProgress?.((o - i0) / total);
      // beri napas ke event loop — UI & sinyal tetap responsif
      await new Promise((r) => setTimeout(r, 0));
    }
  }
  const akhir = enc.flush();
  if (akhir.length) potongan.push(new Uint8Array(akhir.buffer.slice(akhir.byteOffset, akhir.byteOffset + akhir.byteLength)));
  opts.onProgress?.(1);
  const blob = new Blob(potongan as BlobPart[], { type: "audio/mpeg" });
  return { blob, ext: ".mp3", mime: "audio/mpeg", duration: Math.max(0.1, end - start), size: blob.size };
}
