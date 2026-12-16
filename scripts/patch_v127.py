# -*- coding: utf-8 -*-
# v1.2.7 — URUTAN BARU (permintaan pengguna): GAMBAR DULU → GERBANG (gambar tak
# masuk = prompt TIDAK jalan) → PROMPT → MODEL GPT Image 2.5 Flare TERAKHIR →
# Generate. Plus jalur clipboard: frame video disalin ke clipboard OS (setara
# Ctrl+C) → Ctrl+V NYATA via CDP Input.dispatchKeyEvent (terpercaya).
import io

p = "/home/z/my-project/electron/main.cjs"
s = io.open(p, encoding="utf-8").read()

# 1) import nativeImage
lama = 'const { app, BrowserWindow, Menu, Notification, dialog, ipcMain, shell, clipboard } = require("electron");'
baru = 'const { app, BrowserWindow, Menu, Notification, dialog, ipcMain, shell, clipboard, nativeImage } = require("electron");'
assert s.count(lama) == 1
s = s.replace(lama, baru)

# 2) komentar di atas skripModelMage (fase bergeser 1→3)
lama = "  // FASE 1/4 — pilih model (komposer dicek utk gerbang retry poll)"
baru = "  // FASE 3/4 — pilih model GPT Image 2.5 Flare (DIPILIH TERAKHIR v1.2.7)"
assert s.count(lama) == 1
s = s.replace(lama, baru)

# 3) skripTeksMage: param klikGen — Generate TIDAK diklik saat fase prompt
lama = "  const skripTeksMage = (promptJson) => `(async () => {\n    ${dasarMage}\n    const res = { komposer: false, prompt: false, generate: false, catatan: [] };"
baru = "  const skripTeksMage = (promptJson, klikGen) => `(async () => {\n    ${dasarMage}\n    const res = { komposer: false, prompt: false, generate: false, catatan: [] };\n    const klikGenAktif = ${klikGen} !== false;"
assert s.count(lama) == 1
s = s.replace(lama, baru)

# 4) bungkus blok generate skripTeksMage dgn if (klikGenAktif)
lama = '''    await sleep(800);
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
      } else res.catatan.push("tombol kirim/generate tidak ketemu — klik manual (prompt di clipboard)");
    } catch (e) { res.catatan.push("generate: " + e.message); }'''
baru = '''    await sleep(800);
    if (klikGenAktif) {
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
        } else res.catatan.push("tombol kirim/generate tidak ketemu — klik manual (prompt di clipboard)");
      } catch (e) { res.catatan.push("generate: " + e.message); }
    }'''
assert s.count(lama) == 1
s = s.replace(lama, baru)

# 5) unggahCdpMage: signature + LAPIS 0 (clipboard Ctrl+C → Ctrl+V nyata →
#    verifikasi langsung; bila belum muncul lanjut ke lapis input/klik nyata)
lama = "  const unggahCdpMage = async (wc, filePath) => {"
baru = "  const unggahCdpMage = async (wc, filePath, snap0) => {"
assert s.count(lama) == 1
s = s.replace(lama, baru)

lama = '''      await dbg.sendCommand("Page.enable");
      await dbg.sendCommand("Page.setInterceptFileChooserDialog", { enabled: true });
      // LAPIS 1 — input[type=file] yang sudah ada di DOM'''
