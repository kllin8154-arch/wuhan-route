const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const root=__dirname+'/',html=fs.readFileSync(root+'index.html','utf8');
const scripts=[...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)];
assert.equal(scripts.length,2);
scripts.forEach(([,s])=>new vm.Script(s));
new vm.Script(fs.readFileSync(root+'real-map.js','utf8'));
assert.ok(!html.includes('const legs='));
const names=['江汉路站','大智路站','平和打包厂','黎黄陂路','兰陵路','江汉关大楼','汉口江滩','吉庆街'];
const initial=[names[0],names[3],names[2]];
const makeFixture=()=>{
  // Synthetic geometry below is test-only. Production never loads this fixture.
  const ll=Object.fromEntries(names.map((n,i)=>[n,[114.28+i*.003,30.585+(i%2)*.001]]));
  const routes={}; names.forEach((n,i)=>names.slice(i+1).forEach(m=>{
    const [a,b]=[ll[n],ll[m]];
    routes[n+'|'+m]={coordinates:[a,[a[0],b[1]],b]};
  }));
  return {stops:Object.fromEntries(names.map(n=>[n,{lon:ll[n][0],lat:ll[n][1]}])),routes};
};
const fixture=makeFixture();
const base={from:0,to:2,start:630,deadline:705};
const api=d=>vm.runInNewContext(scripts[0][1]+'\n;({route,time,minutes,pathFor,reserve});',{window:{HankouGeodata:d}});
const {route,time,minutes,pathFor,reserve}=api(fixture);
const run=x=>route({...base,...x});
assert.equal(run().state,'stop');
assert.equal(run().selected.id,3);
assert.deepEqual(JSON.parse(JSON.stringify(pathFor(2,0).coordinates)),fixture.routes[names[0]+'|'+names[2]].coordinates.slice().reverse());
assert.equal(run({deadline:base.start+1}).state,'late');
assert.equal(run({deadline:base.start+run().direct}).state,'tight');
assert.equal(run({deadline:629}).state,'invalid');
assert.equal(minutes('24:00'),NaN);
assert.equal(time(1450),'次日 00:10');
const broken=makeFixture();
delete broken.routes[names[0]+'|'+names[2]];
assert.equal(api(broken).route(base).state,'unknown');
assert.equal(api(null).route(base).state,'unknown');
let count=0;
for(let from=0;from<names.length;from++)
for(let to=0;to<names.length;to++)
for(const deadline of [631,655,657,670,685,705,730,840])
for(const delay of [0,15,45]){
 const x=run({from,to,deadline,delay,skip:[5]});
 assert.equal(x.to,to);assert.equal(x.slack,deadline-x.arrival);assert.equal(x.state,x.slack<0?'late':x.slack<reserve?'tight':x.selected?'stop':'direct');
 assert.equal(x.meters,x.paths.reduce((m,p)=>m+p.meters,0));
 if(x.selected){
   const s=x.selected;
   assert.ok(![from,to,5].includes(s.id));
   assert.equal(s.at,x.depart+s.a);assert.equal(s.leave,s.at+s.stay);assert.equal(x.arrival,s.leave+s.b);assert.ok(s.latest>=s.leave);
 }else assert.equal(x.arrival,x.depart+x.direct);
 count++;
}
console.log('PASS: fixture-only 1,536 route cases, unsupported data and reversal');
if(fs.existsSync(root+'data/hankou.js')){
 const ctx=vm.createContext({window:{}});vm.runInContext(fs.readFileSync(root+'data/hankou.js','utf8'),ctx);
 const data=ctx.HankouGeodata||ctx.window.HankouGeodata, live=api(data);
 assert.ok(data.ways.length>0);assert.ok(data.fetchedAt);assert.ok(data.routes);
 assert.ok(live.route(base).meters>0);
 console.log('Default itinerary '+Math.round(live.route(base).meters)+'m, direct '+live.pathFor(0,2).minutes+'min, arrival '+live.time(live.route(base).arrival));
 for(const [key,path] of Object.entries(data.routes)){
   assert.ok(path.coordinates.length>1,key);
   assert.ok(path.coordinates.every(([x,y])=>x>114&&x<115&&y>30&&y<31),key);
   const [from,to]=key.split('|').map(n=>names.indexOf(n));
   const result=live.pathFor(from,to);
   const [start,finish]=key.split('|').map(n=>data.stops[n].anchor.join(','));
   assert.equal(path.coordinates[0].join(','),start,key);
   assert.equal(path.coordinates.at(-1).join(','),finish,key);
   assert.ok(result?.meters>0,key);
   assert.ok(Math.abs((result.meters||0)-path.meters)<Math.max(2,path.meters*.04),key);
 }
 console.log('PASS: actual local OSM snapshot and all '+Object.keys(data.routes).length+' served route geometries');
}else console.log('SKIP: actual data file does not exist');
const ui={},scenes=[],focus=[],segmentCalls=[];
function Option(name,value,initial,selected){return {value,selected}}
for(const [,tag,id,attrs]of html.matchAll(/<([a-z]+)[^>]*? id="([\w-]+)"([^>]*)>/g)){
 const value=(attrs.match(/value="(.*?)"/)||[])[1]||'';
 ui[id]={value,style:{},attrs:{},focus(){},setAttribute(k,v){this.attrs[k]=v;},querySelector:()=>null,add(o){if(o.selected)this.value=o.value}};
}
let pinChanged,onOverview;
const window={HankouGeodata:fixture,WuhanFlight:{mount(host,options){
 assert.equal(host,ui.flight);pinChanged=options.onFocus;onOverview=options.onOverview;
 return {setRoute:(route,paths)=>scenes.push({route:Array.from(route),paths}),focusStop:name=>{focus.push(name);pinChanged(name);return true;},selectSegment:i=>{segmentCalls.push(i);return true;}};
}}};
const ctx=vm.createContext({window,document:{getElementById:id=>ui[id]},Option,console});
scripts.forEach(([,s])=>vm.runInContext(s,ctx));
assert.deepEqual(scenes.at(-1).route,initial);
assert.match(ui['departure-data'].innerHTML,/预计到达/);
assert.match(ui['map-legs'].innerHTML,/第 2 段/);
const clickSegment=(index,fromTimeline=false)=>{
  ui[fromTimeline?'view':'map-legs'].onclick({target:{closest:s=>s.includes('data-segment')?({dataset:{segment:String(index)}}):null}});
};
clickSegment(1,true);assert.equal(segmentCalls.at(-1),1);
onOverview();assert.equal(segmentCalls.at(-1),1); // Native map has already returned to overview.
clickSegment(-1);assert.equal(segmentCalls.at(-1),-1);
ui['show-map'].onclick();assert.equal(ui['film-panel'].hidden,true);assert.deepEqual(scenes.at(-1).route,initial);assert.equal(scenes.at(-1).paths.length,2);
ui['show-film'].onclick();assert.equal(ui['film-panel'].hidden,false);
ui.deadline.value='10:31';ui.form.oninput();assert.ok(ui.tools.hidden);assert.match(ui['departure-data'].innerHTML,/未应用/);
clickSegment(1);assert.equal(segmentCalls.at(-1),-1);
ui.form.onsubmit({preventDefault(){}});assert.match(ui.view.innerHTML,/来不及/);assert.equal(scenes.at(-1).paths.length,1);assert.doesNotMatch(ui['map-legs'].innerHTML,/第 2 段/);
ui.deadline.value='10:28';ui.form.onsubmit({preventDefault(){}});assert.deepEqual(scenes.at(-1).route,[]);assert.match(ui['departure-data'].innerHTML,/先检查/);assert.equal(ui['map-legs'].innerHTML,'');
ui['chapter-1'].onclick();assert.equal(ui['chapter-1'].attrs['aria-pressed'],'true');assert.equal(ui.film.currentTime,undefined);
ui.film.readyState=1;ui.film.duration=15.08;ui.film.onloadedmetadata();assert.equal(ui.film.currentTime,3.1);
ui.film.currentTime=8.9;ui.film.ontimeupdate();assert.equal(ui['chapter-2'].attrs['aria-pressed'],'true');
ui.example.onclick();assert.equal(ui.start.value,'10:30');assert.equal(ui.deadline.value,'11:45');assert.equal(ui['map-panel'].hidden,false);assert.deepEqual(scenes.at(-1).route,initial);assert.equal(focus.at(-1),'平和打包厂');
pinChanged('黎黄陂路');ui['map-film'].onclick();assert.equal(ui.film.currentTime,3.1);assert.equal(ui['film-panel'].hidden,false);
ui.delay.onclick();assert.equal(ui['map-film'].hidden,true);assert.equal(ui.film.currentTime,3.1);
ui.undo.onclick();assert.deepEqual(scenes.at(-1).route,initial);
console.log('PASS: map-first departure card, synchronized segment controls, invalid/draft handling, fixed film and reroute/undo');
