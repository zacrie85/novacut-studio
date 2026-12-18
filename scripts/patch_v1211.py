# -*- coding: utf-8 -*-
# v1.2.11 — dari VIDEO ALUR ASLI pengguna (43 dtk, frame per frame):
#   00:00-00:06 home Mage (feed Model + panel "Hasil generasi"), komposer
#   melayang bawah, model awal "MOSS-image", tombol oranye "Buat" (🔥39);
#   00:08-00:14 klik pil model → ketik "gpt" di pencarian → pilih GPT Image 2.5
#   Flare 🔥38 (pil Character/Reference muncul); 00:16-00:20 klik "Buat" →
#   Gems 121→93 → "1 berjalan" → 00:36 hasil di panel "Hasil generasi".
# TIGA KEBENARAN yang menjelaskan semua kegagalan:
#   1) prompt TIDAK dikosongkan setelah Buat → verifikasi v1.2.10 "komposer
#      kosong" MUSTAHIL lolos (klik mungkin masuk tapi selalu "BELUM
#      terverifikasi" — dan klik NYATA v1.2.10 tak pernah kena karena
#      kirimDalam tak menemukan tombol yang benar);
#   2) bukti submit = SINYAL NYATA: Sisa Gems berkurang / entri "berjalan" /
#      hasil baru di luar komposer (teks persis di halaman);
#   3) gerbang gambar 3× gagal → jembatan "berhenti total" → aplikasi LANGSUNG
#      jatuh ke gambar lokal (keluhan "langsung memutuskan gambar lokal").
import io

p = "/home/z/my-project/electron/main.cjs"
s = io.open(p, encoding="utf-8").read()

# 1) skrip sinyal + skripKotakGenerate eksak (ganti versi v1.2.10)
lama = '''  // v1.2.10: KOORDINAT tombol Generate utk klik NYATA CDP + status disabled
  const skripKotakGenerate = `(async () => {
    ${dasarMage}
    const ks = kandidat();
    const tb = ks[0] ? kirimDalam(ks[0])[0] || null : null;
    if (!tb) return "{}";
    const r = tb.getBoundingClientRect();
    return JSON.stringify({ x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2), mati: !!(tb.disabled || tb.getAttribute("aria-disabled") === "true") });
  })()`;'''
baru = '''  // v1.2.11: SINYAL HASIL NYATA (persis teks di halaman, dari video):
  // "Sisa N Gems" (biaya dipotong saat Buat — video: 121 → 93)
  const skripGemMage = `((document.body.innerText || "").match(/Sisa\\\\s*([\\\\d.,]+)\\\\s*Gems?/i) || [])[1] || ""`;
  // jumlah hasil (img ≥512px, https) DI LUAR komposer — dasar diff "hasil baru"
  const skripHasilLuarMage = `(async () => {
    ${dasarMage}
    const kot = kotKomposer();
    return [...document.querySelectorAll("img")].filter((im) => im.naturalWidth >= 512 && /^https?:/i.test(im.src) && (!kot || !kot.contains(im))).length;
  })()`;
  // v1.2.11: VERIFIKASI SUBMIT via sinyal nyata — bukan "komposer kosong"
  // (Mage TIDAK mengosongkan prompt setelah Buat — terlihat di video: prompt
  // masih utuh saat generasi berjalan → verifikasi v1.2.10 mustahil lolos)
  const skripCekSubmitMage = (gemAwalJson, dasarJson) => `(async () => {
    ${dasarMage}
    const res = { submit: false, sinyal: "" };
    const m = (document.body.innerText || "").match(/Sisa\\\\s*([\\\\d.,]+)\\\\s*Gems?/i);
    const gem = m ? parseFloat(m[1].replace(/\\\\./g, "").replace(/,/g, ".")) : NaN;
    if (!isNaN(gem) && ${gemAwalJson} > 0 && gem < ${gemAwalJson} - 0.5) { res.submit = true; res.sinyal = "Gems " + ${gemAwalJson} + " → " + m[1] + " (biaya dipotong — generasi mulai)"; return res; }
    if (/berjalan|generating|in progress/i.test(document.body.innerText || "")) { res.submit = true; res.sinyal = "entri 'berjalan' muncul di panel Hasil generasi"; return res; }
    const kot = kotKomposer();
    const hasil = [...document.querySelectorAll("img")].filter((im) => im.naturalWidth >= 512 && /^https?:/i.test(im.src) && (!kot || !kot.contains(im))).length;
    if (hasil > ${dasarJson}) { res.submit = true; res.sinyal = "hasil baru muncul (" + (hasil - ${dasarJson}) + " gambar)"; }
    return res;
  })()`;
  // v1.2.11: KOORDINAT tombol Buat — TEKS EKSAK /^(buat|generate|create|run)$/i
  // (tombol oranye komposer di bawah; "+ Buat" di nav atas TIDAK tertukar —
  // y > 45% viewport). Diambil utk KLIK NYATA CDP + status disabled.
  const skripKotakGenerate = `(async () => {
    ${dasarMage}
    const eksak = () => [...document.querySelectorAll('button,[role="button"]')].filter((b) => { const t = (b.textContent || "").trim(); const r = b.getBoundingClientRect(); return tampil(b) && /^(buat|generate|create|run)$/i.test(t) && r.y > window.innerHeight * 0.45; }).sort((a, z) => a.getBoundingClientRect().y - z.getBoundingClientRect().y)[0];
    const ks = kandidat();
    const tb = (ks[0] ? kirimDalam(ks[0])[0] : null) || eksak() || null;
    if (!tb) return "{}";
    const r = tb.getBoundingClientRect();
    return JSON.stringify({ x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2), mati: !!(tb.disabled || tb.getAttribute("aria-disabled") === "true"), label: (tb.textContent || "").trim().slice(0, 20) });
  })()`;'''
