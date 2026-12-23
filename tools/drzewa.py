"""Składa prawdziwe drzewa w jeden plik gry: położenie i wysokość z modeli 3D GUGiK (CC BY 4.0), gatunek z Banku Danych o Lasach -> miasto/drzewa.bin.
Rekord 6 bajtów: x, z (uint16, 1/60 jednostki w kaflu), wysokość (uint8, 0,2 m), korona i gatunek (4 bity: promień co 0,5 m; 4 bity: 0 liściaste, 1 sosna, 2 świerk, 3 brzoza, 4 dąb/buk, 5 olsza).
Użycie: PAMIEC=zbiór.pickle python tools/drzewa.py KATALOG_NPY LASY.json KATALOG_PROJEKTU"""
import collections, glob, json, os, pickle, re, struct, sys, time
import numpy as np, shapely
from pyproj import Transformer
from shapely.geometry import LineString, Polygon, box, shape
from shapely.strtree import STRtree
import szczegoly as sz
SRC, LAS, OUT = sys.argv[1:4]; T = 1000; t0 = time.time(); say = lambda *a: print(round(time.time() - t0), 's', *a, flush=True)
A = np.concatenate([a for f in sorted(glob.glob(SRC + '/*.npy')) for a in [np.load(f)] if len(a)]); say('drzew', len(A))
lo, la = Transformer.from_crs(2180, 4326, always_xy=True).transform(A[:, 0], A[:, 1]); X, Z = (lo - sz.LO) * sz.MX * 2, -(la - sz.LA) * 110950 * 2; H, C = A[:, 2], A[:, 3]
W, G, F, BU, RO, *_ = pickle.load(open(os.environ['PAMIEC'], 'rb')); two = lambda g: np.array(g.coords)[:, :2] * 2
B = STRtree([Polygon(two(q.exterior)) for g, t in BU for q in getattr(g, 'geoms', [g]) if q.geom_type == 'Polygon']); P = shapely.points(X, Z)
ok = np.ones(len(P), bool); ok[B.query(P, predicate='dwithin', distance=.8)[0]] = False; say('po budynkach', ok.sum())
wat = STRtree([Polygon(two(q.exterior), [two(i) for i in q.interiors]) for g in W for q in getattr(g, 'geoms', [g]) if q.geom_type == 'Polygon']); ok[wat.query(P, predicate='intersects')[0]] = False
# Korona nad jezdnią: pień stoi przy krawędzi, nie na środku drogi
rd = [(w * 2, LineString(two(l))) for h, w, c, l, _ in RO if l.length > 1 and h not in ('footway', 'path', 'steps', 'cycleway', 'track')]; hw = np.array([w / 2 for w, _ in rd]); L = np.array([l for _, l in rd]); rt = STRtree(L)
for k in range(2):
    P = shapely.points(X, Z); i, j = rt.query(P, predicate='dwithin', distance=9); d = shapely.distance(P[i], L[j]); bad = d < hw[j] + 1.4; i, j, d = i[bad], j[bad], d[bad]
    if k: ok[i] = False; break
    q = shapely.line_interpolate_point(L[j], shapely.line_locate_point(L[j], P[i])); qx, qz = shapely.get_x(q), shapely.get_y(q); r = np.maximum(d, .01); m = (hw[j] + 1.5) / r; X[i], Z[i] = qx + (X[i] - qx) * m, qz + (Z[i] - qz) * m
P = shapely.points(X, Z); ok[B.query(P, predicate='dwithin', distance=.8)[0]] = False; say('po drogach', ok.sum())
KOD = {'SO': 1, 'MD': 1, 'ŚW': 2, 'DG': 2, 'JD': 2, 'BRZ': 3, 'DB': 4, 'BK': 4, 'GB': 4, 'OL': 5, 'TP': 5, 'OS': 5}; S = np.zeros(len(P), np.uint8)
f = [(shape(q['geometry']), KOD.get((q['properties']['species_cd'] or '').split('.')[0], 0)) for q in json.load(open(LAS)) if q['properties']['species_cd']]
st = STRtree(shapely.transform([g for g, _ in f], lambda c: np.c_[(c[:, 0] - sz.LO) * sz.MX * 2, -(c[:, 1] - sz.LA) * 110950 * 2])); i, j = st.query(P, predicate='intersects'); S[i] = np.array([k for _, k in f], np.uint8)[j]; inside = np.zeros(len(P), bool); inside[i] = True
# Lasy spoza Lasów Państwowych (Myślęcinek, prywatne): przewaga sosny, w koronach szerokich liściaste
w = STRtree([Polygon(two(q.exterior)) for g in F for q in getattr(g, 'geoms', [g]) if q.geom_type == 'Polygon']); i = np.unique(w.query(P, predicate='intersects')[0]); i = i[~inside[i]]; S[i] = np.where((H[i] > 12) & (C[i] < 3.5) & (np.sin(X[i] * .004) + np.cos(Z[i] * .005) > -.7), 1, 0); say('gatunki', np.bincount(S, minlength=6))
tiles = [tuple(map(int, k.split('_'))) for k in sorted(set(re.findall(r'"(-?\d+_-?\d+)"', open(OUT + '/js/miasto-dane.js', encoding='utf8').read())))]
tx, tz = np.floor(X / T).astype(int), np.floor(Z / T).astype(int); key = tx * 1000 + tz; o = np.lexsort((np.round(X), key)); o = o[ok[o]]; ks = key[o]; body, index = b'', []
for a, b in tiles:
    l, r = np.searchsorted(ks, [a * 1000 + b, a * 1000 + b + 1]); m = o[l:r]; x, z = X[m] - a * T, Z[m] - b * T
    # nie gęściej niż co ok. 2,5 m: w grubym lesie laser dzieli jedną koronę na kilka
    order = np.argsort(-H[m]); seen = {}; keep = []
    for n in order:
        c = (int(x[n] / 5), int(z[n] / 5))
        if any(abs(x[n] - x[v]) + abs(z[n] - z[v]) < 5.5 for i in (-1, 0, 1) for j in (-1, 0, 1) for v in seen.get((c[0] + i, c[1] + j), ())): continue
        seen.setdefault(c, []).append(n); keep.append(n)
    m, x, z = m[keep], x[keep], z[keep]; rec = np.zeros(len(m), [('x', '<u2'), ('z', '<u2'), ('h', 'u1'), ('c', 'u1')]); rec['x'], rec['z'] = np.clip(x * 60, 0, 59999), np.clip(z * 60, 0, 59999); rec['h'] = np.clip(H[m] * 5, 1, 255); rec['c'] = np.clip(np.round(C[m] * 2), 0, 15).astype(np.uint8) << 4 | S[m]
    body += rec.tobytes(); index.append((a, b, len(m)))
open(OUT + '/miasto/drzewa.bin', 'wb').write(struct.pack('<I', len(index)) + b''.join(struct.pack('<hhI', *v) for v in index) + body); say('zapisane', sum(v[2] for v in index), 'drzew', os.path.getsize(OUT + '/miasto/drzewa.bin') // 1000, 'kB; kafle bez drzew', sum(not v[2] for v in index))
