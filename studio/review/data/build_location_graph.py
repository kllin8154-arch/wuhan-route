"""Export only audited OSM-walk edges for current-position planning, local at runtime.
Usage: python data/build_location_graph.py source.osm ISO_FETCH_TIME > data/location-graph.js
"""
import contextlib
import io
import json
import runpy
import sys
from pathlib import Path

root = Path(__file__).parent
with contextlib.redirect_stdout(io.StringIO()):
    scope = runpy.run_path(str(root / 'build_hankou.py'))
g, nodes, coord = (scope[k] for k in ('g', 'nodes', 'coord'))
published = json.loads((root / 'hankou.js').read_text().splitlines()[1].split(' = ', 1)[1][:-1])
anchors = {name: int(p['anchorOsm'].rsplit('/', 1)[1]) for name,p in published['stops'].items()}
nids = sorted(g)
idx = {key:i for i,key in enumerate(nids)}
points = [coord(nodes[n][0]) for n in nids]
for name,n in anchors.items():
    assert n in idx and points[idx[n]] == published['stops'][name]['anchor'], name
edges = [[idx[a],idx[b],round(w,2),round(m,2)] for a,arcs in sorted(g.items()) for b,w,m,_ in arcs]
assert len(nids)>1000 and len(edges)>2000
payload = dict(source=scope['SOURCE'], fetchedAt=sys.argv[2], nodes=points, edges=edges,
               anchors={k:idx[v] for k,v in anchors.items()}, bounds=published['bounds'])
print('/* OpenStreetMap contributors • ODbL 1.0. */')
print('globalThis.HankouLocationGraph = '+json.dumps(payload,separators=(',',':'),ensure_ascii=False)+';')

