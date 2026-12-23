"""Modele 3D budynków LoD2 (GUGiK) -> prawdziwe połacie dachów w kaflach miasta (6. pole budynku).
Użycie: python tools/bryly.py KATALOG_Z_ZIP KATALOG_PROJEKTU [kafel ...]; wczytane bryły trafiają do pliku PAMIEC_BRYL"""
import glob, json, os, pickle, re, sys, zipfile
from concurrent.futures import ProcessPoolExecutor
import numpy as np, shapely
from shapely import STRtree
from shapely.geometry import Polygon
import szczegoly as sz
SRC, OUT = sys.argv[1:3]; ONLY = set(sys.argv[3:]); CACHE = os.environ['PAMIEC_BRYL']; K, T = 2, 500
POS = re.compile(r'<gml:pos[^>]*>([^<]+)<'); LIST = re.compile(r'<gml:posList[^>]*>([^<]+)<')
def ring(txt):
    e = txt.split('</gml:exterior>')[0]; v = POS.findall(e) or LIST.findall(e); a = np.array(' '.join(v).split(), float).reshape(-1, 3); return a[:-1] if len(a) > 3 and np.allclose(a[0], a[-1]) else a
def parse(job):
    f, name = job; t = zipfile.ZipFile(f).read(name).decode('utf8', 'ignore'); out = []
    for b in t.split('<bldg:Building ')[1:]:
        g, r = [], []
        for s in b.split('<bldg:boundedBy>')[1:]:
            to = g if '<bldg:GroundSurface' in s[:200] else r if '<bldg:RoofSurface' in s[:200] else None
            if to is not None: to += [q for q in (ring(p) for p in s.split('<gml:Polygon ')[1:]) if len(q) > 2]
        if not g or not r: continue
        c = np.concatenate(g + r); xz = sz.local(c); low = min(q[:, 2].min() for q in g); i = 0; o = []
        for q in g + r: o.append(np.c_[xz[i:i + len(q)], q[:, 2] - low].round(2).astype(np.float32)); i += len(q)
        out.append((o[:len(g)], o[len(g):]))
    return out
def main():
    if not os.path.exists(CACHE):
        jobs = [(f, i.filename) for f in glob.glob(SRC + '/*.zip') for i in sorted(zipfile.ZipFile(f).infolist(), key=lambda i: -i.file_size) if i.file_size > 2000]
        with ProcessPoolExecutor(3) as p: L = [b for q in p.map(parse, jobs) for b in q]
        pickle.dump(L, open(CACHE, 'wb')); print('bryły', len(L), flush=True)
    else: L = pickle.load(open(CACHE, 'rb'))
    G = [shapely.union_all([shapely.make_valid(Polygon(q[:, :2])) for q in g]) for g, _ in L]; A = shapely.area(G); tree = STRtree(G); n = [0] * 5
    for f in glob.glob(OUT + '/miasto/*_*.json'):
        key = os.path.basename(f)[:-5]
        if ONLY and key not in ONLY: continue
        d = json.load(open(f)); bs = d.get('b')
        if not bs: continue
        o = np.array(list(map(int, key.split('_')))) * T; P = [shapely.make_valid(Polygon(np.array(b[3], float).reshape(-1, 2) / 10 + o)) for b in bs]; got = {}; cover = [0.] * len(P)
        for i, p in enumerate(P):
            del bs[i][5:]
            for j in tree.query(p, 'intersects'):
                a = p.intersection(G[j]).area
                if a > 1: cover[i] += a; got.setdefault(int(j), []).append((a, i))
        mine = {}
        for j, v in got.items():
            a, i = max(v)
            if a > .5 * A[j] or a > .6 * P[i].area: mine.setdefault(i, []).append(j)
        for i, p in enumerate(P):
            n[0] += 1
            if cover[i] < .55 * p.area: continue
            b = bs[i]
            if len(b) < 5: b.append(-1)
            if i not in mine: b.append([]); n[1] += 1; continue # należy do bryły sąsiada
            R = [r for j in mine[i] for r in L[j][1]]; ys = np.concatenate([r[:, 2] for r in R]); n[2] += 1
            if ys.max() < 1.8: b.pop() if b[-1] == -1 else 0; continue
            b[0] = int(round(float(np.median(ys)) * 10)); b[2] = 0
            out = []
            for r in R:
                q = np.c_[(r[:, :2] - o) * 10, r[:, 2] * 10].round().astype(int); out.append(q.ravel().tolist()); n[3] += 1
            b.append(out)
        json.dump(d, open(f, 'w'), separators=(',', ':'))
    print('budynki', n[0], 'część sąsiada', n[1], 'z prawdziwą bryłą', n[2], 'połacie', n[3])
if __name__ == '__main__': main()