baru = '''      await dbg.sendCommand("Page.enable");
      await dbg.sendCommand("Page.setInterceptFileChooserDialog", { enabled: true });
      // LAPIS 0 — CLIPBOARD + CTRL+V NYATA (jalur pilihan pengguna v1.2.7):
      // frame video disalin ke clipboard OS (setara Ctrl+C) lalu Ctrl+V ASLI
      // dikirim via CDP Input.dispatchKeyEvent (input terpercaya level mesin
      // Chrome) → perintah paste native browser berjalan dgn data gambar
      // clipboard → Mage melampirkan thumbnail. Diverifikasi SEKARANG (diff
      // snapshot); bila thumbnail belum muncul, lanjut ke lapis 1/2.
      let cara0 = "";
      try {
        const img = nativeImage.createFromPath(filePath);
        if (img.isEmpty()) throw new Error("file referensi tidak bisa dibaca jadi gambar");
        clipboard.writeImage(img);
        try { await wc.executeJavaScript(skripFokusKomposer, false); } catch {}
        try { wc.focus(); } catch {}
        await dbg.sendCommand("Input.dispatchKeyEvent", { type: "keyDown", modifiers: 2, windowsVirtualKeyCode: 17, code: "ControlLeft", nativeVirtualKeyCode: 17 });
        await dbg.sendCommand("Input.dispatchKeyEvent", { type: "keyDown", modifiers: 2, windowsVirtualKeyCode: 86, code: "KeyV", nativeVirtualKeyCode: 86 });
        await dbg.sendCommand("Input.dispatchKeyEvent", { type: "keyUp", modifiers: 2, windowsVirtualKeyCode: 86, code: "KeyV", nativeVirtualKeyCode: 86 });
        await dbg.sendCommand("Input.dispatchKeyEvent", { type: "keyUp", modifiers: 2, windowsVirtualKeyCode: 17, code: "ControlLeft", nativeVirtualKeyCode: 17 });
        await sleepMain(1800);
        try {
          const rc0 = await wc.executeJavaScript(skripCekGambar(JSON.stringify(snap0 || "")), false);
          if (rc0 && rc0.terverifikasi) return { ok: true, cara: "clipboard (Ctrl+C) + Ctrl+V nyata — TERVERIFIKASI" };
          cara0 = "Ctrl+V nyata terkirim tapi thumbnail belum terlihat";
        } catch (e0) { cara0 = "cek Ctrl+V: " + String((e0 && e0.message) || e0).slice(0, 60); }
      } catch (e0) { cara0 = "clipboard/Ctrl+V: " + String((e0 && e0.message) || e0).slice(0, 60); }
      // LAPIS 1 — input[type=file] yang sudah ada di DOM'''
assert s.count(lama) == 1
s = s.replace(lama, baru)

lama = '      return gagal("tidak ada input file & klik nyata pada " + kandidatKlik.length + " tombol tidak memunculkan dialog");'
baru = '      return gagal((cara0 ? cara0 + "; " : "") + "tidak ada input file & klik nyata pada " + kandidatKlik.length + " tombol tidak memunculkan dialog");'
assert s.count(lama) == 1
s = s.replace(lama, baru)

# 6) tiga skrip baru setelah skripKoordinatUnggah (sebelum jalankanOtomasiMage)
lama = "  const jalankanOtomasiMage = async () => {"
baru = '''  // v1.2.7: FOKUS komposer sebelum Ctrl+V nyata (paste menempel pada elemen
  // aktif) — fokus via JS, bukan klik, agar tak membuka dialog apa pun.
  const skripFokusKomposer = `(async () => {
    ${dasarMage}
    try { const ks = kandidat(); if (ks[0]) { ks[0].focus(); return "fokus"; } } catch {}
    return "tanpa-komposer";
  })()`;
  // v1.2.7: cek komposer ringan TANPA efek samping — gerbang fase pertama
  const skripKomposerMage = `(async () => {
    ${dasarMage}
    return { komposer: kandidat().length > 0 };
  })()`;
  // v1.2.7: Generate TERPISAH — urutan baru gambar → prompt → model → Generate
  // (Generate TIDAK boleh menyala sebelum model GPT Image 2.5 Flare terpilih).
  const skripGenerateMage = `(async () => {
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
  })()`;
  const jalankanOtomasiMage = async () => {'''
assert s.count(lama) == 1
s = s.replace(lama, baru)

