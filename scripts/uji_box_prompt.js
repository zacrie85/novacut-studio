// Uji v1.2.18 — DUA BOX PROMPT + CEKLIS DEFAULT (permintaan pengguna) pada menu
// "Cover otomatis di depan — Poster Hollywood (AI) — Mivo (QRIS, semi otomatis)".
// Box 1 = prompt DEFAULT terkunci (readonly); Box 2 = prompt BARU pengguna;
// ceklis menentukan mana yang jadi default. JAMINAN: template jembatan Mivo
// tetap TERKUNCI teks v1.0.61 — tidak tersentuh sedikitpun.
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
const cov = baca("src/lib/editor/covers.ts");
const exp = baca("src/lib/editor/exporter.ts");
const typ = baca("src/lib/editor/types.ts");
const sto = baca("src/lib/editor/store.ts");
const cp = baca("src/components/editor/panels/CoverPanel.tsx");
const sm = baca("src/components/editor/SimpleMode.tsx");

console.log("(1) Helper sumber box — ceklis menentukan default, kompatibel pengguna lama:");
harus(cov.includes('export function sumberPosterAktif(cover: { posterSumber?: "default" | "baru"; posterPrompt?: string }): "default" | "baru" {'), "sumberPosterAktif terdefinisi");
harus(cov.includes("return cover.posterSumber ?? ((cover.posterPrompt ?? \"\").trim() ? \"baru\" : \"default\");"), "tanpa setelan tersimpan: teks lama tetap dipakai, kosong → default (kompatibel)");
harus(cov.includes('export function promptPosterKustom(cover: { posterSumber?: "default" | "baru"; posterPrompt?: string }): string {'), "promptPosterKustom terdefinisi");
harus(cov.includes('return sumberPosterAktif(cover) === "baru" ? (cover.posterPrompt ?? "") : "";'), '"default" → custom kosong (jatuh ke default terkunci); "baru" → teks Box 2');

