"""Cmentarze, place zabaw, boiska, działki, garaże i podwórka -> miasto/podworka.json (podział na kafle, jednostki gry).
Obrysy cmentarzy, placów zabaw, boisk, działek i garaży pochodzą z OpenStreetMap (ODbL). Rozstaw grobów oraz wyposażenie podwórek i ogrodów są umowne: rozłożone w wolnych miejscach między budynkami, drogami i prawdziwymi drzewami.
Użycie: PAMIEC=zbiór.pickle python tools/podworka.py CMENTARZE.json PODWORKA.json KATALOG_PROJEKTU"""
import collections, json, math, os, pickle, random, re, struct, sys, time
import numpy as np, shapely
from shapely import make_valid
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union
from shapely.strtree import STRtree
import szczegoly as sz
CM, PO, OUT = sys.argv[1:4]; T = 1000; t0 = time.time(); say = lambda *a: print(round(time.time() - t0), 's', *a, flush=True)
xy = lambda p: ((p['lon'] - sz.LO) * sz.MX * 2, -(p['lat'] - sz.LA) * 110950 * 2); two = lambda g: [(x * 2, y * 2) for x, y, *_ in g.coords]
load = lambda f: json.load(open(f, encoding='utf8'))['elements']; tiles = set(re.findall(r'"(-?\d+_-?\d+)"', open(OUT + '/js/miasto-dane.js', encoding='utf8').read()))
M = pickle.load(open(os.environ['PAMIEC'], 'rb')); polys = lambda G: [Polygon(two(q.exterior), [two(i) for i in q.interiors]) for g in G for q in getattr(g, 'geoms', [g]) if q.geom_type == 'Polygon']
BT = [(Polygon(two(q.exterior)), t) for g, t in M[3] for q in getattr(g, 'geoms', [g]) if q.geom_type == 'Polygon']; B = [b for b, _ in BT]; bt = STRtree(B)
RD = [(h, w * 2, LineString(two(l))) for h, w, c, l, _ in M[4] if l.length > .5]; RP = shapely.buffer(np.array([l for *_, l in RD]), np.array([w / 2 + .6 for _, w, _ in RD]), cap_style='flat'); rt = STRtree(RP)
CAR = [i for i, (h, w, l) in enumerate(RD) if h not in ('footway', 'path', 'steps', 'cycleway', 'pedestrian')]; ct = STRtree([RD[i][2] for i in CAR]); water = polys(M[0]); wt = STRtree(water); green = polys(M[1]); gt = STRtree(green)
rail = STRtree([LineString(two(l)) for l in M[5] if getattr(l, 'geom_type', '') == 'LineString'] or [Point(9e9, 0)])
b = open(OUT + '/miasto/drzewa.bin', 'rb').read(); n = struct.unpack_from('<I', b)[0]; at = 4 + n * 8; TR = []
for i in range(n):
    a, c, k = struct.unpack_from('<hhI', b, 4 + i * 8); r = np.frombuffer(b, [('x', '<u2'), ('z', '<u2'), ('h', 'u1'), ('c', 'u1')], k, at); at += k * 6; TR.append(np.c_[r['x'] / 60 + a * T, r['z'] / 60 + c * T])
tt = STRtree(shapely.points(np.concatenate(TR))); PL = [Polygon([(v[i] / 5 + int(k.split('_')[0]) * T, v[i + 1] / 5 + int(k.split('_')[1]) * T) for i in range(0, len(v), 2)]) for k, l in json.load(open(OUT + '/miasto/place.json')).items() for v, *_ in l]; pt = STRtree(PL); say('wczytane', len(B), 'budynków')
out = collections.defaultdict(lambda: collections.defaultdict(list)); count = collections.Counter(); taken = {}
def put(k, x, z, a, *v):
    key = f'{math.floor(x / T)}_{math.floor(z / T)}'
    if key in tiles: out[key][k].append([round(x, 1), round(z, 1), round(a, 2), *v]); count[k] += 1
