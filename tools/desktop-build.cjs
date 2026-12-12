// Package runtime assets only; leave the web deployment unchanged.
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),web=path.join(root,'web'),out=path.join(root,'desktop-dist');
fs.rmSync(out,{recursive:true,force:true});
fs.mkdirSync(out,{recursive:true});
for(const name of ['dashboard','runtime','vendor','data','index.html','favicon.svg','version.json']){
 fs.cpSync(path.join(web,name),path.join(out,name),{recursive:true});
}
for(const name of ['CHANGELOG.md','LICENSE','legal']) fs.cpSync(path.join(root,name),path.join(out,name),{recursive:true});
// Package scoped classic scripts as external resources, preserving dashboard execution order.
const dashboard=path.join(out,'dashboard'), markup=fs.readFileSync(path.join(dashboard,'index.html'),'utf8');
const scripts=[...markup.matchAll(/<script src="([^"]+)"><\/script>/g)].map(m=>m[1]);
for(const name of scripts){
 const source=fs.readFileSync(path.join(dashboard,name),'utf8');
 const dest=path.join(out,'desktop-scripts',name);
 fs.mkdirSync(path.dirname(dest),{recursive:true});
 fs.writeFileSync(dest,'(function(){\n'+source+'\n}).call(window);\n');
}
fs.writeFileSync(path.join(out,'desktop-scripts','mode.js'),'window.bkPackagedDesktop = true;\n');
// Desktop-only branding; leave the web favicon and title intact.
fs.copyFileSync(path.join(root,'src-tauri/app-icon.svg'),path.join(out,'favicon.svg'));
const file=path.join(out,'index.html');
fs.writeFileSync(file,fs.readFileSync(file,'utf8').replace('<title>Bakugan Collection</title>','<title>Bakugan Tracker</title>').replace('<script src="runtime/runtime.js">','<script src="desktop-scripts/mode.js"></script>\n<script src="runtime/runtime.js">'));
for(const p of ['dashboard/index.html','data/priced.json','data/wishlist.json','runtime/runtime.js','desktop-scripts/mode.js']){
 if(!fs.existsSync(path.join(out,p)))throw Error('Missing desktop asset: '+p);
}
fs.writeFileSync(file,fs.readFileSync(file,'utf8').replace('</body>','<script src="runtime/desktop-update.js"></script>\n</body>'));
// The native collection store's bridge loads before the runtime so storage is routed to SQLite from the start.
fs.writeFileSync(file,fs.readFileSync(file,'utf8').replace('<script src="runtime/runtime.js">','<script src="runtime/native-adapter.js"></script>\n<script src="runtime/runtime.js">'));
// The installed app already holds everything offline, so it leaves out the web app's install manifest, icons and
// service worker.
fs.writeFileSync(file,fs.readFileSync(file,'utf8').replace(/<meta name="apple-mobile-web-app-capable"[^>]*>\n?|<link rel="(?:apple-touch-icon|manifest)"[^>]*>\n?|<script src="standalone\/offline\.js"><\/script>\n?/g,''));
console.log('Desktop assets staged at '+out);
