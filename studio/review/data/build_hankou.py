"""Build offline ODbL sample from the official OSM v0.6 map XML.

Usage: python data/build_hankou.py input.osm ISO_UTC_FETCH_TIME > data/hankou.js
"""
import heapq, itertools, json, math, sys
from collections import defaultdict
from xml.etree import ElementTree as ET

BBOX = (114.280,30.570,114.320,30.604)
SOURCE = 'https://api.openstreetmap.org/api/0.6/map?bbox=' + ','.join(f'{n:.3f}' for n in BBOX)
DISPLAY = (114.282,30.574,114.312,30.599)
root = ET.parse(sys.argv[1]).getroot()
def tags(e):
    return {t.get('k'):t.get('v') for t in e.findall('tag')}
nodes = {int(n.get('id')):((float(n.get('lon')),float(n.get('lat'))),tags(n)) for n in root.findall('node')}
ways = {int(w.get('id')):([int(n.get('ref')) for n in w.findall('nd')],tags(w)) for w in root.findall('way')}
def point(i):
    return nodes[i][0]
def inside(p,bbox):
    return bbox[0] <= p[0] <= bbox[2] and bbox[1] <= p[1] <= bbox[3]
def dist(a,b):
    x,y=a; X,Y=b
    p,P=map(math.radians,(y,Y))
    return 12742000*math.asin(min(1,math.sqrt(math.sin((P-p)/2)**2 + math.cos(p)*math.cos(P)*math.sin(math.radians(X-x)/2)**2)))
def coord(p):
    return [round(n,6) for n in p]

denied = {'private','no','customers','destination','permit','restricted','delivery','agricultural','forestry'}
walk = {'pedestrian','footway','path','steps','living_street'}
local = {'service','residential','unclassified','tertiary','tertiary_link'}
def routable(t):
    h=t.get('highway')
    foot=t.get('foot')
    explicit=foot in {'yes','designated','permissive','official'}
    if h is None or h in {'construction','proposed','raceway','motorway','motorway_link','trunk','trunk_link'}:
        return False
    if foot in denied or (t.get('access') in denied and not explicit) or t.get('area')=='yes':
        return False
    if 'foot:conditional' in t or 'access:conditional' in t or 'oneway:foot:conditional' in t:
        return False
    if (t.get('tunnel') not in (None,'no','building_passage') or t.get('location')=='underground') and h not in walk:
        return False
    if h in local and (t.get('sidewalk') in ('no','separate') or t.get('service') in ('driveway','parking_aisle')) and not explicit:
        return False
    return h in walk|local or explicit or (h in {'primary','primary_link','secondary','secondary_link'} and t.get('sidewalk') in {'yes','both','left','right'})

# This mapped water multipolygon extends beyond the extract. Use only real outer
# line segments present in the snapshot. Never close or fill the partial ring.
water_relation=next((e for e in root.findall('relation') if e.get('id')=='14069780'),None)
banks={int(m.get('ref')) for m in water_relation.findall('member') if m.get('type')=='way' and m.get('role')=='outer'} if water_relation is not None else set()
g=defaultdict(list)
blocked={i for i,(_,t) in nodes.items() if t.get('foot') in denied or t.get('access') in denied or t.get('barrier') in {'wall','fence','gate','lift_gate','turnstile','swing_gate','stile'} and t.get('foot') not in {'yes','designated','permissive'}}
features=[]
for i,(ids,t) in ways.items():
    xy=[point(j) for j in ids if j in nodes]
    if not any(inside(p,DISPLAY) for p in xy):
        continue
    h=t.get('highway')
    river=t.get('waterway')=='river'
    allowed=routable(t)
    style= None
    closed=ids[0]==ids[-1] and len(xy)==len(ids) if ids else False
    if t.get('leisure')=='park' and closed: style='park'
    elif t.get('natural')=='water' and closed: style='water'
    elif i in banks: style='bank'
    elif river: style='river'
    elif h and t.get('tunnel','no')=='no' and h not in {'construction','proposed','corridor','elevator','platform','motorway_link'} and t.get('location')!='underground':
        if h in walk or h=='cycleway': style='walk'
        elif h in local|{'secondary','secondary_link','primary','primary_link','trunk','motorway'}:style='road'
    elif i==128400530 or i==1313913573: style='landmark'
    if style is not None:
        run=[]
        for node in ids+[None]:
            if node in nodes:
                run.append(coord(point(node)))
            else:
                if len(run)>1:
                    features.append({'id':i,'coordinates':run,'kind':style,**({'name':t['name']} if 'name' in t else {})})
                run=[]
    if not allowed: continue
    for a,b in zip(ids,ids[1:]):
        if a not in nodes or b not in nodes or a in blocked or b in blocked or a==b:
            continue
        meters=dist(point(a),point(b))
        weighted=meters*(1 if h in walk else 1.12 if h in local else 1.35)
        one=t.get('oneway:foot')
        if one!='-1':g[a].append((b,weighted,meters,i))
        if one not in {'yes','1','true'}:g[b].append((a,weighted,meters,i))
        g[a];g[b]

