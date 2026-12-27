# -*- coding: utf-8 -*-
# v1.2.27 — GAYA BINGKAI JUDUL BARU "live" (LIVE NEON) — permintaan pengguna:
# "buatkan frame seperti digambar referensi ini untuk part dan episode dan juga
# menjadi frame untuk video, tempat tulisan live streaming nya diganti menjadi
# tempat untuk part/episode/bagian dan posisinya dirubah menjadi di bawah,
# lebar dan tinggi frame nya mengikuti banyak serta panjang dan lebar tulisan
# judul video". Implementasi: sistem BINGKAI JUDUL (titleFrames.ts) yang sudah
# otomatis mengikuti ukuran tulisan (frameW/frameH) + jalur komposit pita part:
# - kotak neon DUA WARNA (magenta kiri → biru kanan) + garis dalam samar,
#   interior tetap kosong (video terlihat)
# - banner HEXAGON ber-chevron »> <<< menggantung DI BAWAH kotak, diisi gelap,
#   teks part/episode/bagian lewat opts.drawPart (partLabel — labelStyle user)
# - "live" masuk COMPOSITE_FRAMES → dualTitle/dualRibbon/partOnly/thumbnail
#   otomatis di 6 titik pemakaian (engine×3, exporter, TextStyleSettings, picker)
# - frameBottomExtraFrac BARU: jepitan bawah engine menyisakan ruang banner
import io

def baca(p): return io.open(p, encoding="utf-8").read()
def tulis(p, s): io.open(p, "w", encoding="utf-8").write(s)
def ganti(s, lama, baru, nama, p, jumlah=1):
    n = s.count(lama)
    assert n == jumlah, f"anchor {nama}: {n}x (harus {jumlah}) di {p}"
    return s.replace(lama, baru)

# ================= titleFrames.ts =================
P = "src/lib/editor/titleFrames.ts"
s = baca(P)
s = ganti(s, '''//   g10 Pita Cyber TV Max.
//
// Dipakai bersama oleh: pratinjau langsung menu Teks, pratinjau timeline,''',
'''//   g10 Pita Cyber TV Max.
// v1.2.27 — 1 gaya LIVE NEON (ref pengguna): bingkai neon magenta-biru +
//   banner hexagon DI BAWAH kotak berisi teks PART/EPISODE/BAGIAN otomatis
//   (»> PART 1 <<<) — teks part dari labelStyle menu Teks via drawPart.
//
// Dipakai bersama oleh: pratinjau langsung menu Teks, pratinjau timeline,''', "header", P)
s = ganti(s, '''  | "g1" | "g2" | "g3" | "g4" | "g5" | "g6" | "g7" | "g8" | "g9" | "g10";''',
'''  | "g1" | "g2" | "g3" | "g4" | "g5" | "g6" | "g7" | "g8" | "g9" | "g10"
  | "live";''', "union", P)
s = ganti(s, '''  { id: "g10", label: "Pita Cyber TV Max", desc: "PITA GANDA futuristik maksimal: evolusi Pita Ganda TV neon sian-magenta + sirkuit" },''',
'''  { id: "g10", label: "Pita Cyber TV Max", desc: "PITA GANDA futuristik maksimal: evolusi Pita Ganda TV neon sian-magenta + sirkuit" },
  { id: "live", label: "Live Neon", desc: "REF v1.2.27: bingkai neon magenta-biru + banner hexagon DI BAWAH berisi teks Part/Episode/Bagian otomatis" },''', "meta", P)
