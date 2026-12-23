"""Wycinki OpenStreetMap (Overpass JSON) -> miasto/X_Z.json i js/miasto-dane.js. Dane: (c) autorzy OpenStreetMap, ODbL.
Użycie: python tools/bydgoszcz.py KATALOG_Z_JSON KATALOG_PROJEKTU
Opcjonalnie zmienne BDOT (rozpakowany GeoPackage BDOT10k) i ORTO (zdjęcia 2x2 km) dodają piętra, dachy, drzewa i brakujące obrzeża."""
import gc, glob, heapq, json, math, os, pickle, re, sys
from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor
from shapely import make_valid, prepare
from shapely.geometry import LineString, MultiLineString, Point, Polygon, box
from shapely.ops import polygonize, unary_union
from shapely.strtree import STRtree

SRC, OUT = sys.argv[1:3]; BDOT, ORTO = os.environ.get('BDOT'), os.environ.get('ORTO')
if BDOT or ORTO: import szczegoly as sz
LA, LO, K, T = 53.1222, 18.0003, 2, 500  # punkt zero: Stary Rynek; 1 m = 2 jednostki; kafel 500 m
MX = 111320 * math.cos(math.radians(LA))
xy = lambda p: ((p['lon'] - LO) * MX, -(p['lat'] - LA) * 110950)
ll = lambda la, lo: ((lo - LO) * MX, -(la - LA) * 110950)

WID = {'motorway': 11, 'trunk': 10.5, 'primary': 9.5, 'secondary': 9, 'tertiary': 8, 'residential': 6.5, 'living_street': 6, 'pedestrian': 6, 'service': 4.2, 'unclassified': 6.2, 'track': 3.2, 'motorway_link': 6, 'trunk_link': 6, 'primary_link': 6, 'secondary_link': 6, 'tertiary_link': 6}
MAIN = {'motorway', 'trunk', 'primary', 'secondary', 'tertiary'}

def rings(ms):
    ls = [LineString([xy(p) for p in m['geometry'] if p]) for m in ms if m.get('geometry') and sum(p is not None for p in m['geometry']) > 1]
    return unary_union(list(polygonize(unary_union(ls)))) if ls else None
def shape(e):
    if e['type'] == 'way':
        g = [xy(p) for p in e['geometry'] if p]
        return make_valid(Polygon(g)) if len(g) > 3 and g[0] == g[-1] else None
    out = rings([m for m in e.get('members', []) if m.get('role') != 'inner']); inn = rings([m for m in e.get('members', []) if m.get('role') == 'inner'])
    return out.difference(inn) if out is not None and inn is not None else out
def polys(g, least=3):
    if g is None or g.is_empty: return []
    return [p for q in (g.geoms if hasattr(g, 'geoms') else [g]) for p in (polys(q, least) if hasattr(q, 'geoms') else [q]) if isinstance(p, Polygon) and p.area > least]
def lines(g, least=1):
    if g is None or g.is_empty: return []
    return [p for q in (g.geoms if hasattr(g, 'geoms') else [g]) for p in (lines(q, least) if hasattr(q, 'geoms') else [q]) if isinstance(p, LineString) and p.length > least]

CACHE = os.environ.get('PAMIEC')  # podręczny zbiór: duże JSON-y czyta się raz, a potem wystarczy kilkadziesiąt MB
if CACHE and os.path.exists(CACHE):
    water, green, wood, builds, roads, rails, trees, zebra, graph, use = pickle.load(open(CACHE, 'rb'))
