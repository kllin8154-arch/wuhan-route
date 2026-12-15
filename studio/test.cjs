const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const html=fs.readFileSync(__dirname+'/index.html','utf8');
const scripts=[...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)];
assert.equal(scripts.length,2);
scripts.forEach(([,s])=>new vm.Script(s));
const {route,time,minutes,legs,places,reserve}=vm.runInNewContext(scripts[0][1]+'\n;({route,time,minutes,legs,places,reserve})');
const base={from:0,to:2,start:630,deadline:705};
const run=x=>route({...base,...x});
assert.equal(run().state,'stop');
assert.equal(run().selected.id,3);
assert.equal(time(run().arrival),'11:24');
assert.equal(time(run().selected.latest),'11:17');
assert.equal(run({delay:15}).state,'direct');
assert.equal(time(run({delay:15}).arrival),'11:11');
assert.notEqual(run({skip:[3]}).selected?.id,3);
assert.equal(run({deadline:656}).state,'tight');
assert.equal(run({deadline:655}).state,'late');
assert.equal(run({deadline:629}).state,'invalid');
assert.equal(minutes('24:00'),NaN);
assert.equal(time(1450),'次日 00:10');
const saved=legs[2][0]; legs[2][0]=undefined;
assert.equal(run().state,'unknown'); legs[2][0]=saved;
let count=0;
for(let from=0;from<places.length;from++)
for(let to=0;to<places.length;to++)
for(const deadline of [631,655,657,670,685,705,730,840])
for(const delay of [0,15,45]){
 const x=run({from,to,deadline,delay,skip:[5]});
 assert.equal(x.to,to);
 assert.equal(x.slack,deadline-x.arrival);
 assert.equal(x.state,x.slack<0?'late':x.slack<reserve?'tight':x.selected?'stop':'direct');
 if(x.selected){
   const s=x.selected;
   assert.ok(![from,to,5].includes(s.id));
   assert.equal(s.at,x.depart+s.a);
   assert.equal(s.leave,s.at+s.stay);
   assert.equal(x.arrival,s.leave+s.b);
   assert.ok(s.latest>=s.leave);
 }else assert.equal(x.arrival,x.depart+x.direct);
 count++;
}
console.log('PASS: boundary tests and '+count+' route cases');

const ui={}, scenes=[], mapFocus=[]; let pinChanged;
function Option(name,value,initial,selected){return {value,selected}}
for(const [,tag,id,attrs] of html.matchAll(/<([a-z]+)[^>]*? id="([\w-]+)"([^>]*)>/g)){
  const value=(attrs.match(/value="(.*?)"/)||[])[1]||'';
  ui[id]={value,style:{},attrs:{},focus(){},setAttribute(k,v){this.attrs[k]=v;},querySelector:()=>null,add(o){if(o.selected)this.value=o.value}};
}
const window={WuhanFlight:{mount(host,options){assert.equal(host,ui.flight);pinChanged=options.onFocus;return {setRoute:names=>scenes.push(Array.from(names)),focusStop:name=>{mapFocus.push(name);pinChanged(name);}}}}};
const context=vm.createContext({window,document:{getElementById:id=>ui[id]},Option,console});
scripts.forEach(([,s])=>vm.runInContext(s,context));
const initial=['江汉路站','黎黄陂路','平和打包厂'];
assert.deepEqual(scenes,[]);
assert.ok(html.includes('poster="media/hankou-poster.jpg" src="media/hankou-route.mp4"'));
assert.ok(html.includes('固定示例短片，不随你的行程变化'));
ui['show-map'].onclick();
assert.equal(ui['film-panel'].hidden,true);
assert.equal(ui['map-panel'].hidden,false);
assert.deepEqual(scenes.at(-1),initial);
ui['show-film'].onclick();
assert.equal(ui['film-panel'].hidden,false);
assert.equal(ui['map-panel'].hidden,true);
ui.delay.onclick();
assert.deepEqual(scenes.at(-1),['江汉路站','平和打包厂']);
assert.match(ui.view.innerHTML,/再停一站就留不够/);
ui.undo.onclick();
assert.deepEqual(scenes.at(-1),initial);
ui.deadline.value='10:55';
ui.form.oninput();
assert.ok(ui.tools.hidden);
ui.form.onsubmit({preventDefault(){}});
assert.match(ui.view.innerHTML,/来不及/);
ui.deadline.value='10:28';
ui.form.onsubmit({preventDefault(){}});
assert.deepEqual(scenes.at(-1),[]);
assert.equal(ui['map-film'].hidden,true);
ui['chapter-1'].onclick();
assert.equal(ui['chapter-1'].attrs['aria-pressed'],'true');
assert.equal(ui.film.currentTime,undefined);
ui.film.readyState=1; ui.film.duration=15.08; ui.film.onloadedmetadata();
assert.equal(ui.film.currentTime,3.1);
ui.film.currentTime=8.9; ui.film.ontimeupdate();
assert.equal(ui['chapter-2'].attrs['aria-pressed'],'true');
ui.example.onclick();
assert.equal(ui.start.value,'10:30'); assert.equal(ui.deadline.value,'11:45');
assert.equal(ui.from.value,'0'); assert.equal(ui.to.value,'2');
assert.equal(ui['map-panel'].hidden,false);
assert.deepEqual(scenes.at(-1),initial);
assert.equal(mapFocus.at(-1),'平和打包厂');
assert.equal(ui['map-film'].hidden,false);
pinChanged('黎黄陂路');
ui['map-film'].onclick();
assert.equal(ui.film.currentTime,3.1);
assert.equal(ui['film-panel'].hidden,false);
ui.delay.onclick();
assert.equal(ui['map-film'].hidden,true);
assert.equal(ui.film.currentTime,3.1);
console.log('PASS: route-state, chapter timing, media independence, real example reset and bidirectional map linkage in simulated UI');
