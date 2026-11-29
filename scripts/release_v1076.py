#!/usr/bin/env python3
# Rilis v1.0.76 — push main + tag (tag dibuat SETELAH commit pada commit
# spesifiknya), buat GitHub Release (pemicu CI), pantau CI.
import json
import os
import subprocess
import time
import urllib.request

REPO = "zacrie85/novacut-studio"
TAG = "v1.0.76"

BODY = """## v1.0.76 — Posisi tulisan part/episode di thumbnail digeser sedikit ke bawah

Permintaan pengguna: *"untuk tulisan part/episode yang ada pada thumbnailnya, geser sedikit ke bawah ya untuk penempatan tulisannya"*.

### Perbaikan
- Posisi badge part/episode (kotak bulat dengan **frame ganda putih** yang mengelilingi tulisan **PART 1 / PART 2 / EPISODE …**) dinaikkan dari **58%** (`h*0.58` — sedikit di bawah tengah) ke **65%** (`h*0.65` — sepertiga bawah gambar).
- Tulisan kini lebih rendah di thumbnail, tetap aman dari tepi dasar gambar (bawah badge ±68% tinggi untuk 9:16) dan tetap terbaca di atas poster.
- Satu-satunya titik penggambaran badge = `thumbnailPartDataURL` — semua jalur (single / split / Turbo / legacy) ikut otomatis.

### ✅ Diuji
Uji antrean Mivo seksi (1e): asersi posisi di-update ke `h * 0.65 - bh / 2` ✓ · uji fit judul ✓ · uji skrip otomasi ✓ · `tsc` 0 error baru ✓ · `DESKTOP=1 next build` hijau ✓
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

print("[1/3] push main + tag...", flush=True)
push(["push", "origin", "main"])
push(["push", "origin", TAG])
print("[2/3] buat GitHub Release (pemicu CI)...", flush=True)
rel = api(
    f"https://api.github.com/repos/{REPO}/releases",
    {"tag_name": TAG, "name": f"NOVACUT Studio {TAG}", "body": BODY, "draft": False, "prerelease": False},
)
print("Release dibuat:", rel["html_url"], flush=True)
print("[3/3] pantau CI...", flush=True)
for i in range(44):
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
    print("CI masih berjalan setelah 22 menit", flush=True)
