# -*- coding: utf-8 -*-
# v1.2.10 — dari screenshot pengguna: Mage BERHASIL generate poster BENAR
# (v1.2.9 sukses — gambar referensi masuk!), tapi aplikasi jatuh ke
# "Frame klasik (AI gagal)" — Generate TIDAK menyala → tidak ada hasil → panen
# kosong → fallback lokal. PERBAIKAN: (1) klik NYATA CDP pada tombol Generate +
# verifikasi submit (komposer kosong / tombol hilang / hasil baru muncul — bukan
# teks tombol berubah) + klik konfirmasi popup Gems dalam dialog; (2) o.selesai
# HANYA bila Generate terverifikasi → otomasi mencoba ulang otomatis; (3)
# percobaan lanjutan: thumbnail referensi sudah ada → TIDAK dikirim ulang (anti
# duplikat); (4) panen MENGECUALIKAN img di dalam komposer (thumbnail referensi
# tak boleh dipanen sebagai hasil).
import io

p = "/home/z/my-project/electron/main.cjs"
s = io.open(p, encoding="utf-8").read()

# 1) skrip baru: koordinat tombol Generate + deteksi thumbnail sudah ada
lama = "  const jalankanOtomasiMage = async () => {"
baru = '''  // v1.2.10: KOORDINAT tombol Generate utk klik NYATA CDP + status disabled
  const skripKotakGenerate = `(async () => {
    ${dasarMage}
    const ks = kandidat();
    const tb = ks[0] ? kirimDalam(ks[0])[0] || null : null;
    if (!tb) return "{}";
    const r = tb.getBoundingClientRect();
    return JSON.stringify({ x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2), mati: !!(tb.disabled || tb.getAttribute("aria-disabled") === "true") });
  })()`;
  // v1.2.10: bila thumbnail referensi SUDAH ada di komposer (percobaan lanjutan
  // setelah Generate gagal terverifikasi) — gambar TIDAK dikirim ulang
  const skripSudahAdaGambar = `(async () => {
    ${dasarMage}
    return imgKomposer().length > 0;
  })()`;
  const jalankanOtomasiMage = async () => {'''
assert s.count(lama) == 1, "anchor skrip baru"
s = s.replace(lama, baru)

# 2) skripGenerateMage dirombak: verifikasi SUBMIT + konfirmasi dialog
lama = '''  const skripGenerateMage = `(async () => {
    ${dasarMage}
    const res = { generate: false, catatan: [] };
    try {
      const ks = kandidat();
      const tb = ks[0] ? kirimDalam(ks[0])[0] || null : null;
      if (tb) {
        try { tb.scrollIntoView({ behavior: "smooth", block: "center" }); } catch {}
        await sleep(700);
        const id0 = (tb.textContent || "").trim() + "|" + (tb.getAttribute("aria-label") || "");
        for (let i = 0; i < 3 && !res.generate; i++) {
          klikNyata(tb);
          await sleep(1500);
          const el2 = kirimDalam(ks[0])[0];
          const id2 = el2 ? (el2.textContent || "").trim() + "|" + (el2.getAttribute("aria-label") || "") : "";
          if (!el2 || el2.disabled || id2 !== id0) res.generate = true;
        }
      } else res.catatan.push("tombol kirim/generate tidak ketemu — klik manual");
    } catch (e) { res.catatan.push("generate: " + e.message); }
    try { window.__ncPanenT = Date.now(); } catch (e) {}
    return res;
  })()`;'''
