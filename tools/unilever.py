"""Zakład Unilever przy Kraszewskiego 20: wysokości z NMPT, dachy ze zdjęcia lotniczego (GUGiK), obrysy z OpenStreetMap i ze zdjęcia.
Poprawia budynki w kaflach (uruchamiać po bryly.py, można wielokrotnie) i zapisuje miasto/unilever.json.
Użycie: python tools/unilever.py KATALOG(unilever.json, uni/orto.jpg, uni/dsm.dat, uni/dtm.dat, uni/box.json) KATALOG_PROJEKTU"""
import json, math, sys
import numpy as np
from PIL import Image, ImageDraw
from pyproj import Transformer
from shapely.geometry import MultiPoint, Point, Polygon
import szczegoly as sz
S, OUT = sys.argv[1:3]; T = Transformer.from_crs(2180, 4326, always_xy=True); x0, y0, x1, y1 = json.load(open(S + '/uni/box.json')); im = Image.open(S + '/uni/orto.jpg').convert('RGB'); W, H = im.size
def world(px, py): lo, la = T.transform(x0 + px / W * (x1 - x0), y1 - py / H * (y1 - y0)); return (lo - sz.LO) * sz.MX * 2, -(la - sz.LA) * 110950 * 2
g = [(u, v) for u in range(0, W + 1, 250) for v in range(0, H + 1, 250)]; w = np.array([world(*p) for p in g]); M = np.linalg.lstsq(np.c_[w, np.ones(len(g))], np.array(g, float), rcond=None)[0]; px = lambda x, z: tuple(np.array([x, z, 1]) @ M)
top, low = np.array(Image.open(S + '/uni/dsm.dat'), float)[..., 0], np.array(Image.open(S + '/uni/dtm.dat'), float); hh, ww = low.shape; up = top - low; kx, ky = ww / W, hh / H
site = Polygon([((p['lon'] - sz.LO) * sz.MX * 2, -(p['lat'] - sz.LA) * 110950 * 2) for p in json.load(open(S + '/unilever.json', encoding='utf8'))['elements'][0]['geometry']])
def mask(ring):
    m = Image.new('1', (ww, hh)); ImageDraw.Draw(m).polygon([(a * kx, b * ky) for a, b in ring], fill=1); return np.array(m)
def blobs(m):
    m = m.copy(); out = []
    for y, x in zip(*np.nonzero(m)):
        if not m[y, x]: continue
        st, l = [(y, x)], []; m[y, x] = False
        while st:
            b, a = st.pop(); l.append((b, a))
            for d, e in ((b - 1, a), (b + 1, a), (b, a - 1), (b, a + 1)):
                if 0 <= d < hh and 0 <= e < ww and m[d, e]: m[d, e] = False; st.append((d, e))
        out.append(l)
    return out
