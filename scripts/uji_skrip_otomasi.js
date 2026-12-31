// v1.0.61 — uji skripOtomasi: ekstrak fungsi template dari electron/main.cjs,
// jalankan dengan argumen realistis, lalu node --check hasil interpolasinya.
const fs = require("fs");
const { execFileSync } = require("child_process");
const os = require("os");
const path = require("path");

const src = fs.readFileSync(require("path").resolve(__dirname, "..", "electron/main.cjs"), "utf8");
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
  // v1.0.74: HANYA kartu target aktif — SEMUA kartu model lain di-nol-kan.
  // Penyebab v1.0.73: batas teks kartu 400 karaktek terlalu ketat utk kartu
  // TERBUKA (teks bantuan "Prompt rewrite…" > 400) → kartu FLUX tak dikenali →
  // tak pernah di-nol-kan → 2 gambar dobel tagihan.
  if (!/kartuSel/.test(out) || !/setSel/.test(out) || !/adaNilai/.test(out)) {
    console.error("GAGAL: helper kartuSel/setSel/adaNilai tidak ada di skrip hasil");
    process.exit(1);
  }
  if (!out.includes("t.length < 2000") || !out.includes("up < 8")) {
    console.error("GAGAL: batas teks kartu 2000 karakter / naik 8 level tidak ada");
    process.exit(1);
  }
  if (!out.includes("HTMLSelectElement.prototype") || !out.includes("new Event(\"change\", { bubbles: true })")) {
    console.error("GAGAL: set nilai select tidak memakai setter native + event change");
    process.exit(1);
  }
  if (!out.includes("res.model = setSel(km, \"1\")") || !out.includes("setSel(sel, \"0\")")) {
    console.error("GAGAL: kartu target tidak di-set 1 / kartu lain tidak dinolkan");
    process.exit(1);
  }
  if (!out.includes('String(sel.value) === String(v)')) {
    console.error("GAGAL: hasil set dropdown tidak diverifikasi dari sel.value");
    process.exit(1);
  }
  // penjaga select penghitung: hanya select dgn opsi 0 DAN 1 yang disentuh
  if (!out.includes("adaNilai(s, \"0\") && adaNilai(s, \"1\")")) {
    console.error("GAGAL: penjaga select penghitung (opsi 0 & 1) tidak ada — dropdown Aspect/Resolution/Format bisa ikut terubah!");
    process.exit(1);
  }
  // kartu target dijaga dari dinolkan lewat tolak=reIngin
  if (!out.includes("kartuSel(s, reModelApa, reIngin)")) {
    console.error("GAGAL: penjaga kartu target (tolak reIngin) tidak ada — kartu target bisa ikut dinolkan!");
    process.exit(1);
  }
  if (!out.includes("res.lainAktif")) {
    console.error("GAGAL: penanda kartu lain masih aktif (res.lainAktif) tidak ada");
    process.exit(1);
  }
  const skipHarus = skipGen ? "true" : "false";
  if (!out.includes(`const skipGen = ${skipHarus} === true && (!res.model || !!res.lainAktif);`)) {
    console.error(`GAGAL: penjaga skipGen v1.0.74 tidak benar (harus ${skipHarus})`);
    process.exit(1);
  }
  if (!out.includes("if (tb && !skipGen)")) {
    console.error("GAGAL: klik Generate tidak dijaga skipGen");
    process.exit(1);
  }
  if (!out.includes("/minimax\\s*h3|minimax|hailuo/i") || !out.includes("/flux\\s*3?\\s*klein|flux/i") || !out.includes("/flux|klein|seedream|z-image|gpt\\s*image/i") || !out.includes("/minimax|hailuo|seedream|z-image|gpt\\s*image/i")) {
    console.error("GAGAL: regex target kartu & daftar nama model lain tidak lengkap");
    process.exit(1);
  }
  if (!out.includes(`const inginMusik = ${skipHarus} === true;`)) {
    console.error(`GAGAL: penentu target kartu salah (inginMusik harus ${skipHarus})`);
    process.exit(1);
  }
  console.log(`regex valid & cocok (${aiImageEmit[1]}, /generate\\s*(\\d+)?\\s*image/i) + scrollIntoView + nolkan-semua-kartu-lain + skipGen=${skipHarus} ✓`);
}
console.log("=== SEMUA UJI SKRIP OTOMASI LULUS ✓ ===");