baru = '''  // v1.2.10: Generate + VERIFIKASI SUBMIT — klik lama tak terverifikasi: teks
  // tombol "Generate" tak berubah setelah submit → dianggap gagal; bila popup
  // Gems/konfirmasi muncul, tombol di dalamnya tak pernah diklik → generasi
  // tak pernah jalan (laporan pengguna: app jatuh ke "Frame klasik (AI gagal)").
  // Verifikasi baru = prompt KOSONG (komposer dibersihkan saat kirim) / tombol
  // generate hilang / gambar hasil BARU muncul di luar komposer.
  const skripGenerateMage = `(async () => {
    ${dasarMage}
    const res = { generate: false, kosong: false, konfirmasi: false, catatan: [] };
    const teksK = () => { const ks = kandidat(); return ks[0] ? String(ks[0].tagName === "TEXTAREA" || ks[0].tagName === "INPUT" ? ks[0].value : ks[0].textContent || "") : ""; };
    const hasilLuar = () => {
      const kot = kotKomposer();
      return [...document.querySelectorAll("img")].filter((im) => im.naturalWidth >= 512 && /^https?:/i.test(im.src) && (!kot || !kot.contains(im))).length;
    };
    const dasarHasil = hasilLuar();
    for (let coba = 0; coba < 3 && !res.generate; coba++) {
      const ks = kandidat();
      if (!ks.length) { res.catatan.push("komposer hilang"); break; }
      const tb = kirimDalam(ks[0])[0] || null;
      if (!tb) { res.catatan.push("tombol generate tidak ketemu (coba " + (coba + 1) + ")"); await sleep(2500); continue; }
      if (tb.disabled || tb.getAttribute("aria-disabled") === "true") res.catatan.push("tombol masih disabled — unggahan/preview belum siap (coba " + (coba + 1) + ")");
      klikNyata(tb);
      await sleep(2000);
      // popup/modal konfirmasi (Gems dsb.) — klik tombol konfirmasi DI DALAM
      // dialog yang tampak (bukan tombol nav halaman)
      try {
        const dlg = [...document.querySelectorAll('[role="dialog"],[role="alertdialog"],[class*="modal"],[class*="popup"],[class*="dialog"],[class*="overlay"]')].filter((d) => tampil(d))[0];
        const km = dlg ? [...dlg.querySelectorAll('button,[role="button"]')].filter((b) => tampil(b) && /^(confirm|lanjut|continue|yes|ya|ok|oke|generate|create|run|submit|buat)\\b/i.test((b.textContent || "").trim()) && (b.textContent || "").trim().length < 40)[0] : null;
        if (km) { klikNyata(km); res.konfirmasi = true; await sleep(2000); }
      } catch {}
      if (!teksK().trim()) { res.generate = true; res.kosong = true; break; }
      const ks2 = kandidat();
      if (!ks2.length || !(kirimDalam(ks2[0])[0])) { res.generate = true; res.catatan.push("tombol generate hilang — dianggap terkirim"); break; }
      if (hasilLuar() > dasarHasil) { res.generate = true; res.catatan.push("gambar hasil BARU muncul di luar komposer"); break; }
    }
    try { window.__ncPanenT = Date.now(); } catch (e) {}
    return res;
  })()`;'''
assert s.count(lama) == 1, "anchor skripGenerateMage"
s = s.replace(lama, baru)

# 3) fase 1: deteksi thumbnail sudah ada (anti kirim ulang)
lama = '''      statusMage("🤖 (1/4): memasukkan gambar referensi (frame adegan video) — klik kotak prompt → paste NATIF + Ctrl+V + klik tombol + secara NYATA via mesin Chrome…", true);
      let snap0 = "";'''
baru = '''      statusMage("🤖 (1/4): memasukkan gambar referensi (frame adegan video) — klik kotak prompt → paste NATIF + Ctrl+V + klik tombol + secara NYATA via mesin Chrome…", true);
      // v1.2.10: bila thumbnail referensi SUDAH ada di komposer (percobaan
      // lanjutan setelah Generate gagal) — JANGAN kirim ulang gambar (anti
      // duplikat), langsung lanjut ke fase berikutnya
      let sudahAda = false;
      try { sudahAda = !!(await wc.executeJavaScript(skripSudahAdaGambar, false)); } catch {}
      let snap0 = "";'''
assert s.count(lama) == 1, "anchor fase1 sudahAda"
s = s.replace(lama, baru)

lama = '''      const cdp = mageWebFileRef && fs.existsSync(mageWebFileRef) ? await unggahCdpMage(wc, mageWebFileRef, snap0) : { ok: false, cara: "", alasan: "file referensi belum tersedia" };
      if (cdp.ok) statusMage("✓ Frame referensi disetel mesin Chrome — " + cdp.cara, false);
      const rU = await wc.executeJavaScript(skripGambarMage(JSON.stringify(o.imageB64 || ""), JSON.stringify(snap0 || "")), false);
      let gambar = !!(rU && rU.terverifikasi);
      let cara = gambar ? (cdp.ok ? cdp.cara : (rU && rU.cara) || "") : "";
      if (!gambar && (cdp.ok || (rU && rU.cara))) {
        try { const rc = await wc.executeJavaScript(skripCekGambar(JSON.stringify(snap0 || "")), false); if (rc && rc.terverifikasi) { gambar = true; cara = cdp.ok ? cdp.cara : (rU && rU.cara) || ""; } } catch {}
      }'''
