# Bakugan Tracker

A live dashboard for my Bakugan collection. It reads straight from my Bakugan Inventory Google Sheet, so adding a row to the sheet updates the page.

## What's on the page

### Collection

- **Display case**: every piece as an armored ball, sized by value and grouped by attribute
- **Attribute champions**: the five most valuable pieces in each attribute
- **Price spread**: every piece placed by price on a log scale, with the value in each price band
- **Value by attribute**: a donut of value by attribute, and a bar per attribute split by season (BB, NV, GI, MS, BT). Tap a season chip to focus on it
- **Most-collected molds**: each copy drawn as itself (split, rainbow, translucent)
- **Tier list**: S through F by price
- **Top shelf**: the 12 most valuable pieces
- **All pieces**: a searchable, sortable table with attribute and season filters
- **Piece cards**: tap any ball, card or row to open a trading card with value, rank, tier, copies owned, which attribute versions of that mold you have, and an eBay sold-listings price check

### Wishlist

The wishlist tab shows the photos from the Wishlist tab of the sheet by section. Pieces can be added, removed and marked as got from the page, and getting one adds it to the collection with its price.

Brawl mode and Bakugan of the day are built but hidden for now (`hidden` on `#brawl` and `#spotlight` in `index.html`).

## Ball art

Balls are drawn in SVG from six armored panel layouts plus a hexagon layout for attribute-less pieces. Each attribute has a base layout, used for its icon and for the mold of its most valuable piece; other molds pick a layout by name, and every copy of a mold shares one.

Colors depend on the season the mold debuted in:

| Attribute | BB / NV | GI | MS |
|---|---|---|---|
| Pyrus | red + orange-yellow | red + orange | red + silver |
| Subterra | dark brown + orange | light brown + dark brown | light brown + silver |
| Aquos | blue + sea green | blue + red | blue + silver |
| Darkus | black + purple | black + green | black + silver |
| Haos | grey + gold | white + yellow | white + silver |
| Ventus | teal + dark green | bright green + white | bright green + silver |

- **B1** pieces use a simpler version of their mold's layout (main plates only) and carry a B1 tag.
- **BakuTech** pieces use a busier version with a steel spine and steel plates.
- **Treatments**: BakuGold, bronze and diecast change the trim and tint the shell. A plain Gold finish is solid metallic gold, the blue diecast Neo Dragonoid is bright blue, and translucent pieces get a see-through shell. Split pieces show one attribute per half.
- **Rainbow** pieces have a ring of six attribute-colored sections around a red or blue center.

## Files

```
dashboard/
  index.html        the page: styles, ball art, charts, piece cards and the wishlist
  meta.json         dashboard title
  datasets/         live sources: the Priced, B1, BakuTech and Wishlist tabs of the sheet
  fonts/            Russo One and Chakra Petch (SIL Open Font License)
```

The sheet also has a **Seasons** tab mapping each mold to the season it debuted in; the Priced tab's Season column looks it up.

`index.html` runs inside a dashboard runtime that supplies `dash` (data loading, calcs, drawings), `d3`, and a `runtime` object for connector, user and asset access. It won't run as a standalone web page. The datasets read the sheet through the Google Sheets connector with the viewer's own Google access.
