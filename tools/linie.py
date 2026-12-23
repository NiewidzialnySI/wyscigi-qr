"""Autobusy i tramwaje według rozkładu -> miasto/linie.json. Dane: rozkład ZDMiKP (GTFS, CC0) z mkuran.pl/gtfs, ulice i tory z OpenStreetMap (ODbL).
Użycie: python tools/linie.py ROZKLAD.zip ULICE.json TORY.json KATALOG_WYCINKOW_OSM KATALOG_PROJEKTU  (uruchamiać po tools/ruch.py)
Wynik: legs – odcinki między przystankami [punkty w dm: pierwszy x, z, y, dalej różnice; światła [droga w dm, grupa]],
patterns – [linia, kierunek, odcinki, czasy od startu], days – dla każdego rodzaju dnia lista brygad [autobus?, numer, [start, wzór, dojazd do następnego kursu lub -1, ...]]."""
import collections, csv, glob, heapq, io, json, math, sys, zipfile
import numpy as np
from shapely.geometry import LineString, Point
from shapely.strtree import STRtree
import szczegoly as sz
GTFS, ULICE, TORY, OSM, OUT = sys.argv[1:6]; K = 2; DATES = ('20270113', '20270116', '20270117') # dzień roboczy, sobota, niedziela
xz = lambda p: ((p['lon'] - sz.LO) * sz.MX * K, -(p['lat'] - sz.LA) * 110950 * K)
key = lambda p: (round(p[0], 1), round(p[1], 1))
load = lambda f: json.load(open(f, encoding='utf8'))
tx, tz, G = sz.grid(OUT)
def game(x, z):
    u, v = np.clip(x / 20 - tx, 0, G.shape[1] - 1.01), np.clip(z / 20 - tz, 0, G.shape[0] - 1.01); i, j = u.astype(int), v.astype(int); f, g = u - i, v - j; a, b, c, e = G[j, i], G[j, i + 1], G[j + 1, i], G[j + 1, i + 1]
    return np.where(f + g <= 1, a + (b - a) * f + (c - a) * g, e + (c - e) * (1 - f) + (b - e) * (1 - g))
spans = [(LineString([p[i:i + 2] for i in range(0, len(p), 3)]), w, [p[i + 2] for i in range(0, len(p), 3)]) for n, w, p in load(OUT + '/miasto/obiekty.json')['bridges'] if n != 'Most kolejowy']; ST = STRtree([s[0] for s in spans])
def deck(x, z):
    b = None; P = Point(x, z)
    for i in ST.query(P.buffer(20)):
        l, w, y = spans[i]
        if l.distance(P) < w / 2: u = l.project(P, normalized=True) * (len(y) - 1); k = min(int(u), len(y) - 2); v = y[k] + (y[k + 1] - y[k]) * (u - k); b = max(b if b is not None else -99, v)
    return b

# ---------- sieci ----------
WID = {'motorway': 11, 'trunk': 10.5, 'primary': 9.5, 'secondary': 9, 'tertiary': 8, 'residential': 6.5, 'living_street': 6, 'unclassified': 6.2, 'service': 6, 'busway': 7}
class Net:
    """Graf odcinków z kierunkiem; stanem jest odcinek, więc pojazd nie zawraca w miejscu."""
    def __init__(s, ways, sharp):
        s.e, s.out, s.sharp = [], collections.defaultdict(list), sharp
        for p, w, one, cost, br in ways: # one: 1 jednokierunkowa, 0 obie strony; cost: mnożnik długości
            for a, b in zip(p, p[1:]):
                a, b = key(a), key(b)
                if a == b: continue
                L = math.dist(a, b)
                for q, r, c in ((a, b, cost), (b, a, cost if not one else cost * 6 if one == 2 else None)):
                    if c: s.out[q].append(len(s.e)); s.e.append((q, r, L, c, w, one, br, (r[0] - q[0]) / L, (r[1] - q[1]) / L))
        s.lines = [LineString(e[:2]) for e in s.e]; s.tree = STRtree(s.lines)
    def near(s, x, z, r, side):
        """Odcinki przy przystanku: kara za odległość i za przystanek po lewej."""
        P = Point(x, z); o = {}
        for i in s.tree.query(P.buffer(r)):
            d = s.lines[i].distance(P); a, b, L, c, w, one, br, ux, uz = s.e[i]
            if d <= r: o[int(i)] = d * 4 + (0 if (x - a[0]) * -uz + (z - a[1]) * ux > 0 else side) + (40 if c > 1.5 else 0) + (300 if c > 5 else 0)
        return o
    def at(s, i, P): return s.lines[i].project(Point(P)) # miejsce przystanku na odcinku
    def go(s, i0, u0, goal, limit):
        """Najkrótsza droga z odcinka i0 (od miejsca u0) do jednego z odcinków goal: {odcinek: (kara, miejsce)}."""
        best = {i0: -u0 * s.e[i0][3]}; q = [(best[i0], i0)]; prev = {}; top = (limit, None); done = set()
        if i0 in goal and goal[i0][1] > u0 + 1: top = (goal[i0][0] + (goal[i0][1] - u0) * s.e[i0][3], (i0, None))
        while q:
            v, i = heapq.heappop(q)
            if i in done: continue
            done.add(i)
            if v >= top[0]: break
            if i in goal and i != i0:
                t = v + goal[i][0] + goal[i][1] * s.e[i][3]
                if t < top[0]: top = (t, (i, 1))
            a, b, L, c, *_, ux, uz = s.e[i]
            for j in s.out[b]:
                e = s.e[j]; dot = ux * e[7] + uz * e[8]
                if dot < s.sharp:
                    if s.sharp > 0 or len(s.out[b]) > 1 and dot < -.98 and True: continue
                n = v + L * c + (0 if dot > .6 else 25 if dot > -.6 else 200)
                if n < best.get(j, 1e18): best[j] = n; prev[j] = i; heapq.heappush(q, (n, j))
        if top[1] is None: return None
        i, far = top[1]
        if far is None: return [i0]
        o = [i]
        while o[-1] != i0: o.append(prev[o[-1]])
        return o[::-1]

