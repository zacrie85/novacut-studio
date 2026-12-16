# -*- coding: utf-8 -*-
# v1.2.5 — OTOMASI MAGE 3 FASE (model → gambar → prompt) + UNGGAH CDP + VERIFIKASI THUMBNAIL
# Laporan pengguna (video): model 2.5 Flare ✓ & prompt bersih ✓, TAPI gambar referensi
# TIDAK masuk (tak ada thumbnail) + urutan diminta: model dulu → jeda 1 dtk → gambar →
# jeda 1 dtk → prompt → Generate.
import io

p = "/home/z/my-project/electron/main.cjs"
s = io.open(p, encoding="utf-8").read()

NEW_OTOMASI = r'''  // v1.2.5: OTOMASI MAGE 3 FASE (URUTAN PERMINTAAN PENGGUNA) — laporan pengguna
  // (video "tidak ada gambar referensi yang masuk"): model 2.5 Flare ✓ & prompt
  // bersih ✓ sudah berhasil, TAPI gambar referensi TIDAK masuk (tak ada
  // thumbnail). Urutan baru: (1) pilih model → jeda 1 dtk → (2) masukkan gambar
  // referensi → jeda 1 dtk → (3) masukkan prompt → (4) Generate → panen.
  // AKAR GAGAL UNGGAH: cara lama hanya menyetel File SINTETIS + event change
  // buatan pada input[type=file] — Mage mengabaikannya (thumbnail tak muncul).
  // Kini 3 cara + VERIFIKASI NYATA (thumbnail <img> BARU yang muncul):
  // (A) CDP DOM.setFileInputFiles dari main process — file ASLI disetel oleh
  //     mesin Chrome sendiri, event change TERPERCAYA (cara resmi Puppeteer
  //     elementHandle.uploadFile); bekerja pada input tersembunyi sekalipun;
  // (B) klik tombol Reference/"+" lalu set input[type=file];
  // (C) paste/drop sintetis pada komposer.
  // Semua fase dijalankan TANPA userGesture (executeJavaScript(..., false)) →
  // klik sintetis TIDAK PERNAH membuka dialog file native yang membekukan
  // otomasi. Helpers dibagi bersama (dasarMage) untuk ketiga fase.
  const dasarMage = `const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const tampil = (e) => { if (!e) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && (e.offsetParent !== null || getComputedStyle(e).position === "fixed"); };
    const klikNyata = (el) => {
      if (!el) return false;
      const r = el.getBoundingClientRect();
      const o = { bubbles: true, cancelable: true, clientX: r.x + r.width / 2, clientY: r.y + r.height / 2, view: window };
      for (const t of ["pointerdown", "mousedown", "pointerup", "mouseup", "click"]) {
        try { el.dispatchEvent(t.indexOf("pointer") === 0 && window.PointerEvent ? new PointerEvent(t, o) : new MouseEvent(t, o)); } catch {}
      }
      return true;
    };
    const fileDari = (b64) => {
      if (!b64) return null;
      const bin = atob(b64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return new File([bytes], "REFERENSI-frame.png", { type: "image/png" });
    };
    const kandidat = () => {
      const els = [...document.querySelectorAll('textarea,[contenteditable="true"],[contenteditable=""],input[type="text"]')].filter((e) => tampil(e));
      const dalam = els.filter((e) => { const r = e.getBoundingClientRect(); return r.y >= -50 && r.y < window.innerHeight && r.width >= 200; });
      return (dalam.length ? dalam : els).filter((e) => !e.closest("a,article")).sort((a, z) => { const ra = a.getBoundingClientRect(); const rz = z.getBoundingClientRect(); return rz.width * rz.height - ra.width * ra.height; }).slice(0, 3);
    };
    const isiPrompt = (el, val) => {
      try { el.focus(); } catch {}
      if (el.tagName === "TEXTAREA" || el.tagName === "INPUT") {
        const proto = el.tagName === "TEXTAREA" ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype;
        Object.getOwnPropertyDescriptor(proto, "value").set.call(el, val);
        el.dispatchEvent(new Event("input", { bubbles: true }));
        el.dispatchEvent(new Event("change", { bubbles: true }));
      } else {
        try {
          document.execCommand("selectAll", false, null);
          document.execCommand("delete", false, null);
          document.execCommand("insertText", false, val);
        } catch {}
        if (!((el.textContent || "").indexOf(val.slice(0, 40)) >= 0)) {
          el.textContent = val;
          el.dispatchEvent(new InputEvent("input", { bubbles: true, data: val }));
        }
      }
      const akhir = ((el.value || el.textContent || "") + "");
      const potongan = val.trim().slice(0, 30);
      const cacah = potongan ? akhir.split(potongan).length - 1 : 1;
      return akhir.trim().length > 0 && cacah === 1;
    };
    const tempelGambar = (el, catatan, b64) => {
      const f = fileDari(b64);
      if (!f || !el) return false;
      try {
        const dt = new DataTransfer();
        dt.items.add(f);
        el.focus();
        el.dispatchEvent(new ClipboardEvent("paste", { bubbles: true, cancelable: true, clipboardData: dt }));
        el.dispatchEvent(new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer: dt }));
        return true;
      } catch (e) { catatan.push("paste: " + (e.message || e)); return false; }
    };
    const unggahSemua = (catatan, b64) => {
      const f = fileDari(b64);
      if (!f) return false;
      const inps = [...document.querySelectorAll('input[type="file"]')];
      for (const inp of inps) {
        try {
          const dt = new DataTransfer();
          dt.items.add(f);
          inp.files = dt.files;
          inp.dispatchEvent(new Event("change", { bubbles: true }));
          if (inp.files && inp.files.length) return true;
        } catch (e) {}
      }
      return false;
    };
    const reKirim = (b) => /^(generate|dream|create|send|run|submit|buat)\\b/i.test((b.textContent || "").trim()) || /^(generate|dream|create|send|run|submit|buat)/i.test(b.getAttribute("aria-label") || "");
    const kirimDalam = (el) => {
      let box = el;
      for (let up = 0; up < 10 && box; up++) {
        box = box.parentElement;
        if (!box) break;
        const bs = [...box.querySelectorAll('button,[role="button"]')].filter((b) => tampil(b) && reKirim(b));
        if (bs.length) { bs.sort((a, z) => (a.textContent || "").length - (z.textContent || "").length); return bs; }
      }
      return [...document.querySelectorAll('button,[role="button"]')].filter((b) => tampil(b) && reKirim(b) && b.getBoundingClientRect().y > window.innerHeight * 0.45).sort((a, z) => (a.textContent || "").length - (z.textContent || "").length);
    };
    const tombolUnggah = () => [...document.querySelectorAll('button,[role="button"],label,span')].filter((e) => tampil(e) && /(reference|upload|attach|img2img|edit\\s*image|add\\s*image|photo)/i.test((e.getAttribute("aria-label") || "") + " " + (e.textContent || "").trim()) && ((e.textContent || "").trim() + (e.getAttribute("aria-label") || "")).length < 60);
    const tombolPlus = () => [...document.querySelectorAll('button,[role="button"]')].filter((e) => tampil(e) && (e.textContent || "").trim() === "+" && e.getBoundingClientRect().y > window.innerHeight * 0.3 && e.getBoundingClientRect().width < 80)[0];
    // v1.2.2/v1.2.3: PILIH MODEL alur manual pengguna — frasa UTUH "GPT Image 2.5
    // Flare" + tolak elemen bertuliskan "2.6" + tanpa scrollIntoView + verifikasi
    // baca balik + ulang 3x (lihat catatan rilis v1.2.2 & v1.2.3).
    const pilihModel = async (catatan) => {
      let model = "";
      const nama = (e) => (((e.getAttribute && (e.getAttribute("aria-label") || "")) || "") + " " + (e.textContent || "")).trim().replace(/\\s+/g, " ");
      const tombolModel = () => [...document.querySelectorAll('button,[role="button"],[role="combobox"],[class*="trigger"]')].filter((e) => tampil(e) && /(mango|gpt\\s*image|pilih\\s*model)/i.test(nama(e)) && nama(e).length < 45).sort((a, z) => nama(a).length - nama(z).length)[0];
      const kotakCari = () => [...document.querySelectorAll('input[type="text"],input[type="search"],input:not([type])')].filter((e) => tampil(e) && String(e.value || "").length < 200 && e.getBoundingClientRect().y > window.innerHeight * 0.35 && e.getBoundingClientRect().width > 80).sort((a, z) => z.getBoundingClientRect().y - a.getBoundingClientRect().y)[0];
      const opsiGPT = () => [...document.querySelectorAll('[role="option"],[role="menuitem"],li,[class*="item"],button,div')].filter((e) => tampil(e) && /gpt\\s*image\\s*2\\.5\\s*flare/i.test(nama(e)) && !/2\\.6/i.test(nama(e)) && nama(e).length < 120).sort((a, z) => nama(a).length - nama(z).length)[0];
      for (let coba = 0; coba < 3 && !model; coba++) {
        try {
          const pemicu = tombolModel();
          if (!pemicu) { catatan.push("model coba " + (coba + 1) + ": tombol model belum ada — menunggu"); await sleep(2500); continue; }
          klikNyata(pemicu);
          await sleep(1200);
          let target = opsiGPT();
          if (!target) {
            const kotak = kotakCari();
            if (kotak) {
              try {
                kotak.focus();
                const set = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set;
                set.call(kotak, "gpt");
                kotak.dispatchEvent(new Event("input", { bubbles: true }));
                kotak.dispatchEvent(new Event("change", { bubbles: true }));
              } catch (e) { catatan.push("model: ketik pencarian gagal (" + (e.message || e) + ")"); }
              for (let i = 0; i < 8 && !target; i++) { await sleep(700); target = opsiGPT(); }
            }
          }
          if (!target) {
            catatan.push("model coba " + (coba + 1) + ": daftar/opsi GPT Image 2.5 Flare tidak ketemu");
            try { document.activeElement && document.activeElement.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })); document.body && document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })); } catch {}
            await sleep(1500);
            continue;
          }
          await sleep(300);
          klikNyata(target);
          await sleep(1500);
          const cek = tombolModel();
          if (cek && /gpt\\s*image\\s*2\\.5\\s*flare/i.test(nama(cek))) model = nama(cek).slice(0, 60);
          else catatan.push("model coba " + (coba + 1) + ": klik terkirim tapi pemicu masih '" + (cek ? nama(cek).slice(0, 30) : "?") + "' — diulang");
        } catch (e) { catatan.push("model: " + (e.message || e)); await sleep(1200); }
      }
      if (!model) catatan.push("model: tetap bawaan setelah 3 coba — pilih GPT Image 2.5 Flare manual di mage.space (poster tetap dibuat)");
      return model;
    };`;
  // FASE 1/4 — pilih model (komposer dicek utk gerbang retry poll)
  const skripModelMage = () => `(async () => {
    ${dasarMage}
    const res = { komposer: false, model: "", catatan: [] };
    try { if (kandidat().length) res.komposer = true; } catch {}
    try { res.model = (await pilihModel(res.catatan)) || ""; } catch (e) { res.catatan.push("model: " + (e.message || e)); }
    return res;
  })()`;
  // Snapshot src <img> (urut) — dipakai main SEBELUM unggah utk verifikasi diff
  const skripSnapImg = `JSON.stringify([...document.querySelectorAll("img")].map((i) => (i.src || "").slice(0, 80)).sort())`;
  // FASE 2/4 — gambar referensi: input-file → tombol Reference/"+" → paste/drop,
  // lalu VERIFIKASI: thumbnail <img> BARU yang muncul vs snapshot sebelumnya
  const skripGambarMage = (imgJson, snapJson) => `(async () => {
    ${dasarMage}
    const b64 = ${imgJson};
    const catatan = [];
    let sebelum = new Set();
    try { const r0 = ${snapJson}; const arr0 = typeof r0 === "string" ? JSON.parse(r0) : r0; sebelum = new Set(arr0); } catch {}
    let ok = false, cara = "";
    try { ok = unggahSemua(catatan, b64); if (ok) cara = "input-file"; } catch (e) { catatan.push("input: " + (e.message || e)); }
    if (!ok) {
      const tb = tombolUnggah()[0] || tombolPlus();
      if (tb) {
        klikNyata(tb);
        await sleep(1500);
        try { ok = unggahSemua(catatan, b64); if (ok) cara = "tombol+input"; } catch (e) {}
      }
    }
    if (!ok) {
      const ks = kandidat();
      if (ks[0] && tempelGambar(ks[0], catatan, b64)) { cara = "paste-komposer"; ok = true; }
    }
    await sleep(1800);
    let baru = 0;
    try { baru = [...document.querySelectorAll("img")].map((i) => (i.src || "").slice(0, 80)).filter((s) => s && !sebelum.has(s)).length; } catch {}
    if (ok && !baru) catatan.push("percobaan '" + cara + "' terkirim tapi thumbnail belum terlihat — dicek ulang");
    return { terverifikasi: baru > 0, cara: ok ? cara : "", baru, catatan };
  })()`;
  // Cek ulang thumbnail (bisa butuh 2-3 dtk muncul setelah file disetel)
  const skripCekGambar = (snapJson) => `(async () => {
    let sebelum = new Set();
    try { const r0 = ${snapJson}; const arr0 = typeof r0 === "string" ? JSON.parse(r0) : r0; sebelum = new Set(arr0); } catch {}
    await sleep(1200);
    const baru = [...document.querySelectorAll("img")].map((i) => (i.src || "").slice(0, 80)).filter((s) => s && !sebelum.has(s));
    return { terverifikasi: baru.length > 0, baru: baru.length };
  })()`;
  // FASE 3+4/4 — prompt (persis template v1.2.4, anti duplikat) + Generate + panen
  const skripTeksMage = (promptJson) => `(async () => {
    ${dasarMage}
    const res = { komposer: false, prompt: false, generate: false, catatan: [] };
    try {
      const val = ${promptJson};
      for (let i = 0; i < 3 && !res.prompt; i++) {
        const ks = kandidat();
        if (!ks.length) break;
        res.komposer = true;
        res.prompt = isiPrompt(ks[0], val);
        if (res.prompt) break;
        await sleep(1500);
      }
    } catch (e) { res.catatan.push("prompt: " + e.message); }
    if (!res.komposer) { res.catatan.push("komposer tidak ketemu (login dulu / halaman belum siap)"); return res; }
    await sleep(800);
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
    try { window.__ncPanenT = Date.now(); } catch (e) {}
    return res;
  })()`;
  // v1.2.5: UNGGAH VIA MESIN CHROME (CDP) — DOM.setFileInputFiles menyetel file
  // ASLI pada input[type=file] (termasuk yang tersembunyi) dan event change
  // TERPERCAYA menyala — identik dgn hasil memilih file manual; inilah cara
  // resmi Puppeteer (elementHandle.uploadFile). Debugger dipasang sekali dan
  // dipakai ulang tiap giliran poster.
  const unggahCdpMage = async (wc, filePath) => {
    try {
      const dbg = wc.debugger;
      if (!dbg) return false;
      if (!dbg.isAttached()) dbg.attach("1.3");
      const doc = await dbg.sendCommand("DOM.getDocument", { depth: 1 });
      const root = doc && doc.root && doc.root.nodeId;
      if (!root) return false;
      const sel = await dbg.sendCommand("DOM.querySelectorAll", { nodeId: root, selector: 'input[type="file"]' });
      const ids = ((sel && sel.nodeIds) || []).filter((n) => n);
      if (!ids.length) return false;
      await dbg.sendCommand("DOM.setFileInputFiles", { files: [filePath], nodeId: ids[ids.length - 1] });
      return true;
    } catch (e) {
      try { if (mageWebWin && !mageWebWin.isDestroyed() && mageWebWin.webContents.debugger.isAttached()) mageWebWin.webContents.debugger.detach(); } catch {}
      return false;
    }
  };
'''

