const fs=require('node:fs'),path=require('node:path');
const publicFiles=new Set(['LICENSE','CHANGELOG.md','legal/THIRD-PARTY-NOTICES.md','legal/PHOTO-RIGHTS.csv']);
// Resolve the same paths that the staging build publishes. Older visual references
// predate web/ and continue to be served from their original root.
function webFile(repo,relative){
 const rel=relative.replace(/^\/+/,''),root=path.resolve(repo);
 const web=path.join(root,'web');
 const base=fs.existsSync(path.join(web,'index.html'))&&!publicFiles.has(rel)?web:root;
 const file=path.resolve(base,rel);
 return file.startsWith(base+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile()?file:null;
}
module.exports={webFile};
