"""Refresh the snapshot in data/ from CSV exports of the Bakugan Inventory sheet.

In Google Sheets, open each tab and use File > Download > Comma-separated values, then run:

    python3 tools/update_data.py B2.csv B1.csv BakuTech.csv Support.csv

Each CSV is matched to a dataset by its file name (b2, b1, bakutech or support, any case; the B2 tab was
called Priced, and that name still works).
"""
import csv
import json
import os
import re
import sys
import tempfile

NAMES = ('priced', 'b1', 'bakutech', 'support')
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'data')
ATTRIBUTES = {'Pyrus', 'Aquos', 'Darkus', 'Haos', 'Subterra', 'Ventus'}
SEASONS = {'Battle Brawlers', 'New Vestroia', 'Gundalian Invaders', 'Mechtanium Surge', 'BakuTech'}
# The canonical JS module contains a JSON literal; parse it without executing JS.
with open(os.path.join(HERE, '..', 'dashboard', 'schema.js'), encoding='utf-8') as f:
    _schema = re.search(r'^const support=(\[.*\]);$', f.read(), re.MULTILINE)
    if not _schema:
        raise ValueError('Support schema not found')
    TYPES = {row[0] for row in json.loads(_schema.group(1))}
HEADERS = {
    'priced': ['#', 'Bakugan', 'Attribute', 'Finish / Edition', 'Notes', 'Est. Value (USD)', 'Season'],
    'b1': ['#', 'Bakugan', 'Attribute', 'Finish / Edition', 'Notes', 'Value (USD)'],
    'bakutech': ['#', 'Bakugan', 'Attribute', 'Finish / Edition', 'Notes', 'Value (USD)'],
    'support': ['#', 'Name', 'Type', 'Season', 'Attribute', 'Accent', 'Diecast', 'Est. Value (USD)', 'Notes'],
}
PRICE = re.compile(r'\$?(?:[0-9]+|[0-9]{1,3}(?:,[0-9]{3})+)(?:\.[0-9]+)?')

def validate(name, rows):
    errors = []
    header = HEADERS[name]
    if not rows or [v.strip() for v in rows[0]] != header:
        return ['unexpected or missing header']
    seen = set()
    support = name == 'support'
    for line, raw in enumerate(rows[1:], 2):
        if not any(v.strip() for v in raw):
            continue
        if len(raw) > len(header):
            errors.append(f'row {line}: extra columns')
            continue
        row = [v.strip() for v in raw] + [''] * (len(header) - len(raw))
        def error(message):
            errors.append(f'row {line}: {message}')
        ident = row[0]
        if not ident or not ident.isdecimal() or int(ident) < 1:
            error('missing or invalid ID')
        elif int(ident) in seen:
            error(f'duplicate ID {ident}')
        else:
            seen.add(int(ident))
        if not row[1]:
            error('missing name')
        attr = row[4 if support else 2]
        if attr and any(a.strip() not in ATTRIBUTES for a in attr.split('/')):
            error(f'unknown attribute {attr!r}')
        price = row[7 if support else 5]
        if price and not PRICE.fullmatch(price):
            error(f'invalid price {price!r}')
        if name == 'priced' and row[6] and row[6] not in SEASONS:
            error(f'unknown season {row[6]!r}')
        if support:
            if row[2] not in TYPES:
                error(f'unknown support type {row[2]!r}')
            if row[3] and row[3] not in SEASONS:
                error(f'unknown season {row[3]!r}')
            if row[5] not in {'', 'Copper', 'Gold', 'Silver'}:
                error(f'unknown accent {row[5]!r}')
            if row[6].lower() not in {'', 'true', 'false'}:
                error(f'invalid diecast flag {row[6]!r}')
    return errors

def check_snapshots():
    errors = []
    for name in NAMES:
        try:
            with open(os.path.join(OUT, name + '.json'), encoding='utf-8') as f:
                rows = json.load(f)['values']
            errors.extend(f'{name}: {e}' for e in validate(name, rows))
        except (OSError, ValueError, KeyError, TypeError, AttributeError) as e:
            errors.append(f'{name}: {e}')
    if errors:
        print('\n'.join(errors), file=sys.stderr)
    else:
        print('All snapshots passed validation.')
    return int(bool(errors))

def main(paths):
    if paths == ['--check']:
        return check_snapshots()
    if not paths:
        print(__doc__.strip())
        return 1
    pending = {}
    errors = []
    for path in paths:
        stem = os.path.splitext(os.path.basename(path))[0].lower().replace(' ', '').replace('-', '')
        matches = sorted({('priced' if n == 'b2' else n) for n in NAMES + ('b2',) if n in stem})
        if len(matches) != 1 or matches[0] in pending:
            errors.append(f'{path}: unrecognized or duplicate dataset')
            continue
        name = matches[0]
        try:
            with open(path, newline='', encoding='utf-8-sig') as f:
                rows = list(csv.reader(f, strict=True))
        except (OSError, UnicodeError, csv.Error) as e:
            errors.append(f'{path}: {e}')
            continue
        while rows and not any(c.strip() for c in rows[-1]):
            rows.pop()
        errors.extend(f'{path}: {e}' for e in validate(name, rows))
        pending[name] = rows
    if errors:
        print('\n'.join(errors), file=sys.stderr)
        print('No snapshots were changed.', file=sys.stderr)
        return 1
    staged = {}
    try:
        for name, rows in pending.items():
            with tempfile.NamedTemporaryFile(mode='w', encoding='utf-8', dir=OUT, delete=False) as f:
                staged[name] = f.name
                json.dump({'values': rows}, f, ensure_ascii=False, indent=0)
        for name, path in staged.items():
            os.replace(path, os.path.join(OUT, name + '.json'))
            print('wrote data/%s.json (%d rows)' % (name, len(pending[name]) - 1))
    finally:
        for path in staged.values():
            if os.path.exists(path):
                os.unlink(path)
    return 0

