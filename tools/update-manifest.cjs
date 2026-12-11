// Prepare a release manifest only after the Windows job verified the exact installer.
const fs = require('node:fs');
const path = require('node:path');
const [directory, version] = process.argv.slice(2);
if (!directory || !/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(version || '')) throw Error('Expected release directory and version');
if (version !== require('../package.json').version) throw Error('Release version differs from package.json');
const exe = 'Bakugan-Tracker-standard-x64-setup.exe';
const signature = fs.readFileSync(path.join(directory, exe + '.sig'), 'utf8').trim();
if (!signature || !fs.statSync(path.join(directory, exe)).size) throw Error('Missing signed update');
const manifest = {version, notes:'Bakugan Tracker ' + version, pub_date:new Date().toISOString(),
  platforms:{'windows-x86_64':{signature,url:'https://github.com/nmishra459/bakugan-tracker/releases/download/v'+version+'/'+exe}}};
fs.writeFileSync(path.join(directory,'latest.json'),JSON.stringify(manifest,null,2)+'\n');
