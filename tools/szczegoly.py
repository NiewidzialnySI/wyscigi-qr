"""Szczegóły do mapy: BDOT10k (piętra, funkcje, drogi) i ortofotomapa (kolory dachów, drzewa, trawniki). Dane: GUGiK, geoportal.gov.pl."""
import functools, glob, math, os, re, sqlite3
import numpy as np, shapely
from PIL import Image
from pyproj import Transformer

LA, LO = 53.1222, 18.0003
MX = 111320 * math.cos(math.radians(LA))
TO, BACK = Transformer.from_crs(4326, 2180, always_xy=True), Transformer.from_crs(2180, 4326, always_xy=True)
def local(c): lo, la = BACK.transform(c[:, 0], c[:, 1]); return np.c_[(np.asarray(lo) - LO) * MX, -(np.asarray(la) - LA) * 110950]

def layer(folder, name, fields):
    f = glob.glob(f'{folder}/*{name}.gpkg')[0]; rows = sqlite3.connect(f).execute(f'select geometria,{",".join(fields)} from "{name}"').fetchall(); geo = []
    for r in rows: b = r[0]; geo.append(b[8 + (0, 32, 48, 48, 64)[b[3] >> 1 & 7]:])
    return list(zip(shapely.transform(shapely.force_2d(shapely.from_wkb(geo)), local), [r[1:] for r in rows]))