# 7) restrukturisasi fase dalam jalankanOtomasiMage
lama = '''      // FASE 1/4 — PILIH MODEL (permintaan pengguna: model dulu) — TANPA
      // userGesture → klik sintetis tak pernah membuka dialog file native
      statusMage("🤖 Otomasi Mage (1/4): pilih model GPT Image 2.5 Flare…", true);
      const rA = await wc.executeJavaScript(skripModelMage(), false);
      if (!rA || !rA.komposer) {
        statusMage("⏳ Komposer mage.space belum ketemu — login dulu bila diminta (login tersimpan, cukup sekali) — otomasi mencoba ulang otomatis…", false);
        o.jalan = false;
        return;
      }
      if (rA.model) statusMage("✓ Model Mage dipilih otomatis: " + rA.model, false);
      if (Array.isArray(rA.catatan) && rA.catatan.length) statusMage("catatan model: " + rA.catatan.join("; "), false);
      await tidur(1000); // JEDA 1 DTK (permintaan pengguna)
      // FASE 2/4 — GAMBAR REFERENSI: snapshot img → CDP 2 lapis (input langsung
      // ATAU klik NYATA "+" + intersep dialog pilih file) → fallback in-page →
      // VERIFIKASI thumbnail <img> baru
      statusMage("🤖 (2/4): memasukkan gambar referensi (frame adegan video) — klik tombol + secara NYATA via mesin Chrome…", false);
      let snap0 = "";
      try { snap0 = await wc.executeJavaScript(skripSnapImg, false); } catch {}
      const cdp = mageWebFileRef && fs.existsSync(mageWebFileRef) ? await unggahCdpMage(wc, mageWebFileRef) : { ok: false, cara: "", alasan: "file referensi belum tersedia" };
      if (cdp.ok) statusMage("✓ Frame referensi disetel mesin Chrome — " + cdp.cara, false);
      const rU = await wc.executeJavaScript(skripGambarMage(JSON.stringify(o.imageB64 || ""), JSON.stringify(snap0 || "")), false);
      let gambar = !!(rU && rU.terverifikasi);
      let cara = gambar ? (cdp.ok ? cdp.cara : (rU && rU.cara) || "") : "";
      if (!gambar && (cdp.ok || (rU && rU.cara))) {
        try { const rc = await wc.executeJavaScript(skripCekGambar(JSON.stringify(snap0 || "")), false); if (rc && rc.terverifikasi) { gambar = true; cara = cdp.ok ? cdp.cara : (rU && rU.cara) || ""; } } catch {}
      }
      statusMage(gambar ? `✓ Gambar referensi masuk & TERVERIFIKASI (thumbnail terlihat) — ${cara}` : `⚠ Gambar referensi belum terverifikasi (${(cdp && cdp.alasan) || "percobaan belum memunculkan thumbnail"}) — bila hasil keluar tanpa adegan video: klik tombol + di mage.space → pilih REFERENSI-frame.png di folder NOVACUT-Mage`, gambar);
      if (Array.isArray(rU && rU.catatan) && rU.catatan.length) statusMage("catatan gambar: " + rU.catatan.join("; "), false);
      await tidur(1000); // JEDA 1 DTK (permintaan pengguna)
      // FASE 3/4 — PROMPT (persis template, tanpa tambahan — v1.2.4; anti duplikat)
      statusMage("🤖 (3/4): memasukkan prompt…", false);
      const rT = await wc.executeJavaScript(skripTeksMage(JSON.stringify(o.prompt || "")), false);
      statusMage(rT && rT.prompt ? "✓ Prompt terkirim otomatis ke komposer" : "⚠ Paste prompt manual (Ctrl+V — prompt sudah di clipboard)", !!(rT && rT.prompt));
      if (Array.isArray(rT && rT.catatan) && rT.catatan.length) statusMage("catatan: " + rT.catatan.join("; "), false);
      o.selesai.add("otomasi");
      // FASE 4/4 — GENERATE (diklik di fase teks) + panen hasil
      statusMage(rT && rT.generate ? "✓ Tombol Generate/Buat diklik — menunggu gambar jadi (dipanen otomatis)…" : "⚠ Klik tombol Generate/Buat manual di mage.space (hasil tetap dipanen otomatis)", !!(rT && rT.generate));
      await snapshotImgLamaMage();
      o.jalan = false;'''
