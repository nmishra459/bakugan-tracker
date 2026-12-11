// Collect upstream notices from the Cargo graph resolved for the desktop build.
// This intentionally includes build/dev dependencies present in the filtered graph;
// it is an attribution inventory, not a determination of which code is linked.
const fs=require('node:fs'),path=require('node:path');
const {execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..');
const noticeName=/^(?:licen[cs]e|copying|copyright|notice|unlicense)(?:$|[-_. ])/i;
function noticeFiles(pkg){
 const base=path.dirname(pkg.manifest_path), files=new Set();
 const add=p=>{if(fs.existsSync(p)&&fs.statSync(p).isFile())files.add(p);};
 if(pkg.license_file)add(path.resolve(base,pkg.license_file));
 function visit(dir,depth){
  for(const entry of fs.readdirSync(dir,{withFileTypes:true})){
   const p=path.join(dir,entry.name);
   if(entry.isFile()&&noticeName.test(entry.name))add(p);
   if(entry.isDirectory()&&depth>0&&!['.git','target','node_modules'].includes(entry.name))visit(p,depth-1);
  }
 }
 visit(base,3);
 return [...files].sort().map(p=>({name:path.relative(base,p).split(path.sep).join('/'),text:fs.readFileSync(p,'utf8')}));
}
function render(metadata,target){
 if(!metadata.resolve?.nodes?.length)throw Error('Cargo did not return a resolved dependency graph');
 const ids=new Set(metadata.resolve.nodes.map(n=>n.id)),packages=metadata.packages.filter(p=>ids.has(p.id)&&p.source);
 packages.sort((a,b)=>(a.name+'@'+a.version).localeCompare(b.name+'@'+b.version,'en'));
 if(!packages.length)throw Error('No external packages found in Cargo graph');
 const lines=['Bakugan Tracker - Native dependency notices','Target: '+target,'Resolved external packages: '+packages.length,'Includes packages in Cargo filtered graph, potentially including build and development dependencies.','This inventory is not a legal audit; review missing texts, license conditions, bundled native code and installer components.',''];
 const review=[];
 for(const pkg of packages){
  const files=noticeFiles(pkg), reasons=[];
  if(!pkg.license&&!pkg.license_file)reasons.push('no declared license');
  if(!files.length)reasons.push('no packaged license or notice text found');
  if(reasons.length)review.push(pkg.name+' '+pkg.version+': '+reasons.join('; '));
  lines.push('='.repeat(72),pkg.name+' '+pkg.version,'License: '+(pkg.license||pkg.license_file||'UNDECLARED'),'Source: '+(pkg.repository||pkg.source),'');
  for(const f of files)lines.push('--- '+f.name+' ---',f.text.trimEnd(),'');
 }
 lines.push('='.repeat(72),'REVIEW FLAGS ('+review.length+')',...review,'');
 return {text:lines.join('\n'),count:packages.length,review};
}
if(require.main===module){
 const target=process.env.TAURI_ENV_TARGET_TRIPLE||'x86_64-pc-windows-msvc';
 const manifest=path.join(root,'src-tauri','Cargo.toml');
 const metadata=JSON.parse(execFileSync('cargo',['metadata','--format-version','1','--manifest-path',manifest,'--filter-platform',target],{encoding:'utf8',maxBuffer:128*1024*1024,stdio:['ignore','pipe','inherit']}));
 const report=render(metadata,target),out=path.join(root,'desktop-dist','native-notices.txt');
 fs.writeFileSync(out,report.text);
 console.log('Native dependency notices: '+report.count+' packages, '+report.review.length+' review flags.');
 for(const flag of report.review)console.warn(flag);
}
module.exports={render};
