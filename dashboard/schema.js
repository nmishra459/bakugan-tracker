// Canonical category definitions shared by dashboard and snapshot validation.
(function(root){
const support=[["Trap","Traps","#3cc49a"],["Battle Gear","Battle Gear","#9b6bff"],["Mobile Assault","Mobile Assaults","#5b8cff"],["BakuNano","BakuNano","#a9b4c4"],["Battle Suit","Battle Suits","#e6b450"],["Mechtogan","Mechtogans","#ef6fae"]];
const api=Object.freeze({support:Object.freeze(support.map(Object.freeze))});
if(typeof module==='object'&&module.exports)module.exports=api;else root.bkSchema=api;
})(typeof window==='object'?window:globalThis);
