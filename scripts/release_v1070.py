#!/usr/bin/env python3
# Rilis v1.0.70 — push main + tag, buat GitHub Release (pemicu CI build Windows),
# lalu pantau CI sampai selesai. Token dibaca dari /tmp/gh_auth.env (TIDAK dicetak).
import json
import os
import re
import subprocess
import time
import urllib.request

REPO = "zacrie85/novacut-studio"
TAG = "v1.0.70"

BODY = """## v1.0.70 — Poster sama TIDAK dibuat 2-3× + Mivo TIDAK dibuka saat pilih gaya

### 🐞 Perbaikan 1 — Poster video pertama digambar 2-3× (kredit terbakar)
Dua akar masalah ditemukan dari bukti tangkapan layar (History Mivo: 2 poster jadi + 1 *generation is processing*):

- **Regenerasi paksa**: persiapan batch (`prepJob`) dan cover per bagian memanggil `ensureCoverAsset(force)` yang SELALU membuat ulang lewat AI walau cover identik (video + adegan + gaya sama) sudah ada dari pratinjau → studio Mivo dibuka ulang untuk poster yang sama.
  **Kini:** cache cover **per video** — cover identik dipakai ulang; hanya tombol eksplisit **🎨 Buat Ulang Poster (AI)** yang benar-benar membuat poster baru.
- **Klik Generate 3× buta**: skrip otomasi mengklik tombol Generate sampai 3× karena teks tombol tidak berubah saat generasi berjalan (Mivo mengizinkan beberapa job sekaligus) → klik ke-2/ke-3 memulai generasi BARU dengan prompt + frame yang sama.
  **Kini:** maksimal **1-2 klik dengan verifikasi** — klik dianggap berhasil bila ada banner *generation is processing* / *Generating* atau tombol berubah; klik kedua hanya bila klik pertama terbukti gagal.

### 🐞 Perbaikan 2 — Memilih gaya Poster Hollywood (AI-Mivo) langsung membuka browser Mivo
Pratinjau otomatis (contoh cover saat gaya dipilih) kini **100% LOKAL** saat penyedia Mivo aktif: contoh digambar dari frame video + template judul, **tanpa membuka studio dan tanpa memakai kredit**. Studio Mivo baru dibuka saat **Export dimulai** atau tombol **Buat Ulang Poster** ditekan secara sadar.

### 🔧 Lain-lain
- Cache cover per bagian kini memakai tanda gaya lengkap (template/artMode/textMode ikut kunci).
- Kartu AI langkah 2b/3 menjelaskan perilaku baru (Mivo hanya saat Export/tombol; Generate maks 1-2× dengan verifikasi).

### ✅ Diuji
Uji antrean Mivo +19 asersi baru ✓ · simulasi FIFO ✓ · uji skrip otomasi ✓ · uji sidik piksel ✓ · uji fit judul ✓ · `node --check` ✓ · `tsc` 0 error baru ✓ · `DESKTOP=1 next build` hijau ✓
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

print("[1/4] push main...")
push(["push", "origin", "main"])
print("[2/4] push tag...")
push(["push", "origin", TAG])
print("[3/4] buat GitHub Release (pemicu CI)...")
try:
    rel = api(
        f"https://api.github.com/repos/{REPO}/releases",
        {"tag_name": TAG, "name": f"NOVACUT Studio {TAG}", "body": BODY,
         "target_commitish": "main", "draft": False, "prerelease": False},
    )
    print("Release dibuat:", rel["html_url"])
except Exception as e:
    print("Buat release:", json.dumps(e.read().decode())[:500] if hasattr(e, "read") else str(e)[:500])

print("[4/4] pantau CI...")
for i in range(44):
    time.sleep(30)
    try:
        runs = api(f"https://api.github.com/repos/{REPO}/actions/runs?per_page=5")
        cocok = [r for r in runs.get("workflow_runs", []) if r.get("head_branch") == TAG]
        if not cocok:
            print(f"({i}) run utk {TAG} belum terlihat")
            continue
        r = cocok[0]
        print(f"({i}) CI {TAG}: {r['status']} / {r.get('conclusion')}")
        if r["status"] == "completed":
            print("SELESAI:", r["html_url"], "→", r.get("conclusion"))
            break
    except Exception as e:
        print(f"({i}) cek CI gagal: {str(e)[:120]}")
else:
    print("CI masih berjalan setelah 22 menit — cek https://github.com/zacrie85/novacut-studio/actions")
