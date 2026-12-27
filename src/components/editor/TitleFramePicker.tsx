"use client";

// NOVACUT Studio v1.0.22 - Pemilih BINGKAI JUDUL (10 gaya + tanpa bingkai)
// Pratinjau mini digambar dengan drawTitleFrame yang SAMA PERSIS dengan hasil
// export (WYSIWYG): contoh tulisan "JUDUL VIDEO" duduk di dalam bingkai dan
// interior bingkai tetap kosong (latar video terlihat).

import { useEffect, useRef } from "react";
import { Check } from "lucide-react";
import { TITLE_FRAMES, drawTitleFrame, isCompositeFrame, titleFrameTextSkew } from "@/lib/editor/titleFrames";
import type { TitleFrameId } from "@/lib/editor/titleFrames";

/** Kanvas kecil: latar ala adegan video + bingkai + contoh tulisan judul */
function FrameThumb({ id }: { id: TitleFrameId }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    const w = c.width;
    const h = c.height;
    // latar contoh: gradasi adegan sinematik (seperti video)
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "#1b2a4a");
    g.addColorStop(0.55, "#3d2f63");
    g.addColorStop(1, "#0b0d14");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "rgba(255,196,88,0.85)";
    ctx.beginPath();
    ctx.arc(w * 0.72, h * 0.3, h * 0.14, 0, Math.PI * 2);
    ctx.fill();

    const title = "JUDUL";
    const sz = h * 0.34;
    // v1.0.26: gaya PITA GANDA (t7 & g1-g10) menggambar pita PART DI ATAS kotak —
    // kotak bingkai dibuat lebih pendek & digeser turun agar pita atas muat
    // v1.2.27: gaya "live" — banner hexagon DI BAWAH kotak → kotak dinaikkan &
    // dipendekkan agar banner (gap+tinggi ≈ 0.72×fh) tetap muat di pratinjau mini
    const isLive = id === "live";
    const comp = isCompositeFrame(id) || isLive;
    const fh = sz * (isLive ? 1.15 : comp ? 1.3 : 2.1); // tinggi kotak bingkai
    const fw = w * 0.74; // lebar kotak bingkai
    const fx = w / 2 - fw / 2;
    const fy = isLive ? h * 0.13 : comp ? h * 0.42 : h / 2 - fh / 2 + h * 0.05;
    const ty = comp ? fy + fh / 2 : h / 2 + h * 0.05;
    // v1.0.25/26: gaya komposit menampilkan contoh teks PART di pita atas
    drawTitleFrame(
      ctx,
      id,
      fx,
      fy,
      fw,
      fh,
      comp
        ? {
            partLine: "PART 1",
            drawPart: (c, cx, cy, _mw, fp) => {
              c.font = `900 ${fp}px system-ui, sans-serif`;
              c.textAlign = "center";
              c.textBaseline = "middle";
              c.lineJoin = "round";
              c.lineWidth = Math.max(1.5, fp * 0.16);
              c.strokeStyle = "rgba(0,0,0,0.9)";
              c.strokeText("PART 1", cx, cy);
              c.fillStyle = "#ffffff";
              c.fillText("PART 1", cx, cy);
            },
          }
        : undefined
    );
    // contoh tulisan judul DI DALAM bingkai (bingkai digambar dulu, teks di atas);
    // v1.0.25/26: gaya pita ganda miring — tulisan ikut MIRING mengikuti bentuk pita
    const sk = titleFrameTextSkew(id);
    ctx.save();
    if (sk) {
      ctx.translate(w / 2, ty);
      ctx.transform(1, 0, sk, 1, 0, 0);
      ctx.translate(-w / 2, -ty);
    }
    ctx.font = `900 ${sz}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineWidth = Math.max(2, sz * 0.14);
    ctx.strokeStyle = "rgba(0,0,0,0.85)";
    ctx.lineJoin = "round";
    ctx.strokeText(title, w / 2, ty);
    ctx.fillStyle = "#ffffff";
    ctx.fillText(title, w / 2, ty);
    ctx.restore();
  }, [id]);
  return <canvas ref={ref} width={96} height={54} className="block h-auto w-full rounded-[3px]" />;
}

/** Grid pilihan bingkai judul — dipakai di menu Teks (Mode Pro & Sederhana) */
export function TitleFramePicker({ value, onChange, disabled }: { value: string; onChange: (id: string) => void; disabled?: boolean }) {
  return (
    <div className="grid grid-cols-4 gap-1.5">
      {TITLE_FRAMES.map((f) => {
        const sel = (value || "") === f.id;
        return (
          <button
            key={f.id || "none"}
            type="button"
            disabled={disabled}
            onClick={() => onChange(f.id)}
            title={f.desc}
            className={`group relative overflow-hidden rounded-md border p-1 transition ${sel ? "border-blue-400 bg-blue-500/15 ring-1 ring-blue-300" : "border-white/10 bg-white/[0.03] hover:border-blue-500/40"} ${disabled ? "cursor-not-allowed opacity-50" : ""}`}
          >
            <FrameThumb id={f.id} />
            <div className="flex w-full items-center justify-center gap-0.5 overflow-hidden pt-0.5">
              {sel && <Check className="h-2.5 w-2.5 shrink-0 text-blue-300" />}
              <span className={`truncate text-[10px] font-bold leading-none ${sel ? "text-blue-100" : "text-gray-400"}`}>{f.label}</span>
            </div>
          </button>
        );
      })}
    </div>
  );
}
