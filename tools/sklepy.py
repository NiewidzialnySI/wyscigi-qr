"""Prawdziwe sklepy, stacje paliw i paczkomaty z OpenStreetMap (ODbL) -> miasto/sklepy.json (jednostki gry).
Użycie: PAMIEC=zbiór.pickle python tools/sklepy.py SKLEPY.json ZADASZENIA.json KATALOG_PROJEKTU"""
import collections, json, math, os, pickle, sys
from shapely.geometry import LineString, Point, Polygon
from shapely.strtree import STRtree
import szczegoly as sz
SKL, DACH, OUT = sys.argv[1:4]; K = 2
xy = lambda p: ((p['lon'] - sz.LO) * sz.MX * K, -(p['lat'] - sz.LA) * 110950 * K); R = lambda v: round(float(v), 1)
E = json.load(open(SKL, encoding='utf8'))['elements']; D = json.load(open(DACH, encoding='utf8'))['elements']
P = pickle.load(open(os.environ['PAMIEC'], 'rb')); two = lambda g: [(x * K, y * K) for x, y, *_ in g.coords]
B = [Polygon(two(q.exterior)) for g, t in P[3] for q in getattr(g, 'geoms', [g]) if q.geom_type == 'Polygon' and t.get('building') not in ('roof', 'houseboat', 'construction', 'no', 'ruins')]; bt = STRtree(B)
roads = [(w * K, LineString(two(l))) for h, w, c, l, nm in P[4] if w > 4]; rt = STRtree([l for _, l in roads])
def road(p, r=120):
    c = [(roads[i][1].distance(p), i) for i in rt.query(p.buffer(r))]; return min(c) if c else (r, None)
def wall(p, reach):
    """Ściana budynku najbliżej punktu, najchętniej ta od ulicy: (x, z, kierunek na zewnątrz, długość ściany, przesunięcie)."""
    best = None
    for i in bt.query(p.buffer(reach)):
        b = B[i]; d = b.distance(p)
        if d > reach: continue
        c = list(b.exterior.coords)
        for a, e in zip(c, c[1:]):
            L = math.dist(a, e)
            if L < 5: continue
            s = LineString([a, e]); m = s.interpolate(min(max(s.project(p), 2.5), L - 2.5)); n = (e[1] - a[1]) / L, -(e[0] - a[0]) / L
            if b.contains(Point(m.x + n[0] * .4, m.y + n[1] * .4)): n = -n[0], -n[1]
            if any(B[j].contains(Point(m.x + n[0] * 3, m.y + n[1] * 3)) for j in bt.query(Point(m.x + n[0] * 3, m.y + n[1] * 3))): continue
            v = m.distance(p) + road(Point(m.x + n[0] * 4, m.y + n[1] * 4))[0] * .7 + (0 if d < .1 else 6)
            if best is None or v < best[0]: best = (v, m.x, m.y, math.atan2(n[1], n[0]), L, (e[0] - a[0]) / L, (e[1] - a[1]) / L, a)
    return best