def parts(g): return [q for q in getattr(g, 'geoms', [g]) if q.geom_type == 'Polygon' and not q.is_empty]
def surf(kind, g, least=10):
    for u in parts(g):
        a, b, c, d = u.bounds
        for i in range(math.floor(a / T), math.floor(c / T) + 1):
            for j in range(math.floor(b / T), math.floor(d / T) + 1):
                if f'{i}_{j}' not in tiles: continue
                for q in parts(u.intersection(box(i * T, j * T, i * T + T, j * T + T))):
                    q = q.simplify(.4)
                    if q.area > least: out[f'{i}_{j}']['pow'].append([kind, *[[round((v - o) * 5) for x, y in r.coords[:-1] for v, o in ((x, i * T), (y, j * T))] for r in [q.exterior, *(h for h in q.interiors if Polygon(h).area > 12)]]]); count[f'pow{kind}'] += 1
def cut(g, *idx):
    """Odejmuje od obrysu to, co leży na nim: (drzewo, kształty, odstęp)."""
    for t, G, e in idx:
        i = t.query(g, predicate='intersects')
        if len(i): g = g.difference(unary_union([G[k] if not e else G[k].buffer(e, join_style=2) for k in i]))
    return g
def free(x, z, r, tree=True):
    """Czy koło o promieniu r jest puste; zajmuje je, jeśli tak."""
    p = Point(x, z); c = (int(x // 12), int(z // 12))
    if any(math.hypot(x - u, z - v) < r + s for i in (-1, 0, 1) for j in (-1, 0, 1) for u, v, s in taken.get((c[0] + i, c[1] + j), ())): return False
    for t in (bt, rt, wt, pt, rail):
        if len(t.query(p, predicate='dwithin', distance=r + (4 if t is rail else 0))): return False
    if tree and len(tt.query(p, predicate='dwithin', distance=r + .5)): return False
    taken.setdefault(c, []).append((x, z, r)); return True
def axis(g): c = list(g.minimum_rotated_rectangle.exterior.coords); a, b = sorted([(math.dist(c[i], c[i + 1]), math.atan2(c[i + 1][1] - c[i][1], c[i + 1][0] - c[i][0])) for i in (0, 1)])[::-1]; return a[1], a[0], b[0]
ring = lambda e: (lambda g: make_valid(Polygon(g)) if len(g) > 3 and g[0] == g[-1] else None)([xy(p) for p in e.get('geometry') or [] if p])
# ---------- cmentarze ----------
STEP, ROW = 3.2, 6.6; seen = []; fences = STRtree([LineString([(0, 0), (1, 0)])])
C = load(CM); graves = 0
def one(e): t = e['tags']; return e['type'] != 'node' and (t.get('landuse') == 'cemetery' or t.get('amenity') == 'grave_yard')
R = [(e, g) for e in C if one(e) for g in ([ring(e)] if e['type'] == 'way' else [make_valid(Polygon([xy(p) for p in m['geometry']])) for m in e.get('members', []) if m['role'] == 'outer' and len(m.get('geometry', [])) > 3]) if g is not None and g.area > 60]
for e, g in sorted(R, key=lambda v: -v[1].area):
    if any(g.intersection(s).area > g.area * .5 for s in seen): continue
    seen.append(g); nm = (e['tags'].get('name') or '').lower(); war = any(k in nm for k in ('bohater', 'żołnierz', 'smuka', 'pamięci')); old = not war and ('stary' in nm or 'ewangelick' in nm or 'rodowy' in nm or not nm) and g.area < 40000; rnd = random.Random(int(g.area)); a, L, D = axis(g); ca, sa = math.cos(a), math.sin(a); x0, z0 = g.centroid.x, g.centroid.y
    if not old: surf(0, g)
    f = cut(g.buffer(-2.5), (rt, RP, .8), (bt, B, 2.5)); cx = None
    for _ in range(60): # duży krzyż na wolnym miejscu blisko środka
        q = Point(x0 + rnd.gauss(0, 20), z0 + rnd.gauss(0, 20))
        if f.contains(q) and free(q.x, q.y, 3): put('krzyz', q.x, q.y, a + math.pi / 2); cx = q; f = f.difference(q.buffer(7)); break
    if f.is_empty: continue
    row, step = (9, 4.6) if war else (8, 5) if old else (ROW, STEP); us = np.arange(-L / 2, L / 2, step); vs = np.arange(-D / 2, D / 2, row)
    for r, v in enumerate(vs):
        if not old and r % 9 == 8: continue # przejście poprzeczne
        x, z = x0 + ca * us - sa * v, z0 + sa * us + ca * v; p = shapely.points(x, z); shapely.prepare(f); ok = shapely.contains(f, p); ok[(np.arange(len(us)) % 16 == 15)] = False
        if ok.any(): j = np.nonzero(ok)[0]; bad = np.unique(tt.query(p[j], predicate='dwithin', distance=1.7)[0]); ok[j[bad]] = False
        if old: ok &= np.array([rnd.random() < .3 for _ in us])
        i = 0
        while i < len(us):
            if not ok[i]: i += 1; continue
            k = i
            while k + 1 < len(us) and ok[k + 1] and math.floor(x[k + 1] / T) == math.floor(x[i] / T) and math.floor(z[k + 1] / T) == math.floor(z[i] / T): k += 1
            key = f'{math.floor(x[i] / T)}_{math.floor(z[i] / T)}'
            if key in tiles: out[key]['gr'].append([1 if war else 2 if old else 0, round(x[i], 1), round(z[i], 1), round(x[k], 1), round(z[k], 1), k - i + 1]); graves += k - i + 1
            i = k + 1
    if old or g.area < 1500 or e['tags'].get('barrier'): continue
    # mur z przerwami na drogi i brama tam, gdzie wchodzi najszersza
    e2 = LineString(g.exterior.coords) if g.geom_type == 'Polygon' else None
    if e2 is None: continue
    for i in rt.query(e2, predicate='intersects'):
        h, w, l = RD[i]; q = e2.intersection(l); q = q if q.geom_type == 'Point' else q.geoms[0] if q.geom_type == 'MultiPoint' else None
        if q is not None and w > 3: s = e2.project(q); m = e2.interpolate(min(e2.length, s + 1)); put('brama', q.x, q.y, math.atan2(m.y - q.y, m.x - q.x), round(w + 1.4, 1))
    cutr = [RP[i].buffer(1) for i in rt.query(e2)] + [B[i] for i in bt.query(e2)]; w = e2.difference(unary_union(cutr)) if cutr else e2
    for i in {math.floor(p[0] / T) for p in e2.coords}:
        for j in {math.floor(p[1] / T) for p in e2.coords}:
            if f'{i}_{j}' not in tiles: continue
            u = w.intersection(box(i * T, j * T, i * T + T, j * T + T))
            for q in getattr(u, 'geoms', [u]):
                if q.geom_type != 'LineString' or q.length < 2: continue
                c = [(round((x - i * T) * 5), round((z - j * T) * 5)) for x, z in q.simplify(.35).coords]; out[f'{i}_{j}']['mur'].append([3, *c[0]] + [v for a, b in zip(c, c[1:]) for v in (b[0] - a[0], b[1] - a[1])]); count['mur m'] += round(q.length / 2)
say('cmentarze', len(seen), 'groby', graves)
# ---------- place zabaw, boiska, działki, garaże, śmietniki ----------
E = load(PO); homes = []; plots = [(p.buffer(1)) for p in seen]
for e in E:
    t = e.get('tags', {}); g = ring(e) if e['type'] == 'way' else None; le, lu = t.get('leisure'), t.get('landuse'); rnd = random.Random(e['id'])
    if t.get('amenity') == 'waste_disposal':
        p = g.centroid if g is not None else Point(xy(e)) if e['type'] == 'node' else None
        if p is not None and free(p.x, p.y, 2.6, False): put('smietnik', p.x, p.y, rnd.choice((0, 1.57)) if g is None else axis(g)[0])
    if g is None or g.area < 40: continue
    if le == 'playground':
        s = t.get('surface', ''); surf(2 if s in ('rubber', 'tartan', 'acrylic') else 1, cut(g, (bt, B, 0), (rt, RP, 0))); a = axis(g)[0]; ca, sa = math.cos(a), math.sin(a); K = ['hustawka', 'zjezdzalnia', 'piaskownica', 'bujak', 'drabinki', 'lawka']; rnd.shuffle(K); K = ['hustawka', 'zjezdzalnia', 'piaskownica'] + K; todo = K[:max(2, min(9, int(g.area / 140)))]; x0, z0, x1, z1 = g.bounds; q = g.buffer(-3)
        for k in todo:
            for _ in range(14):
                x, z = rnd.uniform(x0, x1), rnd.uniform(z0, z1)
                if q.contains(Point(x, z)) and free(x, z, {'bujak': 1.6, 'lawka': 1.8}.get(k, 3.4)): put(k, x, z, a + rnd.choice((0, 1.571))); break
    elif le == 'pitch':
        sp, s = t.get('sport', ''), t.get('surface', ''); a, L, D = axis(g); kind = 4 if s in ('tartan', 'acrylic', 'rubber', 'plastic') or 'basket' in sp or 'tennis' in sp else 5 if s in ('asphalt', 'concrete', 'paving_stones') else 1 if s in ('sand', 'gravel', 'fine_gravel') or 'beachvolley' in sp or 'volleyball' in sp and not s else 3; surf(kind, cut(g, (bt, B, 0))); c = g.minimum_rotated_rectangle
        if g.area / c.area < .82 or D < 14: continue
        put('linie', c.centroid.x, c.centroid.y, a, round(L - 3, 1), round(D - 3, 1), 1 if 'basket' in sp else 2 if 'tennis' in sp or 'volley' in sp else 0)
        if 'tennis' not in sp and 'volley' not in sp:
            for f in (1, -1): put('kosz' if 'basket' in sp else 'bramka', c.centroid.x + math.cos(a) * f * (L / 2 - 2), c.centroid.y + math.sin(a) * f * (L / 2 - 2), a + (math.pi if f > 0 else 0), round(min(14.6, max(6, D * .22)), 1))
        plots.append(g)
    elif lu == 'garages': surf(6, cut(g, (bt, B, 0), (rt, RP, 0), (pt, PL, 0)))
    elif lu == 'allotments':
        a, L, D = axis(g); ca, sa = math.cos(a), math.sin(a); shapely.prepare(g); q = g.buffer(-3)
        for u in np.arange(-L / 2, L / 2, 30):
            for v in np.arange(-D / 2, D / 2, 44):
                for k, du, dv, r in ((rnd.choice(('grzadki', 'grzadki', 'grzadki2')), 0, -9, 4.4), (rnd.choice(('domek', 'szklarnia', 'domek')), 2, 8, 4.4), (rnd.choice(('stol', 'grzadki', 'basen', 'hustawka2')), -8, 1, 3)):
                    x, z = g.centroid.x + ca * (u + du) - sa * (v + dv), g.centroid.y + sa * (u + du) + ca * (v + dv)
                    if q.contains(Point(x, z)) and rnd.random() < .85 and free(x, z, r): put(k, x, z, a + rnd.choice((0, math.pi)))
        plots.append(g)
    elif lu == 'residential': homes.append(g)
say('obiekty', dict(count))
# ---------- podwórka kamienic: wszystko, co zostaje w kwartale ----------
zone = Point(200, -900).buffer(2600); near = [i for i in bt.query(zone, predicate='intersects')]
for i in range(-3, 4):
    for j in range(-4, 3):
        cell = box(i * T, j * T, i * T + T, j * T + T)
        if f'{i}_{j}' not in tiles or not cell.intersects(zone): continue
        blk = unary_union([B[k] for k in bt.query(cell)]).buffer(26, join_style=2).buffer(-26, join_style=2).intersection(cell) # tylko wnętrza i przerwy między domami
        g = cut(blk, (bt, B, 0), (rt, RP, 2.5), (gt, green, 0), (pt, PL, 0), (wt, water, 0))
        for u in parts(g.buffer(-.7).buffer(.7)):
            if u.area < 60: continue
            rnd = random.Random(int(u.area * 7)); surf(rnd.choice((7, 7, 5, 6)), u); s = u.buffer(-7)
            if s.area > 90: surf(8, s.buffer(2))
            x0, z0, x1, z1 = u.bounds; todo = min(12, 1 + int(u.area / 260)); K = ['trzepak', 'smietnik', 'sznury', 'lawka', 'rowery', 'komorka', 'kwietnik', 'drewno', 'kwietnik', 'stol']; rnd.shuffle(K); K = ['trzepak', 'smietnik'] * (u.area > 300) + K
            for k in (K * 2)[:todo]:
                r = {'komorka': 3.2, 'smietnik': 2.8, 'sznury': 3, 'trzepak': 2.2}.get(k, 1.5)
                for _ in range(16):
                    x, z = rnd.uniform(x0, x1), rnd.uniform(z0, z1)
                    if u.contains(Point(x, z)) and free(x, z, r):
                        m = B[bt.nearest(Point(x, z))].exterior; s = m.project(Point(x, z)); c, d = m.interpolate(max(0, s - .5)), m.interpolate(s + .5); put(k, x, z, math.atan2(d.y - c.y, d.x - c.x)); break
say('podwórka', count['trzepak'])
# ---------- bloki i domy poza śródmieściem ----------
ht = STRtree(homes); pl = STRtree(plots); bad = ('garage', 'garages', 'shed', 'industrial', 'warehouse', 'church', 'chapel', 'school', 'retail', 'commercial', 'office', 'roof', 'hospital', 'service', 'transformer_tower', 'kiosk', 'supermarket', 'public', 'greenhouse', 'construction', 'train_station', 'hangar', 'farm_auxiliary')
for i, (g, t) in enumerate(BT):
    A, k = g.area, t.get('building'); c = g.centroid
    if k in bad or A < 220 or f'{math.floor(c.x / T)}_{math.floor(c.y / T)}' not in tiles or c.within(zone): continue
    if not len(ht.query(c, predicate='intersects')) and k not in ('house', 'detached', 'apartments', 'semidetached_house', 'terrace', 'residential'): continue
    j = ct.query_nearest(c, max_distance=90, all_matches=False)
    if not len(j): continue
    rnd = random.Random(i); h, w, l = RD[CAR[j[0]]]; m = l.interpolate(l.project(c)); a = math.atan2(m.y - c.y, m.x - c.x); d = c.distance(m); ax, L, D = axis(g)
    if A > 1100 or k == 'apartments' or int(re.match(r'\d+', t.get('building:levels', '1') or '1')[0] if re.match(r'\d+', t.get('building:levels', '1') or '1') else 1) > 3: # blok: zaplecze od strony przeciwnej do ulicy
        s = 1 if math.cos(a - ax - math.pi / 2) < 0 else -1; nx, nz = -math.sin(ax) * s, math.cos(ax) * s
        for k2 in rnd.sample(['trzepak', 'lawka', 'kwietnik', 'lawka', 'sznury', 'kwietnik', 'smietnik', 'rowery'], min(6, 2 + int(L / 40))):
            for _ in range(6):
                u, v = rnd.uniform(-L / 2, L / 2), D / 2 + rnd.uniform(5, 26); x, z = c.x + math.cos(ax) * u + nx * v, c.y + math.sin(ax) * u + nz * v
                if free(x, z, 2.8 if k2 in ('smietnik', 'sznury') else 1.8): put(k2, x, z, ax); break
        continue
    # dom: podjazd do ulicy, taras i ogród z tyłu
    e = g.exterior.interpolate(g.exterior.project(m)); q = LineString([(e.x, e.y), (m.x, m.y)]); gap = q.length - w / 2
    if 4 < gap < 44 and sum(1 for b2 in bt.query(q, predicate='intersects')) <= 1:
        o = rnd.uniform(-3, 3); nx, nz = -(m.y - e.y) / q.length * o, (m.x - e.x) / q.length * o; surf(rnd.choice((7, 6, 9)), LineString([(e.x + nx, e.y + nz), (m.x + nx, m.y + nz)]).buffer(2.9, cap_style='flat').difference(RP[CAR[j[0]]].buffer(-.5)).difference(g))
    for k2 in rnd.sample(['trampolina', 'basen', 'szklarnia', 'grzadki', 'grzadki2', 'komorka', 'altana', 'hustawka2', 'stol', 'kwietnik', 'sznury', 'drewno', 'kwietnik'], 3):
        r = {'altana': 3.6, 'szklarnia': 3.6, 'basen': 3.4, 'trampolina': 3, 'komorka': 3, 'grzadki': 4, 'sznury': 3}.get(k2, 2)
        for _ in range(5):
            b2, v = a + math.pi + rnd.uniform(-.9, .9), max(L, D) / 2 + rnd.uniform(3, 15); x, z = c.x + math.cos(b2) * v, c.y + math.sin(b2) * v
            if not len(pl.query(Point(x, z), predicate='intersects')) and bt.nearest(Point(x, z)) == i and free(x, z, r): put(k2, x, z, ax + rnd.choice((0, 1.571))); break
json.dump(out, open(OUT + '/miasto/podworka.json', 'w'), separators=(',', ':')); say(dict(count), os.path.getsize(OUT + '/miasto/podworka.json') // 1000, 'kB')