assert s.count(lama) == 1, "anchor skripKotakGenerate"
s = s.replace(lama, baru)

# 2) skripGenerateMage dirombak: klik sintetis Buat eksak + dialog + SINYAL
lama_head = '''  // v1.2.10: Generate + VERIFIKASI SUBMIT — klik lama tak terverifikasi: teks
  // tombol "Generate" tak berubah setelah submit → dianggap gagal; bila popup
  // Gems/konfirmasi muncul, tombol di dalamnya tak pernah diklik → generasi
  // tak pernah jalan (laporan pengguna: app jatuh ke "Frame klasik (AI gagal)").
  // Verifikasi baru = prompt KOSONG (komposer dibersihkan saat kirim) / tombol
  // generate hilang / gambar hasil BARU muncul di luar komposer.
  const skripGenerateMage = (snapJson) => `(async () => {'''
# (jarang — versi lama memakai tanpa argumen; cek dua kemungkinan)
if s.count(lama_head) != 1:
    lama_head = lama_head.replace("const skripGenerateMage = (snapJson) => `", "const skripGenerateMage = `")
assert s.count(lama_head) == 1, "anchor skripGenerateMage head"
# temukan akhir blok skripGenerateMage (dari head sampai '  })()`;' pertama setelahnya)
i0 = s.index(lama_head)
i1 = s.index("  })()`;", i0) + len("  })()`;")
blok_lama = s[i0:i1]
blok_baru = '''  // v1.2.11: Generate versi CERMIN VIDEO — klik sintetis tombol Buat (eksak)
  // + konfirmasi dialog, dinilai dari SINYAL NYATA (Gems berkurang / berjalan /
  // hasil baru). Prompt TIDAK dikosongkan Mage setelah Buat → cek "kosong"
  // v1.2.10 dihapus (mustahil lolos — akar "Generate tidak pernah ditekan").
  const skripGenerateMage = (gemAwalJson, dasarJson) => `(async () => {
    ${dasarMage}
    const res = { generate: false, konfirmasi: false, sinyal: "", catatan: [] };
    const eksak = () => [...document.querySelectorAll('button,[role="button"]')].filter((b) => { const t = (b.textContent || "").trim(); const r = b.getBoundingClientRect(); return tampil(b) && /^(buat|generate|create|run)$/i.test(t) && r.y > window.innerHeight * 0.45; })[0];
    const sinyal = () => {
      const m = (document.body.innerText || "").match(/Sisa\\\\s*([\\\\d.,]+)\\\\s*Gems?/i);
      const gem = m ? parseFloat(m[1].replace(/\\\\./g, "").replace(/,/g, ".")) : NaN;
      if (!isNaN(gem) && ${gemAwalJson} > 0 && gem < ${gemAwalJson} - 0.5) return "Gems " + ${gemAwalJson} + " → " + m[1] + " (biaya dipotong)";
      if (/berjalan|generating|in progress/i.test(document.body.innerText || "")) return "entri 'berjalan' muncul di panel Hasil generasi";
      const kot = kotKomposer();
      const hasil = [...document.querySelectorAll("img")].filter((im) => im.naturalWidth >= 512 && /^https?:/i.test(im.src) && (!kot || !kot.contains(im))).length;
      if (hasil > ${dasarJson}) return "hasil baru muncul (" + (hasil - ${dasarJson}) + ")";
      return "";
    };
    for (let coba = 0; coba < 2 && !res.generate; coba++) {
      const ks = kandidat();
      const tb = (ks[0] ? kirimDalam(ks[0])[0] : null) || eksak() || null;
      if (!tb) { res.catatan.push("tombol Buat/Generate tidak ketemu (coba " + (coba + 1) + ")"); await sleep(2500); continue; }
      if (tb.disabled || tb.getAttribute("aria-disabled") === "true") res.catatan.push("tombol Buat masih disabled — unggahan/preview belum siap (coba " + (coba + 1) + ")");
      klikNyata(tb);
      await sleep(3000);
      try {
        const dlg = [...document.querySelectorAll('[role="dialog"],[role="alertdialog"],[class*="modal"],[class*="popup"],[class*="dialog"],[class*="overlay"]')].filter((d) => tampil(d))[0];
        const km = dlg ? [...dlg.querySelectorAll('button,[role="button"]')].filter((b) => tampil(b) && /^(confirm|lanjut|continue|yes|ya|ok|oke|generate|create|run|submit|buat)\\\\b/i.test((b.textContent || "").trim()) && (b.textContent || "").trim().length < 40)[0] : null;
        if (km) { klikNyata(km); res.konfirmasi = true; await sleep(2500); }
      } catch {}
      const cek = sinyal();
      if (cek) { res.generate = true; res.sinyal = cek; break; }
      res.catatan.push("klik 'Buat' terkirim tapi tanpa sinyal (coba " + (coba + 1) + ")");
    }
    try { window.__ncPanenT = Date.now(); } catch (e) {}
    return res;
  })()`;'''
