const test=require('node:test');
const assert=require('node:assert/strict');
const ref=require('../web/dashboard/g-power-reference.js');
const schema=require('../web/dashboard/schema.js');
test('reference candidates are provisional and never replace recorded markings',()=>{
 const r={bakugan:'Taylean',attribute:'Ventus',finish:'',notes:'',tab:'Priced'};
 assert.deepEqual(ref.lookup(r).values,['770','850','960']);assert.equal(ref.describe(r).provisional,true);assert.equal(ref.describe(r).text,'770–960');
 assert.equal(ref.describe({...r,gPowerText:'850'}).provisional,false);assert.equal(ref.describe({...r,gPowerText:'unmarked'}).text,'unmarked');
 assert.equal(ref.lookup({...r,finish:'BakuSurge'}).scope,'mold');assert.equal(ref.lookup({...r,notes:'custom'}),null);assert.equal(ref.lookup({...r,attribute:'Pyrus/Ventus'}),null);
 assert.equal(ref.lookup({...r,tab:'Support'}),null);
});
test('release-specific entries and wheels preserve distinct readings',()=>{
 const wheel=ref.lookup({bakugan:'Infinity Helios',attribute:'Subterra'},'priced');assert.deepEqual(schema.parseGPower(wheel.values[0]).values,[550,700,800,800,950,950]);
 const split=ref.lookup({bakugan:'Mutant Taylean',attribute:'Ventus'},'priced');assert.equal(split.kind,'split');assert.deepEqual(split.values.lower,[[150,180],[170,230],[140,200]]);
 assert.deepEqual(ref.lookup({bakugan:'Blan Shoult',attribute:'Haos',finish:'Black and Gold'},'bakutech').values,['560','580']);
 assert.deepEqual(ref.lookup({bakugan:'Garganoid',attribute:'Ventus'},'b1').values,['570']);
 assert.ok(Object.keys(ref.data).length>140);
 for(const entry of Object.values(ref.data))for(const values of Object.values(entry.attributes))if(Array.isArray(values))for(const v of values)assert.ok(schema.parseGPower(v),v);
});

test('provisional ranking uses highest comparable value, excludes conditional and respects recorded values',()=>{
 const r={bakugan:'Taylean',attribute:'Ventus',tab:'Priced'};
 assert.equal(ref.powerScore(r),960);assert.equal(ref.powerScore({...r,gPowerText:'770'}),770);assert.equal(ref.powerScore({...r,gPowerText:'820+100'}),null);assert.equal(ref.matches(r,850),true);assert.equal(ref.matches({...r,gPowerText:'770'},850),false);
 assert.equal(ref.powerScore({bakugan:'Mercury Dragonoid',attribute:'Pyrus',tab:'Priced'}),null);
 assert.equal(ref.describe({name:'JetKor',type:'Battle Gear',accent:'Copper'}).text,'60–70');assert.equal(ref.describe({name:'Falcon Fly',type:'Trap'}).text,'N/A');
});
