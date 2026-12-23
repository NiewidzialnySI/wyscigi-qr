"""Obiekty przy ulicach z OpenStreetMap (ODbL): wiaty, ławki, kosze, słupki, szlabany, progi, płoty, pomniki, kominy -> miasto/meble.json (jednostki gry, podział na kafle).
Użycie: PAMIEC=zbiór.pickle python tools/meble.py OBIEKTY.json KATALOG_OSM KATALOG_PROJEKTU"""
import collections, glob, json, math, os, pickle, re, sys
from shapely import prepare
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union
from shapely.strtree import STRtree
import szczegoly as sz
SRC, OSM, OUT = sys.argv[1:4]; K = 2; T = 1000
xy = lambda p: ((p['lon'] - sz.LO) * sz.MX * K, -(p['lat'] - sz.LA) * 110950 * K); R = lambda v: round(float(v), 1)
E = json.load(open(SRC, encoding='utf8'))['elements']; P = pickle.load(open(os.environ['PAMIEC'], 'rb')); two = lambda g: [(x * K, y * K) for x, y, *_ in g.coords]
B = [Polygon(two(q.exterior)) for g, t in P[3] for q in getattr(g, 'geoms', [g]) if q.geom_type == 'Polygon' and t.get('building') not in ('roof', 'construction', 'no', 'ruins')]; bt = STRtree(B)
roads = [(w * K, LineString(two(l))) for h, w, c, l, nm in P[4] if w > 2.5]; rt = STRtree([l for _, l in roads])
tiles = set(re.findall(r'"(-?\d+_-?\d+)"', open(OUT + '/js/miasto-dane.js', encoding='utf8').read())); out = collections.defaultdict(lambda: collections.defaultdict(list)); count = collections.Counter()
def put(k, v, x, z):
    key = f'{math.floor(x / T)}_{math.floor(z / T)}'
    if key in tiles: out[key][k].append(v); count[k] += 1
def road(p, r=80, least=0):
    c = [(roads[i][1].distance(p), i) for i in rt.query(p.buffer(r)) if roads[i][0] > least]; return min(c) if c else (r, None)
def turn(l, p): s = l.project(p); a, b = l.interpolate(max(0, s - 1)), l.interpolate(min(l.length, s + 1)); return math.atan2(b.y - a.y, b.x - a.x)
inside = lambda p, e=0: any(B[i].distance(p) <= e for i in bt.query(p.buffer(e + .1)))
def aside(p, gap, reach=80, least=8):
    """Odsuwa punkt poza jezdnię; zwraca (x, z, kierunek do ulicy) albo None."""
    x, z = p.x, p.y; d, i = road(p, reach, least)
    if i is None: return x, z, 0
    w, l = roads[i]; m = l.interpolate(l.project(p)); g = math.atan2(m.y - z, m.x - x) if d > .3 else turn(l, p) - math.pi / 2; k = w / 2 + gap
    if d < k: x, z = m.x - math.cos(g) * k, m.y - math.sin(g) * k
    q = Point(x, z)
    if any(roads[j][1].distance(q) < roads[j][0] / 2 + min(gap, 1) - .1 for j in rt.query(q.buffer(30))) or inside(q, .8): return None
    return x, z, g
def num(t, k, d):
    m = re.match(r'[\d.]+', t.get(k, '')); return float(m[0]) if m else d
