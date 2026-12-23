"""Prawdziwe sklepy, firmy, urzędy, stacje paliw i paczkomaty z OpenStreetMap (ODbL) -> miasto/sklepy.json (jednostki gry).
Szyld: [x, z, kierunek, szerokość, napis, 0 mały / 1 duży / 2 pod dachem, witryna]; totem: [x, z, kierunek, napis], kiosk: [x, z, kierunek, rodzaj, napis].
Szyld ma jeszcze literę rodzaju: K kebab, P pizza, B burger, S sushi, C kawa, L lody, R restauracja, U pub, A apteka, F fryzjer, W piekarnia, Q kwiaty.
Opcjonalnie OVERTURE=miejsca.json (Overture Maps, dane na licencjach CDLA-Permissive 2.0, Apache 2.0 i CC0) dokłada firmy, których nie ma w OpenStreetMap.
Użycie: PAMIEC=zbiór.pickle python tools/sklepy.py FIRMY.json ZADASZENIA.json KATALOG_PROJEKTU"""
import collections, json, math, os, pickle, re, sys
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
sklep.update(mobile_phone='TELEFONY', travel_agency='BIURO PODRÓŻY', pastry='CUKIERNIA', electronics='ELEKTRONIKA', second_hand='ODZIEŻ UŻYWANA', dry_cleaning='PRALNIA', massage='MASAŻ', toys='ZABAWKI', stationery='PAPIERNICZY', gift='UPOMINKI', lottery='LOTTO', computer='KOMPUTERY', bed='MATERACE', paint='FARBY', houseware='DOM', fabric='TKANINY', locksmith='KLUCZE', tailor='KRAWIEC', garden_centre='OGRÓD', trade='HURTOWNIA', pawnbroker='LOMBARD', funeral_directors='POGRZEBY', perfumery='PERFUMERIA', sports='SPORT', antiques='ANTYKI', photo='FOTO', deli='DELIKATESY', seafood='RYBY', beverages='NAPOJE', variety_store='WSZYSTKO DO DOMU', kitchen='KUCHNIE', lighting='OŚWIETLENIE', glaziery='SZKLARZ', medical_supply='SKLEP MEDYCZNY', musical_instrument='INSTRUMENTY', motorcycle='MOTOCYKLE')
sklep['e-cigarette'] = 'E-PAPIEROSY'
kind.update(pub='PUB', bar='BAR', ice_cream='LODY', post_office='POCZTA POLSKA', dentist='DENTYSTA', doctors='PRZYCHODNIA', clinic='PRZYCHODNIA', veterinary='WETERYNARZ', police='POLICJA', library='BIBLIOTEKA', kindergarten='PRZEDSZKOLE', school='SZKOŁA', car_wash='MYJNIA', driving_school='NAUKA JAZDY', bureau_de_change='KANTOR', nightclub='KLUB', cinema='KINO', theatre='TEATR', fire_station='STRAŻ POŻARNA', townhall='URZĄD', courthouse='SĄD', casino='KASYNO', vehicle_inspection='STACJA KONTROLI', hospital='SZPITAL', university='UCZELNIA', college='SZKOŁA', community_centre='DOM KULTURY', childcare='ŻŁOBEK', social_facility='', marketplace='TARGOWISKO', music_school='SZKOŁA MUZYCZNA', language_school='SZKOŁA JĘZYKOWA', events_venue='', arts_centre='', atm='BANKOMAT', bus_station='DWORZEC AUTOBUSOWY', payment_terminal='', money_transfer='', food_court='', studio='', social_centre='', training='', coworking_space='', internet_cafe='KAFEJKA INTERNETOWA', prison='', car_rental='WYPOŻYCZALNIA AUT')
fach = {'electrician': 'ELEKTRYK', 'plumber': 'HYDRAULIK', 'carpenter': 'STOLARZ', 'tailor': 'KRAWIEC', 'shoemaker': 'SZEWC', 'photographer': 'FOTOGRAF', 'key_cutter': 'KLUCZE', 'glaziery': 'SZKLARZ', 'dressmaker': 'KRAWCOWA', 'printer': 'DRUKARNIA', 'brewery': 'BROWAR', 'upholsterer': 'TAPICER', 'locksmith': 'ŚLUSARZ', 'watchmaker': 'ZEGARMISTRZ', 'electronics_repair': 'SERWIS'}
biuro = {'lawyer': 'ADWOKAT', 'notary': 'NOTARIUSZ', 'insurance': 'UBEZPIECZENIA', 'estate_agent': 'NIERUCHOMOŚCI', 'accountant': 'BIURO RACHUNKOWE', 'architect': 'ARCHITEKT', 'employment_agency': 'PRACA', 'travel_agent': 'BIURO PODRÓŻY'}
HALE = {'supermarket', 'mall', 'department_store', 'doityourself', 'furniture', 'car', 'wholesale', 'trade', 'electronics', 'garden_centre'}
def label(s):
    s = re.split(r' im\.| imienia | w Bydgoszczy|,| [-–|] ', s)[0].strip()
    for a, b in ((r'[- ]+(w )?Bydgoszcz.?$', ''), (r'^Szkoła Podstawowa', 'SP'), (r'^Przedszkole Niepubliczne', 'Przedszkole'), (r'Sp\. z ?o\. ?o\.?|S\.A\.|Sp\. ?[jk]\.', ''), (r'^Przedsiębiorstwo ', ''), (r'\s+', ' ')): s = re.sub(a, b, s, flags=re.I)
    s = s.strip(' "„”')
    while len(s) > 28 and ' ' in s: s = s.rsplit(' ', 1)[0]
    return re.sub(r'( (i|w|z|na|do|dla|oraz|ul\.|nr))+$', '', s)[:28]
