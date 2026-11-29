#!/usr/bin/env python3
# Rilis v1.0.72 — push main + tag, buat GitHub Release (pemicu CI build Windows),
# lalu pantau CI sampai selesai. Token dibaca dari /tmp/gh_auth.env (TIDAK dicetak).
import json
import os
import subprocess
import time
import urllib.request

REPO = "zacrie85/novacut-studio"
TAG = "v1.0.72"

BODY = """## v1.0.72 — Model Mivo 🎵 Musik (Minimax H3) kini benar-benar dipilih di studio

Keluhan: memilih **Model Mivo: 🎵 Musik → Minimax H3** otomasi tetap masuk **FLUX Klein** (model Film sudah benar).

### Akar masalah
Langkah pemilihan model di otomasi studio hanya **klik item sekali** dengan klik sintetis biasa dan **tidak pernah membuka daftar model**. Bila daftar model masih tertutup (dropdown), item "Minimax H3" belum ada di halaman → klik gagal → tombol Generate tetap diklik dengan model bawaan **FLUX Klein** (poster salah model + kredit terbuang). Untuk 🎬 Film tidak terasa karena FLUX Klein memang model bawaan studio.

### Perbaikan
1. **Klik nyata** (urutan pointerdown→mousedown→pointerup→mouseup→click) untuk memilih model & membuka daftar — kontrol React Mivo sering hanya merespons event pointer.
2. **Daftar model dibuka dulu** bila item tidak ketemu: klik pemicu umum (change model / select model / pilih model) lalu chip model aktif.
3. **Diulang sampai 4×** (klik → cek ulang → coba lagi).
4. **Regex model musik diperluas**: Minimax H3 / MiniMax-H3 / Hailuo (nama keluarga model MiniMax di daftar studio).
5. **Penjaga kredit**: bila model musik tetap tidak bisa dipilih otomatis, **Generate OTOMATIS DILEWATI** (dulu: poster dibuat dengan model salah + kredit terbakar). Pesan status memandu: pilih Minimax H3 manual lalu klik Generate — **hasil tetap dipanen otomatis** (poll 12 menit tetap berjalan).
6. Kartu AI menjelaskan perilaku baru.

### ✅ Diuji
Uji skrip otomasi +8 asersi baru ✓ · uji antrean Mivo seksi (1j) +11 asersi ✓ · uji sidik piksel ✓ · uji fit judul ✓ · `node --check` ✓ · `tsc` 0 error baru ✓ · `DESKTOP=1 next build` hijau ✓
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