else:
    els = {}
    for f in glob.glob(SRC + '/c*.json'):
        for e in json.load(open(f, encoding='utf8'))['elements']:
            k = (e['type'], e['id']); o = els.get(k)
            # Relacje na granicy wycinków bywają niepełne: łączymy ich fragmenty
            if o and e['type'] == 'relation':
                have = {m['ref'] for m in o['members'] if m.get('geometry')}
                o['members'] += [m for m in e.get('members', []) if m.get('geometry') and m['ref'] not in have]
            elif not o: els[k] = e
    els = list(els.values()); print('obiekty', len(els), flush=True)

    water, green, wood, builds, roads, rails, trees, zebra = [], [], [], [], [], [], [], []
    graph, use = defaultdict(list), Counter()
    for e in els:
        t = e.get('tags', {})
        if e['type'] == 'node':
            (trees if t.get('natural') == 'tree' else zebra).append(xy(e)); continue
        if 'highway' in t:
            if e['type'] != 'way' or t.get('tunnel') == 'yes' or t.get('area') == 'yes' or t['highway'] in ('construction', 'steps', 'platform', 'proposed', 'corridor', 'elevator', 'razed'): continue
            pts = [xy(p) for p in e['geometry'] if p]
            if len(pts) < 2: continue
            h = t['highway']; w = WID.get(h, 2.2)
            try: lanes = int(t.get('lanes', 0))
            except ValueError: lanes = 0
            if h in MAIN and lanes: w = max(3.6, lanes * 3.3 + .6)
            cob = t.get('surface') in ('sett', 'cobblestone', 'paving_stones', 'unhewn_cobblestone') or h in ('pedestrian', 'living_street')
            roads.append((h, w, cob, LineString(pts), t.get('name', '')))
            if w > 4:
                cost = 1 if w > 5 else 1.5
                for a, b in zip(pts, pts[1:]):
                    a, b = [(round(p[0], 1), round(p[1], 1)) for p in (a, b)]; d = math.dist(a, b)
                    graph[a].append((b, d * cost)); graph[b].append((a, d * cost))
            if w > 3.5: use.update({(round(p[0]), round(p[1])) for p in pts}); use.update([(round(p[0]), round(p[1])) for p in (pts[0], pts[-1])])
            continue
        if 'railway' in t:
            if t.get('tunnel') != 'yes' and e['type'] == 'way' and len(e['geometry']) > 1: rails.append((t['railway'] == 'tram', LineString([xy(p) for p in e['geometry'] if p])))
            continue
        g = shape(e)
        if g is None or g.is_empty: continue
        if t.get('natural') == 'water':
            if t.get('water') != 'fountain': water.append(g)
        elif 'building' in t: builds.append((g, t))
        elif t.get('natural') == 'wood' or t.get('landuse') == 'forest': wood.append(g)
        else: green.append(g)
    if BDOT:
        # Kawałki, których nie ma w OSM, uzupełnia BDOT10k
        gaps = [(i, j) for i in range(5) for j in range(5) if not os.path.exists(f'{SRC}/c{i}{j}.json')]
        def cell(i, j): a, b = ll(53.05 + .032 * i, 17.87 + .066 * j), ll(53.05 + .032 * (i + 1), 17.87 + .066 * (j + 1)); return box(a[0], b[1], b[0], a[1])
        gap = unary_union([cell(*g) for g in gaps] or [Point(1e7, 0)]); prepare(gap); inside = lambda g: gap.contains(g.representative_point())
        HW = {'droga ekspresowa': 'trunk', 'droga główna ruchu przyśpieszonego': 'primary', 'droga główna': 'secondary', 'droga zbiorcza': 'tertiary', 'droga wewnętrzna': 'service'}
        n0 = len(roads)
        for g, (kl, mat, w, n1, n2, pos) in sz.layer(BDOT, 'OT_SKJZ_L', ['KLASADROGI', 'MATERIALNAWIERZCHNI', 'SZEROKOSCNAWIERZCHNI', 'ULICANAZWA1', 'ULICANAZWA2', 'POLOZENIE']):
            if not g.intersects(gap) or 'pod ' in pos: continue
            dirt = mat == 'grunt naturalny'; h = 'track' if dirt else HW.get(kl, 'residential')
            for l in lines(g.intersection(gap), 2):
                roads.append((h, 3 if dirt else max(3.6, w or 5), mat in ('bruk', 'kostka kamienna'), l, ' '.join(filter(None, (n2, n1)))))
                use.update([(round(q[0]), round(q[1])) for q in (l.coords[0], l.coords[-1])])
        for g, _ in sz.layer(BDOT, 'OT_SKRP_L', ['RODZAJ']): roads += [('footway', 2.2, False, l, '') for l in (lines(g.intersection(gap), 2) if g.intersects(gap) else [])]
        for name, to in (('OT_PTWP_A', water), ('OT_PTLZ_A', wood), ('OT_PTTR_A', green)): to += [q for g, _ in sz.layer(BDOT, name, ['RODZAJ']) if g.intersects(gap) for q in polys(make_valid(g).intersection(gap))]
        osm = STRtree([b[0] for b in builds]); bd = [(make_valid(g), f or '', n) for g, (f, n) in sz.layer(BDOT, 'OT_BUBD_A', ['PRZEWAZAJACAFUNKCJABUDYNKU', 'LICZBAKONDYGNACJI'])]; bt = STRtree([b[0] for b in bd]); hit = 0
        for g, t in builds:
            c = bt.query(g.representative_point(), 'intersects')
            if len(c): hit += 1; t['_f'], t['_n'] = bd[c[0]][1:]
        extra = [(g, {'building': 'yes', '_f': f, '_n': n}) for g, f, n in bd if g.geom_type == 'Polygon' and not len(osm.query(g.representative_point(), 'intersects')) and not any(builds[i][0].intersection(g).area > .15 * g.area for i in osm.query(g, 'intersects'))]
        builds += extra; print('BDOT: luki', gaps, 'dopasowane', hit, 'nowe budynki', len(extra), 'nowe drogi', len(roads) - n0, flush=True)
    print('budynki', len(builds), 'drogi', len(roads), 'woda', len(water), flush=True)
    if CACHE:
        pickle.dump((water, green, wood, builds, roads, rails, trees, zebra, graph, use), open(CACHE, 'wb'))
        if os.environ.get('TYLKO_PAMIEC'): sys.exit()
    del els; gc.collect()