def traverse(start):
    q=[(0,start)];cost={start:0}; path={}
    while q:
        total,n=heapq.heappop(q)
        if total!=cost[n]:continue
        for nxt,v,meters,w in g[n]:
            d=total+v
            if d<cost.get(nxt,math.inf):
                cost[nxt]=d;path[nxt]=(n,meters,w);heapq.heappush(q,(d,nxt))
    return cost,path

# For streets, choose a real junction/node near the middle of the stated way.
# Park uses a mapped street-side arrival point: there is no connected mapped foot path into its polygon.
def midpoint(ids):
    pairs=[(a,b,dist(point(a),point(b))) for a,b in zip(ids,ids[1:])]
    half=sum(x[2] for x in pairs)/2
    for a,b,d in pairs:
        if half<=d:return point(a if half<=d/2 else b)
        half-=d
    return point(ids[-1])

cfg = {
 '江汉路站':('node',1419152461,'以站点标记定位，路线起终点为附近公共步行路网落点'),
 '大智路站':('node',1703084331,'以站点标记定位，路线起终点为附近公共步行路网落点'),
 '平和打包厂':('node',6951374038,'历史建筑标记；不含进入建筑'),
 '黎黄陂路':('way',177632669,'选取步行街路段中部，不代表整条路'),
 '兰陵路':('way',177634328,'选取道路中部，不代表整条路'),
 '江汉关大楼':('way',128400530,'建筑轮廓中心；不含进入建筑'),
 '汉口江滩':('way',1525361096,'一期街侧到达点（黎黄陂路沿江端）；不代表公园正式入口'),
 '吉庆街':('way',177629406,'选取道路中部，不代表整条路'),
}
def inpoly(p,pts):
    x,y=p; inside=False
    for (a,b),(c,d) in zip(pts,pts[1:]):
        if (b>y)!=(d>y) and x < (c-a)*(y-b)/(d-b)+a:inside=not inside
    return inside
ref=point(1419152461)
main=traverse(min(g,key=lambda i:dist(point(i),ref)))[0]
stops={}
anchors={}
for name,(kind,id,remark) in cfg.items():
    candidates=main.keys()
    if kind=='node':
        target=point(id)
    else:
        ids,t=ways[id]
        if name=='汉口江滩':
            # Riverfront end of the mapped Lihuangpi pedestrian road; no invented crossing.
            target=point(1880504376)
            candidates=[i for i in main if i==1880504376]
        elif t.get('building'):
            target=tuple(sum(x)/len(x) for x in zip(*(point(j) for j in ids[:-1])))
        else:
            target=midpoint(ids)
            candidates=[i for i in ids if i in main]
    anchor=min(candidates,key=lambda i:dist(target,point(i)))
    if name=='汉口江滩':target=point(anchor)
    offset=int(round(dist(target,point(anchor))))
    assert offset<100,(name,offset)
    lon,lat=coord(target)
    anchors[name]=anchor
    stops[name]={'lat':lat,'lon':lon,'osm':f'https://www.openstreetmap.org/{kind}/{id}','anchor':coord(point(anchor)),
                 'anchorOsm':f'https://www.openstreetmap.org/node/{anchor}','offsetMeters':offset,'approximate':True,'remark':remark}

routes={}
for a,b in itertools.combinations(anchors,2):
    _, prev=traverse(anchors[a]); n=anchors[b]; ids=[n]; sections=[]; length=0
    while n!=anchors[a]:
        n,m,w=prev[n];length+=m;ids.append(n);sections.append(w)
    assert len(ids)>1
    routes[a+'|'+b]={'coordinates':[coord(point(n)) for n in reversed(ids)],'meters':round(length),
                     'osmWays':list(dict.fromkeys(reversed(sections)))}
assert len(routes)==28
data={'source':SOURCE,'fetchedAt':sys.argv[2],'attribution':'© OpenStreetMap contributors',
      'license':'https://opendatacommons.org/licenses/odbl/1-0/',
      'bounds':DISPLAY,'stops':stops,'ways':features,'routes':routes}
payload=json.dumps(data,ensure_ascii=False,separators=(',',':'))
print('/* © OpenStreetMap contributors • ODbL 1.0 • see data/README.md. */')
print('globalThis.HankouGeodata = '+payload+';')
print("if (typeof module !== 'undefined' && module.exports) module.exports = globalThis.HankouGeodata;")