kind = {'pharmacy': 'APTEKA', 'bank': 'BANK', 'fast_food': 'BAR', 'restaurant': 'RESTAURACJA', 'cafe': 'KAWIARNIA'}
sklep = {'convenience': 'SKLEP', 'supermarket': 'MARKET', 'hairdresser': 'FRYZJER', 'bakery': 'PIEKARNIA', 'florist': 'KWIATY', 'butcher': 'MIĘSO', 'alcohol': 'ALKOHOLE', 'clothes': 'ODZIEŻ', 'optician': 'OPTYK', 'beauty': 'KOSMETYKA', 'kiosk': 'KIOSK', 'newsagent': 'PRASA', 'car_repair': 'WARSZTAT', 'car_parts': 'CZĘŚCI', 'greengrocer': 'WARZYWA', 'chemist': 'DROGERIA', 'shoes': 'OBUWIE', 'books': 'KSIĘGARNIA', 'pet': 'ZOOLOGICZNY', 'jewelry': 'JUBILER', 'bicycle': 'ROWERY', 'tyres': 'OPONY', 'laundry': 'PRALNIA', 'confectionery': 'CUKIERNIA', 'furniture': 'MEBLE', 'hardware': 'NARZĘDZIA', 'car': 'AUTA', 'tattoo': 'TATUAŻ', 'copyshop': 'KSERO', 'tobacco': 'TYTOŃ'}
signs, lockers, fuel, used, skip = [], [], [], [], collections.Counter()
roofs = [Polygon([xy(p) for p in e['geometry']]) for e in D if len(e['geometry']) > 3]; taken = set()
E.sort(key=lambda e: not e.get('tags', {}).get('brand'))
for e in E:
    t = e['tags']; x, z = xy(e.get('center') or e); p = Point(x, z); a = t.get('amenity'); name = t.get('brand') or t.get('name') or ''
    if a == 'fuel':
        c = sorted((r.distance(p), i) for i, r in enumerate(roofs) if i not in taken and r.distance(p) < 80 and r.area > 160)
        r = None
        if c: taken.add(c[0][1]); r = roofs[c[0][1]].minimum_rotated_rectangle
        else:
            d, i = road(p, 500)
            if i is None: skip['stacja'] += 1; continue
            q = roads[i][1]; s = q.project(p); u, v = q.interpolate(max(0, s - 1)), q.interpolate(min(q.length, s + 1)); g = math.atan2(v.y - u.y, v.x - u.x)
            for k in (0, 8, 16, 26):
                w, n = 14, 10; m = q.interpolate(s); o = math.atan2(p.y - m.y, p.x - m.x); cx, cz = p.x + math.cos(o) * k, p.y + math.sin(o) * k
                f = Polygon([(cx + math.cos(g) * i - math.sin(g) * j, cz + math.sin(g) * i + math.cos(g) * j) for i, j in ((-w, -n), (w, -n), (w, n), (-w, n))])
                if not any(B[j].intersects(f) for j in bt.query(f)) and all(roads[j][1].distance(f) > roads[j][0] / 2 for j in rt.query(f.buffer(12))if roads[j][0] > 9): r = f; break
        if r is None: skip['stacja'] += 1; continue
        c = list(r.exterior.coords); A, C, G = c[0], c[1], c[2]; L, W = math.dist(A, C), math.dist(C, G); g = math.atan2(C[1] - A[1], C[0] - A[0])
        if L < W: L, W, g = W, L, g + math.pi / 2
        m = r.centroid; d, i = road(m, 500)
        if i is None: skip['stacja'] += 1; continue
        q = roads[i][1]; n = q.interpolate(q.project(m)); o = math.atan2(m.y - n.y, m.x - n.x); k = roads[i][0] / 2 + 4
        fuel.append([R(m.x), R(m.y), round(g, 3), R(L), R(W), (name or 'STACJA PALIW')[:18], R(n.x + math.cos(o) * k), R(n.y + math.sin(o) * k), round(o + math.pi / 2, 3)])
    elif a == 'parcel_locker':
        w = wall(p, 14); br = t.get('brand') or t.get('operator') or 'Paczkomat'; big = 7 if 'InPost' in br else 5
        if w and w[4] > 8: X, Z, g = w[1] + math.cos(w[3]) * .8, w[2] + math.sin(w[3]) * .8, w[3]
        else:
            d, i = road(p)
            if i is None: skip['paczkomat'] += 1; continue
            q = roads[i][1]; n = q.interpolate(q.project(p)); g = math.atan2(n.y - z, n.x - x); X, Z = x, z
            if d < roads[i][0] / 2 + 1.5: k = roads[i][0] / 2 + 2 - d; X, Z = x - math.cos(g) * k, z - math.sin(g) * k
        for k in (0, 7, -7, 14, -14, 21, -21): # obok siebie, nie jeden w drugim
            u, v = X - math.sin(g) * k, Z + math.cos(g) * k
            if all(math.dist((u, v), o) > 6.6 for o in used): break
        else: skip['paczkomat'] += 1; continue
        used.append((u, v)); lockers.append([R(u), R(v), round(g, 2), br, big])
    elif 'shop' in t or a in kind:
        if t.get('shop') in ('vacant', 'no'): continue
        name = name or kind.get(a) or sklep.get(t.get('shop'), ''); w = wall(p, 24)
        if not name or not w: skip['sklep'] += 1; continue
        big = t.get('shop') in ('supermarket', 'mall', 'department_store', 'doityourself'); W = min(w[4] - .6, 11 if big else 6.5); s = max(W / 2 + .2, min(w[4] - W / 2 - .2, (w[1] - w[7][0]) * w[5] + (w[2] - w[7][1]) * w[6]))
        for k in (0, W + .4, -W - .4, 2 * W + .8, -2 * W - .8):
            q = s + k
            if q < W / 2 or q > w[4] - W / 2: continue
            X, Z = w[7][0] + w[5] * q, w[7][1] + w[6] * q
            if all(abs(o[0] - X) + abs(o[1] - Z) > .8 * W + .4 for o in signs if o[2] == round(w[3], 2)): break
        else: skip['sklep'] += 1; continue
        signs.append([R(X), R(Z), round(w[3], 2), R(W), name[:26], int(big)])
json.dump({'signs': signs, 'lockers': lockers, 'fuel': fuel}, open(OUT + '/miasto/sklepy.json', 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
print('szyldy', len(signs), 'paczkomaty', len(lockers), 'stacje', len(fuel), 'z prawdziwym dachem', len(taken), 'pominięte', dict(skip))