baru = '''      // v1.2.7 — URUTAN BARU (permintaan pengguna): GAMBAR dulu → GERBANG
      // (bila gambar tidak masuk, prompt TIDAK jalan) → PROMPT → MODEL GPT
      // Image 2.5 Flare TERAKHIR → Generate. Urutan lama (model dulu) diganti.
      // FASE 1/4 — GAMBAR REFERENSI: clipboard Ctrl+C → Ctrl+V NYATA → klik
      // nyata "+" + intersep dialog → fallback in-page → VERIFIKASI thumbnail
      const rK = await wc.executeJavaScript(skripKomposerMage, false).catch(() => null);
      if (!rK || !rK.komposer) {
        statusMage("⏳ Komposer mage.space belum ketemu — login dulu bila diminta (login tersimpan, cukup sekali) — otomasi mencoba ulang otomatis…", false);
        o.jalan = false;
        return;
      }
      statusMage("🤖 (1/4): memasukkan gambar referensi (frame adegan video) — clipboard Ctrl+C → Ctrl+V nyata + klik tombol + secara NYATA via mesin Chrome…", true);
      let snap0 = "";
      try { snap0 = await wc.executeJavaScript(skripSnapImg, false); } catch {}
      const cdp = mageWebFileRef && fs.existsSync(mageWebFileRef) ? await unggahCdpMage(wc, mageWebFileRef, snap0) : { ok: false, cara: "", alasan: "file referensi belum tersedia" };
      if (cdp.ok) statusMage("✓ Frame referensi disetel mesin Chrome — " + cdp.cara, false);
      const rU = await wc.executeJavaScript(skripGambarMage(JSON.stringify(o.imageB64 || ""), JSON.stringify(snap0 || "")), false);
      let gambar = !!(rU && rU.terverifikasi);
      let cara = gambar ? (cdp.ok ? cdp.cara : (rU && rU.cara) || "") : "";
      if (!gambar && (cdp.ok || (rU && rU.cara))) {
        try { const rc = await wc.executeJavaScript(skripCekGambar(JSON.stringify(snap0 || "")), false); if (rc && rc.terverifikasi) { gambar = true; cara = cdp.ok ? cdp.cara : (rU && rU.cara) || ""; } } catch {}
      }
      if (Array.isArray(rU && rU.catatan) && rU.catatan.length) statusMage("catatan gambar: " + rU.catatan.join("; "), false);
      // GERBANG (permintaan pengguna): gambar belum masuk → JANGAN kirim prompt
      if (!gambar) {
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
      }
      o.gambarCoba = 0;
      statusMage(`✓ Gambar referensi masuk & TERVERIFIKASI (thumbnail terlihat) — ${cara}`, true);
      await tidur(1000); // JEDA 1 DTK (permintaan pengguna)
      // FASE 2/4 — PROMPT (persis template, anti duplikat) — Generate DITAHAN
      statusMage("🤖 (2/4): memasukkan prompt…", false);
      const rT = await wc.executeJavaScript(skripTeksMage(JSON.stringify(o.prompt || ""), JSON.stringify(false)), false);
      statusMage(rT && rT.prompt ? "✓ Prompt terkirim otomatis ke komposer (Generate ditahan — model belum dipilih)" : "⚠ Paste prompt manual (Ctrl+V — prompt sudah di clipboard)", !!(rT && rT.prompt));
      if (Array.isArray(rT && rT.catatan) && rT.catatan.length) statusMage("catatan: " + rT.catatan.join("; "), false);
      await tidur(1000); // JEDA 1 DTK (permintaan pengguna)
      // FASE 3/4 — PILIH MODEL GPT IMAGE 2.5 FLARE (TERAKHIR — permintaan pengguna)
      statusMage("🤖 (3/4): memilih model GPT Image 2.5 Flare…", false);
      const rA = await wc.executeJavaScript(skripModelMage(), false);
      if (rA && rA.model) statusMage("✓ Model Mage dipilih otomatis: " + rA.model, false);
      if (Array.isArray(rA && rA.catatan) && rA.catatan.length) statusMage("catatan model: " + rA.catatan.join("; "), false);
      await tidur(1000); // JEDA 1 DTK (permintaan pengguna)
      // FASE 4/4 — GENERATE (baru diklik SETELAH gambar+prompt+model lengkap)
      statusMage("🤖 (4/4): klik tombol Generate/Buat…", false);
      let rG = null;
      try { rG = await wc.executeJavaScript(skripGenerateMage, false); } catch (e) { rG = null; }
      statusMage(rG && rG.generate ? "✓ Tombol Generate/Buat diklik — menunggu gambar jadi (dipanen otomatis)…" : "⚠ Klik tombol Generate/Buat manual di mage.space (hasil tetap dipanen otomatis)", !!(rG && rG.generate));
      if (rG && Array.isArray(rG.catatan) && rG.catatan.length) statusMage("catatan generate: " + rG.catatan.join("; "), false);
      o.selesai.add("otomasi");
      await snapshotImgLamaMage();
      o.jalan = false;'''
assert s.count(lama) == 1
s = s.replace(lama, baru)

io.open(p, "w", encoding="utf-8").write(s)
print("main.cjs dipatch v1.2.7 ✓")

# ---------- suite ----------
p2 = "/home/z/my-project/scripts/uji_mage_web.js"
t = io.open(p2, encoding="utf-8").read()

