"""Numeryczny Model Terenu (GUGiK) -> miasto/teren.bin: siatka wysokości co 10 m, Int16 (różnice w wierszu, gzip), 0.02 jednostki gry.
Użycie: PAMIEC=zbiór.pickle python tools/teren.py KATALOG_Z_TIF KATALOG_PROJEKTU"""
import glob, gzip, os, pickle, re, sys
import numpy as np, shapely, tifffile
from shapely.ops import unary_union
import szczegoly as sz

SRC, OUT = sys.argv[1:3]; STEP, K, ZERO = 10, 2, 30
keys = np.array([list(map(int, k.split('_'))) for k in re.findall(r'"(-?\d+_-?\d+)"', open(OUT + '/js/miasto-dane.js', encoding='utf8').read())])
x0, z0 = keys.min(0) * 500 - 100; x1, z1 = (keys.max(0) + 1) * 500 + 100
X, Z = np.meshgrid(np.arange(x0, x1 + 1, STEP), np.arange(z0, z1 + 1, STEP)); print('siatka', X.shape)
fs = {tuple(map(int, os.path.basename(f)[:-4].split('_'))): f for f in glob.glob(SRC + '/*.tif')}
ox, oy = min(k[0] for k in fs), min(k[1] for k in fs); nx, ny = max(k[0] for k in fs) - ox + 5000, max(k[1] for k in fs) - oy + 5000
D = np.full((ny // 10, nx // 10), np.nan, np.float32)  # wiersz 0 = południe
for (a, b), f in fs.items(): i, j = (b - oy) // 10, (a - ox) // 10; D[i:i + 500, j:j + 500] = tifffile.imread(f)[::-1]
bad = ~np.isfinite(D) | (D < 5) | (D > 200); print('braki', round(bad.mean() * 100, 1), '%'); D[bad] = np.nan
px, py = sz.TO.transform(sz.LO + X / sz.MX, sz.LA - Z / 110950); u, v = (np.asarray(px) - ox) / 10 - .5, (np.asarray(py) - oy) / 10 - .5; i, j = np.floor(v).astype(int), np.floor(u).astype(int); fu, fv = u - j, v - i
at = lambda di, dj: D[np.clip(i + di, 0, D.shape[0] - 1), np.clip(j + dj, 0, D.shape[1] - 1)]
H = (at(0, 0) * (1 - fu) + at(0, 1) * fu) * (1 - fv) + (at(1, 0) * (1 - fu) + at(1, 1) * fu) * fv
H = np.where(np.isfinite(H), H, np.nanmedian(H))
pad = lambda a: np.pad(a, 1, 'edge')
def around(a): p = pad(a); return np.stack([p[1 + e:p.shape[0] - 1 + e, 1 + f:p.shape[1] - 1 + f] for e in (-1, 0, 1) for f in (-1, 0, 1)])
W8 = np.array([1, 2, 1, 2, 4, 2, 1, 2, 1]).reshape(9, 1, 1) / 16
# Tylko sama woda jest wyrównana do lustra; brzegi i skarpy zostają takie, jak w pomiarze
wat = shapely.buffer(unary_union([shapely.simplify(shapely.make_valid(w), 2) for w in pickle.load(open(os.environ['PAMIEC'], 'rb'))[0]]), 3); shapely.prepare(wat); m = shapely.contains_xy(wat, X, Z)
low = around(H).min(0); L = np.where(m, low, 0.)
for _ in range(12): a, c = around(np.where(m, L, 0)), around(m.astype(float)); L = np.where(m, (a * W8).sum(0) / np.maximum((c * W8).sum(0), 1e-6), 0)
H = np.where(m, L, H)
out = np.round((H - ZERO) * K * 50).clip(-32000, 32000).astype('<i2')
dif = np.diff(out.astype(np.int32), axis=1, prepend=0).astype('<i2')
open(OUT + '/miasto/teren.bin', 'wb').write(gzip.compress(np.concatenate([np.array([x0 // STEP, z0 // STEP, *X.shape[::-1]], '<i2'), dif.ravel()]).tobytes(), 9))
g = np.hypot(*np.gradient(H, STEP)); print('wysokości', H.min().round(1), H.max().round(1), 'm; nachylenie: mediana', round(float(np.median(g)) * 100, 1), '% 99%:', round(float(np.quantile(g, .99)) * 100, 1), '%', os.path.getsize(OUT + '/miasto/teren.bin') // 1024, 'kB')
