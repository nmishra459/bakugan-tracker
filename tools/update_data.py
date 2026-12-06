"""Refresh the snapshot in data/ from CSV exports of the Bakugan Inventory sheet.

In Google Sheets, open each tab and use File > Download > Comma-separated values, then run:

    python3 tools/update_data.py Priced.csv B1.csv BakuTech.csv Wishlist.csv

Each CSV is matched to a dataset by its file name (priced, b1, bakutech or wishlist, any case).
Wishlist photo links are dropped, since the photos aren't kept in this repo.
"""
import csv, json, os, sys

NAMES = {'priced', 'b1', 'bakutech', 'wishlist'}
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'data')

def main(paths):
    if not paths:
        print(__doc__.strip()); return 1
    for path in paths:
        stem = os.path.splitext(os.path.basename(path))[0].lower()
        name = next((n for n in NAMES if n in stem.replace(' ', '').replace('-', '')), None)
        if not name:
            print('skipped', path, '(name should contain priced, b1, bakutech or wishlist)'); continue
        with open(path, newline='', encoding='utf-8-sig') as f:
            rows = [r for r in csv.reader(f)]
        while rows and not any(c.strip() for c in rows[-1]):
            rows.pop()
        if name == 'wishlist':
            for r in rows[1:]:
                if len(r) > 5: r[5] = ''
        with open(os.path.join(OUT, name + '.json'), 'w', encoding='utf-8') as f:
            json.dump({'values': rows}, f, ensure_ascii=False, indent=0)
        print('wrote data/%s.json (%d rows)' % (name, max(0, len(rows) - 1)))
    return 0

if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