JALANAN_BARU = r'''      const wc = mageWebWin.webContents;
      const tidur = (ms) => new Promise((r) => setTimeout(r, ms));
      // FASE 1/4 — PILIH MODEL (permintaan pengguna: model dulu) — TANPA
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
      // FASE 2/4 — GAMBAR REFERENSI: snapshot img → CDP file asli → fallback
      // in-page (input/tombol Reference/"+"/paste) → VERIFIKASI thumbnail <img> baru
      statusMage("🤖 (2/4): memasukkan gambar referensi (frame adegan video)…", false);
      let snap0 = "";
      try { snap0 = await wc.executeJavaScript(skripSnapImg, false); } catch {}
      let cdpOk = false;
      if (mageWebFileRef && fs.existsSync(mageWebFileRef)) cdpOk = await unggahCdpMage(wc, mageWebFileRef);
      const rU = await wc.executeJavaScript(skripGambarMage(JSON.stringify(o.imageB64 || ""), JSON.stringify(snap0 || "")), false);
      let gambar = !!(rU && rU.terverifikasi);
      let cara = gambar ? (cdpOk && !(rU && rU.cara) ? "CDP file asli" : (rU && rU.cara) || "CDP file asli") : "";
      if (!gambar && (cdpOk || (rU && rU.cara))) {
        try { const rc = await wc.executeJavaScript(skripCekGambar(JSON.stringify(snap0 || "")), false); if (rc && rc.terverifikasi) { gambar = true; cara = cdpOk ? "CDP file asli" : (rU && rU.cara) || ""; } } catch {}
      }
      statusMage(gambar ? `✓ Gambar referensi masuk & TERVERIFIKASI (thumbnail terlihat) — ${cara}` : "⚠ Gambar referensi belum terverifikasi masuk — bila hasil keluar tanpa adegan video: klik tombol Reference/+ di mage.space → pilih REFERENSI-frame.png di folder NOVACUT-Mage", gambar);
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
      await snapshotImgLamaMage();'''

