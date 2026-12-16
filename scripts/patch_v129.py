# -*- coding: utf-8 -*-
# v1.2.9 — dari VIDEO pengguna: prompt + model masuk, gambar TIDAK PERNAH masuk,
# semua fase jalan. Dua akar: (1) komposer Mage = OVERLAY melayang di atas feed
# Explore → gambar feed DI BELAKANG overlay tumpang-tindih posisinya dengan kotak
# komposer → verifikasi posisi v1.2.8 salah menghitung → gerbang terbuka palsu;
# (2) Ctrl+V via key-event CDP sering TIDAK memicu paste native.
# PERBAIKAN: paste NATIF Electron wc.paste() (jalur Edit>Paste) + detektor event
# paste (bukti sampai/tidaknya) + verifikasi DOM-CONTAINMENT (hanya <img> anak
# kandung komposer) + sinyal kuat blob:/data: + klik item menu "Upload from
# computer" setelah "+".
import io

p = "/home/z/my-project/electron/main.cjs"
s = io.open(p, encoding="utf-8").read()

# 1) imgKomposer → DOM containment (bukan overlap posisi)
lama = '''    const imgKomposer = () => {
      const kot = kotKomposer();
      if (!kot) return [];
      const r = kot.getBoundingClientRect();
      return [...document.querySelectorAll("img")].filter((im) => { const ir = im.getBoundingClientRect(); const cx = ir.x + ir.width / 2, cy = ir.y + ir.height / 2; return ir.width >= 28 && ir.height >= 28 && cx > r.x - 30 && cx < r.x + r.width + 30 && cy > r.y - 30 && cy < r.y + r.height + 30; });
    };`;'''
baru = '''    const imgKomposer = () => {
      const kot = kotKomposer();
      if (!kot) return [];
      // v1.2.9: DOM-CONTAINMENT — hanya <img> yang benar-benar anak kandung
      // komposer. Verifikasi posisi (overlap rect) SALAH menghitung gambar feed
      // yang berada DI BELAKANG overlay komposer (laporan video pengguna:
      // gerbang terbuka palsu padahal gambar referensi tidak masuk).
      return [...kot.querySelectorAll("img")].filter((im) => { const ir = im.getBoundingClientRect(); return ir.width >= 28 && ir.height >= 28; });
    };`;'''
assert s.count(lama) == 1, "anchor imgKomposer"
s = s.replace(lama, baru)

# 2) skripCekGambar → sinyal kuat blob:/data: + alasan jelas
lama = '''  const skripCekGambar = (snapJson) => `(async () => {
    ${dasarMage}
    let sebelum = new Set();
    try { const r0 = ${snapJson}; const arr0 = typeof r0 === "string" ? JSON.parse(r0) : r0; sebelum = new Set(arr0); } catch {}
    await sleep(1200);
    if (!kotKomposer()) return { terverifikasi: false, baru: 0, alasan: "komposer tidak ketemu — verifikasi ketat menutup gerbang" };
    const baru = imgKomposer().filter((i) => !sebelum.has((i.src || "").slice(0, 80)));
    return { terverifikasi: baru.length > 0, baru: baru.length };
  })()`;'''
baru = '''  const skripCekGambar = (snapJson) => `(async () => {
    ${dasarMage}
    let sebelum = new Set();
    try { const r0 = ${snapJson}; const arr0 = typeof r0 === "string" ? JSON.parse(r0) : r0; sebelum = new Set(arr0); } catch {}
    await sleep(1200);
    if (!kotKomposer()) return { terverifikasi: false, kuat: false, baru: 0, alasan: "komposer tidak ketemu — verifikasi ketat menutup gerbang" };
    const baru = imgKomposer().filter((i) => !sebelum.has((i.src || "").slice(0, 80)));
    const kuat = baru.some((i) => (i.src || "").indexOf("blob:") === 0 || (i.src || "").indexOf("data:image") === 0);
    return { terverifikasi: baru.length > 0, kuat, baru: baru.length, alasan: baru.length ? "" : "tidak ada <img> BARU yang anak kandung komposer (gambar feed di belakang overlay tidak dihitung)" };
  })()`;'''
