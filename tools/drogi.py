"""Sieć ulic dla ruchu ulicznego -> miasto/drogi.json. Dane: OpenStreetMap (ODbL).
Użycie: BDOT=KATALOG python tools/drogi.py ULICE.json KATALOG_PROJEKTU  (uruchamiać po tools/ruch.py, bo korzysta ze świateł w znaki.json)
Odcinek: [węzeł od, węzeł do, szerokość, jednokierunkowa, km/h, most, punkty w dm od pierwszego, światła [droga, kierunek, grupa], ranga ulicy 0–7 (8: rondo), ograniczenie prędkości według przepisów, znak na początku i na końcu [0 brak, 1 ustąp pierwszeństwa, 2 stop], nawierzchnia 0 asfalt, 1 kostka lub bruk, 2 gruntowa]"""
import collections, json, math, os, re, sys
from shapely.geometry import LineString, Point
from shapely.strtree import STRtree
import szczegoly as sz
SRC, OUT = sys.argv[1:3]; K = 2
U = json.load(open(SRC, encoding='utf8'))['elements']
xz = lambda p: ((p['lon'] - sz.LO) * sz.MX * K, -(p['lat'] - sz.LA) * 110950 * K)
key = lambda p: (round(p[0], 1), round(p[1], 1))
tiles = set(re.findall(r'"(-?\d+_-?\d+)"', open(OUT + '/js/miasto-dane.js', encoding='utf8').read()))
inside = lambda p: f'{math.floor(p[0] / 1000)}_{math.floor(p[1] / 1000)}' in tiles
J = sz.Jezdnie(os.environ.get('BDOT')); WID = {**sz.KLASA, 'pedestrian': 6} # deptak tylko tam, gdzie wolno wjechać autem
LIM = {'pedestrian': 20, 'motorway': 120, 'trunk': 90, 'living_street': 20, 'residential': 40}
RANK = {h: i for i, h in enumerate(['living_street', 'residential', 'unclassified', 'tertiary', 'secondary', 'primary', 'trunk', 'motorway'])}; RANK['pedestrian'] = 0; LAW = {'pedestrian': 20, 'motorway': 140, 'trunk': 100, 'living_street': 20}
def wolno(t):
    """Czy zwykłe auto może tędy jechać: liczy się najdokładniejsze oznaczenie; bez niego deptak jest zamknięty."""
    for k in ('motorcar', 'motor_vehicle', 'vehicle', 'access'):
        if t.get(k): return t[k] not in ('no', 'private', 'permit', 'delivery', 'agricultural', 'forestry', 'emergency')
    return t.get('highway') != 'pedestrian'
ways, use = [], collections.Counter()
for e in U:
    if e['type'] != 'way': continue
    t = e['tags']; h = t['highway'].replace('_link', ''); w = WID.get(h, 6)
    if h not in WID or not wolno(t) or t.get('area') == 'yes' or (h == 'pedestrian' and t.get('name') == 'Długa'): continue # Długą zamyka pięć stałych słupków przy Jana Kazimierza
    p = [xz(q) for q in e['geometry'] if q]
    if t.get('oneway') == '-1': p.reverse()
    if len(p) < 2: continue
    w, naw = J(t, LineString([(x / K, z / K) for x, z in p])) if h != 'pedestrian' else (w, 'k')
    if naw == 'p' and h in ('residential', 'living_street', 'unclassified'): t = {**t, 'maxspeed': t.get('maxspeed', '30')} # po gruntowej nikt nie pędzi
    m = t.get('maxspeed', ''); v = int(m) if m.isdigit() else LIM.get(h, 50)
    ways.append((p, w * K, int(t.get('oneway') in ('yes', '-1') or t.get('junction') == 'roundabout' or h == 'motorway'), v, int(t.get('bridge', 'no') != 'no'), 8 if t.get('junction') == 'roundabout' else RANK[h], v if m.isdigit() else LAW.get(h, 50), 'ackp'.index(naw) and (2 if naw == 'p' else 1)))
    for q in p: use[key(q)] += 1
    use[key(p[0])] += 1; use[key(p[-1])] += 1
