# -*- coding: utf-8 -*-
# v1.2.8 — GERBANG BOCOR DITUTUP + urutan klik persis deskripsi pengguna.
# Laporan: "gambar referensinya belum masuk, TAPI prompt masuk, model dipilih,
# di-generate". AKAR: verifikasi diff menghitung SEMUA <img> halaman — avatar/
# thumbnail halaman Mage yang kebetulan muncul dianggap "gambar referensi masuk"
# → false positive → gerbang lolos. PERBAIKAN: (1) verifikasi KETAT — hanya
# <img> DI DALAM area komposer (kotak prompt + tombolnya), ukuran ≥28px (bukan
# ikon); (2) urutan klik nyata persis pengguna: klik KOTAK PROMPT → Ctrl+V
# (paste gambar) → klik LAGI kolom prompt → ketik prompt.
import io

p = "/home/z/my-project/electron/main.cjs"
s = io.open(p, encoding="utf-8").read()

# 1) dasarMage: helper kotKomposer + imgKomposer (area komposer saja)
lama = '''      return model;
    };`;'''
baru = '''      return model;
    };
    // v1.2.8: AREA KOMPOSER utk verifikasi KETAT — kotak prompt + tombol-tombolnya
    // (leluhur ta yang juga berisi <button>). Verifikasi lama menghitung SEMUA
    // <img> halaman → avatar/thumbnail halaman yang kebetulan muncul dianggap
    // "gambar referensi masuk" → gerbang bocor (laporan pengguna v1.2.7).
    const kotKomposer = () => {
      const ta = kandidat()[0];
      if (!ta) return null;
      let el = ta;
      for (let i = 0; i < 6 && el && el !== document.body; i++) {
        el = el.parentElement;
        if (!el) break;
        const r = el.getBoundingClientRect();
        if (el.querySelector("button") && r.width > 250 && r.height < 420 && r.width < window.innerWidth * 0.95) break;
      }
      return el && el !== document.body ? el : null;
    };
    const imgKomposer = () => {
      const kot = kotKomposer();
      if (!kot) return [];
      const r = kot.getBoundingClientRect();
      return [...document.querySelectorAll("img")].filter((im) => { const ir = im.getBoundingClientRect(); const cx = ir.x + ir.width / 2, cy = ir.y + ir.height / 2; return ir.width >= 28 && ir.height >= 28 && cx > r.x - 30 && cx < r.x + r.width + 30 && cy > r.y - 30 && cy < r.y + r.height + 30; });
    };`;'''
assert s.count(lama) == 1, "anchor dasarMage"
s = s.replace(lama, baru)

# 2) skripSnapImg → snapshot area komposer saja
lama = '''  const skripSnapImg = `JSON.stringify([...document.querySelectorAll("img")].map((i) => (i.src || "").slice(0, 80)).sort())`;'''
baru = '''  // v1.2.8: snapshot HANYA img di dalam area komposer (dasar diff ketat)
  const skripSnapImg = `(async () => {
    ${dasarMage}
    return JSON.stringify(imgKomposer().map((i) => (i.src || "").slice(0, 80)).sort());
  })()`;'''
assert s.count(lama) == 1, "anchor skripSnapImg"
s = s.replace(lama, baru)

# 3) skripCekGambar → cek ketat area komposer
lama = '''  const skripCekGambar = (snapJson) => `(async () => {
    let sebelum = new Set();
    try { const r0 = ${snapJson}; const arr0 = typeof r0 === "string" ? JSON.parse(r0) : r0; sebelum = new Set(arr0); } catch {}
    await sleep(1200);
    const baru = [...document.querySelectorAll("img")].map((i) => (i.src || "").slice(0, 80)).filter((s) => s && !sebelum.has(s));
    return { terverifikasi: baru.length > 0, baru: baru.length };
  })()`;'''
