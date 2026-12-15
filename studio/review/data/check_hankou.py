"""Independently check deployed routes against downloaded source XML."""
import json, math, sys
from pathlib import Path
from xml.etree import ElementTree as ET

root=ET.parse(sys.argv[1]).getroot()
nodes={int(n.attrib['id']):tuple(round(float(n.attrib[k]),6) for k in ['lon','lat']) for n in root.findall('node')}
ways={int(w.attrib['id']):[int(nd.attrib['ref']) for nd in w.findall('nd')] for w in root.findall('way')}
line=(Path(__file__).parent/'hankou.js').read_text().splitlines()[1]
d=json.loads(line.split(' = ',1)[1][:-1])
assert len(d['routes'])==28 and len(d['stops'])==8
meters=lambda a,b: 111195*math.hypot((b[0]-a[0])*math.cos(math.radians((a[1]+b[1])/2)),b[1]-a[1])
for key,r in d['routes'].items():
    a,b=key.split('|')
    coords=list(map(tuple,r['coordinates']))
    assert coords[0]==tuple(d['stops'][a]['anchor'])
    assert coords[-1]==tuple(d['stops'][b]['anchor'])
    edges=set()
    for wid in r['osmWays']:
        for i,j in zip(ways[wid],ways[wid][1:]):
            if i in nodes and j in nodes:
                edges.add((nodes[i],nodes[j]))
                edges.add((nodes[j],nodes[i]))
    pairs=list(zip(coords,coords[1:]))
    assert all(pair in edges for pair in pairs),key
    assert abs(sum(meters(*p) for p in pairs)-r['meters'])<5,key
print('PASS: all 28 routes use source OSM edges, connect declared street-side anchors, and match geometric distances.')
