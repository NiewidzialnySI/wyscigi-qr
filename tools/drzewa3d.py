"""Prawdziwe drzewa z modeli 3D GUGiK (LoD1, CC BY 4.0): położenie, wysokość i szerokość korony -> osobny plik .npy na arkusz.
Archiwum ma 3,4 GB (55 GB po rozpakowaniu), więc czytamy je z serwera strumieniowo, arkusz po arkuszu. Można przerwać i uruchomić ponownie.
Użycie: python tools/drzewa3d.py KATALOG [NUMER_CZĘŚCI LICZBA_CZĘŚCI]"""
import io, os, re, sys, time, urllib.request, zipfile
import numpy as np
URL = 'https://opendata.geoportal.gov.pl/InneDane/Drzewa3D/LOD1/2023/04/0461.zip'
class Zdalny(io.RawIOBase):
    def __init__(s): s.p = 0; s.n = int(urllib.request.urlopen(urllib.request.Request(URL, method='HEAD', headers={'User-Agent': 'map-tool'}), timeout=40).headers['Content-Length'])
    def seekable(s): return True
    def readable(s): return True
    def tell(s): return s.p
    def seek(s, o, w=0): s.p = o + (0, s.p, s.n)[w]; return s.p
    def readinto(s, b):
        e = min(s.n, s.p + len(b))
        if e <= s.p: return 0
        for t in range(6):
            try:
                with urllib.request.urlopen(urllib.request.Request(URL, headers={'Range': f'bytes={s.p}-{e - 1}', 'User-Agent': 'map-tool'}), timeout=60) as r: d = r.read()
                b[:len(d)] = d; s.p += len(d); return len(d)
            except OSError: time.sleep(3 * t + 2)
        raise OSError('brak odpowiedzi serwera')
POS, H, NMT = re.compile(rb'<gml:posList>([^<]+)'), re.compile(rb'<veg:height[^>]*>([\d.]+)'), re.compile(rb'name="h_nmt">\s*<gen:value>([\d.-]+)'); END = b'</veg:SolitaryVegetationObject>'
def tree(b):
    h, g, p = H.search(b), NMT.search(b), POS.findall(b)
    if not h or not p: return None
    a = np.array(p[0].split(), float).reshape(-1, 3)[:-1, :2].mean(0); q = np.concatenate([np.array(v.split(), float).reshape(-1, 3)[:, :2] for v in p[1::5]] or [a[None]])
    return a[0], a[1], float(h[1]), float(np.hypot(*(q - a).T).max()), float(g[1]) if g else 0
def main(out, part=0, of=1):
    z = zipfile.ZipFile(io.BufferedReader(Zdalny(), 1 << 21)); l = sorted((i for i in z.infolist() if i.file_size), key=lambda i: i.filename)[part::of]
    for n, i in enumerate(l):
        f = f'{out}/{os.path.basename(i.filename)[:-4]}.npy'
        if os.path.exists(f): continue
        rest, rows = b'', []
        with z.open(i) as src:
            while d := src.read(1 << 22):
                *full, rest = (rest + d).split(END); rows += [t for t in map(tree, full) if t]
        np.save(f, np.array(rows, np.float64)); print(n + 1, len(l), os.path.basename(f), len(rows), flush=True)
if __name__ == '__main__': main(sys.argv[1], *map(int, sys.argv[2:4]))
