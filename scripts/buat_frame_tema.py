# -*- coding: utf-8 -*-
# v1.2.25 — GENERATOR 9 FRAME VIDEO TRANSPARAN BERTEMA (permintaan pengguna):
# batik, dangdut, horor, pesta, festival, hollywood, drama, movie, sinema.
# HANYA GARIS & DEKORASI — TANPA TULISAN APA PUN. SVG (1920x1080) → PNG
# transparan via cairosvg → public/frames/<id>.png. Dekorasi hanya di tepi
# (pita bingkai); tengah tetap transparan agar video terlihat.
# v1.2.25: ATAS & BAWAH TIPIS POLOS — laporan pengguna: "bagian atas dan
# bawahnya terlalu tebal... hilangkan hiasan di atas dan bawahnya..hanya garis
# saja seperti dikiri dan kanan frame". Semua hiasan pita ATAS & BAWAH
# dihapus (kawung/parang/zigzag/tetesan/bunting/pita film/wajik/lampu/konfeti
# marquee); tersisa GARIS TIPIS saja. Hiasan SISI KIRI-KANAN & ORNAMEN POJOK
# tetap. Catatan: di video 9:16 PNG ini di-stretch tinggi ×1,78 — garis
# atas/bawah dibuat ekstra tipis (10-14 px) agar hasil akhirnya tetap tipis.
import math, os
import cairosvg

W, H = 1920, 1080
OUT = "/home/z/my-project/public/frames"
os.makedirs(OUT, exist_ok=True)

def svg_body(konten):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">'
            f'<rect width="{W}" height="{H}" fill="none"/>{konten}</svg>')

def bintang4(cx, cy, r, fill, op=1.0):
    p = f"M {cx} {cy - r} Q {cx + r*0.18} {cy - r*0.18} {cx + r} {cy} Q {cx + r*0.18} {cy + r*0.18} {cx} {cy + r} Q {cx - r*0.18} {cy + r*0.18} {cx - r} {cy} Q {cx - r*0.18} {cy - r*0.18} {cx} {cy - r} Z"
    return f'<path d="{p}" fill="{fill}" opacity="{op}"/>'

def bintang5(cx, cy, r, fill):
    pts = []
    for i in range(10):
        rr = r if i % 2 == 0 else r * 0.42
        a = -math.pi / 2 + i * math.pi / 5
        pts.append(f"{cx + rr * math.cos(a):.1f},{cy + rr * math.sin(a):.1f}")
    return f'<polygon points="{" ".join(pts)}" fill="{fill}"/>'

def kawung(cx, cy, s, fill, op=1.0):
    # motif batik kawung: 4 kelopak elips menyentuh pusat
    e = s * 0.52
    return (f'<g opacity="{op}" fill="{fill}">'
            f'<ellipse cx="{cx}" cy="{cy - e}" rx="{s*0.30}" ry="{e}" transform="rotate(45 {cx} {cy})"/>'
            f'<ellipse cx="{cx + e}" cy="{cy}" rx="{e}" ry="{s*0.30}" transform="rotate(45 {cx} {cy})"/>'
            f'<ellipse cx="{cx}" cy="{cy + e}" rx="{s*0.30}" ry="{e}" transform="rotate(45 {cx} {cy})"/>'
            f'<ellipse cx="{cx - e}" cy="{cy}" rx="{e}" ry="{s*0.30}" transform="rotate(45 {cx} {cy})"/>'
            f'<circle cx="{cx}" cy="{cy}" r="{s*0.16}" fill="#f5e2b8"/></g>')

def segitiga_bendera(cx, cy, wd, ht, fill):
    return f'<polygon points="{cx - wd/2:.1f},{cy} {cx + wd/2:.1f},{cy} {cx:.1f},{cy + ht}" fill="{fill}"/>'

def tulis(nama, svg):
    cairosvg.svg2png(bytestring=svg_body(svg).encode("utf-8"), write_to=f"{OUT}/{nama}.png",
                     output_width=W, output_height=H)
    print(f"{nama}.png ✓")

