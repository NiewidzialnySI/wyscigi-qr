"""Zaparkowane auta tam, gdzie wolno: prawdziwe parkingi z OpenStreetMap (ODbL) i postój przy ulicy według art. 46-49 Prawa o ruchu drogowym -> miasto/parkingi.json.
Przy ulicy: 10 m od skrzyżowania i od przejścia, 15 m od przystanku, 10 m od torów i przejazdu, nigdy na moście, drodze rowerowej, trawniku, w bramie ani wjeździe.
Użycie: PAMIEC=zbiór.pickle python tools/parkingi.py PARKINGI.json KATALOG_PROJEKTU"""
import collections, json, math, os, pickle, re, sys
import numpy as np
from shapely import prepare
from shapely.affinity import rotate, translate
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union
from shapely.strtree import STRtree
import szczegoly as sz
SRC, OUT = sys.argv[1:3]; K, T = 2, 1000; rnd = np.random.default_rng(5)
xy = lambda p: ((p['lon'] - sz.LO) * sz.MX * K, -(p['lat'] - sz.LA) * 110950 * K); two = lambda g: [(x * K, y * K) for x, y, *_ in g.coords]
E = json.load(open(SRC, encoding='utf8'))['elements']; W, G, F, BU, RO, RA, TR, ZE, *_ = pickle.load(open(os.environ['PAMIEC'], 'rb'))
poly = lambda gs: [Polygon(two(q.exterior)) for g in gs for q in getattr(g, 'geoms', [g]) if q.geom_type == 'Polygon']
B = poly(g for g, t in BU if t.get('building') not in ('roof', 'construction', 'no', 'ruins')); bt = STRtree(B); wt_ = poly(W); wt = STRtree(wt_)
roads = [(h, w * K, LineString(two(l)), nm) for h, w, c, l, nm in RO if l.length > 1]; rt = STRtree([r[2] for r in roads]); rails = [LineString(two(r[1])) for r in RA]; rl = STRtree(rails)
meble = json.load(open(OUT + '/miasto/meble.json', encoding='utf8')); stops = [Point(p[:2]) for t in meble.values() for k in ('stop', 'zig') for p in t.get(k, [])]; st = STRtree(stops)
cyc = [LineString(np.cumsum(np.array(l, float).reshape(-1, 2), 0) / 5 + [int(v) * T for v in k.split('_')]) for k, t in meble.items() for l in t.get('cycle', []) if len(l) > 3]; ct = STRtree(cyc)
fen = [LineString(np.cumsum(np.array(l[1:], float).reshape(-1, 2), 0) / 5 + [int(v) * T for v in k.split('_')]) for k, t in meble.items() for l in t.get('fence', []) if len(l) > 4]; ft = STRtree(fen)
cross = [Point(xy(e)) for e in E if e['type'] == 'node'] + [Point(p[0] * K, p[1] * K) for p in ZE]; xt = STRtree(cross); tr_ = [Point(p[0] * K, p[1] * K) for p in TR]; tt = STRtree(tr_)
br = [LineString([(p[i], p[i + 1]) for i in range(0, len(p) - 1, 3)]) for _, w, p in json.load(open(OUT + '/miasto/obiekty.json', encoding='utf8'))['bridges'] if len(p) > 5]; brt = STRtree(br)
tiles = set(re.findall(r'"(-?\d+_-?\d+)"', open(OUT + '/js/miasto-dane.js', encoding='utf8').read())); out = collections.defaultdict(list); n = collections.Counter(); placed = {}
near = lambda tree, items, p, r: tree.query(p, predicate='dwithin', distance=r).size > 0
L, D = 9.6, 4.0  # obrys auta z zapasem
def shape(x, z, a): c, s = math.cos(a), math.sin(a); return Polygon([(x + c * u - s * v, z + s * u + c * v) for u, v in ((-L / 2, -D / 2), (L / 2, -D / 2), (L / 2, D / 2), (-L / 2, D / 2))])
def put(x, z, a, kind, lane):
    """lane: ile auto może wystawać na jezdnię dróg publicznych"""
    q = shape(x, z, a); key = f'{math.floor(x / T)}_{math.floor(z / T)}'; c = (round(x / 12), round(z / 12))
    if key not in tiles or near(bt, B, q, .7) or any(near(t, i, q, r) for t, i, r in ((ft, fen, .3), (tt, tr_, .8), (rl, rails, 4), (ct, cyc, 2.4), (wt, wt_, 1), (brt, br, 9))): n['odrzucone'] += 1; return
    if any(roads[i][2].distance(q) < roads[i][1] / 2 - lane for i in rt.query(box(*(np.array(q.bounds) + [-15, -15, 15, 15]))) if roads[i][0] not in ('service', 'footway', 'path', 'pedestrian', 'steps', 'cycleway')): n['jezdnia'] += 1; return
    for i in (-1, 0, 1):
        for j in (-1, 0, 1):
            if any(q.intersects(o) for o in placed.get((c[0] + i, c[1] + j), ())): return
    placed.setdefault(c, []).append(q); out[key].append([round(x, 1), round(z, 1), round(a, 2), round(float(rnd.random()), 3)]); n[kind] += 1
