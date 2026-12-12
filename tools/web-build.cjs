// Stage the exact public web tree without exposing development infrastructure.
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),web=path.join(root,'web');
function build(out=path.join(root,'web-dist')){
 fs.rmSync(out,{recursive:true,force:true});fs.mkdirSync(out,{recursive:true});
 for(const name of ['.nojekyll','dashboard','runtime','data','icons','vendor','index.html','favicon.svg','manifest.webmanifest','offline-assets.js','sw.js','version.json'])
  fs.cpSync(path.join(web,name),path.join(out,name),{recursive:true});
 for(const name of ['LICENSE','CHANGELOG.md','legal'])fs.cpSync(path.join(root,name),path.join(out,name),{recursive:true});
 const manifest=JSON.parse(fs.readFileSync(path.join(out,'offline-assets.js'),'utf8').replace(/^const BK_OFFLINE = /,'').replace(/;\s*$/,''));
 for(const p of manifest.assets)if(!fs.statSync(path.join(out,p)).isFile())throw Error('Missing web asset '+p);
 return out;
}
if(require.main===module)console.log('Web assets staged at '+build());
module.exports={build};