U = load(ULICE)['elements']; seen = {e['id'] for e in U if e['type'] == 'way'}; extra = []
for f in sorted(glob.glob(OSM + '/*.json')):
    for e in load(f)['elements']:
        t = e.get('tags', {})
        if e['type'] == 'way' and e['id'] not in seen and t.get('highway') in ('service', 'busway', 'residential', 'unclassified', 'tertiary') and e.get('geometry'): seen.add(e['id']); extra.append(e)
roads = []
for e in U + extra:
    if e['type'] != 'way': continue
    t = e['tags']; h = t['highway'].replace('_link', ''); bus = h == 'busway' or t.get('bus') in ('yes', 'designated') or t.get('psv') in ('yes', 'designated') or t.get('access') == 'bus'
    if h not in WID or t.get('area') == 'yes' or (t.get('access') in ('no', 'private') and not bus and h != 'service'): continue
    w = 6 if '_link' in t['highway'] else WID[h]
    if h in ('motorway', 'trunk', 'primary', 'secondary', 'tertiary') and t.get('lanes', '').isdigit(): w = max(3.6, int(t['lanes']) * 3.3 + .6)
    p = [xz(q) for q in e['geometry'] if q]; one = t.get('oneway') in ('yes', '-1') or t.get('junction') == 'roundabout' or h == 'motorway'
    if t.get('oneway') == '-1': p.reverse()
    if t.get('oneway:bus') == 'no' or t.get('oneway:psv') == 'no': one = 0
    cost = 1 if bus else (8 if t.get('access') in ('no', 'private') or t.get('service') in ('driveway', 'parking_aisle') else 3) if h == 'service' else {'residential': 1.35, 'living_street': 1.7, 'unclassified': 1.15, 'tertiary': 1.05}.get(h, 1)
    if len(p) > 1: roads.append((p, w * K, int(bool(one)), cost, t.get('bridge', 'no') != 'no'))
rails = []
for e in load(TORY)['elements']:
    t = e.get('tags', {})
    if e['type'] != 'way' or t.get('railway') != 'tram' or t.get('disused') == 'yes': continue
    p = [xz(q) for q in e['geometry']]; one = {'yes': 2, '-1': 2}.get(t.get('oneway'), 0)
    if t.get('oneway') == '-1': p.reverse()
    rails.append((p, 0, one, 1.3 if t.get('service') else 1, t.get('bridge', 'no') != 'no'))
NET = [Net(rails, .55), Net(roads, -.75)]
print('odcinki ulic', len(NET[1].e), 'torów', len(NET[0].e), flush=True)

