"""Schody, mosty nad ziemią i skocznie -> miasto/obiekty.json (jednostki gry).
Uruchamiać raz po każdym tools/teren.py, bo wyrównuje też teren pod niskimi mostami i na trasach wyścigów.
Użycie: PAMIEC=zbiór.pickle python tools/obiekty.py KATALOG_OSM KATALOG_Z_TIF KATALOG_PROJEKTU"""
import glob, gzip, json, math, os, pickle, re, sys
import numpy as np, shapely, tifffile
from shapely.geometry import LineString, Point
from shapely.ops import linemerge
import szczegoly as sz
OSM, TIF, OUT = sys.argv[1:4]; K = 2
W = {'motorway': 10, 'trunk': 10, 'primary': 9, 'secondary': 8, 'tertiary': 7, 'residential': 6, 'unclassified': 6, 'service': 4.5, 'living_street': 5}
src = open(OUT + '/js/miasto-dane.js', encoding='utf8').read(); tiles = set(re.findall(r'"(-?\d+_-?\d+)"', src))
routes = [LineString(r + r[:1]).buffer(30) for r in json.loads(re.search(r'TRASY = (\{.*?\});', src).group(1)).values()]
tx, tz, G = sz.grid(OUT)
def game(x, z):
    u, v = x / 20 - tx, z / 20 - tz; i, j = int(u), int(v); f, g = u - i, v - j; a, b, c, e = G[j, i], G[j, i + 1], G[j + 1, i], G[j + 1, i + 1]
    return a + (b - a) * f + (c - a) * g if f + g <= 1 else e + (c - e) * (1 - f) + (b - e) * (1 - g)