assert s.count(lama) == 1, "anchor skripCekGambar"
s = s.replace(lama, baru)

# 3) skrip baru: perekam event paste + pembaca log + koordinat menu unggah
lama = "  const jalankanOtomasiMage = async () => {"
baru = '''  // v1.2.9: DETEKTOR EVENT PASTE — bukti apakah paste benar-benar SAMPAI ke
  // Mage (sebelumnya kita menembak Ctrl+V buta tanpa tahu sampai/tidak).
  const skripPerekamPaste = `(() => {
    try {
      window.__ncPasteLog = null;
      window.addEventListener("paste", (e) => {
        try {
          const items = [...((e.clipboardData && e.clipboardData.items) || [])].map((i) => i.type);
          window.__ncPasteLog = { types: items, img: items.some((t) => String(t).indexOf("image/") === 0), prevented: e.defaultPrevented };
        } catch (er) { window.__ncPasteLog = { types: [], img: false, prevented: false, err: String(er).slice(0, 60) }; }
      }, true);
      return "rekam";
    } catch (e) { return "gagal: " + String(e).slice(0, 60); }
  })()`;
  const skripBacaPasteLog = `JSON.stringify(window.__ncPasteLog || null)`;
  // v1.2.9: item menu "Upload from computer" — tombol "+" Mage kerap membuka
  // MENU KUSTOM (bukan dialog native langsung); item itu yang membuka dialog
  // yang kita intersep. Diklik nyata ~1.2 dtk setelah "+".
  const skripMenuUnggah = `(async () => {
    ${dasarMage}
    const el = [...document.querySelectorAll('button,[role="button"],[role="menuitem"],li,label,span,div')].filter((e) => tampil(e) && /(upload|unggah|computer|komputer|device|perangkat|from file|dari file|pilih berkas|choose file|browse|galeri)/i.test((e.textContent || "").trim()) && (e.textContent || "").trim().length < 40 && e.getBoundingClientRect().width > 40 && e.getBoundingClientRect().width < 420 && e.getBoundingClientRect().y > window.innerHeight * 0.2).sort((a, z) => a.textContent.length - z.textContent.length)[0];
    if (!el) return "{}";
    const r = el.getBoundingClientRect();
    return JSON.stringify({ x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2), label: (el.textContent || "").trim().slice(0, 24) });
  })()`;
  const jalankanOtomasiMage = async () => {'''
assert s.count(lama) == 1, "anchor skrip baru"
s = s.replace(lama, baru)

# 4) LAPIS 0 → paste NATIF wc.paste() utama + Ctrl+V key-event cadangan + detektor
lama = '''        try { await wc.executeJavaScript(skripFokusKomposer, false); } catch {}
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
      } catch (e0) { cara0 = "clipboard/Ctrl+V: " + String((e0 && e0.message) || e0).slice(0, 60); }'''