# Mosty nad ziemią rysuje gra (tools/obiekty.py), więc ich jezdnie znikają z gruntu; wtedy przebudowuje tylko kafle z mostami
CUT = json.load(open(os.environ['CIECIE'])) if os.environ.get('CIECIE') else []
if CUT:
    ct = STRtree([LineString(c).buffer(.3) for c in CUT]); n_ = len(roads); roads = [r for r in roads if not any(ct.geometries[i].contains(r[3]) for i in ct.query(r[3], 'intersects'))]; print('mosty zdjęte z gruntu', n_ - len(roads))
wtree = STRtree(water)

# ---------- trasy wyścigów: najkrótsza droga po ulicach przez podane miejsca ----------
STARE = [(-20, 44), (4, 50), (21, 49), (26, 34), (25, 12), (28, -8), (35, -32), (44, -54), (53, -75), (64, -113), (74, -147), (70, -168), (50, -176), (20, -174), (-10, -178), (-40, -186), (-75, -189), (-108, -188), (-127, -178),
         (-135, -156), (-142, -134), (-155, -111), (-170, -88), (-179, -52), (-185, -26), (-187, -5), (-175, 9), (-158, 15), (-140, 23), (-118, 31), (-97, 38), (-78, 42), (-48, 40)]
WAY = {  # szerokość i długość geograficzna kolejnych punktów
    'srodmiescie': [(53.1261, 18.0037), (53.1274, 18.0051), (53.1283, 18.0061), (53.1293, 18.0034), (53.1304, 18.0005), (53.1314, 17.9980), (53.1300, 17.9963), (53.1282, 17.9983), (53.1270, 18.0006)],
    'jagiellonska': [(53.1239, 18.0042), (53.1236, 18.0075), (53.1217, 18.0066), (53.1213, 18.0047), (53.1222, 18.0035), (53.1231, 18.0019)],
    'dworzec': [(53.1330, 17.9938), (53.1345, 17.9923), (53.1351, 17.9939), (53.1336, 17.9954), (53.1327, 17.9962), (53.1319, 17.9970), (53.1320, 17.9948)],
}
comp, left = [], set(graph)
while left:  # największa spójna część sieci ulic
    q = [left.pop()]; c = list(q)
    while q:
        for v, _ in graph[q.pop()]:
            if v in left: left.discard(v); q.append(v); c.append(v)
    comp = max(comp, c, key=len)
nodes = comp; ntree = STRtree([Point(p) for p in nodes])
near = lambda p: nodes[ntree.nearest(Point(p))]
def path(a, b, avoid):
    D, P, H = {a: 0}, {}, [(0, a)]
    while H:
        d, u = heapq.heappop(H)
        if u == b: break
        if d > D[u]: continue
        for v, c in graph[u]:
            nd = d + c * (9 if v in avoid else 1)
            if nd < D.get(v, 1e18): D[v] = nd; P[v] = u; heapq.heappush(H, (nd, v))
    r = [b]
    while r[-1] != a: r.append(P[r[-1]])
    return r[::-1]
