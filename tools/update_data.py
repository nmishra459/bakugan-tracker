"""Refresh the snapshot in web/data/ from CSV exports of the Bakugan Inventory sheet.

In Google Sheets, open each tab and use File > Download > Comma-separated values, then run:

    python3 tools/update_data.py B2.csv B1.csv BakuTech.csv Support.csv Wishlist.csv

Each CSV is matched to a dataset by its file name (b2, b1, bakutech, support or wishlist, any case; the B2 tab was
called Priced, and that name still works).
"""
import csv
import json
import os
import re
import sys
import tempfile

NAMES = ('priced', 'b1', 'bakutech', 'support', 'wishlist')
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'web', 'data')
# The canonical schema is a JSON object between markers in the shared JavaScript module; no JavaScript runs.
def load_schema(path=os.path.join(HERE, '..', 'web', 'dashboard', 'schema.js')):
    with open(path, encoding='utf-8') as f:
        text = f.read()
    match = re.search(r'/\*SCHEMA\*/(.*?)/\*END\*/', text, re.S)
    if not match:
        raise SystemExit('dashboard/schema.js: schema markers not found')
    return json.loads(match.group(1))

SCHEMA = load_schema()
ATTRIBUTES = set(SCHEMA['attributes'])
SEASONS = set(SCHEMA['seasons'])
ACCENTS = {''} | set(SCHEMA['accents'])
TYPES = {row[0] for row in SCHEMA['support']}
HEADERS = {name: SCHEMA['headers'][name] for name in NAMES}
PRICE = re.compile(r'\$?(?:[0-9]+|[0-9]{1,3}(?:,[0-9]{3})+)(?:\.[0-9]+)?')

def migrate_g_power(name, rows):
    header = HEADERS[name]
    if header[-1] == 'G-Power' and rows and [v.strip() for v in rows[0]] == header[:-1]:
        if any(len(row) > len(header) - 1 for row in rows[1:]):
            raise ValueError('extra columns in legacy G-Power snapshot')
        return [header, *[row + [''] * (len(header) - len(row)) for row in rows[1:]]]
    return rows


def valid_g_power(value):
    if len(value) > 256:
        return False
    if value in ('', 'unmarked', 'unreadable'):
        return True
    if not re.fullmatch(r'[0-9]+(?:\s*/\s*[0-9]+)*|[0-9]+(?:\s*\+\s*[0-9]+)+|[0-9]+\s*\+\s*[0-9]+\s*/\s*[0-9]+', value):
        return False
    parts = [int(v.strip()) for v in re.split(r'[+/]', value)]
    return all(v <= 9007199254740991 for v in parts) and ('+' not in value or '/' not in value or parts[1] <= parts[2])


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
        if name == 'wishlist':
            if not ident or not row[1] or ident in seen:
                error('missing or duplicate ID/section')
            seen.add(ident)
            if row[3] not in SCHEMA['wishlistKinds'] or row[6] not in SCHEMA['wishlistStatuses']:
                error('invalid kind or status')
            if row[2] not in SCHEMA['wishlistGroups']:
                error('unknown group')
            elif SCHEMA['wishlistGroups'][row[2]] != row[3]:
                error('kind does not match group')
            if row[5] and not re.fullmatch(r'/_blob/[0-9a-f]{32}', row[5]):
                error('unsupported photo reference')
            continue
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
        price = row[6 if support else 5]
        if price and not PRICE.fullmatch(price):
            error(f'invalid price {price!r}')
        if header[-1] == 'G-Power' and not valid_g_power(row[-1]):
            error(f'invalid G-Power {row[-1]!r}')
        if name == 'priced' and row[6] and row[6] not in SEASONS:
            error(f'unknown season {row[6]!r}')
        if support:
            if row[2] == 'Trap' and row[-1]:
                error('Traps do not have G-Power markings')
            if row[2] not in TYPES:
                error(f'unknown support type {row[2]!r}')
            if row[3] and row[3] not in SEASONS:
                error(f'unknown season {row[3]!r}')
            if row[5] not in ACCENTS:
                error(f'unknown accent {row[5]!r}')
    return errors

def serialize(rows):
    return json.dumps({'values': rows}, ensure_ascii=False, separators=(',', ':')) + '\n'

def check_snapshots():
    errors = []
    for name in NAMES:
        try:
            with open(os.path.join(OUT, name + '.json'), encoding='utf-8') as f:
                raw = f.read()
                rows = json.loads(raw)['values']
                if raw != serialize(rows):
                    errors.append(f'{name}: snapshot is not in importer format')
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
        try:
            rows = migrate_g_power(name, rows)
        except ValueError as e:
            errors.append(f'{path}: {e}')
            continue
        errors.extend(f'{path}: {e}' for e in validate(name, rows))
        pending[name] = rows
    if errors:
        print('\n'.join(errors), file=sys.stderr)
        print('No snapshots were changed.', file=sys.stderr)
        return 1
    # Write every new file beside the old ones first, then swap them in. If any swap fails, the files already
    # swapped are put back, so a batch is applied whole or not at all.
    staged, saved, swapped = {}, {}, []
    try:
        for name, rows in pending.items():
            with tempfile.NamedTemporaryFile(mode='w', encoding='utf-8', dir=OUT, delete=False, suffix='.new') as f:
                staged[name] = f.name
                f.write(serialize(rows))
        for name in staged:
            target = os.path.join(OUT, name + '.json')
            if os.path.exists(target):
                with open(target, 'rb') as src, tempfile.NamedTemporaryFile(dir=OUT, delete=False, suffix='.old') as dst:
                    dst.write(src.read())
                    saved[name] = dst.name
        for name, path in staged.items():
            os.replace(path, os.path.join(OUT, name + '.json'))
            swapped.append(name)
    except OSError as e:
        for name in swapped:
            try:
                if name in saved:
                    os.replace(saved.pop(name), os.path.join(OUT, name + '.json'))
                else:
                    os.unlink(os.path.join(OUT, name + '.json'))
            except OSError:
                print(f'Could not restore web/data/{name}.json; recover it from git.', file=sys.stderr)
        print(f'Writing failed ({e}); no snapshots were changed.', file=sys.stderr)
        return 1
    finally:
        for path in list(staged.values()) + list(saved.values()):
            if os.path.exists(path):
                os.unlink(path)
    for name in swapped:
        print('wrote web/data/%s.json (%d rows)' % (name, len(pending[name]) - 1))
    return 0

if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
