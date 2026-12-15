"""From downloaded OSM XML (Yangtze relation 9392345, Han way 27328503, East Lake relation 20174744)."""
import json, math, sys
from xml.etree import ElementTree as ET
from pathlib import Path
bounds=(114.16,30.49,114.48,30.81)
def props(o):return {t.get('k'):t.get('v') for t in o.findall('tag')}
def coords(root):
 return {n.get('id'):[round(float(n.get(k)),6) for k in ('lon','lat')] for n in root.findall('node')}
def keep(p):return bounds[0]<=p[0]<=bounds[2] and bounds[1]<=p[1]<=bounds[3]
def simplify(points,tolerance=.000042):
 # Retain original WGS84 vertices; tolerance is about 4–5 m in this atlas.
 if len(points)<3:return points
 keep={0,len(points)-1};rest=[(0,len(points)-1)]
 while rest:
  i,j=rest.pop(); a,b=points[i],points[j]; ux,uy=b[0]-a[0],b[1]-a[1]
  length=ux*ux+uy*uy; far,k=0,None
  for l in range(i+1,j):
   vx,vy=points[l][0]-a[0],points[l][1]-a[1]
   t=min(1,max(0,(vx*ux+vy*uy)/length)) if length else 0
   v=(vx-t*ux)**2+(vy-t*uy)**2
   if v>far:far,k=v,l
  if k is not None and far>tolerance*tolerance:keep.add(k);rest.extend([(i,k),(k,j)])
 return [points[k] for k in sorted(keep)]
pieces=[]
base=Path(sys.argv[1])
for filename,names in [('yangtze.osm',{'长江'}),('han-full.osm',{'汉江','汉水'})]:
 r=ET.parse(base/filename).getroot(); nodes=coords(r)
 for w in r.findall('way'):
  t=props(w)
  if t.get('waterway')!='river' or t.get('name') not in names:continue
  s=[nodes[n.get('ref')] for n in w.findall('nd') if n.get('ref') in nodes]
  for i,p in enumerate(s):
   if keep(p): break
  else:continue
  j=max(i for i,p in enumerate(s) if keep(p))
  s=s[max(0,i-1):j+2]
  if len(s)>1: pieces.append(dict(name='长江' if '长江' in names else '汉江',closed=False,points=s))
lake=base/'donghu-full.osm'
if lake.exists():
 r=ET.parse(lake).getroot(); nodes=coords(r);ways={w.get('id'):[n.get('ref') for n in w.findall('nd')] for w in r.findall('way')}
 rel=next(x for x in r.findall('relation') if x.get('id')=='20174744')
 runs=[ways[m.get('ref')].copy() for m in rel.findall('member') if m.get('role')=='outer' and m.get('ref') in ways]
 while runs:
  chain=runs.pop()
  while chain[0]!=chain[-1]:
   for i,run in enumerate(runs):
    if run[0]==chain[-1] or run[-1]==chain[-1]:
     if run[-1]==chain[-1]:run=run[::-1]
     chain+=run[1:];runs.pop(i);break
    if run[-1]==chain[0] or run[0]==chain[0]:
     if run[0]==chain[0]:run=run[::-1]
     chain=run[:-1]+chain;runs.pop(i);break
   else:break
  if chain[0]==chain[-1] and len(chain)>4 and all(n in nodes for n in chain):
   a=simplify([nodes[n] for n in chain]);
   if len(a)>4:pieces.append(dict(name='东湖',closed=True,points=a))
assert pieces
print('/* OSM contributors. Real waterway axes and lake outer rings for this illustrative atlas. */')
print('globalThis.WuhanWater='+json.dumps(pieces,ensure_ascii=False,separators=(',',':'))+';')