s = ganti(s, '''const COMPOSITE_FRAMES: readonly string[] = ["t7", "g1", "g2", "g3", "g4", "g5", "g6", "g7", "g8", "g9", "g10"];''',
'''const COMPOSITE_FRAMES: readonly string[] = ["t7", "g1", "g2", "g3", "g4", "g5", "g6", "g7", "g8", "g9", "g10", "live"];''', "composite", P)
s = ganti(s, '''/** v1.0.25/26: kemiringan tulisan mengikuti BENTUK bingkai (permintaan pengguna''',
'''/** v1.2.27: ruang TAMBAHAN di BAWAH kotak bingkai (fraksi tinggi kotak) — banner
 * hexagon gaya "live" menggantung di bawah kotak; dipakai engine menjepit posisi
 * teks agar banner tidak terpotong tepi bawah layar. 0 = tanpa ruang ekstra. */
export function frameBottomExtraFrac(id: TitleFrameId): number {
  return id === "live" ? 0.72 : 0;
}

/** v1.0.25/26: kemiringan tulisan mengikuti BENTUK bingkai (permintaan pengguna''', "bottomfrac", P)
s = ganti(s, '''function goldGrad(ctx: CanvasRenderingContext2D, x: number, y: number, h: number): CanvasGradient {''',
'''/** v1.2.27: pelat heksagon datar (ujung runcing kiri-kanan) — bentuk banner
 * "LIVE STREAMING" pada gambar referensi pengguna */
function hexPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, c: number) {
  const cc = Math.max(2, Math.min(c, w / 2 - 2));
  ctx.beginPath();
  ctx.moveTo(x + cc, y);
  ctx.lineTo(x + w - cc, y);
  ctx.lineTo(x + w, y + h / 2);
  ctx.lineTo(x + w - cc, y + h);
  ctx.lineTo(x + cc, y + h);
  ctx.lineTo(x, y + h / 2);
  ctx.closePath();
}

/** v1.2.27: deret tiga chevron »> (dir 1) atau <<< (dir -1) — ornamen banner live */
function chevronRun(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number, color: string, lw: number, dir: number) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.shadowColor = color;
  ctx.shadowBlur = s * 0.9;
  for (let i = -1; i <= 1; i++) {
    const ox = cx + i * s * 0.62 * dir;
    ctx.beginPath();
    ctx.moveTo(ox - s * 0.42 * dir, cy - s);
    ctx.lineTo(ox + s * 0.42 * dir, cy);
    ctx.lineTo(ox - s * 0.42 * dir, cy + s);
    ctx.stroke();
  }
  ctx.restore();
}

function goldGrad(ctx: CanvasRenderingContext2D, x: number, y: number, h: number): CanvasGradient {''', "helpers", P)
s = ganti(s, '''      break;
    }
  }
  ctx.restore();
}''',
'''      break;
    }

    // ===== v1.2.27 — LIVE NEON (REF pengguna) =====
    case "live": {
      // LIVE NEON — bingkai neon DUA WARNA (magenta kiri → biru kanan) mengikuti
      // gambar referensi "LIVE STREAMING"; banner hexagon ber-chevron menggantung
      // DI BAWAH kotak berisi teks PART/EPISODE/BAGIAN (opts.drawPart — teks
      // digambar pemanggil, bingkai tak memuat teks statis). Interior kotak TETAP
      // kosong (video terlihat); banner diisi gelap agar teks terbaca.
      const lw2 = Math.max(1.2, h * 0.05);
      ctx.lineJoin = "round";
      const neu = ctx.createLinearGradient(x, y, x + w, y);
      neu.addColorStop(0, "#ff3df0");
      neu.addColorStop(0.42, "#c95bff");
      neu.addColorStop(0.58, "#6b7bff");
      neu.addColorStop(1, "#22e6ff");
      ctx.shadowColor = "rgba(190,110,255,0.85)";
      ctx.shadowBlur = h * 0.34;
      ctx.strokeStyle = neu;
      ctx.lineWidth = lw2 * 1.7;
      rr(ctx, x, y, w, h, h * 0.16);
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.save();
      ctx.globalAlpha = 0.42;
      ctx.lineWidth = lw2 * 0.55;
      rr(ctx, x + h * 0.1, y + h * 0.1, w - h * 0.2, h - h * 0.2, h * 0.1);
      ctx.stroke();
      ctx.restore();
      if (opts?.partLine && opts.drawPart) {
        const bw = Math.min(w * 0.66, Math.max(w * 0.4, h * 4.4));
        const bh = h * 0.58;
        const bx = x + w / 2 - bw / 2;
        const by = y + h + h * 0.14;
        hexPath(ctx, bx, by, bw, bh, bh * 0.52);
        ctx.fillStyle = "rgba(9,10,26,0.96)";
        ctx.fill();
        ctx.shadowColor = "rgba(255,80,240,0.8)";
        ctx.shadowBlur = h * 0.24;
        ctx.strokeStyle = neu;
        ctx.lineWidth = lw2;
        hexPath(ctx, bx, by, bw, bh, bh * 0.52);
        ctx.stroke();
        ctx.shadowBlur = 0;
        const cy = by + bh / 2;
        const ch = bh * 0.24;
        chevronRun(ctx, bx + bw * 0.15, cy, ch, "#ff4ff5", Math.max(1, lw2 * 0.55), 1);
        chevronRun(ctx, bx + bw - bw * 0.15, cy, ch, "#39e7ff", Math.max(1, lw2 * 0.55), -1);
        opts.drawPart(ctx, bx + bw / 2, cy, bw * 0.64, bh * 0.52);
      }
      break;
    }
  }
  ctx.restore();
}''', "case live", P)
tulis(P, s); print("titleFrames.ts ✓")

