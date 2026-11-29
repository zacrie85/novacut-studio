#!/usr/bin/env python3
# Rilis v1.0.69 — push main (force: riwayat lokal v1.0.68 divergen dgn remote
# v1.0.67 yang isinya sudah terwakili) + tag + GitHub Release (pemicu CI build
# Windows) + pantau CI. Token dibaca dari /tmp/gh_auth.env (TIDAK dicetak).
import json, os, subprocess, sys, time, urllib.request, urllib.error

REPO = "zacrie85/novacut-studio"
TAG = "v1.0.69"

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

print("[1/4] push main (force — riwayat lokal memuat v1.0.68 yang belum ter-push; isi v1.0.67 remote sudah terwakili di lokal)...")
push(["push", "--force-with-lease", "origin", "main"])
print("[2/4] push tag...")
push(["push", "origin", TAG])

print("[3/4] buat GitHub Release (pemicu CI)...")
BODY = """**v1.0.69 — THUMBNAIL MASUK KE DALAM VIDEO (detik pertama) + termasuk v1.0.68: akar "cover yang pertama dipakai video ke-2 dan seterusnya" ditutup tiga lapis**

Keluhan pengguna: *"thumbnailnya sudah jadi akan tetapi thumbnailnya tidak masuk di dalam video — aku ingin thumbnailnya ada di dalam video di bagian detik pertama, baru kemudian diikuti dengan cover, setelah itu videonya."*

### v1.0.69 — struktur tiap bagian hasil export & split
1. **±1 detik pertama: THUMBNAIL** — gambar poster/cover video itu + tulisan **part/episode BESAR ber-frame ganda putih** (persis gambar `*-thumb.jpg`), tampil apa adanya tanpa efek agar badge tajam & terbaca, fade halus keluar.
2. **Lalu COVER** 2-5 detik (sesuai pengaturan durasi cover) dengan efek Ken Burns + teks judul/part seperti biasa.
3. **Baru isi video** — semua klip, AUDIO, dan subtitle otomatis digeser mengikuti intro sehingga suara tetap nyambung.

- Berlaku di ketiga jalur render: Turbo (WebCodecs), kilat/legacy, dan export & split tunggal.
- File `-thumb.jpg` tetap dibuat dari gambar yang SAMA (tanpa menghitung ulang).
- Bila pembuatan thumbnail gagal → intro dilewati otomatis, video tetap dirender (tanpa intro).

### v1.0.68 — AKAR "cover yang pertama dipakai video ke-2 dan seterusnya" (v1.0.67 masih kambuh)
Penjaga sidik piksel v1.0.66 menghitung hash via `fetch(mode:"cors")` DI DALAM halaman studio — **CDN Mivo tidak mengirim header CORS** → fetch selalu gagal → hash selalu kosong → penjaga piksel mati diam-diam → poster lama di History (URL beda, ukuran beda) lolos dan terpanena tiap giliran → semua video mendapat poster video #1. Perbaikan 3 lapis TANPA CORS:
1. **L1 — Pengamat mutasi**: `MutationObserver` mencatat setiap `<img>` yang muncul/berubah src SETELAH otomasi mulai (`__ncPanen`) + daftar src awal (`__ncAwal`) → poster lama mustahil jadi kandidat, betapapun lambat dimuat.
2. **L2 — sha256 byte**: byte kandidat dibanding poster terpanen → byte sama → ditolak.
3. **L3 — Sidik piksel dari BYTE**: main process mengunduh gambar (fetch Node tidak kenal CORS) → dataURL → `createImageBitmap` → kanvas 8×8 → aHash 64-bit → jarak Hamming ≤ 8 → kandidat lama ditolak dan poll **lanjut menunggu** hasil yang benar-benar baru.

Verifikasi algoritma (dekoder gambar nyata): poster sama @1024/512/300/256 px → jarak Hamming 0–2 bit (terdeteksi lama ✓); poster berbeda → 26–36 bit (diterima ✓).

DIUJI: uji antrean Mivo +10 asersi intro baru ✓, uji sidik piksel ✓, uji skrip otomasi ✓, uji fit judul ✓, node --check main+preload ✓, DESKTOP=1 next build hijau ✓."""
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
