const test=require('node:test');
const assert=require('node:assert/strict');
const ref=require('../web/dashboard/g-power-reference.js');
const schema=require('../web/dashboard/schema.js');
test('reference candidates do not guess editions or apply across generations',()=>{
 const r={bakugan:'Taylean',attribute:'Ventus',finish:'',notes:''};
 assert.deepEqual(ref.lookup(r,'priced').values,['770','850','960']);
 assert.equal(ref.lookup({...r,finish:'BakuSurge'},'priced'),null);
 assert.equal(ref.lookup({...r,attribute:'Pyrus/Ventus'},'priced'),null);
 assert.equal(ref.lookup(r,'b1'),null);
 assert.equal(ref.lookup({...r,notes:'custom'},'priced'),null);
});
test('reference wheels retain duplicate printed values; split halves are not paired by guessing',()=>{
 const wheel=ref.lookup({bakugan:'Infinity Helios',attribute:'Subterra'},'priced');
 assert.deepEqual(schema.parseGPower(wheel.values[0]).values,[550,700,800,800,950,950]);
 const split=ref.lookup({bakugan:'Mutant Taylean',attribute:'Ventus'},'priced');
 assert.equal(split.kind,'split');assert.deepEqual(split.values.lower,[[150,180],[170,230],[140,200]]);
});