baru = '''        try { await wc.executeJavaScript(skripFokusKomposer, false); } catch {}
        try { wc.focus(); } catch {}
        // v1.2.9: PASTE NATIF ELECTRON — wc.paste() menjalankan perintah paste
        // yang SAMA dengan menu Edit > Paste / Ctrl+V fisik; key-event CDP
        // sering TIDAK memicu paste native (video pengguna: prompt+model masuk
        // tapi gambar tak pernah masuk). Detektor dipasang dulu → kita TAHU
        // apakah paste benar-benar sampai ke Mage.
        let pasteLog = null;
        try { await wc.executeJavaScript(skripPerekamPaste, false); } catch {}
        try { wc.paste(); } catch {}
        await sleepMain(1500);
        try { pasteLog = JSON.parse(await wc.executeJavaScript(skripBacaPasteLog, false)) || null; } catch {}
        if (!pasteLog || !pasteLog.img) {
          // CADANGAN — key-event Ctrl+V (bila paste natif tak sampai)
          await dbg.sendCommand("Input.dispatchKeyEvent", { type: "keyDown", modifiers: 2, windowsVirtualKeyCode: 17, code: "ControlLeft", nativeVirtualKeyCode: 17 });
          await dbg.sendCommand("Input.dispatchKeyEvent", { type: "keyDown", modifiers: 2, windowsVirtualKeyCode: 86, code: "KeyV", nativeVirtualKeyCode: 86 });
          await dbg.sendCommand("Input.dispatchKeyEvent", { type: "keyUp", modifiers: 2, windowsVirtualKeyCode: 86, code: "KeyV", nativeVirtualKeyCode: 86 });
          await dbg.sendCommand("Input.dispatchKeyEvent", { type: "keyUp", modifiers: 2, windowsVirtualKeyCode: 17, code: "ControlLeft", nativeVirtualKeyCode: 17 });
          await sleepMain(1500);
          try { pasteLog = JSON.parse(await wc.executeJavaScript(skripBacaPasteLog, false)) || pasteLog; } catch {}
        }
        await sleepMain(800);
        try {
          const rc0 = await wc.executeJavaScript(skripCekGambar(JSON.stringify(snap0 || "")), false);
          if (rc0 && rc0.terverifikasi) return { ok: true, cara: "clipboard (Ctrl+C) + paste NATIF wc.paste() — event paste " + (pasteLog && pasteLog.img ? "SAMPAI (" + String((pasteLog.types || []).join(",")).slice(0, 40) + ")" : "?") + " — TERVERIFIKASI" + (rc0.kuat ? " [blob/data]" : "") };
          cara0 = "paste natif+Ctrl+V terkirim" + (pasteLog ? " (event paste: " + (pasteLog.img ? "SAMPAI dgn gambar" : "sampai TANPA gambar") + ")" : " (event paste TIDAK sampai)") + " tapi thumbnail belum terlihat";
        } catch (e0) { cara0 = "cek paste: " + String((e0 && e0.message) || e0).slice(0, 60); }
      } catch (e0) { cara0 = "clipboard/paste: " + String((e0 && e0.message) || e0).slice(0, 60); }'''
assert s.count(lama) == 1, "anchor lapis0 paste"
s = s.replace(lama, baru)

# 5) LAPIS 2: klik item menu "Upload from computer" saat menunggu dialog
lama = '''          const t0 = Date.now();
          while (!backend && Date.now() - t0 < 5000) await sleepMain(200);
          if (backend) {'''
baru = '''          const t0 = Date.now();
          let cobaMenu = false;
          while (!backend && Date.now() - t0 < 6000) {
            await sleepMain(200);
            // "+" Mage kerap membuka MENU KUSTOM — klik nyata item
            // "Upload from computer" ~1.2 dtk setelah "+" → dialog native
            if (!cobaMenu && Date.now() - t0 > 1200) {
              cobaMenu = true;
              try {
                const mk = JSON.parse(await wc.executeJavaScript(skripMenuUnggah, false));
                if (mk && typeof mk.x === "number") {
                  await dbg.sendCommand("Input.dispatchMouseEvent", { type: "mousePressed", x: mk.x, y: mk.y, button: "left", clickCount: 1 });
                  await dbg.sendCommand("Input.dispatchMouseEvent", { type: "mouseReleased", x: mk.x, y: mk.y, button: "left", clickCount: 1 });
                }
              } catch {}
            }
          }
          if (backend) {'''
assert s.count(lama) == 1, "anchor lapis2 menu"
s = s.replace(lama, baru)

# 6) feed fase 1: status + diagnostik detektor paste
lama = '      statusMage("🤖 (1/4): memasukkan gambar referensi (frame adegan video) — clipboard Ctrl+C → Ctrl+V nyata + klik tombol + secara NYATA via mesin Chrome…", true);'
baru = '      statusMage("🤖 (1/4): memasukkan gambar referensi (frame adegan video) — klik kotak prompt → paste NATIF + Ctrl+V + klik tombol + secara NYATA via mesin Chrome…", true);'
assert s.count(lama) == 1, "anchor status fase1"
s = s.replace(lama, baru)

lama = '''      if (Array.isArray(rU && rU.catatan) && rU.catatan.length) statusMage("catatan gambar: " + rU.catatan.join("; "), false);
      // GERBANG (permintaan pengguna): gambar belum masuk → JANGAN kirim prompt'''
