# -*- coding: utf-8 -*-
# v1.2.22 — GENERATOR 9 FRAME VIDEO TRANSPARAN BERTEMA (permintaan pengguna):
# batik, dangdut, horor, pesta, festival, hollywood, drama, movie, sinema.
# HANYA GARIS & DEKORASI — TANPA TULISAN APA PUN. SVG (1920x1080) → PNG
# transparan via cairosvg → public/frames/<id>.png. Dekorasi hanya di tepi
# (pita bingkai); tengah tetap transparan agar video terlihat.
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
for y in (siku + 6, H - siku - 6):
    for x in range(70, W - 60, 96):
        k.append(kawung(x, y, 30, "#a5713a", 0.9))
for x in (siku + 6, W - siku - 6):
    for y in range(90, H - 80, 96):
        k.append(kawung(x, y, 30, "#a5713a", 0.9))
# parang: deretan garis miring kecil di sudut pita
for i in range(26):
    d = 60 + i * 34
    for (x1, y1, x2, y2) in [(d, 6, d + 26, 6 + 26), (W - d, 6, W - d - 26, 6 + 26),
                             (d, H - 6, d + 26, H - 32), (W - d, H - 6, W - d - 26, H - 32)]:
        k.append(f'<line x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}" stroke="#e6c887" stroke-width="4" opacity="0.75"/>')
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
for (ya, yb) in [(64, 92), (H - 64, H - 92)]:
    pts = [f"{x},{ya}" for x in range(30, W - 20, 60)]
    pts += [f"{x},{yb}" for x in range(60, W - 20, 60)]
    d.append(f'<polyline points="{" ".join(pts)}" fill="none" stroke="#ff8a3d" stroke-width="5"/>')
for x in range(30, W - 20, 60):
    for y in (30, H - 30):
        d.append(bintang4(x, y, 13, "#ffd54a"))
for x in range(60, W - 20, 120):
    for y in (64, H - 64):
        d.append(f'<circle cx="{x}" cy="{y}" r="8" fill="#e0245e"/>')
for y in range(70, H - 60, 90):
    for x in (30, W - 30):
        d.append(bintang4(x, y, 12, "#ff8a3d"))
tulis("dangdut", "".join(d))

# ============ 3) HOROR — gelap, tetesan & sulur ============
hz = []
hz.append(f'<path d="M 0 0 H {W} V 54 Q {W*0.88} 78 {W*0.80} 52 Q {W*0.68} 84 {W*0.56} 55 Q {W*0.44} 82 {W*0.32} 54 Q {W*0.18} 80 {W*0.10} 53 L 0 56 Z" fill="#191210" opacity="0.96"/>')
hz.append(f'<path d="M 0 {H} H {W} V {H-54} Q {W*0.85} {H-80} {W*0.72} {H-53} Q {W*0.55} {H-82} {W*0.40} {H-54} Q {W*0.25} {H-78} {W*0.12} {H-52} L 0 {H-56} Z" fill="#191210" opacity="0.96"/>')
hz.append(f'<rect x="0" y="0" width="58" height="{H}" fill="#191210" opacity="0.96"/>')
hz.append(f'<rect x="{W-58}" y="0" width="58" height="{H}" fill="#191210" opacity="0.96"/>')
for x in range(90, W - 60, 74):  # tetesan dari pita atas
    ln = 18 + (x * 7) % 46
    hz.append(f'<line x1="{x}" y1="50" x2="{x}" y2="{50 + ln}" stroke="#8a0f0f" stroke-width="5"/>')
    hz.append(f'<circle cx="{x}" cy="{54 + ln}" r="5" fill="#8a0f0f"/>')
for y in range(80, H - 70, 68):  # sulur sisi
    for x in (28, W - 28):
        hz.append(f'<path d="M {x} {y} q 14 17 0 34 q -14 17 0 34" fill="none" stroke="#4a2f1e" stroke-width="4"/>')
for i in range(26):  # cipratan
    x = (i * 149) % (W - 120) + 60
    y = 70 + (i * 83) % (H - 140)
    if 300 < x < W - 300 and 300 < y < H - 200:
        continue
    hz.append(f'<circle cx="{x}" cy="{y}" r="{3 + i % 4}" fill="#8a0f0f" opacity="0.85"/>')
tulis("horor", "".join(hz))