siku = 46  # lebar pita bingkai kira-kira

# ============ 1) BATIK — coklat emas, kawung & parang ============
k = []
for warna, off, op in [("#8a5a2b", 14, 0.95), ("#c9973f", 30, 0.95), ("#8a5a2b", 46, 0.8)]:
    k.append(f'<rect x="{off}" y="{off}" width="{W - 2*off}" height="{H - 2*off}" fill="none" stroke="{warna}" stroke-width="5"/>')
# v1.2.25: baris kawung ATAS & BAWAH + parang dihapus — hanya garis bingkai
for x in (siku + 6, W - siku - 6):
    for y in range(90, H - 80, 96):
        k.append(kawung(x, y, 30, "#a5713a", 0.9))
# sudut: kipas lengkung
for (cx, cy, sx, sy) in [(siku, siku, 1, 1), (W - siku, siku, -1, 1), (siku, H - siku, 1, -1), (W - siku, H - siku, -1, -1)]:
    for rr in (52, 38, 24):
        k.append(f'<circle cx="{cx}" cy="{cy}" r="{rr}" fill="none" stroke="#c9973f" stroke-width="5" stroke-dasharray="16 10"/>')
    k.append(bintang4(cx, cy, 16, "#e6c887"))
tulis("batik", "".join(k))

# ============ 2) DANGDUT — emas-merah, kilau & zigzag lampu ============
d = []
for off, wd, c in [(10, 7, "#ffd54a"), (26, 4, "#e0245e")]:
    d.append(f'<rect x="{off}" y="{off}" width="{W - 2*off}" height="{H - 2*off}" fill="none" stroke="{c}" stroke-width="{wd}"/>')
# v1.2.25: zigzag lampu, bintang & titik merah di ATAS & BAWAH dihapus —
# hanya garis bingkai emas-merah
for y in range(70, H - 60, 90):
    for x in (30, W - 30):
        d.append(bintang4(x, y, 12, "#ff8a3d"))
tulis("dangdut", "".join(d))

# ============ 3) HOROR — gelap, tetesan & sulur ============
hz = []
# v1.2.25: pita berombak ATAS & BAWAH diganti GARIS TIPIS polos
hz.append(f'<rect x="58" y="20" width="{W - 116}" height="12" fill="#191210" opacity="0.96"/>')
hz.append(f'<rect x="58" y="{H - 32}" width="{W - 116}" height="12" fill="#191210" opacity="0.96"/>')
hz.append(f'<rect x="0" y="0" width="58" height="{H}" fill="#191210" opacity="0.96"/>')
hz.append(f'<rect x="{W-58}" y="0" width="58" height="{H}" fill="#191210" opacity="0.96"/>')
# v1.2.25: tetesan dari pita atas dihapus
for y in range(80, H - 70, 68):  # sulur sisi
    for x in (28, W - 28):
        hz.append(f'<path d="M {x} {y} q 14 17 0 34 q -14 17 0 34" fill="none" stroke="#4a2f1e" stroke-width="4"/>')
for i in range(26):  # cipratan
    x = (i * 149) % (W - 120) + 60
    y = 70 + (i * 83) % (H - 140)
    if not (x < 320 or x > W - 320):  # v1.2.25: cipratan hanya zona SISI
        continue
    hz.append(f'<circle cx="{x}" cy="{y}" r="{3 + i % 4}" fill="#8a0f0f" opacity="0.85"/>')
tulis("horor", "".join(hz))

