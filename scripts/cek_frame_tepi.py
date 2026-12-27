# -*- coding: utf-8 -*-
# Verifikasi v1.2.25 — atas & bawah 9 frame tema TIPIS POLOS:
# (1) ketebalan garis atas & bawah < 20 px (dulu pita 44-58 px);
# (2) zona hiasan atas/bawah (y 70-260, x 340..W-340) bebas piksel — hiasan
#     hanya sisi & pojok;
# (3) tengah tetap transparan (video terlihat);
# (4) sisi kiri/kanan masih berhias (piksel ada di kolom sisi).
from PIL import Image
import os

D = "/home/z/my-project/public/frames"
FRAC = lambda im, y0, y1, x0, x1: (
    lambda px: sum(1 for y in range(y0, y1, 4) for x in range(x0, x1, 4) if px[x, y][3] > 40)
    / (((y1 - y0) // 4 + 1) * ((x1 - x0) // 4 + 1))
)(im.load())

ok = True
for f in sorted(os.listdir(D)):
    im = Image.open(os.path.join(D, f)).convert("RGBA")
    W, H = im.size
    px = im.load()
    # (1) ketebalan garis atas: deretan baris y<70 yang padat (frac>0.15)
    def tebal(y0, y1, langkah):
        n = 0
        for y in range(y0, y1, langkah):
            padat = FRAC(im, y, y + langkah, 200, W - 200) > 0.15
            if padat:
                n += langkah
            elif n:
                break
        return n
    t_atas = tebal(0, 70, 2)
    t_bawah = tebal(H - 70, H, 2)
    # (2) zona hiasan atas & bawah harus kosong (menghindari kolom/pojok sisi)
    hias_atas = FRAC(im, 70, 260, 340, W - 340)
    hias_bawah = FRAC(im, H - 260, H - 70, 340, W - 340)
    # (3) tengah transparan
    tengah = FRAC(im, 400, H - 400, 700, W - 700)
    # (4) sisi masih berhias: kolom x 8..90 punya piksel
    sisi = FRAC(im, 300, H - 300, 8, 90)
    bagus = t_atas < 20 and t_bawah < 20 and hias_atas < 0.005 and hias_bawah < 0.005 and tengah < 0.001 and sisi > 0.05
    ok &= bagus
    print(f"{f[:-4]:10s} garis-atas={t_atas:2d}px garis-bawah={t_bawah:2d}px hiasan-atas={hias_atas*100:.2f}% hiasan-bawah={hias_bawah*100:.2f}% tengah={tengah*100:.2f}% sisi={sisi*100:.0f}% {'✓' if bagus else '✗ GAGAL'}")
print("\nSEMUA TIPIS & BERSIH ✓" if ok else "\nADA YANG GAGAL ✗")
raise SystemExit(0 if ok else 1)