baru = '''  // v1.2.8: cek ulang KETAT — hanya img BARU di dalam area komposer (≥28px,
  // bukan ikon); komposer tak ketemu = TIDAK terverifikasi (gerbang menutup)
  const skripCekGambar = (snapJson) => `(async () => {
    ${dasarMage}
    let sebelum = new Set();
    try { const r0 = ${snapJson}; const arr0 = typeof r0 === "string" ? JSON.parse(r0) : r0; sebelum = new Set(arr0); } catch {}
    await sleep(1200);
    if (!kotKomposer()) return { terverifikasi: false, baru: 0, alasan: "komposer tidak ketemu — verifikasi ketat menutup gerbang" };
    const baru = imgKomposer().filter((i) => !sebelum.has((i.src || "").slice(0, 80)));
    return { terverifikasi: baru.length > 0, baru: baru.length };
  })()`;'''
assert s.count(lama) == 1, "anchor skripCekGambar"
s = s.replace(lama, baru)

# 4) skripGambarMage: verifikasi akhirnya juga ketat (area komposer)
lama = '''    let baru = 0;
    try { baru = [...document.querySelectorAll("img")].map((i) => (i.src || "").slice(0, 80)).filter((s) => s && !sebelum.has(s)).length; } catch {}'''
baru = '''    let baru = 0;
    try { baru = imgKomposer().filter((i) => !sebelum.has((i.src || "").slice(0, 80))).length; } catch {}'''
assert s.count(lama) == 1, "anchor skripGambarMage verifikasi"
s = s.replace(lama, baru)

# 5) skripKotakKomposer — koordinat kotak prompt utk KLIK NYATA
lama = "  const jalankanOtomasiMage = async () => {"
baru = '''  // v1.2.8: KOORDINAT KOTAK PROMPT utk klik nyata CDP (pusat elemen, CSS px)
  const skripKotakKomposer = `(async () => {
    ${dasarMage}
    const ta = kandidat()[0];
    if (!ta) return "{}";
    const r = ta.getBoundingClientRect();
    return JSON.stringify({ x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2) });
  })()`;
  const jalankanOtomasiMage = async () => {'''
assert s.count(lama) == 1, "anchor skripKotakKomposer"
s = s.replace(lama, baru)

# 6) LAPIS 0: klik nyata KOTAK PROMPT dulu → baru Ctrl+V (deskripsi pengguna)
lama = '''        clipboard.writeImage(img);
        try { await wc.executeJavaScript(skripFokusKomposer, false); } catch {}
        try { wc.focus(); } catch {}'''
baru = '''        clipboard.writeImage(img);
        // KLIK NYATA pada KOTAK PROMPT dulu (persis deskripsi pengguna: "klik
        // box tempat memasukan prompt → paste gambar") — klik terpercaya CDP,
        // komposer benar-benar aktif menerima paste
        try {
          const kk = JSON.parse(await wc.executeJavaScript(skripKotakKomposer, false));
          if (kk && typeof kk.x === "number") {
            await dbg.sendCommand("Input.dispatchMouseEvent", { type: "mousePressed", x: kk.x, y: kk.y, button: "left", clickCount: 1 });
            await dbg.sendCommand("Input.dispatchMouseEvent", { type: "mouseReleased", x: kk.x, y: kk.y, button: "left", clickCount: 1 });
          }
        } catch {}
        try { await wc.executeJavaScript(skripFokusKomposer, false); } catch {}
        try { wc.focus(); } catch {}'''
assert s.count(lama) == 1, "anchor lapis0 klik kotak"
s = s.replace(lama, baru)

# 7) FASE 2: klik LAGI kolom prompt (klik nyata) sebelum mengetik prompt
lama = '''      statusMage("🤖 (2/4): memasukkan prompt…", false);
      const rT = await wc.executeJavaScript(skripTeksMage(JSON.stringify(o.prompt || ""), JSON.stringify(false)), false);'''
