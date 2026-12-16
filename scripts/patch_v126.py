# -*- coding: utf-8 -*-
# v1.2.6 — UNGGAH REFERENSI VIA KLIK NYATA CDP + INTERSEP DIALOG PILIH FILE
# Laporan pengguna (2 screenshot): "tanda + itu untuk memasukan gambar referensi
# tapi kamu tidak memasukannya" — hasil tetap "Poster AI teks-saja". AKAR: klik
# sintetis TIDAK dianggap klik pengguna oleh Chromium → Mage tak pernah membuka
# pemilih file → input[type=file] bahkan belum ada di DOM saat cara lama
# mencarinya. Dua lapis: (1) input langsung bila sudah ada; (2) Page.enable +
# Page.setInterceptFileChooserDialog → klik NYATA "+"/Reference via
# Input.dispatchMouseEvent (terpercaya level mesin Chrome) → dialog DITANGKAP →
# Page.fileChooserOpened (backendNodeId) → DOM.setFileInputFiles → thumbnail.
import io

p = "/home/z/my-project/electron/main.cjs"
s = io.open(p, encoding="utf-8").read()

BLOK_BARU = r'''  // v1.2.6: UNGGAH VIA MESIN CHROME (CDP) 2 LAPIS — laporan pengguna (2
  // screenshot): "tanda + itu untuk memasukan gambar referensi tapi kamu tidak
  // memasukannya" — hasil tetap "Poster AI teks-saja — edit frame gagal".
  // AKAR: klik sintetis (dispatchEvent) TIDAK dianggap klik pengguna oleh
  // Chromium → Mage tidak pernah membuka pemilih file → input[type=file] bahkan
  // BELUM ADA di DOM saat cara lama mencari/menyetelnya. Dua lapis baru:
  // (1) CEPAT: bila input[type=file] sudah ada → DOM.setFileInputFiles (file
  //     ASLI, event change terpercaya — cara resmi Puppeteer uploadFile);
  // (2) KLIK NYATA + INTERSEP DIALOG: Page.enable +
  //     Page.setInterceptFileChooserDialog → tombol "+"/Reference/ikon unggah
  //     diklik dgn Input.dispatchMouseEvent (input TERPERCAYA level mesin
  //     Chrome — Mage melihatnya sebagai klik pengguna sungguhan) → Mage
  //     meminta pemilih file → dialog native DITANGKAP (tidak muncul) → event
  //     Page.fileChooserOpened berisi backendNodeId → DOM.setFileInputFiles
  //     ({backendNodeId}) → file masuk & thumbnail muncul. Persis alur
  //     Puppeteer untuk file chooser. Intersep hanya menyala selama fase
  //     unggah lalu dimatikan (klik "+" manual pengguna tetap normal).
  const sleepMain = (ms) => new Promise((r) => setTimeout(r, ms));
  const unggahCdpMage = async (wc, filePath) => {
    const gagal = (alasan) => ({ ok: false, cara: "", alasan });
    let dbg = null;
    try {
      dbg = wc.debugger;
      if (!dbg) return gagal("debugger tidak tersedia");
      if (!dbg.isAttached()) dbg.attach("1.3");
      await dbg.sendCommand("Page.enable");
      await dbg.sendCommand("Page.setInterceptFileChooserDialog", { enabled: true });
      // LAPIS 1 — input[type=file] yang sudah ada di DOM
      try {
        const doc = await dbg.sendCommand("DOM.getDocument", { depth: 1 });
        const root = doc && doc.root && doc.root.nodeId;
        if (root) {
          const sel = await dbg.sendCommand("DOM.querySelectorAll", { nodeId: root, selector: 'input[type="file"]' });
          const ids = ((sel && sel.nodeIds) || []).filter((n) => n);
          if (ids.length) {
            await dbg.sendCommand("DOM.setFileInputFiles", { files: [filePath], nodeId: ids[ids.length - 1] });
            return { ok: true, cara: "CDP input-file" };
          }
        }
      } catch {}
      // LAPIS 2 — KLIK NYATA pada tombol "+"/Reference/ikon unggah lalu intersep dialog
      let kandidatKlik = [];
      try { kandidatKlik = JSON.parse(await wc.executeJavaScript(skripKoordinatUnggah, false)) || []; } catch {}
      for (const k of kandidatKlik) {
        let backend = null;
        const dengar = (ev, method, params) => {
          if (method === "Page.fileChooserOpened" && params && params.backendNodeId) backend = params.backendNodeId;
        };
        try {
          dbg.on("message", dengar);
          await dbg.sendCommand("Input.dispatchMouseEvent", { type: "mousePressed", x: k.x, y: k.y, button: "left", clickCount: 1 });
          await dbg.sendCommand("Input.dispatchMouseEvent", { type: "mouseReleased", x: k.x, y: k.y, button: "left", clickCount: 1 });
          const t0 = Date.now();
          while (!backend && Date.now() - t0 < 5000) await sleepMain(200);
          if (backend) {
            await dbg.sendCommand("DOM.setFileInputFiles", { files: [filePath], backendNodeId: backend });
            return { ok: true, cara: "CDP klik '" + (k.label || "?") + "' + intersep dialog" };
          }
        } catch {} finally { try { dbg.removeListener("message", dengar); } catch {} }
      }
      return gagal("tidak ada input file & klik nyata pada " + kandidatKlik.length + " tombol tidak memunculkan dialog");
    } catch (e) {
      return gagal(String((e && e.message) || e).slice(0, 80));
    } finally {
      try { if (dbg) await dbg.sendCommand("Page.setInterceptFileChooserDialog", { enabled: false }); } catch {}
    }
  };
  // v1.2.6: KOORDINAT tombol utk KLIK NYATA CDP — tombol "+" (kiri-atas
  // komposer — jalur pilihan pengguna), tombol "Reference", ikon unggah kanan.
  // Pusat elemen (CSS px, koordinat viewport) — Input.dispatchMouseEvent
  // memakai koordinat viewport yang sama.
  const skripKoordinatUnggah = `(async () => {
    ${dasarMage}
    const pusat = (e) => { const r = e.getBoundingClientRect(); return { x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2) }; };
    const kel = [];
    const plus = [...document.querySelectorAll('button,[role="button"]')].filter((e) => tampil(e) && (e.textContent || "").trim() === "+" && e.getBoundingClientRect().width < 90 && e.getBoundingClientRect().width > 20).sort((a, z) => a.getBoundingClientRect().y - z.getBoundingClientRect().y)[0];
    if (plus) kel.push({ ...pusat(plus), label: "+" });
    const ref = tombolUnggah()[0];
    if (ref) kel.push({ ...pusat(ref), label: (ref.textContent || "reference").trim().slice(0, 20) || "reference" });
    const ikon = [...document.querySelectorAll('button,[role="button"]')].filter((e) => tampil(e) && /(upload|attach|unggah|image|gambar|media)/i.test(e.getAttribute("aria-label") || "") && e.getBoundingClientRect().width < 70 && e.getBoundingClientRect().y > window.innerHeight * 0.4 && (e.textContent || "").trim() !== "+")[0];
    if (ikon) kel.push({ ...pusat(ikon), label: "ikon " + (ikon.getAttribute("aria-label") || "").slice(0, 14) });
    return JSON.stringify(kel);
  })()`;
'''

FASE_BARU = r'''      // FASE 2/4 — GAMBAR REFERENSI: snapshot img → CDP 2 lapis (input langsung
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
      await tidur(1000); // JEDA 1 DTK (permintaan pengguna)'''

# --- patch main.cjs ---
a = s.index("  // v1.2.5: UNGGAH VIA MESIN CHROME (CDP)")
b = s.index("  const jalankanOtomasiMage = async () => {")
s = s[:a] + BLOK_BARU + s[b:]

a2 = s.index('      // FASE 2/4 — GAMBAR REFERENSI: snapshot img → CDP file asli → fallback')
b2 = s.index("      await tidur(1000); // JEDA 1 DTK (permintaan pengguna)", a2) + len("      await tidur(1000); // JEDA 1 DTK (permintaan pengguna)")
s = s[:a2] + FASE_BARU + s[b2:]

io.open(p, "w", encoding="utf-8").write(s)
print("main.cjs dipatch v1.2.6 ✓")