baru = '''      let gambar = false, cara = "", rU = null;
      if (sudahAda) {
        gambar = true;
        cara = "thumbnail referensi SUDAH ada di komposer (percobaan lanjutan — gambar TIDAK dikirim ulang)";
        statusMage("✓ " + cara, true);
      } else {
        const cdp = mageWebFileRef && fs.existsSync(mageWebFileRef) ? await unggahCdpMage(wc, mageWebFileRef, snap0) : { ok: false, cara: "", alasan: "file referensi belum tersedia" };
        if (cdp.ok) statusMage("✓ Frame referensi disetel mesin Chrome — " + cdp.cara, false);
        rU = await wc.executeJavaScript(skripGambarMage(JSON.stringify(o.imageB64 || ""), JSON.stringify(snap0 || "")), false);
        gambar = !!(rU && rU.terverifikasi);
        cara = gambar ? (cdp.ok ? cdp.cara : (rU && rU.cara) || "") : "";
        if (!gambar && (cdp.ok || (rU && rU.cara))) {
          try { const rc = await wc.executeJavaScript(skripCekGambar(JSON.stringify(snap0 || "")), false); if (rc && rc.terverifikasi) { gambar = true; cara = cdp.ok ? cdp.cara : (rU && rU.cara) || ""; } } catch {}
        }
      }'''
assert s.count(lama) == 1, "anchor fase1 wrap"
s = s.replace(lama, baru)

# 4) fase 4: klik NYATA CDP + verifikasi + selesai HANYA bila terverifikasi
lama = '''      // FASE 4/4 — GENERATE (baru diklik SETELAH gambar+prompt+model lengkap)
      statusMage("🤖 (4/4): klik tombol Generate/Buat…", false);
      let rG = null;
      try { rG = await wc.executeJavaScript(skripGenerateMage, false); } catch (e) { rG = null; }
      statusMage(rG && rG.generate ? "✓ Tombol Generate/Buat diklik — menunggu gambar jadi (dipanen otomatis)…" : "⚠ Klik tombol Generate/Buat manual di mage.space (hasil tetap dipanen otomatis)", !!(rG && rG.generate));
      if (rG && Array.isArray(rG.catatan) && rG.catatan.length) statusMage("catatan generate: " + rG.catatan.join("; "), false);
      o.selesai.add("otomasi");
      await snapshotImgLamaMage();
      o.jalan = false;'''
baru = '''      // FASE 4/4 — GENERATE (baru diklik SETELAH gambar+prompt+model lengkap)
      // v1.2.10: klik NYATA CDP dulu (terpercaya — seperti jari pengguna), lalu
      // skrip verifikasi submit (klik ulang + konfirmasi popup + cek komposer
      // kosong / tombol hilang / hasil baru). o.selesai HANYA bila terverifikasi
      // → otomasi mencoba ulang otomatis (gambar/prompt TIDAK dikirim ulang).
      statusMage("🤖 (4/4): klik tombol Generate/Buat (klik NYATA + verifikasi submit)…", false);
      try {
        if (!wc.debugger.isAttached()) wc.debugger.attach("1.3");
        const kg0 = JSON.parse(await wc.executeJavaScript(skripKotakGenerate, false));
        if (kg0 && typeof kg0.x === "number" && !kg0.mati) {
          await wc.debugger.sendCommand("Input.dispatchMouseEvent", { type: "mousePressed", x: kg0.x, y: kg0.y, button: "left", clickCount: 1 });
          await wc.debugger.sendCommand("Input.dispatchMouseEvent", { type: "mouseReleased", x: kg0.x, y: kg0.y, button: "left", clickCount: 1 });
        }
      } catch {}
      let rG = null;
      try { rG = await wc.executeJavaScript(skripGenerateMage, false); } catch (e) { rG = null; }
      statusMage(rG && rG.generate ? `✓ Generate TERKIRIM & TERVERIFIKASI (${rG.kosong ? "komposer kosong — prompt terkirim" : ((rG.catatan || [])[0] || "tombol berubah")}${rG.konfirmasi ? "; konfirmasi popup diklik" : ""}) — menunggu gambar jadi (dipanen otomatis)…` : `⚠ Generate BELUM terverifikasi (${((rG && rG.catatan) || []).join("; ") || "alasan tidak diketahui"}) — otomasi mencoba ulang otomatis (gambar/prompt tidak dikirim ulang bila sudah ada)`, !!(rG && rG.generate));
      if (rG && rG.generate) o.selesai.add("otomasi");
      await snapshotImgLamaMage();
      o.jalan = false;'''
assert s.count(lama) == 1, "anchor fase4"
s = s.replace(lama, baru)

# 5) panen: img DI DALAM komposer dikecualikan (thumbnail referensi bukan hasil)
# ANCHOR unik: blok Mivo (mivoStudioWin) memuat template yang SAMA persis —
# ikutkan baris "mageWebWin.webContents.executeJavaScript(" supaya hanya blok
# Mage Web yang berubah.
lama = '''        const urls = await mageWebWin.webContents.executeJavaScript(
          `(async () => { const lama = new Set(${JSON.stringify(lamaUrl ? [...lamaUrl] : [])}); const panen = window.__ncPanen || new Map(); const out = []; try { for (const img of document.querySelectorAll("img")) { try { if (img.naturalWidth >= 512 && img.naturalHeight >= 512 && /^https?:/i.test(img.src) && !lama.has(img.src) && panen.has(img.src)) out.push({ s: img.src, a: img.naturalWidth * img.naturalHeight }); } catch {} } } catch {} return out; })()`,'''
