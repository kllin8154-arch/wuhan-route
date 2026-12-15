const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const listeners={},events=[],entries=[{parent:'preserved'}];let index=0;
const window={history:{get state(){return entries[index]},pushState(s){entries.splice(++index,entries.length,s)},back(){if(index){index--;listeners.popstate({state:this.state});}},forward(){if(index<entries.length-1){index++;listeners.popstate({state:this.state});}}},addEventListener(k,cb){listeners[k]=cb;}};
const element=(name='')=>({name,hidden:false,attrs:{},focus(){events.push('focus:'+name)},isConnected:true,setAttribute(k,v){this.attrs[k]=v;},children:[],classList:{keys:new Set(),add(k){this.keys.add(k)},remove(k){this.keys.delete(k)}},append(...a){this.children.push(...a)},replaceChildren(){this.children=[]},removeAttribute(k){delete this[k];}});
const slots={},dialog=element('dialog'),modalListeners={};let pause=0,fallbacks=0;
dialog.querySelector=s=>slots[s]??=element(s);
dialog.addEventListener=(k,f)=>modalListeners[k]=f;
dialog.showModal=()=>{assert.ok(!dialog.open);dialog.open=true;};
dialog.close=()=>{assert.ok(dialog.open);dialog.open=false;};
const sandbox={window,document:{createElement:tag=>element(tag)},URL};
const data=vm.runInNewContext(fs.readFileSync(path.join(__dirname,'data/scenes.js'),'utf8')+'\n;HankouScenes',sandbox);
window.HankouScenes=data;
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'scene-view.js'),'utf8'),sandbox);
const p={osm:'https://www.openstreetmap.org/node/6951374038',remark:'街边参考点'};
const fallback=element('fallback');
const sample={viewport:'dragged',zoom:2,segment:1,plan:'11:22'};
const view=window.HankouSceneView.start(dialog,{
 point:n=>n==='未知地点'?null:p,
 context:n=>window.HankouSceneView.routeBrief(n,[{name:'平和打包厂',when:'11:22',detail:'预计到达'}]),
 fallbackFocus:()=>{fallbacks++;return fallback;},pause:()=>{pause++;}
});
const trigger=element('pin-trigger');
assert.equal(view.open('未知地点',trigger),false);
assert.ok(view.open('平和打包厂',trigger));assert.ok(dialog.open);
assert.equal(events.at(-1),'focus:#scene-close');assert.equal(pause,1);
assert.equal(window.history.state.parent,'preserved');
assert.equal(slots['#scene-title'].textContent,'平和打包厂');
assert.match(slots['#scene-plan'].textContent,/11:22/);
assert.equal(slots['#scene-map-mode'].attrs['aria-pressed'],'true');
slots['#scene-photo-mode'].onclick();
assert.equal(slots['#scene-photo-mode'].attrs['aria-pressed'],'true');
assert.equal(slots['#scene-phase'].textContent,'正在加载照片');
const photo=slots['.scene-photo'];assert.match(photo.src,/pinghe\.webp$/);
photo.onload();assert.equal(photo.hidden,false);assert.ok(slots['.scene-photo-area'].classList.keys.has('is-photo'));
assert.equal(slots['#scene-phase'].textContent,'地点实照 · 静态画面');
assert.match(slots['#scene-source'].href,/^https:\/\/commons.wikimedia.org/);
assert.match(slots['#scene-rights'].children.join(' '),/摄影/);
slots['#scene-close'].onclick();
assert.ok(!dialog.open);assert.equal(index,0);assert.equal(events.at(-1),'focus:pin-trigger');
assert.deepEqual(sample,{viewport:'dragged',zoom:2,segment:1,plan:'11:22'});
window.history.forward();assert.ok(dialog.open);assert.equal(slots['#scene-title'].textContent,'平和打包厂');
window.history.back();assert.ok(!dialog.open);assert.equal(events.at(-1),'focus:pin-trigger');
assert.ok(view.open('兰陵路',trigger));
assert.equal(slots['#scene-phase'].textContent,'暂无已核实的实照');assert.ok(photo.hidden);assert.ok(!photo.src);
modalListeners.cancel({preventDefault(){}});assert.ok(!dialog.open);assert.equal(events.at(-1),'focus:pin-trigger');
assert.ok(view.open('黎黄陂路',trigger));photo.onerror();assert.ok(photo.hidden);assert.equal(slots['#scene-phase'].textContent,'照片未载入');
modalListeners.pointerdown({target:{}});
modalListeners.click({target:dialog});assert.ok(dialog.open);
modalListeners.pointerdown({target:dialog});
modalListeners.click({target:dialog});assert.ok(!dialog.open);
const unsafe={image:{src:'https://bad.example/out.jpg',author:'unknown',license:'foo',licenseUrl:'https://example.com',source:'https://example.com/photo'}};
window.HankouScenes['拒绝图片']=unsafe;assert.ok(view.open('拒绝图片',trigger));assert.ok(photo.hidden);assert.ok(!photo.src);
trigger.isConnected=false;view.close();assert.equal(fallbacks,1);assert.equal(events.at(-1),'focus:fallback');
assert.equal(view.close(),undefined);
const refs=Object.values(data).flatMap(x=>x.image?[x.image.src]:[]);
assert.equal(refs.length,8); // seven production records, plus rejected-image fixture above.
assert.equal(refs.filter(x=>/^media\/scenes\//.test(x)).length,7);
for(const rel of refs.filter(x=>/^media\/scenes\//.test(x)))assert.ok(fs.statSync(path.join(__dirname,rel)).size>1000,rel);
console.log('PASS: licensed media load, agency labels, missing/errored/untrusted fallback, close/Escape/backdrop/Back/Forward and focus restoration');

