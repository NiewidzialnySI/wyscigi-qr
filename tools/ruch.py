"""Znaki drogowe, światła, tramwaje, pociągi i lotnisko -> miasto/znaki.json, miasto/ruch.json, miasto/lotnisko.json.
Dane: OpenStreetMap (ODbL), rozkład ZDMiKP (GTFS, CC0) i rozkład kolejowy PKP PLK, oba z mkuran.pl/gtfs.
Użycie: PAMIEC=zbiór.pickle [TYLKO_ZNAKI=1] python tools/ruch.py RUCH.json ULICE.json TRAMWAJE.zip POCIAGI.zip KATALOG_PROJEKTU  (uruchamiać po tools/obiekty.py)"""
import collections, csv, heapq, io, json, math, os, pickle, re, sys, zipfile
import numpy as np, shapely
from shapely.geometry import LineString, Point, Polygon
from shapely.prepared import prep
from shapely.strtree import STRtree
import szczegoly as sz
RUCH, ULICE, TRAM, KOLEJ, OUT = sys.argv[1:6]; K = 2
E = json.load(open(RUCH, encoding='utf8'))['elements']; U = json.load(open(ULICE, encoding='utf8'))['elements']
xz = lambda p: ((p['lon'] - sz.LO) * sz.MX * K, -(p['lat'] - sz.LA) * 110950 * K)
key = lambda p: (round(p[0], 1), round(p[1], 1))
R = lambda v: round(float(v), 1)
tiles = set(re.findall(r'"(-?\d+_-?\d+)"', open(OUT + '/js/miasto-dane.js', encoding='utf8').read()))
inside = lambda x, z: f'{math.floor(x / 1000)}_{math.floor(z / 1000)}' in tiles
tx, tz, G = sz.grid(OUT)
def game(x, z):
    u, v = min(max(x / 20 - tx, 0), G.shape[1] - 1.01), min(max(z / 20 - tz, 0), G.shape[0] - 1.01); i, j = int(u), int(v); f, g = u - i, v - j; a, b, c, e = G[j, i], G[j, i + 1], G[j + 1, i], G[j + 1, i + 1]
    return float(a + (b - a) * f + (c - a) * g if f + g <= 1 else e + (c - e) * (1 - f) + (b - e) * (1 - g))

# ---------- znaki ----------
WID = {'motorway': 11, 'trunk': 10.5, 'primary': 9.5, 'secondary': 9, 'tertiary': 8, 'residential': 6.5, 'living_street': 6, 'unclassified': 6.2}
ways = []
for e in U:
    if e['type'] != 'way': continue
    t = e['tags']; h = t['highway'].replace('_link', ''); w = 6 if '_link' in t['highway'] else WID[h]
    if h in ('motorway', 'trunk', 'primary', 'secondary', 'tertiary') and t.get('lanes', '').isdigit(): w = max(3.6, int(t['lanes']) * 3.3 + .6)
    p = [xz(q) for q in e['geometry'] if q]
    if t.get('oneway') == '-1': p.reverse(); t = {**t, 'odwrocona': 1}
    if len(p) > 1: ways.append((t, h, w * K, p, t.get('oneway') in ('yes', '-1') or t.get('junction') == 'roundabout' or h == 'motorway'))
at = collections.defaultdict(list)
for i, w in enumerate(ways):
    for j, p in enumerate(w[3]): at[key(p)].append((i, j))
arms = lambda k: sum((j > 0) + (j < len(ways[i][3]) - 1) for i, j in at[k])
road = STRtree([LineString(w[3]) for w in ways]); signs, lights, count, lost = [], [], collections.Counter(), collections.Counter()
# Wszystko, na czym znak nie może stać: jezdnie i drogi wewnętrzne, chodniki, tory, budynki, woda
MAP = pickle.load(open(os.environ['PAMIEC'], 'rb')); two = lambda g: [(x * K, y * K) for x, y, *_ in g.coords]; flat = lambda G: [Polygon(two(q.exterior)) for g in G for q in getattr(g, 'geoms', [g]) if q.geom_type == 'Polygon']
RD = [(h, w * K, LineString(two(l))) for h, w, c, l, _ in MAP[4] if l.length > .5]
def band(test): v = [(l, w) for h, w, l in RD if test(h, w)]; return STRtree(shapely.buffer(np.array([l for l, _ in v]), np.array([w / 2 for _, w in v]), quad_segs=3))
CAR, WALK = band(lambda h, w: w > 5 and h != 'track'), band(lambda h, w: w <= 5 and h not in ('steps', 'track')); HOUSE, WET = STRtree(flat(g for g, _ in MAP[3])), STRtree(flat(MAP[0]))
RAIL = STRtree([LineString(two(l)) for _, l in MAP[5]] or [Point(9e9, 0)]); TRAMS = [LineString(two(l)) for tram, l in MAP[5] if tram]; TT = STRtree(TRAMS or [Point(9e9, 0)])
near = lambda t, P, r: len(t.query(P, predicate='dwithin', distance=r)) > 0
def clear(X, Z, walk=True):
    P = Point(X, Z); return inside(X, Z) and near(CAR, P, 24) and not near(CAR, P, .85) and not near(RAIL, P, 3.4) and not near(HOUSE, P, 1) and not near(WET, P, .5) and not (walk and near(WALK, P, .5))
