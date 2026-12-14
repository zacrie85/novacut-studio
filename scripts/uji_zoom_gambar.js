// ============================================================
// UJI ZOOM GAMBAR — v1.1.5: gambar di timeline bisa DIPERKECIL (< 1.00x)
// Dijalankan dengan BUN: bun scripts/uji_zoom_gambar.js
// Keluhan pengguna: "pada mode pro, gambar yang aku masukan ke timeline
// tidak bisa di perkecil hanya bisa di perbesar".
// Akar: 3 lapis pengunci Math.max(1, ...) — visual.ts (mesin), store.ts
// (setClipZoom), FramingControls (slider min={1}). Semua kini dinamis:
// gambar ≥ ZOOM_GAMBAR_MIN (0.2), video tetap ≥ 1.
// Menguji matematika MURNI framingLayout + protokol statis 3 lapis.
// Tidak butuh gambar sungguhan.
// ============================================================
const { framingLayout, fillZoomFor, ZOOM_GAMBAR_MIN } = require("../src/lib/editor/visual.ts");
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
const dekat = (a, b, eps = 1e-9) => Math.abs(a - b) <= eps;

console.log(`(A) KONSTANTA — ZOOM_GAMBAR_MIN:`);
harus(ZOOM_GAMBAR_MIN === 0.2, "ZOOM_GAMBAR_MIN = 0.2 (gambar boleh sampai seperlima ukuran asli)");

console.log("(B) MATEMATIKA framingLayout — perkecil gambar 1080×1920 di frame 1080×1920:");
const L05 = framingLayout(1080, 1920, 1080, 1920, 0.5, ZOOM_GAMBAR_MIN);
harus(dekat(L05.dw, 540) && dekat(L05.dh, 960), "zoom 0.50x → gambar tepat separuh (540×960)");
harus(L05.overX > 0 && dekat(L05.overX, 270), "overX = 270 > 0 — gambar kecil BISA digeser (dulu 0 = mati)");
harus(L05.overY > 0 && dekat(L05.overY, 480), "overY = 480 > 0 — geser vertikal juga hidup");
// dx = (w - dw)/2 + panX*overX (rumus persis engine.ts) — panX ±1 tepat menyentuh tepi frame
const dxKanan = (1080 - L05.dw) / 2 + 1 * L05.overX;
const dxKiri = (1080 - L05.dw) / 2 + -1 * L05.overX;
harus(dekat(dxKanan + L05.dw, 1080), "panX=+1 → tepi kanan gambar pas di tepi frame (tidak keluar)");
harus(dekat(dxKiri, 0), "panX=-1 → tepi kiri gambar pas di tepi frame (tidak keluar)");

console.log("(C) REGRESI zoom ≥ 1 — perilaku video LAMA 100% utuh:");
const L31 = framingLayout(1920, 1080, 1080, 1920, 3.16); // 16:9 diisi ke 9:16 ≈ ISI FRAME
harus(L31.overX > 0 && dekat(L31.overX, (L31.dw - 1080) / 2), "zoom≥1: overX = (dw-w)/2 PERSIS nilai lama");
const L1 = framingLayout(1920, 1080, 1080, 1920, 1);
harus(dekat(L1.overX, 0) && L1.overY > 0 && dekat(L1.overY, 656.25), "zoom 1.00x (16:9→9:16): lebar pas (overX 0), geser vertikal tersedia seperti dulu");
const L5 = framingLayout(1080, 1920, 1080, 1920, 9, 1);
harus(dekat(L5.dw, 5400), "clamp atas tetap 5x (z=9 → 5)");
const Lv = framingLayout(1080, 1920, 1080, 1920, 0.05); // TANPA minZoom = jalur video
harus(dekat(Lv.dw, 1080), "video: z=0.05 tetap DIJEPIT ke 1.00x (perilaku lama utuh)");
harus(dekat(fillZoomFor(1920, 1080, 1080, 1920), 3.16), "fillZoomFor 16:9→9:16 = 3.16x (ISI FRAME tak berubah)");

console.log("(D) STATIS 3 LAPIS — pengunci dinamis di mesin, store & UI:");
const vis = baca("src/lib/editor/visual.ts");
harus(vis.includes("Math.abs(dw - w) / 2"), "visual.ts: overX = |dw-w|/2 (bukan lagi max(0,...))");
harus(vis.includes("minZoom = 1"), "visual.ts: framingLayout terima minZoom (bawaan 1 = video)");
harus(vis.includes("scaleW = 1, scaleH = 1"), "visual.ts: framingLayout terima stretch lebar/tinggi (bawaan 1)");
const sto = baca("src/lib/editor/store.ts");
harus(sto.includes('c.kind === "image" ? ZOOM_GAMBAR_MIN : 1'), "store.setClipZoom: clamp dinamis per jenis klip");
harus(sto.includes('import { ZOOM_GAMBAR_MIN } from "./visual"'), "store.ts: ZOOM_GAMBAR_MIN diimpor");
const eng = baca("src/lib/editor/engine.ts");
harus(eng.includes('clip.kind === "image" ? ZOOM_GAMBAR_MIN : 1'), "engine: gambar dirender dgn zoom < 1 (mesin tak menjepit lagi)");
harus(eng.includes("clip.scaleW ?? 1, clip.scaleH ?? 1"), "engine: stretch lebar/tinggi ikut dirender");
const fr = baca("src/components/editor/FramingControls.tsx");
harus(fr.includes("min={zMin}"), "UI slider: batas bawah dinamis zMin");
harus(fr.includes("disabled={zoom <= zMin}"), "UI tombol Perkecil: aktif utk gambar < 1.00x");
harus(fr.includes("Gambar diperkecil"), "UI hint: status gambar yang diperkecil + cara memindahkan");
harus(fr.includes('st.setClipScale(clip.id, "w", v)') && fr.includes('st.setClipScale(clip.id, "h", v)'), "UI slider LEBAR & TINGGI terpisah memanggil setClipScale");
harus((fr.match(/LEBAR/g) || []).length >= 1 && (fr.match(/TINGGI/g) || []).length >= 1, "UI menampilkan label LEBAR & TINGGI (khusus gambar)");
const typ = baca("src/lib/editor/types.ts");
harus(typ.includes("scaleW?: number") && typ.includes("scaleH?: number"), "tipe Clip: scaleW/scaleH opsional (aman data lama)");
const prv = baca("src/components/editor/Preview.tsx");
harus(prv.includes("clip.scaleW ?? 1, clip.scaleH ?? 1") && prv.includes("ZOOM_GAMBAR_MIN"), "drag pratinjau: ruang geser mengikuti ukuran NYATA (minZoom + stretch)");

