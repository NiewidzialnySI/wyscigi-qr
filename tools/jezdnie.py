"""Przerysowuje same jezdnie, chodniki i podpisy ulic w gotowych kaflach miasto/X_Z.json, bez ruszania budynków i zieleni.
Przebieg i nawierzchnia: OpenStreetMap (ODbL), zmierzone szerokości: BDOT10k (GUGiK). Dopisuje też brakujące ulice.
Użycie: BDOT=KATALOG PAMIEC=zbiór.pickle NOWA=zbiór2.pickle python tools/jezdnie.py ULICE.json KATALOG_PROJEKTU  (potem ruch.py, drogi.py, parkingi.py, meble.py z PAMIEC=zbiór2.pickle)"""
import collections, json, math, os, pickle, re, sys
from concurrent.futures import ThreadPoolExecutor
from shapely import make_valid, prepare
from shapely.geometry import LineString, MultiLineString, Point, Polygon, box
from shapely.ops import unary_union
from shapely.strtree import STRtree
import szczegoly as sz
SRC, OUT = sys.argv[1:3]; T = 500; AUTA = set(sz.KLASA) | {k + '_link' for k in sz.KLASA}
xy = lambda p: ((p['lon'] - sz.LO) * sz.MX, -(p['lat'] - sz.LA) * 110950)
JS = OUT + '/js/miasto-dane.js'; js = open(JS, encoding='utf8').read(); keys = re.findall(r'"(-?\d+_-?\d+)"', re.search(r'KAFLE = new Set\((\[.*?\])\)', js).group(1)); ULICE = json.loads(re.search(r'ULICE = (\[.*?\]);', js).group(1))
trasy = json.loads(re.search(r'TRASY = (\{.*?\});', js).group(1)); corridor = unary_union([LineString([(x / 2, z / 2) for x, z in r + r[:1]]).buffer(5.2) for r in trasy.values()])
M = list(pickle.load(open(os.environ['PAMIEC'], 'rb'))); J = sz.Jezdnie(os.environ.get('BDOT'))
bridges = [LineString([(b[2][i] / 2, b[2][i + 1] / 2) for i in range(0, len(b[2]), 3)]) for b in json.load(open(OUT + '/miasto/obiekty.json', encoding='utf8'))['bridges']]; bt = STRtree(bridges)
def most(l):
    """Odcinek leży na moście, który gra rysuje osobno nad ziemią."""
    q = l.interpolate(l.length / 2); return any(bridges[i].distance(q) < 1.5 and bridges[i].buffer(3).contains(l.interpolate(l.length * f)) for i in bt.query(q.buffer(3)) for f in (.3,))
U = [e for e in json.load(open(SRC, encoding='utf8'))['elements'] if e['type'] == 'way' and e['tags']['highway'] in AUTA and e['tags'].get('area') != 'yes' and e['tags'].get('tunnel') != 'yes']
def droga(e):
    l = LineString([xy(q) for q in e['geometry'] if q]); w, s = J(e['tags'], l); return e['tags']['highway'], w, s, l, e['tags'].get('name', '')
with ThreadPoolExecutor(4) as pool: nowe = list(pool.map(droga, [e for e in U if sum(q is not None for q in e['geometry']) > 1]))
nt = STRtree([r[3] for r in nowe]); zostaje = []
for h, w, c, l, nm in M[4]:
    if h in AUTA and any(nowe[i][3].distance(l.interpolate(l.length / 2)) < 2.5 for i in nt.query(l.interpolate(l.length / 2).buffer(3))): continue # ta sama ulica z nowszej mapy
    zostaje.append((h, w, 'c' if c else 'p' if w <= 2.5 or h == 'track' else 'a', l, nm))
R = zostaje + nowe; n0 = len(R); M[4] = [(h, w, s in ('c', 'k'), l, nm) for h, w, s, l, nm in R]
if os.environ.get('NOWA'): pickle.dump(tuple(M), open(os.environ['NOWA'], 'wb'))
R = [r for r in R if not most(r[3])]; rt = STRtree([r[3] for r in R]); print('drogi', len(R), 'nowe', len(nowe), 'na mostach', n0 - len(R), collections.Counter(r[2] for r in nowe), flush=True)
nazwy = {n: i for i, n in enumerate(ULICE)}
for r in R:
    if r[4] and r[1] > 3: nazwy.setdefault(r[4], len(nazwy))