EDGE = 1.75 # środek słupka 0,9 m od krawędzi jezdni
def line(i, fwd): p = ways[i][3]; return p if fwd else p[::-1]
def spot(i, j, fwd, back=0.0, ahead=False, slide=24):
    """Pierwsze wolne miejsce po prawej stronie jezdni: najpierw przy krawędzi, przesuwane wzdłuż własnej ulicy, dopiero potem dalej od jezdni."""
    w = ways[i][2]; q = line(i, fwd); j = j if fwd else len(q) - 1 - j; L = LineString(q); s0 = L.project(Point(q[j])) if 0 < j < len(q) - 1 else (0 if j == 0 else L.length)
    s0 = max(0, min(L.length, s0 + (back if ahead else -back)))
    for walk in (True, False):
        for e in (EDGE, EDGE + 1, EDGE + 2.4, EDGE + 4):
            for m in range(0, int(slide) + 1, 2):
                s = s0 + (m if ahead else -m)
                if not 0 <= s <= L.length: break
                A, B = L.interpolate(max(0, s - 1.5)), L.interpolate(min(L.length, s + 1.5)); d = math.atan2(B.y - A.y, B.x - A.x); c = L.interpolate(s); X, Z = c.x - math.sin(d) * (w / 2 + e), c.y + math.cos(d) * (w / 2 + e)
                if clear(X, Z, walk): return X, Z, d
def put(code, s, room=4):
    if not s: lost[code.split('[')[0]] += 1; return
    for o in signs:
        g = math.hypot(o[0] - s[0], o[1] - s[1])
        if g < 12 and math.cos(o[2] - s[2]) > .5:
            if code in o[3]: return # ten sam znak już tu stoi
            if g < room and len(o[3]) < 3: o[3].append(code); count[code] += 1; return
    signs.append([*s, [code]]); count[code] += 1
def sides(t, i):
    f = {'forward': [True], 'backward': [False]}.get(t.get('direction') or t.get('traffic_signals:direction')); return [not f[0]] if f and ways[i][0].get('odwrocona') else f
def on(e, cls=None): return [(i, j) for i, j in at.get(key(xz(e)), []) if cls is None or ways[i][1] in cls]
def ahead(i, j, fwd, most=160):
    """Odległość do najbliższego skrzyżowania w danym kierunku."""
    d, seen = 0, 0
    while d < most and seen < 40:
        p = ways[i][3]; n = j + (1 if fwd else -1)
        if not 0 <= n < len(p):
            o = [(a, b) for a, b in at[key(p[j])] if a != i]
            if len(o) != 1: return d if len(o) > 1 else 999
            i, j = o[0]; fwd = j == 0; seen += 1; continue
        d += math.dist(p[j], p[n]); j = n
        if arms(key(p[j])) > 2: return d
    return 999
def toward(i, j):
    """Kierunek jazdy, dla którego skrzyżowanie jest tuż przed autem."""
    if ways[i][4]: return [True]
    a, b = ahead(i, j, True), ahead(i, j, False); return [True, False] if a == b else [a < b]
exact = 0
rail = collections.defaultdict(set)
for e in E:
    if e['type'] == 'way' and 'railway' in e['tags'] and e['tags'].get('service') != 'yard':
        for p in e['geometry']: rail[key(xz(p))].add(e['tags']['railway'])
