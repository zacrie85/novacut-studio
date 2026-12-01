#!/usr/bin/env python3
# Rilis v1.0.79 — push main + tag (tag dibuat SETELAH commit pada commit
# spesifiknya), buat GitHub Release (pemicu CI), pantau CI.
import json
import os
import subprocess
import time
import urllib.request

REPO = "zacrie85/novacut-studio"
TAG = "v1.0.79"

BODY = """## v1.0.79 — 💾 Aplikasi mengingat setelan terakhir (auto-save semua setelan + menu terakhir)

Permintaan pengguna: *"mau kawan buatkan pengaturan 💾 Aplikasi mengingat setelan terakhir — apakah ini juga bisa menyimpan settingan setiap mode atau menu yang aku pilih"*.

**Dulu**: setelan playlist export hanya tersimpan kalau tombol **"Terapkan & Simpan Setelan"** diklik — perubahan yang lupa ditombol hilang saat aplikasi ditutup; setelan **panel Export (Mode Pro)**, **setelan Cover**, **snap/kualitas** dan **menu/tab terakhir** TIDAK tersimpan sama sekali (kembali ke bawaan tiap aplikasi dibuka).

### 1) Auto-save semua setelan (tanpa perlu tombol)
- Modul baru `autoSetelan.ts`: pengamat store — **setiap perubahan setelan otomatis tersimpan** ke penyimpanan lokal dengan **debounce 600 ms** (10 perubahan bertubi-tubi = hanya 1 penulisan).
- Dipulihkan otomatis saat aplikasi dibuka lagi — `initAutoSetelan()` dipasang di EditorShell **sebelum** setelan playlist dimuat agar tidak tertimpa.
- Tombol "Terapkan & Simpan Setelan" tetap ada sebagai konfirmasi manual, tapi tidak lagi wajib.

### 2) Yang kini DIINGAT (semua mode & menu)
- **Panel Export (Mode Pro)**: single/split, dasar pembagian, jumlah bagian, durasi per bagian, potong mulai & akhir (trim), mesin render kilat/compat, subtitle AI + tingkat akurasi, **folder tujuan hasil render**.
- **Setelan Cover**: template, durasi 1–10 detik, AI poster on/off, mode auto/manual, gambar apa adanya, gaya latar (adegan/hitam/poster AI) + cakupan, gaya bingkai (none/klasik/modern/futuristik), **prompt poster AI**.
- **Preferensi kecil**: snap, pratinjau teks, kualitas 720p/1080p (kualitas pulih via `setQuality` agar lebar×tinggi ikut menyesuaikan).
- **Menu/tab terakhir Mode Pro**: menu kiri (media/playlist/langsung/musik/cover) & menu kanan (klip/efek/teks/export) — aplikasi terbuka persis di menu yang terakhir dipilih.
- **Sudah lama diingat & kini ikut otomatis**: seluruh setelan Playlist Export — termasuk **Batas Waktu Per Video** (45/60/90 menit) & **Gerbang Video Berikutnya**, gaya tulisan, mode Sederhana/Pro, preset satu-klik.

### 3) Dijaga (tidak ikut tersimpan / aman)
- Field **sementara dibuang** saat menyimpan: pesan error cover (`coverAIError`), ID asset sesi (`frameAssetId`/`manualAssetId`) — media timeline, antrean & hasil render juga tidak ikut.
- **Data rusak / JSON invalid → bawaan** tanpa crash; angka dijepit ke rentang aman & pilihan divalidasi (mirror gaya `playlistExport.ts`); tab basi dari versi lama → fallback menu pertama.
- Tombol **"Bersihkan Cache" / "Optimasi Aplikasi"** tidak menyentuh kunci setelan (`novacut.setelan.*`) — pilihan pengguna aman.

### ✅ Diuji
Uji ingat setelan BARU — **24 asersi** (9 statis `autoSetelan.ts` + 3 statis EditorShell + simulasi localStorage: **skenario utama pengguna — Batas Waktu pilih 60 menit → app ditutup → dibuka lagi → tetap 60** & gerbang 3 terpulih; panel Export folder `D:/HASIL` + trim 120 dtk pulih; cover poster AI + prompt pulih sementara error & ID asset dibuang; snap + kualitas 1080p pulih; data rusak → bawaan; tab basi → fallback; 10 perubahan cepat → 1 penulisan debounce) ✓ · uji antrean Mivo ✓ · uji fit judul ✓ · uji bersihkan judul ✓ · uji sidik piksel ✓ · uji skrip otomasi ✓ · `tsc` 5 error lama covers.ts persis sama (0 baru) ✓ · eslint bersih ✓ · `DESKTOP=1 next build` hijau ✓
"""

def token():
    with open("/tmp/gh_auth.env") as f:
        for line in f:
            if line.startswith("GH_TOKEN="):
                return line.strip().split("=", 1)[1]
    raise SystemExit("GH_TOKEN tidak ditemukan")

def api(url, payload=None, method=None):
    req = urllib.request.Request(
        url,
        data=json.dumps(payload).encode() if payload else None,
        headers={"Authorization": f"Bearer {token()}", "Accept": "application/vnd.github+json", "User-Agent": "novacut-release"},
        method=method or ("POST" if payload else "GET"),
    )
    with urllib.request.urlopen(req) as r:
        data = r.read().decode()
        return json.loads(data) if data else {}

def push(args):
    env = dict(os.environ, GIT_ASKPASS="/tmp/gh_askpass.sh")
    subprocess.run(["git"] + args, check=True, env=env, cwd="/home/z/my-project")

print("[1/4] push main...", flush=True)
push(["push", "origin", "main"])
print("[2/4] buat tag pada commit ini + push tag...", flush=True)
sha = subprocess.run(["git", "rev-parse", "HEAD"], capture_output=True, text=True, cwd="/home/z/my-project").stdout.strip()
env = dict(os.environ, GIT_ASKPASS="/tmp/gh_askpass.sh")
subprocess.run(["git", "tag", "-f", TAG, sha], check=True, cwd="/home/z/my-project")
subprocess.run(["git", "push", "origin", TAG], check=True, env=env, cwd="/home/z/my-project")
print("[3/4] buat GitHub Release (pemicu CI)...", flush=True)
rel = api(
    f"https://api.github.com/repos/{REPO}/releases",
    {"tag_name": TAG, "name": f"NOVACUT Studio {TAG}", "body": BODY, "draft": False, "prerelease": False},
)
print("Release dibuat:", rel["html_url"], flush=True)
print("[4/4] pantau CI...", flush=True)
for i in range(60):
    time.sleep(30)
    try:
        runs = api(f"https://api.github.com/repos/{REPO}/actions/runs?per_page=5")
        cocok = [r for r in runs.get("workflow_runs", []) if r.get("head_branch") == TAG]
        if not cocok:
            print(f"({i}) run belum terlihat", flush=True)
            continue
        r = cocok[0]
        print(f"({i}) CI {TAG}: sha {r['head_sha'][:8]} | {r['status']} / {r.get('conclusion')}", flush=True)
        if r["status"] == "completed":
            print("SELESAI:", r["html_url"], "→", r.get("conclusion"), flush=True)
            break
    except Exception as e:
        print(f"({i}) cek CI gagal: {str(e)[:120]}", flush=True)
else:
    print("CI masih berjalan setelah 30 menit", flush=True)