stops, lines = [], []
E.sort(key=lambda e: e['tags'].get('highway') != 'bus_stop')
for e in E:
    t = e['tags']; g = [xy(p) for p in e.get('geometry') or [] if p]; ring = Polygon(g) if len(g) > 3 and g[0] == g[-1] else None; a, h, b, m = (t.get(k) for k in ('amenity', 'highway', 'barrier', 'man_made'))
    if e['type'] == 'way' and b in ('fence', 'wall', 'hedge', 'guard_rail', 'retaining_wall') and len(g) > 1:
        f = t.get('fence_type', ''); lines.append((2 if b == 'hedge' else 3 if b in ('wall', 'retaining_wall') or f == 'concrete' else 4 if b == 'guard_rail' else 1 if f in ('metal', 'metal_bars', 'railing', 'bars', 'wood', 'pole') else 0, LineString(g)))
    if e['type'] == 'node': p = Point(xy(e))
    elif ring is not None: p = ring.centroid
    elif g and not b: p = LineString(g).centroid
    else: continue
    x, z = p.x, p.y; r = math.sqrt(ring.area / math.pi) if ring is not None else 0
    if h == 'bus_stop' or (a == 'shelter' and t.get('shelter_type') == 'public_transport'):
        if t.get('public_transport') == 'stop_position' or any(math.dist(s, (x, z)) < (12 if h else 30) for s in stops): continue
        q = aside(p, 4.4); stops.append((x, z)); d, i = road(p, 60, 8)
        if not q or i is None: continue
        if t.get('shelter') == 'yes' or a == 'shelter': put('stop', [R(q[0]), R(q[1]), round(q[2], 2), re.sub(r' \[.*', '', t.get('name', 'Przystanek'))[:26]], *q[:2])
        w, l = roads[i]; n = l.interpolate(l.project(p)); s = math.atan2(z - n.y, x - n.x); put('zig', [R(n.x + math.cos(s) * (w / 2 - 1.6)), R(n.y + math.sin(s) * (w / 2 - 1.6)), round(s, 2)], x, z)
    elif a in ('bench', 'waste_basket', 'bicycle_parking', 'recycling', 'bicycle_rental', 'charging_station', 'vending_machine', 'post_box', 'clock') or t.get('advertising') in ('billboard', 'column') or b == 'bollard':
        k = {'bench': 'bench', 'waste_basket': 'bin', 'bicycle_parking': 'rack', 'recycling': 'bells', 'bicycle_rental': 'bikes', 'charging_station': 'charger', 'vending_machine': 'vend', 'post_box': 'post', 'clock': 'clock'}.get(a) or ('bollard' if b == 'bollard' else 'board' if t['advertising'] == 'billboard' else 'column')
        if inside(p) or (k == 'clock' and t.get('support', 'pole') != 'pole') or (k == 'vend' and t.get('vending') in ('parking_tickets', 'public_transport_tickets') and False): continue
        if k == 'bollard':
            i = road(p, 30)[1]; put(k, [R(x), R(z), round(turn(roads[i][1], p), 2) if i is not None else 0], x, z); continue
        q = aside(p, {'board': 6, 'bells': 3, 'column': 2.5}.get(k, 1.6), 60, 5)
        if not q: continue
        v = [R(q[0]), R(q[1]), round(math.radians(num(t, 'direction', 0) - 90), 2) if 'direction' in t and k == 'bench' and t['direction'].isdigit() else round(q[2], 2)]
        if k in ('rack', 'bikes'): v.append(int(max(2, min(8, num(t, 'capacity', 8) / 2))))
        put(k, v, *q[:2])
    elif b == 'lift_gate' or t.get('traffic_calming') in ('bump', 'hump', 'table', 'cushion', 'yes') and e['type'] == 'node':
        d, i = road(p, 6)
        if i is not None: put('gate' if b else 'bump', [R(x), R(z), round(turn(roads[i][1], p), 2), R(roads[i][0])] + ([] if b else [int(t['traffic_calming'] in ('hump', 'table'))]), x, z)
    elif (t.get('historic') in ('memorial', 'monument', 'wayside_cross', 'wayside_shrine') or (t.get('tourism') == 'artwork' and t.get('artwork_type') in ('statue', 'sculpture', None))) and t.get('memorial') not in ('plaque', 'blue_plaque', 'stolperstein', 'bench') and not ('building' in t):
        q = aside(p, 2, 40)
        if q: put('memo', [R(q[0]), R(q[1]), round(q[2], 2), 1 if t['historic'] in ('wayside_cross',) else 2 if t['historic'] == 'wayside_shrine' else 0 if t.get('memorial') in ('statue', 'bust') or t['historic'] == 'monument' else 3] if 'historic' in t else [R(q[0]), R(q[1]), round(q[2], 2), 0], *q[:2])
    elif a == 'fountain' and not inside(p): put('fountain', [R(x), R(z), R(max(3, min(16, r or 4)))], x, z)
    elif m in ('chimney', 'storage_tank', 'silo', 'water_tower', 'mast', 'flagpole'):
        H = {'chimney': 45, 'storage_tank': 10, 'silo': 14, 'water_tower': 35, 'mast': 28, 'flagpole': 9}[m]; rr = {'chimney': 4, 'storage_tank': 9, 'silo': 5, 'water_tower': 8, 'mast': .7, 'flagpole': .2}[m]
        put('tall', [R(x), R(z), ('chimney', 'storage_tank', 'silo', 'water_tower', 'mast', 'flagpole').index(m), R(min(170, num(t, 'height', H)) * K), R(r or rr)], x, z)
def split(k, l, extra=None, least=0):
    """Linia bez jezdni i budynków, pocięta na kafle, zapis różnicowy w dm od rogu kafla."""
    cut = [roads[i][1].buffer(roads[i][0] / 2 + .6, cap_style='flat') for i in rt.query(l.buffer(18)) if roads[i][0] > least * 2 - 3 or not least]; cut += [B[i].buffer(-.4) for i in bt.query(l)]
    if cut: l = l.difference(unary_union(cut))
    x0, z0, x1, z1 = l.bounds if not l.is_empty else (0, 0, -1, -1)
    for i in range(math.floor(x0 / T), math.floor(x1 / T) + 1):
        for j in range(math.floor(z0 / T), math.floor(z1 / T) + 1):
            if f'{i}_{j}' not in tiles: continue
            g = l.intersection(box(i * T, j * T, i * T + T, j * T + T))
            for q in getattr(g, 'geoms', [g]):
                if q.geom_type != 'LineString' or q.length < 2: continue
                c = [(round((x - i * T) * 5), round((z - j * T) * 5)) for x, z in q.simplify(.35).coords]; d = [*c[0]] + [v for a, b in zip(c, c[1:]) for v in (b[0] - a[0], b[1] - a[1])]
                out[f'{i}_{j}'][k].append([extra, *d] if extra is not None else d); count[k] += 1; count[k + ' m'] += round(q.length / 2)
for f, l in lines: split('fence', l, f)
# Drogi wewnętrzne (firmy, parkingi) osobno, żeby w grze nie zlewały się z placami i ze sobą
for h, w, c, l, nm in P[4]:
    if h == 'service' and not c and l.length > 6: split('serv', LineString(two(l)), None, 6)
seen = set()
for f in glob.glob(OSM + '/c*.json'):
    for e in json.load(open(f, encoding='utf8')).get('elements', []):
        t = e.get('tags', {})
        if e['type'] == 'way' and t.get('highway') == 'cycleway' and e['id'] not in seen and t.get('tunnel') != 'yes' and t.get('bridge', 'no') == 'no':
            seen.add(e['id']); g = [xy(p) for p in e.get('geometry') or [] if p]
            if len(g) > 1: split('cycle', LineString(g))
json.dump(out, open(OUT + '/miasto/meble.json', 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':')); print(dict(count), os.path.getsize(OUT + '/miasto/meble.json') // 1024, 'kB')
