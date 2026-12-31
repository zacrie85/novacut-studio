"use client";
// v1.0.36: Kartu Kunci API Poster AI — pengguna menempel kunci API Z.ai miliknya
// (disimpan lokal di PC, tak dikirim ke mana pun selain api.z.ai).
// v1.0.38: PENYEDIA BISA DIPILIH — Z.ai (glm-image, per poster ±Rp250) ATAU
// Cloudflare Workers AI (GRATIS: 10.000 Neuron/hari ≈ 170 poster, tanpa kartu) +
// toggle kualitas HD/Hemat untuk jalur Z.ai. Semua kredensial hanya di PC lokal.
// v1.0.47: penyedia ke-3 Mage (mage.space) — gpt-image, ±9 Gems ≈ Rp145/gambar.
// v1.0.55: penyedia ke-4 MiniMax H3 (platform.minimax.io) — mesin "Minimax H3"
// yang sama dengan di mivo.com/generate/studio, via API resminya sendiri.
import { useEffect, useState } from "react";

// v1.2.29: penyedia ke-7 Pollinations.ai — v1.2.31 MODEL KLEIN (FLUX.2 Klein 4B,
// alias resmi klein) — kunci sk_ opsional dari enter.pollinations.ai;
// tanpa kunci pun jalan (anonim gratis) — kotak kunci ala kartu Z.ai sesuai gambar referensi pengguna.
type Provider = "zai" | "cloudflare" | "mage" | "minimax" | "pollinations" | "mivo" | "mageweb";
type Quality = "hd" | "standard";