baru = '''      if (Array.isArray(rU && rU.catatan) && rU.catatan.length) statusMage("catatan gambar: " + rU.catatan.join("; "), false);
      try {
        const pl = await wc.executeJavaScript(skripBacaPasteLog, false);
        const p = pl ? JSON.parse(pl) : null;
        if (p) statusMage(p.img ? "📋 Detektor: event paste SAMPAI ke Mage (" + String((p.types || []).join(",") || "?").slice(0, 60) + ")" : "📋 Detektor: event paste sampai TANPA gambar (" + String((p.types || []).join(",") || "kosong").slice(0, 60) + ") — clipboard berisi teks/bukan gambar", false);
        else statusMage("📋 Detektor: event paste TIDAK sampai ke Mage — fokus/tujuan paste bermasalah", false);
      } catch {}
      // GERBANG (permintaan pengguna): gambar belum masuk → JANGAN kirim prompt'''
assert s.count(lama) == 1, "anchor diagnostik paste"
s = s.replace(lama, baru)

io.open(p, "w", encoding="utf-8").write(s)
print("main.cjs dipatch v1.2.9 ✓")

# ---------- suite ----------
p2 = "/home/z/my-project/scripts/uji_mage_web.js"
t = io.open(p2, encoding="utf-8").read()

lama = 'harus(mc.includes("clipboard (Ctrl+C) + Ctrl+V nyata — TERVERIFIKASI"), "jalur Ctrl+V diverifikasi langsung (diff snapshot) sebelum lanjut lapis lain");'
baru = 'harus(mc.includes("paste NATIF wc.paste()") && mc.includes("TERVERIFIKASI"), "jalur paste diverifikasi langsung (diff snapshot ketat) sebelum lanjut lapis lain");'
assert t.count(lama) == 1, "suite anchor L paste"
t = t.replace(lama, baru)

t = t.replace('console.log(`\\n=== ${jumlah} asersi:', '''console.log("(N) v1.2.9 — dari VIDEO pengguna (prompt+model masuk, gambar TIDAK pernah masuk): paste NATIF Electron wc.paste() (bukan hanya key-event) + DETEKTOR event paste + verifikasi DOM-CONTAINMENT (hanya img anak kandung komposer — gambar feed DI BELAKANG overlay TIDAK dihitung) + klik menu 'Upload from computer':");
harus(mc.includes("wc.paste()"), "paste NATIF Electron (jalur sama dgn menu Edit > Paste / Ctrl+V fisik — key-event CDP sering TIDAK memicu paste native)");
harus(mc.includes("const skripPerekamPaste") && mc.includes("__ncPasteLog"), "DETEKTOR event paste dipasang — bukti apakah paste benar-benar sampai ke Mage");
harus(mc.includes("const skripBacaPasteLog"), "log paste dibaca balik & dilaporkan ke feed");
harus(mc.includes('kot.querySelectorAll("img")'), "verifikasi DOM-CONTAINMENT: hanya <img> anak kandung komposer — gambar feed di belakang overlay tak mungkin terhitung (akar gerbang bocor v1.2.8)");
harus(mc.includes("blob:") && mc.includes("data:image"), "sinyal kuat thumbnail blob:/data: (preview unggahan) — feed CDN tidak mungkin lolos");
harus(mc.includes("event paste SAMPAI ke Mage"), "feed menjelaskan hasil detektor paste (diagnostik jujur)");
harus(mc.includes("const skripMenuUnggah"), "item menu 'Upload from computer' diklik nyata ~1.2 dtk setelah '+' (bila + membuka menu kustom Mage)");
harus(mc.includes("anak kandung komposer"), "alasan gerbang tertulis: img di luar komposer tidak dihitung");
harus(mc.includes("paste natif+Ctrl+V terkirim"), "cara0 menjelaskan dua jalur paste + status detektor");

console.log(`\\n=== ${jumlah} asersi:''')

io.open(p2, "w", encoding="utf-8").write(t)
print("suite dipatch v1.2.9 ✓")
