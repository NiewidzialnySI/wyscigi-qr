"""Numery domów z OpenStreetMap (© autorzy OpenStreetMap, ODbL) → miasto/adresy.json. Użycie: python tools/adresy.py adresy.json PROJEKT"""
import json, math, re, sys, collections
E = json.load(open(sys.argv[1], encoding='utf8'))['elements']; P = sys.argv[2]
KAFLE = set(re.findall(r'-?\d+_-?\d+', open(P + '/js/miasto-dane.js', encoding='utf8').read()))
D = collections.defaultdict(dict); n = 0
for e in E:
    t = e['tags']; q = e.get('center') or e; m = t.get('addr:city') or 'Bydgoszcz'; u = ' '.join(t['addr:street'].split()); u = re.sub(r'^(ul\.|ulica)\s*', '', u)
    x = (q['lon'] - 18.0003) * 111320 * math.cos(math.radians(53.1222)) * 2; z = -(q['lat'] - 53.1222) * 221900
    if f'{math.floor(x / 1000)}_{math.floor(z / 1000)}' not in KAFLE: continue
    for nr in re.split(r'[;,]', t['addr:housenumber']):
        nr = nr.strip().lower().replace(' ', '')
        if nr and len(nr) < 12: D[u if m == 'Bydgoszcz' else f'{u}, {m}'].setdefault(nr, (round(x), round(z))); n += 1
k = lambda s: (int(re.match(r'\d+', s)[0]) if re.match(r'\d+', s) else 1e9, s)
O = {u: ';'.join(f'{a},{b[0]},{b[1]}' for a, b in sorted(d.items(), key=lambda q: k(q[0]))) for u, d in sorted(D.items())}
json.dump(O, open(P + '/miasto/adresy.json', 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':')); print('ulice', len(O), 'adresy', sum(len(d) for d in D.values()))
