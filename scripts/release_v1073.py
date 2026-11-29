#!/usr/bin/env python3
# Rilis v1.0.73 — push main + tag (tag SUDAH dibuat SETELAH commit pada commit
# spesifiknya — pelajaran v1.0.72), buat GitHub Release (pemicu CI), pantau CI.
import json
import os
import subprocess
import time
import urllib.request

REPO = "zacrie85/novacut-studio"
TAG = "v1.0.73"

BODY = """## v1.0.73 — Model dipilih via DROPDOWN ANGKA per kartu (bukti 2 screenshot pengguna)

Keluhan: v1.0.72 masih memilih **FLUX 3 Klein** walau pilihan **🎵 Musik → Minimax H3**.

### Akar (terlihat jelas di screenshot studio)
Panel **"Select models & configure each"** menampilkan **KARTU model berjejer** (Z-Image Turbo / FLUX 3 Klein / Minimax H3 / Seedream 5.5 / GPT Image 2.6) dan tiap kartu punya **DROPDOWN ANGKA 0-5 di kanan** — model **TERPILIH = kartu yang angkanya 1** (bawaan: FLUX 3 Klein = 1, Minimax H3 = 0). v1.0.72 mengklik **nama** model ("Minimax H3") padahal judul kartu bukan kontrol → angka FLUX tetap 1 → Generate jalan dengan FLUX Klein.

### Perbaikan
1. **Langkah model diganti total**: cari `<select>` di dalam kartu yang memuat nama model target dan **tidak** memuat nama model lain (wadah "Select models & configure each" otomatis ditolak).
2. Dropdown kartu target **di-set ke 1** (setter native + event input/change) lalu **diverifikasi dari `sel.value`**.
3. Dropdown kartu model lain (FLUX untuk musik / Minimax untuk film) **di-set ke 0** — anti dobel tagihan.
4. **Penjaga kredit tetap**: bila dropdown Minimax H3 tak bisa di-set, Generate DILEWATI untuk model musik → status memandu: *"kartu Minimax H3 → angka 1, kartu FLUX 3 Klein → angka 0, lalu klik Generate"* — hasil tetap dipanen otomatis.
5. Kartu AI menjelaskan cara baru.

### ✅ Diuji
Uji skrip otomasi +9 asersi baru ✓ · uji antrean Mivo seksi (1j) diganti 11 asersi pola baru ✓ · uji sidik piksel ✓ · uji fit judul ✓ · `node --check` ✓ · `tsc` 0 error baru ✓ · `DESKTOP=1 next build` hijau ✓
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
