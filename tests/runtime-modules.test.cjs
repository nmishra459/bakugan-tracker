const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const model = require('../web/runtime/model.js');
const load = (file, context) => vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../web/runtime',file),'utf8'),context,{filename:file});
const snapshots = Object.fromEntries(model.allNames.map(id=>[id,require('../web/data/'+id+'.json')]));
function dataHarness(){
  const window={}, errors=[];
  let scheduled=0;
  load('runtime-data.js',{window,console:{error:(...args)=>errors.push(args)}});
  const data=window.bkCreateRuntimeData(model,()=>scheduled++);
  return {data,errors,scheduled:()=>scheduled};
}
test('runtime data caches calculated dependencies until the next revision',()=>{
  const {data,scheduled}=dataHarness();
  let calls=0;
  data.calcs.count={inputs:['priced'],fn:rows=>{calls++;return rows.length;}};
  data.calcs.double={inputs:['count'],fn:n=>n*2};
  assert.equal(data.calcState('double').status,'loading');
  data.apply([{id:'priced',answer:snapshots.priced,data:[1,2]}]);
  assert.equal(data.calcState('double').data,4);
  assert.equal(data.calcState('double').data,4);
  assert.equal(calls,1);
  data.apply([{id:'priced',answer:snapshots.priced,data:[1,2,3]}]);
  assert.equal(data.calcState('double').data,6);
  assert.equal(calls,2);
  assert.equal(scheduled(),2);
});
test('runtime data handles dependency cycles, loader errors and calculation exceptions',()=>{
  const {data,errors}=dataHarness();
  data.calcs.a={inputs:['b'],fn:()=>1};
  data.calcs.b={inputs:['a'],fn:()=>2};
  assert.equal(data.calcState('a').status,'error');
  data.calcs.dependent={inputs:['priced'],fn:()=>1};
  data.model.fail('priced',Error('offline'));
  data.dataChanged();
  assert.equal(data.calcState('dependent').status,'error');
  data.calcs.broken={inputs:[],fn:()=>{throw Error('broken');}};
  assert.equal(data.calcState('broken').status,'error');
  assert.match(data.calcState('broken').error,/broken/);
  assert.equal(errors.length,1);
});
test('runtime data validates and prepares snapshots before publishing a batch',async()=>{
  const {data,scheduled}=dataHarness();
  for(const id of model.allNames)data.loaders[id]={fn:({answer})=>({rows:answer.values.slice(1)})};
  const prepared=await data.prepare(snapshots);
  assert.equal(prepared.length,model.allNames.length);
  assert.equal(data.state('priced').status,'loading');
  let notified=0;
  data.onData.push(()=>{notified++;assert.ok(model.allNames.every(id=>data.state(id).status==='ok'));});
  data.apply(prepared);
  assert.equal(data.state('priced').data.length,snapshots.priced.values.length-1);
  assert.equal(notified,1);
  assert.equal(scheduled(),1);
  await assert.rejects(data.prepare({...snapshots,priced:{values:[]}}),/invalid header/);
  assert.equal(notified,1);
});
test('runtime data normalizes loader outputs and isolates notification failures',async()=>{
  const {data,errors,scheduled}=dataHarness();
  for(const [out,want] of [[[1],[1]],[{rows:[2]},[2]],[{data:[3]},[3]],[{data:4},[4]],[null,[]]]){
    data.loaders.priced={fn:()=>out};
    const result=await data.parseDataset('priced',snapshots.priced);
    assert.equal(JSON.stringify(result.data),JSON.stringify(want));
  }
  let notified=0;
  data.onData.push(()=>{throw Error('listener');},()=>notified++);
  data.dataChanged();
  assert.equal(errors.length,1);
  assert.equal(notified,1);
  assert.equal(scheduled(),1);
});
function drawHarness(){
  const nodes=[],frames=[],errors=[],observed=[];
  let resize;
  class ResizeObserver {
    constructor(fn){resize=fn;}
    observe(el){observed.push(el);}
  }
  const window={ResizeObserver};
  const context={window,ResizeObserver,document:{querySelectorAll:()=>nodes},console:{error:(...args)=>errors.push(args)},requestAnimationFrame:fn=>{frames.push(fn);return frames.length;}};
  load('runtime-draw.js',context);
  const scheduler=window.bkCreateDrawScheduler(()=>({status:'ok'}));
  const node=(name,{hidden=false,nested=false,source=''}={})=>{
    const el={dataset:{draw:name,source},closest:()=>hidden?{}:null,parentElement:{closest:()=>nested?{}:null},classList:{remove:()=>{}},replaceChildren:()=>{},getBoundingClientRect:()=>({width:100})};
    nodes.push(el);return el;
  };
  return {scheduler,node,frames,errors,observed,resize:entries=>resize(entries),flush:()=>{assert.ok(frames.length);frames.shift()();}};
}
test('render scheduler coalesces requests and skips hidden and nested drawings',()=>{
  const h=drawHarness(),seen=[];
  const a=h.node('a'),b=h.node('b');
  h.node('a',{hidden:true});h.node('a',{nested:true});
  h.scheduler.register('a',el=>seen.push(el));
  h.scheduler.register('b',el=>seen.push(el));
  h.scheduler.schedule('a');h.scheduler.schedule();
  assert.equal(h.frames.length,1);
  h.flush();
  assert.deepEqual(seen,[a,b]);
  assert.equal(h.observed.length,2);
  h.scheduler.schedule('b',b);
  h.flush();
  assert.deepEqual(seen,[a,b,b]);
});
test('render scheduler mounts once and remounts a component after update failure',()=>{
  const h=drawHarness();h.node('x');
  let mounts=0,updates=0,unmounts=0,fail=false;
  h.scheduler.register('x',{mount:()=>({id:++mounts}),update:(el,state)=>{assert.equal(state.id,mounts);updates++;if(fail)throw Error('draw failed');},unmount:()=>unmounts++});
  h.flush();h.scheduler.schedule('x');h.flush();
  assert.equal(mounts,1);assert.equal(updates,2);
  fail=true;h.scheduler.schedule('x');h.flush();
  assert.equal(unmounts,1);assert.equal(h.errors.length,1);
  fail=false;h.scheduler.schedule('x');h.flush();
  assert.equal(mounts,2);assert.equal(updates,4);
});
test('resize observer only schedules changed positive widths',()=>{
  const h=drawHarness();const el=h.node('x');let calls=0;
  h.scheduler.register('x',()=>calls++);h.flush();
  h.resize([{target:el,contentRect:{width:100}}]);
  assert.equal(h.frames.length,0);
  h.resize([{target:el,contentRect:{width:0}}]);
  assert.equal(h.frames.length,0);
  h.resize([{target:el,contentRect:{width:140}}]);
  assert.equal(h.frames.length,1);h.flush();assert.equal(calls,2);
});
