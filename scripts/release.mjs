#!/usr/bin/env node
// ============================================================
// scripts/release.mjs — SATU SKRIP RILIS DINAMIS NovaCut Studio
// Menggantikan puluhan skrip rilis lama (release_v*.py/.sh,
// rel_notes_*.py, poll_release_*.py, gh_release_notes*.py).
//
// Pemakaian:
//   node scripts/release.mjs 1.2.0                 rilis penuh (bump → uji → commit → tag → push → GitHub Release → pantau CI)
//   node scripts/release.mjs 1.2.0 --dry-run       tampilkan langkah tanpa mengeksekusi
//   node scripts/release.mjs 1.2.0 --notes-file n.md   pakai catatan rilis kustom
//   node scripts/release.mjs 1.2.0 --skip-tests    lewati suite uji (tidak disarankan)
//   GH_TOKEN=ghp_xxx node scripts/release.mjs ...  autentikasi GitHub REST API (curl, tanpa gh CLI)
// ============================================================
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { execSync, execFileSync } from "node:child_process";

const args = process.argv.slice(2);
const VERSION = args.find((a) => /^\d+\.\d+\.\d+$/.test(a));
const TAG = VERSION ? `v${VERSION}` : null;
const DRY = args.includes("--dry-run");
const LANJUT = args.includes("--resume"); // lewati ①-④ (sudah selesai), langsung buat release + pantau CI
const skipTests = args.includes("--skip-tests");
const notesIdx = args.indexOf("--notes-file");
const NOTES_FILE = notesIdx >= 0 ? args[notesIdx + 1] : null;
const SUITES = [
  "uji_antrean_mivo", "uji_bersihkan_judul", "uji_fit_judul", "uji_kamera_halus",
  "uji_ai_track", "uji_fitur_v110", "uji_sidik_piksel", "uji_skrip_otomasi", "uji_zoom_gambar", "uji_mage_v117", "uji_mage_web",
  "uji_pollinations",
];

function sh(cmd, opts = {}) {
  console.log(`  $ ${cmd}`);
  if (DRY) return "";
  return execSync(cmd, { stdio: "inherit", ...opts });
}
function die(msg) {
  console.error(`✗ ${msg}`);
  process.exit(1);
}

const REPO = "zacrie85/novacut-studio";
// Satu pintu GitHub REST API via curl (sandbox tak punya gh CLI)
function api(method, path, data) {
  const tok = process.env.GH_TOKEN;
  if (!tok) die("GH_TOKEN env wajib (export GH_TOKEN=... sebelum menjalankan skrip)");
  const args = ["-sS", "-X", method,
    "-H", `Authorization: Bearer ${tok}`,
    "-H", "Accept: application/vnd.github+json"];
  if (data) args.push("-d", JSON.stringify(data));
  args.push(`https://api.github.com/repos/${REPO}${path}`);
  const out = execFileSync("curl", args, { encoding: "utf8", maxBuffer: 32 * 1024 * 1024 });
  try {
    return JSON.parse(out);
  } catch {
    die(`API jawaban tidak terbaca: ${out.slice(0, 200)}`);
  }
}

if (!VERSION) die("Pemakaian: node scripts/release.mjs <versi semver, mis. 1.2.0> [--dry-run] [--notes-file <file>] [--skip-tests]");
console.log(`🚀 Rilis NovaCut Studio ${TAG}${DRY ? " (DRY-RUN)" : ""}\n`);

