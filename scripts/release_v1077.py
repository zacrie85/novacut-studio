#!/usr/bin/env python3
# Rilis v1.0.77 — push main + tag (tag dibuat SETELAH commit pada commit
# spesifiknya), buat GitHub Release (pemicu CI), pantau CI.
import json
import os
import subprocess
import time
import urllib.request

REPO = "zacrie85/novacut-studio"
TAG = "v1.0.77"

BODY = """## v1.0.77 — Export & Split jauh lebih cepat + ANTI-MACET

Permintaan pengguna: *"proses export & split menjadi sangat lambat — versi 1.0.29 dalam waktu yang sama bisa selesai 8 video, versi terbaru hanya 3"* + *"proses export & split suka tidak bisa lanjut, stuck di 3 part terakhir lebih dari 1 jam"*.

### Penyebab
- **Lambat**: gerbang urut Mivo (v1.0.75) menahan poster video berikutnya sampai video sekarang tuntas 100% → tidak ada overlap antara pembuatan poster & render.
- **Macet**: dekoder/enkoder WebCodecs bisa macet total dan **tidak ada watchdog** → batch menggantung >1 jam di beberapa bagian akhir.

### Perbaikan
1. **Gerbang Video Berikutnya** (setelan baru, bawaan **3**): poster video berikutnya sudah dibuat & bagiannya langsung dirender begitu video sekarang tersisa **≤ 3 bagian terakhir**. Pilihan: 0 (aturan ketat v1.0.75) / 1 / 3 / 5 / 10. Bila **tanpa cover** → video berikutnya langsung diproses paralel.
2. **Tombol manual** saat render berjalan (Playlist Export Langsung, Playlist Editor & Mode Sederhana):
   - **Lewati Video Ini (Next)** — bagian video yang macet dibatalkan bersih → batch langsung lanjut ke video berikutnya;
   - **Stop Render** — seluruh render dihentikan, file yang sudah jadi tetap tersimpan, file parsial dikosongkan.
3. **Watchdog 10 menit** di mesin Turbo & kilat — render tanpa kemajuan 10 menit otomatis dilempar → dicoba ulang dengan mesin kilat (jalur decode berbeda) → batch tidak menggantung selamanya.
4. **Token Mivo habis → aplikasi MENUNGGU poster** (permintaan sebelumnya): poster wajib hasil AI; Mivo gagal → tunggu + coba ulang tiap 60 dtk sampai poster siap (maks 6 jam, Stop untuk membatalkan) — tidak lagi langsung memakai poster lokal.
5. **Kecepatan**: encoder `prefer-hardware` (GPU dipakai dulu) + file parsial hasil abort dikosongkan agar resume batch tidak mengira file rusak "sudah ada".

### ✅ Diuji
Uji antrean Mivo + 13 asersi statis baru + simulasi gerbang (gateSisa 0 = aturan lama; gateSisa 3 = pengecualian berfungsi, film 6 bagian → poster berikutnya mulai tepat saat tersisa 3) ✓ · uji fit judul ✓ · uji bersihkan judul ✓ · uji sidik piksel ✓ · uji skrip otomasi ✓ · `tsc` 0 error baru ✓ · eslint bersih ✓ · `DESKTOP=1 next build` hijau ✓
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
