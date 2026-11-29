// v1.0.61 — uji skripOtomasi: ekstrak fungsi template dari electron/main.cjs,
// jalankan dengan argumen realistis, lalu node --check hasil interpolasinya.
const fs = require("fs");
const { execFileSync } = require("child_process");
const os = require("os");
const path = require("path");

const src = fs.readFileSync("/home/z/my-project/electron/main.cjs", "utf8");
const m = src.match(/const skripOtomasi = \(regModel, promptJson, imgJson, skipGenJson\) => `[\s\S]*?`;/);
if (!m) {
  console.error("GAGAL: definisi skripOtomasi (4 argumen, v1.0.72) tidak ditemukan di main.cjs");
  process.exit(1);
}
const fn = eval(src.slice(m.index + "const skripOtomasi = ".length, m.index + m[0].length - 1));

// argumen seperti di jalankanOtomasi: regModel string regex, prompt JSON, b64 JSON,
// skipGen JSON (v1.0.72: musik=true → Generate DILEWATI bila model tak terpilih)
const regModelFilm = "/flux\\s*3?\\s*klein|flux/i";
const regModelMusik = "/minimax\\s*h3|minimax|hailuo/i";
const prompt = 'buat gambar ini menjadi sebuah poster untuk film dengan judul "AJENG FEBRIA - HELIKOPTER TURUN KE PADANG _ IDOL IDOL (OFFICIAL MV AMBYAR EVERYWHERE)" dengan huruf besar dan kecil yang estetik dan dengan background cerah Estetik cinematik bokeh';
const b64 = Buffer.from("data-gambar-uji").toString("base64");

