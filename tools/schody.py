"""Dokłada brakujące schody z OpenStreetMap (© autorzy OpenStreetMap, ODbL) do miasto/obiekty.json. Użycie: python tools/schody.py schody.json PROJEKT"""
import json, math, sys
E = json.load(open(sys.argv[1], encoding='utf8'))['elements']; plik = sys.argv[2] + '/miasto/obiekty.json'; O = json.load(open(plik, encoding='utf8'))
X = lambda p: (round((p['lon'] - 18.0003) * 111320 * math.cos(math.radians(53.1222)) * 2, 1), round(-(p['lat'] - 53.1222) * 221900, 1))
def szer(t, l):
    try: return min(12, max(1, float(t['width'].replace(',', '.').split()[0])))
    except (KeyError, ValueError, IndexError): return 3 if l > 12 else 2
sa = {}
for l, w in O['steps']:
    for q in (l[:2], l[-2:]): sa.setdefault((round(q[0] / 8), round(q[1] / 8)), []).append(q)
jest = lambda p: any(math.hypot(p[0] - q[0], p[1] - q[1]) < 6 for i in (-1, 0, 1) for j in (-1, 0, 1) for q in sa.get((round(p[0] / 8) + i, round(p[1] / 8) + j), []))
n = 0
for e in E:
    t = e['tags']; p = [X(q) for q in e.get('geometry', []) if q]
    if len(p) < 2 or t.get('indoor', 'no') != 'no' or t.get('tunnel', 'no') != 'no' or t.get('bridge', 'no') != 'no' or t.get('conveying') or t.get('location') == 'underground': continue
    if t.get('layer', '0').startswith('-') or t.get('level', '0').startswith('-'): continue # pod ziemią
    l = sum(math.dist(p[i], p[i + 1]) for i in range(len(p) - 1)) / 2
    if l < 1.5 or jest(p[0]) or jest(p[-1]): continue
    O['steps'].append([[v for q in p for v in q], round(szer(t, l) * 2, 1)]); n += 1
json.dump(O, open(plik, 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':')); print('dodane', n, 'razem', len(O['steps']))