# Jednokierunkowe ślepe końce: auto nie ma którędy zjechać albo skąd wjechać, więc odcinek odpada (oprócz skraju mapy)
def przytnij(ways):
    kawalki = []
    for w in ways:
        p = w[0]; cut = [0] + [i for i in range(1, len(p) - 1) if use[key(p[i])] > 1] + [len(p) - 1]
        kawalki += [(p[a:b + 1], *w[1:]) for a, b in zip(cut, cut[1:]) if b > a]
    n0 = len(kawalki); kawalki = [w for w in kawalki if w[4] or not przez(w[0])]; print('przez budynki', n0 - len(kawalki))
    kraj = lambda q: not all(inside((q[0] + a, q[1] + b)) for a in (-60, 60) for b in (-60, 60)); usun = 0
    while True:
        ma, do = collections.Counter(), collections.Counter()
        for w in kawalki:
            a, b = key(w[0][0]), key(w[0][-1]); ma[a] += 1; do[b] += 1
            if not w[2]: ma[b] += 1; do[a] += 1
        zle = [w for w in kawalki if w[2] and key(w[0][0]) != key(w[0][-1]) and ((not ma[key(w[0][-1])] and not kraj(w[0][-1])) or (not do[key(w[0][0])] and not kraj(w[0][0])))]
        if not zle: print('ślepe jednokierunkowe', usun); return kawalki
        usun += len(zle); z = set(map(id, zle)); kawalki = [w for w in kawalki if id(w) not in z]
if os.environ.get('PAMIEC'): # odcinek przecinający budynek: gra ma tam ścianę, więc nikt tędy nie jeździ
    import pickle
    BU = [q.buffer(-.4) for g, t in pickle.load(open(os.environ['PAMIEC'], 'rb'))[3] if t.get('building') not in ('roof', 'construction', 'no', 'ruins') for q in getattr(g, 'geoms', [g]) if q.geom_type == 'Polygon']; bu = STRtree(BU)
    def przez(p):
        l = LineString([(x / K, z / K) for x, z in p]); return any(BU[i].intersection(l).length > 1.5 for i in bu.query(l))
else: przez = lambda p: False
ways = przytnij(ways)
nodes, edges, lines = {}, [], []
for p, w, one, v, br, rank, law, naw in ways:
    cut = [0] + [i for i in range(1, len(p) - 1) if use[key(p[i])] > 1] + [len(p) - 1]
    for a, b in zip(cut, cut[1:]):
        q = p[a:b + 1]; l = LineString(q)
        if l.length < 1 or not all(map(inside, q)): continue
        s = list(l.simplify(.3).coords); d = [round(s[0][0] * 5), round(s[0][1] * 5)]; X, Z = d
        for x, z in s[1:]: x, z = round(x * 5), round(z * 5); d += [x - X, z - Z]; X, Z = x, z
        ends = [nodes.setdefault(key(q[i]), len(nodes)) for i in (0, -1)]
        edges.append([*ends, round(w, 1), one, v, br, d, [], rank, law, [0, 0], naw]); lines.append(LineString(s))
tree = STRtree(lines); hung = 0
for x, z, a in json.load(open(OUT + '/miasto/znaki.json', encoding='utf8'))['lights']:
    P = Point(x, z); best = None
    for i in tree.query(P.buffer(26)):
        l = lines[i]; s = l.project(P); A, B = l.interpolate(max(0, s - 1)), l.interpolate(min(l.length, s + 1)); c = math.cos(math.atan2(B.y - A.y, B.x - A.x) - a); d = l.distance(P)
        if abs(c) < .8 or (edges[i][3] and c < 0) or (best and d >= best[0]): continue
        best = d, i, round(s if c > 0 else l.length - s, 1), 1 if c > 0 else -1
    if best: edges[best[1]][7].append([best[2], best[3], 0 if math.cos(2 * a) > 0 else 1]); hung += 1
marks = 0
for x, z, _, codes in json.load(open(OUT + '/miasto/znaki.json', encoding='utf8'))['signs']:
    k = 2 if 'B-20' in codes else 1 if 'A-7' in codes else 0
    if not k: continue
    P = Point(x, z); best = None
    for i in tree.query(P.buffer(24)):
        l = lines[i]; s = l.project(P); A, B = l.interpolate(max(0, s - 1)), l.interpolate(min(l.length, s + 1)); d = l.distance(P); c = (B.x - A.x) * (z - A.y) - (B.y - A.y) * (x - A.x)
        dirs = 1 if edges[i][3] or c > 0 else -1; left = l.length - s if dirs > 0 else s # znak stoi po prawej stronie jadącego, tuż przed skrzyżowaniem
        if left > 44 or edges[i][8] == 8: continue
        if not best or d < best[0]: best = d, i, dirs
    if best: e = edges[best[1]][10]; j = 1 if best[2] > 0 else 0; e[j] = max(e[j], k); marks += 1
print('znaki pierwszeństwa', marks)
json.dump({'n': len(nodes), 'e': edges}, open(OUT + '/miasto/drogi.json', 'w', encoding='utf8'), separators=(',', ':'))
print('odcinki', len(edges), 'węzły', len(nodes), 'km', round(sum(l.length for l in lines) / 2000), 'światła', hung, 'mosty', sum(e[5] for e in edges))
