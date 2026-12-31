// Uji v1.2.28 — VIDEO ASLI DIPUTAR DI PANEL PRATINJAU — permintaan pengguna:
// "priview untuk frame judul video part dan frame videonya sudah ada semuanya
// di priview nya kawan, hanya saja videonya yang belum ada kawan,,,apakah bisa
// kamu buat juga agar videonya bisa di tampilkan dan di putar di priview itu
// kawan jadi aku bisa melihat semua tampilan video nya frame nya yang di
// gunakan untuk judul, part dan juga frame yang mengelilingi video".
// Wajib: <video> asli tersembunyi + frame-nya digambar ke kanvas SEBELUM
// tulisan/bingkai (urutan WYSIWYG = export), kadro = buildBatchClip exporter
// (normalizeEnhance + fillZoomFor + framingLayout + pan), putar otomatis bisu,
// tombol Putar/Jeda/Suara + slider geser posisi + durasi mm:ss, tanpa video =
// latar gelap lama (Mode Pro tak berubah).
let jumlah = 0;
const harus = (ok, pesan) => {
  jumlah++;
  if (!ok) {
    console.error("✗ GAGAL: " + pesan);
    process.exit(1);
  }
};
const fs = require("fs");
const AKAR = process.env.AKAR || require("path").resolve(__dirname, "..");
const baca = (p) => fs.readFileSync(AKAR + "/" + p, "utf8");
const tsp = baca("src/components/editor/panels/TextStyleSettings.tsx");
const sm = baca("src/components/editor/SimpleMode.tsx");
const tp = baca("src/components/editor/panels/TextPanel.tsx");
const vis = baca("src/lib/editor/visual.ts");

console.log("(1) Prop & state video di LivePreview:");
harus(tsp.includes('export function LivePreview({ ratioOverride, ukuran, sumberVideo }: { ratioOverride?: Ratio; ukuran?: "kecil" | "besar"; sumberVideo?: Pick<MediaAsset, "url" | "name" | "width" | "height"> })'), "signature LivePreview menerima sumberVideo (Pick MediaAsset)");
harus(tsp.includes("const pl = useEditor((s) => s.playlistExport);"), "setelan playlist pl dibaca utk kadro WYSIWYG");
harus(tsp.includes("const videoRef = useRef<HTMLVideoElement>(null);"), "videoRef <video> ada");
harus(tsp.includes("const drawRef = useRef<(t: number) => void>(() => {});"), "drawRef utk gambar-ulang saat geser posisi");
harus(tsp.includes("const [mainkan, setMainkan] = useState(false);"), "state mainkan");
harus(tsp.includes("const [bisu, setBisu] = useState(true);"), "state bisu (bawaan BISU — autoplay diizinkan)");
harus(tsp.includes("const [pos, setPos] = useState(0);") && tsp.includes("const [dur, setDur] = useState(0);"), "state posisi & durasi");

console.log("(2) Import helper kadro & ikon pemutar:");
harus(tsp.includes('import { fmtTime, partLabel, TEXT_FONTS } from "@/lib/editor/constants";'), "fmtTime diimpor");
harus(tsp.includes('import { normalizeEnhance } from "@/lib/editor/playlistExport";'), "normalizeEnhance diimpor");
harus(tsp.includes('import { fillZoomFor, framingLayout } from "@/lib/editor/visual";'), "fillZoomFor + framingLayout diimpor");
harus(tsp.includes('import type { MediaAsset, Ratio } from "@/lib/editor/types";'), "tipe MediaAsset diimpor");
harus(tsp.includes("Film,") && tsp.includes("Pause, Play,") && tsp.includes("Volume2, VolumeX"), "ikon Film/Play/Pause/Volume2/VolumeX diimpor");