# ============ 4) PESTA — konfeti & pita keriting ============
p = []
palet = ["#ff4d6d", "#ffd54a", "#4dccff", "#7bf1a8", "#c77dff", "#ff8a3d"]
p.append(f'<rect x="10" y="10" width="{W - 20}" height="{H - 20}" fill="none" stroke="#ffd54a" stroke-width="3"/>')  # v1.2.25: garis tipis emas keliling
for i in range(150):
    tepi = 2 + i % 2  # v1.2.25: konfeti hanya SISI kiri & kanan
    if tepi == 2: x, y = 14 + (i * 37) % 70, (i * 173) % H
    else: x, y = W - 14 - (i * 37) % 70, (i * 173) % H
    if 260 < x < W - 260 and 240 < y < H - 240:
        continue
    c = palet[i % len(palet)]
    bentuk = i % 3
    if bentuk == 0:
        p.append(f'<rect x="{x}" y="{y}" width="12" height="6" fill="{c}" transform="rotate({(i*53) % 360} {x} {y})"/>')
    elif bentuk == 1:
        p.append(f'<circle cx="{x}" cy="{y}" r="5" fill="{c}"/>')
    else:
        p.append(f'<polygon points="{x},{y - 8} {x + 7},{y + 6} {x - 7},{y + 6}" fill="{c}"/>')
for x in (34, 74, W - 34, W - 74):  # pita keriting di sisi kiri & kanan
    arah = 26 if x < W / 2 else -26
    p.append(f'<path d="M {x} 60 q {arah} 160 {arah*0.4} 320 q {arah*0.4} 160 {-arah*0.4} 320 q {-arah*0.4} 160 {arah*0.4} 320" fill="none" stroke="{palet[3] if x < W/2 else palet[0]}" stroke-width="6"/>')
tulis("pesta", "".join(p))

# ============ 5) FESTIVAL — bendera bunting atas & bawah ============
f = []
warna_b = ["#4dccff", "#ffd54a", "#ff4d6d", "#7bf1a8", "#c77dff"]
# v1.2.25: bendera bunting ATAS & BAWAH dihapus — hanya garis bingkai
for off, wd, c in [(8, 5, "#1d3557"), (20, 3, "#ffd54a")]:
    f.append(f'<rect x="{off}" y="{off}" width="{W - 2*off}" height="{H - 2*off}" fill="none" stroke="{c}" stroke-width="{wd}"/>')
for i in range(30):  # bintang kecil di sisi
    y = 90 + (i * 61) % (H - 180)
    f.append(bintang4(24 if i % 2 else W - 24, y, 11, warna_b[i % len(warna_b)]))
tulis("festival", "".join(f))

# ============ 6) HOLLYWOOD — art-deco emas + pita film ============
hw = []
hw.append(f'<rect x="8" y="8" width="{W-16}" height="{H-16}" fill="none" stroke="#d4af37" stroke-width="8"/>')
hw.append(f'<rect x="24" y="24" width="{W-48}" height="{H-48}" fill="none" stroke="#f4e19c" stroke-width="3"/>')
hw.append(f'<rect x="32" y="32" width="{W-64}" height="{H-64}" fill="none" stroke="#d4af37" stroke-width="2"/>')
# v1.2.25: pita film & deretan bintang di ATAS & BAWAH dihapus — hanya garis
for (cx, cy) in [(70, 70), (W - 70, 70), (70, H - 70), (W - 70, H - 70)]:
    for rr in (46, 32):
        hw.append(f'<circle cx="{cx}" cy="{cy}" r="{rr}" fill="none" stroke="#f4e19c" stroke-width="4"/>')
    hw.append(bintang5(cx, cy, 20, "#d4af37"))
tulis("hollywood", "".join(hw))

# ============ 7) DRAMA — elegan: garis dobel marun-emas + ukiran ============
dr = []
dr.append(f'<rect x="10" y="10" width="{W-20}" height="{H-20}" fill="none" stroke="#7b1e3a" stroke-width="7"/>')
dr.append(f'<rect x="26" y="26" width="{W-52}" height="{H-52}" fill="none" stroke="#d4af37" stroke-width="3"/>')
for (cx, cy, sx, sy) in [(70, 70, 1, 1), (W - 70, 70, -1, 1), (70, H - 70, 1, -1), (W - 70, H - 70, -1, -1)]:
    dr.append(f'<path d="M {cx} {cy} q {90*sx} 0 {90*sx} {90*sy}" fill="none" stroke="#d4af37" stroke-width="5"/>')
    dr.append(f'<path d="M {cx + 22*sx} {cy + 22*sy} q {70*sx} 0 {70*sx} {70*sy}" fill="none" stroke="#7b1e3a" stroke-width="4"/>')
    dr.append(f'<circle cx="{cx + 90*sx}" cy="{cy + 90*sy}" r="9" fill="#d4af37"/>')
