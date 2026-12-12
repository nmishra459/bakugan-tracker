const test=require('node:test'),assert=require('node:assert/strict');
const {createFilterState}=require('../web/dashboard/filters.js');
const schema=require('../web/dashboard/schema.js');
const rows=[
{bakugan:'Neo Dragonoid',group:'Pyrus',attribute:'Pyrus',season:'Battle Brawlers',size:'B1',finish:'Translucent',notes:'Rare'},
{bakugan:'Dragonoid',group:'Aquos',attribute:'Aquos',season:'Battle Brawlers',size:'B2',finish:'',notes:''},
{bakugan:'Helios',group:'Darkus',attribute:'Darkus',season:'New Vestroia',size:'',finish:'Pearl',notes:''},
{bakugan:'Naga',group:'Attribute-less',attribute:'',season:'Battle Brawlers',size:'B2',finish:'',notes:''}
];
const setup=()=>{let q='';const f=createFilterState({attributes:schema.attributes,subOf:r=>r.size,query:()=>q});return {f,setQuery:v=>{q=v;},names:()=>rows.filter(f.pass).map(r=>r.bakugan)};};
test('filter state combines attribute OR with season and text AND',()=>{
const {f,setQuery,names}=setup();assert.equal(f.active(),false);assert.equal(names().length,4);
f.attrs.add('Aquos');f.attrs.add('Pyrus');assert.deepEqual(names(),['Neo Dragonoid','Dragonoid']);
f.seasons.add('Battle Brawlers');setQuery('  translucent ');assert.deepEqual(names(),['Neo Dragonoid']);assert.equal(f.active(),true);
f.attrs.clear();f.seasons.clear();setQuery('');assert.equal(f.active(),false);
});
test('size filters apply only within their own season; Other includes attribute-less',()=>{
const {f,names}=setup();f.seasons.add('Battle Brawlers');f.seasons.add('New Vestroia');f.sizes['Battle Brawlers']='B2';f.updateSize();
assert.deepEqual(names(),['Dragonoid','Helios','Naga']);f.attrs.add('Other');assert.deepEqual(names(),['Naga']);
});
test('filter signatures are stable regardless of selection order',()=>{
const a=setup().f,b=setup().f;a.attrs.add('Aquos');a.attrs.add('Pyrus');b.attrs.add('Pyrus');b.attrs.add('Aquos');assert.equal(a.sig(),b.sig());
});