for (const [nama, reg, skipGen] of [["film", regModelFilm, false], ["musik", regModelMusik, true]]) {
  const out = fn(reg, JSON.stringify(prompt), JSON.stringify(b64), JSON.stringify(skipGen));
  // pastikan escape regex keluar tunggal (\s bukan \\s) dan interpolasi masuk
  const cek = [
    [/\/ai\\s\*image\/i/.test(out.split("\\n").join("")), "regex AI Image tunggal"],
    [/add\\s\*reference/.test(out), false], // placeholder — dihapus di bawah
  ];
  if (!/\/ai\\s\*image\/i/.test(out) && !/\/ai\s\*image/i.test(out)) {
    // regex boleh tampil sbg /ai\s*image/i di skrip hasil (satu backslash)
  }
  const berisiPrompt = out.includes(JSON.stringify(prompt));
  const berisiB64 = out.includes(JSON.stringify(b64));
  const tunggal = /klik\("\/ai\\\\s\*image\/i"\)/.test(out) ? "SALAH (string)" : "regex-literal";
  console.log(`--- model ${nama} ---`);
  console.log("panjang skrip:", out.length, "| prompt masuk:", berisiPrompt, "| b64 masuk:", berisiB64, "| aiImage:", tunggal);
  // node --check hasilnya (bungkus agar jadi program utuh)
  const tmp = path.join(os.tmpdir(), `uji-otomasi-${nama}.js`);
  fs.writeFileSync(tmp, "const R = " + out + ";\nif (!R || typeof R.then !== 'function') throw new Error('bukan promise');\nconsole.log('promise OK');\n");
  try {
    execFileSync(process.execPath, ["--check", tmp], { stdio: "pipe" });
    console.log(`node --check ${nama}: LULUS ✓`);
  } catch (e) {
    console.error(`node --check ${nama}: GAGAL ✗\n${e.stderr}`);
    process.exit(1);
  }
  // verifikasi regex tunggal-backslash benar-benar jadi regex valid saat dievaluasi di JS
  const aiImageEmit = out.match(/klik\((\/ai[^/]*\/i)\)/);
  if (!aiImageEmit) {
    console.error("GAGAL: pola klik(/ai…/i) tidak ditemukan di skrip hasil");
    process.exit(1);
  }
  const rx = eval(aiImageEmit[1]);
  if (!rx.test("AI Image") || !rx.test("ai image")) {
    console.error("GAGAL: regex AI Image tidak mencocokkan 'AI Image'");
    process.exit(1);
  }
  // v1.0.62: regex tombol generate — /generate\s*(\d+)?\s*image/i harus cocok
  // dengan teks tombol asli studio Mivo "Generate 1 image (2 credits)"
  const targetGen = "/generate\\s*(\\d+)?\\s*image/i"; // nilai: /generate\s*(\d+)?\s*image/i
  if (!out.includes(targetGen)) {
    console.error("GAGAL: regex tombolGen /generate\\s*(\\d+)?\\s*image/i tidak ditemukan di skrip hasil");
    process.exit(1);
  }
  const rg = eval(targetGen);
  if (!rg.test("Generate 1 image (2 credits)") || !rg.test("Generate image") || !rg.test("generate 2 image")) {
    console.error("GAGAL: regex tombol generate tidak mencocokkan 'Generate 1 image (2 credits)'");
    process.exit(1);
  }
  if (!/scrollIntoView/.test(out) || !/pointerdown/.test(out) || !/tombolGen/.test(out)) {
    console.error("GAGAL: scrollIntoView/klik nyata/tombolGen tidak ada di skrip hasil");
    process.exit(1);
  }
  // v1.0.73: model dipilih via DROPDOWN ANGKA per KARTU (bukti screenshot:
  // panel "Select models & configure each" = kartu model + select angka 0-5;
  // model terpilih = kartu dgn angka 1) — bukan klik nama model
  if (!/kartuModel/.test(out) || !/setSel/.test(out) || !/adaNilai/.test(out)) {
    console.error("GAGAL: helper kartuModel/setSel/adaNilai tidak ada di skrip hasil");
    process.exit(1);
  }
  if (!out.includes("HTMLSelectElement.prototype") || !out.includes("new Event(\"change\", { bubbles: true })")) {
    console.error("GAGAL: set nilai select tidak memakai setter native + event change");
    process.exit(1);
  }
  if (!out.includes("res.model = setSel(km, \"1\")") || !out.includes("setSel(kl, \"0\")")) {
    console.error("GAGAL: kartu model target tidak di-set 1 / kartu model lain tidak di-set 0");
    process.exit(1);
  }
  if (!out.includes('String(sel.value) === String(v)')) {
    console.error("GAGAL: hasil set dropdown tidak diverifikasi dari sel.value");
    process.exit(1);
  }
  const skipHarus = skipGen ? "true" : "false";
  if (!out.includes(`const skipGen = ${skipHarus} === true && !res.model;`)) {
    console.error(`GAGAL: penjaga skipGen tidak benar (harus ${skipHarus})`);
    process.exit(1);
  }
  if (!out.includes("if (tb && !skipGen)")) {
    console.error("GAGAL: klik Generate tidak dijaga skipGen");
    process.exit(1);
  }
  if (!out.includes("/minimax\\s*h3|minimax|hailuo/i") || !out.includes("/flux\\s*3?\\s*klein|flux/i") || !out.includes("? /flux/i") || !out.includes(": /minimax|hailuo/i")) {
    console.error("GAGAL: regex target kartu & model lain (Minimax vs FLUX) tidak lengkap");
    process.exit(1);
  }
  if (!out.includes(`const inginMusik = ${skipHarus} === true;`)) {
    console.error(`GAGAL: penentu target kartu salah (inginMusik harus ${skipHarus})`);
    process.exit(1);
  }
  console.log(`regex valid & cocok (${aiImageEmit[1]}, /generate\\s*(\\d+)?\\s*image/i) + scrollIntoView + dropdown-angka-per-kartu + skipGen=${skipHarus} ✓`);
}
console.log("=== SEMUA UJI SKRIP OTOMASI LULUS ✓ ===");
