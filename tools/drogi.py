"""Sieć ulic dla ruchu ulicznego -> miasto/drogi.json. Dane: OpenStreetMap (ODbL).
Użycie: python tools/drogi.py ULICE.json KATALOG_PROJEKTU  (uruchamiać po tools/ruch.py, bo korzysta ze świateł w znaki.json)
Odcinek: [węzeł od, węzeł do, szerokość, jednokierunkowa, km/h, most, punkty w dm od pierwszego, światła [droga, kierunek, grupa], ranga ulicy 0–7 (8: rondo), ograniczenie prędkości według przepisów, znak na początku i na końcu [0 brak, 1 ustąp pierwszeństwa, 2 stop]]"""
import collections, json, math, re, sys
from shapely.geometry import LineString, Point
from shapely.strtree import STRtree
import szczegoly as sz
SRC, OUT = sys.argv[1:3]; K = 2
U = json.load(open(SRC, encoding='utf8'))['elements']
xz = lambda p: ((p['lon'] - sz.LO) * sz.MX * K, -(p['lat'] - sz.LA) * 110950 * K)
key = lambda p: (round(p[0], 1), round(p[1], 1))
tiles = set(re.findall(r'"(-?\d+_-?\d+)"', open(OUT + '/js/miasto-dane.js', encoding='utf8').read()))
inside = lambda p: f'{math.floor(p[0] / 1000)}_{math.floor(p[1] / 1000)}' in tiles
WID = {'motorway': 11, 'trunk': 10.5, 'primary': 9.5, 'secondary': 9, 'tertiary': 8, 'residential': 6.5, 'living_street': 6, 'unclassified': 6.2}
LIM = {'motorway': 120, 'trunk': 90, 'living_street': 20, 'residential': 40}
RANK = {h: i for i, h in enumerate(['living_street', 'residential', 'unclassified', 'tertiary', 'secondary', 'primary', 'trunk', 'motorway'])}; LAW = {'motorway': 140, 'trunk': 100, 'living_street': 20}
ways, use = [], collections.Counter()
for e in U:
    if e['type'] != 'way': continue
    t = e['tags']; h = t['highway'].replace('_link', ''); w = 6 if '_link' in t['highway'] else WID[h]
    if t.get('access') in ('no', 'private') or t.get('area') == 'yes': continue
    if h in ('motorway', 'trunk', 'primary', 'secondary', 'tertiary') and t.get('lanes', '').isdigit(): w = max(3.6, int(t['lanes']) * 3.3 + .6)
    p = [xz(q) for q in e['geometry'] if q]
    if t.get('oneway') == '-1': p.reverse()
    if len(p) < 2: continue
    m = t.get('maxspeed', ''); v = int(m) if m.isdigit() else LIM.get(h, 50)
    ways.append((p, w * K, int(t.get('oneway') in ('yes', '-1') or t.get('junction') == 'roundabout' or h == 'motorway'), v, int(t.get('bridge', 'no') != 'no'), 8 if t.get('junction') == 'roundabout' else RANK[h], v if m.isdigit() else LAW.get(h, 50)))
    for q in p: use[key(q)] += 1
    use[key(p[0])] += 1; use[key(p[-1])] += 1
nodes, edges, lines = {}, [], []
for p, w, one, v, br, rank, law in ways:
    cut = [0] + [i for i in range(1, len(p) - 1) if use[key(p[i])] > 1] + [len(p) - 1]
    for a, b in zip(cut, cut[1:]):
        q = p[a:b + 1]; l = LineString(q)
        if l.length < 1 or not all(map(inside, q)): continue
        s = list(l.simplify(.3).coords); d = [round(s[0][0] * 5), round(s[0][1] * 5)]; X, Z = d
        for x, z in s[1:]: x, z = round(x * 5), round(z * 5); d += [x - X, z - Z]; X, Z = x, z
        ends = [nodes.setdefault(key(q[i]), len(nodes)) for i in (0, -1)]
        edges.append([*ends, round(w, 1), one, v, br, d, [], rank, law, [0, 0]]); lines.append(LineString(s))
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
