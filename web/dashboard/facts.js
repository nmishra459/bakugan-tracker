
{
dash.calc('facts', {title: 'Piece card facts', description: 'For each piece: its rank by value, the share of priced pieces it is worth more than, its price tier, how many copies of its mold you own and which attributes of that mold you have.',
inputs: ['all'],
fn: (all) => {
const priced = all.filter((r) => r.value != null);
const mold = (r) => window.bkMold(r.bakugan);
const byMold = d3.group(all, mold);
const tier = (v) => v == null ? null : v >= 200 ? 'S' : v >= 100 ? 'A' : v >= 50 ? 'B' : v >= 25 ? 'C' : v >= 10 ? 'D' : 'F';
return all.map((r) => {
const same = byMold.get(mold(r)) || [];
return {id: r.id,
rank: r.value == null ? null : priced.filter((o) => o.value > r.value).length + 1,
beats: r.value == null || !priced.length ? null : priced.filter((o) => o.value < r.value).length / priced.length,
tier: tier(r.value), copies: same.length, versions: [...new Set(same.map((o) => o.group))].join(',')};
});
}});
}
