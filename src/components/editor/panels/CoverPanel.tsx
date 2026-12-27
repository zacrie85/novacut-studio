"use client";

// NOVACUT Studio - Cover Studio: frame otomatis dari video + 100 template + AI

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, ImageIcon, LayoutGrid, Sparkles, Upload, Wand2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Slider } from "@/components/ui/slider";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { COVER_TEMPLATES, fmtTime, partLabel } from "@/lib/editor/constants";
import type { CoverTemplate } from "@/lib/editor/constants";
import { aiRecommendTemplates, analyzeVideoFrames, COVER_FRAMES, drawCoverFrame, grabFrame, kesalahanPosterAI, loadImage, muatPromptDefaultTersimpan, plainCoverDataURL, POSTER_PROMPT_DEFAULT, posterTimeRange, simpanPromptDefault, renderCover, renderCoverToDataURL, providerPosterMivo, sumberPosterAktif } from "@/lib/editor/covers";
import AIKeyCard from "../AIKeyCard";
import { useEditor } from "@/lib/editor/store";
import { uid } from "@/lib/editor/constants";
import { ensureCoverAsset, regenCoverWithFrame } from "@/lib/editor/exporter";
import { useToast } from "@/hooks/use-toast";
import type { CoverFrameStyle, MediaAsset } from "@/lib/editor/types";
import { FramePicker } from "../FramePicker";