export default function AIKeyCard() {
  const [mounted, setMounted] = useState(false);
  const [provider, setProvider] = useState<Provider>("zai");
  const [quality, setQuality] = useState<Quality>("hd");
  const [hasKey, setHasKey] = useState(false);
  const [hasCF, setHasCF] = useState(false);
  const [hasMage, setHasMage] = useState(false);
  const [hasMiniMax, setHasMiniMax] = useState(false);
  const [hasPlgn, setHasPlgn] = useState(false);
  const [val, setVal] = useState("");
  const [valPlgn, setValPlgn] = useState("");
  const [cfAcc, setCfAcc] = useState("");
  const [cfTok, setCfTok] = useState("");
  const [mageKey, setMageKey] = useState("");
  const [miniKey, setMiniKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    setMounted(true);
    void window.novacutAI?.getAIKeyStatus?.().then((s) => setHasKey(!!s?.hasKey));
    void window.novacutAI?.getCFKeyStatus?.().then((s) => setHasCF(!!s?.hasKey));
    void window.novacutAI?.getMageKeyStatus?.().then((s) => setHasMage(!!s?.hasKey));
    void window.novacutAI?.getMiniMaxKeyStatus?.().then((s) => setHasMiniMax(!!s?.hasKey));
    // v1.2.29: status kunci Pollinations ikut dimuat saat kartu siap
    void window.novacutAI?.getPollinationsKeyStatus?.().then((s) => setHasPlgn(!!s?.hasKey));
    void window.novacutAI?.getAIPrefs?.().then((p) => {
      if (p?.provider === "cloudflare") setProvider("cloudflare");
      if (p?.provider === "mage") setProvider("mage");
      if (p?.provider === "minimax") setProvider("minimax");
      // v1.0.61: pill Mivo kini dipulihkan saat app dibuka (dulu tidak ada di
      // sini → tampilan pil kembali ke Z.ai padahal jalur Mivo tersimpan)
      if (p?.provider === "mivo") setProvider("mivo");
      // v1.1.8: pill Mage Web (browser mage.space — Gems gratis) dipulihkan saat app dibuka
      if (p?.provider === "mageweb") setProvider("mageweb");
      // v1.2.29: pill Pollinations (Klein) dipulihkan saat app dibuka
      if (p?.provider === "pollinations") setProvider("pollinations");
      if (p?.quality === "standard") setQuality("standard");
    });
  }, []);

  // v1.0.60: model Mivo (film → FLUX Klein / musik → Minimax H3) + status langkah
  // otomasi yang di-push dari main process saat Studio Mivo dalam app berjalan
  const [mivoModel, setMivoModel] = useState<"film" | "musik">(() => {
    try {
      return localStorage.getItem("novacut.mivoModel") === "musik" ? "musik" : "film";
    } catch {
      return "film";
    }
  });
  const [statusMivo, setStatusMivo] = useState<string[]>([]);
  useEffect(() => {
    window.novacutAI?.onMivoStudioStatus?.((d) => {
      if (!d?.pesan) return;
      setStatusMivo((prev) => [`${d.ok ? "✓" : "⚠"} ${d.pesan}`, ...prev].slice(0, 6));
    });
  }, []);
  // v1.1.8: status langkah otomasi Mage Web yang di-push dari main process
  const [statusMageWeb, setStatusMageWeb] = useState<string[]>([]);
  useEffect(() => {
    window.novacutAI?.onMageWebStatus?.((d) => {
      if (!d?.pesan) return;
      setStatusMageWeb((prev) => [`${d.ok ? "✓" : "⚠"} ${d.pesan}`, ...prev].slice(0, 6));
    });
  }, []);

  if (!mounted || !window.novacutAI?.setAIKey) return null;

  const gantiProvider = (p: Provider) => {
    setProvider(p);
    setMsg(null);
    void window.novacutAI?.setAIPrefs?.({ provider: p });
  };
  const gantiKualitas = (q: Quality) => {
    setQuality(q);
    void window.novacutAI?.setAIPrefs?.({ quality: q });
    setMsg({ ok: true, text: q === "standard" ? "Kualitas Hemat aktif — poster digambar lebih cepat (±5-10 detik) via Z.ai." : "Kualitas HD aktif — poster paling detail (±20 detik) via Z.ai." });
  };
  const simpan = async () => {
    if (busy || !val.trim()) return;
    setBusy(true);
    setMsg(null);
    const r = await window.novacutAI?.setAIKey?.(val.trim());
    setBusy(false);
    if (r?.ok) {
      setHasKey(true);
      setVal("");
      setMsg({ ok: true, text: "Kunci Z.ai tersimpan di PC ini. Poster AI kini memakai GLM-Image (harga ±Rp250/poster)." });
    } else {
      setMsg({ ok: false, text: r?.error || "Gagal menyimpan kunci." });
    }
  };
  const tes = async () => {
    if (busy) return;
    setBusy(true);
    setMsg(null);
    const r = await window.novacutAI?.testAIKey?.();
    setBusy(false);
    setMsg(r?.ok ? { ok: true, text: "Koneksi Z.ai OK — kunci valid (tes pakai model gratis, tak makan saldo)." } : { ok: false, text: r?.error || "Koneksi gagal." });
  };
  const hapus = async () => {
    if (busy) return;
    setBusy(true);
    await window.novacutAI?.clearAIKey?.();
    setBusy(false);
    setHasKey(false);
    setMsg({ ok: true, text: "Kunci Z.ai dihapus." });
  };
  const simpanCF = async () => {
    if (busy || !cfAcc.trim() || !cfTok.trim()) return;
    setBusy(true);
    setMsg(null);
    const r = await window.novacutAI?.setCFKey?.(cfAcc.trim(), cfTok.trim());
    setBusy(false);
    if (r?.ok) {
      setHasCF(true);
      setCfAcc("");
      setCfTok("");
      setMsg({ ok: true, text: "Kredensial Cloudflare tersimpan di PC ini. Poster kini GRATIS (kuota 10.000 Neuron/hari ≈ 170 poster)." });
    } else {
      setMsg({ ok: false, text: r?.error || "Gagal menyimpan kredensial." });
    }
  };
  const tesCF = async () => {
    if (busy) return;
    setBusy(true);
    setMsg(null);
    const r = await window.novacutAI?.testCFKey?.();
    setBusy(false);
    setMsg(r?.ok ? { ok: true, text: "Koneksi Cloudflare OK — jalur poster GRATIS siap (tes tanpa memakai kuota)." } : { ok: false, text: r?.error || "Koneksi gagal." });
  };
  const hapusCF = async () => {
    if (busy) return;
    setBusy(true);
    await window.novacutAI?.clearCFKey?.();
    setBusy(false);
    setHasCF(false);
    setMsg({ ok: true, text: "Kredensial Cloudflare dihapus." });
  };
  // v1.0.47: Mage (mage.space) — kunci mage_sk_, per gambar ±9 Gems ≈ Rp145
  const simpanMage = async () => {
    if (busy || !mageKey.trim()) return;
    setBusy(true);
    setMsg(null);
    const r = await window.novacutAI?.setMageKey?.(mageKey.trim());
    setBusy(false);
    if (r?.ok) {
      setHasMage(true);
      setMageKey("");
      setMsg({ ok: true, text: "Kunci Mage tersimpan di PC ini. Poster via mage.space — coba otomatis model lama (±9 Gems), bila sudah dipensiunkan pakai flux2 (±40 Gems)." });
    } else {
      setMsg({ ok: false, text: r?.error || "Gagal menyimpan kunci." });
    }
  };
  const tesMage = async () => {
    if (busy) return;
    setBusy(true);
    setMsg(null);
    const r = await window.novacutAI?.testMageKey?.();
    setBusy(false);
    setMsg(r?.ok ? { ok: true, text: r?.gems != null ? `Koneksi Mage OK — kunci valid & API aktif (saldo ±${r.gems} Gems).` : "Koneksi Mage OK — kunci valid & API aktif (tes tanpa memakai Gems)." } : { ok: false, text: r?.error || "Koneksi gagal." });
  };
  const hapusMage = async () => {
    if (busy) return;
    setBusy(true);
    await window.novacutAI?.clearMageKey?.();
    setBusy(false);
    setHasMage(false);
    setMsg({ ok: true, text: "Kunci Mage dihapus." });
  };
  // v1.0.55: MiniMax H3 (platform.minimax.io) — mesin "Minimax H3" di mivo.com
  const simpanMiniMax = async () => {
    if (busy || !miniKey.trim()) return;
    setBusy(true);
    setMsg(null);
    const r = await window.novacutAI?.setMiniMaxKey?.(miniKey.trim());
    setBusy(false);
    if (r?.ok) {
      setHasMiniMax(true);
      setMiniKey("");
      setMsg({ ok: true, text: "Kunci MiniMax tersimpan di PC ini. Poster kini via MiniMax H3 — mesin yang sama dengan \"Minimax H3\" di mivo.com." });
    } else {
      setMsg({ ok: false, text: r?.error || "Gagal menyimpan kunci." });
    }
  };
  const tesMiniMax = async () => {
    if (busy) return;
    setBusy(true);
    setMsg(null);
    const r = await window.novacutAI?.testMiniMaxKey?.();
    setBusy(false);
    setMsg(r?.ok ? { ok: true, text: "Koneksi MiniMax OK — kunci valid (tes via daftar model, tanpa memakai kredit)." } : { ok: false, text: r?.error || "Koneksi gagal." });
  };
  const hapusMiniMax = async () => {
    if (busy) return;
    setBusy(true);
    await window.novacutAI?.clearMiniMaxKey?.();
    setBusy(false);
    setHasMiniMax(false);
    setMsg({ ok: true, text: "Kunci MiniMax dihapus." });
  };

  // v1.2.29: penyedia Pollinations.ai — v1.2.31 model Klein. Simpan/tes/hapus kunci sk_ lokal,
  // pola persis MiniMax. Tanpa kunci pun bisa — poster tetap dibuat anonim gratis.
  const simpanPlgn = async () => {
    if (busy || !valPlgn.trim()) return;
    setBusy(true);
    setMsg(null);
    const r = await window.novacutAI?.setPollinationsKey?.(valPlgn.trim());
    setBusy(false);
    if (r?.ok) {
      setHasPlgn(true);
      setValPlgn("");
      setMsg({ ok: true, text: "Kunci Pollinations tersimpan di PC ini — poster kini digambar model Klein (FLUX.2 Klein) dengan antrean prioritas." });
    } else {
      setMsg({ ok: false, text: r?.error || "Gagal menyimpan kunci." });
    }
  };
  const tesPlgn = async () => {
    if (busy) return;
    setBusy(true);
    setMsg(null);
    const r = await window.novacutAI?.testPollinationsKey?.();
    setBusy(false);
    setMsg(r?.ok ? { ok: true, text: "Koneksi pollinations.ai OK — siap menggambar poster (model Klein)." } : { ok: false, text: r?.error || "Koneksi gagal." });
  };
  const hapusPlgn = async () => {
    if (busy) return;
    setBusy(true);
    await window.novacutAI?.clearPollinationsKey?.();
    setBusy(false);
    setHasPlgn(false);
    setMsg({ ok: true, text: "Kunci Pollinations dihapus (poster tetap bisa dibuat lewat jalur anonim gratis)." });
  };

  const pill = (aktif: boolean) =>
    `rounded-md px-2 py-1 text-[11px] font-semibold transition ${aktif ? "border border-cyan-400/60 bg-cyan-500/15 text-cyan-100" : "border border-white/10 bg-white/[0.03] text-gray-400 hover:text-gray-200"}`;

  return (
    <div className="space-y-1.5 rounded-md border border-cyan-500/25 bg-cyan-500/[0.06] p-2">
      <div className="flex items-center justify-between gap-2">
        <div className="text-[11px] font-bold uppercase tracking-wider text-cyan-300/90">Mesin Poster AI</div>
        <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${provider === "cloudflare" ? (hasCF ? "bg-emerald-500/15 text-emerald-300" : "bg-amber-500/15 text-amber-300") : provider === "mage" ? (hasMage ? "bg-emerald-500/15 text-emerald-300" : "bg-white/10 text-gray-400") : provider === "minimax" ? (hasMiniMax ? "bg-emerald-500/15 text-emerald-300" : "bg-white/10 text-gray-400") : provider === "pollinations" ? (hasPlgn ? "bg-emerald-500/15 text-emerald-300" : "bg-amber-500/15 text-amber-300") : provider === "mivo" || provider === "mageweb" ? "bg-emerald-500/15 text-emerald-300" : hasKey ? "bg-emerald-500/15 text-emerald-300" : "bg-white/10 text-gray-400"}`}>
          {provider === "cloudflare" ? (hasCF ? "● CF siap (gratis)" : "○ CF belum diisi") : provider === "mage" ? (hasMage ? "● Mage siap (per gambar)" : "○ Mage belum ada kunci") : provider === "minimax" ? (hasMiniMax ? "● MiniMax siap (mesin Mivo)" : "○ MiniMax belum ada kunci") : provider === "pollinations" ? (hasPlgn ? "● Pollinations siap (Klein)" : "○ Pollinations anonim (GRATIS)") : provider === "mivo" ? "● Jembatan Mivo siap (QRIS)" : provider === "mageweb" ? "● Mage Web siap (browser)" : hasKey ? "● Kunci Z.ai aktif" : "○ Z.ai belum ada kunci"}
        </span>
      </div>

      <div className="flex flex-wrap gap-1.5">
        <button onClick={() => gantiProvider("zai")} className={pill(provider === "zai")}>Z.ai (±Rp250/poster)</button>
        <button onClick={() => gantiProvider("cloudflare")} className={pill(provider === "cloudflare")}>Cloudflare (GRATIS)</button>
        <button onClick={() => gantiProvider("mage")} className={pill(provider === "mage")}>Mage (mage.space)</button>
        <button onClick={() => gantiProvider("mageweb")} className={pill(provider === "mageweb")}>Mage Web (browser · Gems gratis)</button>
        <button onClick={() => gantiProvider("minimax")} className={pill(provider === "minimax")}>MiniMax H3 (mesin Mivo)</button>
        <button onClick={() => gantiProvider("mivo")} className={pill(provider === "mivo")}>Mivo (QRIS · semi-otomatis)</button>
        <button onClick={() => gantiProvider("pollinations")} className={pill(provider === "pollinations")}>Pollinations (Klein)</button>
      </div>

      {/* v1.2.29: penyedia ke-7 Pollinations.ai — v1.2.31 model Klein (FLUX.2 Klein 4B), kotak kunci ala kartu
          Z.ai sesuai gambar referensi pengguna (label → input + Simpan → Buka API
          Keys ↗ + Tes Koneksi). Tanpa kunci pun bisa: anonim gratis. */}
      {provider === "pollinations" ? (
        hasPlgn ? (
          <>
            <div className="text-[10px] leading-relaxed text-gray-500">
              Poster via <b className="text-lime-300/90">pollinations.ai — model Klein (FLUX.2 Klein)</b> (kunci aktif, antrean prioritas). Kunci tersimpan lokal di PC ini, tak dikirim ke mana pun selain pollinations.ai.
            </div>
            <div className="flex gap-1.5">
              <button onClick={tesPlgn} disabled={busy} className="rounded-md border border-lime-500/40 bg-lime-500/10 px-2 py-1 text-[11px] font-medium text-lime-100 transition hover:border-lime-400 disabled:opacity-50">
                {busy ? "Menguji…" : "Tes Koneksi"}
              </button>
              <button onClick={hapusPlgn} disabled={busy} className="rounded-md border border-white/10 bg-white/[0.03] px-2 py-1 text-[11px] font-medium text-gray-300 transition hover:border-red-500/40 disabled:opacity-50">
                Hapus Kunci
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="text-[10px] leading-relaxed text-gray-500">
              <b className="text-lime-300/90">Model Klein (FLUX.2 Klein) via pollinations.ai</b> — TANPA kunci pun bisa (anonim gratis, ±1 gambar/45 detik); dengan kunci: antrean prioritas. Ikuti 4 langkah:
              <br /><b>1.</b> Buka <b>enter.pollinations.ai</b> → daftar/masuk akun (bisa Google; gratis).
              <br /><b>2.</b> Halaman <b>Keys</b> → buat kunci baru → salin (awalan sk_…, hanya tampil sekali!).
              <br /><b>3.</b> Ingin gratisan saja? Lewati langkah 1-2 — tanpa kunci poster tetap dibuat (mode anonim).
              <br /><b>4.</b> Tempel kunci di bawah → Simpan → Tes Koneksi → klik 🎨 Buat Ulang Poster.
            </div>
            <div className="flex gap-1.5">
              <input
                type="password"
                value={valPlgn}
                onChange={(e) => setValPlgn(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && void simpanPlgn()}
                placeholder="Tempel kunci API Pollinations (sk_xxx…)"
                className="min-w-0 flex-1 rounded-md border border-white/10 bg-white/[0.04] px-2 py-1 text-[11px] text-gray-200 placeholder:text-gray-600 focus:border-lime-500/50 focus:outline-none"
                aria-label="Kunci API Pollinations"
              />
              <button onClick={() => void simpanPlgn()} disabled={busy || !valPlgn.trim()} className="rounded-md border border-lime-500/40 bg-lime-500/15 px-2 py-1 text-[11px] font-semibold text-lime-100 transition hover:border-lime-400 disabled:opacity-50">
                Simpan
              </button>
            </div>
            <div className="flex gap-1.5">
              <button
                onClick={() => void window.novacutAI?.openPollinationsKeys?.()}
                className="rounded-md border border-lime-500/40 bg-lime-500/10 px-2 py-1 text-[10px] font-semibold text-lime-100 transition hover:border-lime-400"
              >
                🔑 Buka pollinations.ai → API Keys ↗
              </button>
              <button onClick={tesPlgn} disabled={busy} className="rounded-md border border-white/10 bg-white/[0.03] px-2 py-1 text-[10px] font-semibold text-gray-300 transition hover:border-white/25 disabled:opacity-50">
                {busy ? "Menguji…" : "Tes Koneksi"}
              </button>
            </div>
          </>
        )
      ) : provider === "zai" ? (
        hasKey ? (
          <>
            <div className="text-[10px] leading-relaxed text-gray-500">
              Poster digambar <b className="text-cyan-300/90">AI publik GLM-Image via Z.ai</b> — adegan videomu dibaca AI lalu dilukis ulang jadi poster sinematik. Kualitas:
            </div>
            <div className="flex gap-1.5">
              <button onClick={() => gantiKualitas("hd")} className={pill(quality === "hd")}>HD (terbaik, ±20 dtk)</button>
              <button onClick={() => gantiKualitas("standard")} className={pill(quality === "standard")}>Hemat (cepat, 5-10 dtk)</button>
            </div>
            <div className="flex gap-1.5">
              <button onClick={tes} disabled={busy} className="rounded-md border border-cyan-500/40 bg-cyan-500/10 px-2 py-1 text-[11px] font-medium text-cyan-100 transition hover:border-cyan-400 disabled:opacity-50">
                {busy ? "Menguji…" : "Tes Koneksi"}
              </button>
              <button onClick={hapus} disabled={busy} className="rounded-md border border-white/10 bg-white/[0.03] px-2 py-1 text-[11px] font-medium text-gray-300 transition hover:border-red-500/40 disabled:opacity-50">
                Hapus Kunci
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="text-[10px] leading-relaxed text-gray-500">
              <b className="text-cyan-300/90">Bayar per pakai — ±Rp250/poster</b> (tanpa langganan; vision pembaca adegan GRATIS). Ikuti 4 langkah:
              <br /><b>1.</b> Buka <b>z.ai</b> → daftar/masuk akun (cukup email; kartu tidak wajib).
              <br /><b>2.</b> Klik ikon akun kanan-atas → <b>API Keys</b> → <b>Create API Key</b> → pilih <b>Standard API Key</b> → salin (hanya tampil sekali!).
              <br /><b>3.</b> Bila kredit belum ada: halaman <b>Billing</b> di z.ai → isi saldo (±Rp250 ≈ 1 poster; pembaca adegan gratis).
              <br /><b>4.</b> Tempel kunci di bawah → Simpan → Tes Koneksi → klik 🎨 Buat Ulang Poster.
            </div>
            <div className="flex gap-1.5">
              <input
                type="password"
                value={val}
                onChange={(e) => setVal(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && void simpan()}
                placeholder="Tempel kunci API Z.ai (xxxx…)"
                className="min-w-0 flex-1 rounded-md border border-white/10 bg-white/[0.04] px-2 py-1 text-[11px] text-gray-200 placeholder:text-gray-600 focus:border-cyan-500/50 focus:outline-none"
                aria-label="Kunci API Z.ai"
              />
              <button onClick={() => void simpan()} disabled={busy || !val.trim()} className="rounded-md border border-cyan-500/40 bg-cyan-500/15 px-2 py-1 text-[11px] font-semibold text-cyan-100 transition hover:border-cyan-400 disabled:opacity-50">
                Simpan
              </button>
            </div>
            <div className="flex gap-1.5">
              <button
                onClick={() => void window.novacutAI?.openAIKeyPage?.()}
                className="rounded-md border border-cyan-500/40 bg-cyan-500/10 px-2 py-1 text-[10px] font-semibold text-cyan-100 transition hover:border-cyan-400"
              >
                🔑 Buka z.ai → API Keys ↗
              </button>
              <button onClick={tes} disabled={busy} className="rounded-md border border-white/10 bg-white/[0.03] px-2 py-1 text-[10px] font-semibold text-gray-300 transition hover:border-white/25 disabled:opacity-50">
                {busy ? "Menguji…" : "Tes Koneksi"}
              </button>
            </div>
          </>
        )
      ) : provider === "mage" ? (
        !window.novacutAI?.setMageKey ? (
          <div className="text-[10px] leading-relaxed text-amber-300/80">
            Jalur Mage tersedia di NOVACUT Studio v1.0.47+ — update aplikasimu.
          </div>
        ) : hasMage ? (
          <>
            <div className="text-[10px] leading-relaxed text-gray-500">
              Poster via <b className="text-fuchsia-300/90">mage.space</b> — frame videomu dikirim utuh (img2img), teks tetap ditulis aplikasi. Coba otomatis: <b>gpt-image-2.5-flare (±9 Gems)</b> → bila model sudah dipensiunkan Mage, <b>flux2 (±40 Gems)</b>; generasi gagal dikembalikan otomatis. PENTING: bonus Gems pendaftaran hanya berlaku di aplikasi web Mage — <b>API butuh 1 pembayaran</b> (Gem pack/plan) sekali saja.
            </div>
            <div className="flex gap-1.5">
              <button onClick={tesMage} disabled={busy} className="rounded-md border border-fuchsia-500/40 bg-fuchsia-500/10 px-2 py-1 text-[11px] font-medium text-fuchsia-100 transition hover:border-fuchsia-400 disabled:opacity-50">
                {busy ? "Menguji…" : "Tes Koneksi"}
              </button>
              <button onClick={hapusMage} disabled={busy} className="rounded-md border border-white/10 bg-white/[0.03] px-2 py-1 text-[11px] font-medium text-gray-300 transition hover:border-red-500/40 disabled:opacity-50">
                Hapus Kunci
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="text-[10px] leading-relaxed text-gray-500">
              <b className="text-fuchsia-300/90">Bayar per gambar ±9 Gems ≈ Rp145</b> (1.000 Gems = $1 di paket standar; akun butuh 1 pembayaran pertama apa pun). Ikuti 4 langkah:
              <br /><b>1.</b> Buka <b>mage.space</b> → daftar/masuk akun.
              <br /><b>2.</b> Beli <b>Gem pack</b> (mis. $1 = 1.000 Gems ≈ ±110 gambar) — signup bonus Gems hanya berlaku di aplikasi Mage, bukan API.
              <br /><b>3.</b> Buka <b>API → API Keys</b> → <b>Create API Key</b> → salin kunci <b>mage_sk_…</b> (hanya tampil sekali!).
              <br /><b>4.</b> Tempel di bawah → Simpan → Tes Koneksi → klik 🎨 Buat Ulang Poster.
            </div>
            <div className="flex gap-1.5">
              <input
                type="password"
                value={mageKey}
                onChange={(e) => setMageKey(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && void simpanMage()}
                placeholder="Tempel kunci Mage (mage_sk_…)"
                className="min-w-0 flex-1 rounded-md border border-white/10 bg-white/[0.04] px-2 py-1 text-[11px] text-gray-200 placeholder:text-gray-600 focus:border-fuchsia-500/50 focus:outline-none"
                aria-label="Kunci API Mage"
              />
              <button onClick={() => void simpanMage()} disabled={busy || !mageKey.trim()} className="rounded-md border border-fuchsia-500/40 bg-fuchsia-500/15 px-2 py-1 text-[11px] font-semibold text-fuchsia-100 transition hover:border-fuchsia-400 disabled:opacity-50">
                Simpan
              </button>
            </div>
            <button
              onClick={() => void window.novacutAI?.openMageAPI?.()}
              className="rounded-md border border-fuchsia-500/40 bg-fuchsia-500/10 px-2 py-1 text-[10px] font-semibold text-fuchsia-100 transition hover:border-fuchsia-400"
            >
              🔑 Buka mage.space → API Keys ↗
            </button>
          </>
        )
      ) : provider === "minimax" ? (
        !window.novacutAI?.setMiniMaxKey ? (
          <div className="text-[10px] leading-relaxed text-amber-300/80">
            Jalur MiniMax tersedia di NOVACUT Studio v1.0.55+ — update aplikasimu.
          </div>
        ) : hasMiniMax ? (
          <>
            <div className="text-[10px] leading-relaxed text-gray-500">
              Poster via <b className="text-orange-300/90">MiniMax H3 — mesin yang SAMA dengan &quot;Minimax H3&quot; di mivo.com</b>, lewat API resmi platform.minimax.io. Frame videomu dikirim sebagai referensi (img2img, seperti &quot;Add reference images&quot; di Mivo), prompt rewrite otomatis, teks tetap ditulis aplikasi. Bayar per token — perkiraan ±Rp100-500/poster 1K (cek tagihan di dashboard).
            </div>
            <div className="flex gap-1.5">
              <button onClick={tesMiniMax} disabled={busy} className="rounded-md border border-orange-500/40 bg-orange-500/10 px-2 py-1 text-[11px] font-medium text-orange-100 transition hover:border-orange-400 disabled:opacity-50">
                {busy ? "Menguji…" : "Tes Koneksi"}
              </button>
              <button onClick={hapusMiniMax} disabled={busy} className="rounded-md border border-white/10 bg-white/[0.03] px-2 py-1 text-[11px] font-medium text-gray-300 transition hover:border-red-500/40 disabled:opacity-50">
                Hapus Kunci
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="text-[10px] leading-relaxed text-gray-500">
              <b className="text-orange-300/90">Mesin &quot;Minimax H3&quot; dari mivo.com, via API resminya</b> — prompt rewrite otomatis (sama dgn di Mivo), referensi hingga 16 gambar, hasil 1K-4K. Ikuti 4 langkah:
              <br /><b>1.</b> Buka <b>platform.minimax.io</b> → daftar/masuk (Google atau email).
              <br /><b>2.</b> Menu <b>Billing/Top-up</b> → isi kredit (kartu internasional; QRIS hanya untuk top-up di web Mivo).
              <br /><b>3.</b> Halaman <b>API Keys</b> → <b>Create new key</b> → salin (hanya tampil sekali!).
              <br /><b>4.</b> Tempel di bawah → Simpan → Tes Koneksi → klik 🎨 Buat Ulang Poster.
            </div>
            <div className="flex gap-1.5">
              <input
                type="password"
                value={miniKey}
                onChange={(e) => setMiniKey(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && void simpanMiniMax()}
                placeholder="Tempel kunci API MiniMax (…)"
                className="min-w-0 flex-1 rounded-md border border-white/10 bg-white/[0.04] px-2 py-1 text-[11px] text-gray-200 placeholder:text-gray-600 focus:border-orange-500/50 focus:outline-none"
                aria-label="Kunci API MiniMax"
              />
              <button onClick={() => void simpanMiniMax()} disabled={busy || !miniKey.trim()} className="rounded-md border border-orange-500/40 bg-orange-500/15 px-2 py-1 text-[11px] font-semibold text-orange-100 transition hover:border-orange-400 disabled:opacity-50">
                Simpan
              </button>
            </div>
            <button
              onClick={() => void window.novacutAI?.openMiniMaxAPI?.()}
              className="rounded-md border border-orange-500/40 bg-orange-500/10 px-2 py-1 text-[10px] font-semibold text-orange-100 transition hover:border-orange-400"
            >
              🔑 Buka platform.minimax.io → API Keys ↗
            </button>
          </>
        )
      ) : provider === "mivo" ? (
        !window.novacutAI?.mivoBridgeStart ? (
          <div className="text-[10px] leading-relaxed text-amber-300/80">
            Jalur Mivo tersedia di NOVACUT Studio v1.0.56+ — update aplikasimu.
          </div>
        ) : (
          <>
            <div className="text-[10px] leading-relaxed text-gray-500">
              <b className="text-lime-300/90">Tetap pakai kredit Mivo (top-up QRIS), tanpa kunci API</b> — kini dengan <b className="text-lime-300/90">STUDIO MIVO DALAM APP</b> (login tersimpan, cukup sekali) + otomasi:
              <br /><b>1.</b> Pilih model di bawah (🎬 Film → FLUX Klein / 🎵 Musik → Minimax H3), login sekali di jendela Studio.
              <br /><b>2.</b> Klik 🎨 <b>Buat Ulang Poster</b> → app otomatis: buka studio, pilih model, isi prompt, unggah <b>REFERENSI-frame.png</b>, klik Generate — langkah yang gagal dilanjutkan manual (prompt di clipboard, frame di folder <b>NOVACUT-Mivo</b>).
              <br /><b>3.</b> App memanen hasil otomatis (dari halaman ATAU folder) ±3 dtk → langsung jadi cover (tunggu maks 12 menit) → <b>Studio Mivo ditutup otomatis</b>.
              <br /><b>4.</b> <b>Banyak video sekaligus? BERURUTAN satu per satu</b> — video 1 tuntas (poster → export & split) → <b>jeda 3 dtk</b> → folder NOVACUT-Mivo dibersihkan → <b>browser Mivo dibuka BARU</b> → frame video 2 → poster baru → dst. Poster lama tak mungkin terpakai ulang: <b>sidik piksel</b> tiap poster tercatat (bukan cuma URL).
              <br /><b>5.</b> <b>Thumbnail DI DALAM video (tanpa file terpisah)</b> — video tiap bagian diawali <b>±1 detik THUMBNAIL</b> (poster/cover + tulisan <b>part/episode BESAR ber-frame</b>) → lalu <b>cover</b> 2-5 dtk → baru isi video. v1.0.71: file <b>-thumb.jpg</b> tidak lagi ditulis di folder hasil split — folder beres, thumbnail cukup hidup di dalam video.
              <br /><b>2b.</b> <b>Studio Mivo TIDAK dibuka saat memilih gaya poster</b> (Hollywood/komik/dll) — contoh cover digambar <b>lokal</b> dulu; Mivo baru dibuka saat <b>Export &amp; Split diklik</b> atau tombol <b>Buat Ulang Poster</b> ditekan.
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] font-semibold text-gray-400">Model Mivo:</span>
              {([["film", "🎬 Film → FLUX Klein"], ["musik", "🎵 Musik → Minimax H3"]] as const).map(([v, l]) => (
                <button
                  key={v}
                  onClick={() => {
                    setMivoModel(v);
                    try {
                      localStorage.setItem("novacut.mivoModel", v);
                    } catch {}
                  }}
                  className={mivoModel === v ? "rounded-md border border-lime-400/70 bg-lime-500/20 px-2 py-1 text-[10px] font-semibold text-lime-200" : "rounded-md border border-white/10 bg-white/[0.04] px-2 py-1 text-[10px] font-semibold text-gray-400 hover:border-lime-500/40"}
                >
                  {l}
                </button>
              ))}
              <span className="text-[10px] text-gray-500">v1.0.74: angka 1 HANYA di kartu model pilihanmu (Minimax H3 utk musik / FLUX 3 Klein utk film) — SEMUA kartu model lain di-nol-kan otomatis (dulu FLUX ikut aktif → 2 gambar dobel tagihan). Bila ada kartu tak bisa diatur: Generate DILEWATI — atur angkanya manual lalu klik Generate, hasil tetap dipanen otomatis.</span>
            </div>
            <div className="flex flex-wrap gap-x-3 gap-y-1">
              <button
                onClick={() => void window.novacutAI?.mivoStudioOpen?.(mivoModel)}
                className="rounded-md border border-lime-500/50 bg-lime-500/15 px-2 py-1 text-[10px] font-semibold text-lime-100 transition hover:border-lime-400"
              >
                🌐 Studio Mivo dalam app (login tersimpan)
              </button>
              <button
                onClick={() => {
                  if (!window.novacutAI?.clearMivoSession) return;
                  if (!confirm("Lepas tautan akun Mivo?\n\nSesi login Studio Mivo dalam app dibersihkan: akun Google/email yang sekarang tertaut DILEPAS. Setelah ini buka lagi 🌐 Studio Mivo dalam app lalu login dengan akun BARU — login baru tersimpan otomatis seperti sebelumnya.\n\nLanjutkan?")) return;
                  void window.novacutAI.clearMivoSession().then((r) => {
                    if (r && !r.ok) setStatusMivo((prev) => [`⚠ Gagal membersihkan sesi: ${r.error || "tak diketahui"}`, ...prev].slice(0, 6));
                  });
                }}
                className="rounded-md border border-amber-500/50 bg-amber-500/15 px-2 py-1 text-[10px] font-semibold text-amber-100 transition hover:border-amber-400"
              >
                🔑 Lepas tautan akun (bersihkan sesi login)
              </button>
              <button
                onClick={() => void window.novacutAI?.openMivoFolder?.()}
                className="rounded-md border border-lime-500/40 bg-lime-500/10 px-2 py-1 text-[10px] font-semibold text-lime-100 transition hover:border-lime-400"
              >
                📁 Buka folder NOVACUT-Mivo
              </button>
              <button
                onClick={() => void window.novacutAI?.openMivoStudio?.()}
                className="rounded-md border border-lime-500/40 bg-lime-500/10 px-2 py-1 text-[10px] font-semibold text-lime-100 transition hover:border-lime-400"
              >
                🌐 Buka mivo.com ↗ (browser luar)
              </button>
            </div>
            {statusMivo.length > 0 && (
              <div className="rounded-md border border-white/10 bg-white/[0.03] px-2 py-1.5 text-[10px] leading-relaxed text-gray-300">
                {statusMivo.map((s, i) => (
                  <div key={i}>{s}</div>
                ))}
              </div>
            )}
          </>
        )
      ) : provider === "mageweb" ? (
        !window.novacutAI?.mageWebStart ? (
          <div className="text-[10px] leading-relaxed text-amber-300/80">
            Jalur Mage Web tersedia di NOVACUT Studio v1.1.8+ — update aplikasimu.
          </div>
        ) : (
          <>
            <div className="text-[10px] leading-relaxed text-gray-500">
              <b className="text-fuchsia-300/90">mage.space via browser dalam app — Gems gratis pendaftaran BERLAKU di sini (web), TANPA kunci API</b> (API Mage butuh pembayaran — v1.1.7). Cara kerja persis seperti Mivo:
              <br /><b>1.</b> Klik 🌐 <b>Buka Browser Mage</b> → login sekali (login &amp; Gems tersimpan otomatis).
              <br /><b>2.</b> Klik 🎨 <b>Buat Ulang Poster</b> → app otomatis: buka mage.space, unggah <b>REFERENSI-frame.png</b> (folder <b>NOVACUT-Mage</b>), isi prompt, klik Generate — langkah yang gagal dilanjutkan manual (prompt di clipboard).
              <br /><b>3.</b> Hasil dipanen otomatis (dari halaman ATAU klik Download di browser Mage → langsung masuk folder) → jadi cover (tunggu maks 12 menit) → browser ditutup otomatis.
              <br /><b>4.</b> Banyak video? BERURUTAN satu per satu — folder dibersihkan + browser baru tiap giliran; <b>sidik piksel</b> anti poster tertukar.
              <br /><b>5.</b> Poster via API (Mage API/Z.ai/Cloudflare/MiniMax) tetap tersedia bila akunmu sudah punya pembayaran API.
            </div>
            <div className="flex flex-wrap gap-x-3 gap-y-1">
              <button
                onClick={() => void window.novacutAI?.mageWebOpen?.()}
                className="rounded-md border border-fuchsia-500/50 bg-fuchsia-500/15 px-2 py-1 text-[10px] font-semibold text-fuchsia-100 transition hover:border-fuchsia-400"
              >
                🌐 Buka Browser Mage (login tersimpan)
              </button>
              <button
                onClick={() => void window.novacutAI?.openMageFolder?.()}
                className="rounded-md border border-fuchsia-500/40 bg-fuchsia-500/10 px-2 py-1 text-[10px] font-semibold text-fuchsia-100 transition hover:border-fuchsia-400"
              >
                📁 Buka folder NOVACUT-Mage
              </button>
            </div>
            {statusMageWeb.length > 0 && (
              <div className="rounded-md border border-white/10 bg-white/[0.03] px-2 py-1.5 text-[10px] leading-relaxed text-gray-300">
                {statusMageWeb.map((s, i) => (
                  <div key={i}>{s}</div>
                ))}
              </div>
            )}
          </>
        )
      ) : !window.novacutAI?.setCFKey ? (
        <div className="text-[10px] leading-relaxed text-amber-300/80">
          Jalur Cloudflare tersedia di NOVACUT Studio v1.0.38+ — update aplikasimu.
        </div>
      ) : hasCF ? (
        <>
          <div className="text-[10px] leading-relaxed text-gray-500">
            Poster dibuat dari <b className="text-emerald-300/90">FRAME videomu yang dikirim utuh ke Cloudflare</b> (FLUX.2 Klein, mode editing — wajah & adegan terjaga); kuota edit habis → otomatis FLUX.1 schnell. Kuota 10.000 Neuron/hari ≈ 80-170 poster, reset jam 07.00 WIB. Tanpa kartu, tanpa tagihan.
          </div>
          <div className="flex gap-1.5">
            <button onClick={tesCF} disabled={busy} className="rounded-md border border-emerald-500/40 bg-emerald-500/10 px-2 py-1 text-[11px] font-medium text-emerald-100 transition hover:border-emerald-400 disabled:opacity-50">
              {busy ? "Menguji…" : "Tes Koneksi"}
            </button>
            <button onClick={hapusCF} disabled={busy} className="rounded-md border border-white/10 bg-white/[0.03] px-2 py-1 text-[11px] font-medium text-gray-300 transition hover:border-red-500/40 disabled:opacity-50">
              Hapus Kredensial
            </button>
          </div>
        </>
      ) : (
        <>
          <div className="text-[10px] leading-relaxed text-gray-500">
            <b className="text-emerald-300/90">100% GRATIS & tanpa kartu</b> — kuota 10.000 Neuron/hari (±80-170 poster), reset jam 07.00 WIB. Ikuti 4 langkah:
            <br /><b>1.</b> Daftar akun gratis di dash.cloudflare.com (cukup email & password).
            <br /><b>2.</b> Di beranda dash, salin <b>Account ID</b> (kotak di sisi kanan halaman) → tempel di bawah.
            <br /><b>3.</b> Klik ikon profil kanan-atas → <b>My Profile → API Tokens → Create Token</b> → Create Custom Token → nama bebas (mis. &quot;NOVACUT&quot;) → Permissions: <b>Account · Workers AI · Run</b> → Continue → Create Token → salin token (hanya tampil sekali!).
            <br /><b>4.</b> Tempel keduanya di sini → Simpan → Tes Koneksi → klik 🎨 Buat Ulang Poster.
          </div>
          <input
            value={cfAcc}
            onChange={(e) => setCfAcc(e.target.value)}
            placeholder="Account ID (32 huruf hex)"
            className="w-full rounded-md border border-white/10 bg-white/[0.04] px-2 py-1 text-[11px] text-gray-200 placeholder:text-gray-600 focus:border-emerald-500/50 focus:outline-none"
            aria-label="Account ID Cloudflare"
          />
          <div className="flex gap-1.5">
            <input
              type="password"
              value={cfTok}
              onChange={(e) => setCfTok(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && void simpanCF()}
              placeholder="API Token (izin Workers AI: Run)"
              className="min-w-0 flex-1 rounded-md border border-white/10 bg-white/[0.04] px-2 py-1 text-[11px] text-gray-200 placeholder:text-gray-600 focus:border-emerald-500/50 focus:outline-none"
              aria-label="API Token Cloudflare"
            />
            <button onClick={() => void simpanCF()} disabled={busy || !cfAcc.trim() || !cfTok.trim()} className="rounded-md border border-emerald-500/40 bg-emerald-500/15 px-2 py-1 text-[11px] font-semibold text-emerald-100 transition hover:border-emerald-400 disabled:opacity-50">
              Simpan
            </button>
          </div>
          <div className="flex flex-wrap gap-x-3 gap-y-1">
            <button
              onClick={() => void window.novacutAI?.openCFHome?.()}
              className="text-[10px] text-emerald-400/90 underline transition hover:text-emerald-300"
            >
              Buka dash.cloudflare.com (langkah 1-2) ↗
            </button>
            <button
              onClick={() => void window.novacutAI?.openCFDash?.()}
              className="text-[10px] text-emerald-400/90 underline transition hover:text-emerald-300"
            >
              Buka halaman API Tokens (langkah 3) ↗
            </button>
          </div>
        </>
      )}

      {msg && <div className={`text-[10px] leading-relaxed ${msg.ok ? "text-emerald-400/90" : "text-red-400/90"}`}>{msg.text}</div>}
    </div>
  );
}