def cat(t):
    """(napis domyślny, szyld pod dachem, witryna, totem przy ulicy)"""
    s, a, c = t.get('shop'), t.get('amenity'), t.get('craft')
    if s: return sklep.get(s, ''), s in ('mall', 'doityourself', 'department_store'), s not in ('car_repair', 'car', 'mall', 'tyres', 'trade', 'wholesale'), s in HALE - {'electronics'}
    if a in kind: return kind[a], a in ('hospital', 'university', 'cinema'), a in ('pharmacy', 'bank', 'fast_food', 'restaurant', 'cafe', 'pub', 'bar', 'ice_cream', 'post_office'), a in ('hospital', 'cinema') or (a == 'fast_food' and 'brand' in t)
    if a: return None
    if t.get('tourism') in ('hotel', 'hostel', 'motel', 'guest_house', 'museum', 'gallery', 'apartment'): return 'HOTEL' if t['tourism'] == 'hotel' else '', t['tourism'] == 'hotel', False, t['tourism'] == 'motel'
    if t.get('leisure') in ('fitness_centre', 'sports_centre', 'bowling_alley', 'dance', 'escape_game', 'adult_gaming_centre'): return 'SIŁOWNIA' if t['leisure'] == 'fitness_centre' else '', t['leisure'] == 'sports_centre', t['leisure'] == 'fitness_centre', False
    if t.get('man_made') == 'works' or t.get('landuse') in ('industrial', 'commercial', 'retail'): return '', True, False, True
    if t.get('healthcare'): return 'PRZYCHODNIA', t['healthcare'] == 'hospital', False, False
    if t.get('office'): return biuro.get(t['office'], ''), False, False, t['office'] == 'company' and 'building' in t
    if c: return fach.get(c, ''), False, False, False
    if t.get('building') in ('commercial', 'office', 'industrial', 'retail', 'warehouse', 'hotel', 'supermarket'): return '', True, False, False
    return None
signs, lockers, fuel, used, skip, totems, kiosks = [], [], [], [], collections.Counter(), [], []
near = lambda l, x, z, name, d: any(o[-1] == name and math.dist(o[:2], (x, z)) < d for o in l); placed = []
def spot(p, reach, gap):
    """Miejsce tuż przy najbliższej ulicy, wolne od budynków i jezdni: (x, z, kierunek od ulicy)."""
    d, i = road(p, reach)
    if i is None: return None
    w, q = roads[i]; s0 = q.project(p); m = q.interpolate(s0); o = math.atan2(p.y - m.y, p.x - m.x)
    for k in (0, 12, -12, 25, -25, 40, -40):
        n = q.interpolate(min(max(s0 + k, 0), q.length)); x, z = n.x + math.cos(o) * (w / 2 + gap), n.y + math.sin(o) * (w / 2 + gap); f = Point(x, z)
        if any(B[j].distance(f) < 3 for j in bt.query(f.buffer(3))) or any(roads[j][1].distance(f) < roads[j][0] / 2 + 2.6 for j in rt.query(f.buffer(30))) or any(math.dist(v[:2], (x, z)) < 16 for v in totems + kiosks + fuel): continue
        return x, z, o