s = s[:i0] + blok_baru + s[i1:]

# 3) gerbang gambar 3 → 6 + pesan tetap panen
lama = '''      if (!gambar) {
        o.gambarCoba = (o.gambarCoba || 0) + 1;
        if (o.gambarCoba < 3) {
          statusMage(`⚠ Gambar referensi BELUM masuk (percobaan ${o.gambarCoba}/3) — otomasi BERHENTI DI SINI: prompt TIDAK dikirim sebelum gambar masuk (permintaan pengguna) — mencoba ulang otomatis… (${(cdp && cdp.alasan) || "thumbnail belum terlihat"})`, false);
          o.jalan = false;
          return;
        }
        statusMage("⚠✗ Gambar referensi belum masuk setelah 3 percobaan — otomasi berhenti total: prompt & model DILEWATI (aturan: tanpa gambar referensi, poster tidak sesuai adegan video). MASUKKAN MANUAL: klik tombol + di mage.space → pilih REFERENSI-frame.png di folder NOVACUT-Mage (atau Ctrl+V — gambar sudah di clipboard), lalu ketik prompt → pilih GPT Image 2.5 Flare → Generate. Hasil tetap dipanen otomatis.", false);
        o.selesai.add("otomasi");
        o.jalan = false;
        return;
      }'''