# ================= engine.ts =================
P = "src/lib/editor/engine.ts"
s = baca(P)
s = ganti(s, '''import { drawTitleFrame, frameTopExtraFrac, isCompositeFrame, saneFrameScale, saneTitleFrame, titleFrameTextSkew } from "./titleFrames";''',
'''import { drawTitleFrame, frameBottomExtraFrac, frameTopExtraFrac, isCompositeFrame, saneFrameScale, saneTitleFrame, titleFrameTextSkew } from "./titleFrames";''', "import", P)
s = ganti(s, '''    const extraTop = dualRibbon ? frH * frameTopExtraFrac(frIdSane) : 0;
    const halfBox = Math.max(blockH / 2, frH / 2) + size * 0.12;
    posY = Math.min(Math.max(posY, halfBox + extraTop), h - halfBox);''',
'''    const extraTop = dualRibbon ? frH * frameTopExtraFrac(frIdSane) : 0;
    // v1.2.27: banner hexagon gaya "live" menggantung DI BAWAH kotak — jepitan
    // bawah menyisakan ruang banner (frameBottomExtraFrac) agar tak terpotong tepi
    const extraBottom = frIdSane === "live" && td.partLine ? frH * frameBottomExtraFrac("live") : 0;
    const halfBox = Math.max(blockH / 2, frH / 2) + size * 0.12;
    posY = Math.min(Math.max(posY, halfBox + extraTop), h - halfBox - extraBottom);''', "clamp", P)
tulis(P, s); print("engine.ts ✓")

# ================= TitleFramePicker.tsx =================
P = "src/components/editor/TitleFramePicker.tsx"
s = baca(P)
s = ganti(s, '''    const comp = isCompositeFrame(id);
    const fh = sz * (comp ? 1.3 : 2.1); // tinggi kotak bingkai
    const fw = w * 0.74; // lebar kotak bingkai
    const fx = w / 2 - fw / 2;
    const fy = comp ? h * 0.42 : h / 2 - fh / 2 + h * 0.05;
    const ty = comp ? fy + fh / 2 : h / 2 + h * 0.05;''',
'''    // v1.2.27: gaya "live" — banner hexagon DI BAWAH kotak → kotak dinaikkan &
    // dipendekkan agar banner (gap+tinggi ≈ 0.72×fh) tetap muat di pratinjau mini
    const isLive = id === "live";
    const comp = isCompositeFrame(id) || isLive;
    const fh = sz * (isLive ? 1.15 : comp ? 1.3 : 2.1); // tinggi kotak bingkai
    const fw = w * 0.74; // lebar kotak bingkai
    const fx = w / 2 - fw / 2;
    const fy = isLive ? h * 0.13 : comp ? h * 0.42 : h / 2 - fh / 2 + h * 0.05;
    const ty = comp ? fy + fh / 2 : h / 2 + h * 0.05;''', "picker", P)
tulis(P, s); print("TitleFramePicker.tsx ✓")

# ================= TextStyleSettings.tsx (teks menu) =================
P = "src/components/editor/panels/TextStyleSettings.tsx"
s = baca(P)
s = ganti(s, '''BINGKAI JUDUL (16 GAYA — INTERIOR KOSONG)''',
'''BINGKAI JUDUL (27 GAYA — INTERIOR KOSONG)''', "judul menu", P)
s = ganti(s, '''+ <b className="text-amber-300">6 gaya referensi baru</b> (Pita Ganda TV, Banner Hitam Merah, Bola Glossy Biru/Merah, Pita Oranye 3D, Neon Biru-Pink).''',
'''+ <b className="text-amber-300">6 gaya referensi baru</b> + <b className="text-amber-300">10 Pita Ganda</b> + <b className="text-blue-300">Live Neon</b> — banner hexagon di bawah judul berisi Part/Episode/Bagian otomatis (Pita Ganda TV, Banner Hitam Merah, Bola Glossy Biru/Merah, Pita Oranye 3D, Neon Biru-Pink, Live Neon).''', "deskripsi", P)
tulis(P, s); print("TextStyleSettings.tsx ✓")
print("PATCH v1.2.27 MASUK ✓")