memo = {}
def raw(x, z): # wysokość wprost z modelu 10 m, bez spłaszczania przy wodzie
    e, n = sz.TO.transform(sz.LO + x / K / sz.MX, sz.LA - z / K / 110950); a, b = int(e // 5000) * 5000, int(n // 5000) * 5000
    if (a, b) not in memo: memo[a, b] = tifffile.imread(f'{TIF}/{a}_{b}.tif')
    return (float(memo[a, b][499 - int((n - b) // 10), int((e - a) // 10)]) - 30) * K
inside = lambda x, z: f'{math.floor(x / 1000)}_{math.floor(z / 1000)}' in tiles
ways = {}
for f in glob.glob(OSM + '/c*.json'):
    for e in json.load(open(f, encoding='utf8')).get('elements', []):
        t = e.get('tags', {})
        if e['type'] == 'way' and 'highway' in t and (t['highway'] == 'steps' or t.get('bridge', 'no') != 'no'):
            c = [((p['lon'] - sz.LO) * sz.MX * K, -(p['lat'] - sz.LA) * 110950 * K) for p in e.get('geometry') or [] if p]
            if len(c) > 1 and all(inside(*p) for p in c): ways[e['id']] = (t, LineString(c))
R = lambda v: round(float(v), 1)
steps = [[[R(q) for p in l.simplify(.3).coords for q in p], R(min(6, float(re.sub(r'[^\d.]', '', t.get('width', '')) or (3 if l.length > 24 else 2))) * K)] for t, l in ways.values() if t['highway'] == 'steps' and t.get('indoor') != 'yes' and t.get('tunnel') != 'yes' and t.get('bridge', 'no') == 'no' and l.length > 3]
groups = {}
for t, l in ways.values():
    if t['highway'] in W: groups.setdefault((t['highway'], t.get('name', '')), []).append((t, l))
bridges, cut, dams = [], [], []
W.update(footway=2.5, cycleway=3, path=2.5, track=3.5, pedestrian=4, steps=2.5)
def dam(l, w):
    a, b = l.coords[0], l.coords[-1]; dams.append((l, w, max(game(*a), raw(*a)), max(game(*b), raw(*b))))
for (h, name), q in groups.items():
    m = linemerge([l for _, l in q]) if len(q) > 1 else q[0][1]
    for l in getattr(m, 'geoms', [m]):
        lanes = max([int(t['lanes']) for t, x in q if t.get('lanes', '').isdigit() and x.distance(l) < .1] or [0]); w = max(W[h], lanes * 3.4 + 1) * K
        if l.length < 24 or any(r.intersects(l) for r in routes): dam(l, w); continue
        n = max(3, math.ceil(l.length / 8)); s = np.linspace(0, l.length, n + 1); P = [l.interpolate(v) for v in s]
        g = np.array([game(p.x, p.y) for p in P]); a, b = max(g[0], raw(P[0].x, P[0].y)), max(g[-1], raw(P[-1].x, P[-1].y)); base = a + (b - a) * s / l.length
        r = min(60, l.length / 2.5); k = lambda v: np.clip(v / r, 0, 1) ** 2 * (3 - 2 * np.clip(v / r, 0, 1))
        y = base + (g[0] - a) * (1 - k(s)) + (g[-1] - b) * (1 - k(l.length - s)); gap = (y - g).max()
        if gap < 4: dam(l, w); continue
        bridges.append([name, R(w), [R(v) for p, yy in zip(P, y) for v in (p.x, p.y, yy)]]); cut += [[[round(c / K, 2) for c in p] for p in x.coords] for _, x in q if x.distance(l) < .1]
# Pomiar nie zna mostów: pod niskimi i pod tymi na trasach teren idzie prosto od przyczółka do przyczółka
Y, X = np.mgrid[0:G.shape[0], 0:G.shape[1]]
def nodes(shape): # indeksy węzłów siatki wewnątrz kształtu
    x0, z0, x1, z1 = shape.bounds; i = np.arange(int(x0 // 20) - tx, int(x1 // 20) - tx + 2); j = np.arange(int(z0 // 20) - tz, int(z1 // 20) - tz + 2); I, J = np.meshgrid(i, j); m = shapely.contains_xy(shape, (I + tx) * 20., (J + tz) * 20.); return I[m], J[m]
for l, w, a, b in dams:
    I, J = nodes(l.buffer(w / 2 + 15)); t = np.array([l.project(Point((i + tx) * 20, (j + tz) * 20), normalized=True) for i, j in zip(I, J)])
    if len(t): G[J, I] = a + (b - a) * t
for r in routes:
    I, J = nodes(r)
    for _ in range(4): G[J, I] = sum(k * G[J + e, I + f] for e, f, k in ((0, 0, .4), (1, 0, .1), (-1, 0, .1), (0, 1, .1), (0, -1, .1), (1, 1, .05), (1, -1, .05), (-1, 1, .05), (-1, -1, .05)))
q = np.round(G * 50).astype(np.int32); open(OUT + '/miasto/teren.bin', 'wb').write(gzip.compress(np.concatenate([np.array([tx, tz, *G.shape[::-1]], '<i2'), np.diff(q, axis=1, prepend=0).astype('<i2').ravel()]).tobytes(), 9))
# Skocznie: proste, szerokie i dość płaskie ulice, co najmniej 500 m od siebie, a w centrum 250 m
roads = pickle.load(open(os.environ['PAMIEC'], 'rb'))[4]; cand = []
for h, w, c, l, nm in roads:
    if w < 7 or h in ('motorway', 'trunk') or not nm: continue
    C = np.asarray(l.coords) * K
    for p, q in zip(C, C[1:]):
        D = math.dist(p, q)
        if D < 110 or not inside(*p) or not inside(*q): continue
        o = p + (q - p) * .35; e = p + (q - p) * min(.95, .35 + 70 / D)
        if abs(game(*e) - game(*o)) / math.dist(o, e) < .035 and not any(r.intersects(Point(*o)) for r in routes): cand.append((math.hypot(*o), o, math.atan2(q[1] - p[1], q[0] - p[0]), w * K))
cand.sort(key=lambda v: v[0]); ramps = []
for r, o, a, w in cand:
    if all(math.dist(o, v[:2]) > (500 if r < 3500 else 1000) for v in ramps):
        s = w / 4; ramps.append([R(o[0] - math.sin(a) * s), R(o[1] + math.cos(a) * s), round(a, 3)])
json.dump({'steps': steps, 'bridges': bridges, 'ramps': ramps}, open(OUT + '/miasto/obiekty.json', 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':')); json.dump(cut, open(os.path.dirname(os.environ['PAMIEC']) + '/cut.json', 'w'))
print('schody', len(steps), 'mosty', len(bridges), 'skocznie', len(ramps), os.path.getsize(OUT + '/miasto/obiekty.json') // 1024, 'kB')
for n, w, p in sorted(bridges, key=lambda b: -len(b[2]))[:14]: g = np.array([game(x, z) for x, z in zip(p[::3], p[1::3])]); print(n or '?', w, 'dł.', len(p) // 3 * 8, 'prześwit', round((np.array(p[2::3]) - g).max(), 1))
