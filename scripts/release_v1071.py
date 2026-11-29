#!/usr/bin/env python3
# Rilis v1.0.71 — push main + tag, buat GitHub Release (pemicu CI build Windows),
# lalu pantau CI sampai selesai. Token dibaca dari /tmp/gh_auth.env (TIDAK dicetak).
import json
import os
import subprocess
import time
import urllib.request

REPO = "zacrie85/novacut-studio"
TAG = "v1.0.71"

BODY = """## v1.0.71 — Kembali ke mesin cover v1.0.69 + 5 upgrade permintaan pengguna

Basis kode **v1.0.69 yang sudah terbukti benar** dipulihkan (v1.0.70 di-revert karena poster saling tertukar), lalu ditambah 5 upgrade:

### 1. Studio Mivo TIDAK dibuka sebelum Export & Split diklik
Memilih gaya poster (Hollywood AI-Mivo dll) kini hanya membuat **contoh cover lokal** (frame video + template judul) — **tanpa membuka browser Mivo dan tanpa memakai kredit**. Studio Mivo baru dibuka saat tombol **Export & Split** diklik (atau tombol **🎨 Buat Ulang Poster (AI)**). Penjaga baru: contoh pratinjau lokal **tidak pernah** dipakai sebagai cover final export — poster aslinya selalu dibuat AI saat export (pelajaran dari regresi v1.0.70).

### 2. Thumbnail tidak lagi masuk folder hasil split
File `*-thumb.jpg` tidak ditulis lagi — thumbnail cukup hidup **di dalam video** sebagai intro ±1 detik (gambar dipasang langsung dari memori). Folder hasil split beres: hanya video bagian + cover.

### 3. Render 3 bagian bersamaan untuk 1 video sumber
Bagian-bagian split dari video yang sama dirender **paralel lagi** (ikut setelan PARALEL, default 3) seperti versi lama. Urutan antar video saat penyedia Mivo tetap berurutan + jeda 3 dtk — poster tiap video tetap benar dan tidak tertukar.

### 4. Default baru — Mode Sederhana → ATUR → Ratio & Layar
- **Ratio video hasil:** 9:16 — Vertikal (Shorts/TikTok/Reels)
- **Kualitas hasil:** Cepat 720p · ≤50 MB
- **Cara pas video ke layar vertikal:** Video utuh — tanpa potong (ada bar hitam)
- Setelan tersimpan lama dimigrasi **sekali** ke default baru; setelah itu pilihanmu selalu dihormati.

### 5. Default baru — Mode Sederhana → TEKS → Font Tulisan
- **Font judul:** Orbitron (Futuristik)
- **Besar judul:** 2% · **Besar deskripsi:** 1% · **Besar part:** 2%
- Gaya tersimpan lama dimigrasi **sekali** ke default baru.

### ✅ Diuji
Uji antrean Mivo +14 asersi baru ✓ · uji skrip otomasi ✓ · uji sidik piksel ✓ · uji fit judul ✓ · `node --check` ✓ · `tsc` 0 error baru ✓ · `DESKTOP=1 next build` hijau ✓
"""

def token():
    with open("/tmp/gh_auth.env") as f:
        for line in f:
            if line.startswith("GH_TOKEN="):
                return line.strip().split("=", 1)[1]
    raise SystemExit("GH_TOKEN tidak ditemukan di /tmp/gh_auth.env")

def api(url, payload=None, method=None):
    req = urllib.request.Request(
        url,
        data=json.dumps(payload).encode() if payload else None,
        headers={"Authorization": f"Bearer {token()}", "Accept": "application/vnd.github+json", "User-Agent": "novacut-release"},
        method=method or ("POST" if payload else "GET"),
    )
    with urllib.request.urlopen(req) as r:
        return json.loads(r.read().decode())

def push(args):
    env = dict(os.environ, GIT_ASKPASS="/tmp/gh_askpass.sh")
    subprocess.run(["git"] + args, check=True, env=env, cwd="/home/z/my-project")

print("[1/4] push main...", flush=True)
push(["push", "origin", "main"])
print("[2/4] push tag...", flush=True)
push(["push", "origin", TAG])
print("[3/4] buat GitHub Release (pemicu CI)...", flush=True)
try:
    rel = api(
        f"https://api.github.com/repos/{REPO}/releases",
        {"tag_name": TAG, "name": f"NOVACUT Studio {TAG}", "body": BODY,
         "target_commitish": "main", "draft": False, "prerelease": False},
    )
    print("Release dibuat:", rel["html_url"], flush=True)
except Exception as e:
    import urllib.error
    if isinstance(e, urllib.error.HTTPError):
        print(f"Buat release gagal HTTP {e.code}: {e.read().decode()[:300]}", flush=True)
    else:
        print("Buat release gagal:", str(e)[:300], flush=True)

print("[4/4] pantau CI...", flush=True)
for i in range(44):
    time.sleep(30)
    try:
        runs = api(f"https://api.github.com/repos/{REPO}/actions/runs?per_page=5")
        cocok = [r for r in runs.get("workflow_runs", []) if r.get("head_branch") == TAG]
        if not cocok:
            print(f"({i}) run utk {TAG} belum terlihat", flush=True)
            continue
        r = cocok[0]
        print(f"({i}) CI {TAG}: {r['status']} / {r.get('conclusion')}", flush=True)
        if r["status"] == "completed":
            print("SELESAI:", r["html_url"], "→", r.get("conclusion"), flush=True)
            break
    except Exception as e:
        print(f"({i}) cek CI gagal: {str(e)[:120]}", flush=True)
else:
    print("CI masih berjalan setelah 22 menit — cek https://github.com/zacrie85/novacut-studio/actions", flush=True)