export function CoverPanel() {
  // v1.2.26: isi Box 1 dimuat dari localStorage (atau bawaan pabrik) sekali saat panel siap
  useEffect(() => {
    if (useEditor.getState().cover.posterPromptDefault === undefined) {
      const tersimpan = muatPromptDefaultTersimpan();
      useEditor.getState().setCover({ posterPromptDefault: tersimpan ?? POSTER_PROMPT_DEFAULT });
    }
  }, []);
  const assets = useEditor((s) => s.assets);
  const cover = useEditor((s) => s.cover);
  const texts = useEditor((s) => s.texts);
  const project = useEditor((s) => s.project);
  const videos = assets.filter((a) => a.type === "video");
  const [frameUrl, setFrameUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const previewRef = useRef<HTMLCanvasElement>(null);
  const gridRef = useRef<HTMLCanvasElement[]>([]);
  const uploadRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const source: MediaAsset | undefined = videos.find((v) => v.id === cover.frameAssetId) ?? videos[0];
  const manualAsset: MediaAsset | undefined = assets.find((a) => a.id === cover.manualAssetId);
  // latar cover: mode manual = gambar unggahan, mode auto = frame dari video
  const bgUrl = cover.mode === "manual" ? manualAsset?.url ?? null : frameUrl;
  const title = texts.title || source?.name.replace(/\.[^.]+$/, "") || "Judul Video";
  const partText = partLabel(texts.labelStyle, 1, Math.max(1, texts.parts), true);

  const template = useMemo(() => COVER_TEMPLATES.find((t) => t.id === cover.templateId) ?? COVER_TEMPLATES[0], [cover.templateId]);
  const recommended = useMemo(() => aiRecommendTemplates(title, cover.previewUrl ? 128 : 110, 6), [title, cover.previewUrl]);

  // ambil frame saat sumber/waktu berubah (mode otomatis saja)
  useEffect(() => {
    let alive = true;
    if (!source || cover.mode !== "auto") {
      setFrameUrl(null);
      return;
    }
    void grabFrame(source.url, Math.min(cover.frameTime, Math.max(0, source.duration - 0.1)), 1280).then((u) => {
      if (alive) setFrameUrl(u);
    });
    return () => {
      alive = false;
    };
  }, [source, cover.frameTime, cover.mode]);

  // render pratinjau
  useEffect(() => {
    const c = previewRef.current;
    if (!c) return;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    const bgStyle = cover.mode === "auto" ? cover.bgStyle : undefined;
    const frame = cover.frameStyle;
    // v1.0.35: poster AI — pratinjau = gambar poster hasil AI (judul sudah di dalam gambar)
    if (bgStyle === "poster" && cover.previewUrl) {
      let alive2 = true;
      void loadImage(cover.previewUrl).then((img) => {
        if (!alive2) return;
        ctx.fillStyle = "#000";
        ctx.fillRect(0, 0, c.width, c.height);
        const sw = img.naturalWidth || 2;
        const sh = img.naturalHeight || 2;
        const sc = Math.max(c.width / sw, c.height / sh);
        ctx.drawImage(img, (c.width - sw * sc) / 2, (c.height - sh * sc) / 2, sw * sc, sh * sc);
        if (frame && frame !== "none") drawCoverFrame(ctx, c.width, c.height, frame);
      });
      return () => {
        alive2 = false;
      };
    }
    if (!bgUrl) {
      renderCover(ctx, { img: null, title, part: partText, template, bgStyle: bgStyle === "poster" ? undefined : bgStyle, frame, w: c.width, h: c.height });
      return;
    }
    const drawPlain = (img: HTMLImageElement) => {
      ctx.fillStyle = "#000";
      ctx.fillRect(0, 0, c.width, c.height);
      const sw = img.naturalWidth || 2;
      const sh = img.naturalHeight || 2;
      const s = Math.max(c.width / sw, c.height / sh);
      ctx.drawImage(img, (c.width - sw * s) / 2, (c.height - sh * s) / 2, sw * s, sh * s);
      // v1.0.19: bingkai juga tampil pada gambar apa adanya
      if (frame && frame !== "none") drawCoverFrame(ctx, c.width, c.height, frame);
    };
    let alive = true;
    void loadImage(bgUrl).then((img) => {
      if (!alive) return;
      if (cover.mode === "manual" && cover.manualPlain) drawPlain(img);
      else renderCover(ctx, { img, title, part: partText, template, bgStyle: bgStyle === "poster" ? undefined : bgStyle, frame, w: c.width, h: c.height });
    });
    return () => {
      alive = false;
    };
  }, [bgUrl, cover.mode, cover.manualPlain, cover.bgStyle, cover.frameStyle, cover.previewUrl, template, title, partText]);

  useEffect(() => {
    if (!showAll) return;
    // render thumbnail 100 template (dibuat sekali)
    const t = setTimeout(() => {
      gridRef.current.forEach((c, i) => {
        if (!c || c.dataset.done === "1") return;
        const ctx = c.getContext("2d");
        const tpl = COVER_TEMPLATES[i];
        if (!ctx || !tpl) return;
        if (!bgUrl) {
          renderCover(ctx, { img: null, title: title.slice(0, 22), part: "", template: tpl, bgStyle: cover.mode === "auto" ? cover.bgStyle : undefined, frame: cover.frameStyle, w: c.width, h: c.height });
          c.dataset.done = "1";
          return;
        }
        void loadImage(bgUrl).then((img) => {
          renderCover(ctx, { img, title: title.slice(0, 22), part: "", template: tpl, bgStyle: cover.mode === "auto" ? cover.bgStyle : undefined, frame: cover.frameStyle, w: c.width, h: c.height });
        });
        c.dataset.done = "1";
      });
    }, 60);
    return () => clearTimeout(t);
  }, [showAll, bgUrl, title, cover.frameStyle]);

  const analyze = useCallback(async () => {
    if (!source) return;
    setBusy("ai");
    toast({ title: "AI sedang menganalisis...", description: "Mencari frame paling menarik" });
    try {
      const { best } = await analyzeVideoFrames(source.url, source.duration, 8, posterTimeRange(source.duration));
      if (best) {
        useEditor.getState().setCover({ frameTime: best.time });
        toast({ title: "Frame terbaik ditemukan", description: `Pada ${fmtTime(best.time)} — skor ${best.score.toFixed(2)}` });
      } else toast({ title: "Gagal menganalisis video" });
    } finally {
      setBusy(null);
    }
  }, [source, toast]);

  const applyTemplate = (t: CoverTemplate) => {
    useEditor.getState().setCover({ templateId: t.id });
  };

  /** v1.0.19: pilih bingkai cover — cover yang sudah disimpan langsung dibuat ulang */
  const pickFrame = (id: CoverFrameStyle) => {
    const st = useEditor.getState();
    const prev = st.cover.frameStyle ?? "none";
    if (prev === id) return;
    st.setCover({ frameStyle: id });
    if (!st.cover.coverAssetId) return; // belum disimpan — pratinjau sudah menampilkan bingkai
    // v1.0.71: penyedia MIVO — regenerasi bingkai LOKAL, jangan buka studio Mivo
    void providerPosterMivo().then((mivo) =>
      regenCoverWithFrame(prev, mivo ? { tanpaAI: true } : undefined).then((ok) => {
        if (ok) toast({ title: "Bingkai diterapkan ✔", description: mivo ? "Bingkai diterapkan lokal — studio Mivo dibuka saat Export & Split dimulai." : "Cover tersimpan dibuat ulang dengan bingkai baru." });
      })
    );
  };

  const handleCoverUpload = useCallback(
    async (files: FileList | null) => {
      const file = files?.[0];
      if (!file) return;
      if (!file.type.startsWith("image/")) {
        toast({ title: "File harus gambar", description: "Gunakan file PNG atau JPG." });
        return;
      }
      const url = URL.createObjectURL(file);
      const meta = await new Promise<{ w: number; h: number }>((res) => {
        const img = new Image();
        img.onload = () => res({ w: img.naturalWidth, h: img.naturalHeight });
        img.onerror = () => res({ w: 0, h: 0 });
        img.src = url;
      });
      const asset: MediaAsset = { id: uid("as"), name: file.name, type: "image", url, duration: 0, width: meta.w, height: meta.h };
      useEditor.getState().addAsset(asset);
      useEditor.getState().setCover({ mode: "manual", manualAssetId: asset.id });
      toast({ title: "Gambar cover siap ✔", description: `${file.name} — dipakai sebagai cover.` });
    },
    [toast]
  );

  const saveCover = async () => {
    // latar hitam tidak butuh frame video
    const isBlack = cover.mode === "auto" && cover.bgStyle === "hitam";
    if (cover.mode === "manual" && !manualAsset) {
      toast({ title: "Unggah gambar dulu", description: "Pilih file PNG/JPG untuk cover manual." });
      return;
    }
    // v1.0.35: POSTER AI — dibuat lewat mesin AI (frame adegan 5-30s + prompt)
    if (cover.mode === "auto" && cover.bgStyle === "poster") {
      if (!source) {
        toast({ title: "Pilih video dulu", description: "Impor video di tab Media." });
        return;
      }
      setBusy("poster");
      toast({ title: "Membuat poster AI…", description: "Adegan video diubah jadi poster Hollywood (10–120 detik)." });
      const id = await ensureCoverAsset(source, true);
      setBusy(null);
      // v1.0.44: fallback AI tetap mengembalikan id — cek aiMade agar toast jujur
      const aiOk = !!id && !!useEditor.getState().assets.find((a) => a.id === id)?.aiMade;
      if (aiOk) {
        useEditor.getState().setCover({ coverAIError: "" });
        toast({ title: "Poster AI disimpan ✔", description: "Dipakai otomatis di Export & Split." });
      } else {
        const sebab = kesalahanPosterAI() || "AI tidak mengembalikan gambar";
        useEditor.getState().setCover({ coverAIError: sebab });
        toast({ title: "AI gagal — cover cadangan dipakai", description: `Frame ter-grade dibuat. ${sebab}` });
      }
      return;
    }
    if (cover.mode === "auto" && !isBlack && !frameUrl) {
      toast({ title: "Pilih video dulu", description: "Impor video di tab Media." });
      return;
    }
    const srcUrl = cover.mode === "manual" ? manualAsset!.url : frameUrl!;
    const dataUrl =
      cover.mode === "manual" && cover.manualPlain
        ? await plainCoverDataURL(srcUrl, project.width, project.height, cover.frameStyle)
        : isBlack
          ? renderCoverToDataURL({ img: null, title, part: partText, template, bgStyle: "hitam", frame: cover.frameStyle }, project.width, project.height)
          : renderCoverToDataURL({ img: await loadImage(srcUrl), title, part: partText, template, bgStyle: cover.mode === "auto" && cover.bgStyle !== "poster" ? cover.bgStyle : undefined, frame: cover.frameStyle }, project.width, project.height);
    if (!dataUrl) {
      toast({ title: "Gagal membuat cover" });
      return;
    }
    const asset: MediaAsset = { id: uid("as"), name: `Cover - ${title}`, type: "image", url: dataUrl, duration: 0, width: project.width, height: project.height };
    useEditor.getState().addAsset(asset);
    useEditor.getState().setCover({ coverAssetId: asset.id, previewUrl: dataUrl });
    toast({ title: "Cover disimpan ✔", description: "Dipakai otomatis di Export & Split." });
  };

  const placeCover = () => {
    if (!cover.coverAssetId) {
      void saveCover();
      return;
    }
    const clipId = useEditor.getState().addClipFromAsset(cover.coverAssetId, { duration: cover.duration });
    if (clipId) {
      useEditor.getState().updateClip(clipId, { effects: ["fx-kenburns"] });
      toast({ title: "Cover di timeline", description: `Durasi ${cover.duration} detik + slow zoom` });
    }
  };

  return (
    <div className="flex h-full flex-col gap-3 overflow-hidden p-3">
      <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-gray-400">
        <Wand2 className="h-4 w-4 text-blue-300" /> COVER STUDIO AI
      </div>

      <div className="nova-scroll -mr-1 flex-1 space-y-3 overflow-y-auto pr-1">
        {/* sumber cover: otomatis dari video / unggahan manual */}
        <div className="space-y-2 rounded-lg border border-white/1025 bg-blue-500/[0.05] p-2.5">
          <div className="text-[11px] font-bold uppercase tracking-wider text-gray-400">SUMBER COVER</div>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              onClick={() => useEditor.getState().setCover({ mode: "auto" })}
              className={`rounded-md border px-2 py-1.5 text-[11px] font-medium transition ${cover.mode === "auto" ? "border-blue-400 bg-blue-500/15 text-blue-100" : "border-white/10 bg-white/[0.03] text-gray-300 hover:border-blue-500/40"}`}
            >
              Otomatis dari Video
            </button>
            <button
              onClick={() => useEditor.getState().setCover({ mode: "manual" })}
              className={`rounded-md border px-2 py-1.5 text-[11px] font-medium transition ${cover.mode === "manual" ? "border-blue-400 bg-blue-500/15 text-blue-100" : "border-white/10 bg-white/[0.03] text-gray-300 hover:border-blue-500/40"}`}
            >
              Unggah Sendiri (PNG/JPG)
            </button>
          </div>
          {cover.mode === "auto" ? (
            <div className="text-[11px] leading-relaxed text-gray-500">AI mengambil adegan terbaik dari dalam video, atau geser slider untuk pilih frame manual.</div>
          ) : (
            <div className="space-y-2">
              <input ref={uploadRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => void handleCoverUpload(e.target.files)} />
              <Button variant="outline" className="h-8 w-full gap-1.5 border-white/10 bg-white/5 text-[11px]" onClick={() => uploadRef.current?.click()}>
                <Upload className="h-3.5 w-3.5" />
                <span className="truncate">{manualAsset ? manualAsset.name : "Pilih file PNG / JPG"}</span>
              </Button>
              {manualAsset && (
                <div className="flex items-center gap-2">
                  <ImageIcon className="h-3.5 w-3.5 shrink-0 text-blue-300" />
                  <span className="truncate text-[11px] text-gray-500">
                    {manualAsset.width && manualAsset.height ? `${manualAsset.width}×${manualAsset.height}` : "Gambar siap dipakai"}
                  </span>
                </div>
              )}
              <label className="flex cursor-pointer items-center gap-1.5 text-[11px] text-gray-400">
                <Checkbox checked={!!cover.manualPlain} onCheckedChange={(v) => useEditor.getState().setCover({ manualPlain: v === true })} className="h-3.5 w-3.5 border-white/20" />
                Gambar apa adanya — tanpa teks judul &amp; part
              </label>
            </div>
          )}
        </div>

        {/* latar cover: adegan video / hitam polos + penyebaran per bagian (mode otomatis) */}
        {cover.mode === "auto" && (
          <div className="space-y-2 rounded-lg border border-blue-500/25 bg-blue-500/[0.05] p-2.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-gray-400">LATAR COVER</div>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                onClick={() => useEditor.getState().setCover({ bgStyle: "adegan" })}
                className={`rounded-md border px-2 py-1.5 text-[11px] font-medium transition ${cover.bgStyle === "adegan" ? "border-blue-400 bg-blue-500/15 text-blue-100" : "border-white/10 bg-white/[0.03] text-gray-300 hover:border-blue-500/40"}`}
              >
                Adegan dari Video
              </button>
              <button
                onClick={() => useEditor.getState().setCover({ bgStyle: "hitam" })}
                className={`rounded-md border px-2 py-1.5 text-[11px] font-medium transition ${cover.bgStyle === "hitam" ? "border-blue-400 bg-blue-500/15 text-blue-100" : "border-white/10 bg-white/[0.03] text-gray-300 hover:border-blue-500/40"}`}
              >
                Hitam Polos
              </button>
              <button
                onClick={() => useEditor.getState().setCover({ bgStyle: "poster" })}
                className={`col-span-2 rounded-md border px-2 py-1.5 text-[11px] font-medium transition ${cover.bgStyle === "poster" ? "border-amber-400 bg-amber-500/15 text-amber-100" : "border-white/10 bg-white/[0.03] text-gray-300 hover:border-amber-500/40"}`}
              >
                🎬 Poster Hollywood (99 Gaya)
              </button>
            </div>
            {cover.bgStyle === "adegan" ? (
              <>
                <div className="text-[11px] text-gray-500">Saat Export &amp; Split, latar untuk tiap bagian hasil:</div>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    onClick={() => useEditor.getState().setCover({ bgScope: "sama" })}
                    className={`rounded-md border px-2 py-1.5 text-[11px] font-medium transition ${cover.bgScope === "sama" ? "border-blue-400 bg-blue-500/15 text-blue-100" : "border-white/10 bg-white/[0.03] text-gray-300 hover:border-blue-500/40"}`}
                  >
                    Semua Bagian Sama
                  </button>
                  <button
                    onClick={() => useEditor.getState().setCover({ bgScope: "beda" })}
                    className={`rounded-md border px-2 py-1.5 text-[11px] font-medium transition ${cover.bgScope === "beda" ? "border-blue-400 bg-blue-500/15 text-blue-100" : "border-white/10 bg-white/[0.03] text-gray-300 hover:border-blue-500/40"}`}
                  >
                    Tiap Bagian Beda
                  </button>
                </div>
                <div className="text-[11px] leading-relaxed text-gray-600">
                  {cover.bgScope === "sama"
                    ? "Semua hasil split memakai 1 adegan yang sama."
                    : "AI memilih adegan yang berbeda untuk setiap hasil split."}
                </div>
              </>
            ) : cover.bgStyle === "poster" ? (
              <>
                <div className="space-y-1">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-gray-400">PROMPT POSTER AI — 2 BOX, CEKLIS = DEFAULT</div>

                    <div className={`rounded-md border px-2 py-1.5 ${sumberPosterAktif(cover) === "default" ? "border-amber-500/60 bg-amber-500/[0.08]" : "border-white/10 bg-white/[0.03]"}`}>
                      <div className="flex items-center gap-1.5">
                        <label className="flex flex-1 cursor-pointer items-center gap-1.5">
                          <input type="checkbox" checked={sumberPosterAktif(cover) === "default"} onChange={() => useEditor.getState().setCover({ posterSumber: "default" })} className="h-3 w-3 shrink-0 accent-amber-500" aria-label="Ceklis Box 1 sebagai default" />
                          <span className="text-[11px] font-bold text-amber-300">BOX 1 — PROMPT DEFAULT (BISA DIEDIT)</span>
                        </label>
                        <button type="button" className="shrink-0 text-[10px] font-semibold text-gray-500 underline hover:text-amber-300" onClick={() => { useEditor.getState().setCover({ posterPromptDefault: POSTER_PROMPT_DEFAULT }); simpanPromptDefault(POSTER_PROMPT_DEFAULT); }} aria-label="Pulihkan prompt default bawaan">pulihkan bawaan</button>
                      </div>
                      <textarea value={cover.posterPromptDefault ?? POSTER_PROMPT_DEFAULT} onChange={(e) => { useEditor.getState().setCover({ posterPromptDefault: e.target.value }); simpanPromptDefault(e.target.value); }} rows={4} className="mt-1 w-full resize-none rounded-md border border-white/10 bg-white/[0.04] px-2 py-1.5 text-[11px] leading-relaxed text-gray-200 focus:border-amber-500/50 focus:outline-none" aria-label="Box 1: prompt default (bisa diedit & tersimpan)" />
                    </div>
                  <label className="flex cursor-pointer items-center gap-1.5">
                    <input type="checkbox" checked={sumberPosterAktif(cover) === "baru"} onChange={() => useEditor.getState().setCover({ posterSumber: "baru" })} className="h-3 w-3 shrink-0 accent-blue-400" aria-label="Ceklis Box 2 sebagai default" />
                  <span className="text-[11px] font-bold text-blue-300">BOX 2 — PROMPT BARU KAMU</span>
                  </label>
                  <textarea
                    value={cover.posterPrompt ?? ""}
                    onChange={(e) => useEditor.getState().setCover({ posterPrompt: e.target.value })}
                    placeholder="Tulis prompt baru di sini, lalu CEKLIS BOX 2 di atas — contoh: buat poster untuk promosi film DARI GAMBAR INI dengan gambar orang sungguhan…"
                    rows={3}
                    className="w-full resize-none rounded-md border border-white/10 bg-white/[0.04] px-2 py-1.5 text-[11px] leading-relaxed text-gray-200 placeholder:text-gray-600 focus:border-amber-500/50 focus:outline-none"
                    aria-label="Box 2: prompt baru pengguna"
                  />
                  <div className="text-[10px] leading-relaxed text-gray-600">
                    {sumberPosterAktif(cover) === "baru" ? (
                      <>
                        <b className="text-amber-400/90">Box 2 (prompt baru) aktif.</b>{" "}
                        <button className="underline hover:text-gray-300" onClick={() => useEditor.getState().setCover({ posterPrompt: "" })}>
                          pakai default
                        </button>
                      </>
                    ) : (
                      <>
                        <b className="text-amber-400/90">Box 1 (prompt default) aktif</b> — teks Box 1 bisa langsung diedit &amp; tersimpan; poster Hollywood modern sinematik, judul video ditulis AI di poster.
                      </>
                    )}{" "}
                    Adegan diambil dari detik 5–30 video, rasio poster mengikuti proyek (16:9 / 9:16), tulisan selalu dijaga di dalam tepi gambar.
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    onClick={() => {
                      if (busy === "poster" || !source) return;
                      setBusy("poster");
                      toast({ title: "Membuat poster AI…", description: "Adegan video diubah jadi poster Hollywood (10–120 detik)." });
                      void ensureCoverAsset(source, true).then((id) => {
                        setBusy(null);
                        if (id) toast({ title: "Poster AI siap ✔", description: "Pratinjau menampilkan poster hasil AI." });
                        else toast({ title: "AI gagal — cadangan dipakai", description: "Frame ter-grade dibuat. Pasang/cek Kunci API Poster AI di panel ini lalu coba lagi." });
                      });
                    }}
                    disabled={busy === "poster" || !source}
                    className="rounded-md border border-amber-500/40 bg-amber-500/15 px-2 py-1.5 text-[11px] font-semibold text-amber-100 transition hover:border-amber-400 disabled:opacity-50"
                  >
                    {busy === "poster" ? "🎨 Merender poster…" : "🎨 Buat Ulang Poster (AI)"}
                  </button>
                  <button
                    onClick={() => {
                      const next = !useEditor.getState().cover.posterTitleOverlay;
                      useEditor.getState().setCover({ posterTitleOverlay: next });
                      // v1.0.71: penyedia MIVO — toggle overlay dibangun ulang LOKAL
                      if (useEditor.getState().cover.coverAssetId)
                        void providerPosterMivo().then((mivo) =>
                          regenCoverWithFrame(undefined, mivo ? { tanpaAI: true } : undefined).then((ok) => ok && toast({ title: next ? "Overlay judul aktif ✔" : "Overlay judul mati ✔", description: next ? "Judul+deskripsi ditulis di atas poster." : "Hanya badge Part di bawah poster." }))
                        );
                    }}
                    className={`rounded-md border px-2 py-1.5 text-[11px] font-medium transition ${cover.posterTitleOverlay ? "border-blue-400 bg-blue-500/15 text-blue-100" : "border-white/10 bg-white/[0.03] text-gray-300 hover:border-blue-500/40"}`}
                  >
                    {cover.posterTitleOverlay ? "Overlay Judul: Aktif" : "Overlay Judul: Mati"}
                  </button>
                </div>
                <div className="text-[10px] leading-relaxed text-gray-600">
                  {cover.posterTitleOverlay
                    ? "Judul & deskripsi ditulis mesin render DI ATAS poster — pakai bila prompt manualmu tidak menambahkan judul."
                    : "AI sudah menulis judul di poster — overlay judul otomatis dilewati agar tidak dobel; hanya badge Part kecil di bawah."}
                </div>
                <AIKeyCard />
              </>
            ) : (
              <div className="text-[11px] leading-relaxed text-gray-600">Latar hitam polos dengan tulisan judul — seperti gaya trailer klasik.</div>
            )}
          </div>
        )}

        {/* sumber & frame (mode otomatis) */}
        {cover.mode === "auto" && (
        <div className="space-y-2 rounded-lg border border-white/10 bg-white/[0.03] p-2.5">
          <div className="text-[11px] font-bold uppercase tracking-wider text-gray-400">SUMBER VIDEO</div>
          <Select value={source?.id ?? ""} onValueChange={(v) => useEditor.getState().setCover({ frameAssetId: v, frameTime: 0 })}>
            <SelectTrigger className="h-8 border-white/10 bg-white/[0.04] text-xs">
              <SelectValue placeholder="Pilih video" />
            </SelectTrigger>
            <SelectContent className="border-white/10 bg-popover text-xs">
              {videos.map((v) => (
                <SelectItem key={v.id} value={v.id}>
                  {v.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {source && (
            <>
              <Slider
                value={[cover.frameTime]}
                min={0}
                max={Math.max(0.1, source.duration - 0.1)}
                step={0.1}
                onValueChange={([v]) => useEditor.getState().setCover({ frameTime: v })}
                className="py-1"
                aria-label="Pilih frame"
              />
              <div className="flex items-center justify-between text-[11px] text-gray-500">
                <span>Frame: {fmtTime(cover.frameTime, true)}</span>
                <Button size="sm" className="h-6 gap-1 bg-blue-500/15 px-2 text-[11px] text-blue-300 hover:bg-blue-500/25" disabled={busy === "ai"} onClick={() => void analyze()}>
                  <Sparkles className="h-3 w-3" /> {busy === "ai" ? "Menganalisis..." : "Pilih Frame Otomatis (AI)"}
                </Button>
              </div>
            </>
          )}
        </div>
        )}

        {/* v1.0.19: bingkai cover — klasik / modern / futuristik (transparan 75%) */}
        <div className="space-y-2 rounded-lg border border-white/10 bg-white/[0.03] p-2.5">
          <div className="flex items-center justify-between">
            <div className="text-[11px] font-bold uppercase tracking-wider text-gray-400">BINGKAI COVER</div>
            <span className="font-mono text-[10px] text-blue-300/80">transparan 75%</span>
          </div>
          <FramePicker value={cover.frameStyle ?? "none"} onChange={pickFrame} />
          <div className="text-[11px] leading-relaxed text-gray-500">
            {COVER_FRAMES.find((f) => f.id === (cover.frameStyle ?? "none"))?.desc}
          </div>
        </div>

        {/* pratinjau */}
        <div className="overflow-hidden rounded-lg border border-white/10 ">
          <canvas ref={previewRef} width={project.ratio === "9:16" ? 360 : 640} height={project.ratio === "9:16" ? 640 : 360} className="mx-auto block max-h-72 w-auto max-w-full" />
        </div>

        {/* durasi cover */}
        <div className="rounded-lg border border-white/10 bg-white/[0.03] p-2.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-bold uppercase tracking-wider text-gray-400">DURASI COVER SAAT EXPORT</span>
            <span className="font-mono text-blue-300">{cover.duration.toFixed(1)} dtk</span>
          </div>
          <Slider value={[cover.duration]} min={2} max={5} step={0.5} onValueChange={([v]) => useEditor.getState().setCover({ duration: v })} className="py-1" aria-label="Durasi cover" />
          <div className="text-[11px] text-gray-500">Cover tampil di depan setiap bagian hasil Export &amp; Split.</div>
        </div>

        {/* rekomendasi AI */}
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-blue-300">
            <Sparkles className="h-3.5 w-3.5" /> REKOMENDASI AI (dari 100 template)
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {recommended.map((t) => (
              <button
                key={t.id}
                onClick={() => applyTemplate(t)}
                className={`truncate rounded-md border px-2 py-1.5 text-left text-[11px] transition ${t.id === cover.templateId ? "border-blue-400 bg-blue-500/15 text-blue-100" : "border-white/10 bg-white/[0.03] text-gray-300 hover:border-blue-500/40"}`}
              >
                {t.name}
              </button>
            ))}
          </div>
        </div>

        {/* 100 template */}
        <div className="space-y-1.5">
          <button className="flex w-full items-center gap-1.5 rounded-md border border-white/10 bg-white/[0.03] px-2 py-1.5 text-xs font-bold uppercase tracking-wider text-gray-300 hover:border-white/20" onClick={() => setShowAll((v) => !v)}>
            <LayoutGrid className="h-3.5 w-3.5 text-blue-400" /> SEMUA TEMPLATE ({COVER_TEMPLATES.length}) {showAll ? "▲" : "▼"}
          </button>
          {showAll && (
            <div key={project.ratio} className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {COVER_TEMPLATES.map((t, i) => (
                <button
                  key={t.id}
                  onClick={() => applyTemplate(t)}
                  className={`overflow-hidden rounded-md border text-left transition hover:scale-[1.03] ${t.id === cover.templateId ? "border-blue-400 ring-1 ring-blue-300" : t.popular ? "border-amber-400/40" : "border-white/10"}`}
                  title={t.name}
                >
                  <canvas
                    ref={(el) => {
                      if (el) gridRef.current[i] = el;
                    }}
                    width={project.ratio === "9:16" ? 72 : 128}
                    height={project.ratio === "9:16" ? 128 : 72}
                    className="w-full"
                  />
                  <div className="flex items-center gap-1 bg-black/60 px-1 py-0.5">
                    {t.id === cover.templateId && <Check className="h-2.5 w-2.5 shrink-0 text-blue-300" />}
                    <span className="truncate text-[11px] text-gray-300">{t.name}</span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="flex shrink-0 gap-2">
        <Button className="h-9 flex-1 gap-1.5 bg-blue-600 text-xs font-bold hover:bg-blue-500" onClick={() => void saveCover()}>
          <Check className="h-4 w-4" /> Simpan Cover
        </Button>
        <Button variant="outline" className="h-9 flex-1 border-white/10 bg-white/5 text-xs" onClick={placeCover}>
          Ke Timeline
        </Button>
      </div>
    </div>
  );
}