# --- patch main.cjs ---
a = s.index("  const skripOtomasiMage = (promptJson, imgJson) => `(async () => {")
b = s.index("  const jalankanOtomasiMage = async () => {")
s = s[:a] + NEW_OTOMASI + s[b:]

a2 = s.index('      statusMage("🤖 Otomasi Mage dimulai')
b2 = s.index("      await snapshotImgLamaMage();", a2) + len("      await snapshotImgLamaMage();")
s = s[:a2] + JALANAN_BARU + s[b2:]

old_h = '      if (b64) fs.writeFileSync(path.join(dir, "REFERENSI-frame.png"), Buffer.from(b64, "base64"));'
# v1.2.5 hanya menyentuh handler MAGE (mivo:bridge-start tetap utuh) — anchor
# dicari SETELAH "mage:web-start" karena baris yang sama ada di handler Mivo
idx_mage = s.index('ipcMain.handle("mage:web-start"')
k = s.index(old_h, idx_mage)
assert s.count(old_h) == 2 and k > idx_mage, "anchor handler mage tidak ketemu"
new_h = '''      // v1.2.5: simpan LOKASI file referensi utk CDP DOM.setFileInputFiles
      // (file ASLI disetel mesin Chrome — event change terpercaya)
      const pathRef = path.join(dir, "REFERENSI-frame.png");
      if (b64) fs.writeFileSync(pathRef, Buffer.from(b64, "base64"));
      mageWebFileRef = pathRef;'''
s = s[:k] + new_h + s[k + len(old_h):]

old_d = '  let mageWebOtomasi = null; // { prompt, imageB64, selesai:Set, selesaiImg:Set, selesaiHash:[], selesaiBytes:Set, awalSrc:Set }'
assert s.count(old_d) == 1, "anchor deklarasi tidak unik"
s = s.replace(old_d, old_d + '\n  let mageWebFileRef = ""; // v1.2.5: lokasi REFERENSI-frame.png utk CDP unggah')

io.open(p, "w", encoding="utf-8").write(s)
print("main.cjs dipatch v1.2.5 ✓")
