#!/usr/bin/env python3
# Buat GitHub Release v1.0.70 saja (langkah [3/4] dari release_v1070.py) — output
# FLUSH + galat API ditampilkan (tanpa pernah mencetak token). Monitor CI singkat.
import json
import sys
import time
import urllib.error
import urllib.request

sys.path.insert(0, "/home/z/my-project/scripts")
from release_v1070 import BODY, REPO, TAG, token  # noqa: E402

req = urllib.request.Request(
    f"https://api.github.com/repos/{REPO}/releases",
    data=json.dumps({"tag_name": TAG, "name": f"NOVACUT Studio {TAG}", "body": BODY,
                     "target_commitish": "main", "draft": False, "prerelease": False}).encode(),
    headers={"Authorization": f"Bearer {token()}", "Accept": "application/vnd.github+json", "User-Agent": "novacut-release"},
    method="POST",
)
try:
    with urllib.request.urlopen(req) as r:
        rel = json.loads(r.read().decode())
        print("RELEASE DIBUAT:", rel["html_url"], flush=True)
except urllib.error.HTTPError as e:
    body = e.read().decode()
    print(f"GAGAL HTTP {e.code}: {body[:400]}", flush=True)
    raise SystemExit(1)

for i in range(40):
    time.sleep(30)
    try:
        rq = urllib.request.Request(
            f"https://api.github.com/repos/{REPO}/actions/runs?per_page=5",
            headers={"Authorization": f"Bearer {token()}", "Accept": "application/vnd.github+json", "User-Agent": "novacut-release"},
        )
        with urllib.request.urlopen(rq) as r:
            runs = json.loads(r.read().decode())
        cocok = [x for x in runs.get("workflow_runs", []) if x.get("head_branch") == TAG]
        if not cocok:
            print(f"({i}) run {TAG} belum terlihat", flush=True)
            continue
        x = cocok[0]
        print(f"({i}) CI {TAG}: {x['status']} / {x.get('conclusion')}", flush=True)
        if x["status"] == "completed":
            print("SELESAI:", x["html_url"], "→", x.get("conclusion"), flush=True)
            break
    except Exception as e:
        print(f"({i}) cek CI gagal: {str(e)[:120]}", flush=True)
else:
    print("CI masih berjalan setelah 20 menit — cek actions di repo", flush=True)