import time; t0 = time.time(); print('dane', flush=True)
# 1. Prawdziwe parkingi
P = [(Polygon([xy(p) for p in e['geometry']]), e['tags']) for e in E if e['type'] == 'way' and e['tags'].get('amenity') and len(e.get('geometry', [])) > 3]; spaces = [p for p, t in P if t['amenity'] == 'parking_space']; sp = STRtree(spaces)
ais = [LineString([xy(p) for p in e['geometry']]) for e in E if e['type'] == 'way' and e['tags'].get('highway') == 'service'] + [r[2] for r in roads if r[0] == 'service']; at = STRtree(ais)
for p in spaces:
    if not p.is_valid or p.area < 25: continue
    r = p.minimum_rotated_rectangle.exterior.coords; e = max(((r[0], r[1]), (r[1], r[2])), key=lambda v: math.dist(*v)); a = math.atan2(e[1][1] - e[0][1], e[1][0] - e[0][0])
    if math.dist(*e) < 24 and rnd.random() < .62: put(p.centroid.x, p.centroid.y, a, 'miejsca', 9)
for p, t in P:
    if t['amenity'] != 'parking' or t.get('parking') in ('underground', 'multi-storey', 'rooftop', 'sheds', 'carports', 'garage_boxes') or t.get('access') == 'no' or not p.is_valid or p.area < 60: continue
    if any(spaces[i].centroid.within(p) for i in sp.query(p)): continue
    r = list(p.minimum_rotated_rectangle.exterior.coords); s1, s2 = math.dist(r[0], r[1]), math.dist(r[1], r[2]); (u, v, long_, wide) = (r[0], r[1], s1, s2) if s1 > s2 else (r[1], r[2], s2, s1); a = math.atan2(v[1] - u[1], v[0] - u[0]); c, s = math.cos(a), math.sin(a); o = p.minimum_rotated_rectangle.centroid; prepare(p)
    fill = .62 if p.area < 6000 else .4
    par = t.get('orientation') == 'parallel' or wide < 8.2
    if par: rows = [(0, L + 1.6, 0)]
    elif wide < 19: rows = [(0, 5, 1)]
    else: rows = [(q, 5, 1) for base in np.arange(-wide / 2, wide / 2 - 9, 33) for q in (base + 5.4, base + 27.6) if q < wide / 2 - 4]
    for q, step, turn in rows:
        for d in np.arange(-long_ / 2 + (step / 2 if turn else L / 2), long_ / 2 - (2 if turn else 4), step):
            x, z = o.x + c * d - s * q, o.y + s * d + c * q
            if rnd.random() > fill or not p.contains(shape(x, z, a + turn * math.pi / 2).buffer(-.7)) or (turn and wide > 19 and near(at, ais, Point(x, z), 3.4)): continue
            put(x, z, a + turn * math.pi / 2, 'parkingi', 1.5 if t.get('parking') in ('street_side', 'lane') else .3)
print('parkingi', round(time.time() - t0), 's', dict(n), flush=True)
# 2. Postój kołami jednej strony na chodniku (art. 47): tylko spokojne ulice, tak żeby auta w ruchu mogły przejechać
ends = collections.Counter(); pub = [r for r in roads if r[0] not in ('footway', 'path', 'pedestrian', 'steps', 'cycleway')]; pt = STRtree([r[2] for r in pub])
for h, w, l, nm in pub:
    if h not in ('residential', 'living_street', 'unclassified', 'tertiary') or not nm or w < 10 or w > 14 or l.length < 60: continue
    side = 1; d = 24 + rnd.random() * 8
    while d < l.length - 24:
        d += L + 1.8 + (0 if rnd.random() < .55 else rnd.random() * 40)
        if d > l.length - 24 or rnd.random() > .55: continue
        m, m2 = l.interpolate(d - 1), l.interpolate(d + 1); a = math.atan2(m2.y - m.y, m2.x - m.x); q = w / 2 + .9; x, z = (m.x + m2.x) / 2 - math.sin(a) * q * side, (m.y + m2.y) / 2 + math.cos(a) * q * side; c = Point(x, z)
        if near(xt, cross, c, 20 + L / 2) or near(st, stops, c, 30 + L / 2) or near(rl, rails, c, 20): n['przepisy'] += 1; continue
        if any(pub[i][2] is not l and pub[i][2].distance(c) < (20 if pub[i][0] != 'service' else 8) + L / 2 and pub[i][2].distance(Point(m)) < 40 for i in pt.query(box(c.x - 26, c.y - 26, c.x + 26, c.y + 26)) if pub[i][3] != nm or abs(math.sin(math.atan2(pub[i][2].coords[-1][1] - pub[i][2].coords[0][1], pub[i][2].coords[-1][0] - pub[i][2].coords[0][0]) - a)) > .5): n['przepisy'] += 1; continue
        put(x, z, a, 'ulice', 4.2)
json.dump(out, open(OUT + '/miasto/parkingi.json', 'w'), separators=(',', ':')); print(dict(n), sum(map(len, out.values())), 'aut,', os.path.getsize(OUT + '/miasto/parkingi.json') // 1000, 'kB')
