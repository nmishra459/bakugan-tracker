const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {render}=require('../tools/native-notices.cjs');
test('native notices include resolved external versions and texts, and flag omissions',()=>{
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'bk-notices-'));
 try{
  const pkg=(name,extra={})=>{const dir=path.join(temp,name);fs.mkdirSync(dir);return {id:name,name,version:'1.2.3',manifest_path:path.join(dir,'Cargo.toml'),source:'registry+test',...extra};};
  const a=pkg('alpha',{license:'MIT OR Apache-2.0',license_file:'terms.txt'}),b=pkg('beta'),local=pkg('local',{source:null}),unused=pkg('unused');
  fs.writeFileSync(path.join(temp,'alpha','LICENSE-MIT'),'MIT copyright example');
  fs.writeFileSync(path.join(temp,'alpha','terms.txt'),'Declared custom notice');
  const result=render({packages:[b,a,local,unused],resolve:{nodes:[a,b,local].map(p=>({id:p.id}))}},'x86_64-pc-windows-msvc');
  assert.equal(result.count,2);
  assert.match(result.text,/alpha 1\.2\.3/);assert.match(result.text,/MIT copyright example/);assert.match(result.text,/Declared custom notice/);
  assert.match(result.text,/beta 1\.2\.3: no declared license; no packaged license or notice text found/);
  assert.doesNotMatch(result.text,/unused 1\.2\.3|local 1\.2\.3/);
  assert.equal(result.review.length,1);
  assert.throws(()=>render({packages:[]},'test'),/resolved dependency graph/);
 }finally{fs.rmSync(temp,{recursive:true,force:true});}
});