KLASA = {'motorway': 11, 'trunk': 10.5, 'primary': 9.5, 'secondary': 9, 'tertiary': 7, 'residential': 5.8, 'living_street': 5, 'unclassified': 5.5}
ZIEMNA = {'unpaved', 'gravel', 'ground', 'dirt', 'sand', 'fine_gravel', 'compacted', 'grass', 'earth', 'mud', 'pebblestone'}
BRUK, KOSTKA = {'sett', 'cobblestone', 'unhewn_cobblestone'}, {'paving_stones', 'grass_paver', 'bricks'}
class Jezdnie:
    """Szerokość jezdni w metrach i nawierzchnia (a asfalt, c bruk, k kostka, p gruntowa): najpierw pomiar z BDOT10k, potem opis w OpenStreetMap, na końcu klasa ulicy."""
    def __init__(self, folder=None):
        from shapely.strtree import STRtree
        self.b = layer(folder, 'OT_SKJZ_L', ['SZEROKOSCNAWIERZCHNI', 'MATERIALNAWIERZCHNI', 'POLOZENIE']) if folder else []; self.t = STRtree([g for g, _ in self.b])
    def pomiar(self, l):
        """Najbliższa równoległa oś z BDOT w pięciu miejscach ulicy: mediana szerokości i najczęstszy materiał."""
        import collections
        w, m = [], collections.Counter()
        for f in (.1, .3, .5, .7, .9):
            s = l.length * f; p, u, v = l.interpolate(s), l.interpolate(max(0, s - 2)), l.interpolate(min(l.length, s + 2)); a = math.atan2(v.y - u.y, v.x - u.x); best = None
            for k in self.t.query(p.buffer(6)):
                g, q = self.b[k]; e = g.distance(p)
                if e > 6 or (best and e >= best[0]): continue
                r = g.project(p); c, d = g.interpolate(max(0, r - 2)), g.interpolate(min(g.length, r + 2))
                if abs(math.sin(math.atan2(d.y - c.y, d.x - c.x) - a)) < .35: best = e, q
            if best:
                if best[1][0]: w.append(best[1][0])
                m[best[1][1]] += 1
        return sorted(w)[len(w) // 2] if w else None, m.most_common(1)[0][0] if m else None
    def __call__(self, t, l):
        h = t['highway']; link = '_link' in h; h = h.replace('_link', ''); w, mat = self.pomiar(l) if self.b else (None, None); one = t.get('oneway') in ('yes', '-1') or t.get('junction') == 'roundabout' or h == 'motorway'
        n = int(t['lanes']) if t.get('lanes', '').isdigit() else 0; s = t.get('surface', '').split(':')[0]
        naw = 'p' if s in ZIEMNA else 'c' if s in BRUK else 'k' if s in KOSTKA else 'a' if s else {'bruk': 'c', 'kostka kamienna': 'c', 'kostka prefabrykowana': 'k', 'grunt naturalny': 'p', 'tłuczeń': 'p', 'żwir': 'p'}.get(mat, 'a')
        try: w = float(t['width'].replace(',', '.').replace('m', '')) if t.get('width') else w
        except ValueError: pass
        if not w: w = n * 3.3 + .6 if n and (h in ('motorway', 'trunk', 'primary', 'secondary', 'tertiary')) else 5.5 if link else KLASA.get(h, 5.5)
        if n: w = min(max(w, 2.75 * n), 3.9 * n + (1.6 if n < 3 else 0)) # pasy ruchu muszą się zmieścić, ale nie puchną
        return round(min(max(w, 3.5 if one else 4.6 if naw != 'p' else 4), 24), 1), naw

def mean(x, k):
    c = np.pad(x, ((k + 1, k), (k + 1, k)), 'edge').cumsum(0).cumsum(1); n = 2 * k + 1
    return (c[n:, n:] - c[:-n, n:] - c[n:, :-n] + c[:-n, :-n]) / n / n
def classify(a):
    """Maski drzew i trawy na zdjęciu 1 m/piksel: zieleń, faktura i jasność."""
    a = a.astype(np.float64); r, g, b = a[..., 0], a[..., 1], a[..., 2]; L = a.mean(-1); Lm = mean(L, 3)
    sd = np.sqrt(np.maximum(0, mean(L * L, 3) - Lm * Lm)); warm, rg = mean(g - b, 2), mean(r - g, 2)
    tree = (warm > 8.5) & (rg < 13) & (Lm < 109) & (sd > 7)
    return tree, (warm > 17) & (rg < 7) & (sd < 12) & (Lm >= 80) & (Lm < 132) & ~tree

def grid(folder):
    """Siatka terenu gry: x0, z0, wysokości w jednostkach gry."""
    import gzip
    d = np.frombuffer(gzip.decompress(open(folder + '/miasto/teren.bin', 'rb').read()), '<i2'); w, h = int(d[2]), int(d[3]); return int(d[0]), int(d[1]), np.cumsum(d[4:].reshape(h, w).astype(np.int32), 1) / 50.

class Orto:
    def __init__(self, folder, keys, T):
        self.T = T; self.have = {os.path.basename(f)[:-4] for f in glob.glob(folder + '/*.jpg')}
        self.load = functools.lru_cache(6)(lambda k: np.asarray(Image.open(f'{folder}/{k}.jpg').convert('RGB')))
        k = np.array(keys, float) * T; pt = lambda dx, dz: np.array(TO.transform(LO + (k[:, 0] + dx) / MX, LA - (k[:, 1] + dz) / 110950)).T
        o, u, v = pt(0, 0), pt(T, 0), pt(0, T); self.aff = {tuple(q): (o[i], (u[i] - o[i]) / T, (v[i] - o[i]) / T) for i, q in enumerate(keys)}
    def tile(self, key, pad=16):
        """Zdjęcie kafla w układzie gry: [z, x], 1 m na piksel, z marginesem."""
        o, u, v = self.aff[key]; s = np.arange(-pad, self.T + pad) + .5; X = o[0] + s[None] * u[0] + s[:, None] * v[0]; Y = o[1] + s[None] * u[1] + s[:, None] * v[1]
        out = np.zeros(X.shape + (3,), np.uint8); kx, ky = (X // 2000).astype(int), (Y // 2000).astype(int)
        for a in np.unique(kx):
            for b in np.unique(ky):
                m = (kx == a) & (ky == b)
                if m.any() and f'{a}_{b}' in self.have:
                    im = self.load(f'{a}_{b}'); out[m] = im[np.clip((2000 - (Y[m] - b * 2000)).astype(int), 0, 1999), np.clip((X[m] - a * 2000).astype(int), 0, 1999)]
        return out if out.any() else None

def roof(img, p, o, rect, pad=16):
    """Kolor dachu (0xRGB) oraz czy jest czerwony i czy ma dwie różnie oświetlone połacie."""
    q = p.buffer(-1.2); q = p if q.is_empty else q
    x0, z0, x1, z1 = q.bounds; i = np.arange(max(0, int(x0 - o[0] + pad)), min(img.shape[1], int(x1 - o[0] + pad) + 1)); j = np.arange(max(0, int(z0 - o[1] + pad)), min(img.shape[0], int(z1 - o[1] + pad) + 1))
    if not len(i) or not len(j): return None
    X, Z = np.meshgrid(i - pad + .5 + o[0], j - pad + .5 + o[1]); m = shapely.contains_xy(q, X, Z)
    if m.sum() < 4: return None
    px = img[j[0]:j[-1] + 1, i[0]:i[-1] + 1][m].astype(float); L = px.mean(1); c = np.median(px[L >= np.median(L)], 0); two = 0
    if rect is not None:
        r = list(rect.exterior.coords); a, b, d = (np.array(r[n]) for n in (0, 1, 3)); s = d - a if np.hypot(*(b - a)) > np.hypot(*(d - a)) else b - a
        side = (np.c_[X[m], Z[m]] - np.array(rect.centroid.coords[0])) @ s > 0
        if 3 < side.sum() < len(side) - 3: two = abs(np.median(L[side]) - np.median(L[~side]))
    c = np.clip((c - c.mean()) * 1.7 + (c.mean() - 128) * 1.15 + 122, 0, 255); h = [min(15, int(round(v / 17))) for v in c]
    return h[0] << 8 | h[1] << 4 | h[2], px[:, 0].mean() - px[:, 2].mean() > 30, two > 9
