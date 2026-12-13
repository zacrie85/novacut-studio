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
//   GH_TOKEN=ghp_xxx node scripts/release.mjs ...  autentikasi GitHub CLI
// ============================================================
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { execSync } from "node:child_process";

const args = process.argv.slice(2);
const VERSION = args.find((a) => /^\d+\.\d+\.\d+$/.test(a));
const TAG = VERSION ? `v${VERSION}` : null;
const DRY = args.includes("--dry-run");
const skipTests = args.includes("--skip-tests");
const notesIdx = args.indexOf("--notes-file");
const NOTES_FILE = notesIdx >= 0 ? args[notesIdx + 1] : null;
const SUITES = [
  "uji_antrean_mivo", "uji_bersihkan_judul", "uji_fit_judul", "uji_kamera_halus",
  "uji_fitur_v110", "uji_sidik_piksel", "uji_skrip_otomasi",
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

if (!VERSION) die("Pemakaian: node scripts/release.mjs <versi semver, mis. 1.2.0> [--dry-run] [--notes-file <file>] [--skip-tests]");
console.log(`🚀 Rilis NovaCut Studio ${TAG}${DRY ? " (DRY-RUN)" : ""}\n`);

// 0) kondisi repo
const branch = execSync("git branch --show-current").toString().trim();
const dirty = execSync("git status --porcelain").toString().trim();
if (dirty && !DRY) die("Pohon kerja kotor — commit/stash dulu sebelum rilis.");
console.log(`① Branch '${branch}' bersih ✓`);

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
  console.log("③ Jalankan 7 suite uji regresi (bun)...");
  for (const s of SUITES) {
    if (DRY) { console.log(`  (dry) node scripts/${s}.js`); continue; }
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
sh(`git push origin ${branch} --tags`);

// 4) GitHub Release (pemicu CI build desktop)
console.log("⑤ Buat GitHub Release...");
if (NOTES_FILE) {
  if (!existsSync(NOTES_FILE)) die(`File catatan tidak ada: ${NOTES_FILE}`);
  sh(`gh release create ${TAG} --title "NovaCut Studio ${TAG}" --notes-file "${NOTES_FILE}" --target ${branch}`);
} else {
  sh(`gh release create ${TAG} --title "NovaCut Studio ${TAG}" --generate-notes --target ${branch}`);
}

// 5) pantau CI sampai selesai (maks ±40 menit)
console.log("⑥ Pantau CI build desktop...");
if (!DRY) {
  const runUrl = execSync(`gh run list --branch ${branch} --limit 1 --json url --jq ".[0].url"`).toString().trim();
  console.log(`   ${runUrl}`);
  const maksPolling = 40;
  for (let i = 0; i < maksPolling; i++) {
    execSync("sleep 60");
    const status = execSync(`gh run list --branch ${branch} --limit 1 --json status,conclusion --jq ".[0].status + \\" /\\" + (.[0].conclusion // \\"None\\")"`).toString().trim();
    console.log(`   (${i + 1}) ${status}`);
    if (status.includes("completed / success")) { console.log(`\n🎉 RILIS ${TAG} SUKSES — installer .exe terlampir di GitHub Release.`); process.exit(0); }
    if (status.includes("completed /")) die(`CI gagal: ${runUrl}`);
  }
  die("CI belum selesai dalam 40 menit — pantau manual di URL di atas.");
}
console.log("\n(dry-run selesai — tidak ada perubahan)");