# ============ 4) PESTA — konfeti & pita keriting ============
p = []
palet = ["#ff4d6d", "#ffd54a", "#4dccff", "#7bf1a8", "#c77dff", "#ff8a3d"]
for i in range(150):
    tepi = i % 4
    if tepi == 0: x, y = (i * 131) % W, 14 + (i * 37) % 70
    elif tepi == 1: x, y = (i * 131) % W, H - 14 - (i * 37) % 70
    elif tepi == 2: x, y = 14 + (i * 37) % 70, (i * 173) % H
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
for (ya, arah) in [(40, 1), (H - 40, -1)]:
    f.append(f'<path d="M 20 {ya} Q {W/2} {ya + 46*arah} {W - 20} {ya}" fill="none" stroke="#c9d1d9" stroke-width="4"/>')
    n = 24
    for i in range(n):
        t0 = i / n
        x = 40 + (W - 80) * t0
        yl = ya + (46 * arah) * math.sin(math.pi * t0) * 0.9
        f.append(segitiga_bendera(x, yl if arah == 1 else yl, 44, 40, warna_b[i % len(warna_b)]))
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
for (ya, yb) in [(52, 96), (H - 52, H - 96)]:  # pita film atas & bawah
    hw.append(f'<rect x="60" y="{min(ya, yb)}" width="{W-120}" height="44" rx="8" fill="#171310" stroke="#d4af37" stroke-width="3"/>')
    for x in range(80, W - 70, 40):
        hw.append(f'<rect x="{x}" y="{min(ya, yb) + 15}" width="16" height="14" rx="3" fill="#f4e19c"/>')
for x in range(70, W - 60, 120):  # deretan bintang emas
    for y in (140, H - 140):
        hw.append(bintang5(x, y, 14, "#d4af37"))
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
for x in range(150, W - 130, 90):  # deretan wajik kecil
    for y in (56, H - 56):
        dr.append(f'<rect x="{x - 8}" y="{y - 8}" width="16" height="16" fill="#d4af37" transform="rotate(45 {x} {y})"/>')
for y in range(150, H - 130, 90):
    for x in (56, W - 56):
        dr.append(f'<rect x="{x - 7}" y="{y - 7}" width="14" height="14" fill="#7b1e3a" transform="rotate(45 {x} {y})"/>')
tulis("drama", "".join(dr))

# ============ 8) MOVIE — pita film keliling + gulungan sudut ============
mv = []
for (ya, yb) in [(16, 74), (H - 74, H - 16)]:  # pita atas & bawah
    mv.append(f'<rect x="16" y="{ya}" width="{W-32}" height="58" fill="#17171a"/>')
    for x in range(30, W - 30, 42):
        mv.append(f'<rect x="{x}" y="{ya + 22}" width="20" height="15" rx="3" fill="#e8e8e8"/>')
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
sn.append(f'<rect x="8" y="8" width="{W-16}" height="{H-16}" fill="none" stroke="#12213f" stroke-width="26"/>')
sn.append(f'<rect x="24" y="24" width="{W-48}" height="{H-48}" fill="none" stroke="#c1121f" stroke-width="4"/>')
for x in range(46, W - 30, 56):
    for y in (21, H - 21):
        sn.append(f'<circle cx="{x}" cy="{y}" r="9" fill="#ffe066" stroke="#fff3bf" stroke-width="2"/>')
for y in range(46, H - 30, 56):
    for x in (21, W - 21):
        sn.append(f'<circle cx="{x}" cy="{y}" r="9" fill="#ffe066" stroke="#fff3bf" stroke-width="2"/>')
for (cx, cy, sx, sy) in [(90, 90, 1, 1), (W - 90, 90, -1, 1), (90, H - 90, 1, -1), (W - 90, H - 90, -1, -1)]:
    sn.append(f'<path d="M {cx - 26*sx} {cy - 20*sy} L {cx} {cy} L {cx - 26*sx} {cy + 20*sy}" fill="none" stroke="#c1121f" stroke-width="7"/>')
    sn.append(f'<path d="M {cx - 48*sx} {cy - 20*sy} L {cx - 22*sx} {cy} L {cx - 48*sx} {cy + 20*sy}" fill="none" stroke="#e5383b" stroke-width="5"/>')
tulis("sinema", "".join(sn))

print("\n9 frame selesai ✓ (tanpa teks — hanya garis & dekorasi)")
