const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),pkgPath=path.join(root,'package.json'),publicPath=path.join(root,'web/version.json'),lockPath=path.join(root,'package-lock.json');
const pkg=JSON.parse(fs.readFileSync(pkgPath,'utf8'));
const valid=v=>typeof v==='string'&&/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(v);
if(!valid(pkg.version))throw Error('Invalid package version');
const mode=process.argv[2]||'--check';
if(['patch','minor','major'].includes(mode)){
 const n=pkg.version.split('.').map(Number),i=['major','minor','patch'].indexOf(mode);n[i]++;for(let j=i+1;j<3;j++)n[j]=0;pkg.version=n.join('.');
 fs.writeFileSync(pkgPath,JSON.stringify(pkg,null,2)+'\n');
}else if(!['--check','--sync'].includes(mode))throw Error('Expected patch, minor, major, --sync or --check');
const lock=JSON.parse(fs.readFileSync(lockPath,'utf8')),lockCurrent=lock.version===pkg.version&&lock.packages?.['']?.version===pkg.version;
const output=JSON.stringify({version:pkg.version},null,2)+'\n';
if(mode!=='--check'&&!lockCurrent){lock.version=pkg.version;lock.packages[''].version=pkg.version;fs.writeFileSync(lockPath,JSON.stringify(lock,null,2)+'\n');}
if(mode==='--check'&&!lockCurrent)throw Error('npm lockfile version is stale');
if(mode==='--check'){if(fs.readFileSync(publicPath,'utf8')!==output)throw Error('Version asset is stale');}else fs.writeFileSync(publicPath,output);
console.log(pkg.version);
