"""Spis ulic do teleportu -> miasto/ulice.json: nazwa -> [x, z, kierunek] w połowie najdłuższego odcinka. Dane: OpenStreetMap (ODbL).
Użycie: PAMIEC=zbiór.pickle python tools/ulice.py KATALOG_PROJEKTU"""
import json, math, os, pickle, re, sys
K = 2; best = {}; tiles = set(re.findall(r'"(-?\d+_-?\d+)"', open(sys.argv[1] + '/js/miasto-dane.js', encoding='utf8').read()))
for h, w, c, l, nm in pickle.load(open(os.environ['PAMIEC'], 'rb'))[4]:
    if not nm or w < 4: continue
    m, e = l.interpolate(.5, True), l.interpolate(min(l.length, l.length / 2 + 2)); x, z = m.x * K, m.y * K
    if f'{math.floor(x / 1000)}_{math.floor(z / 1000)}' in tiles and l.length > best.get(nm, (0,))[0]: best[nm] = l.length, round(x), round(z), round(math.atan2(e.y - m.y, e.x - m.x), 2)
json.dump({k: v[1:] for k, v in sorted(best.items())}, open(sys.argv[1] + '/miasto/ulice.json', 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':')); print('ulice', len(best))