roofs = [Polygon([xy(p) for p in e['geometry']]) for e in D if len(e['geometry']) > 3]; taken = set()
GEN = set('sklep salon studio centrum firma usługi uslugi serwis restauracja kebab pizza pizzeria bar kawiarnia apteka hotel bydgoszcz filia oddział market shop store house auto beauty gabinet biuro hurtownia the and'.split())
words = lambda s: {w for w in re.findall(r'\w+', s.lower()) if len(w) > 2 and w not in GEN}
OV = {'restaurant': ('amenity', 'restaurant'), 'casual_eatery': ('amenity', 'fast_food'), 'fast_food_restaurant': ('amenity', 'fast_food'), 'food_truck_stand': ('amenity', 'fast_food'), 'food_and_drink': ('amenity', 'restaurant'), 'coffee_shop': ('amenity', 'cafe'), 'cafe': ('amenity', 'cafe'), 'bar': ('amenity', 'bar'), 'lounge': ('amenity', 'bar'), 'dance_club': ('amenity', 'nightclub'), 'fashion_and_apparel_store': ('shop', 'clothes'), 'food_and_beverage_store': ('shop', 'deli'), 'convenience_store': ('shop', 'convenience'), 'flowers_and_gifts_store': ('shop', 'florist'), 'electronics_store': ('shop', 'electronics'), 'specialty_store': ('shop', 'yes'), 'shopping': ('shop', 'yes'), 'personal_care_and_beauty_store': ('shop', 'chemist'), 'sporting_goods_store': ('shop', 'sports'), 'pharmacy_and_drug_store': ('amenity', 'pharmacy'), 'gym': ('leisure', 'fitness_centre'), 'fitness_studio': ('leisure', 'fitness_centre'), 'auto_dealer': ('shop', 'car'), 'vehicle_dealer': ('shop', 'car'), 'discount_store': ('shop', 'variety_store'), 'warehouse_club_store': ('shop', 'supermarket'), 'superstore': ('shop', 'supermarket'), 'bank_or_credit_union': ('amenity', 'bank'), 'vehicle_parts_store': ('shop', 'car_parts'), 'second_hand_store': ('shop', 'second_hand'), 'animal_and_pet_store': ('shop', 'pet'), 'arts_crafts_and_hobby_store': ('shop', 'craft'), 'books_music_and_video_store': ('shop', 'books'), 'toys_and_games_store': ('shop', 'toys'), 'hardware_home_and_garden_store': ('shop', 'hardware'), 'personal_or_beauty_service': ('shop', 'beauty'), 'automotive_service': ('shop', 'car_repair'), 'printing_service': ('shop', 'copyshop'), 'manufacturer': ('office', 'company'), 'corporate_or_business_office': ('office', 'company'), 'wholesaler': ('shop', 'wholesale'), 'supplier_or_distributor': ('shop', 'wholesale'), 'dental_clinic': ('amenity', 'dentist'), 'hotel': ('tourism', 'hostel'), 'laundry_service': ('shop', 'laundry'), 'department_store': ('shop', 'department'), 'office_supply_store': ('shop', 'stationery'), 'musical_instrument_and_pro_audio_store': ('shop', 'musical_instrument'), 'travel_service': ('shop', 'travel_agency'), 'preschool': ('amenity', 'kindergarten'), 'animal_or_pet_service': ('amenity', 'veterinary'), 'b2b_industrial_and_machine_service': ('office', 'company'), 'vision_or_eye_care_clinic': ('shop', 'optician'), 'movie_theater': ('amenity', 'cinema'), 'rental_service': ('shop', 'rental')}
FOOD = {'restaurant', 'fast_food', 'cafe', 'bar'}
if os.environ.get('OVERTURE'):
    old = STRtree([Point(xy(e.get('center') or e)) for e in E if e.get('center') or 'lat' in e]); own = [e for e in E if e.get('center') or 'lat' in e]; extra = []
    for name, brand, c, conf, lo, la in sorted(json.load(open(os.environ['OVERTURE'], encoding='utf8')), key=lambda v: -v[3]):
        if c not in OV and re.search(r'kebab|pizz|sushi|burger', name, re.I): c = 'restaurant'
        if c not in OV or conf < (.5 if OV[c][1] in FOOD else .68) or len(name) < 3: continue
        p = Point(xy({'lat': la, 'lon': lo})); W = words(brand or name); k, v = OV[c]
        if not W and not re.search(r'kebab|pizz', name, re.I): continue
        def same(t): V = words(' '.join(t.get(q, '') for q in ('name', 'brand', 'operator'))); return bool(W & V) or (not W and not V and t.get(k) == v)
        if any(same(own[i].get('tags', {})) for i in old.query(p.buffer(160))) or any(math.dist(q[:2], (p.x, p.y)) < 160 and (q[2] & W or not W) for q in extra): continue
        extra.append((p.x, p.y, W)); E.append({'type': 'node', 'lat': la, 'lon': lo, 'tags': {k: v, 'name': brand or name, 'ov': '1'}})
    print('z Overture', len(extra))
