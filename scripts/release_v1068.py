#!/usr/bin/env python3
# Rilis v1.0.68 — push main + tag, buat GitHub Release (pemicu CI build Windows),
# lalu pantau CI sampai selesai. Token dibaca dari /tmp/gh_auth.env (TIDAK dicetak).
import json, os, subprocess, sys, time, urllib.request, urllib.error

REPO = "zacrie85/novacut-studio"
TAG = "v1.0.68"

def token():
    with open("/tmp/gh_auth.env") as f:
        for line in f:
            if line.startswith("GH_TOKEN="):
                t = line.strip().split("=", 1)[1]
                if t:
                    return t
    raise SystemExit("GH_TOKEN tidak ditemukan di /tmp/gh_auth.env")

TOK = token()

def api(url, data=None, method=None):
    req = urllib.request.Request(
        url, method=method,
        headers={"Authorization": f"Bearer {TOK}", "Accept": "application/vnd.github+json", "User-Agent": "novacut-release"},
    )
    body = None
    if data is not None:
        body = json.dumps(data).encode()
        req.add_header("Content-Type", "application/json")
    try:
        with urllib.request.urlopen(req, body, timeout=60) as r:
            return json.load(r)
    except urllib.error.HTTPError as e:
        try:
            return json.load(e)
        except Exception:
            return {"message": f"HTTP {e.code}"}

def push(args):
    env = dict(os.environ, GIT_ASKPASS="/tmp/gh_askpass.sh")
    subprocess.run(["git"] + args, check=True, env=env, cwd="/home/z/my-project")

print("[1/4] push main...")
push(["push", "origin", "main"])
print("[2/4] push tag...")
push(["push", "origin", TAG])

print("[3/4] buat GitHub Release (pemicu CI)...")
BODY = """**v1.0.68 — PANEN POSTER TANPA CORS + PENGAMAT MUTASI: AKAR "COVER YANG PERTAMA DIPAKAI VIDEO KE-2 DAN SETERUSNYA" DITEMUKAN & DITUTUP TIGA LAPIS**

Keluhan pengguna setelah v1.0.67: *"cover yang pertama tetap di pakai pada video ke 2 dan seterusnya"*.

### Akar masalah sesungguhnya (v1.0.66/67)
Penjaga sidik piksel v1.0.66 menghitung hash **via `fetch(mode: "cors")` DI DALAM halaman studio**. CDN Mivo tidak mengirim header CORS → fetch selalu gagal → **hash selalu kosong** → penjaga piksel diam-diam MATI. Yang tersisa hanya pencocokan string URL — dan poster lama di panel History/kanvas halaman segar tampil dengan **URL berbeda** (ukuran/param beda) → lolos → dipanen (kandidat terbesar = poster pertama, setiap giliran) → **semua video mendapat poster video #1**, sementara poster aslinya tetap tercetak di Mivo.

### Perbaikan (3 lapis, semuanya tanpa CORS)
1. **L1 — PENGAMAT MUTASI di halaman:** sejak otomasi mulai, `MutationObserver` mencatat setiap `<img>` yang MUNCUL atau berubah src (`window.__ncPanen`) + daftar src yang sudah ada sebelumnya (`window.__ncAwal`). Kandidat panen wajib tercatat pengamat → poster lama di History/kanvas (betapapun lambat dimuat) tidak mungkin dianggap hasil. Waktu klik Generate juga dicatat (`__ncPanenTGen`).
2. **L2 — SHA256 BYTE:** hash byte kandidat dibandingkan dengan poster yang sudah dipanen (`selesaiBytes`) → byte persis sama → ditolak.
3. **L3 — SIDIK PIKSEL DARI BYTE (aHash 8×8, Hamming ≤ 8):** byte kandidat diunduh oleh MAIN (fetch Node tidak kenal CORS) → dikirim ke halaman sebagai `dataURL` → `createImageBitmap` → kanvas 8×8 → hash → dibandingkan dengan semua sidik tercatat. Kandidat lama ditolak dan poll **LANJUT MENUNGGU** hasil yang benar-benar baru (bukan langsung diterima).

### Verifikasi algoritma (uji nyata dengan dekoder gambar)
- Poster yang sama pada ukuran 1024/512/300/256 px + kualitas JPEG berbeda → jarak Hamming **0–2 bit** (terdeteksi "lama" ✓).
- Poster berbeda (video berbeda) → jarak **26–36 bit** (diterima sebagai hasil baru ✓).
- Uji antrean Mivo +11 asersi baru; node --check main+preload ✓; DESKTOP=1 next build hijau ✓."""
rel = api(
    f"https://api.github.com/repos/{REPO}/releases",
    {"tag_name": TAG, "name": f"NOVACUT Studio {TAG}", "body": BODY,
     "target_commitish": "main", "draft": False, "prerelease": False},
    method="POST",
)
if rel.get("html_url"):
    print("Release dibuat:", rel["html_url"])
else:
    print("Buat release:", json.dumps(rel)[:500])

print("[4/4] pantau CI (maks 22 menit)...")
deadline = time.time() + 22 * 60
last = ""
while time.time() < deadline:
    runs = api(f"https://api.github.com/repos/{REPO}/actions/runs?per_page=5")
    cocok = [r for r in runs.get("workflow_runs", []) if r.get("head_branch") == TAG]
    if cocok:
        r = cocok[0]
        status = f"{r['name']}: status={r['status']} conclusion={r.get('conclusion')}"
        if status != last:
            print(status, flush=True)
            last = status
        if r["status"] == "completed":
            print("CI SELESAI:", r.get("conclusion"), "-", r.get("html_url", ""))
            sys.exit(0 if r.get("conclusion") == "success" else 2)
    time.sleep(45)
print("CI masih berjalan setelah 22 menit — cek https://github.com/zacrie85/novacut-studio/actions")
