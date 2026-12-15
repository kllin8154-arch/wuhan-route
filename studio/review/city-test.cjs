const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const read=p=>fs.readFileSync(__dirname+'/'+p,'utf8');
const base={URL,URLSearchParams};
const ctx=vm.createContext(base);
for(const f of ['data/city.js','data/location-graph.js','data/wuhan-water.js','city-atlas.js','location-route.js','media/films/catalog.js']){
 vm.runInContext(read(f),ctx);
}
const {WuhanAtlas:atlas,WuhanLocation:g,HankouLocationGraph:graph,WuhanWater:water,HankouFilms:films}=base;
const src=atlas.routeLink('wuhan','tower','bus'),u=new URL(src);
assert.equal(u.origin,'https://uri.amap.com');
assert.equal(u.searchParams.get('from'),'114.424338,30.606981,武汉站');
assert.equal(u.searchParams.get('to'),'114.307795,30.542529,黄鹤楼');
assert.equal(u.searchParams.get('mode'),'bus');
assert.equal(atlas.routeLink('airport','museum','car').length>0,true);
assert.equal(atlas.routeLink('wuhan','wuhan','car'),'');
assert.equal(atlas.routeLink('我的设备坐标','tower','car'),'');
assert.equal(atlas.routeLink([114.281234,30.561234],'tower','car'),'');
assert.equal(atlas.routeLink('wuhan','tower','api'),'');
assert.ok(water.some(w=>w.name==='长江')&&water.some(w=>w.name==='汉江')&&water.some(w=>w.name==='东湖'&&w.closed));
for(const x of water.filter(x=>x.closed)){
 assert.equal(x.points[0].join(','),x.points.at(-1).join(','));
}
const a=graph.nodes[graph.anchors['江汉路站']];
const result=g.nearest(graph,{longitude:a[0],latitude:a[1],accuracy:30});
assert.equal(result.state,'near');assert.equal(result.offset,0);assert.equal(result.id,graph.anchors['江汉路站']);
assert.equal(g.nearest(graph,{longitude:a[0],latitude:a[1],accuracy:150}).state,'coarse');
assert.equal(g.nearest(graph,{longitude:a[0],latitude:a[1],accuracy:0}).state,'invalid');
assert.equal(g.nearest(graph,{longitude:113.264,latitude:23.129,accuracy:12}).state,'out');
const routes=g.connect(graph,result.id);
assert.ok(routes['平和打包厂'].meters>700&&routes['平和打包厂'].meters<1120);
assert.equal(routes['平和打包厂'].coordinates[0].join(','),a.join(','));
const links=new Set(graph.edges.map(edge=>graph.nodes[edge[0]].join(',')+'|'+graph.nodes[edge[1]].join(',')));
for(const r of Object.values(routes))for(let i=1;i<r.coordinates.length;i++){
 assert.ok(links.has(r.coordinates[i-1].join(',')+'|'+r.coordinates[i].join(',')));
}
let state,calls=0;
g.request(null,()=>{},e=>{state=e;});assert.equal(state,'unsupported');
g.request({getCurrentPosition(ok,err,options){calls++;assert.equal(options.maximumAge,0);assert.equal(options.enableHighAccuracy,false);err({code:1});}},()=>{},e=>{state=e;});
assert.equal(calls,1);assert.equal(state,'denied');
g.request({getCurrentPosition(ok,err){err({code:3});}},()=>{},e=>{state=e;});assert.equal(state,'timeout');
const rex=/^media\/films\/[a-z0-9._/-]+\.mp4$/;
let count=0;
for(const f of [films.master,...Object.values(films.attractions)]){
 assert.ok(rex.test(f.src));assert.ok(f.caption);assert.ok(fs.statSync(__dirname+'/'+f.src).size>10000);assert.ok(fs.statSync(__dirname+'/'+f.poster).size>1000);count++;
}
assert.ok(films.master.duration>=30);assert.ok(count>=6);
assert.ok(read('index.html').includes('id="city-movie-player" controls playsinline preload="none"'));
assert.ok(!/localStorage|sessionStorage|fetch\(/.test(read('city-shell.js')+read('location-route.js')));
console.log('PASS: Wuhan city public route endpoints, privacy filters, actual OSM link-based GPS path, denial/timeout, genuine water vectors and '+count+' film manifest entries.');