for e in E:
    t = e.get('tags', {})
    if e['type'] != 'node': continue
    k = t.get('traffic_sign', '')
    if k.startswith('PL:') or k == 'maxspeed':
        for c in re.split('[;,]', k):
            c = c.replace('PL:', ''); c = f"B-33[{t.get('maxspeed', '50')}]" if c == 'maxspeed' else c
            for i, j in on(e)[:1]:
                for f in sides(t, i) or [True]: put(c, spot(i, j, f)); exact += 1
    if k == 'city_limit':
        for i, j in on(e)[:1]:
            p = ways[i][3]; a, b = p[max(0, j - 1)], p[min(len(p) - 1, j + 1)]; inw = math.hypot(*b) < math.hypot(*a)
            for f in ([True] if ways[i][4] else [True, False]): put(('E-17a:' if f == inw else 'E-18a:') + 'BYDGOSZCZ', spot(i, j, f)) if 'Bydgoszcz' in t.get('name', '') else put('E-17a:' + t.get('name', '').upper(), spot(i, j, not inw if not ways[i][4] else True)); exact += 1
    if t.get('highway') in ('give_way', 'stop'):
        for i, j in on(e)[:1]:
            for q in (sides(t, i) or toward(i, j))[:1]: put('A-7' if t['highway'] == 'give_way' else 'B-20', spot(i, j, q)); exact += 1
    if t.get('highway') == 'bus_stop': # słupek w zmierzonym miejscu, a gdy tam jezdnia: na skraju po prawej
        x, z = xz(e); P = Point(x, z); best = min(((road.geometries[k].distance(P), k) for k in road.query(P.buffer(50))), default=None)
        if best and inside(x, z):
            i = best[1]; l = road.geometries[i]; s = l.project(P); a, b = l.interpolate(max(0, s - 2)), l.interpolate(min(l.length, s + 2)); d = math.atan2(b.y - a.y, b.x - a.x); r = l.interpolate(s); v = (x - r.x) * -math.sin(d) + (z - r.y) * math.cos(d)
            if not ways[i][4] and v < -.5: d += math.pi; v = -v
            side = 1 if v >= -.5 else -1; q = None
            for e_ in [abs(v)] * (abs(v) > ways[i][2] / 2 + 1.4) + [ways[i][2] / 2 + EDGE + k for k in range(0, 13)]:
                X, Z = r.x - math.sin(d) * e_ * side, r.y + math.cos(d) * e_ * side
                if clear(X, Z, False): q = X, Z, d; break
            put('D-15', q); exact += 1
    if t.get('railway') == 'tram_stop' and TRAMS: # węzeł leży na torze: znak stoi obok, po stronie peronu
        x, z = xz(e); P = Point(x, z); i = int(TT.nearest(P)); l = TRAMS[i]; s = l.project(P); a, b = l.interpolate(max(0, s - 2)), l.interpolate(min(l.length, s + 2)); d = math.atan2(b.y - a.y, b.x - a.x); q = None
        if l.distance(P) < 6:
            other = [(o - x) * -math.sin(d) + (u - z) * math.cos(d) for k in TT.query(P.buffer(16)) for g in [TRAMS[k].interpolate(TRAMS[k].project(P))] for o, u in [(g.x, g.y)] if 3 < math.hypot(o - x, u - z) < 16]
            if other and min(other, key=abs) > 0: d += math.pi # drugi tor zostaje po lewej
            for k in range(0, 26):
                X, Z = x - math.sin(d) * (3.6 + k), z + math.cos(d) * (3.6 + k)
                if clear(X, Z, False): q = X, Z, d; break
        put('D-17', q); exact += 1
    if t.get('railway') == 'level_crossing': # tylko tam, gdzie mapa potwierdza czynny tor
        kinds = rail.get(key(xz(e)), set())
        for i, j in on(e)[:1] if kinds else []:
            for f in ([True] if ways[i][4] else [True, False]):
                if 'rail' not in kinds: put('A-21', spot(i, j, f, 40))
                else: put('G-3', spot(i, j, f, 10)); put('A-10' if t.get('crossing:barrier', 'no') == 'no' else 'A-9', spot(i, j, f, 100))
    if t.get('highway') == 'traffic_signals':
        k = key(xz(e)); a = arms(k)
        for i, j in on(e):
            n = len(ways[i][3])
            if a > 2: fs = [(f, 14) for f in (True, False) if (j > 0 if f else j < n - 1 and not ways[i][4])]
            else: fs = [(f, 3) for f in (sides(t, i) or ([True, False] if 'crossing' in t.get('traffic_signals', '') else toward(i, j))) if f or not ways[i][4]]
            for f, back in fs:
                s = spot(i, j, f, back, slide=10)
                if s and all(math.dist(s[:2], o[:2]) > 5 for o in lights): lights.append(s)
            if a <= 2: break
