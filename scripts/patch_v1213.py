# -*- coding: utf-8 -*-
# v1.2.13 — LEPAS TAUTAN AKUN MIVO (bersihkan sesi login)
# Permintaan pengguna: pada opsi "🌐 Studio Mivo dalam app (login tersimpan)"
# sediakan fitur clear cache — akun Google/email yang sudah tertaut bisa
# DILEPAS dan diganti akun baru. Dulu login tersimpan otomatis (partisi
# persist:mivo) TAPI tidak ada cara melepasnya.
import io

ok = []

# ---------- 1) main.cjs: import session + handler mivo:clear-session ----------
p = "/home/z/my-project/electron/main.cjs"
s = io.open(p, encoding="utf-8").read()

lama = 'const { app, BrowserWindow, Menu, Notification, dialog, ipcMain, shell, clipboard, nativeImage } = require("electron");'
baru = 'const { app, BrowserWindow, Menu, Notification, dialog, ipcMain, shell, clipboard, nativeImage, session } = require("electron");'
assert s.count(lama) == 1, "anchor main: require electron"
s = s.replace(lama, baru)

lama = '''  ipcMain.handle("mivo:studio-open", (_e, payload) => bukaStudioMivo(payload?.model ? String(payload.model) : "", "", ""));'''
baru = '''  ipcMain.handle("mivo:studio-open", (_e, payload) => bukaStudioMivo(payload?.model ? String(payload.model) : "", "", ""));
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
  });'''
assert s.count(lama) == 1, "anchor main: studio-open"
s = s.replace(lama, baru)
io.open(p, "w", encoding="utf-8").write(s)
ok.append("main.cjs ✓")

# ---------- 2) preload.cjs: expose clearMivoSession ----------
p = "/home/z/my-project/electron/preload.cjs"
s = io.open(p, encoding="utf-8").read()
lama = '''  mivoStudioOpen: (model) => ipcRenderer.invoke("mivo:studio-open", { model }),'''
baru = '''  mivoStudioOpen: (model) => ipcRenderer.invoke("mivo:studio-open", { model }),
  // v1.2.13: bersihkan sesi login Studio Mivo (partisi persist:mivo) — lepas
  // tautan akun Google/email lama → bisa login akun baru (tersimpan otomatis)
  clearMivoSession: () => ipcRenderer.invoke("mivo:clear-session"),'''
assert s.count(lama) == 1, "anchor preload"
s = s.replace(lama, baru)
io.open(p, "w", encoding="utf-8").write(s)
ok.append("preload.cjs ✓")

# ---------- 3) fsBridge.ts: tipe novacutAI ----------
p = "/home/z/my-project/src/lib/editor/fsBridge.ts"
s = io.open(p, encoding="utf-8").read()
lama = '''  mivoStudioOpen?: (model?: string) => Promise<{ ok: boolean; error?: string }>;'''
baru = '''  mivoStudioOpen?: (model?: string) => Promise<{ ok: boolean; error?: string }>;
  /** v1.2.13: bersihkan sesi login Studio Mivo (partisi persist:mivo) — lepas
   * tautan akun Google/email lama → bisa login akun baru (tersimpan otomatis) */
  clearMivoSession?: () => Promise<{ ok: boolean; error?: string }>;'''
assert s.count(lama) == 1, "anchor fsBridge"
s = s.replace(lama, baru)
io.open(p, "w", encoding="utf-8").write(s)
ok.append("fsBridge.ts ✓")

# ---------- 4) AIKeyCard.tsx: tombol LEPAS TAUTAN ----------
p = "/home/z/my-project/src/components/editor/AIKeyCard.tsx"
s = io.open(p, encoding="utf-8").read()
lama = '''              >
                🌐 Studio Mivo dalam app (login tersimpan)
              </button>'''
baru = '''              >
                🌐 Studio Mivo dalam app (login tersimpan)
              </button>
              <button
                onClick={() => {
                  if (!window.novacutAI?.clearMivoSession) return;
                  if (!confirm("Lepas tautan akun Mivo?\\n\\nSesi login Studio Mivo dalam app dibersihkan: akun Google/email yang sekarang tertaut DILEPAS. Setelah ini buka lagi 🌐 Studio Mivo dalam app lalu login dengan akun BARU — login baru tersimpan otomatis seperti sebelumnya.\\n\\nLanjutkan?")) return;
                  void window.novacutAI.clearMivoSession().then((r) => {
                    if (r && !r.ok) setStatusMivo((prev) => [`⚠ Gagal membersihkan sesi: ${r.error || "tak diketahui"}`, ...prev].slice(0, 6));
                  });
                }}
                className="rounded-md border border-amber-500/50 bg-amber-500/15 px-2 py-1 text-[10px] font-semibold text-amber-100 transition hover:border-amber-400"
              >
                🔑 Lepas tautan akun (bersihkan sesi login)
              </button>'''
assert s.count(lama) == 1, "anchor AIKeyCard"
s = s.replace(lama, baru)
io.open(p, "w", encoding="utf-8").write(s)
ok.append("AIKeyCard.tsx ✓")

print(" | ".join(ok))
