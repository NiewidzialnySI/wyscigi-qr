"""Nawierzchnie parkingów z OpenStreetMap (ODbL) pocięte na kafle -> miasto/place.json: {kafel: [[x, z, ...] w 1/5 jednostki od rogu kafla]}.
Użycie: PAMIEC=zbiór.pickle python tools/place.py PARKINGI.json KATALOG_PROJEKTU"""
import collections, json, math, os, pickle, re, sys
from shapely import make_valid
from shapely.geometry import Polygon, box
from shapely.ops import unary_union
from shapely.strtree import STRtree
import szczegoly as sz
SRC, OUT = sys.argv[1:3]; T = 1000; xy = lambda p: ((p['lon'] - sz.LO) * sz.MX * 2, -(p['lat'] - sz.LA) * 110950 * 2)
E = json.load(open(SRC, encoding='utf8'))['elements']; tiles = set(re.findall(r'"(-?\d+_-?\d+)"', open(OUT + '/js/miasto-dane.js', encoding='utf8').read()))
P = [make_valid(Polygon([xy(p) for p in e['geometry']])) for e in E if e['type'] == 'way' and e['tags'].get('amenity') and len(e.get('geometry', [])) > 3 and e['tags'].get('parking') not in ('underground', 'multi-storey', 'rooftop', 'garage_boxes')]
BU = pickle.load(open(os.environ['PAMIEC'], 'rb'))[3]; B = [Polygon([(x * 2, y * 2) for x, y, *_ in q.exterior.coords]) for g, _ in BU for q in getattr(g, 'geoms', [g]) if q.geom_type == 'Polygon']; bt = STRtree(B); U = unary_union([p.buffer(.4, join_style=2) for p in P]); out = collections.defaultdict(list)
for u in getattr(U, 'geoms', [U]):
    u = u.difference(unary_union([B[i] for i in bt.query(u)])) if len(bt.query(u)) else u; a, b, c, d = u.bounds if not u.is_empty else (0, 0, -1, -1)
    for i in range(math.floor(a / T), math.floor(c / T) + 1):
        for j in range(math.floor(b / T), math.floor(d / T) + 1):
            q = u.intersection(box(i * T, j * T, i * T + T, j * T + T))
            for g in getattr(q, 'geoms', [q]):
                if g.geom_type == 'Polygon' and g.area > 12 and f'{i}_{j}' in tiles: out[f'{i}_{j}'].append([[round((v - o) * 5) for x, y in r.coords[:-1] for v, o in ((x, i * T), (y, j * T))] for r in [g.simplify(.3).exterior, *(h for h in g.simplify(.3).interiors if Polygon(h).area > 20)]])
json.dump(out, open(OUT + '/miasto/place.json', 'w'), separators=(',', ':')); print(sum(map(len, out.values())), 'placów', os.path.getsize(OUT + '/miasto/place.json') // 1000, 'kB')
