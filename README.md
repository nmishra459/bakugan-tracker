# Bakugan Tracker

A live dashboard for my Bakugan collection. It reads straight from my Bakugan Inventory Google Sheet, so adding a row to the sheet updates the page.

## What's on the page

- **Display case**: every piece as an armored ball, sized by value and grouped by attribute
- **Attribute champions**: the five most valuable pieces in each of the six attributes
- **Price swarm**: every piece placed by price on a log scale
- **Value by attribute** and **where the value sits** (price bands)
- **Tier list**: S through F by price
- **Top shelf**: the 12 most valuable pieces
- **Most-collected molds**
- **All pieces**: a searchable, filterable table
- **Piece cards**: tap any ball, card, chip or row to open a trading card with value, rank, tier, copies owned, which attribute versions of that mold you have, and an eBay sold-listings price check

Brawl mode and Bakugan of the day are built but hidden for now (`hidden` on `#brawl` and `#spotlight` in `index.html`).

## Ball art

Balls are drawn in SVG from six armored panel layouts, picked per mold. Colors follow each attribute:

| Attribute | Shell | Plates |
|---|---|---|
| Pyrus | red | orange |
| Aquos | blue | sea green |
| Darkus | purple | black |
| Haos | white | yellow |
| Subterra | dark brown | light brown |
| Ventus | green | white |

Special finishes keep their attribute colors and change the trim: gold for BakuGold, bronze, silver for diecast and steel. Rainbow pieces get a full rainbow shell.

## Files

```
dashboard/
  index.html        the page: styles, ball art, charts and piece cards
  meta.json         dashboard title
  datasets/         live sources: the Priced, B1 and BakuTech tabs of the sheet
  fonts/            Russo One and Chakra Petch (SIL Open Font License)
```

`index.html` runs inside a dashboard runtime that supplies `dash` (data loading, calcs, drawings) and `d3`. It won't run as a standalone web page. The datasets read the sheet through the Google Sheets connector with the viewer's own Google access.
