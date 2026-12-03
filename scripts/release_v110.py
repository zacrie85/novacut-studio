#!/usr/bin/env python3
# Rilis v1.1.0 — push main + tag pada commit ini, buat GitHub Release
# (pemicu CI), pantau CI.
import json
import os
import subprocess
import time
import urllib.request

REPO = "zacrie85/novacut-studio"
TAG = "v1.1.0"

BODY = """## v1.1.0 — ANTI-BEKU LEVEL BATCH: akar \"render tidak mau berjalan\" diperbaiki total

Keluhan pengguna setelah v1.0.80: *\"kawan masih belum bisa, proses render nya tidak mau berjalan\"*.

### 🔍 Akar masalah #2 (level ANTREAN/PERSIAPAN — bukan render bagian)
1. **Tunggu poster Mivo 6 JAM** — saat token Mivo habis/kedaluwarsa, persiapan film menunggu poster AI *\"coba lagi tiap 60 dtk (maks 6 jam)\"* sambil **menahan seluruh antrean** (prep Mivo serial, bagian film belum diantrekan) → batch tampak **mati total tanpa angka bergerak** berjam-jam.
2. **Persiapan TANPA watchdog** — subtitle AI (rantai berurutan antar film!), decode audio smart-split, cover: bila satu saja menggantung → batch diam **selamanya**. Watchdog v1.0.80 hanya melindungi render bagian, bukan persiapan.

### 🔧 Perbaikan
1. **Tunggu poster maks 15 MENIT** (dulu 6 jam) dengan status per menit *\"menunggu poster Mivo (sisa ~N mnt): penyebab\"* di baris video & bar kemajuan — lewat batas → **lanjut dengan poster lokal**, batch pasti jalan.
2. **Watchdog persiapan** — prep dibalapan dengan timer mandiri: 15 menit tanpa kemajuan tahap apa pun → prep dihentikan, film ditandai *\"Menyiapkan macet — dilewati\"* & batch **langsung lanjut film berikutnya**.
3. **Subtitle AI dibatasi 10 menit** — rantai transkripsi berurutan antar film tidak bisa lagi mati oleh satu transkripsi macet.
4. **Mesin macet berulang → film diserahkan cepat** — 3× macet (GPU+software+kilat) → sisa bagian film dibuang dari antrean dengan label jelas, batch lanjut film berikutnya (dulu 10-30 menit per bagian macet, satu per satu).
5. **Status UI di setiap penyebab diam** — \"GPU macet, mencoba ulang TANPA GPU\", \"software juga gagal, mencoba mesin kilat\", \"persiapan macet, dilewati\" — kamu selalu tahu kenapa angka diam.

### ✅ Diuji
Uji anti-beku BARU — **19 asersi** (statis: tunggu poster 15 mnt & 6-jam hilang, watchdog persiapan race + 10+ titik kemajuan, transkripsi 10 mnt, penghitung macet 4 jalur + ambang 3 + buang antrean + status UI; simulasi: poster tak siap → cap 15 mnt → lanjut lokal; prep sehat tak ditembak; prep macet → dilempar; macet 3× → sisa dibuang & film lain lanjut) ✓ · semua uji lama (watchdog v1.0.80, antrean Mivo, fit judul, bersihkan judul, sidik piksel, skrip otomasi, ingat setelan) ✓ · `tsc` 5 error lama covers.ts persis sama (0 baru) ✓ · eslint bersih ✓ · `DESKTOP=1 next build` hijau ✓
"""

def token():
    with open("/tmp/gh_auth.env") as f:
        for line in f:
            if line.startswith("GH_TOKEN="):
                return line.strip().split("=", 1)[1]
    raise SystemExit("GH_TOKEN tidak ditemukan")

def api(url, payload=None):
    req = urllib.request.Request(
        url,
        data=json.dumps(payload).encode() if payload else None,
        headers={"Authorization": f"Bearer {token()}", "Accept": "application/vnd.github+json", "User-Agent": "novacut-release"},
        method="POST" if payload else "GET",
    )
    with urllib.request.urlopen(req) as r:
        data = r.read().decode()
        return json.loads(data) if data else {}

def push(args):
    env = dict(os.environ, GIT_ASKPASS="/tmp/gh_askpass.sh")
    subprocess.run(["git"] + args, check=True, env=env, cwd="/home/z/my-project")

print("[1/4] push branch basis-v1077...", flush=True)
push(["push", "origin", "basis-v1077"])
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