# v1.2.25: deretan wajik di ATAS & BAWAH dihapus — hanya garis dobel
for y in range(150, H - 130, 90):
    for x in (56, W - 56):
        dr.append(f'<rect x="{x - 7}" y="{y - 7}" width="14" height="14" fill="#7b1e3a" transform="rotate(45 {x} {y})"/>')
tulis("drama", "".join(dr))

# ============ 8) MOVIE — pita film keliling + gulungan sudut ============
mv = []
# v1.2.25: pita film ATAS & BAWAH diganti GARIS TIPIS polos (sisi tetap pita)
mv.append(f'<rect x="16" y="32" width="{W - 32}" height="14" fill="#17171a"/>')
mv.append(f'<rect x="16" y="{H - 46}" width="{W - 32}" height="14" fill="#17171a"/>')
for (xa, xb) in [(16, 74), (W - 74, W - 16)]:  # pita kiri & kanan
    mv.append(f'<rect x="{xa}" y="74" width="58" height="{H-148}" fill="#17171a"/>')
    for y in range(96, H - 90, 42):
        mv.append(f'<rect x="{xa + 22}" y="{y}" width="15" height="20" rx="3" fill="#e8e8e8"/>')
for (cx, cy) in [(45, 45), (W - 45, 45), (45, H - 45), (W - 45, H - 45)]:  # gulungan film
    mv.append(f'<circle cx="{cx}" cy="{cy}" r="30" fill="#17171a" stroke="#e8e8e8" stroke-width="3"/>')
    for i in range(6):
        a = i * math.pi / 3
        mv.append(f'<circle cx="{cx + 16 * math.cos(a):.1f}" cy="{cy + 16 * math.sin(a):.1f}" r="5" fill="#e8e8e8"/>')
tulis("movie", "".join(mv))

# ============ 9) SINEMA — lampu marquee & chevron merah ============
sn = []
# v1.2.25: pita marquee tebal ATAS & BAWAH menjadi GARIS TIPIS — kolom navy
# tebal tetap hanya di SISI kiri & kanan; lampu hanya di sisi
sn.append(f'<rect x="8" y="8" width="26" height="{H - 16}" fill="#12213f"/>')
sn.append(f'<rect x="{W - 34}" y="8" width="26" height="{H - 16}" fill="#12213f"/>')
sn.append(f'<rect x="8" y="8" width="{W - 16}" height="10" fill="#12213f"/>')
sn.append(f'<rect x="8" y="{H - 18}" width="{W - 16}" height="10" fill="#12213f"/>')
sn.append(f'<rect x="24" y="24" width="{W-48}" height="{H-48}" fill="none" stroke="#c1121f" stroke-width="4"/>')
for y in range(46, H - 30, 56):
    for x in (21, W - 21):
        sn.append(f'<circle cx="{x}" cy="{y}" r="9" fill="#ffe066" stroke="#fff3bf" stroke-width="2"/>')
for (cx, cy, sx, sy) in [(90, 90, 1, 1), (W - 90, 90, -1, 1), (90, H - 90, 1, -1), (W - 90, H - 90, -1, -1)]:
    sn.append(f'<path d="M {cx - 26*sx} {cy - 20*sy} L {cx} {cy} L {cx - 26*sx} {cy + 20*sy}" fill="none" stroke="#c1121f" stroke-width="7"/>')
    sn.append(f'<path d="M {cx - 48*sx} {cy - 20*sy} L {cx - 22*sx} {cy} L {cx - 48*sx} {cy + 20*sy}" fill="none" stroke="#e5383b" stroke-width="5"/>')
tulis("sinema", "".join(sn))

print("\n9 frame selesai ✓ (tanpa teks — hanya garis & dekorasi)")
