const fs=require('node:fs'),path=require('node:path'),sharp=require(require.resolve('sharp',{paths:[__dirname,path.join(__dirname,'../tests')]}));
const root=path.resolve(__dirname,'../web'),out=path.join(root,'icons');
fs.mkdirSync(out,{recursive:true});
const svg=fs.readFileSync(path.join(root,'favicon.svg'),'utf8');
(async()=>{
 for(const [name,size,scale] of [['pyrus-192.png',192,.9],['pyrus-512.png',512,.9],['apple-touch-icon.png',180,.88],['pyrus-maskable.png',512,.76]]){
  const inner=svg.replace('viewBox="-1 -1 102 102"', 'x="'+(1-scale)*50+'" y="'+(1-scale)*50+'" width="'+scale*100+'" height="'+scale*100+'" viewBox="-1 -1 102 102"');
  const source='<svg xmlns="http://www.w3.org/2000/svg" width="'+size+'" height="'+size+'" viewBox="0 0 100 100"><rect width="100" height="100" fill="#090c13"/>'+inner+'</svg>';
  await sharp(Buffer.from(source)).png().toFile(path.join(out,name));
 }
})().catch(e=>{console.error(e);process.exitCode=1;});