baru = '''      if (!gambar) {
        o.gambarCoba = (o.gambarCoba || 0) + 1;
        if (o.gambarCoba < 6) {
          statusMage(`⚠ Gambar referensi BELUM masuk (percobaan ${o.gambarCoba}/6) — otomasi BERHENTI DI SINI: prompt TIDAK dikirim sebelum gambar masuk (permintaan pengguna) — mencoba ulang otomatis… (${(cdp && cdp.alasan) || "thumbnail belum terlihat"}) — BANTU MANUAL: klik + di mage.space → pilih REFERENSI-frame.png di folder NOVACUT-Mage (atau Ctrl+V)`, false);
          o.jalan = false;
          return;
        }
        statusMage("⚠✗ Gambar referensi belum masuk setelah 6 percobaan — otomasi berhenti total: prompt & model DILEWATI (aturan: tanpa gambar referensi, poster tidak sesuai adegan video). MASUKKAN MANUAL: klik tombol + di mage.space → pilih REFERENSI-frame.png di folder NOVACUT-Mage (atau Ctrl+V — gambar sudah di clipboard), lalu klik tombol Buat — HASIL TETAP DIPANEN OTOMATIS selama jembatan aktif (±12 mnt), termasuk hasil klik MANUAL pengguna.", false);
        o.selesai.add("otomasi");
        o.jalan = false;
        return;
      }'''
assert s.count(lama) == 1, "anchor gerbang"
s = s.replace(lama, baru)

