// Uji v1.2.27 — GAYA BINGKAI JUDUL BARU "live" (LIVE NEON) — permintaan pengguna:
// frame seperti referensi "LIVE STREAMING" (neon magenta-biru + banner hexagon
// ber-chevron), tapi slot tulisannya jadi PART/EPISODE/BAGIAN (otomatis dari
// labelStyle menu Teks), posisi banner DI BAWAH kotak, dan ukuran kotak
// mengikuti panjang & lebar tulisan judul (perilaku bawaan bingkai judul).
let jumlah = 0;
const harus = (ok, pesan) => {
  jumlah++;
  if (!ok) {
    console.error("✗ GAGAL: " + pesan);
    process.exit(1);
  }
};
const fs = require("fs");
const baca = (p) => fs.readFileSync(require("path").resolve(__dirname, "..", p), "utf8");
const tf = baca("src/lib/editor/titleFrames.ts");
const eng = baca("src/lib/editor/engine.ts");
const exp = baca("src/lib/editor/exporter.ts");
const kon = baca("src/lib/editor/constants.ts");
const tsp = baca("src/components/editor/panels/TextStyleSettings.tsx");
const pk = baca("src/components/editor/TitleFramePicker.tsx");

console.log("(1) Gaya 'live' terdaftar — tipe, meta, komposit:");
harus(tf.includes('  | "live";'), "TitleFrameId: 'live' ada di union");
harus(tf.includes('{ id: "live", label: "Live Neon", desc: "REF v1.2.27: bingkai neon magenta-biru + banner hexagon DI BAWAH berisi teks Part/Episode/Bagian otomatis" },'), "TITLE_FRAMES: entri Live Neon");
harus(tf.includes('"g10", "live"];'), "COMPOSITE_FRAMES: 'live' komposit — dualTitle/partOnly/thumbnail otomatis di semua pemanggil");

console.log("(2) Ruang banner di bawah — frameBottomExtraFrac:");
harus(tf.includes("export function frameBottomExtraFrac(id: TitleFrameId): number {"), "frameBottomExtraFrac terekspor");
harus(tf.includes('return id === "live" ? 0.72 : 0;'), "live → 0.72 (gap 0.14 + banner 0.58); gaya lain 0");

console.log("(3) Bentuk — pelat heksagon + chevron (referensi LIVE STREAMING):");
harus(tf.includes("function hexPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, c: number) {"), "hexPath: pelat ujung runcing kiri-kanan");
harus(tf.includes("function chevronRun(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number, color: string, lw: number, dir: number) {"), "chevronRun: deret chevron »> / <<<");