# Czego nie ma na mapie, odczytane ze zdjęcia (piksele): budynki, zbiorniki, naczepy
circle = lambda x, y, r, n=14: [(x + r * math.cos(i * 6.2832 / n), y + r * math.sin(i * 6.2832 / n)) for i in range(n)]
def bar(a, b, w): dx, dy = b[0] - a[0], b[1] - a[1]; l = math.hypot(dx, dy); nx, ny = -dy / l * w / 2, dx / l * w / 2; return [(a[0] + nx, a[1] + ny), (b[0] + nx, b[1] + ny), (b[0] - nx, b[1] - ny), (a[0] - nx, a[1] - ny)]
NEW = [([(1174, 524), (1213, 488), (1240, 516), (1193, 550)], 3, None), ([(1206, 879), (1250, 849), (1269, 875), (1225, 906)], 3, 5.5)] # druga to sklepik; obok, pod tym samym dachem, wiata na rowery (js/unilever.js)
TANK = [(1331, 822, 24, None), (497, 719, 14, None), (524, 751, 12, None), (548, 766, 9, None)]
TRUCK = [((133, 667), (170, 700)), ((117, 677), (156, 713)), ((108, 692), (151, 727)), ((98, 706), (143, 741)), ((90, 720), (136, 751)), ((209, 626), (214, 684)), ((233, 634), (286, 626)), ((341, 787), (366, 738)), ((966, 473), (1010, 445)), ((986, 483), (1031, 457)), ((1649, 557), (1690, 523)), ((647, 482), (702, 478)), ((1139, 607), (1147, 557)), ((1551, 607), (1567, 571))]
ENDS = (5.0, -3.0); tiles, roofs, props, log = {}, 0, [], []
for i in (-6, -5):
    k = f'{i}_-3'; D = json.load(open(f'{OUT}/miasto/{k}.json')); D['b'] = [b for b in D['b'] if not (len(b) > 6 and b[6] in (2, 3))]; tiles[k] = D
    for n, b in enumerate(D['b']):
        R = [(b[3][m] * .2 + i * 1000, b[3][m + 1] * .2 - 3000) for m in range(0, len(b[3]), 2)]; P = Polygon(R).buffer(0)
        del b[6:]
        if not site.buffer(2).contains(P.representative_point()): continue
        m = mask([px(*p) for p in R]); v = up[m]; med = float(np.median(v)) if len(v) else 0; b += [None] * (6 - len(b)); b.append(1); roofs += 1
        flat = not b[5]
        if flat and med >= 3 and abs(med - b[0] / 10) > 2: log.append(f'{k}:{n} {b[0] / 10}->{med:.0f} m'); b[0] = round(med * 10); b[2] = 0
        if flat and med < 3 and P.area < 200 and P.centroid.distance(Point(-4894, -2108)) < 5: b[0] = 35; b[2] = 0 # budka ochrony, zdjęcie wysokości jej nie złapało
        if med > 24 and P.area > 4000: b[1] = 8 # magazyn wysokiego składowania: ściany bez okien
        # urządzenia na dachu: to, co wystaje ponad połać
        roof = np.full((hh, ww), np.nan)
        for q in b[5] or [sum(([b[3][a], b[3][a + 1], b[0]] for a in range(0, len(b[3]), 2)), [])]:
            c = np.array(q, float).reshape(-1, 3); pp = np.array([px(a * .2 + i * 1000, d * .2 - 3000) for a, d, _ in c]) * (kx, ky); mm = mask([(a / kx, d / ky) for a, d in pp]); yy, xx = np.nonzero(mm)
            co = np.linalg.lstsq(np.c_[pp, np.ones(len(pp))], c[:, 2] / 10, rcond=None)[0]; est = np.c_[xx, yy, np.ones(len(xx))] @ co
            roof[yy, xx] = np.clip(est, c[:, 2].min() / 10, c[:, 2].max() / 10)
        e = up - roof > 1.3; e = np.nan_to_num(e).astype(bool)
        for l in blobs(e):
            if len(l) < 14: continue
            hgt = float(np.percentile([up[p] for p in l], 60)); q = MultiPoint([(a + .5, c + .5) for c, a in l]).minimum_rotated_rectangle.buffer(.5, join_style=2)
            if q.geom_type != 'Polygon' or q.area < 1: continue
            base = float(np.median([roof[p] for p in l])); c = list(q.exterior.coords)[:4]; wx = [world(a / kx, d / ky) for a, d in c]
            if min(math.dist(wx[0], wx[1]), math.dist(wx[1], wx[2])) < 1.5 or len(l) / q.area < .35: continue
            props.append([k, n, round(base, 1), round(min(hgt, base + 7), 1), *[round(t, 1) for p in wx for t in p]])
    def put(ring, h, kind, tint): # do kafla, w którym leży środek
        c = Polygon([world(*p) for p in ring]).centroid
        if math.floor(c.x / 1000) == i: D['b'].append([round(h * 10), kind, 0, [round(t) for p in ring for t in ((world(*p)[0] - i * 1000) * 5, (world(*p)[1] + 3000) * 5)], tint, None, 3 if ring is NEW[1][0] else 2])
    for ring, kind, h in NEW: put(ring, h or float(np.median(up[mask(ring)])), kind, 0xccc)
    for x, y, r, h in TANK: put(circle(x, y, r), h or float(np.percentile(up[mask(circle(x, y, r))], 60)), 8, 0xddd)
    for a, b in TRUCK: put(bar(a, b, 9), 4, 8, 0xeee)
    json.dump(D, open(f'{OUT}/miasto/{k}.json', 'w'), separators=(',', ':'), ensure_ascii=False)
pv = [(1815, 1875, 1159), (1773, 1896, 1187), (1745, 1910, 1216), (1762, 1885, 1245), (1772, 1846, 1273), (1643, 1725, 1267), (1610, 1733, 1296), (1608, 1757, 1325)]
r1 = lambda l: [[round(t, 1) for t in p] for p in l]
json.dump({'M': [[round(t, 6) for t in r] for r in M.tolist()], 'size': [W, H], 'yard': [round(t, 1) for p in list(site.exterior.coords)[:-1] for t in p], 'roof': props,
    'tank': [[*map(lambda t: round(t, 1), world(x, y)), round(r * .286 * 2, 1), round(float(np.percentile(up[mask(circle(x, y, r))], 60)) * 2, 1)] for x, y, r, _ in TANK], 'truck': [r1([world(*a), world(*b)]) for a, b in TRUCK],
    'pipe': [r1([world(*p) for p in l]) for l in ([(552, 642), (502, 760)], [(420, 640), (535, 690), (615, 745)], [(1195, 548), (1262, 465)])], 'pv': [r1([world(a, y), world(b, y)]) for a, b, y in pv]}, open(OUT + '/miasto/unilever.json', 'w'), separators=(',', ':'))
print(roofs, 'budynków,', len(props), 'urządzeń na dachach;', '; '.join(log)); print([(round(t[3] / 2, 1)) for t in json.load(open(OUT + '/miasto/unilever.json'))['tank']], up[mask(NEW[0][0])].mean(), up[mask(NEW[1][0])].mean())