baru = '''      statusMage("🤖 (2/4): klik lagi kolom prompt → memasukkan prompt…", false);
      // "klik LAGI kolom untuk memasukan prompt dan baru kemudian prompt
      // dimasukan" (deskripsi pengguna) — klik nyata CDP pada kotak prompt
      try {
        if (!wc.debugger.isAttached()) wc.debugger.attach("1.3");
        const kp = JSON.parse(await wc.executeJavaScript(skripKotakKomposer, false));
        if (kp && typeof kp.x === "number") {
          await wc.debugger.sendCommand("Input.dispatchMouseEvent", { type: "mousePressed", x: kp.x, y: kp.y, button: "left", clickCount: 1 });
          await wc.debugger.sendCommand("Input.dispatchMouseEvent", { type: "mouseReleased", x: kp.x, y: kp.y, button: "left", clickCount: 1 });
          await tidur(400);
        }
      } catch {}
      const rT = await wc.executeJavaScript(skripTeksMage(JSON.stringify(o.prompt || ""), JSON.stringify(false)), false);'''
assert s.count(lama) == 1, "anchor fase2 klik kolom"
s = s.replace(lama, baru)

io.open(p, "w", encoding="utf-8").write(s)
print("main.cjs dipatch v1.2.8 ✓")

# ---------- suite ----------
p2 = "/home/z/my-project/scripts/uji_mage_web.js"
t = io.open(p2, encoding="utf-8").read()

t = t.replace('console.log(`\\n=== ${jumlah} asersi:', '''console.log("(M) v1.2.8 — GERBANG BOCOR DITUTUP (verifikasi ketat: hanya img DI DALAM area komposer, ≥28px) + urutan klik persis pengguna: klik KOTAK PROMPT → paste → klik LAGI kolom prompt → prompt (laporan: gambar tak masuk tapi prompt/model/generate jalan):");
harus(mc.includes("const kotKomposer") && mc.includes("const imgKomposer"), "AREA KOMPOSER didefinisikan (kotak prompt + tombolnya) — dasar verifikasi ketat");
harus(mc.includes("ir.width >= 28") && mc.includes("ir.height >= 28"), "hanya gambar ≥28px dihitung (avatar/ikon halaman TIDAK ikut dihitung)");
harus(mc.includes("komposer tidak ketemu — verifikasi ketat menutup gerbang"), "komposer tak ketemu = TIDAK terverifikasi (gerbang menutup, tidak lolos)");
harus(mc.includes("imgKomposer().map((i) => (i.src || \\"\\").slice(0, 80)).sort()"), "snapshot awal HANYA img area komposer (dasar diff konsisten)");
harus(mc.includes("imgKomposer().filter((i) => !sebelum.has((i.src || \\"\\").slice(0, 80)))"), "skripGambarMage + skripCekGambar sama-sama KETAT (area komposer)");
harus(!mc.includes(\'map((i) => (i.src || "").slice(0, 80)).filter((s) => s && !sebelum.has(s))\'), "verifikasi lama SEMUA-img halaman HILANG (sumber false positive gerbang bocor)");
harus(mc.includes("const skripKotakKomposer"), "koordinat kotak prompt untuk klik nyata CDP");
harus((mc.match(/Input\\.dispatchMouseEvent/g) || []).length >= 6, "klik nyata ×3 pasang: kotak prompt (sebelum paste) + tombol +/Reference + klik LAGI kolom prompt (sebelum mengetik)");
harus(mc.includes("KLIK NYATA pada KOTAK PROMPT dulu"), "urutan persis pengguna: klik box prompt → paste gambar");
harus(mc.includes("klik lagi kolom prompt"), "fase 2: klik LAGI kolom prompt → baru prompt dimasukan");

console.log(`\\n=== ${jumlah} asersi:''')

io.open(p2, "w", encoding="utf-8").write(t)
print("suite dipatch v1.2.8 ✓")