console.log("(3) Elemen <video> asli tersembunyi + event pemutar:");
harus(tsp.includes("<video"), "elemen <video> ada");
harus(tsp.includes("ref={videoRef}"), "video pakai videoRef");
harus(tsp.includes("src={sumberVideo.url}"), "sumber = url video terpilih");
harus(/\n          loop\n/.test(tsp), "loop aktif (pratinjau terus berjalan)");
harus(tsp.includes("playsInline"), "playsInline");
harus(tsp.includes("muted={bisu}"), "muted ikut state bisu");
harus(tsp.includes('className="hidden"'), "video tersembunyi (kanvas yang menampilkan)");
harus(tsp.includes("onPlay={() => setMainkan(true)}") && tsp.includes("onPause={() => setMainkan(false)}"), "event Play/Pause menyinkronkan state");
harus(tsp.includes("onLoadedMetadata={(e) => setDur(e.currentTarget.duration || 0)}"), "durasi terbaca");
harus(tsp.includes("onTimeUpdate={(e) => {"), "posisi ikut waktu berjalan");
harus(tsp.includes("onSeeked={() => drawRef.current(0)}"), "gambar ulang setelah geser posisi");

console.log("(4) Kadro WYSIWYG = buildBatchClip exporter:");
harus(tsp.includes("const videoSiap = !!(sumberVideo && vEl && vEl.readyState >= 2 && vEl.videoWidth > 0 && vEl.videoHeight > 0);"), "video hanya digambar bila siap (readyState>=2)");
harus(tsp.includes("const en = normalizeEnhance(pl.enhance);"), "enhance dinormalisasi seperti exporter");
harus(tsp.includes('ratio === "9:16" && pl.fitMode === "fill" ? (fillZoomFor(sumberVideo.width, sumberVideo.height, w, h) ?? 1) : 1'), "fillZoom hanya utk 9:16 & fitMode fill — persis exporter");
harus(tsp.includes("const zoom = Math.min(8, (en.zoom || 1) * fillZoom);"), "zoom = min(8, zoom*fillZoom) — persis exporter");
harus(tsp.includes("framingLayout(vEl.videoWidth, vEl.videoHeight, w, h, zoom, 1)"), "framingLayout dipakai utk kadro");
harus(tsp.includes("ctx.drawImage(vEl, (w - L.dw) / 2 + px * L.overX, (h - L.dh) / 2 + py * L.overY, L.dw, L.dh);"), "drawImage dgn pan overX/overY — persis exporter");

console.log("(5) Urutan WYSIWYG: video → tulisan → bingkai:");
const iVideo = tsp.indexOf("ctx.drawImage(vEl,");
const iJudul = tsp.indexOf("drawTextOverlay(");
const iFrame = tsp.indexOf("drawVideoFrame(ctx, w, h, texts.videoFrame");
harus(iVideo >= 0 && iJudul >= 0 && iFrame >= 0, "ketiga lapis ada");
harus(iVideo < iJudul, "video digambar SEBELUM tulisan (seperti export)");
harus(iJudul < iFrame, "bingkai video digambar TERAKHIR (di atas semuanya)");

console.log("(6) Loop animasi & autoplay:");
harus(tsp.includes('if (texts.videoFrame === "neon" || mainkan) {'), "rAF berjalan saat neon ATAU video diputar");
harus(tsp.includes("}, [texts, ratio, ukuran, sumberVideo, mainkan, pl]);"), "deps effect lengkap (sumberVideo/mainkan/pl ikut)");
harus(tsp.includes('v.play().then(() => setMainkan(true)).catch(() => setMainkan(false));'), "putar otomatis bisu + tangkap gagal autoplay");
harus(tsp.includes('v.addEventListener("loadeddata", cobaPutar, { once: true });'), "autoplay menunggu video siap");
harus(tsp.includes("}, [sumberVideo]);"), "effect autoplay hanya bergantung sumber");