MARK = ('marked', 'zebra', 'uncontrolled', 'traffic_signals', 'zebra;marked')
for e in U: # przejścia, które mapa opisuje jako wymalowane
    if e['type'] != 'node': continue
    t = e['tags']; m = t.get('crossing:markings', '')
    if t.get('crossing') == 'unmarked' or m == 'no' or not (t.get('crossing') in MARK or m): continue
    for i, j in on(e)[:1]:
        for f in ([True] if ways[i][4] else [True, False]): put('D-6', spot(i, j, f, 5))
speed = lambda t: int(t['maxspeed']) if t.get('maxspeed', '').isdigit() else None
rnd = {key(p) for w in ways if w[0].get('junction') == 'roundabout' for p in w[3]}
for i, (t, h, w, p, one) in enumerate(ways):
    n = len(p)
    if t.get('junction') == 'roundabout': continue
    for f in ([True] if one else [True, False]):
        s, e = (0, n - 1) if f else (n - 1, 0); ks, ke = key(p[s]), key(p[e])
        if ke in rnd: q = spot(i, e, f, 10); put('A-7', q); put('C-12', q)
        before = [ways[k] for k, j in at[ks] if k != i]; v = speed(t)
        if v and before and ks not in rnd: # ograniczenie zaczyna się tam, gdzie zmienia się na mapie
            same = [b for b in before if b[0].get('name') == t.get('name')]; old = {speed(b[0]) or 50 for b in same or before}
            if v not in old:
                zone = 'zone30' in (t.get('source:maxspeed', '') + t.get('maxspeed:type', '') + t.get('zone:traffic', '') + t.get('zone:maxspeed', '')) or t.get('zone:maxspeed') == '30'
                put('B-43' if zone and v == 30 else 'D-40' if h == 'living_street' else f'B-33[{v}]', spot(i, s, f, 0 if len(at[ks]) == 2 else 6, True))
        if h == 'living_street' and before and all(b[1] != h for b in before): put('D-40', spot(i, s, f, 4, True))
    if one and h in ('tertiary', 'residential', 'unclassified', 'living_street') and '_link' not in t['highway']:
        nm = t.get('name'); chain = lambda k: any(q != i and ways[q][0].get('name') == nm for q, _ in at[k]) # ta sama ulica biegnie dalej: to nie wlot
        if len(at[key(p[0])]) > 1 and not chain(key(p[0])): put('D-3', spot(i, 0, True, 4, True))
        if len(at[key(p[-1])]) > 1 and not chain(key(p[-1])): put('B-2', spot(i, n - 1, False, 4, True))
