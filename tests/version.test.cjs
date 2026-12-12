const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),{execFileSync}=require('node:child_process');
test('public and desktop versions derive from the package version',()=>{
 const root=path.resolve(__dirname,'..'),pkg=require('../package.json');
 assert.equal(require('../web/version.json').version,pkg.version);
 assert.equal(require('../src-tauri/tauri.conf.json').version,'../package.json');
 execFileSync(process.execPath,[path.join(root,'tools/version.cjs'),'--check']);
});
