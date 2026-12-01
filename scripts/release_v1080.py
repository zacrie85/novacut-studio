#!/usr/bin/env python3
# Rilis v1.0.80 — push main + tag (tag dibuat SETELAH commit pada commit
# spesifiknya), buat GitHub Release (pemicu CI), pantau CI.
import json
import os
import subprocess
import time
import urllib.request

REPO = "zacrie85/novacut-studio"
TAG = "v1.0.80"

BODY = """## v1.0.80 — ANTI-MACET TOTAL: watchdog mandiri + coba ulang tanpa GPU

Keluhan pengguna: *"proses export & split tidak berjalan — hanya diam terus dan tidak bergerak-2 dari proses splitan bagian pertama sampai 3 — tidak bergerak-gerak dari angka, sudah 10 menit lebih"*.

### 🔍 Akar masalah (ditemukan di kode)
- Watchdog lama (v1.0.77) hanya hidup bila **loop render masih berjalan** (`cek()` dipanggil antar frame).
- Bila **SATU `await` menggantung total** — dekoder GPU macet (masalah driver), menunggu decode elemen video, baca berkas — `cek()` **TIDAK PERNAH tereksekusi lagi** → bagian diam **SELAMANYA**, watchdog buta, seluruh batch menggantung tanpa batas waktu.
- v1.0.78 menjadikan **GPU decode/encode bawaan** (`prefer-hardware`) → peluang macet GPU-driver naik. Persis itu yang dialami: bagian 1–3 beku, angka tidak bergerak 10 menit lebih.

### 🔧 Perbaikan
1. **WATCHDOG MANDIRI** — timer independen (tiap 15 detik) yang berjalan **di luar** kerja render: **10 menit tanpa kemajuan apa pun** → dekoder/enkoder **DITUTUP PAKSA** (await yang menggantung langsung gagal) → bagian **DILEMPAR** → otomatis dicoba ulang. Batch **tidak bisa menggantung lagi** — berlaku di mesin Turbo **dan** kilat.
2. **COBA ULANG TANPA GPU (softGpu)** — bila mesin Turbo macet, mesin yang sama dicoba ulang **sekali dengan GPU mati** (decode+encode software, kecepatan hampir sama). Dulu langsung jatuh ke mesin kilat yang real-time (jauh lebih lambat).
3. **Sisa bagian film langsung software** setelah satu macet — tidak macet 10 menit per bagian; bila software pun macet → mesin kilat untuk bagian & sisa film. **Batch pasti jalan.**
4. Tombol **Lewati / Stop** tetap berkuasa (abort tidak diinterferensi watchdog); file parsial tetap dikosongkan.

### ✅ Diuji
Uji watchdog BARU — **22 asersi** (7 statis Turbo + 3 statis kilat + 5 statis antrean + 7 simulasi: render sehat **tidak** ditembak; macet → dekoder+enkoder ditutup paksa & bagian dilempar dgn pesan macet; abort aktif → watchdog tidak menembak; macet → ulang software → sukses tanpa kilat lambat; bagian berikutnya langsung software; software pun macet → kilat utk sisa film; gagal biasa → kilat seperti biasa) ✓ · semua uji lama (antrean Mivo, fit judul, bersihkan judul, sidik piksel, skrip otomasi, ingat setelan) ✓ · `tsc` 5 error lama covers.ts persis sama (0 baru) ✓ · eslint bersih ✓ · `DESKTOP=1 next build` hijau ✓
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
