"""Plan całego miasta z cieniowanym terenem -> miasto/plan.jpg (8 m na piksel).
Użycie: PAMIEC=zbiór.pickle python tools/plan.py KATALOG_PROJEKTU"""
import os, pickle, sys
import numpy as np
import szczegoly as sz
from PIL import Image, ImageDraw
OUT = sys.argv[1]; M = 8
x0, z0, H = sz.grid(OUT); H = H[::2, ::2] / 2; h, w = H.shape; x0, z0 = x0 / 2, z0 / 2
W_, H_ = int((w - 1) * 20 / M), int((h - 1) * 20 / M); S = 2
gz, gx = np.gradient(H, 20); sh = np.clip(1 + (gx + gz) * 2.6, .55, 1.35); t = np.clip((H - 0) / 75, 0, 1)[..., None]
base = (np.array([226, 222, 208]) * (1 - t) + np.array([205, 182, 140]) * t)
im = Image.fromarray(base.clip(0, 255).astype(np.uint8)).resize((W_ * S, H_ * S), Image.BICUBIC); g = ImageDraw.Draw(im)
water, green, wood, builds, roads, rails = pickle.load(open(os.environ['PAMIEC'], 'rb'))[:6]
px = lambda c: [((x - x0 * 20) / M * S, (z - z0 * 20) / M * S) for x, z in c]
def polys(list_, col):
    for p in list_:
        for q in getattr(p, 'geoms', [p]):
            if q.geom_type == 'Polygon' and q.area > 400: g.polygon(px(np.asarray(q.exterior.coords)[:, :2]), fill=col)
polys(green, (190, 210, 160)); polys(wood, (150, 185, 130)); polys(water, (110, 165, 205))
for big in (0, 1, 2):
    for k, rw, c, l, nm in roads:
        r = 2 if k in ('motorway', 'trunk', 'primary') else 1 if k in ('secondary', 'tertiary') else 0
        if r != big or rw <= 4: continue
        for q in getattr(l, 'geoms', [l]): g.line(px(np.asarray(q.coords)[:, :2]), fill=[(250, 248, 242), (255, 243, 200), (250, 205, 120)][r], width=[2, 4, 6][r], joint='curve')
for q, l in rails:
    if not q:
        for s in getattr(l, 'geoms', [l]): g.line(px(np.asarray(s.coords)[:, :2]), fill=(120, 116, 120), width=2)
im = np.asarray(im.resize((W_, H_), Image.LANCZOS)).astype(float) * np.asarray(Image.fromarray(sh.astype(np.float32)).resize((W_, H_), Image.BICUBIC))[..., None]
Image.fromarray(im.clip(0, 255).astype(np.uint8)).save(OUT + '/miasto/plan.jpg', quality=84); print(W_, H_, 'px; róg i skala:', x0 * 40, z0 * 40, M * 2, os.path.getsize(OUT + '/miasto/plan.jpg') // 1024, 'kB')
