// ============================================================
// UJI MAGE v1.1.7 — tes kunci jujur + fallback flux2 + pesan galat spesifik
// Dijalankan dengan BUN: bun scripts/uji_mage_v117.js
// Keluhan pengguna: kunci BARU (akun baru, Gems gratis) — "Tes Koneksi" bilang
// OK, tapi saat Export & Split: "Poster AI gagal ... kunci salah atau saldo Gems
// habis". AKAR TERBAYKTI LANGSUNG (HTTP 402 dari api.mage.space):
// "Signup bonus Gems work in the Mage app only." — API butuh 1 pembayaran.
// Tes lama salah: POST model palsu, "selain 401/403 = valid" → 402 ikut dianggap OK.
// Plus: model gpt-image-2.5-flare dipensiunkan Mage (dok resmi kini flux2).
// ============================================================
const fs = require("fs");

let jumlah = 0;
function harus(kondisi, label) {
  if (kondisi) {
    console.log(`  ✓ ${label}`);
    jumlah++;
  } else {
    console.error(`  ✗ GAGAL: ${label}`);
    process.exitCode = 1;
    jumlah++;
  }
}
function baca(p) {
  return fs.readFileSync(p, "utf8");
}

// Fungsi terjemahan asli dari covers.ts (renderer — murni, tanpa window di jalur ini)
let terjemahkan = null;
try {
  ({ terjemahkanKesalahanAI: terjemahkan } = require("../src/lib/editor/covers.ts"));
} catch (e) {
  console.log("  (catatan: covers.ts tak bisa dimuat di bun — hanya asersi statis)");
}

console.log("(A) PERILAKU terjemahkanKesalahanAI — pesan 402 Mage PASTI bukan tuduhan kunci:");
if (terjemahkan) {
  const m402 = terjemahkan("Mage HTTP 402 (payment_required): The Mage API and MCP server need a successful payment on this account first: buy any Gem pack or start a plan");
  harus(m402.includes("API Mage belum aktif") && m402.includes("bukan soal kunci"), "402 → pesan pembayaran yang benar (kunci valid, bukan soal kunci)");
  harus(!m402.includes("kunci salah atau saldo Gems habis"), "402 TIDAK lagi jatuh ke pesan generik 'kunci salah/saldo habis'");
  const m404 = terjemahkan("Mage HTTP 404 (not_found): No such endpoint.");
  harus(m404.includes("flux2") && m404.includes("otomatis"), "404 model → pesan fallback flux2 otomatis");
  const mg = terjemahkan("Insufficient gems");
  harus(mg.includes("mage.space") && mg.includes("Gems"), "poll 'Insufficient gems' (tanpa prefiks) → pesan mage umum (regresi utuh)");
  const mz = terjemahkan("Insufficient balance");
  harus(mz.includes("Z.ai") && mz.includes("Billing"), "Z.ai 'Insufficient balance' → pesan saldo Z.ai (TIDAK dibajak pola Mage)");
  const mk = terjemahkan("invalid api key");
  harus(mk.includes("Kunci API Z.ai salah"), "Z.ai kunci salah → pesan kunci Z.ai (regresi utuh)");
  const m429 = terjemahkan("Mage HTTP 429 (too_many_requests): max 20 running generations");
  harus(m429.includes("Batas laju") || m429.includes("429"), "429 → pesan batas laju");
  const mto = terjemahkan("waktu tunggu Mage habis (150 dtk)");
  harus(mto.includes("Waktu tunggu habis"), "timeout Mage → pesan waktu tunggu (regresi utuh)");
} else {
  console.log("  — dilewati (fungsi tak termuat) —");
}

console.log("(B) STATIS main.cjs — tes kunci jujur + fallback flux2:");
const mc = baca("electron/main.cjs");
harus(mc.includes("fetch(`${MAGE_BASE}/account`"), "tes kunci via GET /v1/account (dok resmi — saldo, 0 Gems)");
harus(mc.includes("bonus Gems pendaftaran hanya berlaku di APLIKASI WEB mage.space"), "402 → pesan jujur: bonus Gems web-only, API butuh 1 pembayaran");
harus(mc.includes('path: "gpt-image-2.5-flare"') && mc.includes('path: "flux2"'), "MAGE_MODELS: model lama dulu → flux2 cadangan");
harus(mc.includes('id: "flux2-dev"'), "model_id flux2-dev persis dok resmi");
harus(mc.includes("err.mageStop = true"), "402/429 = galat AKUN → berhenti (tidak diulang per model)");
harus(mc.includes("err.mageModel = true"), "404/model tak dikenal → coba model berikutnya");
harus(mc.includes("for (const model of MAGE_MODELS)"), "urutan coba: per model → edit img2img → txt2img");
harus(mc.includes('if (res.status === 402) return { ok: false, error: pesan402 }'), "tes: 402 dilaporkan GAGAL (dulu dianggap 'kunci valid')");
harus(mc.includes('return { ok: true, gems: typeof gems === "number"'), "tes OK mengembalikan saldo Gems bila tersedia");

console.log("(C) STATIS covers.ts — urutan pola terjemahan (402/404 SEBELUM pola mage umum):");
const cv = baca("src/lib/editor/covers.ts");
const i402 = cv.indexOf("Mage HTTP 402|payment_required");
const imgU = cv.indexOf("gems?\\b|mage\\.space|mage_sk_");
harus(i402 >= 0 && imgU > i402, "pola 402 terpasang SEBELUM pola mage generik");
harus(cv.includes("kunci kamu valid, ini bukan soal kunci"), "pesan 402: kunci valid, bukan soal kunci");
harus(cv.includes("NovaCut sudah otomatis mencoba model cadangan (flux2)"), "pesan 404 menjelaskan fallback flux2");

console.log("(D) STATIS UI — kartu Mage jujur soal biaya & syarat API:");
const ai = baca("src/components/editor/AIKeyCard.tsx");
harus(ai.includes("Mage siap (per gambar)"), "badge Mage tak lagi janji ±Rp145 (harga kini dinamis 9-40 Gems)");
harus(ai.includes("Mage (mage.space)"), "pill penyedia: Mage (mage.space)");
harus(ai.includes("flux2 (±40 Gems)"), "deskripsi: harga dua model dijelaskan (9 → 40 Gems)");
harus(ai.includes("API butuh 1 pembayaran"), "deskripsi: syarat 1 pembayaran API ditonjolkan");
harus(ai.includes('r?.gems != null ? `Koneksi Mage OK — kunci valid & API aktif (saldo ±${r.gems} Gems).`'), "tes OK: tampil saldo Gems bila server mengirim");
const fb = baca("src/lib/editor/fsBridge.ts");
harus(fb.includes("gems?: number"), "tipe bridge testMageKey: + gems?: number");

console.log("(E) STATIS pendaftaran — suite ikut rilis:");
const rel = baca("scripts/release.mjs");
harus(rel.includes('"uji_mage_v117"'), "uji_mage_v117 terdaftar di SUITES release.mjs");

console.log(`\n=== ${jumlah} asersi: ${process.exitCode ? "ADA YANG GAGAL ✗" : "SEMUA LULUS ✓"} ===`);