console.log("(7) Kontrol putar/jeda/suara/geser + durasi:");
harus(tsp.includes("if (v.paused) void v.play().catch(() => {});"), "tombol Putar saat jeda");
harus(tsp.includes("else v.pause();"), "tombol Jeda saat berjalan");
harus(tsp.includes("v.muted = !v.muted;") && tsp.includes("setBisu(v.muted);"), "tombol suara bisu/bunyi");
harus(tsp.includes("v.currentTime = (p / 100) * v.duration;"), "slider geser posisi mengubah currentTime");
harus(tsp.includes("aria-label=\"Putar video pratinjau\"") || tsp.includes('aria-label={mainkan ? "Jeda video pratinjau" : "Putar video pratinjau"}'), "label aksesibel tombol putar");
harus(tsp.includes("${fmtTime((pos / 100) * dur)} / ${fmtTime(dur)}"), "durasi tampil mm:ss / mm:ss");
harus(tsp.includes("{sumberVideo.name} — video asli diputar, tulisan &amp; frame digambar di atasnya"), "nama video + keterangan tampil");
harus(tsp.includes(', dan video asli ikut diputar di sini'), "keterangan panel menyebut video asli");

console.log("(8) SimpleMode — panel pratinjau menerima video terpilih:");
harus(sm.includes("<LivePreview ratioOverride={pl.ratio} ukuran=\"besar\" sumberVideo={selected[0] ?? videos[0]} />"), "sumberVideo = video terpilih utk export (fallback video pertama)");
harus(sm.includes("video asli diputar &amp; frame terpilih digambar persis seperti hasil export"), "keterangan panel diperbarui");

console.log("(9) Mode Pro TIDAK berubah (tanpa sumberVideo):");
harus(tp.includes("<TextStyleSettings />"), "TextPanel Mode Pro tetap memakai TextStyleSettings polos");
harus(!tp.includes("sumberVideo"), "Mode Pro tanpa sumberVideo — pratinjau latar gelap seperti dulu");
harus(tsp.split("sumberVideo && (").length - 1 === 2, "video & kontrol hanya dirender bila sumber ada (2 blok kondisional)");

console.log("(10) Simulasi geometri kadro (framingLayout + fillZoomFor):");
function fillZoomFor(fw, fh, w, h) {
  const a = w / fw;
  const b = h / fh;
  return Math.round((Math.max(a, b) / Math.min(a, b)) * 100) / 100;
}
function framingLayout(sw, sh, w, h, zoom) {
  const base = Math.min(w / Math.max(1, sw), h / Math.max(1, sh)) * zoom;
  const dw = sw * base;
  const dh = sh * base;
  return { dw, dh, overX: Math.abs(dw - w) / 2, overY: Math.abs(dh - h) / 2 };
}
// kasus exporter: 16:9 → 9:16 fitMode fill — hasil harus MENUTUPI frame (tanpa bar)
const fz = fillZoomFor(1920, 1080, 320, 568);
harus(fz === 3.16, "fillZoomFor 1920x1080→320x568 = 3.16 (dapat: " + fz + ")");
const L = framingLayout(1920, 1080, 320, 568, Math.min(8, 1 * fz));
harus(L.dw >= 320 && L.dh >= 567, "cover penuh: dw>=lebar & dh>=tinggi (" + L.dw.toFixed(1) + "x" + L.dh.toFixed(1) + ")");
const dx = (320 - L.dw) / 2 + 0 * L.overX;
harus(Math.abs(dx + L.dw / 2 - 160) < 1e-6, "video tetap di tengah horizontal");
// kasus fit: video utuh + bar hitam
const L2 = framingLayout(1920, 1080, 320, 568, 1);
harus(L2.dh <= 568.01 && Math.abs(L2.dw - 320) < 320, "fit: video utuh di dalam frame (bar hitam kiri/kanan)");
// pan: geser maksimum tepat menyentuh tepi
const px = 1;
const dxp = (320 - L.dw) / 2 + px * L.overX;
harus(Math.abs(dxp) < 1e-6, "panX=1 → tepi kiri video pas di tepi kiri frame (0)");

console.log("\n\u2713 SEMUA " + jumlah + " ASERTI UJI PRATINJAU VIDEO v1.2.28 LULUS");
