"use client";

// NOVACUT Studio - TOMBOL PERAWATAN APLIKASI (v1.0.78)
// Dipakai di Mode Sederhana & Mode Pro (panel export): Bersihkan Cache +
// Optimasi Aplikasi — membersihkan aplikasi dari sampah sisa pekerjaan.

import { useState } from "react";
import { Brush, Gauge, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { bersihkanCacheAplikasi, optimasiAplikasi } from "@/lib/editor/maintenance";

type Mode = "cache" | "optimasi";

export function MaintenanceButtons({ labelPendek = false }: { labelPendek?: boolean }) {
  const { toast } = useToast();
  const [jalan, setJalan] = useState<Mode | null>(null);

  const jalankan = async (mode: Mode) => {
    if (jalan) return;
    setJalan(mode);
    try {
      const hasil = mode === "cache" ? await bersihkanCacheAplikasi() : await optimasiAplikasi();
      const ket = hasil.rincian.slice(0, 4).join(" · ");
      toast({
        title: mode === "cache" ? "Cache dibersihkan ✓" : "Optimasi selesai ✓",
        description: ket + (hasil.rincian.length > 4 ? " · …" : ""),
      });
    } catch (e) {
      toast({ title: "Perawatan gagal", description: e instanceof Error ? e.message : "coba lagi" });
    } finally {
      setJalan(null);
    }
  };

  return (
    <div className="flex gap-1.5">
      <Button
        size="sm"
        disabled={jalan !== null}
        className="h-8 flex-1 gap-1.5 bg-white/[0.06] text-[11px] font-bold text-gray-200 hover:bg-white/[0.11]"
        onClick={() => void jalankan("cache")}
        title="Bersihkan semua cache sisa pekerjaan: cover batch, analisis MP4, buffer musik, model subtitle di memori, watermark, hasil export lama & sampah folder Mivo"
      >
        {jalan === "cache" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Brush className="h-3.5 w-3.5" />}
        Bersihkan Cache
      </Button>
      <Button
        size="sm"
        disabled={jalan !== null}
        className="h-8 flex-1 gap-1.5 bg-white/[0.06] text-[11px] font-bold text-gray-200 hover:bg-white/[0.11]"
        onClick={() => void jalankan("optimasi")}
        title="Optimasi aplikasi: bersihkan semua cache + lepas memori yang tidak terpakai (lengkapi dengan laporan RAM)"
      >
        {jalan === "optimasi" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Gauge className="h-3.5 w-3.5" />}
        {labelPendek ? "Optimasi" : "Optimasi Aplikasi"}
      </Button>
    </div>
  );
}