def smooth(p, step=9, r=3):
    L = LineString(p + p[:1]); n = int(L.length / step); q = [L.interpolate(i / n, normalized=True).coords[0] for i in range(n)]
    for _ in range(3): q = [tuple(sum(q[(i + k) % n][j] for k in range(-1, 2)) / 3 for j in (0, 1)) for i in range(n)]
    return q
routes = {'stare-miasto': smooth(STARE)}
for k, w in WAY.items():
    w = [near(ll(*p)) for p in w]; r, seen = [], set()
    for a, b in zip(w, w[1:] + w[:1]):
        s = path(a, b, seen); r += s[:-1]; seen.update(s[1:-1])
    i = 0  # usuwa ślepe wypady tam i z powrotem
    while i < len(r):
        if r[i - 1] == r[(i + 1) % len(r)]: del r[max(i, (i + 1) % len(r))]; del r[min(i, len(r) - 1)]; i = max(0, i - 2)
        else: i += 1
    routes[k] = smooth(r)
corr = {k: LineString(r + r[:1]) for k, r in routes.items()}
for k, l in corr.items(): print('trasa', k, round(l.length), 'm', 'prosta' if l.is_simple else 'PRZECINA SIĘ', flush=True)
if len(sys.argv) > 3:  # podgląd samych tras
    for k, r in routes.items():
        o = []
        for i in range(0, len(r), 3):
            nm = min((q[3].distance(Point(r[i])), q[4]) for q in roads if q[4] and q[1] > 4)[1]
            if not o or o[-1] != nm: o.append(nm)
        n = len(r); gap = min(math.dist(r[i], r[j]) for i in range(n) for j in range(i + 6, n) if n - j + i > 6)
        curv = max(abs(math.remainder(math.atan2(r[(i+1)%n][1]-r[i][1], r[(i+1)%n][0]-r[i][0]) - math.atan2(r[i][1]-r[i-1][1], r[i][0]-r[i-1][0]), math.tau)) for i in range(n))
        print(k, 'odstęp', round(gap), 'zakręt', round(math.degrees(curv)), o)
    sys.exit()
corridor = unary_union([l.buffer(5.2) for l in corr.values()]); prepare(corridor)

# ---------- budynki ----------
def classify(t, g):
    b, n, a = t['building'], t.get('name', ''), g.area; c = g.centroid; r = math.hypot(c.x - 100, c.y + 500)
    if n == 'Opera Nova': return 6
    if re.search('Katedra|Kościół', n) and b != 'house' or b in ('church', 'cathedral', 'chapel'): return 4
    if 'pichlerz' in n or 'Spichrze' in n or 'Młyn' in n: return 5
    if n in ('Poczta Główna', 'Pałacyk Lloyda', 'Hotel Bohema') or 'Collegium' in n: return 7
    f, fl = t.get('_f', ''), t.get('_n') or 0
    if f in ('garaż', 'budynek gospodarczy') and fl < 2: return 8
    if f in ('magazyn', 'produkcyjny', 'warsztat remontowo-naprawczy') and r > 700: return 3
    if f == 'budynek jednorodzinny' and r > 1000: return 2
    if f == 'budynek wielorodzinny' and b in ('yes', 'residential', 'apartments', 'house'): return 0 if fl < 6 and (r < 1500 or a < 420 and fl < 5) else 1
    if f in ('siedziba firmy lub firm', 'dom towarowy lub handlowy', 'szpital', 'szkoła podstawowa', 'szkoła ponadpodstawowa', 'szkoła wyższa') and r > 700: return 9
    if b in ('garage', 'garages', 'shed', 'outbuilding', 'service', 'hut', 'carport') or a < 40: return 8
    if b in ('industrial', 'warehouse', 'retail', 'supermarket', 'stadium', 'hangar', 'sports_hall') or a > 3500: return 9 if r < 1300 else 3
    if b in ('house', 'detached', 'semidetached_house', 'terrace', 'bungalow') or (a < 190 and r > 1500): return 2
    if b in ('office', 'commercial', 'hospital', 'university', 'hotel') and r > 700: return 9
    return 0 if r < 1700 and b != 'apartments' or r < 900 else 1
