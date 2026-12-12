const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
test('shared DOM helper preserves optional classes and text',()=>{
  const window={};
  const document={createElement:tag=>({tagName:tag,className:'',textContent:''})};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../web/dashboard/dom.js'),'utf8'),{window,document});
  const {mk,seasonAbbreviations}=window.bkDom;
  assert.deepEqual(mk('span','name','Mercury'),{tagName:'span',className:'name',textContent:'Mercury'});
  assert.deepEqual(mk('div',null,null),{tagName:'div',className:'',textContent:''});
  assert.equal(mk('span','',0).textContent,0);
  assert.equal(seasonAbbreviations['Mechtanium Surge'],'MS');
  assert.ok(Object.isFrozen(seasonAbbreviations));
});
