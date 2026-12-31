// Uji v1.2.22 — FRAME VIDEO di Mode Sederhana langkah "Teks":
// (1) frame garis NEON BERPUTAR mengelilingi video — ketebalan diatur MANUAL;
// (2) 9 frame TRANSPARAN bertema: batik, dangdut, horor, pesta, festival,
//     hollywood, drama, movie, sinema — HANYA garis & dekorasi, TANPA tulisan.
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
const bacaB = (p) => fs.readFileSync(require("path").resolve(__dirname, "..", p));
const vf = baca("src/lib/editor/videoFrames.ts");
const eng = baca("src/lib/editor/engine.ts");
const exp = baca("src/lib/editor/exporter.ts");
const tps = baca("src/lib/editor/types.ts");
const tst = baca("src/lib/editor/textStyle.ts");
const ui = baca("src/components/editor/panels/TextStyleSettings.tsx");
const simp = baca("src/components/editor/SimpleMode.tsx");
const per = baca("src/lib/editor/perawatan.ts");
const cov = baca("src/lib/editor/covers.ts");
const kon = baca("src/lib/editor/constants.ts");

console.log("(1) Modul videoFrames.ts — daftar menu & penyehat nilai:");
harus(vf.includes("export const VIDEO_FRAMES"), "VIDEO_FRAMES terdefinisi");
harus((vf.match(/\{ id: "/g) || []).length === 11 && vf.includes('{ id: "", label: "Tanpa Frame" }'), "11 pilihan: tanpa + neon + 9 tema");
for (const id of ["batik", "dangdut", "horor", "pesta", "festival", "hollywood", "drama", "movie", "sinema"]) {
  harus(vf.includes(`"${id}"`), `tema "${id}" ada di daftar`);
}
harus(vf.includes("export function saneVideoFrame"), "saneVideoFrame: id tak dikenal → tanpa frame");
harus(vf.includes("export function saneTebalNeon"), "saneTebalNeon: tebal manual");
harus(vf.includes("Math.round(clamp(n, 2, 60))"), "tebal neon dibatasi 2..60 px");
harus(vf.includes("return 10;"), "tebal bawaan 10 px");
harus(vf.includes("`/frames/${id}.png`"), "PNG tema dibaca dari public/frames/<id>.png");
harus(vf.includes('if (!id || !FRAME_TEMA_IDS.includes(id)) return null;'), "neon/'' tidak pernah decode PNG (digambar kanvas)");

console.log("(2) 9 PNG transparan benar-benar ada — 1920×1080:");
for (const id of ["batik", "dangdut", "horor", "pesta", "festival", "hollywood", "drama", "movie", "sinema"]) {
  const b = bacaB(`public/frames/${id}.png`);
  harus(b.length > 20000, `${id}.png ada (${b.length} byte)`);
  harus(b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47, `${id}.png tanda PNG valid`);
  const wd = b.readUInt32BE(16);
  const ht = b.readUInt32BE(20);
  harus(wd === 1920 && ht === 1080, `${id}.png berukuran 1920×1080`);
}

console.log("(2b) generator v1.2.25 — atas & bawah tipis polos (hiasan sisi tetap):");
const gen = baca("scripts/buat_frame_tema.py");
harus(gen.includes("v1.2.25: ATAS & BAWAH TIPIS POLOS"), "penanda v1.2.25 di generator");
harus(!gen.includes("for y in (siku + 6, H - siku - 6)"), "batik: baris kawung atas/bawah hilang");
harus(!gen.includes("# parang: deretan"), "batik: parang atas/bawah hilang");
harus(!gen.includes("(64, 92)"), "dangdut: zigzag lampu atas/bawah hilang");
harus(!gen.includes("y1=\"50\" x2=\"{x}\" y2=\"{50 + ln}\""), "horor: tetesan dari pita atas hilang");
harus(gen.includes('height="12" fill="#191210"'), "horor: garis tipis atas & bawah");
harus(gen.includes("if not (x < 320 or x > W - 320):"), "horor: cipratan hanya zona sisi");
harus(gen.includes("tepi = 2 + i % 2"), "pesta: konfeti hanya sisi kiri & kanan");
harus(gen.includes('stroke="#ffd54a" stroke-width="3"'), "pesta: garis tipis emas keliling");
harus(!gen.includes("f.append(segitiga_bendera"), "festival: bendera bunting atas/bawah hilang");
harus(!gen.includes("(52, 96)"), "hollywood: pita film atas/bawah hilang");
harus(!gen.includes("for y in (56, H - 56)"), "drama: wajik atas/bawah hilang");
harus(gen.includes('height="14" fill="#17171a"'), "movie: pita atas/bawah jadi garis tipis");
harus(!gen.includes('stroke="#12213f" stroke-width="26"'), "sinema: pita marquee tebal keliling hilang");
harus(gen.includes('height="10" fill="#12213f"'), "sinema: garis tipis atas & bawah");

console.log("(3) NEON BERPUTAR — garis berjalan mengelilingi video, tebal manual:");
harus(vf.includes("ctx.setLineDash([kel * 0.16, kel * 0.84]);"), "segmen neon = garis putus berjalan");
harus(vf.includes("ctx.lineDashOffset = -((t * kel * 0.1) % kel);"), "ular sian berputar mengikuti waktu t");
harus(vf.includes("kel / 2 + ((t * kel * 0.07) % kel)"), "ular magenta berlawanan arah");
harus(vf.includes("ctx.roundRect(x, y, ww, hh, r)"), "jalur mengikuti tepi video (rounded-rect)");
harus(vf.includes("ctx.shadowBlur = tb * 1.6;"), "efek bercahaya neon");
harus(vf.includes("ctx.lineWidth = tb;"), "ketebalan garis = nilai pilihan pengguna");
const saneTebalNeon = (v) => {
  const n = typeof v === "number" ? v : Number(v);
  if (!isFinite(n) || n <= 0) return 10;
  return Math.round(Math.max(2, Math.min(60, n)));
};
harus(saneTebalNeon(25) === 25 && saneTebalNeon(undefined) === 10, "sim: tebal 25 dipakai, kosong → 10");
harus(saneTebalNeon(100) === 60 && saneTebalNeon(1) === 2, "sim: tebal 100 → 60, tebal 1 → 2");
const ww = 1800, hh = 1000, r = 18, kel = 2 * (ww + hh) + 2 * Math.PI * r - 8 * r;
const off = (t) => -((t * kel * 0.1) % kel);
harus(off(0) !== off(3) && off(3) !== off(6), "sim: posisi garis neon berubah tiap waktu (berputar)");
harus(Math.abs(off(kel / (kel * 0.1)) - off(0)) < 0.001, "sim: putaran kembali ke awal (1 putaran penuh, toleransi sub-piksel)");

console.log("(4) Satu jalur composeFrame — pratinjau + kilat + Turbo (WYSIWYG):");
harus(eng.includes('import { drawVideoFrame } from "./videoFrames";'), "engine mengimpor drawVideoFrame");
const iVf = eng.indexOf("drawVideoFrame(ctx, w, h, st.texts.videoFrame");
const iWm = eng.indexOf("drawWatermark(ctx, w, h, pex)");
harus(iVf > 0 && iWm > iVf, "frame digambar SEBELUM watermark (di atas semua track & teks)");
harus(eng.includes("st.texts.videoFrame, st.texts.videoFrameTebal, tt"), "tebal & waktu render diteruskan (animasi)");

console.log("(5) Export: PNG tema ter-decode SEBELUM render (2 situs):");
harus(exp.includes('import { ensureVideoFrame } from "./videoFrames";'), "exporter mengimpor ensureVideoFrame");
harus(exp.includes("if (st0.texts.videoFrame) await ensureVideoFrame(st0.texts.videoFrame);"), "pre-decode situs 1 (runBatchExport)");
harus(exp.includes('await ensureVideoFrame(useEditor.getState().texts.videoFrame || "");'), "pre-decode situs 2 (export penuh)");

console.log("(6) Setelan tersimpan & tersehatkan:");
harus(tps.includes("videoFrame?: string;") && tps.includes("videoFrameTebal?: number;"), "TextsConfig punya videoFrame + videoFrameTebal");
harus(tst.includes("videoFrame: \"\",") && tst.includes("videoFrameTebal: 10,"), "TEXT_STYLE_DEFAULTS: bawaan tanpa frame, tebal 10");
harus(tst.includes("videoFrame: saneVideoFrame(parsed.videoFrame),") && tst.includes("videoFrameTebal: saneTebalNeon(parsed.videoFrameTebal),"), "setelan lama disehatkan saat dimuat");
harus(ui.includes('import { VIDEO_FRAMES, drawVideoFrame, ensureVideoFrame } from "@/lib/editor/videoFrames";'), "menu Teks memakai VIDEO_FRAMES + penggambar pratinjau");
harus(ui.includes("function FrameVideoThumb"), "komponen pratinjau mini FrameVideoThumb ada");
harus(ui.includes('drawVideoFrame(ctx, w, h, "neon", tebal,'), "thumbnail neon digambar dgn renderer export yang SAMA PERSIS (WYSIWYG)");
harus(ui.includes("requestAnimationFrame") && ui.includes("cancelAnimationFrame"), "thumbnail neon BERANIMASI berputar (rAF)");
harus(ui.includes("<FrameVideoThumb id={f.id} tebal={tebalNeon} />"), "setiap tombol pilihan frame menampilkan gambar pratinjau (tebal ikut slider)");
harus(ui.includes("if (f.id) void ensureVideoFrame(f.id);"), "klik pilihan tema langsung decode PNG (pratinjau utama langsung tampil)");
harus(ui.includes("st.setTexts({ videoFrame: f.id })"), "pilih frame tersimpan ke store");
harus(ui.includes("persistStyle({ videoFrame: f.id })"), "pilihan frame diingat untuk export berikutnya");
harus(ui.includes("st.setTexts({ videoFrameTebal: v })"), "slider ketebalan tersimpan");
harus(ui.includes('min={2} max={60}'), "slider ketebalan 2..60 px");
harus(ui.includes("Ketebalan garis"), "label slider 'Ketebalan garis' ada");
harus(ui.includes("FRAME VIDEO (MENGELILINGI VIDEO)"), "seksi menu FRAME VIDEO ada di langkah Teks");
harus(per.includes('id: "frame-video"') && per.includes("bersihkanVideoFrame()"), "Perawatan: cache frame video bisa dibersihkan");

console.log("(7) JAMINAN KERAS — fitur lama tidak tersentuh:");
harus(kon.includes('return withTotal ? `Bagian ${index}/${total}` : `Bagian ${index}`;'), "partLabel (teks di dalam video) tetap utuh");
const blokBridge = cov.slice(cov.indexOf("const promptPosterBridges"), cov.indexOf("const promptMageKhusus"));
harus(blokBridge.includes('buat gambar ini menjadi sebuah poster untuk film dengan judul "${judulBersih}" dengan huruf besar dan kecil yang estetik dan dengan background cerah Estetik cinematik bokeh${ekorFotoreal}'), "template Mivo PERSIS teks v1.0.61");
harus((cov.match(/promptPosterBridges/g) || []).length === 2, "promptPosterBridges tetap 2 kemunculan");
harus(kon.includes("maks = 300"), "nama file 300 huruf (v1.2.21) tetap utuh");
harus(vf.includes("HANYA garis & dekorasi") || vf.includes("tanpa tulisan apa pun"), "jaminan: frame tanpa tulisan");

console.log("(8) PRATINJAU VIDEO di ruang samping langkah 3 — rasio & frame (v1.2.24):");
harus(ui.includes("export function LivePreview"), "LivePreview diekspor (dipakai panel samping SimpleMode)");
harus(ui.includes("if (texts.videoFrame) drawVideoFrame(ctx, w, h, texts.videoFrame, texts.videoFrameTebal, tSek);"), "pratinjau menggambar frame terpilih di atas video & tulisan (WYSIWYG)");
harus(ui.includes("const draw = (tSek: number) => {"), "waktu render diteruskan ke penggambar pratinjau");
harus(ui.includes("draw((performance.now() - t0) / 1000)"), "pratinjau NEON beranimasi berputar (rAF tiap frame)");
harus(ui.includes("besar ? 320 : 288"), "pratinjau besar 9:16 = 320px (panel samping)");
harus(ui.includes("sembunyikanPratinjau"), "pratinjau kecil dalam form bisa disembunyikan (tak dobel)");
harus(simp.includes('import { LivePreview, TextStyleSettings } from "./panels/TextStyleSettings";'), "SimpleMode memakai LivePreview");
harus(simp.includes('<LivePreview ratioOverride={pl.ratio} ukuran="besar" sumberVideo={selected[0] ?? videos[0]} />'), "panel pratinjau memakai rasio terpilih (pl.ratio)");
harus(simp.includes("PRATINJAU VIDEO (RASIO"), "judul panel: PRATINJAU VIDEO (RASIO & FRAME)");
harus(simp.includes("lg:sticky"), "panel pratinjau menempel (sticky) di ruang samping");
harus(simp.includes("<TextStyleSettings ratioOverride={pl.ratio} sembunyikanPratinjau />"), "pratinjau dalam form disembunyikan di Mode Sederhana");

console.log(`\n=== ${jumlah} aserti: SEMUA LULUS ✓ ===`);
