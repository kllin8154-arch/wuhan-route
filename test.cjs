// Run with: node test.cjs
const fs=require('node:fs');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const page=fs.readFileSync(__dirname+'/index.html','utf8');
const scripts=[...page.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)];
assert.equal(scripts.length,2);
scripts.forEach(([,s])=>new vm.Script(s));
const {plan,spots,fmt,minutes}=vm.runInNewContext(scripts[0][1]+'\n;({plan,spots,fmt,minutes})');
const basic={from:0,to:2,start:600,limit:780,buffer:20};
const run=(x={})=>plan({...basic,...x});
assert.equal(run().status,'ok');
assert.ok(run().steps.length>1);
assert.equal(run({limit:646}).status,'ok');
assert.equal(run({limit:645}).status,'tight');
assert.equal(run({limit:626}).status,'tight');
assert.equal(run({limit:625}).status,'late');
assert.equal(run({limit:600}).status,'invalid');
assert.equal(run({limit:500}).status,'invalid');
assert.equal(run({limit:1440}).status,'invalid');
assert.equal(run({start:NaN}).status,'invalid');
assert.equal(run({pace:0}).status,'invalid');
assert.equal(run({delay:160}).status,'late');
assert.equal(run({omit:[3,4,5,6,7,8,9]}).steps.length,1);
assert.equal(run({to:0}).steps.at(-1).id,0);
assert.equal(fmt(run({start:1430,limit:1439}).time),'次日 00:16');
const leg=minutes[2][0]; minutes[2][0]=undefined;
assert.equal(run().status,'unknown'); minutes[2][0]=leg;
let count=0;
for(let from=0;from<spots.length;from++)
for(let to=0;to<spots.length;to++)
for(const limit of [601,630,660,720,780,990])
for(const pace of [1,1.5]){
  const r=run({from,to,limit,pace,omit:[5],interest:'建筑'});
  assert.equal(r.steps.at(-1).id,to);
  assert.equal(r.slack,limit-r.time);
  assert.equal(r.time,r.steps.reduce((t,s)=>t+s.leg+s.stay,r.depart));
  assert.equal(r.status,r.slack<0?'late':r.slack<20?'tight':'ok');
  if(r.status!=='ok')assert.equal(r.steps.length,1);
  const ids=r.steps.slice(0,-1).map(s=>s.id);
  assert.equal(new Set(ids).size,ids.length);
  assert.ok(!ids.some(i=>[from,to,5].includes(i)));
  count++;
}
console.log('PASS: HTML script compilation, boundary checks and '+count+' route scenarios');

