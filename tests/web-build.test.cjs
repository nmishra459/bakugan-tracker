const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {build}=require('../tools/web-build.cjs');
test('web staging preserves public assets and excludes development infrastructure',()=>{
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'bk-web-')),out=path.join(temp,'site');
 try{
  build(out);
  for(const p of ['.nojekyll','index.html','sw.js','offline-assets.js','version.json','runtime/runtime.js','dashboard/index.html','data/wishlist.json','LICENSE','CHANGELOG.md','legal/THIRD-PARTY-NOTICES.md','legal/PHOTO-RIGHTS.csv'])assert.ok(fs.existsSync(path.join(out,p)),p);
  for(const p of ['tools','tests','docs','src-tauri','native-storage','node_modules','package.json','.git','.github','sync','web','standalone'])assert.ok(!fs.existsSync(path.join(out,p)),p);
  const html=fs.readFileSync(path.join(out,'index.html'),'utf8');
  for(const [,p] of html.matchAll(/(?:src|href)="([^"#?:]+)"/g))assert.ok(fs.existsSync(path.join(out,p)),p);
 }finally{fs.rmSync(temp,{recursive:true,force:true});}
});
