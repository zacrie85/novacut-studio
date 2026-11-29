#!/usr/bin/env python3
# Rilis v1.0.74 — push main + tag (tag dibuat SETELAH commit pada commit
# spesifiknya), buat GitHub Release (pemicu CI), pantau CI.
import json
import os
import subprocess
import time
import urllib.request

REPO = "zacrie85/novacut-studio"
TAG = "v1.0.74"

BODY = """## v1.0.74 — HANYA kartu model target yang aktif — semua kartu lain dinolkan (anti dobel tagihan)

Keluhan: v1.0.73 berhasil set **Minimax H3 = 1**, TAPI **FLUX 3 Klein juga tetap 1** → **2 gambar dibuat sekaligus** (dobel tagihan).

### Akar
Batas teks kartu **400 karakter terlalu ketat** — kartu FLUX yang **terbuka** memuat teks bantuan (*"Prompt rewrite. FLUX 3 Klein expands your prompt into a full description…"*) sehingga pendahulu `<select>` FLUX melebihi 400 karakter → kartu tidak dikenali → penol-kan FLUX tak pernah dijalankan → FLUX tetap 1.

### Perbaikan
1. **Batas teks 400 → 2000 karakter**, naik maks 6 → 8 level.
2. **SEMUA kartu model lain** (FLUX/Minimax/Seedream/Z-Image/GPT Image) **di-nol-kan** — loop 3× (kumpul select sisa nilai ≠ 0 → set 0 → cek ulang); bila masih ada yang tersisa ditandai `lainAktif`.
3. **Penjaga select penghitung**: hanya `<select>` yang punya opsi **0 DAN 1** yang disentuh → dropdown Aspect/Resolution/Format di kartu terbuka aman.
4. **Penjaga kartu target**: dinolkan hanya bila pendahulu select **tidak** memuat nama target → kartu target tak mungkin ikut dinolkan.
5. **Penjaga kredit diperluas**: Generate **DILEWATI** bila target tak bisa di-set 1 **ATAU** ada kartu lain masih aktif → status memandu: *"angka 1 HANYA di kartu Minimax H3, kartu lain angka 0"* — hasil tetap dipanen otomatis.
6. Kartu AI menjelaskan perilaku anti dobel tagihan.

### ✅ Diuji
Uji skrip otomasi pola v1.0.74 (kartuSel 2000/8-level, nolkan semua, penjaga select-penghitung, penjaga kartu target, `res.lainAktif`, skipGen diperluas) ✓ · uji antrean Mivo seksi (1j) 12 asersi baru ✓ · uji sidik piksel ✓ · uji fit judul ✓ · `node --check` ✓ · `tsc` 0 error baru ✓ · `DESKTOP=1 next build` hijau ✓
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