if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
, f.read(), re.MULTILINE)
    if not _schema:
        raise ValueError('Support schema not found')
    TYPES = {row[0] for row in json.loads(_schema.group(1))}
HEADERS = {
    'priced': ['#', 'Bakugan', 'Attribute', 'Finish / Edition', 'Notes', 'Est. Value (USD)', 'Season'],
    'b1': ['#', 'Bakugan', 'Attribute', 'Finish / Edition', 'Notes', 'Value (USD)'],
    'bakutech': ['#', 'Bakugan', 'Attribute', 'Finish / Edition', 'Notes', 'Value (USD)'],
    'support': ['#', 'Name', 'Type', 'Season', 'Attribute', 'Accent', 'Diecast', 'Est. Value (USD)', 'Notes'],
}
PRICE = re.compile(r'\$?(?:[0-9]+|[0-9]{1,3}(?:,[0-9]{3})+)(?:\.[0-9]+)?')

def validate(name, rows):
    errors = []
    header = HEADERS[name]
    if not rows or [v.strip() for v in rows[0]] != header:
        return ['unexpected or missing header']
    seen = set()
    support = name == 'support'
    for line, raw in enumerate(rows[1:], 2):
        if not any(v.strip() for v in raw):
            continue
        if len(raw) > len(header):
            errors.append(f'row {line}: extra columns')
            continue
        row = [v.strip() for v in raw] + [''] * (len(header) - len(raw))
        def error(message):
            errors.append(f'row {line}: {message}')
        ident = row[0]
        if not ident or not ident.isdecimal() or int(ident) < 1:
            error('missing or invalid ID')
        elif int(ident) in seen:
            error(f'duplicate ID {ident}')
        else:
            seen.add(int(ident))
        if not row[1]:
            error('missing name')
        attr = row[4 if support else 2]
        if attr and any(a.strip() not in ATTRIBUTES for a in attr.split('/')):
            error(f'unknown attribute {attr!r}')
        price = row[7 if support else 5]
        if price and not PRICE.fullmatch(price):
            error(f'invalid price {price!r}')
        if name == 'priced' and row[6] and row[6] not in SEASONS:
            error(f'unknown season {row[6]!r}')
        if support:
            if row[2] not in TYPES:
                error(f'unknown support type {row[2]!r}')
            if row[3] and row[3] not in SEASONS:
                error(f'unknown season {row[3]!r}')
            if row[5] not in {'', 'Copper', 'Gold', 'Silver'}:
                error(f'unknown accent {row[5]!r}')
            if row[6].lower() not in {'', 'true', 'false'}:
                error(f'invalid diecast flag {row[6]!r}')
    return errors

def check_snapshots():
    errors = []
    for name in NAMES:
        try:
            with open(os.path.join(OUT, name + '.json'), encoding='utf-8') as f:
                rows = json.load(f)['values']
            errors.extend(f'{name}: {e}' for e in validate(name, rows))
        except (OSError, ValueError, KeyError, TypeError, AttributeError) as e:
            errors.append(f'{name}: {e}')
    if errors:
        print('\n'.join(errors), file=sys.stderr)
    else:
        print('All snapshots passed validation.')
    return int(bool(errors))

def main(paths):
    if paths == ['--check']:
        return check_snapshots()
    if not paths:
        print(__doc__.strip())
        return 1
    pending = {}
    errors = []
    for path in paths:
        stem = os.path.splitext(os.path.basename(path))[0].lower().replace(' ', '').replace('-', '')
        matches = sorted({('priced' if n == 'b2' else n) for n in NAMES + ('b2',) if n in stem})
        if len(matches) != 1 or matches[0] in pending:
            errors.append(f'{path}: unrecognized or duplicate dataset')
            continue
        name = matches[0]
        try:
            with open(path, newline='', encoding='utf-8-sig') as f:
                rows = list(csv.reader(f, strict=True))
        except (OSError, UnicodeError, csv.Error) as e:
            errors.append(f'{path}: {e}')
            continue
        while rows and not any(c.strip() for c in rows[-1]):
            rows.pop()
        errors.extend(f'{path}: {e}' for e in validate(name, rows))
        pending[name] = rows
    if errors:
        print('\n'.join(errors), file=sys.stderr)
        print('No snapshots were changed.', file=sys.stderr)
        return 1
    staged = {}
    try:
        for name, rows in pending.items():
            with tempfile.NamedTemporaryFile(mode='w', encoding='utf-8', dir=OUT, delete=False) as f:
                staged[name] = f.name
                json.dump({'values': rows}, f, ensure_ascii=False, indent=0)
        for name, path in staged.items():
            os.replace(path, os.path.join(OUT, name + '.json'))
            print('wrote data/%s.json (%d rows)' % (name, len(pending[name]) - 1))
    finally:
        for path in staged.values():
            if os.path.exists(path):
                os.unlink(path)
    return 0

if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
