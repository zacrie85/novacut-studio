#!/usr/bin/env python3
# Rilis v1.0.78 — push main + tag (tag dibuat SETELAH commit pada commit
# spesifiknya), buat GitHub Release (pemicu CI), pantau CI.
import json
import os
import subprocess
import time
import urllib.request

REPO = "zacrie85/novacut-studio"
TAG = "v1.0.78"

BODY = """## v1.0.78 — Batas waktu per video 45 menit + render lebih cepat + Perawatan Aplikasi

Permintaan pengguna: *(1)* *"jika 3 splitan yang sedang dikerjakan tidak selesai dalam waktu 45 menit maka video selanjutnya bisa langsung di proses tanpa menghentikan proses yang sebelumnya — berarti 2 video diproses bersamaan, 6 bagian paralel berjalan sampai yang lama selesai"* · *(2)* *"render lebih cepat tanpa mengurangi kualitas dan size tidak terlalu besar per splitan"* · *(3)* *"tombol clear cache, tombol optimasi aplikasi — membersihkan aplikasi dari segala sampah sisa pekerjaan, di mode sederhana maupun mode pro"*.

### 1) Batas Waktu Per Video (setelan baru, bawaan **45 menit**)
- Video yang berjalan **melewati batas waktu TIDAK menahan batch lagi**: poster video berikutnya langsung dibuat & bagiannya dirender **bersamaan** bagian video lama (RAM naik otomatis +900 MB per video lewat batas → 6 bagian paralel benar-benar berjalan).
- Video yang lambat **TETAP dirender sampai tuntas** — tidak dihentikan, tidak dibatalkan.
- Pompa antrean ditendang tiap 30 detik agar batas waktu membuka gerbang walau tidak ada bagian yang selesai.
- Pilihan: Tanpa batas / 30 / **45 (disarankan)** / 60 / 90 menit.

### 2) Render Lebih Cepat (kualitas tetap, file lebih ramping)
- **Audio & video dirender BERSAMAAN** (dulu audio PCM film panjang selesai dulu baru video mulai — kini paralel; muxer menampung 2 trek terpisah).
- **Decoder + encoder GPU dulu** (`prefer-hardware`).
- **Keyframe tiap 4 detik** (dulu 2) — encode lebih cepat & file lebih kecil tanpa penurunan kualitas tampak.
- Prefetch decode lebih dalam (8 frame, batch baca 4 MB) + anggaran RAM dasar 1500 → 2000 MB.

### 3) Perawatan Aplikasi (Mode Sederhana & Mode Pro)
- **Bersihkan Cache** — buang cache cover batch, analisis MP4, buffer musik, model subtitle di memori, watermark, hasil export lama (+ revoke URL blob), daftar tugas batch & file sampah lama (>24 jam) di folder NOVACUT-Mivo.
- **Optimasi Aplikasi** — semua di atas + laporan RAM sebelum → sesudah.
- Dijaga: render berjalan ditolak, hasil render di folder pengguna **tidak disentuh**, cache model subtitle di browser tidak dihapus.

### ✅ Diuji
Uji antrean Mivo + 17 asersi statis baru + simulasi batas waktu (film 15 bagian × 10 menit: batas mati = tunggu tuntas 100%; batas 45 menit = poster video 2 mulai tepat saat video 1 lewat 45 menit dengan 3 bagian tersisa — SEMUA 19 bagian tetap selesai; film cepat tak terpengaruh) ✓ · uji fit judul ✓ · uji bersihkan judul ✓ · uji sidik piksel ✓ · uji skrip otomasi ✓ · `tsc` 0 error baru ✓ · eslint bersih ✓ · `DESKTOP=1 next build` hijau ✓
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