def sort(t, name):
    s = (name + ' ' + t.get('cuisine', '')).lower(); a, h = t.get('amenity'), t.get('shop')
    if a in FOOD | {'ice_cream', 'pub'}:
        for q, l in (('kebab', 'K'), ('pizz', 'P'), ('burger', 'B'), ('sushi', 'S'), ('lod', 'L'), ('ice_cream', 'L')):
            if q in s: return l
    return {'cafe': 'C', 'ice_cream': 'L', 'restaurant': 'R', 'fast_food': 'R', 'pub': 'U', 'bar': 'U', 'pharmacy': 'A'}.get(a) or {'hairdresser': 'F', 'bakery': 'W', 'pastry': 'W', 'confectionery': 'W', 'florist': 'Q'}.get(h, '')
E = [e for e in E if e.get('tags') and (e.get('center') or 'lat' in e)]
E.sort(key=lambda e: ('ov' in e['tags'], e['tags'].get('amenity') not in ('fuel', 'parcel_locker'), 'landuse' in e['tags'], 'shop' not in e['tags'] and e['tags'].get('amenity') not in kind, not e['tags'].get('brand')))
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
    else:
        if t.get('shop') in ('vacant', 'no') or any(k.startswith(('disused', 'abandoned')) for k in t): continue
        c = cat(t)
        if c is None: continue
        default, high, front, tot = c; name = label(name) or default; area = e['type'] != 'node'; high = high and area
        if a == 'atm': name = label(t.get('brand') or t.get('operator') or 'BANKOMAT')
        if not name: skip['bez nazwy'] += 1; continue
        if near(placed, x, z, name, 60): skip['powtórka'] += 1; continue
        placed.append((x, z, name))
        if tot and (area or t.get('brand')) and not near(totems, x, z, name, 400):
            q = spot(p, 260, 5)
            if q: totems.append([R(q[0]), R(q[1]), round(q[2] + math.pi / 2, 2), name])
        if 'landuse' in t and not t.get('shop'): continue
        w = wall(p, 24)
        if not w:
            q = spot(p, 60, 7) if front or a in ('fast_food', 'cafe', 'ice_cream') else None
            if q and road(p)[0] < 60: kiosks.append([R(q[0]), R(q[1]), round(q[2] + math.pi, 2), sort(t, name), name])
            else: skip['bez ściany'] += 1
            continue
        big = t.get('shop') in HALE; W = min(w[4] - .6, 20 if high else 11 if big else 3.6 if a == 'atm' else max(5, min(8, 2.6 + len(name) * .33))); s = max(W / 2 + .2, min(w[4] - W / 2 - .2, (w[1] - w[7][0]) * w[5] + (w[2] - w[7][1]) * w[6]))
        for k in sorted(range(-7, 8), key=abs):
            q = s + k * (W * .5 + .4)
            if q < W / 2 or q > w[4] - W / 2: continue
            X, Z = w[7][0] + w[5] * q, w[7][1] + w[6] * q
            if all(math.dist(o[:2], (X, Z)) > (o[3] + W) / 2 + .2 for o in signs if o[2] == round(w[3], 2) and (o[5] == 2) == high): break
        else: skip['brak miejsca'] += 1; continue
        signs.append([R(X), R(Z), round(w[3], 2), R(W), name, 2 if high else int(big), int(front), sort(t, name)])
json.dump({'signs': signs, 'lockers': lockers, 'fuel': fuel, 'totems': totems, 'kiosks': kiosks}, open(OUT + '/miasto/sklepy.json', 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
print('szyldy', len(signs), 'paczkomaty', len(lockers), 'stacje', len(fuel), 'totemy', len(totems), 'kioski', len(kiosks), 'z prawdziwym dachem', len(taken), 'pominięte', dict(skip))