// 0) kondisi repo
const branch = execSync("git branch --show-current").toString().trim();
if (!LANJUT) {
  const dirty = execSync("git status --porcelain").toString().trim();
  if (dirty && !DRY) die("Pohon kerja kotor — commit/stash dulu sebelum rilis.");
  console.log(`① Branch '${branch}' bersih ✓`);
// penjaga versi: tag/release tak boleh sudah ada (lokal maupun remote) — gagal cepat, bukan di tengah jalur
if (execSync(`git tag -l ${TAG}`).toString().trim()) die(`Tag ${TAG} sudah ada di repo lama — pilih nomor versi lain (cek: git tag -l).`);
if (!DRY) {
  const cek = api("GET", `/releases/tags/${TAG}`);
  if (cek && cek.html_url) die(`Release ${TAG} sudah ada di GitHub — pilih nomor versi lain.`);
}

// 1) bump package.json + src/lib/versi.ts
const pkgPath = "package.json";
const pkg = JSON.parse(readFileSync(pkgPath, "utf8"));
const versiPath = "src/lib/versi.ts";
const versiSrc = readFileSync(versiPath, "utf8");
if (!existsSync(versiPath) || !/export const VERSI = "/.test(versiSrc)) die("src/lib/versi.ts tidak ditemukan / tanpa VERSI");
console.log(`② Bump versi ${pkg.version} → ${VERSION}`);
pkg.version = VERSION;
if (!DRY) writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + "\n");
if (!DRY) writeFileSync(versiPath, versiSrc.replace(/export const VERSI = "[^"]+";/, `export const VERSI = "${VERSION}";`));
else console.log(`  (dry) package.json & versi.ts → ${VERSION}`);

// 2) jalankan 9 suite uji regresi
if (!skipTests) {
  console.log("③ Jalankan 8 suite uji regresi (bun)...");
  for (const s of SUITES) {
    if (DRY) { console.log(`  (dry) bun scripts/${s}.js`); continue; }
    try {
      execSync(`bun scripts/${s}.js`, { stdio: "pipe" });
      console.log(`  ✓ ${s}`);
    } catch {
      die(`Suite ${s} GAGAL — rilis dibatalkan (perbaiki dulu, jangan --skip-tests sembarangan).`);
    }
  }
} else console.log("③ (dilewati) suite uji");

// 3) commit + tag + push
  console.log(`④ Commit ${TAG} + tag + push...`);
  sh("git add package.json src/lib/versi.ts");
  sh(`git commit -m "${TAG}: rilis ${VERSION} (via scripts/release.mjs)"`);
  sh(`git tag ${TAG}`);
  // push terpisah: branch dulu, lalu HANYA tag baru — tag basi era lama tidak lagi menolak seluruh push
  sh(`git push origin ${branch}`);
  sh(`git push origin ${TAG}`);
} else {
  console.log(`↩️ --resume: ①-④ dilewati — langsung buat GitHub Release + pantau CI untuk ${TAG}`);
}

// 4) GitHub Release (pemicu CI build desktop — workflow on: release created)
console.log("⑤ Buat GitHub Release...");
if (!DRY) {
  if (NOTES_FILE && !existsSync(NOTES_FILE)) die(`File catatan tidak ada: ${NOTES_FILE}`);
  const catatan = NOTES_FILE ? readFileSync(NOTES_FILE, "utf8") : `Rilis otomatis ${TAG}`;
  const rel = api("POST", "/releases", {
    tag_name: TAG,
    target_commitish: branch,
    name: `NovaCut Studio ${TAG}`,
    body: catatan,
    generate_release_notes: !NOTES_FILE,
  });
  if (!rel || !rel.html_url) die(`Gagal membuat release: ${JSON.stringify(rel ?? null).slice(0, 300)}`);
  console.log(`   ✓ ${rel.html_url}`);
}

// 5) pantau CI sampai selesai (maks ±40 menit) — run dipetakan ke SHA commit rilis
//    (run yang dipicu event "release" tidak selalu ber-head_branch nama branch)
console.log("⑥ Pantau CI build desktop...");
if (!DRY) {
  // mode resume: pantau commit tempat TAG berada (bukan HEAD yang mungkin sudah bergeser)
  const sha = LANJUT ? execSync(`git rev-parse ${TAG}^{}`).toString().trim() : execSync("git rev-parse HEAD").toString().trim();
  const maksPolling = 40;
  let urlRun = "";
  for (let i = 0; i < maksPolling; i++) {
    execSync("sleep 60");
    const r = api("GET", "/actions/runs?per_page=15");
    const runs = r.workflow_runs || [];
    const run = runs.find((x) => x.head_sha === sha) || runs.find((x) => x.head_branch === TAG);
    if (!run) {
      console.log(`   (${i + 1}) menunggu run CI muncul...`);
      continue;
    }
    urlRun = run.html_url;
    console.log(`   (${i + 1}) ${run.status} / ${run.conclusion ?? "None"} — ${urlRun}`);
    if (run.status === "completed" && run.conclusion === "success") {
      const rel = api("GET", `/releases/tags/${TAG}`);
      const aset = (rel.assets || []).map((a) => a.name);
      console.log(`\n🎉 RILIS ${TAG} SUKSES — aset release: ${aset.join(", ") || "(belum ada)"}`);
      process.exit(aset.some((a) => /\.(exe|zip)$/i.test(a)) ? 0 : 2);
    }
    if (run.status === "completed") die(`CI gagal (${run.conclusion}) — ${urlRun}`);
  }
  die(`CI belum selesai dalam 40 menit — pantau manual: ${urlRun}`);
}
console.log("\n(dry-run selesai — tidak ada perubahan)");
