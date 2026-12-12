/* Physical game reference data from the Bakugan Wiki. Candidates are not owned-piece measurements.
   Standard B2 variants only; do not infer treatment, generation, or cross-attribute matches. */
(function(root){
'use strict';
const data={
 Taylean:{source:'https://bakugan.wiki/wiki/Taylean',kind:'fixed',attributes:{
 Pyrus:['690','870'],Aquos:['760','810','880'],Subterra:['800'],Darkus:['750'],Ventus:['770','850','960']
 }},
 'Infinity Helios':{source:'https://bakugan.wiki/wiki/Infinity_Helios',kind:'variable',attributes:{
 Pyrus:['650/700/750/900/950/1150'],Aquos:['700/750/800/1000/1050/1200'],Subterra:['550/700/800/800/950/950'],Haos:['550/700/800/900/1100/1100'],Darkus:['750/800/850/900/1000/1150'],Ventus:['650/700/800/900/900/950']
 }},
 'Mutant Taylean':{source:'https://bakugan.wiki/wiki/Mutant_Taylean',kind:'split',attributes:{
 Pyrus:{upper:[650,710,960],lower:[[130,200]]},Aquos:{upper:[760,800,980],lower:[[140,190],[150,200]]},Subterra:{upper:[550,560,660],lower:[[170,210],[140,220]]},Haos:{upper:[720,800],lower:[[140,180],[130,190]]},Darkus:{upper:[700,750],lower:[[150,180]]},Ventus:{upper:[580,600,650,750],lower:[[150,180],[170,230],[140,200]]}
 }},
 'Mercury Dragonoid':{source:'https://bakugan.wiki/wiki/Mercury_Dragonoid',kind:'split',partial:true,attributes:{
 Pyrus:{upper:[670,750],lower:[[130,210]]},Aquos:{upper:[600,750,770],lower:[[150,200],[140,220]]},Subterra:{upper:[550,750],lower:[[140,220]]}
 }}
};
const lookup=(r,tab)=>{
 if(tab!=='priced'||r.finish||r.notes)return null;
 const entry=Object.hasOwn(data,r.bakugan)?data[r.bakugan]:null;
 const values=entry&&Object.hasOwn(entry.attributes,r.attribute)?entry.attributes[r.attribute]:null;
 return values?{source:entry.source,kind:entry.kind,values}:null;
};
const attach=(input,host,r,tab)=>{
 const ref=lookup(r,tab);if(!ref)return;
 const prefix='Wiki reference (verify the physical piece): ';
 if(ref.kind==='split'){
  input.title+=' '+prefix+'upper '+ref.values.upper.join(', ')+'; lower pairs '+ref.values.lower.map(p=>p.join('/')).join(', ');
  return;
 }
 const id='bk-g-power-'+tab+'-'+r.num;
 const list=document.createElement('datalist');list.id=id;
 for(const value of ref.values){const option=document.createElement('option');option.value=value;list.append(option);}
 host.append(list);input.setAttribute('list',id);input.title+=' '+prefix+ref.values.join(', ');
};
const api={data,lookup,attach};
if(typeof module==='object'&&module.exports)module.exports=api;else root.bkPowerReference=api;
})(typeof window==='object'?window:globalThis);
