// NOVACUT Studio - Electron main process
// Menyajikan build statis (folder out/) lewat HTTP lokal lalu membukanya di window.

const { app, BrowserWindow, Menu, Notification, dialog, ipcMain, shell, clipboard, nativeImage, session } = require("electron");
const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const ROOT = path.join(__dirname, "..", "out");

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".mjs": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".otf": "font/otf",
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
  ".ogg": "audio/ogg",
  ".m4a": "audio/mp4",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".wasm": "application/wasm",
  ".txt": "text/plain",
  ".map": "application/json",
  ".xml": "application/xml",
  ".webmanifest": "application/manifest+json",
};

let server = null;

// ---------- IPC: folder hasil render ----------
// Renderer (NOVACUT Studio) memanggil lewat window.novacutFS (preload.cjs)

/** Bersihkan nama file agar aman untuk Windows & cegah akses di luar folder */
function safeFileName(name) {
  let base = path.basename(String(name || "video.webm"));
  const ext = path.extname(base).toLowerCase() || ".webm";
  let stem = base.slice(0, base.length - ext.length).replace(/[\\/:*?"<>|]/g, "_").trim();
  if (!stem) stem = "video";
  if (stem.length > 140) stem = stem.slice(0, 140);
  return stem + ext;
}

function registerFSIpc() {
  ipcMain.handle("fs:choose-dir", async (event, current) => {
    const parent = BrowserWindow.fromWebContents(event.sender) ?? undefined;
    const opts = {
      title: "Pilih folder untuk hasil render NOVACUT Studio",
      buttonLabel: "Pilih Folder Ini",
      properties: ["openDirectory", "createDirectory"],
    };
    if (typeof current === "string" && current.length > 0) opts.defaultPath = current;
    const res = await dialog.showOpenDialog(parent, opts);
    if (res.canceled || !res.filePaths.length) return { canceled: true };
    return { canceled: false, path: res.filePaths[0] };
  });

  ipcMain.handle("fs:save-file", async (_event, payload) => {
    try {
      const dir = typeof payload?.dir === "string" ? payload.dir : "";
      if (!dir) return { ok: false, error: "Folder belum dipilih" };
      let stat = null;
      try { stat = await fs.promises.stat(dir); } catch { /* tidak ada */ }
      if (!stat || !stat.isDirectory()) {
        await fs.promises.mkdir(dir, { recursive: true });
      }
      const target = path.join(dir, safeFileName(payload?.name));
      const data = Buffer.from(payload?.data ?? []);
      await fs.promises.writeFile(target, data);
      return { ok: true, path: target };
    } catch (err) {
      return { ok: false, error: String((err && err.message) || err) };
    }
  });

  // ===== TULIS FILE STREAMING (v1.0.14) =====
  // Menulis video hasil render LANGSUNG ke disk per potongan — tanpa menahan
  // blob utuh di memori renderer. Memecahkan hang/layar hitam saat export
  // batch besar (puluhan film): memori tetap rendah walau file ratusan MB.
  const liveWrites = new Map(); // id -> { fh, path }
  let writeSeq = 0;

  ipcMain.handle("fs:save-begin", async (_event, payload) => {
    try {
      const dir = typeof payload?.dir === "string" ? payload.dir : "";
      if (!dir) return { ok: false, error: "Folder belum dipilih" };
      let stat = null;
      try { stat = await fs.promises.stat(dir); } catch { /* tidak ada */ }
      if (!stat || !stat.isDirectory()) {
        await fs.promises.mkdir(dir, { recursive: true });
      }
      const target = path.join(dir, safeFileName(payload?.name));
      const fh = await fs.promises.open(target, "w");
      const id = `w${++writeSeq}`;
      liveWrites.set(id, { fh, path: target });
      return { ok: true, id };
    } catch (err) {
      return { ok: false, error: String((err && err.message) || err) };
    }
  });

  ipcMain.handle("fs:save-chunk", async (_event, payload) => {
    try {
      const w = liveWrites.get(payload?.id);
      if (!w) return { ok: false, error: "Sesi tulis tidak ditemukan" };
      const buf = Buffer.from(payload?.data ?? []);
      if (!buf.length) return { ok: true };
      const pos = typeof payload?.position === "number" ? payload.position : null;
      if (pos === null) await w.fh.write(buf);
      else await w.fh.write(buf, 0, buf.length, pos);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: String((err && err.message) || err) };
    }
  });

  ipcMain.handle("fs:save-end", async (_event, payload) => {
    try {
      const w = liveWrites.get(payload?.id);
      if (!w) return { ok: false, error: "Sesi tulis tidak ditemukan" };
      liveWrites.delete(payload?.id);
      await w.fh.sync();
      await w.fh.close();
      return { ok: true, path: w.path };
    } catch (err) {
      return { ok: false, error: String((err && err.message) || err) };
    }
  });

  ipcMain.handle("fs:open-folder", async (_event, dir) => {
    try {
      if (typeof dir !== "string" || !dir) return { ok: false, error: "Folder tidak valid" };
      const err = await shell.openPath(dir);
      return err ? { ok: false, error: err } : { ok: true, path: dir };
    } catch (err) {
      return { ok: false, error: String((err && err.message) || err) };
    }
  });

  // ===== v1.0.16: RESUME BATCH, NOTIFIKASI & AUTO-SHUTDOWN =====
  // Cek ukuran file di folder hasil — untuk melewatkan bagian yang SUDAH
  // lengkap (lanjutkan batch yang terputus listrik / aplikasi ditutup).
  ipcMain.handle("fs:stat-file", async (_event, payload) => {
    try {
      const dir = typeof payload?.dir === "string" ? payload.dir : "";
      const name = safeFileName(payload?.name);
      if (!dir || !name) return { ok: false };
      const st = await fs.promises.stat(path.join(dir, name));
      return { ok: true, size: st.size, path: path.join(dir, name) };
    } catch {
      return { ok: false };
    }
  });
  // v1.0.60: ukuran file di path absolut (preset kualitas pas/pasSetengah — total
  // hasil split mengikuti file asli); awalan file:// otomatis ditelanjangi
  ipcMain.handle("fs:file-size", async (_event, payload) => {
    try {
      const p = String(payload?.path || "").replace(/^file:\/\//, "").trim();
      if (!p) return { ok: false, size: -1 };
      const st = await fs.promises.stat(p);
      return { ok: true, size: st.size };
    } catch {
      return { ok: false, size: -1 };
    }
  });

  // ===== v1.1.0: PERAWATAN APLIKASI =====
  // Lokasi folder kerja NOVACUT-Mivo (posters referensi & hasil harvest Mivo)
  ipcMain.handle("fs:mivo-dir", async () => {
    try {
      return { ok: true, path: mivoDir() };
    } catch (err) {
      return { ok: false, error: String((err && err.message) || err) };
    }
  });
  // Bersihkan file sampah LEBAR >24 jam di sebuah folder aplikasi (bawaan:
  // Documents/NOVACUT-Mivo). HANYA file biasa — folder & file terkunci dilewati.
  // Return { ok, hapus, byte } utk laporan RAM/pembersihan di panel Perawatan.
  ipcMain.handle("fs:bersihkan-folder", async (_event, payload) => {
    try {
      const dir = typeof payload?.dir === "string" ? payload.dir : "";
      const maxAgeMs = Math.max(60_000, Number(payload?.maxAgeMs) || 24 * 60 * 60 * 1000);
      if (!dir) return { ok: false, error: "Folder tidak valid" };
      let ents = [];
      try {
        ents = await fs.promises.readdir(dir, { withFileTypes: true });
      } catch {
        return { ok: true, hapus: 0, byte: 0, catatan: "folder belum ada" };
      }
      const batas = Date.now() - maxAgeMs;
      let hapus = 0;
      let byte = 0;
      for (const ent of ents) {
        if (!ent.isFile()) continue;
        const p = path.join(dir, ent.name);
        try {
          const st = await fs.promises.stat(p);
          if (st.mtimeMs < batas) {
            byte += st.size;
            await fs.promises.unlink(p);
            hapus++;
          }
        } catch {
          /* file terkunci (dipakai proses lain) — dilewati */
        }
      }
      return { ok: true, hapus, byte };
    } catch (err) {
      return { ok: false, error: String((err && err.message) || err) };
    }
  });

  // Notifikasi Windows — tampil walau jendela NOVACUT diminimalkan, jadi user
  // yang menjalankan batch semalaman tahu kapan batch selesai.
  ipcMain.handle("app:notify", async (_event, payload) => {
    try {
      if (!Notification.isSupported()) return { ok: false, error: "Notifikasi tidak didukung" };
      const iconPath = path.join(__dirname, "..", "build", "icon.png");
      const n = new Notification({
        title: String(payload?.title || "NOVACUT Studio").slice(0, 80),
        body: String(payload?.body || "").slice(0, 200),
        ...(fs.existsSync(iconPath) ? { icon: iconPath } : {}),
        silent: false,
      });
      n.on("click", () => {
        const w = BrowserWindow.getAllWindows()[0];
        if (w) {
          if (w.isMinimized()) w.restore();
          w.focus();
        }
      });
      n.show();
      return { ok: true };
    } catch (err) {
      return { ok: false, error: String((err && err.message) || err) };
    }
  });

  // ===== v1.0.36: MESIN POSTER AI PUBLIK (Z.ai API + kunci milik pengguna) =====
  // v1.0.35 sebelumnya hanya jalan bila ada .z-ai-config (internal) — di PC pengguna
  // file itu tidak ada, jadi AI TIDAK PERNAH jalan (selalu fallback). Kini: pengguna
  // menempel kunci API Z.ai sendiri (disimpan lokal), aplikasi memanggil API publik:
  //   frame → glm-5.3-flashx (vision: deskripsi adegan) → glm-image hd (poster utuh,
  //   judul ditulis AI). Tanpa kunci → jalur SDK lama → fallback grade lokal.
  const ZAI_PUB = "https://api.z.ai/api/paas/v4";
  let lastAIPosterError = "";
  const keyPath = path.join(app.getPath("userData"), "zai_key.json");
  const readAIKey = () => {
    try {
      return String(JSON.parse(fs.readFileSync(keyPath, "utf-8")).apiKey || "").trim();
    } catch {
      return "";
    }
  };
  const zaiPubFetch = async (endpoint, key, body) => {
    const ctrl = new AbortController();
    const to = setTimeout(() => ctrl.abort(), 150000);
    try {
      const res = await fetch(`${ZAI_PUB}${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
        body: JSON.stringify(body),
        signal: ctrl.signal,
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg = json?.error?.message || json?.message || `HTTP ${res.status}`;
        throw new Error(String(msg).slice(0, 160));
      }
      return json;
    } finally {
      clearTimeout(to);
    }
  };
  // Vision: deskripsikan adegan frame (subjek, suasana, cahaya, warna) untuk
  // menjadi dasar lukisan poster — takarir/watermark pada frame diabaikan.
  // v1.0.37: pakai glm-4.6v-flash yang GRATIS — satu-satunya biaya = gambar poster.
  const pubDescribeScene = async (dataUrl, key) => {
    // v1.0.43: rantai model vision — glm-4.6v-flash (gratis) dulu; bila model
    // sudah tidak tersedia/berubah di akun, coba glm-5.3-flash (VLM docs.z.ai).
    const visPrompt =
      "Describe this video frame as a cinematic movie-poster scene brief in English (max 120 words): " +
      "HOW MANY people are in the frame and each person's exact appearance (gender, age, hair, clothing colors), " +
      "their pose, emotion, props, the setting/background, lighting and color mood. " +
      "The poster must redraw EXACTLY these people and this setting — same identity, same clothes, same place. " +
      "IGNORE any burned-in subtitles, captions or watermarks — do not mention them.";
    let pesanTerakhir = "";
    for (const model of ["glm-4.6v-flash", "glm-5.3-flash"]) {
      try {
        const json = await zaiPubFetch("/chat/completions", key, {
          model,
          messages: [
            {
              role: "user",
              content: [
                { type: "image_url", image_url: { url: dataUrl } },
                { type: "text", text: visPrompt },
              ],
            },
          ],
          max_tokens: 300,
        });
        const teks = String(json?.choices?.[0]?.message?.content || "").trim();
        if (teks) return teks;
        pesanTerakhir = "respons vision kosong";
      } catch (err) {
        pesanTerakhir = String((err && err.message) || err).slice(0, 160);
      }
    }
    throw new Error(pesanTerakhir || "vision gagal");
  };
  // unduh gambar dari URL sementara (30 hari) → base64 — dipakai txt2img & img2img
  const unduhGambar = async (url) => {
    if (url.startsWith("data:")) return url;
    const ctrl = new AbortController();
    const to = setTimeout(() => ctrl.abort(), 60000);
    try {
      const r = await fetch(url, { signal: ctrl.signal });
      if (!r.ok) throw new Error(`unduh poster gagal HTTP ${r.status}`);
      return `data:image/png;base64,${Buffer.from(await r.arrayBuffer()).toString("base64")}`;
    } finally {
      clearTimeout(to);
    }
  };
  // glm-image: gambar poster Hollywood utuh (hd/standard). Respons = URL sementara → unduh → base64.
  // v1.0.38: quality mengikuti preferensi pengguna — hd (terbaik, ±20 dtk) atau standard (cepat, 5-10 dtk).
  const pubGeneratePoster = async (prompt, key, size, quality) => {
    const json = await zaiPubFetch("/images/generations", key, {
      model: "glm-image",
      prompt: prompt.slice(0, 4000),
      quality: quality === "standard" ? "standard" : "hd",
      size,
    });
    // v1.0.43: terima url ATAU b64_json (bentuk respons bisa berganti antar versi API)
    const url = json?.data?.[0]?.url || (json?.data?.[0]?.b64_json ? `data:image/png;base64,${json.data[0].b64_json}` : "");
    if (!url) throw new Error("respons gambar kosong");
    return unduhGambar(url);
  };
  // v1.0.44: IMG2IMG DULU — frame utuh dikirim ke glm-image via endpoint edit ala
  // SDK (POST /images/generations/edit) → wajah/pakaian/adegan VIDEO terjaga
  // (keluhan: "gambar poster bukan dari adegan video"). Endpoint ini belum ada di
  // docs publik (SDK internal memakainya); bila gagal/404 → null → caller kembali
  // ke txt2img pubGeneratePoster dgn deskripsi adegan (jalur lama tetap utuh).
  const pubEditPoster = async (dataUrl, prompt, key, size, quality) => {
    const q = quality === "standard" ? "standard" : "hd";
    for (const body of [
      { model: "glm-image", prompt: prompt.slice(0, 4000), images: [{ url: dataUrl }], quality: q, size },
      { model: "glm-image", prompt: prompt.slice(0, 4000), image: dataUrl, quality: q, size },
      { model: "glm-image", prompt: prompt.slice(0, 4000), image_url: dataUrl, quality: q, size },
    ]) {
      try {
        const json = await zaiPubFetch("/images/generations/edit", key, body);
        const url = json?.data?.[0]?.url || (json?.data?.[0]?.b64_json ? `data:image/png;base64,${json.data[0].b64_json}` : "");
        if (url) return unduhGambar(url);
      } catch {
        /* bentuk/endpoint tak didukung → coba bentuk berikutnya */
      }
    }
    return null;
  };
  // v1.0.44: ADEGAN MENANG — deskripsi frame jadi prioritas tertinggi; instruksi
  // gaya pengguna (termasuk default "2-3 karakter berhadapan") hanya GAYA, dan
  // karakternya WAJIB orang-orang dari adegan video — dulu glm-image bebas
  // mengarang karakter/latar baru sehingga poster terasa "bukan dari video".
  // v1.0.46: mode TEXTFREE — renderer mengirim marker [TEXTFREE] berarti poster
  // harus MURNI tanpa teks (judul ditulis aplikasi via template, ejaan selalu
  // benar). Marker dibuang dari prompt, aturan judul diganti aturan tanpa-teks.
  const bersihTextFree = (prompt) => {
    const textFree = /\[TEXTFREE\]/.test(prompt);
    return { textFree, prompt: String(prompt).replace(/\[TEXTFREE\]\s*/g, "").trim() };
  };
  const aturanTanpaTeks =
    `ABSOLUTELY NO TEXT anywhere in the image: no words, no letters, no numbers, no titles, no logos, no credits, no subtitles, no watermarks — pure artwork only; the app will add the title itself. `;
  const posterPromptPublik = (prompt, deskripsi) => {
    const { textFree, prompt: bersih } = bersihTextFree(prompt);
    // v1.0.47: arah "FOTO ASLI + SENTUHAN AI REALISTIS" — kata "Hollywood movie
    // poster" membuat model bergeser ke ilustrasi/kartun; kini fotoreal wajib.
    return `Create ONE modern cinematic movie poster that looks like a REAL PHOTOGRAPH (photorealistic): real people with natural skin texture, real hair and fabric, shot on a professional cinema camera; NOT an illustration — no cartoon, no anime, no drawing, no painting, no 3D render, no CGI. ` +
      `SCENE BASIS (HIGHEST PRIORITY — the poster MUST depict exactly the people and setting described): ${deskripsi}. ` +
      `If the style instructions mention 2-3 characters, use THE PEOPLE FROM THE SCENE above in that composition — never invent new characters, faces, or locations. ` +
      `Style instructions from the user: ${bersih}. ` +
      (textFree
        ? aturanTanpaTeks
        : `Rules: all text fully inside the image with safe margins from every edge; the movie title must be large, dramatic, positioned at the BOTTOM area of the poster, and spelled EXACTLY as given in the instructions; `) +
      `no subtitles, no captions, no watermarks, no timestamps; single cohesive composition, dramatic realistic lighting.`;
  };

  ipcMain.handle("ai:set-key", (_e, payload) => {
    try {
      const key = String(payload?.apiKey || "").trim();
      if (!key) return { ok: false, error: "kunci kosong" };
      fs.mkdirSync(path.dirname(keyPath), { recursive: true });
      fs.writeFileSync(keyPath, JSON.stringify({ apiKey: key }), { mode: 0o600 });
      return { ok: true };
    } catch (err) {
      return { ok: false, error: String((err && err.message) || err).slice(0, 160) };
    }
  });
  ipcMain.handle("ai:key-status", () => ({ hasKey: !!readAIKey() }));
  ipcMain.handle("ai:clear-key", () => {
    try {
      fs.rmSync(keyPath, { force: true });
      return { ok: true };
    } catch (err) {
      return { ok: false, error: String((err && err.message) || err).slice(0, 160) };
    }
  });
  // Tes kunci: chat ping — validasi kunci + saldo tanpa menggambar poster.
  // v1.0.37: pakai glm-4.7-flash yang GRATIS — tes tidak makan saldo.
  ipcMain.handle("ai:test-key", async () => {
    const key = readAIKey();
    if (!key) return { ok: false, error: "kunci belum dipasang" };
    try {
      await zaiPubFetch("/chat/completions", key, {
        model: "glm-4.7-flash",
        messages: [{ role: "user", content: "Reply with exactly: OK" }],
        max_tokens: 5,
      });
      return { ok: true };
    } catch (err) {
      return { ok: false, error: String((err && err.message) || err).slice(0, 160) };
    }
  });
  ipcMain.handle("app:open-url", (_e, payload) => {
    const url = String(payload?.url || "");
    if (!/^https:\/\/(www\.)?(z\.ai|docs\.z\.ai|bigmodel\.cn|dash\.cloudflare\.com|developers\.cloudflare\.com|(docs\.)?mage\.space|platform\.minimax\.io|mivo\.com)/.test(url)) return { ok: false, error: "url tidak diizinkan" };
    return shell.openExternal(url).then(() => ({ ok: true })).catch((err) => ({ ok: false, error: String(err) }));
  });

  // ===== v1.0.38: CLOUDFLARE WORKERS AI — jalur poster GRATIS (tanpa kartu) =====
  // Free plan: 10.000 Neuron/hari gratis (reset 00:00 UTC). Biaya per poster:
  // vision llama-3.2-11b ±30 Neuron + flux-1-schnell (4 tile × 4.8 + 4 step × 9.6)
  // ≈ 58 Neuron → ±170 poster/hari gratis. Pengguna hanya membuat Account ID +
  // API Token gratis di dash.cloudflare.com — tidak perlu kartu kredit.
  const CF_BASE = "https://api.cloudflare.com/client/v4";
  const cfKeyPath = path.join(app.getPath("userData"), "cf_key.json");
  const prefsPath = path.join(app.getPath("userData"), "ai_prefs.json");
  // v1.0.47: penyedia ke-3 Mage (mage.space) — kunci mage_sk_ + saldo Gems
  const mageKeyPath = path.join(app.getPath("userData"), "mage_key.json");
  const readMageKey = () => {
    try {
      return String(JSON.parse(fs.readFileSync(mageKeyPath, "utf-8")).apiKey || "").trim();
    } catch {
      return "";
    }
  };
  // v1.0.55: penyedia ke-4 MiniMax H3 (platform.minimax.io) — mesin "Minimax H3"
  // yang sama dengan yang dipakai pengguna di mivo.com/generate/studio, kini via
  // API resminya sendiri (OpenAI-style images API).
  const minimaxKeyPath = path.join(app.getPath("userData"), "minimax_key.json");
  const readMiniMaxKey = () => {
    try {
      return String(JSON.parse(fs.readFileSync(minimaxKeyPath, "utf-8")).apiKey || "").trim();
    } catch {
      return "";
    }
  };
  // v1.2.29: penyedia ke-7 Pollinations.ai — permintaan pengguna: tambahkan
  // pollinations.ai sebagai pembuat poster + kotak kunci API ala kartu Z.ai.
  // v1.2.31: MODEL DIGANTI KLEIN (permintaan pengguna: "ganti dengan model Klein
  // pada pollinations.ai") — model=klein = FLUX.2 Klein 4B (alias resmi di
  // gen.pollinations.ai: klein / flux-klein; gratis, sehat 100%, ±0.005 pollen/
  // gambar, dukung /image/{prompt}). Kunci sk_ dari enter.pollinations.ai
  // disimpan lokal (mode 0600). TANPA kunci pun bisa: image.pollinations.ai
  // anonim GRATIS (batas ±1 gambar/45 detik per IP); dengan kunci: antrean
  // prioritas.
  const pollinationsKeyPath = path.join(app.getPath("userData"), "pollinations_key.json");
  const readPollinationsKey = () => {
    try {
      return String(JSON.parse(fs.readFileSync(pollinationsKeyPath, "utf-8")).apiKey || "").trim();
    } catch {
      return "";
    }
  };
  const readCFKey = () => {
    try {
      const j = JSON.parse(fs.readFileSync(cfKeyPath, "utf-8"));
      return { account: String(j.account || "").trim(), token: String(j.token || "").trim() };
    } catch {
      return { account: "", token: "" };
    }
  };
  const readAIPrefs = () => {
    // v1.2.0: bawaan penyedia — build DESKTOP tidak punya kredensial Z.ai (dan
    // dulu bahkan tak punya paket SDK di dalam asar) → bawaan MAGE WEB (tanpa
    // kunci API, langsung jalan); dev tetap zai (kredensial sandbox ada).
    const bawaan = app.isPackaged ? "mageweb" : "zai";
    try {
      const j = JSON.parse(fs.readFileSync(prefsPath, "utf-8"));
      // v1.0.61: "mivo" juga dikenali saat dibaca (dulu jatuh ke "zai")
      // v1.2.0: "mageweb" JUGA dikenali saat dibaca — BUG v1.1.8: handler SIMPAN
      // menerima mageweb tapi handler BACA melupakannya → pilihan "Mage Web"
      // pengguna dibaca balik sebagai "zai" → poster selalu jatuh ke jalur Z.ai
      // (paket SDK tak terpasang dalam asar) → "Cannot find package" + browser
      // Mage TAK PERNAH terbuka. Persis laporan pengguna v1.2.0.
      // v1.2.29: "pollinations" dikenali saat dibaca (pelajaran v1.1.8/v1.2.0 —
      // handler BACA wajib mengenali semua pilihan, bukan hanya handler SIMPAN)
      return { provider: j.provider === "cloudflare" ? "cloudflare" : j.provider === "mage" ? "mage" : j.provider === "minimax" ? "minimax" : j.provider === "pollinations" ? "pollinations" : j.provider === "mivo" ? "mivo" : j.provider === "mageweb" ? "mageweb" : j.provider === "zai" ? "zai" : bawaan, quality: j.quality === "standard" ? "standard" : "hd" };
    } catch {
      return { provider: bawaan, quality: "hd" };
    }
  };
  const cfRun = async (cf, model, body, timeoutMs = 120000) => {
    const ctrl = new AbortController();
    const to = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetch(`${CF_BASE}/accounts/${cf.account}/ai/run/${model}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${cf.token}` },
        body: JSON.stringify(body),
        signal: ctrl.signal,
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || json?.success === false) {
        const msg = json?.errors?.[0]?.message || json?.messages?.[0]?.message || `HTTP ${res.status}`;
        throw new Error(String(msg).slice(0, 160));
      }
      return json?.result ?? {};
    } finally {
      clearTimeout(to);
    }
  };
  // Vision gratis: deskripsi adegan frame sebagai dasar poster (Inggris, ≤120 kata;
  // takarir/watermark diabaikan) — llama-3.2-11b-vision-instruct. v1.0.40: deskripsi
  // lebih kaya (umur/rambut/pakaian/pose/properti/palette) agar lukisan lebih mirip.
  const cfDescribeScene = async (dataUrl, cf) => {
    const visPrompt =
      "Describe this video frame as a cinematic movie-poster scene brief in English (max 120 words): " +
      "subject's age, gender, hair, clothing, expression and exact pose; key props; " +
      "setting and background; lighting direction; dominant color palette; overall mood. " +
      "IGNORE any burned-in subtitles, captions or watermarks — do not mention them.";
    try {
      const r = await cfRun(cf, "@cf/meta/llama-3.2-11b-vision-instruct", {
        messages: [{ role: "user", content: [{ type: "image_url", image_url: { url: dataUrl } }, { type: "text", text: visPrompt }] }],
        max_tokens: 300,
      }, 90000);
      return String(r?.response || "").trim();
    } catch (err) {
      // v1.0.41: lisensi Meta Llama minta persetujuan SEKALI per akun ("Model
      // Agreement") — kirim {"prompt":"agree"} otomatis lalu ulang vision sekali.
      if (/model agreement|agree/i.test(String((err && err.message) || ""))) {
        try {
          await cfRun(cf, "@cf/meta/llama-3.2-11b-vision-instruct", { prompt: "agree" }, 30000);
          const r = await cfRun(cf, "@cf/meta/llama-3.2-11b-vision-instruct", {
            messages: [{ role: "user", content: [{ type: "image_url", image_url: { url: dataUrl } }, { type: "text", text: visPrompt }] }],
            max_tokens: 300,
          }, 90000);
          return String(r?.response || "").trim();
        } catch { return ""; }
      }
      return ""; // vision gagal → lanjut tanpa deskripsi (prompt tetap membawa judul)
    }
  };
  // FLUX.1 schnell: poster utuh (steps 4, ±58 Neuron). Coba ikut rasio proyek;
  // bila skema menolak width/height → ulangi tanpa keduanya (hasil persegi).
  const cfGeneratePoster = async (prompt, cf, wide) => {
    const dasar = { prompt: prompt.slice(0, 1800), steps: 4 };
    try {
      const r = await cfRun(cf, "@cf/black-forest-labs/flux-1-schnell", { ...dasar, ...(wide ? { width: 1024, height: 576 } : { width: 576, height: 1024 }) });
      if (r?.image) return `data:image/jpeg;charset=utf-8;base64,${r.image}`;
      throw new Error("respons gambar kosong");
    } catch (err) {
      const r = await cfRun(cf, "@cf/black-forest-labs/flux-1-schnell", dasar);
      if (r?.image) return `data:image/jpeg;charset=utf-8;base64,${r.image}`;
      throw err;
    }
  };
  // v1.0.40 — FLUX.2 Klein 4B (model EDITING): frame video dikirim UTUH sebagai
  // gambar input, poster dilukis DARI frame itu (wajah/adegan terjaga).
  // v1.0.49 — RANTAI ROBUST (keluhan: "poster masih bukan adegan asli"): jalur
  // edit dulu GAGAL diam-diam (Model Agreement BFL / bentuk payload) → jatuh ke
  // txt2img yang MENGARANG orang baru. Kini:
  //  (1) urutan disusun ulang — multipart TANPA width/height dulu (edit murni:
  //      komposisi, framing & aspek frame asli dijaga persis);
  //  (2) attempt OpenAI-compatible POST /ai/v1/images/edits;
  //  (3) FLUX.2 dev (multi-reference, identitas terkuat) sebagai kuat terakhir;
  //  (4) Model Agreement BFL disetujui OTOMATIS (pola fix Llama v1.0.41) lalu
  //      seluruh rantai diulang SEKALI;
  //  (5) setiap attempt diberi label sehingga alasan gagal terlihat di UI.
  const dataUrlToBuf = (dataUrl) => Buffer.from(String(dataUrl || "").replace(/^data:[^,]+,/, ""), "base64");
  const cfAgreeModel = async (cf, model) => {
    try {
      await cfRun(cf, model, { prompt: "agree" }, 30000);
    } catch { /* agreement percobaan — biarkan gagal diam-diam */ }
  };
  const ambilGambar = (r) => (r?.image ? `data:image/jpeg;charset=utf-8;base64,${r.image}` : null);
  const cfEditKlein = async (model, prompt, dataUrl, cf, wide) => {
    const url = `${CF_BASE}/accounts/${cf.account}/ai/run/${model}`;
    const auth = { Authorization: `Bearer ${cf.token}` };
    const body64 = String(dataUrl).split(",").pop() || "";
    const rasio = wide ? { width: 1280, height: 720 } : { width: 720, height: 1280 };
    let lastErr = null;
    const coba = async (label, eksekusi) => {
      try {
        const img = await eksekusi();
        if (img) return img;
        throw new Error("respons gambar kosong");
      } catch (err) {
        lastErr = new Error(`${label}: ${String((err && err.message) || err).slice(0, 140)}`);
        return null;
      }
    };
    const multipart = async (dgnRasio) => {
      const fd = new FormData();
      fd.append("prompt", prompt.slice(0, 1800));
      fd.append("image", new Blob([dataUrlToBuf(dataUrl)], { type: "image/jpeg" }), "frame.jpg");
      if (dgnRasio) {
        fd.append("width", String(rasio.width));
        fd.append("height", String(rasio.height));
      }
      const res = await fetch(url, { method: "POST", headers: auth, body: fd, signal: AbortSignal.timeout(180000) });
      const json = await res.json().catch(() => ({}));
      const img = ambilGambar(json?.result);
      if (res.ok && json?.success !== false && img) return img;
      throw new Error(json?.errors?.[0]?.message || `HTTP ${res.status}`);
    };
    // 1) multipart TANPA rasio — edit murni: keluaran mengikuti aspek frame asli
    const a1 = await coba("multipart", () => multipart(false));
    if (a1) return a1;
    // 2) multipart + rasio proyek (skema resmi; jaring aman moderation)
    const a2 = await coba("multipart-rasio", () => multipart(true));
    if (a2) return a2;
    // 3) JSON {prompt, image: base64}
    const a3 = await coba("json-image", async () => ambilGambar(await cfRun(cf, model, { prompt: prompt.slice(0, 1800), image: body64 }, 180000)));
    if (a3) return a3;
    // 4) JSON {prompt, images: [base64]} (nama multi-reference)
    const a4 = await coba("json-images", async () => ambilGambar(await cfRun(cf, model, { prompt: prompt.slice(0, 1800), images: [body64] }, 180000)));
    if (a4) return a4;
    // 5) OpenAI-compatible: POST /ai/v1/images/edits (multipart model+prompt+image)
    const a5 = await coba("images-edits", async () => {
      const fd = new FormData();
      fd.append("model", model);
      fd.append("prompt", prompt.slice(0, 1800));
      fd.append("image", new Blob([dataUrlToBuf(dataUrl)], { type: "image/jpeg" }), "frame.jpg");
      const res = await fetch(`${CF_BASE}/accounts/${cf.account}/ai/v1/images/edits`, { method: "POST", headers: auth, body: fd, signal: AbortSignal.timeout(180000) });
      const json = await res.json().catch(() => ({}));
      const b64 = json?.data?.[0]?.b64_json || json?.result?.image || json?.image || "";
      if (res.ok && b64) return `data:image/jpeg;charset=utf-8;base64,${b64}`;
      throw new Error(json?.error?.message || json?.errors?.[0]?.message || `HTTP ${res.status}`);
    });
    if (a5) return a5;
    throw lastErr || new Error("semua bentuk payload edit gagal");
  };
  const cfEditPoster = async (prompt, dataUrl, cf, wide) => {
    const rantai = async () => {
      try {
        return await cfEditKlein("@cf/black-forest-labs/flux-2-klein-4b", prompt, dataUrl, cf, wide);
      } catch (errKlein) {
        // 6) kuat terakhir: FLUX.2 dev — multi-reference, identitas paling kuat
        return await cfEditKlein("@cf/black-forest-labs/flux-2-dev", prompt, dataUrl, cf, wide);
      }
    };
    try {
      return await rantai();
    } catch (err) {
      // v1.0.49: Model Agreement BFL wajib disetujui SEKALI per akun (pola sama
      // dgn fix Llama v1.0.41) — setujui otomatis lalu ulang rantai SEKALI.
      if (/agree|terms|agreement|licens/i.test(String((err && err.message) || err))) {
        await cfAgreeModel(cf, "@cf/black-forest-labs/flux-2-klein-4b");
        await cfAgreeModel(cf, "@cf/black-forest-labs/flux-2-dev");
        return await rantai();
      }
      throw err;
    }
  };
  // v1.0.40: prompt poster diperbaiki — judul ASLI dari video diekstrak dan
  // diwajibkan jadi satu-satunya teks besar; kata "Hollywood" tidak dipakai lagi
  // (bocor jadi judul poster), credits/nama/logoran diblokir (tidak jadi coretan).
  const cfPosterPrompt = (prompt, deskripsi, judul) => {
    const { textFree, prompt: bersih } = bersihTextFree(prompt);
    const m = textFree ? "" : judul || (bersih.match(/judul "([^"]+)"/) || [])[1] || "";
    const judulPart = m
      ? `The ONLY large text on the poster is the movie title: "${m.slice(0, 60).toUpperCase()}" spelled exactly letter by letter, all caps, large bold typography positioned at the BOTTOM area of the poster, inside safe margins. `
      : "";
    // v1.0.41: kata "Hollywood" juga dibersihkan dari instruksi pengguna
    // (prompt default berbahasa Indonesia menyebut "film Hollywood") — jika
    // tidak, model bisa menulis HOLLYWOOD sebagai judul poster.
    const tema = bersih
      .replace(/dengan menggunakan judul "[^"]+" sebagai judul di poster\.?/i, "")
      .replace(/film\s+Hollywood/gi, "film")
      .replace(/\bHollywood\b/gi, "")
      .replace(/\s{2,}/g, " ")
      .trim();
    // v1.0.47: txt2img juga fotoreal — "blockbuster key art" mendorong model ke
    // gaya ilustrasi; kini wajib seperti foto asli (permintaan pengguna).
    return `Create ONE cinematic movie poster that looks like a REAL PHOTOGRAPH (photorealistic key art): real people with natural skin texture and realistic proportions, shot on a professional cinema camera — shallow depth of field, fine film grain; NOT an illustration: no cartoon, no anime, no drawing, no painting, no 3D render, no CGI. ${judulPart}` +
      // v1.0.45: SCENE BASIS jadi PRIORITAS TERTINGGI dan berada di awal — dulu
      // instruksi pengguna ("2-3 karakter saling berhadapan", "background kolosal")
      // mendominasi → txt2img mengarang orang/latar baru, poster terasa bukan
      // dari video. Kini karakter WAJIB orang adegan; instruksi pengguna hanya gaya.
      `SCENE BASIS (HIGHEST PRIORITY — draw EXACTLY the people and setting described below, do NOT invent new characters, faces, or locations): ${deskripsi || "dramatic cinematic scene"}. ` +
      `If the style instructions mention a number of characters, compose THE PEOPLE FROM THE SCENE in that arrangement. ` +
      `NO other words anywhere: no actor names, no credits block, no studio logos, no small text, no subtitles, no watermarks, no timestamps. ` +
      `Single cohesive composition, dramatic lighting, rich color grade. ` +
      `Style instructions (styling only — never override the scene): ${tema || "cinematic movie poster"}.`;
  };
  // v1.0.45: prompt jalur EDIT dibangun ulang — IDENTITAS ADEGAN MENANG. Dulu
  // prompt ini menempelkan cfPosterPrompt utuh (dengan instruksi pengguna
  // "2-3 karakter berhadapan", "background kolosal", "frame futuristik") → model
  // edit menerima perintah BERTENTANGAN (pertahankan subjek VS buat karakter baru)
  // → poster melenceng jauh dari video. Kini instruksi pengguna hanya diambil
  // sebagai GAYA (pencahayaan/warna/bingkai), orang & latar terkunci dari foto.
  const cfEditPrompt = (prompt, deskripsi, judul) => {
    // v1.0.46: TEXTFREE — poster art polos tanpa teks; judul ditulis app via frame
    const { textFree, prompt: bersih } = bersihTextFree(prompt);
    const m = textFree ? "" : judul || (bersih.match(/judul "([^"]+)"/) || [])[1] || "";
    const judulPart = m
      ? `The ONLY large text on the poster is the title: "${m.slice(0, 60).toUpperCase()}" spelled exactly letter by letter, all caps, large bold typography positioned at the BOTTOM area of the poster, inside safe margins. `
      : "";
    return (
      // v1.0.47: arah "FOTO ASLI + SENTUHAN AI REALISTIS" (permintaan pengguna) —
      // dulu "Redraw as ONE cinematic movie poster" membaca "poster" sebagai key art
      // BERGAMBAR → hasil kartun. Kini foto asli dipertahankan, AI hanya menyentuh gaya.
      `Transform this REAL PHOTOGRAPH into a cinematic movie poster while keeping it a REAL PHOTO — the output must look like an actual photograph, NOT an illustration. ` +
      `REAL-PHOTO LOOK (HIGHEST PRIORITY): real people with natural skin texture, real hair, real fabric, real background; shot on a professional cinema camera; NO cartoon, no anime, no drawing, no painting, no 3D render, no CGI, no plastic skin, no beauty filter. ` +
      `IDENTITY LOCK (HIGHEST PRIORITY): keep EXACTLY the same person(s) from the input photo — same number of people, same faces, hairstyle, clothing, props — and the same setting/background. ` +
      // v1.0.49: instruksi SUBTLE EDIT — dulu model boleh mere-imagine adegan walau
      // orangnya "dipertahankan" (komposisi berubah total). Kini edit-tingkat-kecil
      // diwajibkan: komposisi/framing/crop/aspek foto asli TIDAK berubah.
      `SUBTLE EDIT (img2img, HIGHEST PRIORITY): the input photo IS the poster background — keep its EXACT composition, framing, crop, camera angle, aspect ratio and subject placement; output the SAME photograph with ONLY lighting, color grade and atmosphere changed; do NOT re-imagine, re-frame, or re-draw the scene. ` +
      `Do NOT add, remove, or replace any person; do NOT invent a new location. ` +
      `If the style instructions mention a number of characters, arrange THE PEOPLE FROM THE PHOTO in that composition — never invent new people. ` +
      `Apply ONLY realistic AI touches: dramatic cinematic lighting, professional color grade, subtle atmosphere (rim light, haze, soft glow) — everything else stays the real photo. ` +
      (textFree
        ? aturanTanpaTeks + `Leave the top area and the bottom edges relatively uncluttered — the app will overlay a title there. `
        : judulPart) +
      `NO other words anywhere: no credits, no studio logos, no small text, no subtitles, no watermarks, no timestamps.` +
      (deskripsi ? ` Scene reference: ${deskripsi}.` : "")
    );
  };
  // v1.0.52: jalur OUTPAINT model edit DIHAPUS — v1.0.51 gagal total: model edit
  // CF mengarang ULANG seluruh adegan (identitas hilang, poster penuh gambar AI).
  // Pengganti: mode "aslihitam" kini KOMPOSIT di renderer — AI hanya melukis
  // LATAR KOSONG via bgOnly (txt2img, identitas mustahil rusak), adegan asli
  // digambar renderer di atasnya (lihat posterKompositCineDataURL).

  ipcMain.handle("cf:set-key", (_e, payload) => {
    try {
      const account = String(payload?.account || "").trim();
      const token = String(payload?.token || "").trim();
      if (!account || !token) return { ok: false, error: "Account ID dan API Token wajib diisi" };
      fs.mkdirSync(path.dirname(cfKeyPath), { recursive: true });
      fs.writeFileSync(cfKeyPath, JSON.stringify({ account, token }), { mode: 0o600 });
      return { ok: true };
    } catch (err) {
      return { ok: false, error: String((err && err.message) || err).slice(0, 160) };
    }
  });
  ipcMain.handle("cf:key-status", () => {
    const cf = readCFKey();
    return { hasKey: !!(cf.account && cf.token) };
  });
  ipcMain.handle("cf:clear-key", () => {
    try {
      fs.rmSync(cfKeyPath, { force: true });
      return { ok: true };
    } catch (err) {
      return { ok: false, error: String((err && err.message) || err).slice(0, 160) };
    }
  });
  // Tes Cloudflare: daftar model (0 Neuron) — validasi Account ID + Token sekaligus.
  ipcMain.handle("cf:test-key", async () => {
    const cf = readCFKey();
    if (!cf.account || !cf.token) return { ok: false, error: "Account ID / Token belum lengkap" };
    const ctrl = new AbortController();
    const to = setTimeout(() => ctrl.abort(), 20000);
    try {
      const res = await fetch(`${CF_BASE}/accounts/${cf.account}/ai/models/search?per_page=1`, {
        headers: { Authorization: `Bearer ${cf.token}` },
        signal: ctrl.signal,
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || json?.success === false) {
        const msg = json?.errors?.[0]?.message || `HTTP ${res.status}`;
        return { ok: false, error: String(msg).slice(0, 160) };
      }
      return { ok: true };
    } catch (err) {
      return { ok: false, error: String((err && err.message) || err).slice(0, 160) };
    } finally {
      clearTimeout(to);
    }
  });
  // ===== v1.0.47: MAGE.SPACE — penyedia ke-3 (per gambar ±9 Gems ≈ Rp145) =====
  // Kunci mage_sk_ disimpan lokal (mode 0600). Tes kunci TANPA biaya: POST ke
  // model yang tidak ada — bila auth lolos server menjawab 404/400/422 (model
  // tak dikenal), bila kunci salah 401/403. Tidak ada gambar digambar → 0 Gems.
  const MAGE_BASE = "https://api.mage.space/v1";
  ipcMain.handle("mage:set-key", (_e, payload) => {
    try {
      const key = String(payload?.apiKey || "").trim();
      if (!key) return { ok: false, error: "kunci kosong" };
      fs.mkdirSync(path.dirname(mageKeyPath), { recursive: true });
      fs.writeFileSync(mageKeyPath, JSON.stringify({ apiKey: key }), { mode: 0o600 });
      return { ok: true };
    } catch (err) {
      return { ok: false, error: String((err && err.message) || err).slice(0, 160) };
    }
  });
  ipcMain.handle("mage:key-status", () => ({ hasKey: !!readMageKey() }));
  ipcMain.handle("mage:clear-key", () => {
    try {
      fs.rmSync(mageKeyPath, { force: true });
      return { ok: true };
    } catch (err) {
      return { ok: false, error: String((err && err.message) || err).slice(0, 160) };
    }
  });
  ipcMain.handle("mage:test-key", async () => {
    const mk = readMageKey();
    if (!mk) return { ok: false, error: "kunci belum dipasang" };
    // v1.1.7: tes JUJUR & GRATIS via GET /v1/account (dok resmi mage.space — saldo
    // akun, 0 Gems terpakai). Dulu: POST model palsu lalu "selain 401/403 = valid" —
    // 402 payment_required ikut dilaporkan "kunci valid" padahal API akun TERKUNCI
    // (v1.1.7 terbukti: bonus Gems pendaftaran hanya berlaku di aplikasi web Mage,
    // bukan API → tes hijau, generasi gagal. Laporkan 402 dengan pesan yang benar.)
    const pesan402 =
      "Kunci VALID, tapi API Mage belum aktif di akun ini: bonus Gems pendaftaran hanya berlaku di APLIKASI WEB mage.space, tidak di API. Lakukan 1 pembayaran (Gem pack/plan) di https://www.mage.space/gems lalu klik Buat Ulang Poster.";
    const hr = { Authorization: `Bearer ${mk}` };
    const ctrl = new AbortController();
    const to = setTimeout(() => ctrl.abort(), 20000);
    try {
      const res = await fetch(`${MAGE_BASE}/account`, { headers: hr, signal: ctrl.signal });
      if (res.status === 401 || res.status === 403) return { ok: false, error: "Kunci Mage salah/kedaluwarsa" };
      if (res.status === 402) return { ok: false, error: pesan402 };
      if (res.ok) {
        const js = await res.json().catch(() => ({}));
        const gems = js?.gems ?? js?.gems_balance ?? js?.balance ?? js?.account?.gems;
        return { ok: true, gems: typeof gems === "number" ? Math.round(gems) : undefined };
      }
      // endpoint saldo tak lagi ada (404 dll) → jatuh ke cara lama: POST model palsu
      const res2 = await fetch(`${MAGE_BASE}/nova-tes-koneksi/generate`, {
        method: "POST",
        headers: { ...hr, "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: "test", model_id: "nova-tes-koneksi" }),
        signal: ctrl.signal,
      });
      if (res2.status === 401 || res2.status === 403) return { ok: false, error: "Kunci Mage salah/kedaluwarsa" };
      if (res2.status === 402) return { ok: false, error: pesan402 };
      // 404/400/422 = model tak dikenal TAPI auth lolos → kunci valid (0 Gems)
      return { ok: true };
    } catch (err) {
      return { ok: false, error: String((err && err.message) || err).slice(0, 160) };
    } finally {
      clearTimeout(to);
    }
  });
  // v1.0.55: penyedia ke-4 MiniMax H3 — tes koneksi via GET /v1/models (gratis,
  // 0 kredit) — 401/403 = kunci salah, selain itu auth lolos.
  ipcMain.handle("minimax:set-key", (_e, payload) => {
    try {
      const key = String(payload?.apiKey || "").trim();
      if (!key) return { ok: false, error: "kunci kosong" };
      fs.mkdirSync(path.dirname(minimaxKeyPath), { recursive: true });
      fs.writeFileSync(minimaxKeyPath, JSON.stringify({ apiKey: key }), { mode: 0o600 });
      return { ok: true };
    } catch (err) {
      return { ok: false, error: String((err && err.message) || err).slice(0, 160) };
    }
  });
  ipcMain.handle("minimax:key-status", () => ({ hasKey: !!readMiniMaxKey() }));
  ipcMain.handle("minimax:clear-key", () => {
    try {
      fs.rmSync(minimaxKeyPath, { force: true });
      return { ok: true };
    } catch (err) {
      return { ok: false, error: String((err && err.message) || err).slice(0, 160) };
    }
  });
  ipcMain.handle("minimax:test-key", async () => {
    const mk = readMiniMaxKey();
    if (!mk) return { ok: false, error: "kunci belum dipasang" };
    const ctrl = new AbortController();
    const to = setTimeout(() => ctrl.abort(), 20000);
    try {
      const res = await fetch("https://api.minimax.io/v1/models", {
        method: "GET",
        headers: { Authorization: `Bearer ${mk}` },
        signal: ctrl.signal,
      });
      if (res.status === 401 || res.status === 403) return { ok: false, error: "Kunci MiniMax salah/kedaluwarsa" };
      return { ok: true };
    } catch (err) {
      return { ok: false, error: String((err && err.message) || err).slice(0, 160) };
    } finally {
      clearTimeout(to);
    }
  });
  // v1.2.29: penyedia ke-7 Pollinations.ai — kunci sk_ disimpan lokal (0600),
  // pola persis MiniMax. v1.2.31: tes kunci = gambar mini 64x64 model Klein
  // (murah & cepat);
  // TANPA kunci = tes jalur anonim (layanan terjangkau, tanpa menggambar besar).
  ipcMain.handle("plgn:set-key", (_e, payload) => {
    try {
      const key = String(payload?.apiKey || "").trim();
      if (!key) return { ok: false, error: "kunci kosong" };
      fs.mkdirSync(path.dirname(pollinationsKeyPath), { recursive: true });
      fs.writeFileSync(pollinationsKeyPath, JSON.stringify({ apiKey: key }), { mode: 0o600 });
      return { ok: true };
    } catch (err) {
      return { ok: false, error: String((err && err.message) || err).slice(0, 160) };
    }
  });
  ipcMain.handle("plgn:key-status", () => ({ hasKey: !!readPollinationsKey() }));
  ipcMain.handle("plgn:clear-key", () => {
    try {
      fs.rmSync(pollinationsKeyPath, { force: true });
      return { ok: true };
    } catch (err) {
      return { ok: false, error: String((err && err.message) || err).slice(0, 160) };
    }
  });
  ipcMain.handle("plgn:test-key", async () => {
    const pk = readPollinationsKey();
    const ctrl = new AbortController();
    const to = setTimeout(() => ctrl.abort(), 45000);
    try {
      const url = pk
        ? "https://gen.pollinations.ai/image/cinematic%20poster%20ping?model=klein&width=64&height=64&nologo=true"
        : "https://image.pollinations.ai/prompt/cinematic%20poster%20ping?model=klein&width=64&height=64&nologo=true";
      const res = await fetch(url, { headers: pk ? { Authorization: `Bearer ${pk}` } : {}, signal: ctrl.signal });
      if (res.status === 401 || res.status === 403) return { ok: false, error: "Kunci Pollinations salah/kedaluwarsa" };
      if (!res.ok) return { ok: false, error: `Pollinations HTTP ${res.status}` };
      await res.arrayBuffer().catch(() => null);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: String((err && err.message) || err).slice(0, 160) };
    } finally {
      clearTimeout(to);
    }
  });

  // v1.0.60: referensi jendela utama (diisi saat createWindow) utk push status
  // Studio Mivo ke renderer
  let jendelaUtama = null;

  // ===== v1.0.56: JEMBATAN MIVO — jalur semi-otomatis via web mivo.com =====
  // Mivo tidak punya API publik, jadi: app menyiapkan SEMUA otomatis (folder
  // NOVACUT-Mivo + frame referensi + prompt FINAL tersalin ke clipboard + buka
  // studio Mivo), pengguna hanya paste → generate → unduh hasil ke folder;
  // poll scan folder tiap 3 dtk otomatis mengambil gambar terbaru → lanjut jadi
  // cover. Tanpa kunci API, memakai kredit Mivo (QRIS), sesuai ketentuan Mivo.
  let mivoBridge = null; // { id, dir, startedAt } — satu jembatan aktif
  let mivoGiliranN = 0; // v1.0.63: penghitung giliran poster Mivo sesi ini (batch = bergilir satu per satu)
  const mivoDir = () => {
    let base = app.getPath("userData");
    try {
      base = app.getPath("documents") || base;
    } catch {}
    const dir = path.join(base, "NOVACUT-Mivo");
    try {
      fs.mkdirSync(dir, { recursive: true });
    } catch {}
    return dir;
  };
  ipcMain.handle("mivo:bridge-start", (_e, payload) => {
    try {
      const dir = mivoDir();
      const { textFree: mf, prompt: mp } = bersihTextFree(String(payload?.prompt || ""));
      // v1.2.1: ekor fotoreal TIDAK DIGANDAKAN — template Mivo/Mage v1.2.1 dari
      // covers.ts sudah membawa ekor "REAL PHOTOGRAPH…" bila judul tersedia;
      // tambahkan hanya bila belum ada.
      const ekorFoto = /real photograph/i.test(mp) ? "" : ` The result must look like a REAL PHOTOGRAPH (photorealistic) — no cartoon, no anime, no illustration, no 3D render.`;
      const promptFinal =
        mp +
        (mf ? ` ${aturanTanpaTeks}` : "") +
        ekorFoto;
      // frame referensi ditulis ke folder (awalan REFERENSI- agar tak dianggap hasil)
      const src = String(payload?.image || "");
      const b64 = src.startsWith("data:") ? src.slice(src.indexOf(",") + 1) : "";
      // v1.0.64: BERSIHKAN FOLDER NOVACUT-Mivo di awal TIAP giliran (permintaan
      // pengguna: "gambar poster yang sudah dipakai di video pertama dihapus dulu
      // dari dalam folder NOVACUT-Mivo, baru kemudian buka browser Mivo untuk
      // buat poster baru untuk video ke dua") — HASIL-* lama + REFERENSI-* lama
      // dihapus → folder bersih, poster lama tak mungkin terpanen lagi
      try {
        for (const f of fs.readdirSync(dir)) {
          if (/^HASIL-|^REFERENSI-/.test(f)) {
            try { fs.unlinkSync(path.join(dir, f)); } catch {}
          }
        }
      } catch {}
      if (b64) fs.writeFileSync(path.join(dir, "REFERENSI-frame.png"), Buffer.from(b64, "base64"));
      clipboard.writeText(promptFinal.slice(0, 6000));
      mivoBridge = { id: `mivo-${Date.now()}`, dir, startedAt: Date.now() };
      // v1.0.63: giliran poster — batch 3 video kini diproses SATU per satu
      // (antrean FIFO di renderer) → frame yang dikirim dijamin milik video yang
      // sedang digiliran; judul video ditampilkan agar pengguna tahu giliran siapa
      mivoGiliranN += 1;
      const mJudul = (promptFinal.match(/dengan judul "([^"]{1,300})"/) || [])[1] || "";
      statusMivo(`🎬 Poster Mivo giliran #${mivoGiliranN}${mJudul ? ` — video "${mJudul.slice(0, 70)}"` : ""} — frame + prompt dikirim ke studio…`, true);
      // v1.0.60: buka STUDIO MIVO DALAM APP (login tersimpan) + otomasi best-effort:
      // pilih model (film → FLUX Klein, musik → Minimax H3), isi prompt, unggah
      // frame, klik Generate — langkah yang selector-nya tidak kena lanjut manual
      // (prompt sudah di clipboard, frame sudah di folder).
      const modelMivo = String(payload?.model || "film") === "musik" ? "musik" : "film";
      bukaStudioMivo(modelMivo, promptFinal.slice(0, 6000), b64);
      return { ok: true, id: mivoBridge.id, dir, prompt: promptFinal.slice(0, 6000) };
    } catch (err) {
      return { ok: false, error: String((err && err.message) || err).slice(0, 160) };
    }
  });
  ipcMain.handle("mivo:bridge-poll", async (_e, payload) => {
    const b = mivoBridge;
    if (!b || String(payload?.id || "") !== b.id) return { done: true, error: "jembatan Mivo tidak aktif — klik Buat Ulang Poster lagi" };
    // v1.0.62: info tunggu tiap 30 dtk — pengguna tahu app masih menunggu gambar
    // jadi di studio Mivo (bukan diam tak berarti)
    if (Date.now() - (b.pushWait || 0) > 30000) {
      b.pushWait = Date.now();
      statusMivo(`⏳ Menunggu Mivo menggambar… (${Math.round((Date.now() - b.startedAt) / 1000)} dtk — hasil dipanen otomatis begitu jadi)`, false);
    }
    // v1.0.65: OTOMASI COBA ULANG — bila jendela studio terbuka tetapi otomasi
    // belum pernah menyala (pemicu did-navigate terlewat / halaman lambat dimuat),
    // picu ulang dari poll tiap ±15 dtk. Dulu studio bisa terbuka kosong SELAMANYA
    // (tanpa unggahan frame, tanpa prompt, tanpa Generate — persis video bukti
    // pengguna v1.0.64) sambil export & split menunggu terblokir di "Menyiapkan cover".
    if (mivoStudioWin && !mivoStudioWin.isDestroyed() && mivoStudioOtomasi && !mivoStudioOtomasi.selesai.has("otomasi")) {
      if (Date.now() - (mivoStudioOtomasi.cobaOtomasiT || 0) > 15000) {
        mivoStudioOtomasi.cobaOtomasiT = Date.now();
        jalankanOtomasi();
      }
    }
    // v1.0.60/68: PANEN HASIL dari halaman studio — pertahanan 3 LAPIS agar
    // poster lama MUSTAHIL terpanen (penyebab cover tertukar antar video):
    //  L1 PENGAMAT MUTASI: kandidat wajib img yang MUNCUL/berubah src SETELAH
    //     otomasi mulai (window.__ncPanen) — poster lama di History/kanvas tidak
    //     lolos, betapapun lambat ia dimuat atau URL-nya berbentuk apa pun;
    //  L2 SHA256 BYTE: kandidat yang byte-nya persis sama dgn poster terpanen
    //     ditolak (fetch Node — tanpa CORS);
    //  L3 SIDIK PIKSEL: kandidat dgn aHash 8×8 kembar dgn poster tercatat
    //     (jarak Hamming ≤ 8 — tahan resampling) ditolak. Kandidat ditolak
    //     dicatat URL-nya lalu poll LANJUT MENUNGGU hasil yang benar-benar baru.
    if (mivoStudioWin && !mivoStudioWin.isDestroyed()) {
      try {
        const lamaUrl = mivoStudioOtomasi?.selesaiImg;
        const urls = await mivoStudioWin.webContents.executeJavaScript(
          `(async () => { const lama = new Set(${JSON.stringify(lamaUrl ? [...lamaUrl] : [])}); const panen = window.__ncPanen || new Map(); const out = []; try { for (const img of document.querySelectorAll("img")) { try { if (img.naturalWidth >= 512 && img.naturalHeight >= 512 && /^https?:/i.test(img.src) && !lama.has(img.src) && panen.has(img.src)) out.push({ s: img.src, a: img.naturalWidth * img.naturalHeight }); } catch {} } } catch {} return out; })()`,
          true,
        );
        const baru = (urls || [])
          .filter((u) => u && u.s && !/logo|icon|avatar|banner|thumb|sprite/i.test(u.s))
          .sort((a, z) => z.a - a.a)[0];
        if (baru) {
          const r = await fetch(baru.s, { signal: AbortSignal.timeout(30000) });
          if (r.ok) {
            const ab = await r.arrayBuffer();
            if (ab.byteLength > 30000) {
              const buf = Buffer.from(ab);
              const sha = crypto.createHash("sha256").update(buf).digest("hex");
              const catatLama = () => {
                try { mivoStudioOtomasi?.selesaiImg?.add(baru.s); } catch {}
              };
              if (mivoStudioOtomasi?.selesaiBytes?.has(sha)) {
                // L2: byte persis sama dgn poster yang sudah dipanen → poster lama
                catatLama();
                statusMivo("🔍 kandidat panen = poster lama (byte sama) — diabaikan, lanjut menunggu hasil BARU…", false);
              } else {
                // L3: sidik piksel dari BYTE kandidat (di-hash di halaman via
                // dataURL — tanpa CORS; v1.0.66 pakai fetch cors yang selalu gagal)
                const h = await sidikDariBytes(buf);
                if (h && hashSudahAda(h)) {
                  catatLama();
                  mivoStudioOtomasi.selesaiHash = mivoStudioOtomasi.selesaiHash || [];
                  mivoStudioOtomasi.selesaiHash.push(h);
                  statusMivo("🔍 kandidat panen = poster lama (sidik piksel sama) — diabaikan, lanjut menunggu hasil BARU…", false);
                } else {
                  const ct = (r.headers.get("content-type") || "image/jpeg").split(";")[0];
                  // terima → catat URL + sidik + sha SELAMANYA: poster yang sama
                  // tak bisa terpanen dua kali, kapan pun dan dalam URL apa pun
                  try { mivoStudioOtomasi?.selesaiImg?.add(baru.s); } catch {}
                  if (h) {
                    mivoStudioOtomasi.selesaiHash = mivoStudioOtomasi.selesaiHash || [];
                    mivoStudioOtomasi.selesaiHash.push(h);
                  }
                  try { mivoStudioOtomasi?.selesaiBytes?.add(sha); } catch {}
                  // v1.0.62: hasil juga DISIMPAN ke folder NOVACUT-Mivo (HASIL-*.jpg/png)
                  const extH = ct.indexOf("png") >= 0 ? "png" : ct.indexOf("webp") >= 0 ? "webp" : "jpg";
                  try { fs.writeFileSync(path.join(b.dir, `HASIL-${Date.now()}.${extH}`), buf); } catch {}
                  mivoBridge = null;
                  statusMivo(`✓ Hasil BARU Mivo dipanen (sidik ${h || "n/a"}; ${Math.round(buf.length / 1024)} KB) + disimpan ke folder NOVACUT-Mivo!`, true);
                  // v1.0.63: hasil sudah masuk app → tutup studio otomatis (giliran
                  // berikutnya membuka lagi sendiri; export/split lanjut tanpa menunggu)
                  tutupStudioMivoOtomatis();
                  return { done: true, image: `data:${ct};base64,${buf.toString("base64")}` };
                }
              }
            }
          }
        }
      } catch {}
    }
    // scan folder: gambar TERBARU yang dibuat setelah jembatan dimulai
    try {
      const kandidat = fs
        .readdirSync(b.dir)
        .filter((f) => /\.(png|jpe?g|webp)$/i.test(f) && !f.startsWith("REFERENSI-") && !f.startsWith("."))
        .map((f) => {
          try {
            const p = path.join(b.dir, f);
            return { p, m: fs.statSync(p).mtimeMs };
          } catch {
            return null;
          }
        })
        .filter(Boolean)
        .filter((x) => x.m >= b.startedAt - 2000)
        .sort((a, z) => z.m - a.m);
      if (kandidat.length) {
        try {
          const buf = fs.readFileSync(kandidat[0].p);
          if (buf.length > 1024) {
            const ext = path.extname(kandidat[0].p).toLowerCase();
            const ct = ext === ".jpg" || ext === ".jpeg" ? "image/jpeg" : ext === ".webp" ? "image/webp" : "image/png";
            mivoBridge = null;
            // v1.0.63: hasil dari folder juga berarti selesai → tutup studio otomatis
            tutupStudioMivoOtomatis();
            return { done: true, image: `data:${ct};base64,${buf.toString("base64")}` };
          }
        } catch {
          // file masih ditulis (unduhan setengah jadi) — tunggu poll berikutnya
        }
      }
    } catch {
      // folder belum siap dibaca — tunggu poll berikutnya
    }
    if (Date.now() - b.startedAt > 12 * 60 * 1000) {
      mivoBridge = null;
      return { done: true, error: "waktu tunggu jembatan Mivo habis (12 menit) — klik Buat Ulang Poster lagi" };
    }
    return { done: false };
  });
  ipcMain.handle("mivo:open-folder", () => {
    try {
      const dir = mivoDir();
      shell.openPath(dir);
      return { ok: true, dir };
    } catch (err) {
      return { ok: false, error: String((err && err.message) || err).slice(0, 160) };
    }
  });
  // ===== v1.0.60: STUDIO MIVO DALAM APP — browser mandiri dgn sesi persist =====
  // Jendela Electron biasa yang memuat mivo.com; sesi login disimpan di partisi
  // persist:mivo → login cukup SEKALI. Saat jembatan Mivo membawa prompt+frame,
  // otomasi best-effort berjalan di /generate/studio: pilih model, isi prompt,
  // unggah REFERENSI-frame.png, klik Generate. Langkah yang selector-nya tidak
  // kena → pengguna lanjut manual (clipboard & folder sudah disiapkan). Hasil
  // dipanen 2 cara: scan folder (sudah ada) + panen img besar baru di halaman.
  let mivoStudioWin = null;
  let mivoStudioOtomasi = null; // { model, prompt, imageB64, selesai:Set, selesaiImg:Set }
  const statusMivo = (pesan, ok) => {
    try {
      jendelaUtama?.webContents?.send?.("mivo:studio-status", { pesan, ok: !!ok, t: Date.now() });
    } catch {}
  };
  // v1.0.63: TUTUP STUDIO MIVO OTOMATIS setelah hasil poster masuk ke app —
  // permintaan pengguna: "begitu sudah selesai gambarnya dan masuk ke aplikasi
  // maka browsernya otomatis ter-close dan proses export & split berjalan".
  // Sesi login tetap tersimpan di partisi persist:mivo → giliran poster
  // berikutnya (video ke-2, ke-3, …) membuka studio lagi otomatis. Jendela yang
  // dibuka manual tanpa otomasi (tombol "Studio Mivo dalam app" saja) tidak ikut
  // ditutup — hanya jendela yang sedang menjalankan otomasi jembatan.
  const tutupStudioMivoOtomatis = (tundaMs = 4000) => {
    const w = mivoStudioWin;
    if (!w || w.isDestroyed() || !mivoStudioOtomasi) return;
    setTimeout(() => {
      try {
        if (!w.isDestroyed()) {
          w.close();
          statusMivo("✓ Studio Mivo ditutup otomatis — hasil sudah masuk app (login tersimpan utk giliran berikutnya)", false);
        }
      } catch {}
    }, tundaMs);
  };
  // v1.0.61: skrip otomasi dirombak mengikuti ALUR ASLI studio Mivo (panduan
  // pengguna): pilih "AI Image" → "add reference image to enable edit mode"
  // (unggah frame) → pilih model FLUX 3 Klein / Minimax H3 → isi prompt →
  // scroll ke paling bawah → klik "Generate image". KOTAK PROMPT BARU AKTIF
  // SETELAH GAMBAR REFERENSI DITAMBAHKAN — dulu prompt diisi duluan (sebelum
  // unggah) sehingga selalu gagal, itulah sebabnya prompt tak pernah sampai ke
  // Mivo. Kini unggah dulu, tunggu edit mode, baru prompt diisi (dicoba ulang
  // sampai 4× selagi UI siap). Semua langkah best-effort async di satu skrip.
  const skripOtomasi = (regModel, promptJson, imgJson, skipGenJson) => `(async () => {
    const res = { aiImage: false, model: false, prompt: false, image: false, generate: false, catatan: [] };
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const tampil = (e) => e && e.offsetParent !== null;
    const klik = (re) => {
      const els = [...document.querySelectorAll('button,[role="button"],li,div,span,label')].filter((e) => tampil(e) && re.test((e.textContent || "").trim()) && (e.textContent || "").trim().length < 90);
      els.sort((a, b) => (a.textContent || "").length - (b.textContent || "").length);
      if (els[0]) { els[0].click(); return true; }
      return false;
    };
    // v1.0.73: klik NYATA (urutan pointer+mouse+click) — dipakai langkah lain
    const klikNyata = (el) => {
      const r = el.getBoundingClientRect();
      const o = { bubbles: true, cancelable: true, clientX: r.x + r.width / 2, clientY: r.y + r.height / 2, view: window };
      for (const t of ["pointerdown", "mousedown", "pointerup", "mouseup", "click"]) {
        try { el.dispatchEvent(t.indexOf("pointer") === 0 && window.PointerEvent ? new PointerEvent(t, o) : new MouseEvent(t, o)); } catch {}
      }
    };
    const ungguh = (inp) => {
      const b64 = ${imgJson};
      if (!inp || !b64) return false;
      const bin = atob(b64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const f = new File([bytes], "REFERENSI-frame.png", { type: "image/png" });
      const dt = new DataTransfer();
      dt.items.add(f);
      inp.files = dt.files;
      inp.dispatchEvent(new Event("change", { bubbles: true }));
      return true;
    };
    try { res.aiImage = klik(/ai\\s*image/i); } catch (e) { res.catatan.push("ai-image: " + e.message); }
    await sleep(1200);
    try {
      if (ungguh([...document.querySelectorAll('input[type="file"]')].filter(tampil)[0] || document.querySelector('input[type="file"]'))) {
        res.image = true;
      } else {
        try { if (klik(/add\\s*reference/i)) await sleep(1500); } catch {}
        res.image = ungguh(document.querySelector('input[type="file"]'));
      }
    } catch (e) { res.catatan.push("gambar: " + e.message); }
    await sleep(2500);
    // v1.0.74: HANYA kartu target yang aktif — SEMUA kartu model lain WAJIB 0.
    // Keluhan pengguna v1.0.73: Minimax H3 berhasil di-set 1, TAPI FLUX 3 Klein
    // juga tetap 1 → 2 gambar dibuat sekaligus (dobel tagihan). Penyebab: batas
    // teks kartu 400 karakter terlalu ketat — kartu FLUX yang TERBUKA memuat
    // teks bantuan ("Prompt rewrite. FLUX 3 Klein expands your prompt…") jadi
    // pendahulu select FLUX melebihi 400 → kartu tak dikenali → FLUX tak pernah
    // di-nol-kan. Kini: (1) batas teks 2000 karakter + naik maks 8 level;
    // (2) SEMUA kartu model lain (FLUX/Minimax/Seedream/Z-Image/GPT Image)
    // di-set 0 — hanya select PENGHITUNG (punya opsi 0 DAN 1) yang disentuh,
    // dropdown Aspect/Resolution/Format aman; (3) tiap set diverifikasi dari
    // sel.value & diulang 3×; (4) Generate DILEWATI bila target tak bisa di-set
    // 1 ATAU ada kartu lain tetap aktif (penjaga dobel tagihan).
    try {
      const inginMusik = ${skipGenJson} === true;
      const reIngin = inginMusik ? /minimax\\s*h3|minimax|hailuo/i : /flux\\s*3?\\s*klein|flux/i;
      const reNamaLain = inginMusik ? /flux|klein|seedream|z-image|gpt\\s*image/i : /minimax|hailuo|seedream|z-image|gpt\\s*image/i;
      const reModelApa = /flux|klein|minimax|hailuo|seedream|z-image|gpt\\s*image/i;
      const kartuSel = (sel, re, tolak) => {
        let el = sel;
        for (let up = 0; up < 8 && el; up++) {
          const t = (el.textContent || "").trim();
          if (t.length < 2000 && re.test(t) && !(tolak && tolak.test(t))) return true;
          el = el.parentElement;
        }
        return false;
      };
      const adaNilai = (sel, v) => [...(sel.options || [])].some((o) => String(o.value) === String(v) || (o.textContent || "").trim() === String(v));
      const setSel = (sel, v) => {
        Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, "value").set.call(sel, String(v));
        sel.dispatchEvent(new Event("input", { bubbles: true }));
        sel.dispatchEvent(new Event("change", { bubbles: true }));
        return String(sel.value) === String(v);
      };
      // 1) kartu TARGET → 1 (verifikasi dari sel.value, ulang 3×)
      for (let i = 0; i < 3 && !res.model; i++) {
        const km = [...document.querySelectorAll("select")].filter((s) => tampil(s) && adaNilai(s, "1") && kartuSel(s, reIngin, reNamaLain))[0];
        if (km) res.model = setSel(km, "1");
        if (!res.model) await sleep(600);
      }
      await sleep(700);
      // 2) SEMUA kartu model LAIN → 0 (hanya select penghitung — punya opsi 0 & 1;
      // kartu target dijaga lewat tolak=reIngin agar tidak ikut dinolkan)
      for (let i = 0; i < 3; i++) {
        const sisa = [...document.querySelectorAll("select")].filter((s) => tampil(s) && adaNilai(s, "0") && adaNilai(s, "1") && String(s.value) !== "0" && kartuSel(s, reModelApa, reIngin));
        if (!sisa.length) break;
        for (const sel of sisa) setSel(sel, "0");
        await sleep(600);
      }
      res.lainAktif = [...document.querySelectorAll("select")].some((s) => tampil(s) && adaNilai(s, "0") && adaNilai(s, "1") && String(s.value) !== "0" && kartuSel(s, reModelApa, reIngin));
      if (res.lainAktif) res.catatan.push("kartu model lain (" + (inginMusik ? "FLUX 3 Klein" : "Minimax H3") + ") masih aktif — tak bisa di-nol-kan otomatis");
      if (!res.model) res.catatan.push("dropdown angka model " + (inginMusik ? "Minimax H3" : "FLUX 3 Klein") + " tidak ketemu / tak bisa di-set ke 1");
    } catch (e) { res.catatan.push("model: " + e.message); }
    await sleep(800);
    try {
      const val = ${promptJson};
      for (let i = 0; i < 4 && !res.prompt && val; i++) {
        const ta = [...document.querySelectorAll('textarea,[contenteditable="true"],[contenteditable=""],input[type="text"]')].filter(tampil)[0];
        if (ta) {
          if (ta.tagName === "TEXTAREA" || ta.tagName === "INPUT") {
            const proto = ta.tagName === "TEXTAREA" ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype;
            Object.getOwnPropertyDescriptor(proto, "value").set.call(ta, val);
          } else { ta.textContent = val; }
          ta.dispatchEvent(new Event("input", { bubbles: true }));
          ta.dispatchEvent(new Event("change", { bubbles: true }));
          res.prompt = true;
        } else await sleep(2000);
      }
    } catch (e) { res.catatan.push("prompt: " + e.message); }
    // v1.0.74: PENJAGA KREDIT diperluas — Generate TIDAK diklik bila (a) model
    // target tak bisa di-set 1, ATAU (b) kartu model lain masih aktif (angka
    // ≠ 0) → dobel tagihan 2 gambar. Pengguna atur manual (angka 1 HANYA di
    // kartu target, kartu lain 0) lalu klik Generate — hasil tetap dipanen
    // otomatis oleh pengamat (jendela tetap terbuka, poll tetap jalan).
    const skipGen = ${skipGenJson} === true && (!res.model || !!res.lainAktif);
    try {
      // v1.0.62: TOMBOL GENERATE DITARGET PASTI + SCROLL KE TOMBOL + KLIK NYATA
      // (video pengguna: panel studio menggulir di KONTAINER DALAM, jadi
      // window.scrollTo tak berguna; klik elemen terpendek yg mengandung
      // "generate" juga mudah salah sasaran → tombol "Generate 1 image
      // (2 credits)" tidak pernah tertekan). Kini: cari tombol persis
      // /generate <angka> image/, scrollIntoView ke tombolnya, klik dgn urutan
      // event pointer+mouse+click, lalu pastikan tombol berubah/disabled —
      // dicoba ulang sampai 3× sebelum menyerah.
      const tombolGen = () => {
        const k = [...document.querySelectorAll('button,[role="button"],input[type="button"],input[type="submit"]')].filter((e) => tampil(e) && /generate\\s*(\\d+)?\\s*image/i.test((e.textContent || e.value || "").trim()));
        k.sort((a, b) => (a.textContent || "").length - (b.textContent || "").length);
        return k[0] || null;
      };
      // v1.0.72: klikNyata kini helper global di atas (dipakai model + generate)
      let tb = tombolGen();
      if (!tb) {
        const gen = [...document.querySelectorAll('button,[role="button"]')].filter((e) => tampil(e) && /^generate/i.test((e.textContent || "").trim()));
        gen.sort((a, b) => (a.textContent || "").length - (b.textContent || "").length);
        tb = gen[0] || null;
      }
      if (tb && !skipGen) {
        try { tb.scrollIntoView({ behavior: "smooth", block: "center" }); } catch {}
        await sleep(900);
        const teks0 = (tb.textContent || "").trim();
        for (let i = 0; i < 3 && !res.generate; i++) {
          klikNyata(tb);
          await sleep(1500);
          const el2 = tombolGen();
          const teks2 = el2 ? (el2.textContent || "").trim() : "";
          if (!el2 || el2.disabled || teks2 !== teks0) res.generate = true;
        }
      }
    } catch (e) { res.catatan.push("generate: " + e.message); }
    try { window.__ncPanenTGen = Date.now(); } catch (e) {}
    return res;
  })()`;
  const jalankanOtomasi = async () => {
    if (!mivoStudioWin || mivoStudioWin.isDestroyed() || !mivoStudioOtomasi) return;
    const o = mivoStudioOtomasi;
    try {
      const url = mivoStudioWin.webContents.getURL() || "";
      if (!/mivo\.com/i.test(url)) return;
      if (!/studio/i.test(url)) {
        statusMivo("⏳ Menunggu halaman studio — login dulu bila diminta (login tersimpan)…", false);
        return;
      }
      if (o.selesai.has("otomasi")) return;
      o.selesai.add("otomasi");
      statusMivo("🤖 Otomasi dimulai: AI Image → unggah referensi → model → prompt → Generate…", true);
      // v1.0.68: pasang pengamat mutasi SEBELUM Generate — hanya img yang muncul/
      // berubah src SETELAH titik ini yang bisa dianggap hasil generasi
      try {
        const pasang = await mivoStudioWin.webContents.executeJavaScript(skripPanenBaru, true);
        if (pasang === "ok") statusMivo("👀 Pengamat hasil terpasang — hanya gambar yang MUNCUL SETELAH Generate yang dipanen", false);
      } catch {}
      // v1.0.72: model MUSIK — regex diperluas (Minimax H3 / MiniMax-H3 /
      // Hailuo — nama keluarga model MiniMax di daftar studio) + argumen
      // skipGen: bila model musik GAGAL dipilih otomatis, Generate TIDAK
      // diklik (poster dgn model salah = kredit terbuang); pengguna pilih
      // manual di daftar model, hasil tetap dipanen otomatis.
      const inginMusik = o.model === "musik";
      const regModel = inginMusik ? "/minimax\\s*h3|minimax|hailuo/i" : "/flux\\s*3?\\s*klein|flux/i";
      const r = await mivoStudioWin.webContents.executeJavaScript(skripOtomasi(regModel, JSON.stringify(o.prompt || ""), JSON.stringify(o.imageB64 || ""), JSON.stringify(inginMusik)), true);
      if (r) {
        statusMivo(r.aiImage ? "✓ Mode AI Image dipilih otomatis" : "○ Tab AI Image tak diklik (kemungkinan sudah aktif)", !!r.aiImage);
        statusMivo(r.image ? "✓ Frame referensi terunggah — edit mode aktif" : "⚠ Upload manual: Add reference image → REFERENSI-frame.png di folder NOVACUT-Mivo", !!r.image);
        statusMivo(r.model && !r.lainAktif ? `✓ Model dipilih otomatis${inginMusik ? " — kartu Minimax H3 = 1, kartu FLUX 3 Klein = 0 (hanya 1 model aktif)" : " — kartu FLUX 3 Klein = 1, kartu lain = 0"}` : (r.lainAktif ? `⚠ Kartu ${inginMusik ? "FLUX 3 Klein" : "Minimax H3"} masih aktif (angka ≠ 0) — Generate OTOMATIS DILEWATI agar tidak dobel tagihan (2 gambar). Ubah manual: angka 1 HANYA di kartu ${inginMusik ? "Minimax H3" : "FLUX 3 Klein"}, kartu lain angka 0, lalu klik Generate — hasil tetap dipanen otomatis.` : (inginMusik ? "⚠ Dropdown angka Minimax H3 TIDAK bisa di-set otomatis — Generate OTOMATIS DILEWATI agar tidak memakai model salah. Ubah manual: kartu Minimax H3 → angka 1, kartu FLUX 3 Klein → angka 0, lalu klik Generate — hasil tetap dipanen otomatis." : "⚠ Atur manual: kartu FLUX 3 Klein → angka 1 di dropdown-nya (model gagal di-set otomatis)"), !!r.model && !r.lainAktif));
        statusMivo(r.prompt ? "✓ Prompt terkirim ke studio Mivo otomatis" : "⚠ Paste prompt manual (Ctrl+V — prompt sudah di clipboard)", !!r.prompt);
        statusMivo(r.generate ? "✓ Tombol Generate 1 image diklik — menunggu gambar jadi (dipanen otomatis)…" : (inginMusik && (!r.model || r.lainAktif) ? "○ Generate otomatis DILEWATI (aturan model belum pas) — angka 1 HANYA di kartu Minimax H3, kartu lain angka 0, lalu klik Generate; hasil tetap dipanen" : "⚠ Klik \"Generate 1 image (2 credits)\" manual di dasar panel (gagal diklik otomatis)"), true);
        if (Array.isArray(r.catatan) && r.catatan.length) statusMivo("catatan: " + r.catatan.join("; "), false);
      }
      // catat semua img besar yang SUDAH ada (URL + SIDIK PIKSEL) → hanya img
      // BENAR-BENAR BARU yang dianggap hasil
      await snapshotImgLama();
    } catch (e) {
      statusMivo("otomasi: " + String((e && e.message) || e).slice(0, 120), false);
    }
  };
  // v1.0.68: SIDIK PIKSEL TANPA CORS — v1.0.66 menghitung hash via fetch(mode
  // "cors") DI DALAM HALAMAN; CDN Mivo ternyata tidak mengirim header CORS →
  // fetch gagal diam-diam → hash selalu kosong → penjaga piksel MATI → poster
  // lama di History (URL berbeda, ukuran beda) lolos dan terpanena tiap giliran
  // → SEMUA video memakai poster video PERTAMA (keluhan pengguna v1.0.67:
  // "cover yang pertama tetap di pakai pada video ke 2 dan seterusnya"). Kini
  // BYTE gambar diunduh oleh MAIN (fetch Node — tidak kenal CORS) lalu
  // dikirim ke halaman sebagai dataURL → createImageBitmap → kanvas 8×8
  // grayscale → 64-bit aHash → 16 heksa. Tidak bergantung pada CORS sama sekali.
  const skripSidik = `(async (dataUrl) => { try { const bmp = await createImageBitmap(await (await fetch(dataUrl)).blob()); const c = document.createElement("canvas"); c.width = 8; c.height = 8; const x = c.getContext("2d"); if (!x) return ""; x.drawImage(bmp, 0, 0, 8, 8); bmp.close && bmp.close(); const d = x.getImageData(0, 0, 8, 8).data; const g = []; for (let i = 0; i < 64; i++) { const j = i * 4; g.push((d[j] + d[j + 1] + d[j + 2]) / 3); } let av = 0; for (let i = 0; i < 64; i++) av += g[i]; av /= 64; let h = ""; for (let k = 0; k < 16; k++) { let n = 0; for (let b = 0; b < 4; b++) if (g[k * 4 + b] >= av) n |= (1 << b); h += n.toString(16); } return h; } catch (e) { return ""; } })`;
  /** hash 64-bit dari BYTES gambar (di-hash di halaman via dataURL — tanpa CORS);
   * v1.1.8: argumen `win` — jembatan Mage Web memakai jendelanya sendiri */
  const sidikDariBytes = async (buf, win = mivoStudioWin) => {
    try {
      if (!win || win.isDestroyed()) return "";
      const dataUrl = `data:application/octet-stream;base64,${buf.toString("base64")}`;
      const h = await win.webContents.executeJavaScript(`(${skripSidik})(${JSON.stringify(dataUrl)})`, true);
      return typeof h === "string" ? h : "";
    } catch {
      return "";
    }
  };
  /** unduh URL (fetch Node, tanpa CORS) → hash 64-bit */
  const sidikDariUrl = async (url, win = mivoStudioWin) => {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(30000) });
      if (!r.ok) return "";
      const ab = await r.arrayBuffer();
      if (ab.byteLength < 1000) return "";
      return await sidikDariBytes(Buffer.from(ab), win);
    } catch {
      return "";
    }
  };
  // v1.0.68: PENGAMAT MUTASI di halaman — mencatat WAKTU setiap <img> yang
  // MUNCUL atau berubah src SETELAH otomasi mulai (window.__ncPanen) + daftar
  // src yang SUDAH ada sebelumnya (window.__ncAwal). Kandidat panen wajib ada
  // di __ncPanen → poster lama di History/kanvas (betapapun lambat ia dimuat,
  // URL berapa pun) tak mungkin dianggap hasil generasi baru.
  const skripPanenBaru = `(() => {
  try {
    if (window.__ncPanen) return "sudah";
    window.__ncPanen = new Map();
    window.__ncAwal = new Set();
    const rekam = (el) => { try { if (el && el.tagName === "IMG" && el.src && /^https?:/i.test(el.src)) { if (!window.__ncPanen.has(el.src)) window.__ncPanen.set(el.src, Date.now()); } } catch (e) {} };
    try { for (const img of document.querySelectorAll("img")) { try { if (img.src && /^https?:/i.test(img.src)) window.__ncAwal.add(img.src); } catch (e) {} } } catch (e) {}
    const obs = new MutationObserver((muts) => {
      try {
        for (const m of muts) {
          if (m.type === "attributes" && m.target && m.target.tagName === "IMG") rekam(m.target);
          if (m.type === "childList") {
            for (const n of m.addedNodes) {
              if (n && n.nodeType === 1) {
                if (n.tagName === "IMG") rekam(n);
                else if (n.querySelectorAll) { try { for (const im of n.querySelectorAll("img")) rekam(im); } catch (e) {} }
              }
            }
          }
        }
      } catch (e) {}
    });
    obs.observe(document.documentElement || document, { childList: true, subtree: true, attributes: true, attributeFilter: ["src"] });
    return "ok";
  } catch (e) { return "gagal"; }
})()`;
  // jarak Hamming ≤ 8 dari 64 bit → gambar sama walau di-resample/tajam beda tipis
  const hashJauh = (a, b) => {
    if (!a || !b || a.length !== b.length) return false;
    let beda = 0;
    for (let i = 0; i < a.length; i++) {
      let x = (parseInt(a[i], 16) || 0) ^ (parseInt(b[i], 16) || 0);
      while (x) {
        beda += x & 1;
        x >>= 1;
      }
    }
    return beda <= 8;
  };
  const hashSudahAda = (h, daftar) => {
    // v1.1.8: argumen `daftar` — jembatan Mage Web membawa daftar sidiknya sendiri
    const list = daftar || mivoStudioOtomasi?.selesaiHash;
    if (!h || !list || !list.length) return false;
    return list.some((x) => hashJauh(x, h));
  };
  // v1.0.64: SNAPSHOT DINI — segera setelah halaman studio terbuka, catat semua
  // img besar yang SUDAH tampil (poster hasil giliran sebelumnya di kanvas/
  // History, hasil generasi lama) → tak mungkin terpanen lagi sebagai "hasil
  // baru" giliran ini. Menutup celah v1.0.63: halaman studio dipakai ulang/
  // di-reload → poster video pertama masih tampil → poll giliran ke-2 memanen
  // poster lama itu dalam hitungan detik → video ke-2 "langsung selesai" dengan
  // cover video pertama, tanpa generasi baru (keluhan pengguna v1.0.63).
  const snapshotImgLama = async () => {
    try {
      if (!mivoStudioWin || mivoStudioWin.isDestroyed()) return;
      const snap = await mivoStudioWin.webContents.executeJavaScript('(() => { const out = []; try { for (const img of document.querySelectorAll("img")) { try { if (img.naturalWidth >= 512 && img.naturalHeight >= 512 && /^https?:/i.test(img.src)) out.push(img.src); } catch {} } } catch {} return out; })()', true);
      const o = mivoStudioOtomasi;
      if (o && Array.isArray(snap)) {
        o.selesaiImg = o.selesaiImg || new Set();
        o.selesaiHash = o.selesaiHash || [];
        // v1.0.68: snapshot PERTAMA giliran ini = batas "gambar awal" — kandidat
        // panen harus BUKAN bagian set ini (poster lama, History, hasil lama)
        if (!o.awalSrc) o.awalSrc = new Set(snap);
        for (const s of snap) {
          if (o.selesaiImg.has(s)) continue;
          o.selesaiImg.add(s);
          // v1.0.68: hash dihitung MAIN dari byte (tanpa CORS) — v1.0.66 memakai
          // fetch cors di halaman yang selalu gagal → hash kosong → penjaga mati
          const h = await sidikDariUrl(s);
          if (h && !(o.selesaiHash.some((x) => hashJauh(x, h)))) o.selesaiHash.push(h);
        }
      }
    } catch {}
  };
  const bukaStudioMivo = (model, prompt, imageB64) => {
    try {
      if (model) {
        mivoStudioOtomasi = mivoStudioOtomasi || { selesai: new Set() };
        mivoStudioOtomasi.model = model;
        if (prompt) mivoStudioOtomasi.prompt = prompt;
        if (imageB64) mivoStudioOtomasi.imageB64 = imageB64;
        mivoStudioOtomasi.selesai.delete("otomasi");
        mivoStudioOtomasi.selesaiImg = mivoStudioOtomasi.selesaiImg || new Set();
        // v1.0.66/68: daftar sidik piksel poster yang SUDAH dipanen/tampil —
        // bertahan sepanjang sesi agar poster lama tak mungkin terpanen utk video
        // lain; selesaiBytes = sha256 byte poster terpanen; awalSrc = src halaman
        // awal giliran INI (direset tiap giliran oleh pengamat mutasi)
        mivoStudioOtomasi.selesaiHash = mivoStudioOtomasi.selesaiHash || [];
        mivoStudioOtomasi.selesaiBytes = mivoStudioOtomasi.selesaiBytes || new Set();
        mivoStudioOtomasi.awalSrc = null;
        // v1.0.64: JENDELA BARU utk TIAP giliran poster (keluhan pengguna:
        // "tanpa ada nya pembukaan baru untuk browser mivo nya" — dulu jendela
        // lama dipakai ulang dgn loadURL → halaman penuh sisa giliran sebelumnya).
        // Tutup jendela lama, buka jendela segar: halaman bersih tanpa frame/
        // prompt/hasil lama. Login tetap tersimpan (partisi persist:mivo).
        try {
          if (mivoStudioWin && !mivoStudioWin.isDestroyed()) mivoStudioWin.close();
        } catch {}
        mivoStudioWin = null;
      }
      if (mivoStudioWin && !mivoStudioWin.isDestroyed()) {
        // jalur pakai-ulang hanya tersisa utk pembukaan MANUAL (tanpa otomasi)
        mivoStudioWin.focus();
        mivoStudioWin.webContents.loadURL("https://www.mivo.com/generate/studio").catch(() => {});
      } else {
        mivoStudioWin = new BrowserWindow({
          width: 1180,
          height: 860,
          backgroundColor: "#0b0d14",
          autoHideMenuBar: true,
          title: "Studio Mivo — dalam NOVACUT (login tersimpan)",
          webPreferences: { partition: "persist:mivo", contextIsolation: true, nodeIntegration: false, backgroundThrottling: false },
        });
        mivoStudioWin.webContents.on("did-navigate", () => {
          snapshotImgLama();
          jalankanOtomasi();
        });
        // v1.0.65: did-navigate-in-page TANPA snapshotImgLama — studio Mivo SPA
        // bisa memicu navigasi-in-page JUSTRU SAAT hasil generasi tampil; snapshot
        // pada momen itu memasukkan HASIL BARU ke daftar "img lama" → hasil tak
        // pernah terpanen → menunggu 12 menit sia-sia. Snapshot cukup di
        // did-navigate (pemuatan halaman penuh) + timer 4/9/14 dtk (sebelum generasi).
        mivoStudioWin.webContents.on("did-navigate-in-page", () => jalankanOtomasi());
        // v1.0.65: PENJAGA IDENTITAS — referensi hanya di-nol-kan bila yang
        // tertutup MEMANG jendela terakhir yang dibuat. BUG v1.0.64 (bukti video
        // pengguna): giliran baru menutup jendela lama lalu langsung membuat
        // jendela segar → event 'closed' jendela LAMA menyala belakangan →
        // mivoStudioWin = null MENIMPA referensi jendela BARU → otomasi tak jalan
        // (halaman studio kosong: tanpa unggahan/prompt/Generate) + panen tak
        // bisa jalan (mivoStudioWin null) + studio tak pernah ditutup otomatis →
        // export & split terblokir di "Menyiapkan cover…" sampai habis 12 menit.
        const winMivo = mivoStudioWin;
        winMivo.on("closed", () => {
          if (mivoStudioWin === winMivo) mivoStudioWin = null;
        });
        mivoStudioWin.webContents.loadURL("https://www.mivo.com/generate/studio").catch(() => {});
      }
      statusMivo(model ? "🌐 Studio Mivo dibuka dalam app — otomasi menunggu halaman studio…" : "🌐 Studio Mivo dibuka dalam app — loginmu tersimpan (cukup sekali)", true);
      setTimeout(() => {
        snapshotImgLama();
        jalankanOtomasi();
      }, 4000);
      setTimeout(() => {
        snapshotImgLama();
        jalankanOtomasi();
      }, 9000);
      // v1.0.64: snapshot susulan — img History/pratinjau yang baru selesai dimuat
      setTimeout(() => snapshotImgLama(), 14000);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: String((err && err.message) || err).slice(0, 160) };
    }
  };
  ipcMain.handle("mivo:studio-open", (_e, payload) => bukaStudioMivo(payload?.model ? String(payload.model) : "", "", ""));
  // ===== v1.2.13: LEPAS TAUTAN AKUN MIVO (bersihkan sesi login) =====
  // Permintaan pengguna: pada opsi "🌐 Studio Mivo dalam app (login tersimpan)"
  // sediakan tombol clear cache — akun Google/email yang sudah tertaut bisa
  // DILEPAS dan diganti akun baru. Login memang tersimpan otomatis (partisi
  // persist:mivo, cukup sekali) — dulu TIDAK ADA cara melepasnya, akun lama
  // terpakai selamanya. Kini sesi dibersihkan total: cookie + localStorage +
  // IndexedDB + service worker + cache → Studio Mivo berikutnya = halaman
  // login BERSIH → login akun baru tersimpan otomatis lagi (pola lama utuh).
  ipcMain.handle("mivo:clear-session", async () => {
    try {
      const sesi = session.fromPartition("persist:mivo");
      await sesi.clearStorageData({
        storages: ["cookies", "localstorage", "indexdb", "serviceworkers", "cachestorage", "filesystem"],
      });
      await sesi.clearCache();
      // tutup Studio Mivo yang terbuka — dibuka lagi = halaman login bersih
      if (mivoStudioWin && !mivoStudioWin.isDestroyed()) {
        try {
          mivoStudioWin.close();
        } catch {}
      }
      statusMivo("🔑 Sesi Mivo dibersihkan — akun sebelumnya DILEPAS. Buka 🌐 Studio Mivo dalam app lagi lalu login dengan akun Google/email BARU (login baru tersimpan otomatis seperti sebelumnya).", true);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: String((err && err.message) || err).slice(0, 160) };
    }
  });
  // ===== v1.1.8: JEMBATAN MAGE WEB — mage.space via browser dalam app =====
  // Permintaan pengguna: "buatkan browser tersendiri untuk menu Mage agar bisa
  // mengakses web mage.space" seperti Mivo (QRIS · semi-otomatis). Alasannya kuat:
  // bonus Gems pendaftaran hanya berlaku di APLIKASI WEB mage.space (API butuh
  // pembayaran — v1.1.7), jadi jalur web memakai Gems gratis pengguna. Pola PERSIS
  // Mivo v1.0.56: app menyiapkan folder NOVACUT-Mage + frame referensi + prompt di
  // clipboard + buka mage.space dalam BrowserWindow (sesi persist:mage — login &
  // Gems tersimpan), otomasi best-effort (unggah referensi → isi prompt →
  // Generate), hasil dipanen otomatis: pengamat img baru di halaman (3 lapis:
  // muncul SETELAH otomasi + sha256 byte + sidik piksel — anti poster tertukar
  // antar video, sama dgn Mivo v1.0.62/68) ATAU unduhan dari browser Mage
  // diarahkan ke folder (will-download → HASIL-download-*) → tanpa kunci API.
  let mageWebWin = null;
  let mageWebOtomasi = null; // { prompt, imageB64, selesai:Set, selesaiImg:Set, selesaiHash:[], selesaiBytes:Set, awalSrc:Set }
  let mageWebFileRef = ""; // v1.2.5: lokasi REFERENSI-frame.png utk CDP unggah
  let mageBridge = null; // { id, dir, startedAt } — satu jembatan aktif
  let mageGiliranN = 0; // penghitung giliran poster Mage Web sesi ini
  const mageWebDir = () => {
    let base = app.getPath("userData");
    try {
      base = app.getPath("documents") || base;
    } catch {}
    const dir = path.join(base, "NOVACUT-Mage");
    try {
      fs.mkdirSync(dir, { recursive: true });
    } catch {}
    return dir;
  };
  const statusMage = (pesan, ok) => {
    try {
      jendelaUtama?.webContents?.send?.("mage:web-status", { pesan, ok: !!ok, t: Date.now() });
    } catch {}
  };
  // v1.1.8: tutup browser Mage otomatis setelah hasil poster masuk ke app —
  // sesi login & Gems tetap tersimpan di partisi persist:mage → giliran
  // berikutnya membuka lagi otomatis. Jendela yang dibuka manual (tombol
  // "Buka Browser Mage" tanpa jembatan) tidak ikut ditutup.
  const tutupMageWebOtomatis = (tundaMs = 4000) => {
    const w = mageWebWin;
    if (!w || w.isDestroyed() || !mageWebOtomasi) return;
    setTimeout(() => {
      try {
        if (!w.isDestroyed()) {
          w.close();
          statusMage("✓ Browser Mage ditutup otomatis — hasil sudah masuk app (login & Gems tersimpan utk giliran berikutnya)", false);
        }
      } catch {}
    }, tundaMs);
  };
  // snapshot dini (ala Mivo v1.0.64) — catat img besar yang SUDAH tampil di
  // halaman mage.space (History/pratinjau generasi lama) → tak mungkin terpanen
  // sebagai "hasil baru" giliran ini
  const snapshotImgLamaMage = async () => {
    try {
      if (!mageWebWin || mageWebWin.isDestroyed()) return;
      const snap = await mageWebWin.webContents.executeJavaScript('(() => { const out = []; try { for (const img of document.querySelectorAll("img")) { try { if (img.naturalWidth >= 512 && img.naturalHeight >= 512 && /^https?:/i.test(img.src)) out.push(img.src); } catch {} } } catch {} return out; })()', true);
      const o = mageWebOtomasi;
      if (o && Array.isArray(snap)) {
        o.selesaiImg = o.selesaiImg || new Set();
        o.selesaiHash = o.selesaiHash || [];
        if (!o.awalSrc) o.awalSrc = new Set(snap);
        for (const s of snap) {
          if (o.selesaiImg.has(s)) continue;
          o.selesaiImg.add(s);
          const h = await sidikDariUrl(s, mageWebWin);
          if (h && !(o.selesaiHash.some((x) => hashJauh(x, h)))) o.selesaiHash.push(h);
        }
      }
    } catch {}
  };
  // skrip otomasi mage.space v1.1.9 — DIROMBAK setelah inspeksi DOM ASLI
  // mage.space (browser headless): landing = halaman marketing; KOMPOSER
  // (prompt + referensi) hanya ada di shell app utk pengguna LOGIN — komposer
  // Mage gaya CHAT ("Ask for a video, an ad, a campaign, anything…"). Karena
  // itu otomasinya multi-strategi + gerbang:
  //  1) muat langsung https://www.mage.space/ (HOME — persis alur video pengguna: feed Model + komposer tombol Buat + panel Hasil generasi);
  //  2) GERBANG: komposer dicari dgn skor (terlihat di viewport + bukan kartu
  //     contoh di dalam <a>/<article> + terbesar) — BILA TIDAK KETEMU otomasi
  //     TIDAK ditandai selesai → poll mencoba ulang tiap 15 dtk (login tersimpan
  //     cukup sekali, persis alur coba-ulang Mivo v1.0.65);
  //  3) prompt: React setter (textarea/input) ATAU execCommand insertText
  //     (contenteditable) — diverifikasi dari nilai;
  //  4) gambar referensi 3 strategi berurutan: SEMUA input[type=file] termasuk
  //     TERSEMBUNYI → tombol Reference/Upload/Attach (klik nyata) → PASTE
  //     ClipboardEvent + DROP DragEvent ke komposer (komposer gaya chat hampir
  //     selalu menerima gambar dari clipboard);
  //  5) kirim/generate: tombol di DALAM kontainer komposer dulu, lalu tombol di
  //     PARUH BAWAH layar (aria Generate/Dream/Create/Send/Run/Submit) — klik
  //     nyata + verifikasi; yang tidak kena dilanjutkan manual (prompt di
  //     clipboard, frame di folder, hasil tetap dipanen otomatis).
  // v1.2.5: OTOMASI MAGE 3 FASE (URUTAN PERMINTAAN PENGGUNA) — laporan pengguna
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
      // v1.2.9: DOM-CONTAINMENT — hanya <img> yang benar-benar anak kandung
      // komposer. Verifikasi posisi (overlap rect) SALAH menghitung gambar feed
      // yang berada DI BELAKANG overlay komposer (laporan video pengguna:
      // gerbang terbuka palsu padahal gambar referensi tidak masuk).
      return [...kot.querySelectorAll("img")].filter((im) => { const ir = im.getBoundingClientRect(); return ir.width >= 28 && ir.height >= 28; });
    };`;
  // FASE 3/4 — pilih model GPT Image 2.5 Flare (DIPILIH TERAKHIR v1.2.7)
  const skripModelMage = () => `(async () => {
    ${dasarMage}
    const res = { komposer: false, model: "", catatan: [] };
    try { if (kandidat().length) res.komposer = true; } catch {}
    try { res.model = (await pilihModel(res.catatan)) || ""; } catch (e) { res.catatan.push("model: " + (e.message || e)); }
    return res;
  })()`;
  // Snapshot src <img> (urut) — dipakai main SEBELUM unggah utk verifikasi diff
  // v1.2.8: snapshot HANYA img di dalam area komposer (dasar diff ketat)
  const skripSnapImg = `(async () => {
    ${dasarMage}
    return JSON.stringify(imgKomposer().map((i) => (i.src || "").slice(0, 80)).sort());
  })()`;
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
    try { baru = imgKomposer().filter((i) => !sebelum.has((i.src || "").slice(0, 80))).length; } catch {}
    if (ok && !baru) catatan.push("percobaan '" + cara + "' terkirim tapi thumbnail belum terlihat — dicek ulang");
    return { terverifikasi: baru > 0, cara: ok ? cara : "", baru, catatan };
  })()`;
  // Cek ulang thumbnail (bisa butuh 2-3 dtk muncul setelah file disetel)
  // v1.2.8: cek ulang KETAT — hanya img BARU di dalam area komposer (≥28px,
  // bukan ikon); komposer tak ketemu = TIDAK terverifikasi (gerbang menutup)
  const skripCekGambar = (snapJson) => `(async () => {
    ${dasarMage}
    let sebelum = new Set();
    try { const r0 = ${snapJson}; const arr0 = typeof r0 === "string" ? JSON.parse(r0) : r0; sebelum = new Set(arr0); } catch {}
    await sleep(1200);
    if (!kotKomposer()) return { terverifikasi: false, kuat: false, baru: 0, alasan: "komposer tidak ketemu — verifikasi ketat menutup gerbang" };
    const baru = imgKomposer().filter((i) => !sebelum.has((i.src || "").slice(0, 80)));
    const kuat = baru.some((i) => (i.src || "").indexOf("blob:") === 0 || (i.src || "").indexOf("data:image") === 0);
    return { terverifikasi: baru.length > 0, kuat, baru: baru.length, alasan: baru.length ? "" : "tidak ada <img> BARU yang anak kandung komposer (gambar feed di belakang overlay tidak dihitung)" };
  })()`;
  // FASE 3+4/4 — prompt (persis template v1.2.4, anti duplikat) + Generate + panen
  const skripTeksMage = (promptJson, klikGen) => `(async () => {
    ${dasarMage}
    const res = { komposer: false, prompt: false, generate: false, catatan: [] };
    const klikGenAktif = ${klikGen} !== false;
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
    }
    try { window.__ncPanenT = Date.now(); } catch (e) {}
    return res;
  })()`;
  // v1.2.6: UNGGAH VIA MESIN CHROME (CDP) 2 LAPIS — laporan pengguna (2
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
  const unggahCdpMage = async (wc, filePath, snap0) => {
    const gagal = (alasan) => ({ ok: false, cara: "", alasan });
    let dbg = null;
    try {
      dbg = wc.debugger;
      if (!dbg) return gagal("debugger tidak tersedia");
      if (!dbg.isAttached()) dbg.attach("1.3");
      await dbg.sendCommand("Page.enable");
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
      } catch (e0) { cara0 = "clipboard/paste: " + String((e0 && e0.message) || e0).slice(0, 60); }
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
          if (backend) {
            await dbg.sendCommand("DOM.setFileInputFiles", { files: [filePath], backendNodeId: backend });
            return { ok: true, cara: "CDP klik '" + (k.label || "?") + "' + intersep dialog" };
          }
        } catch {} finally { try { dbg.removeListener("message", dengar); } catch {} }
      }
      return gagal((cara0 ? cara0 + "; " : "") + "tidak ada input file & klik nyata pada " + kandidatKlik.length + " tombol tidak memunculkan dialog");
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
  // v1.2.7: FOKUS komposer sebelum Ctrl+V nyata (paste menempel pada elemen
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
  // v1.2.11: Generate versi CERMIN VIDEO — klik sintetis tombol Buat (eksak)
  // + konfirmasi dialog, dinilai dari SINYAL NYATA (Gems berkurang / berjalan /
  // hasil baru). Prompt TIDAK dikosongkan Mage setelah Buat → cek "kosong"
  // v1.2.10 dihapus (mustahil lolos — akar "Generate tidak pernah ditekan").
  const skripGenerateMage = (gemAwalJson, dasarJson) => `(async () => {
    ${dasarMage}
    const res = { generate: false, konfirmasi: false, sinyal: "", catatan: [] };
    const eksak = () => [...document.querySelectorAll('button,[role="button"]')].filter((b) => { const t = (b.textContent || "").trim(); const r = b.getBoundingClientRect(); return tampil(b) && /^(buat|generate|create|run)$/i.test(t) && r.y > window.innerHeight * 0.45; })[0];
    const sinyal = () => {
      const m = (document.body.innerText || "").match(/Sisa\\s*([\\d.,]+)\\s*Gems?/i);
      const gem = m ? parseFloat(m[1].replace(/\\./g, "").replace(/,/g, ".")) : NaN;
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
        const km = dlg ? [...dlg.querySelectorAll('button,[role="button"]')].filter((b) => tampil(b) && /^(confirm|lanjut|continue|yes|ya|ok|oke|generate|create|run|submit|buat)\\b/i.test((b.textContent || "").trim()) && (b.textContent || "").trim().length < 40)[0] : null;
        if (km) { klikNyata(km); res.konfirmasi = true; await sleep(2500); }
      } catch {}
      const cek = sinyal();
      if (cek) { res.generate = true; res.sinyal = cek; break; }
      res.catatan.push("klik 'Buat' terkirim tapi tanpa sinyal (coba " + (coba + 1) + ")");
    }
    try { window.__ncPanenT = Date.now(); } catch (e) {}
    return res;
  })()`;
  // v1.2.8: KOORDINAT KOTAK PROMPT utk klik nyata CDP (pusat elemen, CSS px)
  const skripKotakKomposer = `(async () => {
    ${dasarMage}
    const ta = kandidat()[0];
    if (!ta) return "{}";
    const r = ta.getBoundingClientRect();
    return JSON.stringify({ x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2) });
  })()`;
  // v1.2.9: DETEKTOR EVENT PASTE — bukti apakah paste benar-benar SAMPAI ke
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
  // v1.2.11: SINYAL HASIL NYATA (persis teks di halaman, dari video):
  // "Sisa N Gems" (biaya dipotong saat Buat — video: 121 → 93)
  const skripGemMage = `((document.body.innerText || "").match(/Sisa\\s*([\\d.,]+)\\s*Gems?/i) || [])[1] || ""`;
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
    const m = (document.body.innerText || "").match(/Sisa\\s*([\\d.,]+)\\s*Gems?/i);
    const gem = m ? parseFloat(m[1].replace(/\\./g, "").replace(/,/g, ".")) : NaN;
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
  })()`;
  // v1.2.10: bila thumbnail referensi SUDAH ada di komposer (percobaan lanjutan
  // setelah Generate gagal terverifikasi) — gambar TIDAK dikirim ulang
  const skripSudahAdaGambar = `(async () => {
    ${dasarMage}
    return imgKomposer().length > 0;
  })()`;
  const jalankanOtomasiMage = async () => {
    if (!mageWebWin || mageWebWin.isDestroyed() || !mageWebOtomasi) return;
    try {
      const url = mageWebWin.webContents.getURL() || "";
      if (!/mage\.space/i.test(url)) return;
      const o = mageWebOtomasi;
      if (o.selesai.has("otomasi")) return;
      // v1.2.4: PENJAGA JALAN — dulu poll (tiap 15 dtk) + event navigasi bisa
      // memanggil otomasi KEDUA saat skrip pertama MASIH BERJALAN (kini runtime
      // skrip bisa >15 dtk karena langkah pilih model yang pelan) → dua skrip
      // mengisi komposer BERSAMAAN → prompt TERGANDAKAN/tersisap (laporan
      // pengguna: teks prompt dobel di Mage). Flag jalan menutup pintu itu.
      if (o.jalan) return;
      o.jalan = true;
      // pengamat mutasi SEBELUM otomasi — hanya img yang muncul/berubah src
      // SETELAH titik ini yang bisa dianggap hasil generasi (anti poster lama)
      try {
        const pasang = await mageWebWin.webContents.executeJavaScript(skripPanenBaru, true);
        if (pasang === "ok") statusMage("👀 Pengamat hasil terpasang — hanya gambar yang MUNCUL SETELAH otomasi yang dipanen", false);
      } catch {}
      const wc = mageWebWin.webContents;
      const tidur = (ms) => new Promise((r) => setTimeout(r, ms));
      // v1.2.7 — URUTAN BARU (permintaan pengguna): GAMBAR dulu → GERBANG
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
      statusMage("🤖 (1/4): memasukkan gambar referensi (frame adegan video) — klik kotak prompt → paste NATIF + Ctrl+V + klik tombol + secara NYATA via mesin Chrome…", true);
      // v1.2.10: bila thumbnail referensi SUDAH ada di komposer (percobaan
      // lanjutan setelah Generate gagal) — JANGAN kirim ulang gambar (anti
      // duplikat), langsung lanjut ke fase berikutnya
      let sudahAda = false;
      try { sudahAda = !!(await wc.executeJavaScript(skripSudahAdaGambar, false)); } catch {}
      let snap0 = "";
      try { snap0 = await wc.executeJavaScript(skripSnapImg, false); } catch {}
      let gambar = false, cara = "", rU = null;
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
      }
      if (Array.isArray(rU && rU.catatan) && rU.catatan.length) statusMage("catatan gambar: " + rU.catatan.join("; "), false);
      try {
        const pl = await wc.executeJavaScript(skripBacaPasteLog, false);
        const p = pl ? JSON.parse(pl) : null;
        if (p) statusMage(p.img ? "📋 Detektor: event paste SAMPAI ke Mage (" + String((p.types || []).join(",") || "?").slice(0, 60) + ")" : "📋 Detektor: event paste sampai TANPA gambar (" + String((p.types || []).join(",") || "kosong").slice(0, 60) + ") — clipboard berisi teks/bukan gambar", false);
        else statusMage("📋 Detektor: event paste TIDAK sampai ke Mage — fokus/tujuan paste bermasalah", false);
      } catch {}
      // GERBANG (permintaan pengguna): gambar belum masuk → JANGAN kirim prompt
      if (!gambar) {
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
      }
      o.gambarCoba = 0;
      statusMage(`✓ Gambar referensi masuk & TERVERIFIKASI (thumbnail terlihat) — ${cara}`, true);
      await tidur(1000); // JEDA 1 DTK (permintaan pengguna)
      // FASE 2/4 — PROMPT (persis template, anti duplikat) — Generate DITAHAN
      statusMage("🤖 (2/4): klik lagi kolom prompt → memasukkan prompt…", false);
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
      // v1.2.10: klik NYATA CDP dulu (terpercaya — seperti jari pengguna), lalu
      // skrip verifikasi submit (klik ulang + konfirmasi popup + cek komposer
      // kosong / tombol hilang / hasil baru). o.selesai HANYA bila terverifikasi
      // → otomasi mencoba ulang otomatis (gambar/prompt TIDAK dikirim ulang).
      // FASE 4/4 — GENERATE (baru diklik SETELAH gambar+prompt+model lengkap)
      // v1.2.11: CERMIN ALUR VIDEO PENGUGUNA — 3 CARA submit berurutan:
      // (1) klik NYATA CDP pada tombol oranye "Buat" (teks eksak);
      // (2) klik sintetis + konfirmasi dialog (skripGenerateMage);
      // (3) ENTER di kolom prompt (komposer chat: Enter = kirim).
      // Keberhasilan dinilai dari SINYAL NYATA: Sisa Gems BERKURANG (121→93 di
      // video) / entri "berjalan" / hasil baru di luar komposer — bukan
      // "komposer kosong" (Mage TIDAK mengosongkan prompt setelah Buat).
      statusMage("🤖 (4/4): klik tombol Generate (klik nyata + klik sintetis + Enter + verifikasi submit)…", false);
      let gemAwal = 0, dasarHasil = 0;
      try { gemAwal = parseFloat(String(await wc.executeJavaScript(skripGemMage, false) || "").replace(/\./g, "").replace(/,/g, ".")) || 0; } catch {}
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
          await wc.debugger.sendCommand("Input.dispatchKeyEvent", { type: "keyDown", windowsVirtualKeyCode: 13, code: "Enter", key: "Enter", text: "\r" });
          await wc.debugger.sendCommand("Input.dispatchKeyEvent", { type: "keyUp", windowsVirtualKeyCode: 13, code: "Enter", key: "Enter" });
        } catch {}
        await tidur(3500);
        await cekSubmit();
      }
      statusMage(nyala ? `✓ GENERASI MULAI — bukti nyata: ${bukti || "sinyal submit"}${rG && rG.konfirmasi ? " (+konfirmasi dialog diklik)" : ""} — hasil dipanen otomatis begitu jadi…` : `⚠ Tombol Buat BELUM menyala setelah 3 cara (klik nyata${kena1 ? " ✓ terkirim" : " gagal — tombol tak ketemu/disabled"} + klik sintetis + Enter) tanpa sinyal Gems/berjalan/hasil — otomasi mencoba ulang otomatis; hasil dari klik MANUAL pengguna tetap dipanen…`, false);
      if (nyala) o.selesai.add("otomasi");
      await snapshotImgLamaMage();
      o.jalan = false;
    } catch (e) {
      statusMage("otomasi mage: " + String((e && e.message) || e).slice(0, 120), false);
      // v1.2.4: flag WAJIB turun juga di jalur gagal (executeJavaScript reject —
      // halaman navigasi/tutup) → otomasi bisa dicoba ulang poll berikutnya
      if (mageWebOtomasi) mageWebOtomasi.jalan = false;
    }
  };
  const bukaMageWeb = (prompt, imageB64) => {
    try {
      if (prompt || imageB64) {
        // giliran poster → jendela BARU tiap giliran (ala Mivo v1.0.64: halaman
        // bersih tanpa frame/prompt/hasil lama; login & Gems tetap tersimpan)
        mageWebOtomasi = mageWebOtomasi || { selesai: new Set() };
        if (prompt) mageWebOtomasi.prompt = prompt;
        if (imageB64) mageWebOtomasi.imageB64 = imageB64;
        mageWebOtomasi.selesai.delete("otomasi");
        mageWebOtomasi.selesaiImg = mageWebOtomasi.selesaiImg || new Set();
        mageWebOtomasi.selesaiHash = mageWebOtomasi.selesaiHash || [];
        mageWebOtomasi.selesaiBytes = mageWebOtomasi.selesaiBytes || new Set();
        mageWebOtomasi.awalSrc = null;
        try {
          if (mageWebWin && !mageWebWin.isDestroyed()) mageWebWin.close();
        } catch {}
        mageWebWin = null;
      }
      if (mageWebWin && !mageWebWin.isDestroyed()) {
        // jalur pakai-ulang hanya untuk pembukaan MANUAL (tanpa otomasi)
        mageWebWin.focus();
        mageWebWin.webContents.loadURL("https://www.mage.space/").catch(() => {});
      } else {
        mageWebWin = new BrowserWindow({
          width: 1280,
          height: 900,
          backgroundColor: "#0b0d14",
          autoHideMenuBar: true,
          title: "Mage Web — dalam NOVACUT (login & Gems tersimpan)",
          webPreferences: { partition: "persist:mage", contextIsolation: true, nodeIntegration: false, backgroundThrottling: false },
        });
        // v1.1.8: unduhan dari browser Mage diarahkan ke folder NOVACUT-Mage —
        // pengguna tinggal klik Download di mage.space → file HASIL-download-*
        // terpanen otomatis oleh scan folder (tanpa cari lokasi unduhan)
        try {
          const ses = mageWebWin.webContents.session;
          if (!ses.__ncMageDl) {
            ses.__ncMageDl = true;
            ses.on("will-download", (_ev, item) => {
              try {
                const dir = mageWebDir();
                const nm = item.getFilename() || "";
                const ext = (nm.match(/\.(png|jpe?g|webp)$/i) || ["", "png"])[1] || "png";
                item.setSavePath(path.join(dir, `HASIL-download-${Date.now()}.${String(ext).toLowerCase()}`));
              } catch {}
            });
          }
        } catch {}
        // PENJAGA IDENTITAS (ala Mivo v1.0.65): 'closed' jendela LAMA tak boleh
        // menimpa referensi jendela BARU
        const winMage = mageWebWin;
        winMage.on("closed", () => {
          if (mageWebWin === winMage) mageWebWin = null;
        });
        mageWebWin.webContents.on("did-navigate", () => {
          snapshotImgLamaMage();
          jalankanOtomasiMage();
        });
        mageWebWin.webContents.on("did-navigate-in-page", () => jalankanOtomasiMage());
        mageWebWin.webContents.loadURL("https://www.mage.space/").catch(() => {});
      }
      statusMage(prompt || imageB64 ? "🌐 Browser Mage dibuka dalam app — otomasi menunggu halaman siap…" : "🌐 Browser Mage dibuka dalam app — login & Gems tersimpan (cukup sekali)", true);
      setTimeout(() => {
        snapshotImgLamaMage();
        jalankanOtomasiMage();
      }, 4000);
      setTimeout(() => {
        snapshotImgLamaMage();
        jalankanOtomasiMage();
      }, 9000);
      setTimeout(() => snapshotImgLamaMage(), 14000);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: String((err && err.message) || err).slice(0, 160) };
    }
  };
  ipcMain.handle("mage:web-start", (_e, payload) => {
    try {
      const dir = mageWebDir();
      const { prompt: mp } = bersihTextFree(String(payload?.prompt || ""));
      // v1.2.4: PROMPT MAGE MURNI — permintaan pengguna: "promp nya cukup seperti
      // ini saja kawan dan jangan di tambahkan kata kata lain" → PERSIS template
      // covers.ts; TANPA aturanTanpaTeks, TANPA ekor fotoreal apa pun.
      // (Handler Mivo tetap menambah ekor bila belum ada.)
      const promptFinal = mp;
      const src = String(payload?.image || "");
      const b64 = src.startsWith("data:") ? src.slice(src.indexOf(",") + 1) : "";
      // bersihkan folder NOVACUT-Mage tiap giliran (ala Mivo v1.0.64) — poster
      // lama tak mungkin terpanen lagi
      try {
        for (const f of fs.readdirSync(dir)) {
          if (/^HASIL-|^REFERENSI-/.test(f)) {
            try { fs.unlinkSync(path.join(dir, f)); } catch {}
          }
        }
      } catch {}
      // v1.2.5: simpan LOKASI file referensi utk CDP DOM.setFileInputFiles
      // (file ASLI disetel mesin Chrome — event change terpercaya)
      const pathRef = path.join(dir, "REFERENSI-frame.png");
      if (b64) fs.writeFileSync(pathRef, Buffer.from(b64, "base64"));
      mageWebFileRef = pathRef;
      clipboard.writeText(promptFinal.slice(0, 6000));
      mageBridge = { id: `mageweb-${Date.now()}`, dir, startedAt: Date.now() };
      mageGiliranN += 1;
      const mJudul = (promptFinal.match(/dengan judul "([^"]{1,300})"/) || [])[1] || "";
      statusMage(`🎬 Poster Mage Web giliran #${mageGiliranN}${mJudul ? ` — video "${mJudul.slice(0, 70)}"` : ""} — frame + prompt dikirim ke browser…`, true);
      bukaMageWeb(promptFinal.slice(0, 6000), b64);
      return { ok: true, id: mageBridge.id, dir, prompt: promptFinal.slice(0, 6000) };
    } catch (err) {
      return { ok: false, error: String((err && err.message) || err).slice(0, 160) };
    }
  });
  ipcMain.handle("mage:web-poll", async (_e, payload) => {
    const b = mageBridge;
    if (!b || String(payload?.id || "") !== b.id) return { done: true, error: "jembatan Mage Web tidak aktif — klik Buat Ulang Poster lagi" };
    // info tunggu tiap 30 dtk — pengguna tahu app masih menunggu gambar jadi
    if (Date.now() - (b.pushWait || 0) > 30000) {
      b.pushWait = Date.now();
      statusMage(`⏳ Menunggu mage.space menggambar… (${Math.round((Date.now() - b.startedAt) / 1000)} dtk — hasil dipanen otomatis begitu jadi)`, false);
    }
    // otomasi coba ulang tiap ±15 dtk bila belum pernah menyala (ala Mivo v1.0.65)
    if (mageWebWin && !mageWebWin.isDestroyed() && mageWebOtomasi && !mageWebOtomasi.selesai.has("otomasi")) {
      if (Date.now() - (mageWebOtomasi.cobaT || 0) > 15000) {
        mageWebOtomasi.cobaT = Date.now();
        jalankanOtomasiMage();
      }
    }
    // PANEN dari halaman (3 lapis anti poster lama — sama dgn Mivo v1.0.62/68):
    // L1 kandidat wajib MUNCUL SETELAH otomasi (window.__ncPanen) + bukan img awal;
    // L2 sha256 byte tidak boleh sama dgn poster terpanen; L3 sidik piksel aHash
    // 8×8 (jarak Hamming ≤ 8) tidak boleh kembar dgn poster tercatat.
    if (mageWebWin && !mageWebWin.isDestroyed()) {
      try {
        const lamaUrl = mageWebOtomasi?.selesaiImg;
        const urls = await mageWebWin.webContents.executeJavaScript(
          `(async () => { const lama = new Set(${JSON.stringify(lamaUrl ? [...lamaUrl] : [])}); const panen = window.__ncPanen || new Map(); const out = [];
          // v1.2.10: img DI DALAM komposer (thumbnail REFERENSI/preview unggahan)
          // tidak boleh dipanen sebagai hasil — referensi muncul SETELAH otomasi
          // & ≥512px (cdn) sehingga lolos filter lama → poster "berbeda".
          const ta = [...document.querySelectorAll('textarea,[contenteditable="true"],[contenteditable=""],input[type="text"]')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 200 && r.y >= -50 && r.y < window.innerHeight; })[0];
          let kot = null;
          if (ta) { let el = ta; for (let i = 0; i < 6 && el && el !== document.body; i++) { el = el.parentElement; if (!el) break; const r = el.getBoundingClientRect(); if (el.querySelector("button") && r.width > 250 && r.height < 420 && r.width < window.innerWidth * 0.95) break; } kot = el && el !== document.body ? el : null; }
          try { for (const img of document.querySelectorAll("img")) { try { if (img.naturalWidth >= 512 && img.naturalHeight >= 512 && /^https?:/i.test(img.src) && !lama.has(img.src) && panen.has(img.src) && (!kot || !kot.contains(img))) out.push({ s: img.src, a: img.naturalWidth * img.naturalHeight }); } catch {} } } catch {} return out; })()`,
          true,
        );
        const baru = (urls || [])
          .filter((u) => u && u.s && !/logo|icon|avatar|banner|thumb|sprite/i.test(u.s))
          .sort((a, z) => z.a - a.a)[0];
        if (baru) {
          const r = await fetch(baru.s, { signal: AbortSignal.timeout(30000) });
          if (r.ok) {
            const ab = await r.arrayBuffer();
            if (ab.byteLength > 30000) {
              const buf = Buffer.from(ab);
              const sha = crypto.createHash("sha256").update(buf).digest("hex");
              const catatLama = () => {
                try { mageWebOtomasi?.selesaiImg?.add(baru.s); } catch {}
              };
              if (mageWebOtomasi?.selesaiBytes?.has(sha)) {
                catatLama();
                statusMage("🔍 kandidat panen = poster lama (byte sama) — diabaikan, lanjut menunggu hasil BARU…", false);
              } else {
                const h = await sidikDariBytes(buf, mageWebWin);
                if (h && hashSudahAda(h, mageWebOtomasi?.selesaiHash)) {
                  catatLama();
                  mageWebOtomasi.selesaiHash = mageWebOtomasi.selesaiHash || [];
                  mageWebOtomasi.selesaiHash.push(h);
                  statusMage("🔍 kandidat panen = poster lama (sidik piksel sama) — diabaikan, lanjut menunggu hasil BARU…", false);
                } else {
                  const ct = (r.headers.get("content-type") || "image/jpeg").split(";")[0];
                  try { mageWebOtomasi?.selesaiImg?.add(baru.s); } catch {}
                  if (h) {
                    mageWebOtomasi.selesaiHash = mageWebOtomasi.selesaiHash || [];
                    mageWebOtomasi.selesaiHash.push(h);
                  }
                  try { mageWebOtomasi?.selesaiBytes?.add(sha); } catch {}
                  const extH = ct.indexOf("png") >= 0 ? "png" : ct.indexOf("webp") >= 0 ? "webp" : "jpg";
                  try { fs.writeFileSync(path.join(b.dir, `HASIL-${Date.now()}.${extH}`), buf); } catch {}
                  mageBridge = null;
                  statusMage(`✓ Hasil BARU Mage Web dipanen (sidik ${h || "n/a"}; ${Math.round(buf.length / 1024)} KB) + disimpan ke folder NOVACUT-Mage!`, true);
                  tutupMageWebOtomatis();
                  return { done: true, image: `data:${ct};base64,${buf.toString("base64")}` };
                }
              }
            }
          }
        }
      } catch {}
    }
    // scan folder: gambar TERBARU dibuat setelah jembatan dimulai (termasuk
    // unduhan yang diarahkan will-download ke HASIL-download-*)
    try {
      const kandidat = fs
        .readdirSync(b.dir)
        .filter((f) => /\.(png|jpe?g|webp)$/i.test(f) && !f.startsWith("REFERENSI-") && !f.startsWith("."))
        .map((f) => {
          try {
            const p = path.join(b.dir, f);
            return { p, m: fs.statSync(p).mtimeMs };
          } catch {
            return null;
          }
        })
        .filter(Boolean)
        .filter((x) => x.m >= b.startedAt - 2000)
        .sort((a, z) => z.m - a.m);
      if (kandidat.length) {
        try {
          const buf = fs.readFileSync(kandidat[0].p);
          if (buf.length > 1024) {
            const ext = path.extname(kandidat[0].p).toLowerCase();
            const ct = ext === ".jpg" || ext === ".jpeg" ? "image/jpeg" : ext === ".webp" ? "image/webp" : "image/png";
            mageBridge = null;
            tutupMageWebOtomatis();
            return { done: true, image: `data:${ct};base64,${buf.toString("base64")}` };
          }
        } catch {
          // file masih ditulis (unduhan setengah jadi) — tunggu poll berikutnya
        }
      }
    } catch {
      // folder belum siap dibaca — tunggu poll berikutnya
    }
    if (Date.now() - b.startedAt > 12 * 60 * 1000) {
      mageBridge = null;
      return { done: true, error: "waktu tunggu jembatan Mage Web habis (12 menit) — klik Buat Ulang Poster lagi" };
    }
    return { done: false };
  });
  ipcMain.handle("mage:open-folder", () => {
    try {
      const dir = mageWebDir();
      shell.openPath(dir);
      return { ok: true, dir };
    } catch (err) {
      return { ok: false, error: String((err && err.message) || err).slice(0, 160) };
    }
  });
  // buka browser Mage manual (login/Gems) — TANPA otomasi, TIDAK ikut ditutup otomatis
  ipcMain.handle("mage:web-open", () => bukaMageWeb("", ""));
  // Preferensi penyedia & kualitas poster (disimpan lokal, mode 0600).
  ipcMain.handle("ai:get-prefs", () => readAIPrefs());
  ipcMain.handle("ai:set-prefs", (_e, payload) => {
    try {
      const cur = readAIPrefs();
      const next = {
        // v1.0.61: BUG DIPERBAIKI — "mivo" tidak ada di whitelist ini, jadi klik
        // pill "Mivo (QRIS)" DIABAIKAN dan penyimpanan diam-diam kembali ke
        // cur.provider (Cloudflare lama) → poster selalu lewat Cloudflare padahal
        // pengguna memilih Mivo. Kini "mivo" disimpan sungguhan.
        // v1.1.8: "mageweb" MASUK WHITELIST — pelajaran v1.0.61 jangan diulang
        // v1.2.29: "pollinations" MASUK WHITELIST — pelajaran v1.0.61 jangan diulang
        provider: payload?.provider === "cloudflare" ? "cloudflare" : payload?.provider === "mage" ? "mage" : payload?.provider === "minimax" ? "minimax" : payload?.provider === "pollinations" ? "pollinations" : payload?.provider === "mivo" ? "mivo" : payload?.provider === "mageweb" ? "mageweb" : payload?.provider === "zai" ? "zai" : cur.provider,
        quality: payload?.quality === "standard" ? "standard" : payload?.quality === "hd" ? "hd" : cur.quality,
      };
      fs.mkdirSync(path.dirname(prefsPath), { recursive: true });
      fs.writeFileSync(prefsPath, JSON.stringify(next), { mode: 0o600 });
      return { ok: true };
    } catch (err) {
      return { ok: false, error: String((err && err.message) || err).slice(0, 160) };
    }
  });

  // POSTER AI — jalur utama: kunci pengguna → API publik (vision + glm-image);
  // tanpa kunci: jalur SDK lama (lingkungan yg punya .z-ai-config); keduanya
  // gagal → ok:false, renderer lanjut memakai grade lokal (cover tetap jadi).
  ipcMain.handle("ai:poster", async (_event, payload) => {
    const prompt = String(payload?.prompt || "cinematic movie poster");
    const image = String(payload?.image || "");
    const sizePub = payload?.size === "768x1344" ? "960x1728" : "1728x960";
    // v1.0.52/54: bgOnly (plate latar kosong) & direct (poster kisah) — Cloudflare
    // langsung txt2img TANPA describe/edit (describe/edit butuh frame & hanya
    // mengubah adegan sedikit). Z.ai & Mage tetap lewat jalur normal (frame dikirim
    // sbg referensi img2img → wajah asli terbawa, ala gpt-image-2.5-flare).
    if ((payload?.bgOnly || payload?.direct) && payload?.provider === "cloudflare") {
      const cf = readCFKey();
      if (!cf.account || !cf.token) return { ok: false, error: "Kredensial Cloudflare belum diisi" };
      // v1.0.54: hormati marker [TEXTFREE] (poster kisah) — bersihkan + aturan tanpa-teks
      const { textFree: tfD, prompt: pD } = bersihTextFree(prompt);
      const promptD = tfD ? `${pD} ${aturanTanpaTeks}` : prompt;
      try {
        try {
          const poster = await cfGeneratePoster(promptD, cf, payload?.size !== "768x1344");
          return { ok: true, image: poster, via: "cloudflare-txt2img" };
        } catch (e1) {
          // agreement BFL utk schnell — setujui sekali lalu ulang
          const a1 = String((e1 && e1.message) || e1);
          if (/agree|terms|agreement|licens/i.test(a1)) {
            await cfAgreeModel(cf, "@cf/black-forest-labs/flux-1-schnell");
            const poster = await cfGeneratePoster(promptD, cf, payload?.size !== "768x1344");
            return { ok: true, image: poster, via: "cloudflare-txt2img" };
          }
          throw e1;
        }
      } catch (err) {
        return { ok: false, error: String((err && err.message) || err).slice(0, 200) };
      }
    }
    // v1.0.58: RETOUCH (mode "adegan asli + retouch AI") — CF edit LANGSUNG dgn
    // prompt retouch (tanpa describe: instruksi keep-same + frame dekoratif desain
    // AI); frame video asli dikirim sbg img2img → warna dipoles, adegan dipertahankan.
    if (payload?.retouch && payload?.provider === "cloudflare") {
      const cf = readCFKey();
      if (!cf.account || !cf.token) return { ok: false, error: "Kredensial Cloudflare belum diisi" };
      if (!image) return { ok: false, error: "frame video tidak tersedia untuk retouch" };
      const { textFree: tfR, prompt: pR } = bersihTextFree(prompt);
      const promptR = tfR ? `${pR} ${aturanTanpaTeks}` : prompt;
      const retouchSekali = async () => {
        const poster = await cfEditPoster(promptR, image, cf, payload?.size !== "768x1344");
        return { ok: true, image: poster, via: "cloudflare-retouch", detail: "" };
      };
      try {
        return await retouchSekali();
      } catch (err1) {
        const aR = String((err1 && err1.message) || err1);
        // agreement BFL utk klein/dev — setujui sekali lalu ulang SEKALI
        if (/agree|terms|agreement|licens/i.test(aR)) {
          try {
            await cfAgreeModel(cf, "@cf/black-forest-labs/flux-2-klein-4b");
            await cfAgreeModel(cf, "@cf/black-forest-labs/flux-2-dev");
            return await retouchSekali();
          } catch (err2) {
            return { ok: false, error: String((err2 && err2.message) || err2).slice(0, 200) };
          }
        }
        return { ok: false, error: aR.slice(0, 200) };
      }
    }
    // v1.0.38: penyedia Cloudflare (GRATIS) — vision llama + FLUX.1 schnell;
    // gagal → ok:false (fallback grade lokal), TIDAK diam-diam pindah ke z.ai
    // supaya pengguna tidak terekspos biaya tanpa sengaja.
    if (payload?.provider === "cloudflare") {
      const cf = readCFKey();
      if (!cf.account || !cf.token) return { ok: false, error: "Kredensial Cloudflare belum diisi" };
      const judul = (prompt.match(/judul "([^"]+)"/) || [])[1] || "";
      try {
        const deskripsi = await cfDescribeScene(image, cf);
        // v1.0.40: EDIT dulu — frame utuh dikirim ke FLUX.2 Klein 4B (wajah &
        // adegan terjaga); bila gagal → txt2img FLUX.1 schnell (deskripsi adegan).
      try {
        const poster = await cfEditPoster(cfEditPrompt(prompt, deskripsi, judul), image, cf, payload?.size !== "768x1344");
        return { ok: true, image: poster, via: "cloudflare-edit" };
      } catch (errEdit) {
        // v1.0.49: alasan gagal edit dikirim ke UI (label status) — dulu diam-diam
        const alasanEdit = String((errEdit && errEdit.message) || errEdit).slice(0, 140);
        // v1.0.49: agreement BFL juga berlaku utk schnell (txt2img) — setujui + lanjut
        if (/agree|terms|agreement|licens/i.test(alasanEdit)) await cfAgreeModel(cf, "@cf/black-forest-labs/flux-1-schnell");
        const poster = await cfGeneratePoster(cfPosterPrompt(prompt, deskripsi, judul), cf, payload?.size !== "768x1344");
        return { ok: true, image: poster, via: "cloudflare-txt2img", detail: alasanEdit };
      }
      } catch (err) {
        return { ok: false, error: String((err && err.message) || err).slice(0, 200) };
      }
    }
    // v1.0.47: penyedia Mage (mage.space) — edit img2img dulu (field image data URL),
    // gagal → txt2img; async: submit → poll status_url s.d. 150 dtk → unduh hasil → dataURL.
    // v1.1.7: Mage memensiunkan model lama gpt-image-2.5-flare (dok resmi kini hanya
    // flux2: POST /v1/flux2/generate, model_id flux2-dev, field `image` dataURL SAMA,
    // aspect_ratio SAMA, respons async SAMA — flux2 ±40 Gems bawaan). Coba model lama
    // dulu (lebih murah bila masih ada), bila model tak dikenal (404) → flux2 otomatis.
    // Galat AKUN (402 payment_required / 429 rate) → berhenti, TIDAK diulang per model.
    if (payload?.provider === "mage") {
      const mk = readMageKey();
      if (!mk) return { ok: false, error: "Kunci mage.space belum diisi" };
      const mageAr = payload?.size === "768x1344" ? "9:16" : "16:9";
      const { textFree: mf, prompt: mp } = bersihTextFree(prompt);
      const magePrompt =
        mp +
        (mf ? ` ${aturanTanpaTeks}` : "") +
        ` The result must look like a REAL PHOTOGRAPH (photorealistic) — no cartoon, no anime, no illustration, no 3D render.`;
      const MAGE_MODELS = [
        { path: "gpt-image-2.5-flare", id: "gpt-image-2.5-flare" },
        { path: "flux2", id: "flux2-dev" },
      ];
      const mageRun = async (denganGambar, model) => {
        const body = { prompt: magePrompt.slice(0, 4000), model_id: model.id, aspect_ratio: mageAr };
        if (denganGambar) body.image = image;
        const sub = await fetch(`${MAGE_BASE}/${model.path}/generate`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${mk}`,
            "Content-Type": "application/json",
            "Idempotency-Key": `novacut-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          },
          body: JSON.stringify(body),
        });
        const js = await sub.json().catch(() => ({}));
        if (!sub.ok) {
          const kode = String(js?.error?.code || js?.code || "");
          const pesan = String(js?.error?.message || js?.message || "").slice(0, 160);
          const tag = `Mage HTTP ${sub.status}${kode ? ` (${kode})` : ""}: ${pesan || "gagal"}`;
          const err = new Error(tag.slice(0, 200));
          if (sub.status === 402 || /payment_required|insufficient_gems/i.test(kode)) {
            err.mageStop = true; // API akun terkunci — semua model pasti ditolak sama
          } else if (sub.status === 429 || /too_many_requests|rate limit/i.test(kode)) {
            err.mageStop = true;
          } else if (sub.status === 404 || /no such endpoint|not_found|invalid model|model.*(not|no).*(exist|found|available)/i.test(`${kode} ${pesan}`)) {
            err.mageModel = true; // model pensiun/tak dikenal → coba model berikutnya
          }
          throw err;
        }
        const stUrl = js.status_url || js?.request?.status_url;
        if (!stUrl) throw new Error("respons Mage tidak berisi status_url");
        const t0 = Date.now();
        while (Date.now() - t0 < 150000) {
          await new Promise((r) => setTimeout(r, 3000));
          const st = await fetch(stUrl, { headers: { Authorization: `Bearer ${mk}` } });
          const sj = await st.json().catch(() => ({}));
          const stat = sj.status || sj?.request?.status;
          if (stat === "completed") {
            const url = sj?.result?.url || sj?.request?.result?.url;
            if (!url) throw new Error("hasil Mage tidak berisi url gambar");
            const imgRes = await fetch(url);
            const buf = Buffer.from(await imgRes.arrayBuffer());
            const ct = imgRes.headers.get("content-type") || "image/png";
            return `data:${ct};base64,${buf.toString("base64")}`;
          }
          if (stat === "failed" || stat === "cancelled") throw new Error(String(sj?.error?.message || sj?.failure_reason || "generasi Mage gagal").slice(0, 160));
        }
        throw new Error("waktu tunggu Mage habis (150 dtk)");
      };
      try {
        // v1.1.7: urutan coba — per model: edit img2img dulu (bila ada frame) → txt2img;
        // galat model (404) pindah ke model berikutnya; galat akun (402/429) berhenti.
        let terakhir = "";
        for (const model of MAGE_MODELS) {
          for (const dgn of image ? [true, false] : [false]) {
            try {
              const poster = await mageRun(dgn, model);
              return { ok: true, image: poster, via: dgn ? "mage-edit" : "mage-txt2img", model: model.id };
            } catch (err) {
              terakhir = String((err && err.message) || err);
              if (err && err.mageStop) throw err;
              // mageModel / galat lain → lanjut kombinasi berikutnya
            }
          }
        }
        throw new Error(terakhir || "generasi Mage gagal");
      } catch (err) {
        return { ok: false, error: String((err && err.message) || err).slice(0, 200) };
      }
    }
    // v1.0.55: penyedia ke-4 MiniMax H3 — mesin "Minimax H3" yang dipakai pengguna
    // di mivo.com/generate/studio, via API RESMI platform.minimax.io (kunci sendiri).
    // OpenAI-style: /v1/images/edits (frame sbg referensi img2img, seperti "Add
    // reference images" di Mivo) → /v1/images/generations (txt2img); respons
    // LANGSUNG data[0].b64_json tanpa polling. Prompt rewrite otomatis ada di
    // sisi API — sama dgn "Prompt rewrite" di studio Mivo.
    if (payload?.provider === "minimax") {
      const mk = readMiniMaxKey();
      if (!mk) return { ok: false, error: "Kunci MiniMax belum diisi" };
      const mxSize = payload?.size === "768x1344" ? "768x1344" : "1344x768"; // keduanya kelipatan 32
      const { textFree: xf, prompt: xp } = bersihTextFree(prompt);
      const mxPrompt =
        xp +
        (xf ? ` ${aturanTanpaTeks}` : "") +
        ` The result must look like a REAL PHOTOGRAPH (photorealistic) — no cartoon, no anime, no illustration, no 3D render.`;
      const mxRun = async (denganGambar) => {
        const ctrl = new AbortController();
        const to = setTimeout(() => ctrl.abort(), 240000);
        try {
          const body = { model: "MiniMax-H3-Image", prompt: mxPrompt.slice(0, 6000), size: mxSize, n: 1, response_format: "b64_json", output_format: "png" };
          if (denganGambar) body.images = [{ image_url: image }];
          const res = await fetch(`https://api.minimax.io/v1/images/${denganGambar ? "edits" : "generations"}`, {
            method: "POST",
            headers: { Authorization: `Bearer ${mk}`, "Content-Type": "application/json" },
            body: JSON.stringify(body),
            signal: ctrl.signal,
          });
          const js = await res.json().catch(() => ({}));
          if (!res.ok) throw new Error(String(js?.error?.message || js?.message || js?.base_resp?.status_msg || `HTTP ${res.status}`).slice(0, 160));
          const item = js?.data?.[0];
          if (item?.b64_json) return `data:image/png;base64,${item.b64_json}`;
          if (item?.url) {
            const r2 = await fetch(item.url, { signal: ctrl.signal });
            const buf = Buffer.from(await r2.arrayBuffer());
            return `data:${r2.headers.get("content-type") || "image/png"};base64,${buf.toString("base64")}`;
          }
          throw new Error(String(item?.error || js?.message || "respons MiniMax tidak berisi gambar").slice(0, 160));
        } finally {
          clearTimeout(to);
        }
      };
      try {
        const poster = await mxRun(!!image);
        return { ok: true, image: poster, via: image ? "minimax-edit" : "minimax-txt2img" };
      } catch (errEdit) {
        if (!image) return { ok: false, error: String((errEdit && errEdit.message) || errEdit).slice(0, 160) };
        try {
          const poster = await mxRun(false);
          return { ok: true, image: poster, via: "minimax-txt2img" };
        } catch (errGen) {
          return { ok: false, error: String((errGen && errGen.message) || errGen).slice(0, 160) };
        }
      }
    }
    // v1.2.29: penyedia ke-7 Pollinations.ai — v1.2.31 MODEL KLEIN (FLUX.2 Klein
    // 4B, alias resmi klein). Dengan kunci sk_:
    // gen.pollinations.ai/image (Authorization Bearer, antrean prioritas);
    // TANPA kunci: image.pollinations.ai/prompt anonim GRATIS (batas ±1 gambar/
    // 45 detik per IP). Pollinations hanya txt2img; 429 diulang SEKALI
    // setelah jeda (kunci 8 dtk, anonim 46 dtk) agar batch satu-per-satu lancar.
    if (payload?.provider === "pollinations") {
      const pk = readPollinationsKey();
      const { textFree: yf, prompt: yp } = bersihTextFree(prompt);
      // v1.2.30: ANTI KATA "JUDUL" DILUKIS FLUX — laporan pengguna (screenshot):
      // poster Pollinations menampilkan kata "Judli" (ejaan kacau kata "judul")
      // besar di TENGAH poster, selain judul asli yang benar di atas. Sebab:
      // instruksi judul berbahasa Indonesia "dengan menggunakan judul "X"
      // sebagai judul di poster" (buildPosterPrompt) + sisa kata "judul" di teks
      // gaya dibaca FLUX sebagai TEKS yang harus dilukis — kata "judul" pun
      // tercetak dgn ejaan kacau. Perbaikan KHUSUS jalur Pollinations (mesin
      // lain TIDAK tersentuh):
      // (1) judul diambil dari payload.judul (renderer, paling akurat — ikut
      //     dikirim lewat preload v1.2.30), fallback regex segmen instruksi;
      // (2) segmen instruksi judul Indonesia + ekor "PENTING: semua tulisan..."
      //     DIBUANG dari teks gaya (diganti aturan margin berbahasa Inggris);
      // (3) sisa kata "judul" di teks gaya diganti "title" — tak ada lagi kata
      //     Indonesia yang bisa tercetak jadi teks liar di poster;
      // (4) prompt dirakit ulang berstruktur Inggris: "The ONLY text allowed on
      //     the poster is this exact title, spelled correctly" + larangan teks
      //     lain/placeholder/watermark — FLUX tidak melukis kata liar lagi.
      // v1.2.32: ANTI 2 JUDUL BERTUMPUK — laporan pengguna (screenshot): poster
      // menampilkan 2 tulisan judul bertumpuk: judul panjang yang BENAR di atas
      // + blok huruf kacau ("POIUE") besar di tengah. Sebab: frasa gaya pengguna
      // "gabungan tulisan font besar dan font kecil" dibaca model sebagai DUA
      // blok teks terpisah — blok besar tak punya isi lalu diisi huruf karangan.
      // Perbaikan KHUSUS jalur Pollinations (mesin lain TIDAK tersentuh):
      // (5) frasa pemicu duplikasi di teks gaya DINETRALKAN → "ukuran huruf
      //     bervariasi" (niat pengguna — huruf besar-kecil campur — tetap hidup,
      //     tapi jadi SATU blok judul, bukan dua blok);
      // (6) prompt Inggris diuat ulang: "Render the title exactly ONCE as a
      //     single cohesive text block — never repeat or duplicate" + aturan
      //     judul panjang "use smaller letters and more lines ... never
      //     abbreviate the title into random letters or invented words"
      //     (anti "POIUE"); ukuran kata boleh bervariasi dalam SATU judul;
      // (7) "Style:" dipindah ke PALING AKHIR prompt — potongan .slice(0,1200)
      //     tak pernah memotong aturan; bila teks gaya panjang, hanya ekor
      //     gaya yang terpotong (dulu aturan bisa ikut terpotong karena
      //     RULES berada SETELAH Style).
      const plgnJudulPayload = String(payload?.judul || "").replace(/["\\]/g, "").trim().slice(0, 300);
      const plgnMatchJudul = yp.match(/dengan menggunakan judul\s*"([^"]*)"\s*sebagai judul di poster/i) || yp.match(/judul\s*"([^"]+)"/i);
      const plgnJudul = plgnJudulPayload || (plgnMatchJudul ? plgnMatchJudul[1].replace(/["\\]/g, "").trim().slice(0, 300) : "");
      let plgnGaya = plgnMatchJudul ? yp.replace(plgnMatchJudul[0], " ") : yp;
      const plgnIdxPenting = plgnGaya.search(/\.?\s*PENTING:\s*semua tulisan pada poster/);
      if (plgnIdxPenting >= 0) plgnGaya = plgnGaya.slice(0, plgnIdxPenting);
      plgnGaya = plgnGaya
        // v1.2.32: frasa "gabungan tulisan font besar dan font kecil" (dan
        // variasinya: huruf besar/kecil, urutan terbalik) → "ukuran huruf
        // bervariasi" — mencegah model melukis DUA blok teks terpisah.
        .replace(/gabungan\s+(?:(?:tulisan|huruf|teks|font)\s+){0,2}(?:besar|kecil)\s+dan\s+(?:(?:tulisan|huruf|teks|font)\s+){0,2}(?:besar|kecil)/gi, "ukuran huruf bervariasi")
        .replace(/(?:(?:tulisan|teks)\s+)?(?:huruf|font)\s+besar\s+dan\s+(?:(?:tulisan|teks)\s+)?(?:huruf|font)\s+kecil/gi, "ukuran huruf bervariasi")
        .replace(/\bjudul\b/gi, "title").replace(/\s{2,}/g, " ").replace(/^\s*[,.]\s*|\s*[,.]\s*$/g, "").trim();
      const plgnPrompt = yf
        ? `${yp} ${aturanTanpaTeks}`.slice(0, 1200)
        : (plgnJudul
          ? `Cinematic movie poster, photorealistic. The ONLY text allowed on the poster is this exact title, spelled correctly: "${plgnJudul}". Render the title exactly ONCE as a single cohesive text block — never repeat or duplicate the title, no second copy, no subtitle, no tagline, no extra text. Word sizes may vary within the title (some words larger, some smaller); if the title is long, use smaller letters and more lines so every word is spelled correctly — never abbreviate the title into random letters or invented words. Keep all text fully inside the image with safe margins from every edge (never cropped); do not write any other words, letters, numbers, placeholder text or watermarks besides the title. Style: ${plgnGaya}.`
          : yp
        ).slice(0, 1200);
      const plgnSejajar = payload?.size !== "768x1344";
      const plgnW = plgnSejajar ? 1344 : 768;
      const plgnH = plgnSejajar ? 768 : 1344;
      const plgnJeda = (ms) => new Promise((r) => setTimeout(r, ms));
      const plgnUrl = (dasar) =>
        `${dasar}/${encodeURIComponent(plgnPrompt)}?model=klein&width=${plgnW}&height=${plgnH}&nologo=true&seed=${Date.now() % 1000000000}`;
      const plgnAmbil = async (url, pakaiKunci) => {
        const ctrl = new AbortController();
        const to = setTimeout(() => ctrl.abort(), 170000);
        try {
          const res = await fetch(url, {
            headers: pakaiKunci ? { Authorization: `Bearer ${pk}` } : {},
            signal: ctrl.signal,
          });
          if (res.status === 401 || res.status === 403) throw new Error("Kunci Pollinations salah/kedaluwarsa (HTTP 401) — periksa kartu Mesin Poster AI");
          if (res.status === 429) throw new Error("429 batas laju pollinations.ai — anonim ±1 gambar/45 detik, tunggu lalu coba lagi");
          if (!res.ok) {
            const teks = await res.text().catch(() => "");
            throw new Error(`Pollinations HTTP ${res.status}: ${(teks || "gagal").slice(0, 140)}`);
          }
          const buf = Buffer.from(await res.arrayBuffer());
          if (!buf.length) throw new Error("Pollinations mengembalikan gambar kosong");
          const ct = res.headers.get("content-type") || "image/jpeg";
          return `data:${ct};base64,${buf.toString("base64")}`;
        } finally {
          clearTimeout(to);
        }
      };
      try {
        if (pk) {
          // kunci sk_ → jalur resmi gen.pollinations.ai (model Klein — FLUX.2 Klein 4B)
          try {
            const poster = await plgnAmbil(plgnUrl("https://gen.pollinations.ai/image"), true);
            return { ok: true, image: poster, via: "pollinations-klein" };
          } catch (errKunci) {
            const alasan = String((errKunci && errKunci.message) || errKunci);
            if (/429/.test(alasan)) {
              // batas 7 dtk/permintaan utk kunci — jeda 8 dtk lalu ulang SEKALI
              await plgnJeda(8000);
              const poster = await plgnAmbil(plgnUrl("https://gen.pollinations.ai/image"), true);
              return { ok: true, image: poster, via: "pollinations-klein-ulang" };
            }
            // kunci bermasalah → jatuh ke anonim agar poster TETAP jadi (alasan ikut dilaporkan)
            const poster = await plgnAmbil(plgnUrl("https://image.pollinations.ai/prompt"), false);
            return { ok: true, image: poster, via: "pollinations-anonim", detail: alasan.slice(0, 140) };
          }
        }
        // tanpa kunci → anonim gratis; 429 → jeda 46 detik lalu ulang SEKALI
        try {
          const poster = await plgnAmbil(plgnUrl("https://image.pollinations.ai/prompt"), false);
          return { ok: true, image: poster, via: "pollinations-anonim" };
        } catch (errAnon) {
          if (!/429/.test(String((errAnon && errAnon.message) || errAnon))) throw errAnon;
          await plgnJeda(46000);
          const poster = await plgnAmbil(plgnUrl("https://image.pollinations.ai/prompt"), false);
          return { ok: true, image: poster, via: "pollinations-anonim-ulang" };
        }
      } catch (err) {
        return { ok: false, error: String((err && err.message) || err).slice(0, 200) };
      }
    }
    const key = readAIKey();
    if (key) {
      // v1.0.43: vision TIDAK FATAL lagi — dahulu satu kegagalan glm-4.6v-flash
      // (model tua/pensiun/saldo/kunci) membatalkan SELURUH blok → poster Z.ai
      // tidak pernah jadi dan selalu jatuh ke cover bawaan. Kini kegagalan
      // deskripsi hanya dilewati (judul tetap terbawa di prompt), poster tetap
      // digambar; pesan kegagalan disimpan agar toast di app menunjukkan SEBAB.
      let deskripsi = "";
      try {
        deskripsi = await pubDescribeScene(image, key);
      } catch (errVis) {
        lastAIPosterError = String((errVis && errVis.message) || errVis).slice(0, 200);
      }
      try {
        // v1.0.44: img2img dulu (frame utuh → adegan video terjaga di poster);
        // gagal/tak didukung → txt2img dgn deskripsi adegan scene-first
        const promptPublik = posterPromptPublik(prompt, deskripsi || "dramatic cinematic scene");
        const posterEdit = await pubEditPoster(image, promptPublik, key, sizePub, payload?.quality);
        if (posterEdit) return { ok: true, image: posterEdit, via: "publik-edit" };
        const poster = await pubGeneratePoster(promptPublik, key, sizePub, payload?.quality);
        if (poster) return { ok: true, image: poster, via: "publik" };
        lastAIPosterError = "respons gambar kosong";
      } catch (err) {
        // kunci ada tapi gagal (saldo/koneksi/model) → simpan pesan untuk toast
        lastAIPosterError = String((err && err.message) || err).slice(0, 200);
      }
    }
    try {
      const mod = await import("z-ai-web-dev-sdk");
      const ZAI = mod.default ?? mod;
      const zai = await ZAI.create();
      const res = await zai.images.generations.edit({
        prompt: prompt.slice(0, 1200),
        images: [{ url: image }],
        size: payload?.size === "768x1344" ? "768x1344" : "1344x768",
      });
      const b64 = res?.data?.[0]?.base64;
      if (!b64) return { ok: false, error: lastAIPosterError || "respons AI kosong" };
      return { ok: true, image: `data:image/png;base64,${b64}`, via: "sdk" };
    } catch (err) {
      const pesan = String((err && err.message) || err);
      // v1.2.0: sebab JELAS bila paket SDK hilang dari installer (build desktop)
      const hilang = /Cannot find package.{0,40}z-ai-web-dev-sdk/i.test(pesan);
      return {
        ok: false,
        error: (hilang
          ? "Mesin poster Z.ai tidak terpasang dalam build desktop — LANJUT OTOMATIS ke Mage Web (browser · Gems gratis), atau pilih Mage Web di kartu Mesin Poster AI"
          : lastAIPosterError || pesan
        ).slice(0, 200),
      };
    }
  });

  // Matikan PC (Windows) setelah batch selesai — jeda 60 detik memberi kesempatan
  // membatalkan lewat terminal (`shutdown /a`) bila berubah pikiran.
  ipcMain.handle("app:shutdown", async () => {
    try {
      const { exec } = require("child_process");
      exec("shutdown /s /t 60");
      return { ok: true };
    } catch (err) {
      return { ok: false, error: String((err && err.message) || err) };
    }
  });
}

registerFSIpc();

function startServer() {
  return new Promise((resolve, reject) => {
    server = http.createServer((req, res) => {
      try {
        const urlPath = decodeURIComponent((req.url || "/").split("?")[0]);
        let p = path.normalize(path.join(ROOT, urlPath));
        if (!p.startsWith(ROOT)) {
          res.writeHead(403);
          res.end();
          return;
        }
        let stat = fs.existsSync(p) ? fs.statSync(p) : null;
        if (!stat || stat.isDirectory()) p = path.join(ROOT, "index.html");
        const ext = path.extname(p).toLowerCase();
        res.writeHead(200, {
          "Content-Type": MIME[ext] || "application/octet-stream",
          "Cache-Control": "no-cache",
        });
        fs.createReadStream(p).pipe(res);
      } catch (e) {
        res.writeHead(500);
        res.end("error");
      }
    });
    server.on("error", reject);
    server.listen(0, "127.0.0.1", () => resolve(server.address().port));
  });
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  let win = null;

  app.on("second-instance", () => {
    if (win) {
      if (win.isMinimized()) win.restore();
      win.focus();
    }
  });

  app.whenReady().then(async () => {
    Menu.setApplicationMenu(null);
    const port = await startServer();
    const iconPath = path.join(__dirname, "..", "build", "icon.png");
    win = new BrowserWindow({
      width: 1500,
      height: 940,
      minWidth: 1080,
      minHeight: 680,
      backgroundColor: "#05060e",
      show: false,
      autoHideMenuBar: true,
      title: "NOVACUT Studio",
      webPreferences: {
        autoplayPolicy: "no-user-gesture-required",
        contextIsolation: true,
        nodeIntegration: false,
        spellcheck: false,
        // render kilat harus tetap jalan walau jendela diminimalkan
        backgroundThrottling: false,
        preload: path.join(__dirname, "preload.cjs"),
      },
      ...(fs.existsSync(iconPath) ? { icon: iconPath } : {}),
    });
    win.setMenuBarVisibility(false);
    win.once("ready-to-show", () => win.show());
    jendelaUtama = win;
    await win.loadURL(`http://127.0.0.1:${port}/`);
  });

  app.on("window-all-closed", () => {
    if (server) server.close();
    app.quit();
  });
}