console.log("(2) Renderer memakai ceklis — 2 panggilan buildPosterPrompt + label diagnostik:");
harus((exp.match(/buildPosterPrompt\(promptPosterKustom\(st\.cover\)/g) || []).length === 2, "kedua panggilan poster (nf + utama) lewat ceklis");
harus(!exp.includes("buildPosterPrompt(st.cover.posterPrompt"), "pola lama (langsung posterPrompt) HILANG");
harus(exp.includes("promptPosterKustom(c).trim() ? \"prompt\" : \"default\""), "label diagnostik mengikuti ceklis");

console.log("(3) Penyimpanan — tipe + store initial + partial merge:");
harus(typ.includes('posterSumber?: "default" | "baru";'), "tipe posterSumber ada");
harus(sto.includes('posterSumber: undefined as "default" | "baru" | undefined,'), "store initial posterSumber = undefined (kompatibel)");
harus(sto.includes("setCover: (p) => set((s) => ({ cover: { ...s.cover, ...p } }))"), "setCover partial merge (ceklis tersimpan)");

console.log("(4) UI dua panel — Box 1 readonly terkunci + Box 2 baru + dua ceklis:");
for (const [nama, s] of [["CoverPanel", cp], ["SimpleMode", sm]]) {
  harus(!s.includes("readOnly value={POSTER_PROMPT_DEFAULT}"), nama + ": Box 1 TIDAK lagi readonly (v1.2.26 — prompt default bisa diedit)");
  harus(s.includes("value={cover.posterPromptDefault ?? POSTER_PROMPT_DEFAULT}"), nama + ": Box 1 terikat posterPromptDefault (bawaan = teks pabrik)");
  harus(s.includes("simpanPromptDefault(e.target.value)"), nama + ": edit Box 1 langsung tersimpan (localStorage)");
  harus(s.includes("pulihkan bawaan"), nama + ": tombol pulihkan bawaan ada");
  harus(s.includes("BOX 1 — PROMPT DEFAULT (BISA DIEDIT)") && s.includes("BOX 2 — PROMPT BARU KAMU"), nama + ": label dua box jelas & jujur");
  harus(s.includes("Box 1 (prompt default) aktif"), nama + ": status Box 1 menyebut bisa diedit");
  harus(s.includes('checked={sumberPosterAktif(cover) === "default"}') && s.includes('setCover({ posterSumber: "default" })'), nama + ": ceklis Box 1 → default");
  harus(s.includes('checked={sumberPosterAktif(cover) === "baru"}') && s.includes('setCover({ posterSumber: "baru" })'), nama + ": ceklis Box 2 → prompt baru");
  harus(s.includes("value={cover.posterPrompt ?? \"\"}"), nama + ": Box 2 tetap menyimpan teks pengguna (persist lama utuh)");
  harus(s.includes("{sumberPosterAktif(cover) === \"baru\" ? ("), nama + ": status mengikuti ceklis");
}

console.log("(5) JAMINAN KERAS — template jembatan Mivo tetap TERKUNCI (tidak tersentuh sedikitpun):");
const blokBridge = cov.slice(cov.indexOf("const promptPosterBridges"), cov.indexOf("const promptMageKhusus"));
harus(blokBridge.includes('buat gambar ini menjadi sebuah poster untuk film dengan judul "${judulBersih}" dengan huruf besar dan kecil yang estetik dan dengan background cerah Estetik cinematik bokeh${ekorFotoreal}'), "template Mivo PERSIS teks v1.0.61");
harus((cov.match(/promptPosterBridges/g) || []).length === 2, "promptPosterBridges tetap 2 kemunculan (khusus Mivo — Mage punya prompt sendiri)");
harus(cov.includes('const ekorFotoreal = " The result must look like a REAL PHOTOGRAPH (photorealistic)'), "ekor fotoreal Mivo tetap ada");
harus(cov.includes("buat poster untuk promosi film DARI GAMBAR INI dengan gambar orang sungguhan"), "prompt default v1.2.17 tetap utuh (Box 1 menampilkan teks ini)");

console.log("(6) Simulasi logika ceklis (kopi persis helper):");
const sim = (sumber, teks) => {
  const aktif = sumber ?? ((teks || "").trim() ? "baru" : "default");
  return { aktif, kustom: aktif === "baru" ? (teks || "") : "" };
};
harus(sim(undefined, "").aktif === "default" && sim(undefined, "").kustom === "", "pengguna baru: Box 1 default terpakai");
harus(sim(undefined, "prompt lama pengguna").aktif === "baru" && sim(undefined, "prompt lama pengguna").kustom === "prompt lama pengguna", "pengguna lama dgn teks: teksnya tetap dipakai (tidak ada perubahan perilaku)");
harus(sim("default", "prompt lama pengguna").aktif === "default" && sim("default", "prompt lama pengguna").kustom === "", "ceklis Box 1 menang: default terkunci terpakai walau Box 2 berisi");
harus(sim("baru", "prompt baru kawan").aktif === "baru" && sim("baru", "prompt baru kawan").kustom === "prompt baru kawan", "ceklis Box 2 menang: prompt baru terpakai");
harus(sim("baru", "").aktif === "baru" && sim("baru", "").kustom === "", "Box 2 diceklis kosong → custom kosong → buildPosterPrompt jatuh ke default terkunci (aman)");

console.log("(7) v1.2.26 — BOX 1 BISA DIEDIT & TERSIMPAN (localStorage novacut.posterPromptDefault):");
harus(cov.includes("export function posterDefaultAktif(cover: { posterPromptDefault?: string }): string {"), "posterDefaultAktif: isi Box 1 aktif dgn fallback bawaan pabrik");
harus(cov.includes("export function simpanPromptDefault(teks: string): void {"), "simpanPromptDefault tersedia");
harus(cov.includes("export function muatPromptDefaultTersimpan(): string | undefined {"), "muatPromptDefaultTersimpan tersedia");
harus(cov.includes('const KUNCI_PROMPT_DEFAULT = "novacut.posterPromptDefault";'), "kunci localStorage novacut.posterPromptDefault");
harus(cov.includes('const dasar = (custom || "").trim() || (def ?? "").trim() || POSTER_PROMPT_DEFAULT;'), "buildPosterPrompt pakai isi Box 1 (def) sebelum bawaan");
harus((exp.match(/posterDefaultAktif\(st\.cover\)/g) || []).length === 2, "kedua panggilan poster (nf + utama) kirim isi Box 1");
harus(typ.includes("posterPromptDefault?: string;"), "tipe posterPromptDefault ada");
harus(sto.includes("posterPromptDefault: undefined as string | undefined,"), "store initial posterPromptDefault undefined (kompatibel)");
for (const [nama, s] of [["CoverPanel", cp], ["SimpleMode", sm]]) {
  harus(s.includes("if (useEditor.getState().cover.posterPromptDefault === undefined)"), nama + ": muat isi Box 1 tersimpan sekali saat siap");
  harus(s.includes("muatPromptDefaultTersimpan()") && s.includes("simpanPromptDefault(POSTER_PROMPT_DEFAULT)"), nama + ": muat/simpan localStorage terpasang");
}
harus(cov.includes("buat poster untuk promosi film DARI GAMBAR INI dengan gambar orang sungguhan"), "teks bawaan pabrik tetap utuh (fallback) — teks baru pengguna cukup ditempel di Box 1");

console.log("(8) Simulasi penuh ceklis + Box 1 diedit (kopi persis helper):");
const dasarSim = (kustom, def) => (kustom || "").trim() || (def ?? "").trim() || "BAWAAN";
harus(dasarSim("", "prompt default versi kawan") === "prompt default versi kawan", "sim: Box 1 diedit → prompt render memakai teks itu");
harus(dasarSim("", "") === "BAWAAN", "sim: Box 1 kosong → bawaan pabrik terpakai");
harus(dasarSim("prompt box 2", "prompt box 1 diedit") === "prompt box 2", "sim: ceklis Box 2 menang — teks Box 2 terpakai walau Box 1 berisi");

console.log(`\n=== ${jumlah} aserti: SEMUA LULUS ✓ ===`);