HB = {0: 15, 1: 16, 2: 7, 3: 8, 4: 15, 5: 13, 6: 22, 7: 14, 8: 3, 9: 15}
tiles = defaultdict(lambda: {'b': [], 'n': []}); tid = lambda x, z: (math.floor(x / T), math.floor(z / T))
R1 = lambda v: round(v * 10)
def ring(p, o): return [v for x, z in list(p.coords)[:-1] for v in (R1(x - o[0]), R1(z - o[1]))]
solid = defaultdict(list); shapes = defaultdict(list); cut = 0
for g, t in builds:
    if t['building'] in ('roof', 'houseboat', 'construction', 'no', 'ruins') or t.get('location') == 'underground': continue
    kind = classify(t, g)
    if g.intersects(corridor): g = g.difference(corridor); cut += 1
    for p in polys(make_valid(g.simplify(.3)), 9):
        a = p.area
        try: h = float(re.sub('[^0-9.]', '', t.get('height', '')) or 0) or float(t['building:levels'].split(';')[0]) * 3.2 + (1.5 if kind != 2 else .4)
        except (KeyError, ValueError): h = HB[kind] + (int(abs(p.centroid.x * 7 + p.centroid.y * 3)) % 4 - 1.5) * (2 if kind < 2 else .4)
        if t.get('_n') and not t.get('height') and kind not in (4, 6): h = t['_n'] * {0: 3.7, 1: 2.9, 2: 2.9, 3: 5, 8: 2.8}.get(kind, 3.5) + {0: 1.4, 1: 1.2, 3: 1}.get(kind, .4)
        if kind in (4, 6): h = HB[kind] if a > 250 else 8
        mr = p.minimum_rotated_rectangle; o = [f * T for f in tid(p.centroid.x, p.centroid.y)]
        gable = mr.geom_type == 'Polygon' and a / mr.area > .8 and (kind in (2, 4, 5, 7) or kind == 0 and a < 700) and h < 24
        key = tid(p.centroid.x, p.centroid.y); solid[key].append(p)
        tiles[key]['b'].append([R1(h), kind, ring(mr.exterior, o) if gable else 0, ring(p.exterior, o)]); shapes[key].append((p, mr if mr.geom_type == 'Polygon' else None, a))
print('przycięte budynki', cut, 'kafle', len(tiles), flush=True)

# ---------- powierzchnie w kaflach ----------
items = {'water': water, 'green': green, 'wood': wood, 'roads': [r[3] for r in roads], 'rails': [r[1] for r in rails]}
trs = {k: STRtree(v) for k, v in items.items()}
ptree, ztree = STRtree([Point(p) for p in trees]), STRtree([Point(p) for p in zebra])
for h, w, c, l, n in roads: tiles[tid(*l.coords[0])]
junction = STRtree([Point(p) for p, c in use.items() if c > 2]); jp = junction.geometries
os.makedirs(OUT + '/miasto', exist_ok=True)
PART, PARTS = map(int, os.environ.get('CZESC', '0/1').split('/'))  # kilka procesów może robić po części kafli
keys = sorted(k for k in tiles if all(abs(v) < 30 for v in k)); names = {}
if PART == 0:
    for f in glob.glob(OUT + '/miasto/*_*.json'):
        if tuple(map(int, os.path.basename(f)[:-5].split('_'))) not in tiles: os.remove(f)
for q in roads:
    if q[4] and q[1] > 3: names.setdefault(q[4], len(names))
