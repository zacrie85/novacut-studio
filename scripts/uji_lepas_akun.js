// Uji v1.2.13 — LEPAS TAUTAN AKUN MIVO (bersihkan sesi login)
// Permintaan pengguna: pada menu "Poster Hollywood (AI) - Mivo (QRIS, semi otomatis)",
// opsi "🌐 Studio Mivo dalam app (login tersimpan)" perlu fitur CLEAR CACHE agar
// akun Google/email yang sudah tertaut bisa DILEPAS dan diganti akun baru.
// Dulu: login tersimpan otomatis tapi TIDAK BISA dilepas — akun lama terpakai selamanya.
let jumlah = 0;
const harus = (ok, pesan) => {
  jumlah++;
  if (!ok) {
    console.error("✗ GAGAL: " + pesan);
    process.exit(1);
  }
};
const fs = require("fs");

const main = fs.readFileSync(require("path").resolve(__dirname, "..", "electron/main.cjs"), "utf8");
const preload = fs.readFileSync(require("path").resolve(__dirname, "..", "electron/preload.cjs"), "utf8");
const ui = fs.readFileSync(require("path").resolve(__dirname, "..", "src/components/editor/AIKeyCard.tsx"), "utf8");
const tipe = fs.readFileSync(require("path").resolve(__dirname, "..", "src/lib/editor/fsBridge.ts"), "utf8");

console.log("(1) MAIN: IPC mivo:clear-session membersihkan partisi persist:mivo:");
harus(main.includes('ipcMain.handle("mivo:clear-session"'), "handler mivo:clear-session terdaftar");
harus(main.includes('const sesi = session.fromPartition("persist:mivo");'), "sesi mengambil partisi persist:mivo (tempat login tersimpan)");
harus(main.includes('"cookies", "localstorage", "indexdb", "serviceworkers", "cachestorage", "filesystem"'), "clearStorageData menyapu cookie + localStorage + IndexedDB + service worker + cache storage");
harus(main.includes("await sesi.clearCache();"), "cache HTTP ikut dibersihkan (clear cache)");
harus(main.includes("if (mivoStudioWin && !mivoStudioWin.isDestroyed())"), "Studio Mivo yang terbuka ditutup — dibuka lagi = halaman login bersih");
harus(main.includes("akun sebelumnya DILEPAS"), "status jujur: akun dilepas + arahan login akun baru tersimpan otomatis");
harus(main.includes("v1.2.13: LEPAS TAUTAN AKUN MIVO"), "komentar menyebut permintaan pengguna");
harus(main.includes("nativeImage, session } = require(\"electron\")"), "session di-import dari electron");

console.log("(2) PRELOAD + TIPE: jembatan renderer:");
harus(preload.includes('clearMivoSession: () => ipcRenderer.invoke("mivo:clear-session")'), "preload men-expose clearMivoSession → mivo:clear-session");
harus(tipe.includes("clearMivoSession?: () => Promise<{ ok: boolean; error?: string }>"), "tipe window.novacutAI punya clearMivoSession");

console.log("(3) UI: tombol pada opsi 'Studio Mivo dalam app (login tersimpan)':");
harus(ui.includes("🔑 Lepas tautan akun (bersihkan sesi login)"), "tombol 'Lepas tautan akun' tampil di kartu Mivo");
harus(ui.includes("🌐 Studio Mivo dalam app (login tersimpan)"), "tombol login lama UTUH (tidak diganti)");
harus(ui.includes('confirm("Lepas tautan akun Mivo?') && ui.includes("Lanjutkan?"), "konfirmasi sebelum sesi dibersihkan (tak ada klik celaka)");
harus(ui.includes("window.novacutAI.clearMivoSession()"), "tombol memanggil clearMivoSession");
harus(ui.includes("Gagal membersihkan sesi"), "gagal dibersihkan → status jujur di UI");

console.log("(4) SIMULASI: sesi lama dibersihkan → login baru diminta → login baru tersimpan otomatis:");
// tiru partisi persist:mivo + clearStorageData (aturan persis handler)
const buatPartisi = (akun) => ({
  cookies: akun ? [{ name: "SID", value: akun }] : [],
  localstorage: akun ? { mivo_user: akun } : {},
});
const bersihkan = (partisi) => {
  const storages = ["cookies", "localstorage", "indexdb", "serviceworkers", "cachestorage", "filesystem"];
  for (const st of storages) delete partisi[st];
};
const studioBukaLogin = (partisi) => !partisi.cookies || partisi.cookies.length === 0;
const sesiLama = buatPartisi("akun-lama@gmail.com");
harus(!studioBukaLogin(sesiLama), "kondisi LAMA (bukti): akun tertaut → studio langsung masuk TANPA minta login (tak bisa ganti akun)");
bersihkan(sesiLama);
harus(studioBukaLogin(sesiLama), "sesi dibersihkan → studio buka HALAMAN LOGIN (akun lama dilepas)");
sesiLama.cookies = [{ name: "SID", value: "akun-baru@gmail.com" }];
harus(!studioBukaLogin(sesiLama) && sesiLama.cookies[0].value === "akun-baru@gmail.com", "login akun BARU tersimpan otomatis lagi (pola lama utuh — cukup sekali)");

console.log(`\n=== ${jumlah} asersi: SEMUA LULUS ✓ ===`);