# ---------- ślad między przystankami ----------
LIGHTS = load(OUT + '/miasto/znaki.json')['lights']; LT = STRtree([Point(l[:2]) for l in LIGHTS])
def soft(a, sig, step=2.):
    """Wygładzenie Gaussem; końce zostają na miejscu."""
    n = int(3 * sig / step)
    if n < 1 or len(a) < 3: return a
    k = np.exp(-.5 * (np.arange(-n, n + 1) * step / sig) ** 2); k /= k.sum(); m = min(n, len(a) - 1); L = 2 * a[0] - a[1:m + 1][::-1]; R_ = 2 * a[-1] - a[-m - 1:-1][::-1]; b = np.r_[np.repeat(L[:1], n - m), L, a, R_, np.repeat(R_[-1:], n - m)]; return np.convolve(b, k, 'valid')
def shape(kind, es, u0, u1):
    net = NET[kind]; pts, info = [], []
    for n, i in enumerate(es):
        a, b, L, c, w, one, br, ux, uz = net.e[i]; s0 = u0 if n == 0 else 0; s1 = u1 if n == len(es) - 1 else L; pts.append((a[0] + ux * s0, a[1] + uz * s0)); info.append((w, one, br))
        if n == len(es) - 1: pts.append((a[0] + ux * s1, a[1] + uz * s1))
    p = np.array(pts); d = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]
    if d[-1] < 2: return None
    s = np.linspace(0, d[-1], max(2, math.ceil(d[-1] / 2) + 1)); st = s[1]; X, Z = np.interp(s, d, p[:, 0]), np.interp(s, d, p[:, 1]); k = np.clip(np.searchsorted(d, s, 'right') - 1, 0, len(info) - 1); br = np.array([q[2] for q in info])[k]
    if kind: # autobus: prawy pas, przed skrętem w lewo lewy
        X, Z = soft(X, 5, st), soft(Z, 5, st); h = np.unwrap(np.arctan2(np.gradient(Z), np.gradient(X))) if len(X) > 2 else np.full(len(X), math.atan2(Z[-1] - Z[0], X[-1] - X[0])); w = np.array([q[0] for q in info], float)[k]; one = np.array([bool(q[1]) for q in info])[k]
        half = np.where(one, w, w / 2); n = np.maximum(1, np.round(half / 6.8)); base = np.where(one, -w / 2, 0); right = base + (n - .5) * half / n; left = base + .5 * half / n; m = int(80 / st); low = np.array([h[i:i + m].min() for i in range(len(h))]) - h
        off = np.where((low < -.8) & (n > 1) & (s > 70), left, right); off = np.r_[off[0], off[1:-1], right[-1]]; off = soft(off, 14, st); X, Z = X - np.sin(h) * off, Z + np.cos(h) * off; 
        go = np.r_[True, np.diff(X) * np.cos(h[1:]) + np.diff(Z) * np.sin(h[1:]) > .3 * st]; go[-1] = True # na ciasnym zakręcie przesunięty ślad nie może się cofać
        if not go.all(): g_ = np.flatnonzero(go); X, Z = np.interp(np.arange(len(X)), g_, X[g_]), np.interp(np.arange(len(Z)), g_, Z[g_])
        X, Z = soft(X, 4, st), soft(Z, 4, st)
        for n_, i, u in ((0, es[0], u0), (-1, es[-1], u1)): # koniec śladu dokładnie tam, gdzie zaczyna się następny
            a, _, L, _, w_, o_, _, ux, uz = net.e[i]; h_ = w_ if o_ else w_ / 2; m_ = max(1, round(h_ / 6.8)); f_ = (-w_ / 2 if o_ else 0) + (m_ - .5) * h_ / m_; t_ = np.clip(1 - np.abs(s - s[n_]) / min(24, s[-1]), 0, 1); t_ = t_ * t_ * (3 - 2 * t_); X, Z = X + (a[0] + ux * u - uz * f_ - X[n_]) * t_, Z + (a[1] + uz * u + ux * f_ - Z[n_]) * t_
    else: X, Z = soft(X, 3, st), soft(Z, 3, st)
    Y = game(X, Z)
    if br.any():
        i = 0
        while i < len(X):
            if not br[i]: i += 1; continue
            j = i
            while j + 1 < len(X) and br[j + 1]: j += 1
            a, b = max(0, i - 1), min(len(X) - 1, j + 1); y0, y1 = Y[a], Y[b]
            for q in range(i, j + 1): v = deck(X[q], Z[q]); Y[q] = v if v is not None else max(Y[q], y0 + (y1 - y0) * (q - a) / max(1, b - a))
            for dr, q in ((-1, i), (1, j)): # łagodny wjazd na most
                while 0 <= q + dr < len(X) and Y[q + dr] < Y[q] - .06 * st: Y[q + dr] = Y[q] - .06 * st; q += dr
            i = j + 1
    if kind: Y = np.maximum(soft(Y, 3, st), Y - .15)
    P = np.c_[X, Z, Y]; keep = [0]; i = 1
    while i < len(P) - 1: # uproszczenie: odchyłka do 12 cm
        a = P[keep[-1]]; e = P[i + 1]; m = P[keep[-1] + 1:i + 1]; v = e - a; L = math.hypot(v[0], v[1]) or 1; t = ((m[:, 0] - a[0]) * v[0] + (m[:, 1] - a[1]) * v[1]) / L / L
        if L > 90 or np.abs((m[:, 0] - a[0]) * v[1] - (m[:, 1] - a[1]) * v[0]).max() / L > .22 or np.abs(a[2] + v[2] * t - m[:, 2]).max() > .2: keep.append(i)
        i += 1
    P = P[keep + [len(P) - 1]]; q = np.round(P * 5).astype(int); flat = [*q[0], *np.diff(q, axis=0).ravel()]; real = q / 5.; line = LineString(real[:, :2]); lamps = {}
    for i in LT.query(line.buffer(17)): # sygnalizatory po prawej, zwrócone do nadjeżdżających
        x, z, a = LIGHTS[i]; Q = Point(x, z); t = line.project(Q); A, B = line.interpolate(max(0, t - 2)), line.interpolate(min(line.length, t + 2)); hd = math.atan2(B.y - A.y, B.x - A.x); v = (x - A.x) * -math.sin(hd) + (z - A.y) * math.cos(hd)
        if math.cos(hd - a) > .8 and 0 < v < 17 and 4 < t < line.length - 4 and all(abs(t - o) > 16 for o in lamps): lamps[round(t, 1)] = 0 if math.cos(2 * a) > 0 else 1
    return [[int(v) for v in flat], [[int(t * 5), g] for t, g in sorted(lamps.items())] if kind else []], line.length

