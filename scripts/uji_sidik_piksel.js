#!/usr/bin/env node
// Uji v1.0.68 — ALGORITMA SIDIK PIKSEL (aHash 8×8, 64-bit) persis seperti
// skripSidik di electron/main.cjs. Diverifikasi dengan DEKODE NYATA (sharp):
// (1) gambar yang SAMA pada ukuran berbeda (1024/512/300/JPEG q60-92) → hash
//     sama / jarak Hamming kecil (≤ 3) — inilah kunci anti-tertukar: poster lama
//     di History tampil dengan ukuran/param beda tapi harus tetap dikenali;
// (2) gambar BERBEDA → jarak Hamming jauh (> 10) — poster baru tak dianggap lama;
// (3) hashJauh (Hamming ≤ 8) membedakan keduanya dengan benar.
"use strict";
const sharp = require("sharp");
const path = require("path");
const fs = require("fs");

let gagal = 0;
const harus = (ok, msg) => {
  console.log(`  ${ok ? "✓" : "✗"} ${msg}`);
  if (!ok) gagal++;
};

/** aHash 8×8 — MATEMATIKA PERSIS skripSidik (main.cjs v1.0.68):
 * grayscale (r+g+b)/3 → rata-rata → 64 bit → 16 heksa (4 bit/nibble) */
function aHash(pikselRGB, w, h) {
  const g = [];
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      const sx = Math.floor((x * w) / 8);
      const sy = Math.floor((y * h) / 8);
      const i = (sy * w + sx) * 3;
      g.push((pikselRGB[i] + pikselRGB[i + 1] + pikselRGB[i + 2]) / 3);
    }
  }
  let av = 0;
  for (const v of g) av += v;
  av /= 64;
  let hash = "";
  for (let k = 0; k < 16; k++) {
    let n = 0;
    for (let b = 0; b < 4; b++) if (g[k * 4 + b] >= av) n |= 1 << b;
    hash += n.toString(16);
  }
  return hash;
}

/** jarak Hamming antar hash heksa — persis hashJauh di main.cjs */
function jarakHamming(a, b) {
  if (!a || !b || a.length !== b.length) return 999;
  let beda = 0;
  for (let i = 0; i < a.length; i++) {
    let x = (parseInt(a[i], 16) || 0) ^ (parseInt(b[i], 16) || 0);
    while (x) {
      beda += x & 1;
      x >>= 1;
    }
  }
  return beda;
}

async function hashDariFile(file) {
  const { data, info } = await sharp(file).resize(8, 8, { fit: "fill" }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  return aHash(data, info.width, info.height);
}

async function buatGambar(file, w, h, warna1, warna2, gaya) {
  // gambar sintetis "poster": gradien + bentuk berbeda per gaya
  const svg = Buffer.from(
    `<svg width="${w}" height="${h}"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${warna1}"/><stop offset="1" stop-color="${warna2}"/></linearGradient></defs>
      <rect width="${w}" height="${h}" fill="url(#g)"/>
      ${gaya === 1 ? `<circle cx="${w * 0.3}" cy="${h * 0.35}" r="${w * 0.2}" fill="#ffffff" opacity="0.85"/>` : ""}
      ${gaya === 2 ? `<rect x="${w * 0.15}" y="${h * 0.55}" width="${w * 0.7}" height="${h * 0.25}" fill="#101010" opacity="0.8"/>` : ""}
      ${gaya === 3 ? `<polygon points="${w * 0.5},${h * 0.15} ${w * 0.8},${h * 0.75} ${w * 0.2},${h * 0.75}" fill="#ffffff" opacity="0.7"/>` : ""}
      <rect x="${w * 0.1}" y="${h * 0.8}" width="${w * 0.8}" height="${h * 0.1}" fill="#000000" opacity="0.5"/></svg>`,
  );
  await sharp(svg).jpeg({ quality: 90 }).toFile(file);
}

(async () => {
  const dir = fs.mkdtempSync(path.join("/tmp", "sidik-"));
  console.log("(1) gambar SAMA pada ukuran berbeda → sidik harus sama (anti-tertukar):");
  // poster A dibuat 1024 lalu di-resample ke ukuran "History" berbeda + kualitas beda
  const sumber = path.join(dir, "a-1024.jpg");
  await buatGambar(sumber, 1024, 1536, "#3a7bd5", "#f7b733", 1);
  const variasi = [];
  for (const [w, q] of [[512, 80], [300, 60], [256, 92]]) {
    const f = path.join(dir, `a-${w}.jpg`);
    await sharp(sumber).resize(w, Math.round((w * 1536) / 1024)).jpeg({ quality: q }).toFile(f);
    variasi.push(f);
  }
  const ha0 = await hashDariFile(sumber);
  const jarakVariasi = [];
  for (const f of variasi) jarakVariasi.push(jarakHamming(ha0, await hashDariFile(f)));
  harus(jarakVariasi.every((j) => j <= 3), `1024 vs 512/300/256 px → jarak Hamming ${jarakVariasi.join(", ")} (harus ≤ 3)`);

  console.log("(2) gambar BERBEDA → sidik harus JAUH (poster baru tak dianggap lama):");
  const hb = path.join(dir, "b.jpg");
  const hc = path.join(dir, "c.jpg");
  await buatGambar(hb, 1024, 1536, "#e53935", "#1b1b1b", 2);
  await buatGambar(hc, 1024, 1536, "#43a047", "#0d1b3e", 3);
  const ha1 = await hashDariFile(hb);
  const ha2 = await hashDariFile(hc);
  const jB = jarakHamming(ha0, ha1);
  const jC = jarakHamming(ha0, ha2);
  const jBC = jarakHamming(ha1, ha2);
  harus(jB > 10 && jC > 10 && jBC > 10, `jarak antar poster beda: A-B ${jB}, A-C ${jC}, B-C ${jBC} (semua > 10)`);

  console.log("(3) hashJauh (Hamming ≤ 8) memutuskan dengan benar:");
  const hashJauh = (x, y) => jarakHamming(x, y) <= 8;
  harus(hashJauh(ha0, await hashDariFile(variasi[0])) && hashJauh(ha0, await hashDariFile(variasi[2])), "poster lama (ukuran/param beda) → TERDETEKSI lama → ditolak");
  harus(!hashJauh(ha0, ha1) && !hashJauh(ha0, ha2), "poster BARU (frame video lain) → TIDAK terdeteksi lama → diterima");

  fs.rmSync(dir, { recursive: true, force: true });
  if (gagal) {
    console.log(`\nGAGAL: ${gagal} asersi`);
    process.exit(1);
  }
  console.log("\n=== SEMUA UJI SIDIK PIKSEL LULUS ✓ (algoritma terbukti tahan resampling & membedakan poster) ===");
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
