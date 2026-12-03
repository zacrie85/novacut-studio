"use client";

// NOVACUT Studio — v1.1.0 FITUR: PANEL PERAWATAN APLIKASI
// Dua mode:
//  - SEDERHANA: satu tombol "BERSIHKAN SEKARANG" — semua kategori sekaligus,
//    laporan ringkas RAM sebelum → sesudah
//  - PRO: pilih kategori per centang, jalankan terpilih, laporan per kategori
// Dibuka dari tombol 🧹 di header (Mode Sederhana & Mode Pro).

import { useState } from "react";
import { HeartPulse, Loader2, Sparkles, Wrench } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { KATEGORI_PERAWATAN, SEMUA_KATEGORI, jalankanPerawatan, ramRendererMB, type LaporanPerawatan } from "@/lib/editor/perawatan";

export function PanelPerawatan({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const [mode, setMode] = useState<"sederhana" | "pro">("sederhana");
  const [pilih, setPilih] = useState<string[]>([]);
  const [jalan, setJalan] = useState(false);
  const [laporan, setLaporan] = useState<LaporanPerawatan | null>(null);

  const jalankan = async (ids: string[]) => {
    setJalan(true);
    setLaporan(null);
    try {
      setLaporan(await jalankanPerawatan(ids));
    } finally {
      setJalan(false);
    }
  };

  const ram = ramRendererMB();
  const delta = laporan && laporan.ramSebelumMB !== null && laporan.ramSesudahMB !== null ? laporan.ramSebelumMB - laporan.ramSesudahMB : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] w-[calc(100vw-32px)] max-w-lg overflow-y-auto border-white/10 bg-card p-4">
        <DialogHeader className="space-y-1">
          <DialogTitle className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-gray-200">
            <HeartPulse className="h-4 w-4 text-emerald-400" /> Perawatan Aplikasi
          </DialogTitle>
          <p className="text-[11px] leading-relaxed text-gray-500">
            Bersihkan cache &amp; file sampah agar aplikasi tetap ringan. File video hasil export di folder-mu <b className="text-gray-400">TIDAK dihapus</b>.
          </p>
        </DialogHeader>

        {/* pilih mode */}
        <div className="grid grid-cols-2 gap-1.5">
          <button
            onClick={() => setMode("sederhana")}
            className={`flex items-center justify-center gap-1.5 rounded-lg border px-2 py-2 text-xs font-bold transition ${mode === "sederhana" ? "border-emerald-500/70 bg-emerald-500/15 text-emerald-300" : "border-white/10 bg-white/[0.03] text-gray-400 hover:border-white/25"}`}
          >
            <Sparkles className="h-3.5 w-3.5" /> Mode Sederhana
          </button>
          <button
            onClick={() => setMode("pro")}
            className={`flex items-center justify-center gap-1.5 rounded-lg border px-2 py-2 text-xs font-bold transition ${mode === "pro" ? "border-blue-500/70 bg-blue-500/15 text-blue-300" : "border-white/10 bg-white/[0.03] text-gray-400 hover:border-white/25"}`}
          >
            <Wrench className="h-3.5 w-3.5" /> Mode Pro
          </button>
        </div>

        {mode === "sederhana" ? (
          <div className="space-y-2">
            <p className="text-[11px] leading-relaxed text-gray-500">Satu klik membersihkan SEMUA kategori: cache cover, analisis MP4, buffer musik, model subtitle, watermark, URL blob, hasil ekspor lama, daftar tugas batch, file sampah &gt;24 jam di folder NOVACUT-Mivo, dan status mesin render.</p>
            <Button disabled={jalan} className="h-11 w-full gap-2 bg-emerald-600 text-sm font-bold text-white hover:bg-emerald-500" onClick={() => void jalankan(SEMUA_KATEGORI)}>
              {jalan ? <Loader2 className="h-4 w-4 animate-spin" /> : <HeartPulse className="h-4 w-4" />}
              {jalan ? "Membersihkan..." : "BERSIHKAN SEKARANG"}
            </Button>
          </div>
        ) : (
          <div className="space-y-2">
            <div className="space-y-1.5">
              {KATEGORI_PERAWATAN.map((k) => (
                <div key={k.id} className="flex items-start gap-2.5 rounded-lg border border-white/[0.06] bg-white/[0.02] px-2.5 py-2">
                  <Checkbox
                    id={`per-${k.id}`}
                    checked={pilih.includes(k.id)}
                    onCheckedChange={(v) => setPilih((cur) => (v ? [...cur, k.id] : cur.filter((x) => x !== k.id)))}
                    className="mt-0.5"
                  />
                  <Label htmlFor={`per-${k.id}`} className="cursor-pointer space-y-0.5">
                    <span className="block text-xs font-semibold text-gray-200">{k.label}</span>
                    <span className="block text-[10px] leading-snug text-gray-500">{k.deskripsi}</span>
                  </Label>
                </div>
              ))}
            </div>
            <div className="flex gap-1.5">
              <Button variant="outline" size="sm" className="h-9 flex-1 border-white/10 text-[11px]" onClick={() => setPilih([...SEMUA_KATEGORI])}>
                Pilih semua
              </Button>
              <Button variant="outline" size="sm" className="h-9 flex-1 border-white/10 text-[11px]" onClick={() => setPilih([])}>
                Kosongkan
              </Button>
            </div>
            <Button disabled={jalan || !pilih.length} className="h-11 w-full gap-2 bg-blue-600 text-sm font-bold text-white hover:bg-blue-500" onClick={() => void jalankan(pilih)}>
              {jalan ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wrench className="h-4 w-4" />}
              {jalan ? "Membersihkan..." : `Jalankan Terpilih (${pilih.length})`}
            </Button>
          </div>
        )}

        {/* ===== LAPORAN ===== */}
        {laporan && (
          <div className="space-y-2 rounded-xl border border-white/[0.07] bg-white/[0.02] p-3">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-bold uppercase tracking-wider text-gray-400">Laporan</span>
              {laporan.ramSebelumMB !== null && laporan.ramSesudahMB !== null && (
                <span className={`font-mono text-[11px] ${delta !== null && delta > 0 ? "text-emerald-400" : "text-gray-400"}`}>
                  RAM: {laporan.ramSebelumMB} MB → {laporan.ramSesudahMB} MB{delta !== null && delta > 0 ? ` (−${delta} MB ✓)` : ""}
                </span>
              )}
            </div>
            {laporan.ramSebelumMB === null && <p className="text-[10px] text-gray-500">Laporan RAM tidak tersedia di perangkat ini{ram !== null ? ` (RAM sekarang ${ram} MB)` : ""}.</p>}
            <ul className="space-y-1">
              {laporan.hasil.map((h) => (
                <li key={h.id} className="flex items-start justify-between gap-2 rounded-lg bg-white/[0.03] px-2.5 py-1.5">
                  <span className="text-[11px] font-semibold text-gray-300">{h.label}</span>
                  <span className={`text-right text-[11px] ${h.ok ? "text-emerald-400" : "text-red-400"}`}>{h.detail}</span>
                </li>
              ))}
              {!laporan.hasil.length && <li className="text-[11px] text-gray-500">Tidak ada kategori dijalankan.</li>}
            </ul>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