# ---------- rozkład ----------
z = zipfile.ZipFile(GTFS); table = lambda n: csv.DictReader(io.TextIOWrapper(z.open(n), 'utf-8-sig')); sec = lambda t: sum(int(v) * k for v, k in zip(t.split(':'), (3600, 60, 1)))
lines = {r['route_id']: (r['route_short_name'], int(r['route_type'] != '0'), r.get('route_color') or '0044bb') for r in table('routes.txt') if r['route_type'] in ('0', '3')}
stop = {r['stop_id']: xz({'lat': float(r['stop_lat']), 'lon': float(r['stop_lon'])}) for r in table('stops.txt')}; days = collections.defaultdict(set)
for r in table('calendar_dates.txt'):
    if r['date'] in DATES: days[r['service_id']].add(DATES.index(r['date']))
trips = {r['trip_id']: (r['route_id'], r['trip_headsign'].split(' - ')[0], days[r['service_id']], r['block_id'], r['block_short_name']) for r in table('trips.txt') if r['route_id'] in lines and days.get(r['service_id'])}
seq = collections.defaultdict(list)
with z.open('stop_times.txt') as f:
    q = csv.reader(io.TextIOWrapper(f, 'utf-8-sig')); hd = next(q); it, iss, iq, idp = (hd.index(c) for c in ('trip_id', 'stop_id', 'stop_sequence', 'departure_time'))
    for r in q:
        if r[it] in trips: seq[r[it]].append((int(r[iq]), r[iss], sec(r[idp])))
print('kursy', len(seq), flush=True)
goals, hop, legs, size, index, memo = {}, {}, [], [], {}, {}
def goal(kind, s):
    if (kind, s) not in goals:
        n = NET[kind]; c = n.near(*stop[s], 90 if kind else 60, 90 if kind else 60); top = sorted(c.items(), key=lambda q: q[1])[:14]; goals[kind, s] = {i: (v, min(max(n.at(i, stop[s]), .5), n.e[i][2] - .5) if n.e[i][2] > 1 else n.e[i][2] / 2) for i, v in top}
    return goals[kind, s]
def leg(kind, i, u, s, limit):
    """Dojazd z miejsca u na odcinku i do przystanku s -> (numer śladu, odcinek, miejsce)."""
    k = (kind, i, round(u, 1), s)
    if k not in hop:
        g = goal(kind, s); es = NET[kind].go(i, u, g, limit) if g else None; hop[k] = None
        if es:
            v = g[es[-1]][1]; kk = (kind, tuple(es), round(u, 1), round(v, 1))
            if kk not in index:
                r = shape(kind, es, u, v); index[kk] = len(legs) if r else None
                if r: legs.append(r[0]); size.append(r[1])
            if index[kk] is not None: hop[k] = index[kk], es[-1], v
    return hop[k]