def polys(g, least=3): return [] if g.is_empty else [p for q in getattr(g, 'geoms', [g]) for p in (polys(q, least) if hasattr(q, 'geoms') else [q]) if p.geom_type == 'Polygon' and p.area > least]
def lines(g, least=1): return [] if g.is_empty else [p for q in getattr(g, 'geoms', [g]) for p in (lines(q, least) if hasattr(q, 'geoms') else [q]) if p.geom_type == 'LineString' and p.length > least]
R1 = lambda v: round(v * 10)
def ring(r, o):
    out = []
    for x, z in list(r.coords)[:-1]:
        p = [R1(x - o[0]), R1(z - o[1])]
        if out[-2:] != p: out += p
    return out
def P(g, o, least=3, tol=.25): return [[ring(p.exterior, o)] + [ring(h, o) for h in p.interiors if Polygon(h).area > 2] for p in polys(make_valid(g.simplify(tol)), least)] if not g.is_empty else []
def Ls(g, o, least=2): return [[v for x, z in l.simplify(.15).coords for v in (R1(x - o[0]), R1(z - o[1]))] for l in lines(g, least)]
def G(d, k, o):
    f = lambda r: [(r[i] / 10 + o[0], r[i + 1] / 10 + o[1]) for i in range(0, len(r), 2)]
    return unary_union([make_valid(Polygon(f(p[0]), [f(h) for h in p[1:] if len(h) > 5])) for p in d.get(k, []) if len(p[0]) > 5])
def kafel(key):
    f = f'{OUT}/miasto/{key}.json'; d = json.load(open(f, encoding='utf8')); o = [int(v) * T for v in key.split('_')]; B = box(o[0], o[1], o[0] + T, o[1] + T); W = B.buffer(20); rs = [R[i] for i in rt.query(W, 'intersects')]; wat = G(d, 'w', o)
    U = lambda f, e=0: unary_union([l.intersection(W).buffer(w / 2 + e, cap_style='round', quad_segs=3) for h, w, s, l, _ in rs if f(h, w, s)])
    a, c, k, p = (U(lambda h, w, s, n=n: s == n) for n in 'ackp')
    s = U(lambda h, w, s: w > 4.4 and s != 'p' and h not in ('motorway', 'trunk', 'motorway_link', 'trunk_link', 'track', 'service'), 2.6); race = corridor.intersection(W)
    if not race.is_empty: s = s.union(race)
    c = c.difference(a); k = k.difference(a).difference(c); p = p.difference(unary_union([a, c, k])); deck = unary_union([a, c, k, p, s])
    for n, g, least, tol in (('a', a, .5, .12), ('c', c, .5, .12), ('k', k, .5, .12), ('p', p, .5, .15), ('s', s, .5, .12)): d[n] = P(g.intersection(B), o, least, tol)
    if not wat.is_empty:
        d['q'] = Ls(wat.boundary.intersection(B).difference(deck.buffer(.05)).difference(B.boundary.buffer(.1)), o); d['e'] = Ls(deck.intersection(wat).boundary.difference(wat.boundary.buffer(.3)).intersection(B), o); d['m'] = P(deck.intersection(wat).intersection(B), o, 1)
    keep = deck.buffer(1); prepare(keep)
    if d.get('f'): d['f'] = P(G(d, 'f', o).difference(keep.buffer(1)), o, 60, 1.5)
    if d.get('o'): q = d['o']; d['o'] = [v for i in range(0, len(q), 2) if not keep.contains(Point(q[i] / 10 + o[0], q[i + 1] / 10 + o[1])) for v in q[i:i + 2]]
    for z in d.get('z', []):
        q = Point(z[0] / 10 + o[0], z[1] / 10 + o[1]); b = min(((l.distance(q), w) for h, w, _, l, _ in rs if h in AUTA), default=(9, 0))
        if b[0] < 1.5: z[3] = R1(b[1])
    d.pop('d', None); d['n'] = [[nazwy[nm], R1(w), v] for h, w, _, l, nm in rs if nm and w > 3 for v in Ls(l.intersection(B), o, 10)]
    if not os.environ.get('PROBA'): open(f, 'w').write(json.dumps({k: v for k, v in d.items() if v}, separators=(',', ':')))
with ThreadPoolExecutor(4) as pool: list(pool.map(kafel, os.environ.get('PROBA', '').split() or keys))
if not os.environ.get('PROBA'): open(JS, 'w', encoding='utf8').write(re.sub(r'ULICE = \[.*?\];', lambda _: 'ULICE = ' + json.dumps(list(nazwy), ensure_ascii=False, separators=(',', ':')) + ';', js))
print('kafle', len(keys), 'ulice', len(ULICE), '->', len(nazwy))