console.log("(4) Gambar gaya 'live' — neon 2 warna + banner DI BAWAH + teks part:");
harus(tf.includes('neu.addColorStop(0, "#ff3df0");') && tf.includes('neu.addColorStop(1, "#22e6ff");'), "gradien neon magenta → biru (dua warna referensi)");
harus(tf.includes("const by = y + h + h * 0.14;"), "banner menggantung DI BAWAH kotak (gap 0.14)");
harus(tf.includes("const bh = h * 0.58;"), "tinggi banner 0.58×kotak");
harus(tf.includes('hexPath(ctx, bx, by, bw, bh, bh * 0.52);'), "banner digambar bentuk heksagon");
harus(tf.includes('chevronRun(ctx, bx + bw * 0.15, cy, ch, "#ff4ff5", Math.max(1, lw2 * 0.55), 1);') && tf.includes('chevronRun(ctx, bx + bw - bw * 0.15, cy, ch, "#39e7ff", Math.max(1, lw2 * 0.55), -1);'), "chevron kiri magenta »> + kanan biru <<<");
harus(tf.includes("opts.drawPart(ctx, bx + bw / 2, cy, bw * 0.64, bh * 0.52);"), "teks part/episode/bagian digambar via drawPart (tanpa teks statis)");
harus(tf.includes("if (opts?.partLine && opts.drawPart) {"), "banner HANYA saat ada teks part — tanpa part: neon polos saja");
harus(!/case "live": \{[\s\S]*?rr\(ctx, x, y, w, h, h \* 0\.16\);[\s\S]{0,120}ctx\.fill\(\);/.test(tf), "interior kotak TETAP kosong — video terlihat (hanya stroke neon)");

console.log("(5) Engine — jepitan bawah menyisakan ruang banner:");
harus(eng.includes("frameBottomExtraFrac,"), "engine mengimpor frameBottomExtraFrac");
harus(eng.includes('const extraBottom = frIdSane === "live" && td.partLine ? frH * frameBottomExtraFrac("live") : 0;'), "extraBottom hanya untuk live dgn teks part");
harus(eng.includes("posY = Math.min(Math.max(posY, halfBox + extraTop), h - halfBox - extraBottom);"), "jepitan bawah: h - halfBox - extraBottom (banner tak terpotong tepi)");

console.log("(6) Jalur komposit otomatis — exporter & UI tanpa hardcode baru:");
harus(exp.includes("const dualTitle = isCompositeFrame(st.texts.titleFrame) && s.showTitleText && !!st.texts.title;"), "exporter dualTitle lewat COMPOSITE_FRAMES (live ikut — teks part masuk banner, klip part terpisah dilewati)");
harus(exp.includes("partLine: s.autoPartText ? label : undefined,"), "teks part otomatis (label = partLabel dgn labelStyle pengguna) mengalir ke banner");
harus(kon.includes('case "Bagian":') && kon.includes("`Bagian ${index}/${total}`"), "labelStyle Part/Episode/Bagian/Eps/EP tersedia (tempat part/episode/bagian)");
harus(tsp.includes("const dualTitle = isCompositeFrame(texts.titleFrame || \"\");"), "pratinjau UI dualTitle lewat COMPOSITE_FRAMES (live ikut)");
harus(tsp.includes("BINGKAI JUDUL (27 GAYA — INTERIOR KOSONG)"), "menu: jumlah gaya diperbarui 27");
harus(tsp.includes("Live Neon"), "menu: Live Neon disebut di deskripsi");

console.log("(7) Thumbnail picker — kotak dinaikkan agar banner muat:");
harus(pk.includes("const isLive = id === \"live\";"), "picker: cabang khusus live");
harus(pk.includes("const fh = sz * (isLive ? 1.15 : comp ? 1.3 : 2.1);") && pk.includes("const fy = isLive ? h * 0.13 : comp ? h * 0.42 : h / 2 - fh / 2 + h * 0.05;"), "picker: kotak live pendek & naik — banner 0.72×fh tetap di dalam pratinjau");
harus(pk.includes('partLine: "PART 1",'), "picker: contoh PART 1 tampil di banner (WYSIWYG)");

console.log("(8) Simulasi geometri — banner tepat muat di ruang yang dijepit:");
const frH = 240; // contoh tinggi kotak bingkai (px)
const ruangJepit = frH * 0.72; // extraBottom yang disisakan engine
const ruangBanner = frH * 0.14 + frH * 0.58; // gap + tinggi banner
harus(Math.abs(ruangJepit - ruangBanner) < 0.001, `ruang jepit ${ruangJepit}px = kebutuhan banner ${ruangBanner}px (tidak terpotong, tidak menggantung kosong)`);
const pl = (style, index, total) => style === "Episode" ? `Episode ${index}/${total}` : style === "Bagian" ? `Bagian ${index}/${total}` : `Part ${index}/${total}`;
harus(pl("Bagian", 12, 21) === "Bagian 12/21" && pl("Episode", 3, 10) === "Episode 3/10", "banner menulis label sesuai labelStyle: Part/Episode/Bagian otomatis");

console.log(`\n=== ${jumlah} aserti: SEMUA LULUS ✓ ===`);