console.log("(E) STATIS pendaftaran — suite ikut rilis:");
const rel = baca("scripts/release.mjs");
harus(rel.includes('"uji_zoom_gambar"'), "uji_zoom_gambar terdaftar di SUITES release.mjs");

console.log("(F) SIMULASI alur pengguna — slider 1.00 → 0.50 → geser kanan penuh:");
const z1 = framingLayout(800, 600, 1080, 1920, 1);
const z2 = framingLayout(800, 600, 1080, 1920, 0.5, ZOOM_GAMBAR_MIN);
harus(z2.dw < z1.dw, "perkecil: lebar render menyusut (0.50x < 1.00x)");
const dx2 = (1080 - z2.dw) / 2 + 0.6 * z2.overX; // geser 60% ke kanan via drag
const diDalam = dx2 >= 0 && dx2 + z2.dw <= 1080 + 1e-6;
harus(diDalam, "gambar kecil digeser 60% → tetap DI DALAM frame (tak terpotong keluar)");

console.log("(G) v1.1.6 STRETCH LEBAR/TINGGI TERPISAH — dilebarkan, dipendekkan, ditinggikan manual:");
const Ldasar = framingLayout(1080, 1920, 1080, 1920, 0.5, ZOOM_GAMBAR_MIN); // 540×960
const Llebar = framingLayout(1080, 1920, 1080, 1920, 0.5, ZOOM_GAMBAR_MIN, 2, 1);
harus(dekat(Llebar.dw, 1080) && dekat(Llebar.dh, 960), "LEBAR 200% → lebar dobel (1080), tinggi tetap (960) — bentuk bebas");
harus(dekat(Llebar.overX, 0), "lebar penuh frame → overX 0 (horisonal sudah pas, tak ada ruang geser)");
harus(Llebar.overY > 0 && dekat(Llebar.overY, 480), "tinggi tetap kecil → geser vertikal tetap hidup");
const Lpendek = framingLayout(1080, 1920, 1080, 1920, 1, 1, 1, 0.1);
harus(dekat(Lpendek.dh, 192) && dekat(Lpendek.dw, 1080), "TINGGI 10% → strip pendek 1080×192 (dipendekkan manual)");
const Ltinggi = framingLayout(1080, 1920, 1080, 1920, 0.5, ZOOM_GAMBAR_MIN, 1, 2);
harus(dekat(Ltinggi.dh, 1920) && dekat(Ltinggi.dw, 540), "TINGGI 200% → tinggi penuh frame, lebar tetap 540");
const Lclamp = framingLayout(1080, 1920, 1080, 1920, 1, 1, 9, 0.01);
harus(dekat(Lclamp.dw, 5400) && dekat(Lclamp.dh, 192), "stretch dijepit 0.1-5 (9→5, 0.01→0.1) — clamp di satu tempat");
const Ltanpa = framingLayout(1080, 1920, 1080, 1920, 0.5, ZOOM_GAMBAR_MIN);
harus(dekat(Ltanpa.dw, Ldasar.dw) && dekat(Ltanpa.dh, Ldasar.dh), "tanpa stretch (bawaan 1) → PERSIS perilaku v1.1.5");
// gambar kecil yang dilebarkan tetap tak keluar frame saat digeser penuh
const Lgeser = framingLayout(1080, 1920, 1080, 1920, 0.5, ZOOM_GAMBAR_MIN, 0.8, 1.2);
const dxG = (1080 - Lgeser.dw) / 2 + 1 * Lgeser.overX;
const dyG = (1920 - Lgeser.dh) / 2 + -1 * Lgeser.overY;
harus(dxG >= 0 && dxG + Lgeser.dw <= 1080 + 1e-6 && dyG >= 0 && dyG + Lgeser.dh <= 1920 + 1e-6, "stretch 80%/120% + pan penuh → tetap DI DALAM frame semua sisi");

console.log(`\n=== ${jumlah} asersi: ${process.exitCode ? "ADA YANG GAGAL ✗" : "SEMUA LULUS ✓"} ===`);
