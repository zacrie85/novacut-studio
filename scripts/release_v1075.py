#!/usr/bin/env python3
# Rilis v1.0.75 — push main + tag (tag dibuat SETELAH commit pada commit
# spesifiknya), buat GitHub Release (pemicu CI), pantau CI.
import json
import os
import subprocess
import time
import urllib.request

REPO = "zacrie85/novacut-studio"
TAG = "v1.0.75"

BODY = """## v1.0.75 — Gerbang urut Mivo: poster video berikutnya baru dibuat SETELAH video sekarang tuntas render/export/split

Keluhan: saat **video pertama masih berjalan** (render/export/split), **video kedua sudah menyiapkan cover/posternya** → studio Mivo terbuka lagi → **salah pasang cover** di video yang sedang berjalan.

### Akar
v1.0.66-74 prep antar-film memang berurutan (PREP_CONC 1 saat Mivo), **TAPI** begitu prep film N **berakhir** (poster jadi + bagiannya masuk antrean render), prep film N+1 **langsung boleh mulai** — tidak menunggu bagian-bagian film N selesai dirender. Poster video berikutnya dibuat saat video sekarang masih berjalan → state cover global tertimpa → bagian film N yang belum selesai mengambil cover yang **salah**.

### Perbaikan (gerbang urut di penjadwal antrean `runTurboQueue`)
1. **`filmTuntas(vi)`** — film tuntas bila **SEMUA** bagiannya selesai dirender (belum prep / belum semua segmen = belum tuntas).
2. **`bolehPrepMivo(vi)`** — saat penyedia Mivo, prep film vi hanya boleh mulai bila **semua film sebelumnya tuntas 100%**.
3. **Loop prep dijaga gerbang** — prep ditahan dan pompa dipanggil ulang tiap segmen tuntas → gerbang terbuka otomatis tepat setelah film sebelumnya tamat.
4. Penyedia lain (Z.ai/Mage/Minimax) tetap perilaku lama — kecepatan tidak turun.
5. Pesan status Mode MIVO kini menjelaskan urutan baru.

**Alur kini persis permintaan**: poster N → render/export/split N (tuntas SEMUA bagian) → poster N+1 → render/export/split N+1 — **selama video berjalan TIDAK ADA pembuatan poster**.

### ✅ Diuji
Uji antrean Mivo: seksi (1k) 6 asersi statis baru + seksi (3) simulasi perilaku gerbang — dgn gerbang: poster 2/3 mulai hanya setelah film sebelumnya 100% tuntas; tanpa gerbang: bug lama terbukti terekam oleh simulasi ✓ · uji skrip otomasi ✓ · uji sidik piksel ✓ · uji fit judul ✓ · `tsc` 0 error baru ✓ · `DESKTOP=1 next build` hijau ✓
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