baru = '''        const urls = await mageWebWin.webContents.executeJavaScript(
          `(async () => { const lama = new Set(${JSON.stringify(lamaUrl ? [...lamaUrl] : [])}); const panen = window.__ncPanen || new Map(); const out = [];
          // v1.2.10: img DI DALAM komposer (thumbnail REFERENSI/preview unggahan)
          // tidak boleh dipanen sebagai hasil — referensi muncul SETELAH otomasi
          // & ≥512px (cdn) sehingga lolos filter lama → poster "berbeda".
          const ta = [...document.querySelectorAll('textarea,[contenteditable="true"],[contenteditable=""],input[type="text"]')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 200 && r.y >= -50 && r.y < window.innerHeight; })[0];
          let kot = null;
          if (ta) { let el = ta; for (let i = 0; i < 6 && el && el !== document.body; i++) { el = el.parentElement; if (!el) break; const r = el.getBoundingClientRect(); if (el.querySelector("button") && r.width > 250 && r.height < 420 && r.width < window.innerWidth * 0.95) break; } kot = el && el !== document.body ? el : null; }
          try { for (const img of document.querySelectorAll("img")) { try { if (img.naturalWidth >= 512 && img.naturalHeight >= 512 && /^https?:/i.test(img.src) && !lama.has(img.src) && panen.has(img.src) && (!kot || !kot.contains(img))) out.push({ s: img.src, a: img.naturalWidth * img.naturalHeight }); } catch {} } } catch {} return out; })()`,'''
assert s.count(lama) == 1, "anchor panen"
s = s.replace(lama, baru)

io.open(p, "w", encoding="utf-8").write(s)
print("main.cjs dipatch v1.2.10 ✓")

# ---------- suite ----------
p2 = "/home/z/my-project/scripts/uji_mage_web.js"
t = io.open(p2, encoding="utf-8").read()

t = t.replace('console.log(`\\n=== ${jumlah} asersi:', '''console.log("(O) v1.2.10 — dari screenshot pengguna (Mage BERHASIL generate poster BENAR, tapi app jatuh ke 'Frame klasik (AI gagal)'): Generate diklik NYATA via CDP + VERIFIKASI SUBMIT (komposer kosong / tombol hilang / hasil baru — bukan teks tombol) + konfirmasi popup Gems di dialog + o.selesai HANYA bila terverifikasi (retry otomatis tanpa kirim ulang gambar) + panen KECUALIKAN img komposer:");
harus(mc.includes("const skripKotakGenerate"), "koordinat tombol Generate utk klik NYATA CDP (+status disabled)");
harus(mc.includes("klik NYATA + verifikasi submit"), "fase 4: klik NYATA Generate (terpercaya — seperti jari pengguna)");
harus(mc.includes("komposer kosong — prompt terkirim"), "verifikasi submit: prompt KOSONG = bukti terkirim (bukan teks tombol yang berubah)");
harus(mc.includes("hasilLuar() > dasarHasil"), "verifikasi submit alternatif: gambar hasil BARU muncul di luar komposer");
harus(mc.includes("aria-disabled"), "tombol disabled (unggahan/preview belum siap) terdeteksi & dilaporkan");
harus(mc.includes('[role="dialog"],[role="alertdialog"]') && mc.includes("res.konfirmasi = true"), "popup/modal konfirmasi (Gems) diklik otomatis — HANYA tombol di dalam dialog (bukan nav halaman)");
harus(mc.includes('if (rG && rG.generate) o.selesai.add("otomasi")'), "otomasi HANYA ditandai selesai bila Generate TERVERIFIKASI — poll mencoba ulang otomatis");
harus(mc.includes("const skripSudahAdaGambar") && mc.includes("SUDAH ada di komposer"), "percobaan lanjutan: thumbnail sudah ada → gambar TIDAK dikirim ulang (anti duplikat)");
harus(mc.includes("(!kot || !kot.contains(img))"), "panen: img DI DALAM komposer (thumbnail referensi) dikecualikan — tak dipanen sbg hasil");
harus(mc.includes("Generate BELUM terverifikasi"), "feed jujur saat Generate gagal + info retry otomatis");

console.log(`\\n=== ${jumlah} asersi:''')

io.open(p2, "w", encoding="utf-8").write(t)
print("suite dipatch v1.2.10 ✓")