bad = collections.Counter()
def trace(kind, ids):
    """Kurs -> spójne części: [pierwszy przystanek, ślady, początek, koniec]."""
    if (kind, ids) in memo: return memo[kind, ids]
    out, cur, n = [], None, 0
    while n < len(ids) - 1:
        if cur is None:
            best = None # przystanek początkowy: ten odcinek, z którego najbliżej do następnego
            for i, (c, u) in goal(kind, ids[n]).items():
                g = leg(kind, i, u, ids[n + 1], 4 * math.dist(stop[ids[n]], stop[ids[n + 1]]) + 2500)
                if g:
                    v = c + size[g[0]] + goal(kind, ids[n + 1])[g[1]][0]
                    if best is None or v < best[0]: best = v, g, (i, u)
            if not best: n += 1; continue
            cur = [n, [best[1][0]], best[2], best[1][1:]]
        else:
            g = leg(kind, *cur[3], ids[n + 1], 4 * math.dist(stop[ids[n]], stop[ids[n + 1]]) + 2500)
            if not g: out.append(cur); cur = None; bad[ids[n], ids[n + 1]] += 1; continue
            cur[1].append(g[0]); cur[3] = g[1:]
        n += 1
    if cur: out.append(cur)
    memo[kind, ids] = out; return out
def spread(t, d):
    """Rozkład ma dokładność do minuty: przystanki z tą samą minutą dostają czasy w proporcji do drogi."""
    o = list(map(float, t)); i = 0
    while i < len(t):
        j = i
        while j + 1 < len(t) and t[j + 1] == t[i]: j += 1
        for k in range(i + 1, j + 1): o[k] = t[i] + (60 * (d[k] - d[i]) / max(1, d[j + 1] - d[i]) if j + 1 < len(t) else (d[k] - d[i]) / 16)
        i = j + 1
    return [round(v) for v in o]
patterns, pix, blocks = [], {}, collections.defaultdict(list)
for tid, q in seq.items():
    q.sort(); r, head, dd, b, brig = trips[tid]; ln, kind, _ = lines[r]; ids = tuple(s for _, s, _ in q)
    for first, ls, start, end in trace(kind, ids):
        t = [v for _, _, v in q[first:first + len(ls) + 1]]; d = np.r_[0, np.cumsum([size[i] for i in ls])]; t = spread(t, d); k = (ln, head, tuple(ls), tuple(v - t[0] for v in t))
        if k not in pix: pix[k] = len(patterns); patterns.append([ln, head, ls, list(k[3])])
        for day in dd: blocks[day, b].append((t[0], t[-1], pix[k], start, end, ids[first], ids[first + len(ls)], kind, ln, brig))
out = [[], [], []]; joined = lone = 0; rest = {}
for (day, b), v in sorted(blocks.items()):
    v.sort(); flat = []
    for a, n in zip(v, v[1:] + [None]):
        c = -1
        if n and n[0] - a[1] < 2400: # między kursami ten sam pojazd zawraca na pętli
            k = (a[7], a[4], n[3])
            if k not in rest:
                i, u = a[4]; j, w = n[3]; es = NET[a[7]].go(i, u, {j: (0, w)}, 6000); rest[k] = -1
                if es:
                    g = shape(a[7], es, u, w)
                    if g: rest[k] = len(legs); legs.append(g[0]); size.append(g[1])
                elif (i, round(u)) == (j, round(w)): rest[k] = -2 # ten sam przystanek
            c = rest[k]; joined += c != -1; lone += c == -1
        flat += [a[0], a[2], c]
    out[day].append([v[0][7], v[0][9], flat])
json.dump({'colors': {ln: c for ln, _, c in lines.values()}, 'legs': legs, 'patterns': patterns, 'days': out}, open(OUT + '/miasto/linie.json', 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
print('ślady', len(legs), 'km', round(sum(size) / 2000), 'wzory', len(patterns), 'brygady', [len(o) for o in out], 'nawroty', joined, 'bez nawrotu', lone, 'przerwane', len(bad), bad.most_common(6), 'światła', sum(len(l[1]) for l in legs))
long = [(round(size[g[0]] / max(1, math.dist(stop[k[3]], (NET[k[0]].e[k[1]][0]))), 1), k[3], round(size[g[0]])) for k, g in hop.items() if g and size[g[0]] > 900]; print('najbardziej okrężne', sorted(long, reverse=True)[:15])
