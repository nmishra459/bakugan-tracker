// Procedural ball art, palettes, cached SVGs and opening geometry.
{
const C = {Pyrus: '#ff5a3d', Aquos: '#3b8cff', Darkus: '#9b6bff', Haos: '#ffc425', Subterra: '#d08a3e', Ventus: '#2fd07a', 'Attribute-less': '#b4bcc9', Other: '#9aa3b2'};
// Special-treatment colours. Set to false to go back to the earlier look (attribute colours with a light tint).
const TREATMENTS = true;
// Variant-specific treatments use distinct kind keys so shared artwork caches cannot mix their palettes.
const kindT = (r) => {
const fin = (r.finish || '').toLowerCase(), nm = (r.bakugan || '').toLowerCase();
if (/^gold\b/.test(fin)) return 'metalgold';
if (fin.includes('rainbow')) return 'rainbow';
if (fin.includes('bakusurge')) return 'surge';
if (fin.includes('bakustealth')) {
 if (r.group === 'Ventus') return 'stealth-ventus';
 if (r.group === 'Pyrus' && nm.includes('lumino dragonoid')) return 'stealth-lumino';
}
if (fin.includes('bakuneon')) {
 if (/pink/i.test(r.notes || '') || nm.includes('stug') && r.group === 'Pyrus') return 'neon-pink';
 if (r.group === 'Pyrus') return 'neon-pyrus';
 if (r.group === 'Ventus') return 'neon-ventus';
}
if (fin.includes('bakulyte') && r.group === 'Pyrus') return 'lyte-pyrus';
if (fin.includes('evil twin')) {
 if (nm.includes('helix dragonoid') && r.group === 'Pyrus') return 'evil-helix';
 if (nm === 'dharak' && r.group === 'Haos') return 'evil-dharak';
 if (nm === 'coredem' && r.group === 'Subterra') return 'evil-coredem';
}
if (fin === 'black and gold' || (fin === 'black' && nm.includes('gif jinryu'))) return 'blackgold';
if ((fin + ' ' + nm).includes('diecast') && (fin + ' ' + nm).includes('blue')) return 'bluecast';
if (fin.includes('crimson')) return 'crimson';
if (fin.includes('bronze attack')) return 'bronzeattack';
if (fin.includes('bakubronze') || fin === 'bronze') return 'bronze';
if (fin.includes('gold')) return 'gold';
if (fin.includes('frost')) return 'frost';
if (fin.includes('pearl')) return 'pearl';
if (fin.includes('bakusteel') || (fin + ' ' + nm).includes('diecast')) return 'steel';
if (fin.includes('flip')) return 'flip';
if (fin.includes('granite')) return 'granite';
if (fin.includes('shadow')) return 'shadow';
if (fin.includes('camo')) return 'camo';
if (fin.includes('bakublue')) return 'bakublue';
if (fin.includes('bakucore')) return 'core';
if (fin === 'matte') return 'matte';
if (fin === 'chrome') return 'chrome';
if (fin === 'hex') return 'hex';
if (fin.includes('eclipse')) return 'eclipse';
return 'a-' + r.group;
};
const kindOld = (r) => {
const f = ((r.finish || '') + ' ' + (r.notes || '')).toLowerCase();
// A plain "Gold" finish (the limited gold pieces) is solid metallic gold; BakuGold stays close to the attribute.
if (/^gold\b/.test((r.finish || '').toLowerCase())) return 'metalgold';
if (f.includes('gold')) return 'gold'; if (f.includes('rainbow')) return 'rainbow';
const fn = f + ' ' + (r.bakugan || '').toLowerCase();
if (f.includes('bronze')) return 'bronze'; if (fn.includes('diecast') && fn.includes('blue')) return 'bluecast'; if (fn.includes('diecast')) return 'steel'; if (f.includes('diecast') || f.includes('steel')) return 'steel';
return 'a-' + r.group;
};
const kind = (r) => (TREATMENTS ? kindT(r) : kindOld(r));
const clear = (r) => /translucent|clear|neon|lyte/i.test(r.finish || '');
// With treatment colours on, Pearl has its own palette instead of a white wash.
const pearl = (r) => !TREATMENTS && /pearl/i.test(r.finish || '');
// Armoured ball art: six panel layouts, chosen per mould, painted in each piece's attribute or finish.
const arcBand = (cx, cy, r1, r2, a0, a1) => {
const P = (r, a) => [(cx + r * Math.cos(a * Math.PI / 180)).toFixed(1), (cy + r * Math.sin(a * Math.PI / 180)).toFixed(1)].join(',');
return `M${P(r1, a0)} A${r1},${r1} 0 0 1 ${P(r1, a1)} L${P(r2, a1)} A${r2},${r2} 0 0 0 ${P(r2, a0)} Z`;
};
const VARIANTS = [
{c: [['a', arcBand(50, 40, 30, 25, 205, 335)], ['a', 'M38,34 L62,34 L57,61 L44,61 Z'], ['b', 'M27,72 L34,62 L44,59 L56,59 L66,62 L73,72 L69,80 L31,80 Z'], ['l', 'M41,80 L44,100 M59,80 L56,100']],
s: [['a', 'M16,25 L22,20 L26,39 L39,49 L43,62 L37,62 L33,54 L20,45 Z'], ['a', 'M3,48 L8,47 L13,62 L9,66 Z'], ['l', 'M14,10 L38,34 M0,42 L20,46 M10,64 L30,66 L27,72 M30,66 L34,62']]},
{c: [['a', 'M14,44 L86,44 L80,56 L56,56 L50,62 L44,56 L20,56 Z'], ['a', 'M45,2 L55,2 L53,38 L47,38 Z'], ['b', 'M38,70 L62,70 L56,86 L44,86 Z']],
s: [['a', 'M22,16 L32,10 L40,26 L30,34 Z'], ['l', 'M0,40 L14,44 M20,56 L24,70 L38,70 M24,70 L14,90 M44,86 L41,100']]},
{c: [['a', 'M22,18 L50,46 L78,18 L84,26 L50,60 L16,26 Z'], ['a', 'M44,64 L56,64 L54,74 L46,74 Z'], ['l', 'M50,74 L50,100 M50,0 L50,32']],
s: [['a', 'M5,44 L18,48 L16,58 L4,56 Z'], ['a', 'M8,62 L20,64 L18,72 L10,70 Z'], ['l', 'M28,6 L36,28 M22,60 L34,82 L30,100 M34,82 L46,74']]},
{c: [['a', arcBand(50, 50, 41, 33, 200, 340)], ['b', arcBand(50, 50, 41, 33, 25, 155)], ['a', 'M50,38 L61,52 L50,66 L39,52 Z']],
s: [['l', 'M0,52 L39,52 M14,26 L26,33 M14,78 L26,71 M30,84 L36,100']]},
{c: [['a', 'M40,50 A10,10 0 1 0 60,50 A10,10 0 1 0 40,50 Z'], ['l', 'M50,0 L50,40 M50,60 L50,100']],
s: [['a', 'M18,42 L9,12 L23,21 L35,38 Z'], ['b', 'M20,62 L40,58 L44,70 L26,79 Z'], ['l', 'M0,52 L40,50 M26,79 L22,100 M35,38 L42,44']]},
{c: [['a', 'M0,45 L100,45 L100,56 L0,56 Z'], ['l', 'M50,45 L50,56'], ['a', 'M40,6 L60,6 L56,26 L44,26 Z']],
s: [['a', 'M13,64 L26,62 L30,74 L19,79 Z'], ['l', 'M23,45 L21,56 M44,26 L30,45 M30,56 L40,82 L50,82 M40,82 L38,100 M44,6 L40,0']]}
];
const hash = (t) => { let h = 7; for (const ch of String(t || '').replace(/\?$/, '')) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h; };
// A seventh design that only Attribute-less uses as its base: a hexagon plate with a fin on each side.
const NEUTRAL = {c: [['a', 'M50,24 L72,37 L72,63 L50,76 L28,63 L28,37 Z'], ['b', 'M50,38 L60,44 L60,56 L50,62 L40,56 L40,44 Z'], ['l', 'M50,0 L50,24 M50,76 L50,100']],
s: [['a', 'M10,30 L22,34 L20,44 L8,42 Z'], ['l', 'M28,37 L8,22 M28,63 L10,80 M0,50 L28,50']]};
const ALLV = [...VARIANTS, NEUTRAL];
// Each attribute's base design: used for its icon and for its most valuable piece.
const BASE7 = ['Pyrus', 'Aquos', 'Darkus', 'Haos', 'Subterra', 'Ventus', 'Attribute-less'];
// Molds modelled part by part in 3D (mold-*.js) keep their flat artwork in step with the model: this design is
// traced from the model's own seams and paint, seen from the front (normalized 100x100 coordinates).
const MOLD_PROFILES = Object.freeze({
'neo dragonoid': {
// Symmetric, so it is all listed as side design (mirrored onto itself); centre entries are drawn as silver plates.
c: [],
s: [
['l', 'M51.3,69.8 L52.2,69.6 L52.8,69.4 L53.5,69.2 L54.5,68.9 L55.2,68.7 L55.8,68.5 L56.8,68.2 L57.5,68.0 L58.2,67.8 L59.0,67.5 L59.8,67.3 L60.5,67.1 L61.3,66.8 L62.2,66.6 L62.8,66.4 L63.5,66.2 L64.5,65.9 L65.2,65.7 L65.8,65.5 L66.8,65.2 L66.9,64.5 L66.9,63.5 L66.9,62.5 L66.9,61.5 L66.9,60.5 L66.9,59.5 L66.9,58.5 L66.9,57.5 L66.9,56.5 L66.9,55.5 L66.9,54.5 L66.9,53.5 L66.9,52.5 L66.9,51.5 L66.9,50.5 L66.9,49.5 L66.9,48.5 L66.9,47.5 L66.9,46.5 L66.9,45.5 L66.9,44.5 L66.9,43.5 L66.9,42.5 L66.9,41.5 L66.9,40.5 L66.9,39.5 L66.9,38.5 L66.9,37.5 L66.9,36.5 L66.9,35.5 L66.9,34.5 L66.9,33.5 L66.9,32.5 L66.9,31.5 L66.9,30.5 L66.2,30.3 L65.2,30.3 L64.2,30.3 L63.2,30.3 L62.2,30.3 L61.2,30.3 L60.2,30.3 L59.2,30.3 L58.2,30.3 L57.2,30.3 L56.2,30.3 L55.6,29.8 L55.6,28.8 L55.6,27.8 L55.6,26.8 L55.6,25.8 L55.6,24.8 L55.6,23.8 L55.6,22.8 L54.8,22.8 L53.8,22.8 L52.8,22.8 L51.8,22.8 L50.8,22.8 L49.8,22.8 L48.8,22.8 L47.8,22.8 L46.8,22.8 L45.8,22.8 L44.8,22.8 L44.4,23.2 L44.4,24.2 L44.4,25.2 L44.4,26.2 L44.4,27.2 L44.4,28.2 L44.4,29.2 L44.4,30.2 L43.5,30.3 L42.5,30.3 L41.5,30.3 L40.5,30.3 L39.5,30.3 L38.5,30.3 L37.5,30.3 L36.5,30.3 L35.5,30.3 L34.5,30.3 L33.5,30.3 L33.1,30.8 L33.1,31.8 L33.1,32.8 L33.1,33.8 L33.1,34.8 L33.1,35.8 L33.1,36.8 L33.1,37.8 L33.1,38.8 L33.1,39.8 L33.1,40.8 L33.1,41.8 L33.1,42.8 L33.1,43.8 L33.1,44.8 L33.1,45.8 L33.1,46.8 L33.1,47.8 L33.1,48.8 L33.1,49.8 L33.1,50.8 L33.1,51.8 L33.1,52.8 L33.1,53.8 L33.1,54.8 L33.1,55.8 L33.1,56.8 L33.1,57.8 L33.1,58.8 L33.1,59.8 L33.1,60.8 L33.1,61.8 L33.1,62.8 L33.1,63.8 L33.1,64.8 L33.5,65.3 L34.3,65.5 L35.2,65.8 L35.8,66.0 L36.5,66.2 L37.5,66.5 L38.2,66.7 L38.8,66.9 L39.8,67.2 L40.5,67.4 L41.2,67.6 L42.1,67.8 L42.8,68.1 L43.5,68.3 L44.3,68.5 L45.2,68.8 L45.8,69.0 L46.5,69.2 L47.5,69.5 L48.2,69.7 L48.8,69.9 L49.8,70.2 L50.8,70.0 L51.3,69.8'],
['l', 'M33.0,48.8 L33.0,47.8 L33.0,46.8 L33.0,45.8 L33.0,44.8 L33.0,43.8 L33.0,42.8 L33.0,41.8 L33.0,40.8 L33.0,39.8 L33.0,38.8 L33.0,37.8 L33.0,36.8 L33.0,35.8 L33.0,34.8 L33.0,33.8 L33.0,32.8 L33.0,31.8 L33.0,30.8 L33.5,30.2 L34.5,30.2 L35.5,30.2 L36.5,30.2 L37.5,30.2 L38.5,30.2 L39.5,30.2 L40.5,30.2 L41.5,30.2 L42.5,30.2 L43.5,30.2 L44.3,30.2 L44.3,29.2 L44.3,28.2 L44.3,27.2 L44.3,26.2 L44.3,25.2 L44.3,24.2 L44.3,23.2 L44.8,22.7 L45.8,22.7 L46.8,22.7 L47.8,22.7 L48.8,22.7 L49.8,22.7 L49.9,21.8 L49.9,20.8 L49.9,19.8 L49.9,18.8 L49.9,17.8 L49.9,16.8 L49.9,15.8 L49.9,14.8 L49.9,13.8 L49.9,12.8 L49.9,11.8 L49.9,10.8 L49.9,9.8 L49.9,8.8 L49.9,7.8 L49.9,6.8 L49.9,5.8 L49.9,4.8 L49.9,3.8 L49.8,3.2 L48.8,3.2 L48.2,3.2 L47.2,3.5 L46.2,3.5 L45.2,3.5 L44.2,3.5 L43.5,3.8 L42.5,3.8 L41.8,4.1 L40.8,4.1 L40.1,4.2 L39.2,4.4 L38.5,4.8 L37.5,4.8 L36.8,5.1 L36.2,5.4 L35.4,5.5 L34.5,5.8 L33.8,6.1 L33.2,6.4 L32.5,6.7 L31.7,6.8 L31.1,7.2 L30.4,7.5 L29.8,7.8 L29.1,8.2 L28.4,8.5 L27.7,8.8 L27.1,9.2 L26.4,9.5 L25.7,9.8 L25.2,10.4 L24.5,10.7 L23.8,11.1 L23.4,11.5 L22.7,11.8 L22.2,12.4 L21.5,12.7 L21.1,13.2 L20.5,13.7 L19.8,14.1 L19.4,14.5 L18.8,15.1 L18.4,15.5 L17.8,16.1 L17.4,16.5 L16.8,17.1 L16.4,17.5 L15.8,18.1 L15.4,18.5 L14.8,19.1 L14.4,19.5 L14.1,20.2 L13.5,20.7 L13.1,21.2 L12.7,21.8 L12.2,22.4 L11.7,22.8 L11.4,23.5 L11.1,24.2 L10.5,24.7 L10.2,25.4 L9.7,25.8 L9.4,26.5 L9.1,27.2 L8.7,27.8 L8.4,28.5 L8.1,29.2 L7.7,29.8 L7.4,30.5 L7.1,31.2 L6.8,31.8 L6.5,32.8 L6.2,33.4 L6.1,34.2 L5.8,34.8 L5.4,35.5 L5.2,36.4 L5.1,37.2 L4.8,37.8 L4.5,38.8 L4.5,39.5 L4.1,40.2 L4.1,41.2 L3.8,42.1 L3.8,42.8 L3.8,43.8 L3.5,44.5 L3.5,45.5 L4.2,45.8 L4.8,45.9 L5.8,46.0 L6.8,46.1 L7.5,46.2 L8.5,46.3 L9.5,46.4 L10.4,46.5 L11.2,46.6 L12.2,46.7 L13.2,46.8 L13.8,46.9 L14.8,47.0 L15.8,47.1 L16.5,47.2 L17.5,47.3 L18.5,47.4 L19.3,47.5 L20.2,47.6 L21.2,47.7 L22.2,47.8 L22.8,47.9 L23.8,48.0 L24.8,48.1 L25.5,48.2 L26.5,48.3 L27.5,48.4 L28.2,48.5 L29.2,48.6 L30.2,48.7 L31.1,48.8 L31.8,48.9 L32.8,49.0 L33.0,48.8'],
['l', 'M68.9,48.8 L69.8,48.7 L70.8,48.6 L71.8,48.5 L72.5,48.4 L73.5,48.3 L74.5,48.2 L75.2,48.1 L76.2,48.0 L77.2,47.9 L77.8,47.8 L78.8,47.7 L79.8,47.6 L80.7,47.5 L81.5,47.4 L82.5,47.3 L83.5,47.2 L84.2,47.1 L85.2,47.0 L86.2,46.9 L86.8,46.8 L87.8,46.7 L88.8,46.6 L89.6,46.5 L90.5,46.4 L91.5,46.3 L92.5,46.2 L93.2,46.1 L94.2,46.0 L95.2,45.9 L95.8,45.8 L96.5,45.5 L96.5,44.5 L96.2,43.8 L96.2,42.8 L96.2,42.1 L95.9,41.2 L95.9,40.2 L95.5,39.5 L95.5,38.8 L95.2,37.8 L94.9,37.2 L94.8,36.4 L94.6,35.5 L94.2,34.8 L93.9,34.2 L93.8,33.4 L93.5,32.8 L93.2,31.8 L92.9,31.2 L92.6,30.5 L92.3,29.8 L91.9,29.2 L91.6,28.5 L91.3,27.8 L90.9,27.2 L90.6,26.5 L90.3,25.8 L89.8,25.4 L89.5,24.7 L88.9,24.2 L88.6,23.5 L88.3,22.8 L87.8,22.4 L87.3,21.8 L86.9,21.2 L86.5,20.7 L85.9,20.2 L85.6,19.5 L85.2,19.1 L84.6,18.5 L84.2,18.1 L83.6,17.5 L83.2,17.1 L82.6,16.5 L82.2,16.1 L81.6,15.5 L81.2,15.1 L80.6,14.5 L80.2,14.1 L79.5,13.7 L78.9,13.2 L78.5,12.7 L77.8,12.4 L77.3,11.8 L76.6,11.5 L76.2,11.1 L75.5,10.7 L74.8,10.4 L74.3,9.8 L73.6,9.5 L72.9,9.2 L72.3,8.8 L71.6,8.5 L70.9,8.2 L70.2,7.8 L69.6,7.5 L68.9,7.2 L68.3,6.8 L67.5,6.7 L66.8,6.4 L66.2,6.1 L65.5,5.8 L64.6,5.5 L63.8,5.4 L63.2,5.1 L62.5,4.8 L61.5,4.8 L60.8,4.4 L59.9,4.2 L59.2,4.1 L58.2,4.1 L57.5,3.8 L56.5,3.8 L55.8,3.5 L54.8,3.5 L53.8,3.5 L52.8,3.5 L51.8,3.2 L51.2,3.2 L50.2,3.2 L50.1,3.8 L50.1,4.8 L50.1,5.8 L50.1,6.8 L50.1,7.8 L50.1,8.8 L50.1,9.8 L50.1,10.8 L50.1,11.8 L50.1,12.8 L50.1,13.8 L50.1,14.8 L50.1,15.8 L50.1,16.8 L50.1,17.8 L50.1,18.8 L50.1,19.8 L50.1,20.8 L50.1,21.8 L50.2,22.7 L51.2,22.7 L52.2,22.7 L53.2,22.7 L54.2,22.7 L55.2,22.7 L55.7,23.2 L55.7,24.2 L55.7,25.2 L55.7,26.2 L55.7,27.2 L55.7,28.2 L55.7,29.2 L55.8,30.2 L56.5,30.2 L57.5,30.2 L58.5,30.2 L59.5,30.2 L60.5,30.2 L61.5,30.2 L62.5,30.2 L63.5,30.2 L64.5,30.2 L65.5,30.2 L66.5,30.2 L67.0,30.8 L67.0,31.8 L67.0,32.8 L67.0,33.8 L67.0,34.8 L67.0,35.8 L67.0,36.8 L67.0,37.8 L67.0,38.8 L67.0,39.8 L67.0,40.8 L67.0,41.8 L67.0,42.8 L67.0,43.8 L67.0,44.8 L67.0,45.8 L67.0,46.8 L67.0,47.8 L67.0,48.8 L67.8,49.0 L68.8,48.8 L68.9,48.8'],
['l', 'M30.3,91.8 L30.3,90.8 L30.3,89.8 L30.3,88.8 L30.3,87.8 L30.3,86.8 L30.3,85.8 L30.3,84.8 L30.3,83.8 L30.3,82.8 L30.3,81.8 L30.3,80.8 L30.3,79.8 L30.3,78.8 L30.3,77.8 L30.3,76.8 L30.2,76.1 L29.2,75.9 L28.5,75.8 L27.5,75.6 L26.5,75.5 L25.8,75.4 L24.8,75.2 L24.2,75.1 L23.2,75.0 L22.2,74.8 L21.5,74.7 L20.5,74.6 L19.8,74.5 L18.8,74.3 L17.8,74.2 L17.2,74.1 L16.2,73.9 L15.4,73.8 L14.5,73.7 L13.5,73.5 L12.8,73.4 L11.8,73.3 L11.0,73.2 L10.2,73.0 L9.8,73.3 L10.2,73.9 L10.5,74.5 L10.9,75.2 L11.4,75.8 L11.8,76.5 L12.2,77.0 L12.5,77.5 L13.1,78.2 L13.5,78.8 L13.8,79.2 L14.4,79.8 L14.8,80.4 L15.2,80.8 L15.8,81.5 L16.2,81.9 L16.8,82.5 L17.2,82.9 L17.8,83.5 L18.2,83.8 L18.8,84.5 L19.3,84.8 L19.8,85.3 L20.4,85.8 L20.8,86.2 L21.5,86.7 L22.1,87.2 L22.6,87.5 L23.2,87.9 L23.8,88.4 L24.5,88.8 L25.0,89.2 L25.5,89.5 L26.2,89.9 L26.8,90.3 L27.5,90.6 L28.2,91.0 L28.8,91.4 L29.5,91.7 L30.2,91.9 L30.3,91.8'],
['l', 'M70.2,91.8 L70.9,91.5 L71.6,91.2 L72.2,90.8 L72.8,90.5 L73.5,90.1 L74.2,89.7 L74.8,89.3 L75.5,88.8 L76.0,88.5 L76.5,88.2 L77.2,87.7 L77.8,87.2 L78.3,86.8 L78.8,86.4 L79.5,85.9 L80.0,85.5 L80.5,85.0 L81.1,84.5 L81.5,84.2 L82.2,83.5 L82.5,83.2 L83.2,82.5 L83.5,82.2 L84.2,81.5 L84.5,81.1 L85.0,80.5 L85.5,80.0 L85.9,79.5 L86.4,78.8 L86.8,78.3 L87.2,77.8 L87.7,77.2 L88.2,76.5 L88.5,76.0 L88.8,75.5 L89.3,74.8 L89.7,74.2 L90.0,73.5 L90.2,73.0 L89.2,73.1 L88.5,73.2 L87.5,73.4 L86.8,73.5 L85.8,73.6 L84.8,73.8 L84.2,73.9 L83.2,74.0 L82.4,74.2 L81.5,74.3 L80.5,74.4 L79.8,74.5 L78.8,74.7 L77.9,74.8 L77.2,74.9 L76.2,75.1 L75.5,75.2 L74.5,75.3 L73.5,75.5 L72.8,75.6 L71.8,75.7 L71.2,75.8 L70.2,76.0 L69.7,76.5 L69.7,77.5 L69.7,78.5 L69.7,79.5 L69.7,80.5 L69.7,81.5 L69.7,82.5 L69.7,83.5 L69.7,84.5 L69.7,85.5 L69.7,86.5 L69.7,87.5 L69.7,88.5 L69.7,89.5 L69.7,90.5 L69.7,91.5 L70.2,91.9 L70.2,91.8'],
['a', 'M50.3,11.8 L50.8,11.3 L51.3,10.8 L51.8,10.3 L52.3,9.8 L52.5,9.3 L52.0,8.8 L51.5,8.3 L51.0,7.8 L50.5,7.3 L49.8,7.0 L49.3,7.5 L48.8,8.0 L48.3,8.5 L47.8,9.0 L47.3,9.5 L47.8,10.0 L48.3,10.5 L48.8,11.0 L49.3,11.5 L49.8,12.0 L50.3,11.8 Z M34.0,27.2 L34.8,27.0 L35.5,26.7 L36.3,26.5 L37.2,26.3 L37.8,26.0 L38.7,25.8 L39.3,25.5 L39.3,24.5 L39.2,23.7 L39.0,22.8 L39.0,21.8 L39.0,20.8 L39.0,19.8 L39.0,18.8 L39.0,17.8 L39.0,16.8 L39.0,15.8 L39.0,14.8 L39.0,13.8 L38.8,13.0 L38.7,12.2 L38.7,11.2 L38.7,10.2 L38.7,9.2 L38.7,8.2 L38.7,7.2 L38.7,6.2 L38.7,5.2 L38.2,4.7 L37.3,4.8 L36.5,5.0 L35.8,5.3 L35.2,5.7 L34.3,5.8 L33.7,6.2 L33.7,7.2 L33.7,8.2 L33.7,9.2 L33.7,10.2 L33.7,11.2 L33.7,12.2 L33.7,13.2 L33.7,14.2 L33.7,15.2 L33.7,16.2 L33.7,17.2 L33.7,18.2 L33.7,19.2 L33.7,20.2 L33.7,21.2 L33.7,22.2 L33.7,23.2 L33.7,24.2 L33.7,25.2 L33.7,26.2 L33.7,27.2 L34.0,27.2 Z M66.3,27.2 L66.3,26.2 L66.3,25.2 L66.3,24.2 L66.3,23.2 L66.3,22.2 L66.3,21.2 L66.3,20.2 L66.3,19.2 L66.3,18.2 L66.3,17.2 L66.3,16.2 L66.3,15.2 L66.3,14.2 L66.3,13.2 L66.3,12.2 L66.3,11.2 L66.3,10.2 L66.3,9.2 L66.3,8.2 L66.3,7.2 L66.3,6.2 L65.7,5.8 L64.8,5.7 L64.2,5.3 L63.5,5.0 L62.7,4.8 L61.8,4.7 L61.3,5.2 L61.3,6.2 L61.3,7.2 L61.3,8.2 L61.3,9.2 L61.3,10.2 L61.3,11.2 L61.3,12.2 L61.2,13.0 L61.0,13.8 L61.0,14.8 L61.0,15.8 L61.0,16.8 L61.0,17.8 L61.0,18.8 L61.0,19.8 L61.0,20.8 L61.0,21.8 L61.0,22.8 L60.8,23.7 L60.7,24.5 L60.7,25.5 L61.3,25.8 L62.2,26.0 L62.8,26.3 L63.7,26.5 L64.5,26.7 L65.2,27.0 L66.0,27.2 L66.3,27.2 Z M25.7,49.2 L26.0,48.5 L25.7,47.8 L25.2,47.3 L24.7,46.8 L24.0,46.5 L23.5,46.0 L23.0,45.5 L22.7,44.8 L22.2,44.3 L21.7,43.8 L21.3,43.2 L21.0,42.5 L20.7,41.8 L20.2,41.3 L20.0,40.5 L19.7,39.8 L19.3,39.2 L19.3,38.2 L19.0,37.5 L18.7,36.8 L18.7,35.8 L18.3,35.2 L18.3,34.2 L18.0,33.5 L18.0,32.5 L18.0,31.5 L17.7,30.8 L17.7,29.8 L17.7,28.8 L17.7,27.8 L18.0,27.2 L18.2,26.3 L18.3,25.5 L18.3,24.5 L18.7,23.8 L19.0,23.2 L18.7,22.5 L19.0,21.8 L19.3,21.2 L19.3,20.2 L19.5,19.3 L19.5,18.7 L19.2,18.0 L18.5,17.7 L17.5,17.7 L16.8,18.0 L16.7,18.8 L16.0,19.2 L15.7,19.8 L15.3,20.5 L14.8,21.0 L14.3,21.5 L14.0,22.2 L13.8,23.0 L13.5,23.7 L13.0,24.2 L12.7,24.8 L12.7,25.8 L12.3,26.5 L12.0,27.2 L12.0,28.2 L12.0,29.2 L11.7,29.8 L11.7,30.8 L12.0,31.5 L12.0,32.5 L12.0,33.5 L12.3,34.2 L12.5,35.0 L12.7,35.8 L13.0,36.5 L13.2,37.3 L13.5,38.0 L14.0,38.5 L14.2,39.3 L14.5,40.0 L14.8,40.7 L15.3,41.2 L15.8,41.7 L16.2,42.3 L16.5,43.0 L17.2,43.3 L17.8,43.7 L18.2,44.3 L18.7,44.8 L19.3,45.2 L20.2,45.3 L20.7,45.8 L21.2,46.3 L21.8,46.7 L22.3,47.2 L22.8,47.7 L23.3,48.2 L23.8,48.7 L24.3,49.2 L25.2,49.3 L25.7,49.2 Z M75.7,49.2 L76.2,48.7 L76.7,48.2 L77.2,47.7 L77.7,47.2 L78.2,46.7 L78.8,46.3 L79.3,45.8 L79.8,45.3 L80.7,45.2 L81.3,44.8 L81.8,44.3 L82.2,43.7 L82.8,43.3 L83.5,43.0 L83.8,42.3 L84.2,41.7 L84.7,41.2 L85.2,40.7 L85.5,40.0 L85.8,39.3 L86.0,38.5 L86.5,38.0 L86.8,37.3 L87.0,36.5 L87.3,35.8 L87.5,35.0 L87.7,34.2 L88.0,33.5 L88.0,32.5 L88.0,31.5 L88.3,30.8 L88.3,29.8 L88.0,29.2 L88.0,28.2 L88.0,27.2 L87.7,26.5 L87.3,25.8 L87.3,24.8 L87.0,24.2 L86.5,23.7 L86.2,23.0 L86.0,22.2 L85.7,21.5 L85.2,21.0 L84.7,20.5 L84.3,19.8 L84.0,19.2 L83.3,18.8 L83.2,18.0 L82.5,17.7 L81.5,17.7 L80.8,18.0 L80.5,18.7 L80.5,19.3 L80.7,20.2 L80.7,21.2 L81.0,21.8 L81.3,22.5 L81.0,23.2 L81.3,23.8 L81.7,24.5 L81.7,25.5 L81.8,26.3 L82.0,27.2 L82.3,27.8 L82.3,28.8 L82.3,29.8 L82.3,30.8 L82.0,31.5 L82.0,32.5 L82.0,33.5 L81.7,34.2 L81.7,35.2 L81.3,35.8 L81.3,36.8 L81.0,37.5 L80.7,38.2 L80.7,39.2 L80.3,39.8 L80.0,40.5 L79.8,41.3 L79.3,41.8 L79.0,42.5 L78.7,43.2 L78.3,43.8 L77.8,44.3 L77.3,44.8 L77.0,45.5 L76.5,46.0 L76.0,46.5 L75.3,46.8 L74.8,47.3 L74.3,47.8 L74.0,48.5 L74.3,49.2 L75.2,49.3 L75.7,49.2 Z M51.7,63.8 L52.2,63.3 L52.7,62.8 L53.0,62.2 L53.0,61.2 L53.0,60.2 L53.0,59.2 L53.0,58.2 L53.0,57.2 L53.0,56.2 L53.0,55.2 L53.0,54.2 L53.0,53.2 L53.0,52.2 L53.0,51.2 L53.0,50.2 L53.0,49.2 L53.0,48.2 L53.0,47.2 L53.0,46.2 L53.0,45.2 L53.0,44.2 L53.0,43.2 L53.0,42.2 L53.0,41.2 L53.0,40.2 L53.0,39.2 L53.0,38.2 L53.0,37.2 L53.0,36.2 L53.0,35.2 L53.0,34.2 L53.0,33.2 L53.0,32.2 L53.0,31.2 L53.0,30.2 L53.0,29.2 L53.0,28.2 L53.0,27.2 L52.8,26.3 L52.5,25.7 L52.0,25.2 L51.3,24.8 L50.5,24.7 L49.5,24.7 L48.7,24.8 L48.0,25.2 L47.5,25.7 L47.2,26.3 L47.0,27.2 L47.0,28.2 L47.0,29.2 L47.0,30.2 L47.0,31.2 L47.0,32.2 L47.0,33.2 L47.0,34.2 L47.0,35.2 L47.0,36.2 L47.0,37.2 L47.0,38.2 L47.0,39.2 L47.0,40.2 L47.0,41.2 L47.0,42.2 L47.0,43.2 L47.0,44.2 L47.0,45.2 L47.0,46.2 L47.0,47.2 L47.0,48.2 L47.0,49.2 L47.0,50.2 L47.0,51.2 L47.0,52.2 L47.0,53.2 L47.0,54.2 L47.0,55.2 L47.0,56.2 L47.0,57.2 L47.0,58.2 L47.0,59.2 L47.0,60.2 L47.0,61.2 L47.0,62.2 L47.3,62.8 L47.8,63.3 L48.3,63.8 L49.2,64.0 L50.2,64.0 L51.2,64.0 L51.7,63.8 Z M6.3,65.5 L6.3,64.5 L6.3,63.5 L6.3,62.5 L6.3,61.5 L6.7,60.8 L6.7,59.8 L6.7,58.8 L6.7,57.8 L7.0,57.2 L7.0,56.2 L7.0,55.2 L7.0,54.2 L7.0,53.2 L7.0,52.2 L7.0,51.2 L7.0,50.2 L7.0,49.2 L7.0,48.2 L6.5,47.7 L5.5,47.7 L4.5,47.7 L3.5,47.7 L3.0,48.2 L3.0,49.2 L3.0,50.2 L3.0,51.2 L3.2,52.0 L3.3,52.8 L3.3,53.8 L3.3,54.8 L3.3,55.8 L3.7,56.5 L3.7,57.5 L4.0,58.2 L4.0,59.2 L4.2,60.0 L4.3,60.8 L4.7,61.5 L4.7,62.5 L5.0,63.2 L5.3,63.8 L5.5,64.7 L5.7,65.5 L6.3,65.5 Z M94.3,65.5 L94.5,64.7 L94.7,63.8 L95.0,63.2 L95.3,62.5 L95.3,61.5 L95.7,60.8 L95.8,60.0 L96.0,59.2 L96.0,58.2 L96.3,57.5 L96.3,56.5 L96.7,55.8 L96.7,54.8 L96.7,53.8 L96.7,52.8 L96.8,52.0 L97.0,51.2 L97.0,50.2 L97.0,49.2 L97.0,48.2 L96.5,47.7 L95.5,47.7 L94.5,47.7 L93.5,47.7 L93.0,48.2 L93.0,49.2 L93.0,50.2 L93.0,51.2 L93.0,52.2 L93.0,53.2 L93.0,54.2 L93.0,55.2 L93.0,56.2 L93.0,57.2 L93.3,57.8 L93.3,58.8 L93.3,59.8 L93.3,60.8 L93.7,61.5 L93.7,62.5 L93.7,63.5 L93.7,64.5 L93.7,65.5 L94.3,65.5 Z']
]
}
});
const moldProfile = (r) => Object.hasOwn(MOLD_PROFILES, String(window.bkMold(r.bakugan || r.mold || '')).toLowerCase()) ? String(window.bkMold(r.bakugan || r.mold || '')).toLowerCase() : null;
const variantOf = (r) => MOLD_PROFILES[moldProfile(r)] || (r.variant != null && ALLV[r.variant]) || VARIANTS[hash((r.bakugan ? window.bkMold(r.bakugan) : '') || r.mold || r.group) % VARIANTS.length];
// Shell + accent colours change with the season the piece is from. BB and NV share one set; GI has its own;
// MS keeps the GI shell with a silver accent. Pieces with no season (keys, icons, BakuTech) use the BB/NV set.
const ERA_PAIRS = {
BB: {Pyrus: {b: '#c42a1c', a: '#ffb020'}, Subterra: {b: '#4a2a14', a: '#ff8a1f', p: '#ff8a1f'}, Aquos: {b: '#2563c4', a: '#3cc49a'},
Darkus: {b: '#17121f', a: '#8f5cf0'}, Haos: {b: '#9aa1ad', a: '#e8b923'}, Ventus: {b: '#1aa39a', a: '#1f6b3a'}, 'Attribute-less': {b: '#4a515e', a: '#cfd5de'}},
GI: {Pyrus: {b: '#c42a1c', a: '#ff7a1a'}, Subterra: {b: '#b98552', a: '#4a2a14'}, Aquos: {b: '#2563c4', a: '#d6342a'},
Darkus: {b: '#17121f', a: '#2fbf5a'}, Haos: {b: '#f2f0e9', a: '#ffd21f'}, Ventus: {b: '#3ddc5a', a: '#f6f8f4'}, 'Attribute-less': {b: '#4a515e', a: '#cfd5de'}}
};
ERA_PAIRS.MS = Object.fromEntries(Object.entries(ERA_PAIRS.GI).map(([g, p]) => [g, {b: p.b, a: '#c3ccd8'}]));
const eraOf = (r) => (r.season === 'Gundalian Invaders' ? 'GI' : r.season === 'Mechtanium Surge' ? 'MS' : 'BB');
// Rainbow pieces: the shell around the middle is split into six sections, one per attribute colour, with silver
// plates. The centre is red on rainbow #1 and blue on #2, and the sections run in a different order on each.
const RB_ORDERS = [[...window.bkSchema.attributes], ['Aquos', 'Ventus', 'Subterra', 'Pyrus', 'Haos', 'Darkus']];
const RB_CORE = ['#c42a1c', '#2563c4'];
const wedges = (cols) => cols.map((c, i) => { const a0 = (-90 + i * 60) * Math.PI / 180, a1 = (-30 + i * 60) * Math.PI / 180;
return `<path d="M50,50 L${(50 + 48 * Math.cos(a0)).toFixed(2)},${(50 + 48 * Math.sin(a0)).toFixed(2)} A48,48 0 0 1 ${(50 + 48 * Math.cos(a1)).toFixed(2)},${(50 + 48 * Math.sin(a1)).toFixed(2)} Z" fill="${c}" stroke="#1b100b" stroke-width="1.6"/>`; }).join('');
const rbOrder = (r) => { const m = /#\s*(\d+)/.exec(r.notes || ''); return m ? (Number(m[1]) - 1) % RB_ORDERS.length : 0; };
const goldDefs = (id) => `<linearGradient id="${id}G" gradientUnits="userSpaceOnUse" x1="10" y1="6" x2="90" y2="94"><stop offset="0" stop-color="#fff4c2"/><stop offset=".22" stop-color="#e9b93b"/><stop offset=".45" stop-color="#fff0a8"/><stop offset=".68" stop-color="#b9861a"/><stop offset=".85" stop-color="#f2cf63"/><stop offset="1" stop-color="#7a5408"/></linearGradient>`
+ `<linearGradient id="${id}GA" gradientUnits="userSpaceOnUse" x1="90" y1="6" x2="10" y2="94"><stop offset="0" stop-color="#fffbe3"/><stop offset=".4" stop-color="#f6d56b"/><stop offset=".6" stop-color="#fff6c9"/><stop offset="1" stop-color="#c9971c"/></linearGradient>`;
const steelDefs = (id) => `<linearGradient id="${id}S" gradientUnits="userSpaceOnUse" x1="20" y1="0" x2="80" y2="100"><stop offset="0" stop-color="#eef2f7"/><stop offset=".35" stop-color="#7f8ca1"/><stop offset=".52" stop-color="#e2e8f0"/><stop offset=".78" stop-color="#4f5d73"/><stop offset="1" stop-color="#a9b4c4"/></linearGradient>`;
const rbDefs = (id) => goldDefs(id) + steelDefs(id) + RB_ORDERS.map((ord, i) => {
const cols = ord.map((g) => ERA_PAIRS.MS[g].b), n = cols.length;
const stops = cols.map((c, j) => `<stop offset="${(j / n).toFixed(3)}" stop-color="${c}"/><stop offset="${((j + 1) / n).toFixed(3)}" stop-color="${c}"/>`).join('');
return `<linearGradient id="${id}${i}" gradientUnits="userSpaceOnUse" x1="16" y1="16" x2="84" y2="84">${stops}</linearGradient>`
+ `<linearGradient id="${id}${i}R" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#eef2f7"/><stop offset=".4" stop-color="#a9b4c4"/><stop offset=".6" stop-color="#e2e8f0"/><stop offset="1" stop-color="#7f8ca1"/></linearGradient>`;
}).join('');
const palette = (r, rb) => {
const k = kind(r);
const PAIRS = ERA_PAIRS[eraOf(r)];
const g = r.group || 'Other';
const base = PAIRS[g] || {b: d3.color(C[g] || C.Other).darker(.55).formatHex(), a: '#f6a821'};
// Special finishes keep the attribute's own colour and only change the trim, with a light tint on the shell.
const tint = (hex, t) => d3.color(d3.interpolateRgb(base.b, hex)(t)).formatHex();
if (k === 'gold') return {b: tint('#d4a017', .18), a: g === 'Haos' ? '#d99a0e' : '#f2c14a'};
if (!TREATMENTS) {
if (k === 'bronze') return {b: tint('#9a5a2a', .18), a: '#d8955a'};
if (k === 'steel') return {b: tint('#8d99ab', .28), a: '#d9e1ec'};
}
// The attribute's own colour, used as trim on the treatments that keep it.
const ac = g === 'Attribute-less' ? '#cfd5de' : (C[g] || C.Other);
const T = {
surge: {b: '#111317', a: '#b91f22', p: '#e33a32', ink: '#454047'},
'stealth-ventus': {b: '#111317', a: '#398e43', p: '#58c96c', ink: '#45494b'},
'stealth-lumino': {b: '#aa9275', a: '#71604c', p: '#89745c', ink: '#473c30'},
'neon-pyrus': {b: '#ff582c', a: '#232831', p: '#0f1115', ink: '#492f27'},
'neon-pink': {b: '#ff4aaa', a: '#232831', p: '#0f1115', ink: '#57243f'},
'neon-ventus': {b: '#6aff58', a: '#232831', p: '#0f1115', ink: '#254c22'},
'lyte-pyrus': {b: '#ff6240', a: '#e7e9ec', p: '#bac1ca', ink: '#854638'},
blackgold: {b: '#111214', a: '#c79b2d', p: '#e4c45d', ink: '#55504a'},
'evil-helix': {b: '#702631', a: '#456477', p: '#d5d8cf', ink: '#35171e'},
'evil-dharak': {b: '#f0efe8', a: '#a4bccf', p: '#ced9e0', ink: '#858b90'},
'evil-coredem': {b: '#493124', a: '#903b3d', p: '#454549', ink: '#251a15'},
bronzeattack: {b: '#1c1b20', a: '#8a4f2a', p: '#a8673b', ink: '#3a2214'},
bronze: {b: '#8a4f2a', a: ac, p: '#a8673b'},
steel: {b: '#a9b0ba', a: ac, p: '#e3e7ec', fx: 'brush'},
pearl: {b: '#f2eee6', a: ac, p: '#ffffff'},
frost: {b: '#f1e9cc', a: '#c4c9d1', p: '#ffffff', fx: 'glitter'},
crimson: {b: '#a3172b', a: '#f2eee6', p: '#ffffff'},
flip: {b: base.a, a: base.b, p: base.b},
granite: g === 'Pyrus' ? {b: '#d2552a', a: '#8e2c12', p: '#f08a4b', fx: 'dots'} : g === 'Subterra' ? {b: '#b5592a', a: '#7a2f14', p: '#d98a4e', fx: 'dots'} : {b: '#a89a85', a: '#6f6454', p: '#cdc2b0', fx: 'dots'},
shadow: {b: '#878c94', a: '#2a2d33', p: '#b7bcc4', ink: '#0d0e10', heavy: true},
camo: {b: '#2c3d22', a: '#5c7f37', p: '#8aa85a', fx: 'camo'},
bakublue: {b: '#86c3ee', a: '#f0c43a', p: '#fff1b8'},
core: {b: '#3a2a20', a: '#a9b0ba', p: '#e3e7ec', fx: 'core'},
matte: (() => { const s = (hex, k2) => { const c = d3.hsl(hex); c.s *= k2; return c.formatHex(); }; return {b: s(base.b, .5), a: s(base.a, .55), p: s(base.p || base.a, .55)}; })(),
chrome: {b: `url(#${rb}S)`, a: ac, p: '#ffffff'},
hex: {b: '#141418', a: ac, p: d3.color(ac).darker(.6).formatHex()},
eclipse: {b: '#141418', a: ac, p: '#3a3a44'}
};
if (T[k]) return T[k];
if (k === 'bluecast') return {b: '#1f7cff', a: '#7fc0ff'};
if (k === 'metalgold') return {b: `url(#${rb}G)`, a: `url(#${rb}GA)`};
if (k === 'rainbow') { const o = rbOrder(r); return {b: RB_CORE[o], a: '#c3ccd8', shell: wedges(RB_ORDERS[o].map((g) => C[g]))}; }
// Secondary plates (the lower arc, the bottom trapezoid…) take the accent colour too, so no plate disappears into the shell.
return {...base, p: base.p || (g === 'Attribute-less' ? '#7d8695' : base.a)};
};
const INK = '#1b100b';
const SIX6 = [...window.bkSchema.attributes];
// A split piece ("Haos / Darkus") is drawn top half in the first attribute, bottom half in the second.
const splitOf = (r) => { const ps = String(r.attribute || '').split('/').map((x) => x.trim()); return ps.length === 2 && ps.every((x) => SIX6.includes(x)) ? ps : null; };
// A piece noted "bottom half translucent" (or top) gets that half see-through.
const halfClear = (r) => { const m = /(top|bottom) half (?:is )?(?:translucent|clear)/i.exec(r.notes || ''); return m ? m[1].toLowerCase() : null; };
// B1 pieces wear a simpler version of their mold's design: the main plates only, no side pieces.
const simpleCache = new Map();
const simpleOf = (v) => { if (!simpleCache.has(v)) simpleCache.set(v, {c: v.c, s: v.s.filter(([t]) => t === 'l').slice(0, 1)}); return simpleCache.get(v); };
const isB1 = (r) => r.tab === 'B1';
// BakuTech pieces wear a busier version of their mold's design: a chrome spine, chrome lower plates and extra panel lines.
const busyCache = new Map();
const busyOf = (v) => { if (!busyCache.has(v)) busyCache.set(v, {
c: [['m', 'M46,0 L54,0 L54,100 L46,100 Z'], ...v.c.map(([t, d]) => [t === 'b' ? 'm' : t, d])],
s: [...v.s.map(([t, d], i) => (t === 'a' && i === 0 ? ['m', d] : [t, d])), ['l', 'M0,30 L16,36 M0,70 L16,64 M22,8 L30,20']]}); return busyCache.get(v); };
const isBT = (r) => r.tab === 'BakuTech';
const armorBody = (r, ids) => {
const v = isB1(r) ? simpleOf(variantOf(r)) : isBT(r) ? busyOf(variantOf(r)) : variantOf(r), pre = ids.clip.replace(/clip$/, '');
// Translucent pieces: a see-through, slightly lighter shell with plates and lines kept solid,
// so they read as clear plastic rather than faded or missing.
const body = (pl, glass) => {
// On a near-black shell (Darkus) the panel lines are drawn light so they stay visible.
const sh = /^#/.test(pl.b) ? d3.hsl(pl.b) : null, ink = pl.ink || (sh && sh.l < .16 ? '#8c82a8' : INK), sw = pl.heavy ? 3 : 2.2;
const fo = glass ? ' fill-opacity=".82"' : '';
const paint = (list) => list.map(([t, d]) => t === 'l'
? `<path d="${d}" fill="none" stroke="${ink}" stroke-width="${sw}" stroke-linecap="butt"/>`
: `<path d="${d}" fill="${t === 'a' ? pl.a : t === 'm' ? `url(#${ids.rb}S)` : pl.p || pl.b}"${fo} stroke="${ink}" stroke-width="${sw}" stroke-linejoin="round"/>` + bevel(d)).join('');
// Raised plates: a light edge along the inside of each plate's top, like the grooves catching the light in 3D.
// Lit from straight above, so every plate stays left-right symmetric. Only in the cached ball image, where each plate gets its own clip.
const bevel = (d) => { if (ids.raw || !ids.bevel) return '';
const id = ids.bevel + (ids.n = (ids.n || 0) + 1); ids.defs = (ids.defs || '') + `<clipPath id="${id}"><path d="${d}"/></clipPath>`;
return `<g clip-path="url(#${id})" fill="none" stroke-width="1.5" stroke-linejoin="round"><path d="${d}" stroke="#fff" stroke-opacity=".34" transform="translate(0 1.2)"/></g>`; };
// See-through pieces show the far side's panel lines faintly through the shell.
const back = glass && !ids.raw ? `<g opacity=".2" transform="translate(50 50) scale(.86) translate(-50 -50)" fill="none" stroke="${ink}" stroke-width="1.6">${[...v.c, ...v.s].map(([, d]) => `<path d="${d}"/>`).join('')}<g transform="matrix(-1 0 0 1 100 0)">${v.s.map(([, d]) => `<path d="${d}"/>`).join('')}</g></g>` : '';
const shell = pl.shell || `<circle cx="50" cy="50" r="48" fill="${pl.b}"/>`;
const glassShell = pl.shell || `<circle cx="50" cy="50" r="48" fill="${sh ? d3.color(pl.b).brighter(sh.l < .16 ? 1.4 : .45).formatHex() : pl.b}"/>`;
// Treatment surface effects: camo blotches and a steel half sit under the plates; specks, glitter and brushing on top.
const under = pl.fx === 'camo' ? '<ellipse cx="30" cy="30" rx="20" ry="12" fill="#5c7f37"/><ellipse cx="70" cy="66" rx="18" ry="13" fill="#141c0e"/><ellipse cx="34" cy="74" rx="14" ry="9" fill="#7a5a33"/><ellipse cx="74" cy="26" rx="12" ry="8" fill="#141c0e"/>'
: pl.fx === 'core' ? `<path d="M50,2 A48,48 0 0 1 50,98 Z" fill="url(#${ids.rb}S)"/>` : '';
let over = '';
if (pl.fx === 'dots') for (let n = 0; n < 40; n++) over += `<circle cx="${(4 + (n * 37) % 92).toFixed(0)}" cy="${(4 + (n * 53) % 92).toFixed(0)}" r="${(1.1 + (n % 3) * .7).toFixed(1)}" fill="#111" opacity=".85"/>`;
if (pl.fx === 'glitter') for (let n = 0; n < 34; n++) over += `<circle cx="${(4 + (n * 41) % 92).toFixed(0)}" cy="${(4 + (n * 29) % 92).toFixed(0)}" r="1" fill="#fff"/>`;
if (pl.fx === 'brush') for (let y = 6; y < 96; y += 4) over += `<path d="M0,${y} L100,${y}" stroke="#fff" stroke-opacity=".16" stroke-width=".7"/>`;
let b = (glass ? `<g opacity=".66">${glassShell}</g>${ids.raw ? '' : '<circle cx="50" cy="50" r="48" fill="#fff" opacity=".1"/>'}${back}` : shell)
+ under + `${paint(v.c)}${paint(v.s)}<g transform="matrix(-1 0 0 1 100 0)">${paint(v.s)}</g>` + over;
if (!ids.raw && pearl(r)) b += `<circle cx="50" cy="50" r="48" fill="#fff" opacity=".25"/>`;
return b;
};
const sp = splitOf(r), hc = halfClear(r);
let s = `<g clip-path="url(#${ids.clip})">`;
if (sp || hc) {
const whole = clear(r) && !hc;
const top = body(palette(sp ? {...r, group: sp[0]} : r, ids.rb), whole || hc === 'top'), bot = body(palette(sp ? {...r, group: sp[1]} : r, ids.rb), whole || hc === 'bottom');
s += `<g clip-path="url(#${pre}top)">${top}</g><g clip-path="url(#${pre}bot)">${bot}</g>`;
s += `<path d="M2,50 L98,50" stroke="${INK}" stroke-width="2.6"/>`;
} else s += body(palette(r, ids.rb), clear(r));
s += ids.raw ? `</g>` : `<circle cx="50" cy="50" r="48" fill="url(#${ids.shade}${shadeOf(r)})"/></g><circle cx="50" cy="50" r="47" fill="none" stroke="${INK}" stroke-width="3"/>`;
return s;
};
// The same armour, taken apart for the piece card's opening: the shell's two halves, the centre plates and the
// two mirrored sets of side plates, each clipped to the ball's outline so they come apart along their own seams.
window.bkArmorParts = (r, p) => {
const v = isB1(r) ? simpleOf(variantOf(r)) : isBT(r) ? busyOf(variantOf(r)) : variantOf(r);
const pl = palette(splitOf(r) ? {...r, group: splitOf(r)[0]} : r, p + 'rb'), glass = clear(r);
const sh = /^#/.test(pl.b) ? d3.hsl(pl.b) : null, ink = pl.ink || (sh && sh.l < .16 ? '#8c82a8' : INK), sw = pl.heavy ? 3 : 2.2;
const fo = glass ? ' fill-opacity=".82"' : '';
const paint = (list) => list.map(([t, d]) => t === 'l'
? `<path d="${d}" fill="none" stroke="${ink}" stroke-width="${sw}" stroke-linecap="butt"/>`
: `<path d="${d}" fill="${t === 'a' ? pl.a : t === 'm' ? `url(#${p}rbS)` : pl.p || pl.b}"${fo} stroke="${ink}" stroke-width="${sw}" stroke-linejoin="round"/>`).join('');
const clip = (inner) => `<g clip-path="url(#${p}clip)">${inner}</g>`;
const shell = pl.shell || `<circle cx="50" cy="50" r="48" fill="${pl.b}"/>`;
const inside = d3.color(sh && sh.l > .08 ? pl.b : C[r.group] || '#5a6478').darker(1.6).formatHex();
// Four quarters along the ball's two seams, each with its share of the shell and side plates; the centre plates come away whole.
const Q = {tl: [0, 0], tr: [50, 0], bl: [0, 50], br: [50, 50]};
const quarter = (k) => `<clipPath id="${p}q${k}"><rect x="${Q[k][0]}" y="${Q[k][1]}" width="50" height="50"/></clipPath>`;
const body = shell + paint(v.s) + `<g transform="matrix(-1 0 0 1 100 0)">${paint(v.s)}</g>`;
const q = (k) => `<g clip-path="url(#${p}q${k})">${clip(body + `<circle cx="50" cy="50" r="48" fill="url(#${p}shade${shadeOf(r)})"/>`)}<circle cx="50" cy="50" r="47" fill="none" stroke="${INK}" stroke-width="3"/><path d="${k[0] === 't' ? 'M2,50 L98,50' : 'M2,50 L98,50'}" stroke="${INK}" stroke-width="2.4"/><path d="M50,2 L50,98" stroke="${INK}" stroke-width="2.4"/></g>`;
return {
defs: armorDefs(p) + rbDefs(p + 'rb') + Object.keys(Q).map(quarter).join(''), ink, inside, colors: {shell: pl.b, accent: pl.a, plate: pl.p || pl.b},
// A plain map of the design's seams (every panel line and plate edge in black on white) used to find its pieces.
lines: (() => { const box = (d) => { const n = (d.match(/-?\d*\.?\d+/g) || []).map(Number), xs = n.filter((_, i) => i % 2 === 0), ys = n.filter((_, i) => i % 2 === 1); return xs.length ? [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)] : null; };
// Only centre lines that are symmetric themselves, or have a mirror twin, count as seams, so the ball opens evenly.
const symC = (list) => { const bs = list.map(([, d]) => box(d)), near = (a, b) => a && b && a.every((x, i) => Math.abs(x - b[i]) < 2.5);
return list.filter((_, i) => { const b = bs[i]; if (!b) return false; const m = [100 - b[1], 100 - b[0], b[2], b[3]]; return near(b, m) || bs.some((o, j) => j !== i && near(o, m)); }); };
const ln = (list) => list.map(([t, d]) => `<path d="${d}" fill="${t === 'l' ? 'none' : '#fff'}" stroke="#000" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`).join('');
return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-1 -1 102 102"><rect x="-1" y="-1" width="102" height="102" fill="#000"/><circle cx="50" cy="50" r="47" fill="#fff"/>${ln(v.s)}<g transform="matrix(-1 0 0 1 100 0)">${ln(v.s)}</g>${ln(symC(v.c))}${splitOf(r) ? '<path d="M2,50 L98,50" stroke="#000" stroke-width="2.6"/>' : ''}</svg>`; })(),
tl: q('tl'), tr: q('tr'), bl: q('bl'), br: q('br'), center: clip(paint(v.c.filter(([t, d]) => {
// Leave out lines and thin upright strips: with the quarters swung away they'd stick up like an antenna.
if (t === 'l') return false;
const n = (d.match(/-?\d+(\.\d+)?/g) || []).map(Number), xs = n.filter((_, i) => i % 2 === 0), ys = n.filter((_, i) => i % 2 === 1);
return !(xs.length && Math.max(...xs) - Math.min(...xs) <= 10 && Math.max(...ys) - Math.min(...ys) >= 12);
})))
};
};
const armorDefs = (p) => `<clipPath id="${p}clip"><circle cx="50" cy="50" r="47"/></clipPath><clipPath id="${p}top"><rect x="0" y="0" width="100" height="50"/></clipPath><clipPath id="${p}bot"><rect x="0" y="50" width="100" height="50"/></clipPath><radialGradient id="${p}shade" cx="34%" cy="28%" r="80%"><stop offset="0" stop-color="#fff" stop-opacity=".38"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".42"/></radialGradient>`
// How each finish catches the light, as in the 3D view: metals a small sharp highlight and deeper shadow, matte
// almost none, pearl and frost a broad soft sheen.
+ `<radialGradient id="${p}shadeM" cx="33%" cy="26%" r="78%"><stop offset="0" stop-color="#fff" stop-opacity=".72"/><stop offset=".16" stop-color="#fff" stop-opacity=".18"/><stop offset=".4" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".55"/></radialGradient>`
+ `<radialGradient id="${p}shadeD" cx="34%" cy="28%" r="80%"><stop offset="0" stop-color="#fff" stop-opacity=".1"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".34"/></radialGradient>`
+ `<radialGradient id="${p}shadeS" cx="36%" cy="30%" r="85%"><stop offset="0" stop-color="#fff" stop-opacity=".46"/><stop offset=".6" stop-color="#fff" stop-opacity=".06"/><stop offset="1" stop-color="#000" stop-opacity=".3"/></radialGradient>`;
const shadeOf = (r) => { const k = kind(r); return /^(metalgold|gold|bronze|bronzeattack|steel|bluecast|chrome)$/.test(k) ? 'M' : /^(matte|granite|camo)$/.test(k) ? 'D' : /^(pearl|frost)$/.test(k) ? 'S' : ''; };
// The 3D renderer requests material artwork directly, never the presentation SVG.
// Extend the circular clip beyond the texture's equator and use flat metal pigments;
// the WebGL shader supplies all view-dependent light and the actual rear shell.
const textureSvg = (r) => {
const ids = {clip:'uclip',shade:'ushade',rb:'urb',raw:true};
const body = armorBody(r,ids).replace(/url\(#urb(GA|G|S)\)/g, (_,k) => ({GA:'#f6d56b',G:'#d5a737',S:'#a9b4c4'})[k]);
const defs = '<clipPath id="uclip"><circle cx="50" cy="50" r="51"/></clipPath><clipPath id="utop"><rect x="0" y="0" width="100" height="50"/></clipPath><clipPath id="ubot"><rect x="0" y="50" width="100" height="50"/></clipPath>';
return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-1 -1 102 102"><defs>'+defs+'</defs><g>'+body.replace(/cx="50" cy="50" r="48"/g,'cx="50" cy="50" r="51"')+'</g></svg>';
};
const uriCache = new Map();
// Shared geometry and definitions are identical for every URI; construct them lazily once.
let uriDefs;
const rowCache = new WeakMap();
const artStats = {calls:0,rowHits:0,sharedHits:0,generated:0};
const artInputs = r => JSON.stringify([r.bakugan,r.mold,r.variant,r.group,r.attribute,r.finish,r.notes,r.tab,r.season]);
const ballBg = (r) => {
artStats.calls++;
const input = artInputs(r), cached = rowCache.get(r);
if (cached && cached.input === input) { artStats.rowHits++; return cached.uri; }
const v = (moldProfile(r) || ALLV.indexOf(variantOf(r))), sp = splitOf(r), cl = clear(r), key = [v, kind(r), r.group, pearl(r), sp ? sp.join('/') : '', halfClear(r) || '', cl ? 'c' : '', isB1(r) ? 'b1' : isBT(r) ? 'bt' : '', eraOf(r), kind(r) === 'rainbow' ? 'o' + rbOrder(r) : ''].join('|');
if (!uriCache.has(key)) {
artStats.generated++;
uriDefs ??= armorDefs('u') + rbDefs('urb');
const ids = {clip: 'uclip', shade: 'ushade', rb: 'urb', bevel: 'ub'}, body = armorBody(r, ids);
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-1 -1 102 102"><defs>${uriDefs}${ids.defs || ''}</defs><g>${body}</g></svg>`;
uriCache.set(key, `center / 100% 100% no-repeat url("data:image/svg+xml,${encodeURIComponent(svg)}")`);
} else artStats.sharedHits++;
const uri = uriCache.get(key);
rowCache.set(r, {input, uri});
return uri;
};
const defs = (p) => {
const rg = (id, a, b, c) => `<radialGradient id="${p}${id}" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="#fff"/><stop offset=".12" stop-color="${a}"/><stop offset=".55" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></radialGradient>`;
let s = Object.entries(C).map(([k, hex]) => { const c = d3.color(hex); return rg('a-' + k, c.brighter(1).formatHex(), hex, c.darker(1.6).formatHex()); }).join('');
s += rg('gold', '#fff0b0', '#e0b43a', '#6e4c08') + rg('bronze', '#f5d0a8', '#b8743c', '#4a2810') + rg('steel', '#eef3fa', '#8fa3bd', '#2a3446');
s += rbDefs(p + 'rainbow');
s += armorDefs(p);
s += `<filter id="${p}glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3"/></filter>`;
return `<defs>${s}</defs>`;
};
const ball = (p, r, cx, cy, rad) => {
if (rad < 3) return `<circle cx="${cx}" cy="${cy}" r="${rad}" fill="${palette(r, p + 'rainbow').b}" stroke="${INK}" stroke-width=".5" opacity="${clear(r) ? .6 : 1}"/>`;
return `<g transform="translate(${cx},${cy}) scale(${rad / 50}) translate(-50,-50)">${armorBody(r, {clip: p + 'clip', shade: p + 'shade', rb: p + 'rainbow'})}</g>`;
};
const SIXA = [...window.bkSchema.attributes];
// Attribute icons: each attribute's own armoured ball (the same six designs as the champions).
const attrBall = (g) => BASE7.includes(g) ? {group: g, variant: BASE7.indexOf(g)} : {group: g, bakugan: g};
const attrIcon = (g, size) => { const i = document.createElement('i'); i.className = 'bk-aico'; i.style.setProperty('--c', C[g] || C.Other); i.style.background = ballBg(attrBall(g)); if (size) { i.style.width = i.style.height = size + 'px'; } i.setAttribute('aria-hidden', 'true'); return i; };
window.bkAttrIcon = attrIcon;
const attrUri = (g) => { const m = ballBg(attrBall(g)).match(/url\("(.*)"\)$/); return m ? m[1] : ''; };
const cssBall = (r) => { const k = kind(r); const cls = k.startsWith('a-') || !['gold', 'metalgold', 'bronze', 'steel', 'bluecast', 'rainbow'].includes(k) ? (k.startsWith('a-') ? '' : 'tr') : k; return {cls: (cls + (clear(r) ? ' clear' : '')).trim(), c: k === 'bluecast' ? '#3b8cff' : k === 'metalgold' ? '#e8b93a' : C[r.group] || C.Other}; };
window.bkBallArtStats = () => ({...artStats, unique:uriCache.size});
window.bkBallArt = Object.freeze({C, BASE7, moldProfile, kind, clear, ballBg, textureSvg, defs, ball, attrBall, attrIcon, attrUri, cssBall});
}