def P(g, o, least=3, tol=.25): return [[ring(p.exterior, o)] + [ring(h, o) for h in p.interiors if Polygon(h).area > 2] for p in polys(make_valid(g.simplify(tol)), least)] if not g.is_empty else []
def Ls(g, o, least=2): return [[v for x, z in l.simplify(.15).coords for v in (R1(x - o[0]), R1(z - o[1]))] for l in lines(g, least)]
orto = sz.Orto(ORTO, keys, T) if ORTO else None
def build(key):
    o = (key[0] * T, key[1] * T); B = box(o[0], o[1], o[0] + T, o[1] + T); W = B.buffer(20)
    pick = lambda k: [items[k][i] for i in trs[k].query(W, 'intersects')]
    wat = make_valid(unary_union(pick('water')).simplify(.4)).intersection(W); rs = [roads[i] for i in trs['roads'].query(W, 'intersects')]
    U = lambda f, e=0: unary_union([l.intersection(W).buffer(w / 2 + e, cap_style='round', quad_segs=3) for h, w, c, l, _ in rs if f(h, w, c)])
    asph, cob, foot = U(lambda h, w, c: w > 2.5 and not c and h != 'track'), U(lambda h, w, c: w > 2.5 and c), U(lambda h, w, c: w <= 2.5 or h == 'track')
    walk = U(lambda h, w, c: w > 5 and h not in ('motorway', 'trunk', 'track'), 2.6); deck = unary_union([asph, cob, foot, walk])
    # Tor zawsze ma pod sobą nawierzchnię, także na moście
    race = corridor.intersection(W); deck = deck.union(race) if not race.is_empty else deck; walk = walk.union(race) if not race.is_empty else walk
    d = tiles[key]; sol = unary_union(solid.get(key, []) + [q for a in (-1, 0, 1) for b in (-1, 0, 1) if (a or b) for q in solid.get((key[0] + a, key[1] + b), []) if q.intersects(W)])
    wood_ = unary_union(pick('wood')).intersection(B).difference(wat); gr = unary_union(pick('green') + pick('wood')).intersection(B).difference(wat)
    keep = unary_union([deck.buffer(1), sol.buffer(1.5), wat])
    img = orto.tile(key) if orto else None; seen_trees = []
    if img is not None:
        for b, (p, mr, a) in zip(d['b'], shapes[key]):
            q = sz.roof(img, p, o, mr)
            if not q: continue
            if b[1] in (0, 2, 5, 7) and mr is not None: b[2] = ring(mr.exterior, o) if (q[1] or q[2]) and a / mr.area > .72 and a < 900 and b[0] < 240 else 0
            b.append(q[0])
        tree, grass = sz.classify(img); pad = 16; forest = unary_union(pick('wood')); block = unary_union([asph, cob, foot, walk, sol.buffer(1), wat]); prepare(block); prepare(forest)
        # Drzewa: siatka co 9 m z rozrzutem, tam gdzie zdjęcie pokazuje korony
        tm = sz.mean(tree.astype(float), 3); rnd = sz.np.random.default_rng(abs(key[0] * 977 + key[1])); g_ = sz.np.arange(4, T, 9); X, Z = sz.np.meshgrid(g_, g_); X = X + rnd.uniform(-3, 3, X.shape); Z = Z + rnd.uniform(-3, 3, Z.shape)
        ok = tm[(Z + pad).astype(int), (X + pad).astype(int)] > .55
        for x, z in zip(X[ok] + o[0], Z[ok] + o[1]):
            q = Point(x, z)
            if not block.contains(q) and not forest.contains(q): seen_trees.append(q)
        # Trawniki: komórki 5 m połączone w gładkie plamy
        c = (grass | tree)[pad:pad + T, pad:pad + T].reshape(T // 5, 5, T // 5, 5).mean((1, 3)) > .5; run = []
        for j, row in enumerate(c):
            e = sz.np.flatnonzero(sz.np.diff(sz.np.r_[0, row.astype(int), 0])); run += [box(o[0] + u * 5, o[1] + j * 5, o[0] + v * 5, o[1] + j * 5 + 5) for u, v in zip(e[::2], e[1::2])]
        if run: gr = unary_union([gr, unary_union(run).buffer(4, quad_segs=2).buffer(-6.5, quad_segs=2).buffer(2.5, quad_segs=2).simplify(1.2)]).intersection(B).difference(wat)
    d['l'] = P(B.difference(wat), o); d['w'] = P(wat.intersection(B), o); d['g'] = P(gr, o, 15, .5); d['f'] = P(wood_.difference(keep.buffer(1)), o, 60, 1.5)
    d['a'] = P(asph.intersection(B), o, .5, .12); d['c'] = P(cob.intersection(B), o, .5, .12); d['p'] = P(foot.intersection(B), o, .5, .15); d['s'] = P(walk.intersection(B), o, .5, .12)
    if not wat.is_empty:
        d['q'] = Ls(wat.boundary.intersection(B).difference(deck.buffer(.05)).difference(W.boundary.buffer(.1)), o)
        d['e'] = Ls(deck.intersection(wat).boundary.difference(wat.boundary.buffer(.3)).intersection(B), o)
        d['m'] = P(deck.intersection(wat).intersection(B), o, 1)
    js = [jp[i] for i in junction.query(W, 'intersects')]; jz = unary_union([q.buffer(11) for q in js]) if js else Point(1e7, 0)
    d['d'] = Ls(MultiLineString([l for h, w, c, l, _ in rs if h in MAIN and w > 6 and not c] or [[(0, 0), (0, .1)]]).intersection(B).difference(jz), o, 6)
    rl = [rails[i] for i in trs['rails'].query(B, 'intersects')]
    for k, tram in (('t', True), ('r', False)): d[k] = [s for q, l in rl if q == tram for s in Ls(l.intersection(B), o)]
    d['z'] = []
    for i in ztree.query(B, 'intersects'):
        q = ztree.geometries[i]; near_ = [(l.distance(q), w, l) for h, w, c, l, _ in rs if w > 5]
        if near_:
            dd, w, l = min(near_, key=lambda v: v[0])
            if dd < 1.5:
                s = l.project(q); a, b = l.interpolate(max(0, s - 1)), l.interpolate(s + 1); d['z'].append([R1(q.x - o[0]), R1(q.y - o[1]), round(math.atan2(b.y - a.y, b.x - a.x), 2), R1(w)])
    prepare(keep); d['o'] = [v for i in ptree.query(B, 'intersects') for q in [ptree.geometries[i]] if not keep.contains(q) for v in (R1(q.x - o[0]), R1(q.y - o[1]))]
    d['o'] += [v for q in seen_trees if not any(abs(q.x - ptree.geometries[i].x) + abs(q.y - ptree.geometries[i].y) < 7 for i in ptree.query(q.buffer(6))) for v in (R1(q.x - o[0]), R1(q.y - o[1]))]
    d['n'] = [[names[nm], R1(w), v] for h, w, c, l, nm in rs if nm and w > 3 for v in Ls(l.intersection(B), o, 10)]
    s = json.dumps({k: v for k, v in d.items() if v}, separators=(',', ':'))
    open(f'{OUT}/miasto/{key[0]}_{key[1]}.json', 'w').write(s)
    return len(s)
if os.environ.get('CIECIE'): keys_ = [k for k in keys if any(LineString(c).intersects(box(k[0] * T, k[1] * T, k[0] * T + T, k[1] * T + T).buffer(20)) for c in CUT)]; print('przebudowa', len(keys_))
else: keys_ = keys
# GEOS liczy poza blokadą Pythona, więc wątki naprawdę pracują równolegle
with ThreadPoolExecutor(max(2, (os.cpu_count() or 4) // 2 // PARTS)) as pool: total = sum(pool.map(build, keys_[PART::PARTS]))
if PART: sys.exit()
js = '// Wygenerowane przez tools/bydgoszcz.py. Dane mapy: (c) autorzy OpenStreetMap, licencja ODbL, https://www.openstreetmap.org/copyright\n'
js += 'export const TRASY = ' + json.dumps({k: [[round(x * K, 1), round(z * K, 1)] for x, z in r] for k, r in routes.items()}, separators=(',', ':')) + ';\n'
js += 'export const KAFLE = new Set(' + json.dumps([f'{a}_{b}' for a, b in keys], separators=(',', ':')) + ');\n'
js += 'export const ULICE = ' + json.dumps(list(names), ensure_ascii=False, separators=(',', ':')) + ';\n'
open(OUT + '/js/miasto-dane.js', 'w', encoding='utf8').write(js)
# Przebieg tras po ulicach, do podpisów
for k, r in routes.items():
    out = []
    for i, p in enumerate(r):
        c = [(roads[j][3].distance(Point(p)), roads[j][4]) for j in trs['roads'].query(Point(p).buffer(15), 'intersects') if roads[j][4]]
        nm = min(c)[1] if c else ''
        if nm and (not out or out[-1][1] != nm): out.append((round(i / len(r), 2), nm))
    print(k, out)
print('KONIEC', len(keys), 'kafli', total // 1024, 'kB')