signs = [s for s in signs if all((s[0] - o[0]) ** 2 + (s[1] - o[1]) ** 2 > 1.4 for o in lights)]
json.dump({'signs': [[R(x), R(z), round(a, 2), c] for x, z, a, c in signs], 'lights': [[R(x), R(z), round(a, 2)] for x, z, a in lights]}, open(OUT + '/miasto/znaki.json', 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
print('znaki', len(signs), 'wprost z mapy', exact, 'światła', len(lights), 'bez miejsca', lost.most_common(12), count.most_common(40), flush=True)
if os.environ.get('TYLKO_ZNAKI'): sys.exit()

# ---------- tory ----------
class Net:
    """Graf torów: stanem jest odcinek z kierunkiem, więc pojazd nie zawraca w miejscu."""
    def __init__(s, ws, cost):
        s.e, s.out, s.bridge = [], collections.defaultdict(list), {}
        for t, p in ws:
            c = cost(t); d = t.get('oneway')
            for a, b in zip(p, p[1:]):
                a, b = key(a), key(b)
                if a == b: continue
                if t.get('bridge', 'no') != 'no': s.bridge[a, b] = s.bridge[b, a] = 1
                for q, r, k in ((a, b, 1 if d != '-1' else 6), (b, a, 6 if d == 'yes' else 1)): s.out[q].append(len(s.e)); s.e.append((q, r, math.dist(q, r), c * k))
        s.lines = [LineString(e[:2]) for e in s.e]; s.tree = STRtree(s.lines)
    def near(s, x, z, r): p = Point(x, z); return [(s.lines[i].distance(p), i) for i in s.tree.query(p.buffer(r)) if s.lines[i].distance(p) <= r]
    def go(s, start, goal, limit=1e6):
        """start, goal: {odcinek: kara}; zwraca listę odcinków."""
        best = dict(start); q = [(v, i) for i, v in start.items()]; heapq.heapify(q); prev = {}; end = {}
        top = (limit, None)
        while q:
            v, i = heapq.heappop(q)
            if v > best.get(i, 1e9): continue
            if v >= top[0]: break
            if i in goal and v + goal[i] < top[0]: top = (v + goal[i], i)
            a, b, l, _ = s.e[i]
            for j in s.out[b]:
                c, d, m, k = s.e[j]
                if ((b[0] - a[0]) * (d[0] - c[0]) + (b[1] - a[1]) * (d[1] - c[1])) < .55 * l * m: continue
                n = v + m * k
                if n < best.get(j, 1e9): best[j] = n; prev[j] = i; heapq.heappush(q, (n, j))
        i = top[1]; o = []
        while i is not None: o.append(i); i = prev.get(i) if i not in start or prev.get(i) is not None else None
        return o[::-1]
OB = json.load(open(OUT + '/miasto/obiekty.json', encoding='utf8'))
spans = [(LineString([p[i:i + 2] for i in range(0, len(p), 3)]), w, [p[i + 2] for i in range(0, len(p), 3)]) for n, w, p in OB['bridges'] if n != 'Most kolejowy']; st = STRtree([s[0] for s in spans])
def deck(x, z):
    b = None
    for i in st.query(Point(x, z).buffer(20)):
        l, w, y = spans[i]
        if l.distance(Point(x, z)) < w / 2: u = l.project(Point(x, z), normalized=True) * (len(y) - 1); k = min(int(u), len(y) - 2); v = y[k] + (y[k + 1] - y[k]) * (u - k); b = max(b or -99, v)
    return b
def profile(net, es):
    """Odcinki -> punkty co najwyżej 12 jednostek z wysokością; na mostach tor idzie prosto."""
    o = []; fl = []
    for i in es:
        a, b, l, _ = net.e[i]; n = max(1, math.ceil(l / 12)); br = (a, b) in net.bridge
        for k in range(n + 1 if not o else n):
            u = (k if not o or (len(o) == k and i == es[0]) else k + 1) / n; x, z = a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u; o.append([x, z, game(x, z)]); fl.append(br)
    i = 0
    while i < len(o):
        if not fl[i]: i += 1; continue
        j = i
        while j + 1 < len(o) and fl[j + 1]: j += 1
        a, b = max(0, i - 1), min(len(o) - 1, j + 1); n = max(1, b - a)
        for k in range(i, j + 1):
            d = deck(o[k][0], o[k][1]); y = o[a][2] + (o[b][2] - o[a][2]) * (k - a) / n; o[k][2] = d if d is not None else max(o[k][2], y)
        for d, k in ((-1, i), (1, j)): # łagodny wjazd na most
            while 0 <= k + d < len(o):
                m = o[k][2] - .06 * math.dist(o[k][:2], o[k + d][:2])
                if o[k + d][2] >= m: break
                o[k + d][2] = m; k += d
        i = j + 1
    return o
def thin(o, stops):
    """Upraszcza ślad, zostawiając przystanki; zwraca punkty i odległości przystanków."""
    keep = [o[0]]
    for i in range(1, len(o) - 1):
        a, b, c = keep[-1], o[i], o[i + 1]; L = math.dist(a[:2], c[:2]) or 1; u = math.dist(a[:2], b[:2]) / L
        if L > 60 or abs((c[0] - a[0]) * (b[1] - a[1]) - (c[1] - a[1]) * (b[0] - a[0])) / L > .12 or abs(a[2] + (c[2] - a[2]) * u - b[2]) > .12: keep.append(b)
    return keep + [o[-1]]
def table(z, n): return csv.DictReader(io.TextIOWrapper(z.open(n), 'utf-8-sig'))
sec = lambda t: sum(int(v) * k for v, k in zip(t.split(':'), (3600, 60, 1)))
def route(net, targets, limit):
    """Kolejne przystanki -> odcinki trasy i odległość każdego przystanku od początku."""
    es, stops = None, []; cur = {i: v for i, v in targets[0].items()}
    for g in targets[1:]:
        part = net.go(cur, g, limit)
        if not part: return None
        if es is None: es = part; stops = [net.e[part[0]][2] / 2]
        else: es += part[1:]
        stops.append(sum(net.e[i][2] for i in es) - net.e[es[-1]][2] / 2); cur = {es[-1]: 0}
    return es, stops
raw = [(e['tags'], [xz(p) for p in e['geometry']]) for e in E if e['type'] == 'way' and 'railway' in e['tags'] and e['tags'].get('disused') != 'yes']
tnet = Net([w for w in raw if w[0]['railway'] == 'tram'], lambda t: 1.3 if t.get('service') else 1)
rnet = Net([w for w in raw if w[0]['railway'] == 'rail'], lambda t: {'spur': 6, 'yard': 3, 'siding': 1.4, 'crossover': 1.3}.get(t.get('service'), 1))
paths, index, over = [], {}, []
def save(net, es, stops):
    k = (id(net), tuple(es))
    if k not in index:
        o = profile(net, es); q = thin(o, stops); index[k] = len(paths); paths.append([R(v) for p in q for v in p])
    return index[k]

# tramwaje: dzień roboczy, sobota, niedziela
z = zipfile.ZipFile(TRAM); lines = {r['route_id']: (r['route_short_name'], r.get('route_color') or 'cc2222') for r in table(z, 'routes.txt') if r['route_type'] == '0'}
stop = {r['stop_id']: xz({'lat': float(r['stop_lat']), 'lon': float(r['stop_lon'])}) for r in table(z, 'stops.txt')}
days = collections.defaultdict(set)
for r in table(z, 'calendar_dates.txt'):
    if r['date'] in ('20270113', '20270116', '20270117'): days[r['service_id']].add(('20270113', '20270116', '20270117').index(r['date']))
trips = {r['trip_id']: (r['route_id'], r['trip_headsign'], days[r['service_id']]) for r in table(z, 'trips.txt') if r['route_id'] in lines and days.get(r['service_id'])}
seq = collections.defaultdict(list)
for r in table(z, 'stop_times.txt'):
    if r['trip_id'] in trips: seq[r['trip_id']].append((int(r['stop_sequence']), r['stop_id'], sec(r['departure_time'])))
def tram_goal(sid):
    x, zz = stop[sid]; o = {}
    for d, i in tnet.near(x, zz, 60):
        a, b, l, k = tnet.e[i]; right = (x - a[0]) * -(b[1] - a[1]) + (zz - a[1]) * (b[0] - a[0]) > 0; o[i] = d * 4 + (0 if right else 60) + (300 if k > 4 else 0)
    return o
goals, runs, memo, bad = {}, [], {}, collections.Counter()
for tid, q in seq.items():
    q.sort(); ids = tuple(s for _, s, _ in q)
    if len(ids) < 2: continue
    if ids not in memo:
        for s in ids: goals.setdefault(s, tram_goal(s))
        memo[ids] = route(tnet, [goals[s] for s in ids], 12000) if all(goals[s] for s in ids) else None
        if memo[ids]: memo[ids] = (save(tnet, *memo[ids]), [R(v) for v in memo[ids][1]])
    if not memo[ids]: bad[lines[trips[tid][0]][0]] += 1; continue
    p, d = memo[ids]; r, head, dd = trips[tid]; t0 = q[0][2]; runs.append((lines[r][0], lines[r][1], head.split(' - ')[0], p, d, [v - t0 for _, _, v in q], t0, sorted(dd)))
def pack(runs):
    o = {}
    for ln, c, head, p, d, t, t0, dd in runs:
        g = o.setdefault((ln, c, head, p, tuple(d), tuple(t)), [[], [], []])
        for i in dd: g[i].append(t0)
    return [[*k[:4], list(k[4]), list(k[5]), [sorted(v) for v in g]] for k, g in o.items()]
trams = pack(runs); print('tramwaje', len(runs), 'kursów, bez trasy', dict(bad), 'śladów', len(paths), 'wzorów', len(trams), flush=True)

# pociągi: jeden dzień powszedni, sobota, niedziela
z = zipfile.ZipFile(KOLEJ); cal = collections.defaultdict(set); per = collections.Counter(); D = ('20270113', '20270116', '20270117')
C = list(table(z, 'calendar_dates.txt')); have = {r['date'] for r in C}; D = [d for d in D if d in have] or sorted(have)[1:4]
for r in C:
    if r['date'] in D: cal[r['service_id']].add(D.index(r['date']))
rs = {r['route_id']: r['agency_id'] for r in table(z, 'routes.txt') if r['route_type'].startswith(('2', '1')) }
tr = {r['trip_id']: (rs[r['route_id']], r['trip_short_name'], r['trip_headsign'], cal[r['service_id']]) for r in table(z, 'trips.txt') if r['route_id'] in rs and cal.get(r['service_id'])}
sp = {r['stop_id']: (r['stop_name'], xz({'lat': float(r['stop_lat'] or 0), 'lon': float(r['stop_lon'] or 0)})) for r in table(z, 'stops.txt')}
near = lambda s: abs(sp[s][1][0]) < 22000 and abs(sp[s][1][1]) < 21500
seq = collections.defaultdict(list)
f = io.TextIOWrapper(z.open('stop_times.txt'), 'utf-8-sig'); q = csv.reader(f); hd = next(q); it, ist, isq, ia, idp = (hd.index(c) for c in ('trip_id', 'stop_id', 'stop_sequence', 'arrival_time', 'departure_time'))
for r in q:
    if r[it] in tr: seq[r[it]].append((int(r[isq]), r[ist], sec(r[ia]), sec(r[idp])))
deg = collections.Counter(e[0] for e in rnet.e); rim = [n for n, c in deg.items() if c == 1 and max(abs(n[0]) / 21000, abs(n[1]) / 21000) > .8]
ends = {n: ({i for i, e in enumerate(rnet.e) if e[0] == n}, {i for i, e in enumerate(rnet.e) if e[1] == n}) for n in rim}
def station(s):
    x, zz = sp[s][1]; return {i: d * .5 + (200 if rnet.e[i][3] > 2 else 0) for d, i in rnet.near(x, zz, 130)}
sm, memo, truns, bad = {}, {}, [], collections.Counter()
for tid, q in seq.items():
    q.sort(); ix = [i for i, s in enumerate(q) if near(s[1])]
    if not ix or ix != list(range(ix[0], ix[-1] + 1)): continue
    a, b = ix[0], ix[-1]; names = tuple(sp[s[1]][0] for s in q[max(0, a - 1):b + 2]); inn = [q[i][1] for i in ix]
    if (names, tuple(sp[s][0] for s in inn)) not in memo:
        tg = []
        for s in inn: tg.append(sm.setdefault(sp[s][0], station(s)))
        def edge(s, k): x, zz = sp[s][1]; o = {}; [o.update({i: math.dist(n, (x, zz)) for i in e[k]}) for n, e in ends.items()]; return o
        pre, post = a > 0, b < len(q) - 1
        if pre: tg = [edge(q[a - 1][1], 0)] + tg
        if post: tg = tg + [edge(q[b + 1][1], 1)]
        got = route(rnet, tg, 9e5) if len(tg) > 1 and all(tg) else None
        memo[names, tuple(sp[s][0] for s in inn)] = got and (save(rnet, *got), [R(v) for v in got[1]], pre, post)
    m = memo[names, tuple(sp[s][0] for s in inn)]
    if not m: bad[names] += 1; continue
    p, d, pre, post = m; t = [q[i][3] for i in ix]; V = 44 # poza pierwszym i ostatnim postojem: 80 km/h
    if pre: t = [int(q[a][2] - (d[1] - d[0]) / V)] + t
    if post: t = t + [int(t[-1] + (d[-1] - d[-2]) / V)]
    ag, num, head, dd = tr[tid]; truns.append((ag, num, head, p, d, [v - t[0] for v in t], t[0], sorted(dd)))
g = {}
for ag, num, head, p, d, t, t0, dd in truns:
    if ag == 'IC': num = ''
    g.setdefault((ag, '', head, p, tuple(d), tuple(t)), [[], [], []]); [g[ag, '', head, p, tuple(d), tuple(t)][i].append(t0) for i in dd]
trains = [[*k[:4], list(k[4]), list(k[5]), [sorted(v) for v in w]] for k, w in g.items()]
print('pociągi', len(truns), 'bez trasy', sum(bad.values()), list(bad)[:5], 'dni', D, [sum(len(t[6][i]) for t in trains) for i in range(3)], flush=True)

# mosty kolejowe i tory na mostach
decks = []
for t, p in raw:
    if t.get('bridge', 'no') == 'no': continue
    o = []
    for a, b in zip(p, p[1:]):
        n = max(1, math.ceil(math.dist(a, b) / 8)); o += [[a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n] for k in range(n)]
    o.append(list(p[-1])); g0, g1 = game(*o[0]), game(*o[-1]); own = False
    for k, q in enumerate(o):
        d = deck(*q); y = g0 + (g1 - g0) * k / (len(o) - 1); q.append(d if d is not None else max(y, game(*q))); own |= d is None and y - game(*q[:2]) > 1.5
    if any(q[2] - game(*q[:2]) > .5 for q in o) and all(inside(*q[:2]) for q in o): over.append([1 if t['railway'] == 'tram' else 0, [R(v) for q in o for v in q]]); decks += [['Most kolejowy', 8.4, over[-1][1]]] if own else []
OB['bridges'] = [b for b in OB['bridges'] if b[0] != 'Most kolejowy'] + decks; json.dump(OB, open(OUT + '/miasto/obiekty.json', 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))

# ---------- lotnisko ----------
air = [e for e in E if e['type'] == 'way' and 'aeroway' in e['tags'] and -10500 < xz(e['geometry'][0])[0] < 1500 and 800 < xz(e['geometry'][0])[1] < 9000]
def cut(poly, kind, o):
    """Dzieli kształt po trójkątach terenu, żeby nawierzchnia leżała dokładnie na ziemi."""
    x0, z0, x1, z1 = poly.bounds; fast = prep(poly)
    for i in range(int(x0 // 20), int(x1 // 20) + 1):
        for j in range(int(z0 // 20), int(z1 // 20) + 1):
            a, b, c, d = (i * 20, j * 20), (i * 20 + 20, j * 20), (i * 20, j * 20 + 20), (i * 20 + 20, j * 20 + 20)
            for tri in ((a, b, c), (b, d, c)):
                tri = Polygon(tri)
                if not fast.intersects(tri): continue
                g = tri if fast.contains(tri) else poly.intersection(tri)
                for q in getattr(g, 'geoms', [g]):
                    if q.geom_type == 'Polygon' and q.area > .5: o.append([kind] + [R(v) for p in list(q.exterior.coords)[:-1] for v in p])
from shapely.ops import unary_union
line = lambda e: LineString([xz(p) for p in e['geometry']]); flat = []; pas = []; grass = []; hel = []
taxi = [e for e in air if e['tags']['aeroway'] == 'taxiway']; stand = [e for e in air if e['tags']['aeroway'] == 'parking_position']
for e in air:
    k = e['tags']['aeroway']; w = float(re.sub(r'[^\d.]', '', e['tags'].get('width', '')) or 0)
    if k == 'runway' and e['tags'].get('surface') == 'asphalt': pas.append(line(e).buffer((w or 60) * K / 2, cap_style=2)); RUN = [xz(p) for p in e['geometry']]
    elif k == 'taxiway': flat.append(line(e).buffer((w or 18) * K / 2))
    elif k in ('apron', 'helipad') and len(e['geometry']) > 3: flat.append(Polygon([xz(p) for p in e['geometry']]).buffer(0))
runway = unary_union(pas); cells = []; cut(runway, 0, cells); cut(unary_union(flat).difference(runway), 1, cells)
if math.dist(RUN[0], (0, 0)) < 0: RUN.reverse()
air_net = Net([({'t': 1}, [xz(p) for p in e['geometry']]) for e in taxi + stand] + [({}, [xz(p) for p in e['geometry']]) for e in air if e['tags']['aeroway'] == 'runway' and e['tags'].get('surface') == 'asphalt'], lambda t: 2.5 if t else 1) # samolot dobiega po pasie, a nie po drodze obok
stands = [];
for e in stand:
    p = [xz(q) for q in e['geometry']]; a, b = p[-2], p[-1]; stands.append([R(b[0]), R(b[1]), round(math.atan2(b[1] - a[1], b[0] - a[0]), 2), e['tags'].get('ref', '')])
# pętla samolotu: podejście, lądowanie, kołowanie na stanowisko przy terminalu i z powrotem
term = [Polygon([xz(p) for p in e['geometry']]).centroid for e in air if e['tags']['aeroway'] == 'terminal']; T = min(term, key=lambda c: abs(c.x - term[0].x)); loops = []
heads = [i for i, e in enumerate(air_net.e) if any(math.dist(e[0], key(r)) < .3 for r in (RUN[0], RUN[-1])) and any(math.dist(e[1], r) < 1e4 for r in RUN)]
for e in stand:
    p = [xz(q) for q in e['geometry']]; b = key(p[-1]); d = min(math.dist(b, (c.x, c.y)) for c in term); goal = {i: 0 for i, q in enumerate(air_net.e) if q[1] == b}
    if d > 260 or not goal: continue
    for i in heads:
        r = air_net.go({i: 0}, goal, 2e4)
        if r: loops.append([e['tags'].get('ref', ''), R(d), [R(v) for v in [*air_net.e[r[0]][0]] + [v for j in r for v in air_net.e[j][1]]]])
json.dump({'cells': cells, 'runway': [[R(v) for v in RUN[0]], [R(v) for v in RUN[-1]]], 'stands': stands, 'loops': loops, 'terminals': [[R(c.x), R(c.y)] for c in term]}, open(OUT + '/miasto/lotnisko.json', 'w'), separators=(',', ':'))
json.dump({'paths': paths, 'trams': trams, 'trains': trains, 'over': over}, open(OUT + '/miasto/ruch.json', 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
print('tory na mostach', len(over), 'mosty kolejowe', len(decks), 'lotnisko', len(cells), 'pas', RUN[0], RUN[-1], 'stanowiska', len(stands), 'pętle', [(l[0], l[1], len(l[2])) for l in loops])