# 4) fase 4 → mesin status 3 cara + sinyal nyata
lama = '''      statusMage("🤖 (4/4): klik tombol Generate/Buat (klik NYATA + verifikasi submit)…", false);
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
baru = '''      // FASE 4/4 — GENERATE (baru diklik SETELAH gambar+prompt+model lengkap)
      // v1.2.11: CERMIN ALUR VIDEO PENGUGUNA — 3 CARA submit berurutan:
      // (1) klik NYATA CDP pada tombol oranye "Buat" (teks eksak);
      // (2) klik sintetis + konfirmasi dialog (skripGenerateMage);
      // (3) ENTER di kolom prompt (komposer chat: Enter = kirim).
      // Keberhasilan dinilai dari SINYAL NYATA: Sisa Gems BERKURANG (121→93 di
      // video) / entri "berjalan" / hasil baru di luar komposer — bukan
      // "komposer kosong" (Mage TIDAK mengosongkan prompt setelah Buat).
      statusMage("🤖 (4/4): klik tombol Generate (klik nyata + klik sintetis + Enter + verifikasi submit)…", false);
      let gemAwal = 0, dasarHasil = 0;
      try { gemAwal = parseFloat(String(await wc.executeJavaScript(skripGemMage, false) || "").replace(/\\./g, "").replace(/,/g, ".")) || 0; } catch {}
      try { dasarHasil = parseInt(await wc.executeJavaScript(skripHasilLuarMage, false), 10) || 0; } catch {}
      let nyala = false, bukti = "", kena1 = false, rG = null;
      const cekSubmit = async () => {
        try {
          const c = JSON.parse(await wc.executeJavaScript(skripCekSubmitMage(JSON.stringify(gemAwal), JSON.stringify(dasarHasil)), false));
          if (c && c.submit) { nyala = true; bukti = c.sinyal || "sinyal submit"; }
          return !!(c && c.submit);
        } catch { return false; }
      };
      // CARA 1 — klik NYATA CDP pada tombol Buat (terpercaya, seperti jari pengguna)
      try {
        if (!wc.debugger.isAttached()) wc.debugger.attach("1.3");
        const kg0 = JSON.parse(await wc.executeJavaScript(skripKotakGenerate, false));
        if (kg0 && typeof kg0.x === "number" && !kg0.mati) {
          await wc.debugger.sendCommand("Input.dispatchMouseEvent", { type: "mousePressed", x: kg0.x, y: kg0.y, button: "left", clickCount: 1 });
          await wc.debugger.sendCommand("Input.dispatchMouseEvent", { type: "mouseReleased", x: kg0.x, y: kg0.y, button: "left", clickCount: 1 });
          kena1 = true;
        }
      } catch {}
      await tidur(3500);
      await cekSubmit();
      // CARA 2 — klik sintetis + konfirmasi dialog + sinyal
      if (!nyala) {
        try { rG = await wc.executeJavaScript(skripGenerateMage(JSON.stringify(gemAwal), JSON.stringify(dasarHasil)), false); } catch (e) { rG = null; }
        if (rG && rG.generate) { nyala = true; bukti = rG.sinyal || ((rG.catatan || [])[0] || "sinyal skrip"); }
        else await cekSubmit();
      }
      // CARA 3 — ENTER di kolom prompt (komposer chat: Enter = kirim)
      if (!nyala) {
        try {
          if (!wc.debugger.isAttached()) wc.debugger.attach("1.3");
          await wc.debugger.sendCommand("Input.dispatchKeyEvent", { type: "keyDown", windowsVirtualKeyCode: 13, code: "Enter", key: "Enter", text: "\\r" });
          await wc.debugger.sendCommand("Input.dispatchKeyEvent", { type: "keyUp", windowsVirtualKeyCode: 13, code: "Enter", key: "Enter" });
        } catch {}
        await tidur(3500);
        await cekSubmit();
      }
      statusMage(nyala ? `✓ GENERASI MULAI — bukti nyata: ${bukti || "sinyal submit"}${rG && rG.konfirmasi ? " (+konfirmasi dialog diklik)" : ""} — hasil dipanen otomatis begitu jadi…` : `⚠ Tombol Buat BELUM menyala setelah 3 cara (klik nyata${kena1 ? " ✓ terkirim" : " gagal — tombol tak ketemu/disabled"} + klik sintetis + Enter) tanpa sinyal Gems/berjalan/hasil — otomasi mencoba ulang otomatis; hasil dari klik MANUAL pengguna tetap dipanen…`, false);
      if (nyala) o.selesai.add("otomasi");
      await snapshotImgLamaMage();
      o.jalan = false;'''
assert s.count(lama) == 1, "anchor fase4"
s = s.replace(lama, baru)

# 5) URL: /explore → HOME (persis alur video)
n = s.count('mageWebWin.webContents.loadURL("https://www.mage.space/explore").catch(() => {});')
assert n == 2, f"loadURL explore count {n}"
s = s.replace('mageWebWin.webContents.loadURL("https://www.mage.space/explore").catch(() => {});', 'mageWebWin.webContents.loadURL("https://www.mage.space/").catch(() => {});')
lama = "  //  1) muat langsung https://www.mage.space/explore (shell app — bukan landing);"
assert s.count(lama) == 1, "anchor komentar explore"
s = s.replace(lama, "  //  1) muat langsung https://www.mage.space/ (HOME — persis alur video pengguna: feed Model + komposer tombol Buat + panel Hasil generasi);")

io.open(p, "w", encoding="utf-8").write(s)
print("main.cjs dipatch v1.2.11 ✓")

# ---------- suite ----------
p2 = "/home/z/my-project/scripts/uji_mage_web.js"
t = io.open(p2, encoding="utf-8").read()

lama = 'harus(mc.includes("https://www.mage.space/explore"), "v1.1.9: browser memuat SHELL APP (/explore) — bukan landing marketing");'
baru = 'harus(mc.includes(\'loadURL("https://www.mage.space/")\') && !mc.includes("mage.space/explore"), "v1.2.11: browser memuat HOME mage.space — persis alur video pengguna (feed Model + tombol Buat + panel Hasil generasi)");'
assert t.count(lama) == 1, "suite anchor explore"
t = t.replace(lama, baru)

lama = 'harus(mc.includes("const skripGenerateMage") && mc.includes("executeJavaScript(skripGenerateMage, false)"), "Generate TERPISAH — baru diklik SETELAH gambar+prompt+model lengkap");'
baru = 'harus(mc.includes("const skripGenerateMage") && mc.includes("executeJavaScript(skripGenerateMage(JSON.stringify(gemAwal), JSON.stringify(dasarHasil)), false)"), "Generate TERPISAH — baru diklik SETELAH gambar+prompt+model lengkap (bawa sinyal Gems/hasil utk verifikasi)");'
assert t.count(lama) == 1, "suite anchor L generate"
t = t.replace(lama, baru)

lama = 'harus(mc.includes("klik NYATA + verifikasi submit"), "fase 4: klik NYATA Generate (terpercaya — seperti jari pengguna)");'
baru = 'harus(mc.includes("klik nyata + klik sintetis + Enter + verifikasi submit"), "fase 4: 3 cara submit dinyatakan jujur di feed");'
assert t.count(lama) == 1, "suite anchor O1"
t = t.replace(lama, baru)

lama = 'harus(mc.includes("komposer kosong — prompt terkirim"), "verifikasi submit: prompt KOSONG = bukti terkirim (bukan teks tombol yang berubah)");'
baru = 'harus(mc.includes("GENERASI MULAI — bukti nyata"), "verifikasi submit: BUKTI nyata di feed (Gems berkurang / berjalan / hasil baru)");'
assert t.count(lama) == 1, "suite anchor O2"
t = t.replace(lama, baru)

lama = 'harus(mc.includes("hasilLuar() > dasarHasil"), "verifikasi submit alternatif: gambar hasil BARU muncul di luar komposer");'
baru = 'harus(mc.includes("Sisa") && mc.includes("Gems"), "verifikasi submit: Sisa Gems BERKURANG = bukti terkirim (video: 121 → 93)");'
assert t.count(lama) == 1, "suite anchor O3"
t = t.replace(lama, baru)

lama = 'harus(mc.includes(\'if (rG && rG.generate) o.selesai.add("otomasi")\'), "otomasi HANYA ditandai selesai bila Generate TERVERIFIKASI — poll mencoba ulang otomatis");'
baru = 'harus(mc.includes(\'if (nyala) o.selesai.add("otomasi")\'), "otomasi HANYA ditandai selesai bila ada SINYAL nyata — poll mencoba ulang otomatis");'
assert t.count(lama) == 1, "suite anchor O4"
t = t.replace(lama, baru)

lama = 'harus(mc.includes("Generate BELUM terverifikasi"), "feed jujur saat Generate gagal + info retry otomatis");'
baru = 'harus(mc.includes("BELUM menyala setelah 3 cara"), "feed jujur saat Buat gagal: klik nyata+klik sintetis+Enter tanpa sinyal + retry otomatis");'
assert t.count(lama) == 1, "suite anchor O5"
t = t.replace(lama, baru)

t = t.replace('console.log(`\\n=== ${jumlah} asersi:', '''console.log("(P) v1.2.11 — dari VIDEO ALUR ASLI pengguna (43 dtk, frame per frame): tombol oranye 'Buat' ditembak PERSIS (teks eksak — '+ Buat' nav tak tertukar), prompt TIDAK dikosongkan setelah Buat (verifikasi 'komposer kosong' v1.2.10 MUSTAHIL lolos — akar 'Generate tidak pernah ditekan'), 3 CARA submit (klik nyata CDP → klik sintetis+dialog → Enter VK13), bukti submit = SINYAL NYATA (Sisa Gems berkurang 121→93 / entri 'berjalan' / hasil baru), gerbang gambar 3→6 & jembatan tetap hidup (hasil klik MANUAL pengguna ikut dipanen), URL = HOME mage.space persis video:");
harus(mc.includes("const skripGemMage"), "pembaca Sisa Gems dari innerText halaman (sinyal biaya dipotong)");
harus(mc.includes("const skripCekSubmitMage") && mc.includes("const skripHasilLuarMage"), "verifikasi submit = sinyal NYATA (Gems berkurang / berjalan / hasil baru di luar komposer)");
harus(mc.includes("/^(buat|generate|create|run)$/i"), "tombol Buat dicari TEKS EKSAK (tombol oranye komposer di bawah — bukan '+ Buat' nav atas)");
harus(mc.includes("windowsVirtualKeyCode: 13") && mc.includes('code: "Enter"'), "CARA 3: Enter (VK 13) via CDP di kolom prompt (komposer chat: Enter = kirim)");
harus(mc.includes("percobaan ${o.gambarCoba}/6"), "gerbang gambar diperlongas 3 → 6 percobaan (jembatan tak cepat putus)");
harus(mc.includes("HASIL TETAP DIPANEN OTOMATIS") && mc.includes("klik MANUAL pengguna tetap dipanen"), "hasil klik MANUAL pengguna ikut dipanen — jembatan tidak diputus dini");
harus(mc.includes("Gems " + "…") || mc.includes("(biaya dipotong — generasi mulai)"), "sinyal Gems menyebut biaya dipotong (video: 121 → 93)");
harus(mc.includes("berjalan"), "sinyal entri 'berjalan' di panel Hasil generasi (teks nyata di halaman)");
harus(mc.includes("label: (tb.textContent || \\"\\").trim().slice(0, 20)"), "koordinat klik menyertakan label tombol (diagnostik jujur di log)");

console.log(`\\n=== ${jumlah} asersi:''')

io.open(p2, "w", encoding="utf-8").write(t)
print("suite dipatch v1.2.11 ✓")
