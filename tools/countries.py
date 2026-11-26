# Builds www/data/countries.json from Natural Earth "admin 0 countries" (public domain, naturalearthdata.com):
# Europe from the 1:10m set (simplified to about 400 m), the rest of the world from 1:50m (about 3 km).
# Format: [{ id: 'DE', b: [w, s, e, n], p: [[x0, y0, x1, y1, …], …] }] with x = lon*1000, y = lat*1000 (outer rings only).
# Usage: python3 tools/countries.py <ne_10m.geojson> <ne_50m.geojson>
import json, os, sys
from shapely.geometry import shape
def load(path, keep, tol):
    out = []
    for f in json.load(open(path))['features']:
        pr = f['properties']; iso = pr.get('ISO_A2_EH') or pr.get('ISO_A2'); 
        if not iso or iso == '-99' or not keep(pr): continue
        g = shape(f['geometry']).simplify(tol, preserve_topology=True)
        polys = [g] if g.geom_type == 'Polygon' else list(g.geoms)
        rings = [[v for x, y in p.exterior.coords for v in (round(x * 1000), round(y * 1000))] for p in polys if p.area > 2e-4]
        if not rings: rings = [[v for x, y in max(polys, key=lambda p: p.area).exterior.coords for v in (round(x * 1000), round(y * 1000))]]
        b = g.bounds; out.append({'id': iso, 'b': [round(b[0], 2) - .01, round(b[1], 2) - .01, round(b[2], 2) + .01, round(b[3], 2) + .01], 'p': rings})
    return out
eu = lambda p: p.get('CONTINENT') == 'Europe' or p.get('ISO_A2_EH') in ('TR', 'CY', 'GE', 'AM', 'AZ', 'MA', 'DZ', 'TN')
a = load(sys.argv[1], eu, 0.004); ids = {c['id'] for c in a}
b = [c for c in load(sys.argv[2], lambda p: True, 0.03) if c['id'] not in ids]
json.dump(a + b, open(os.path.join(os.path.dirname(__file__), '..', 'www/data/countries.json'), 'w'), separators=(',', ':'))
print(len(a), 'detailed +', len(b), 'coarse countries')