lama = 'harus(mc.includes("executeJavaScript(skripModelMage(), false)") && mc.includes(\'executeJavaScript(skripTeksMage(JSON.stringify(o.prompt || "")), false)\'), "semua fase TANPA userGesture — klik sintetis tak pernah membuka dialog file native");'
baru = 'harus(mc.includes("executeJavaScript(skripModelMage(), false)") && mc.includes(\'executeJavaScript(skripTeksMage(JSON.stringify(o.prompt || ""), JSON.stringify(false))\'), "semua fase TANPA userGesture — klik sintetis tak pernah membuka dialog file native");'
assert t.count(lama) == 1
t = t.replace(lama, baru)

lama = 'harus((jk.match(/await tidur\\(1000\\)/g) || []).length === 2, "JEDA 1 DTK antar fase, persis permintaan pengguna (model→gambar→prompt)");'
baru = 'harus((jk.match(/await tidur\\(1000\\)/g) || []).length === 4, "JEDA 1 DTK antar fase (gambar→prompt→model→generate), persis permintaan pengguna");'
assert t.count(lama) == 1
t = t.replace(lama, baru)

lama = 'harus(mc.includes("(1/4): pilih model") && mc.includes("(2/4): memasukkan gambar referensi") && mc.includes("(3/4): memasukkan prompt"), "status feed menyebut fase 1/4 → 2/4 → 3/4");'
baru = 'harus(mc.includes("(1/4): memasukkan gambar referensi") && mc.includes("(2/4): memasukkan prompt") && mc.includes("(3/4): memilih model") && mc.includes("(4/4): klik tombol Generate"), "status feed menyebut urutan BARU 1/4 gambar → 2/4 prompt → 3/4 model → 4/4 generate");'
assert t.count(lama) == 1
t = t.replace(lama, baru)

t = t.replace('console.log(`\\n=== ${jumlah} asersi:', '''console.log("(L) v1.2.7 — URUTAN BARU pengguna: gambar DULU → GERBANG (gambar tak masuk = prompt TIDAK jalan) → prompt → model TERAKHIR + jalur CLIPBOARD (Ctrl+C → Ctrl+V nyata via CDP):");
harus(mc.includes("clipboard.writeImage") && mc.includes("nativeImage.createFromPath"), "frame referensi disalin ke clipboard OS (setara Ctrl+C pengguna)");
harus((mc.match(/Input\\.dispatchKeyEvent/g) || []).length >= 4, "Ctrl+V NYATA via CDP Input.dispatchKeyEvent (keyDown Ctrl + keyDown V + keyUp V + keyUp Ctrl) — input terpercaya, paste native browser");
harus(mc.includes("windowsVirtualKeyCode: 86") && mc.includes("windowsVirtualKeyCode: 17"), "kode tombol V + Ctrl benar (86/17)");
harus(mc.includes("const skripFokusKomposer"), "komposer difokus sebelum Ctrl+V (paste menempel pada elemen aktif)");
harus(mc.includes("clipboard (Ctrl+C) + Ctrl+V nyata — TERVERIFIKASI"), "jalur Ctrl+V diverifikasi langsung (diff snapshot) sebelum lanjut lapis lain");
harus(mc.indexOf("(1/4): memasukkan gambar referensi") < mc.indexOf("(2/4): memasukkan prompt") && mc.indexOf("(2/4): memasukkan prompt") < mc.indexOf("(3/4): memilih model") && mc.indexOf("(3/4): memilih model") < mc.indexOf("(4/4): klik tombol Generate"), "urutan kode: gambar → prompt → model → Generate (model TERAKHIR)");
harus(mc.includes("prompt TIDAK dikirim sebelum gambar masuk") && mc.includes("o.gambarCoba"), "GERBANG: gambar belum masuk → prompt TIDAK jalan (percobaan dihitung, maksimal 3)");
harus(mc.includes("otomasi berhenti total") && mc.includes("prompt & model DILEWATI"), "3 percobaan gagal → otomasi berhenti total + instruksi manual lengkap");
harus(mc.includes("JSON.stringify(false)), false)"), "fase prompt TIDAK mengklik Generate (ditahan sampai model dipilih)");
harus(mc.includes("const skripGenerateMage") && mc.includes("executeJavaScript(skripGenerateMage, false)"), "Generate TERPISAH — baru diklik SETELAH gambar+prompt+model lengkap");
harus(mc.includes("const skripKomposerMage") && mc.includes("executeJavaScript(skripKomposerMage, false)"), "gerbang komposer ringan tanpa efek samping sebelum fase gambar");

console.log(`\\n=== ${jumlah} asersi:''')

io.open(p2, "w", encoding="utf-8").write(t)
print("suite dipatch v1.2.7 ✓")
