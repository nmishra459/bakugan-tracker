#!/usr/bin/env python3
"""Extract reviewable physical-game candidates from the archived wiki. Never mutate inventory."""
import argparse, collections, csv, json, re, unicodedata, zipfile
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
ATTRS = 'Pyrus Aquos Subterra Haos Darkus Ventus Clear'.split()
ATTR = re.compile(r'\b('+'|'.join(ATTRS)+r')\b', re.I)
UNIT = r'(?:G\s*[- ]?\s*Power(?:s)?|Gs?|Gポイント|Gパワー)'
NUM = r'\d{2,5}'
LIST = NUM+r'(?:\s*(?:[,/+&、と]|\band\b|\bor\b)\s*'+NUM+r')*'
POWER = re.compile(r'(?<![\w.])('+LIST+r')\s*'+UNIT+r'(?![A-Za-z])',re.I)
PREFIX = re.compile(r'(?:G\s*[- ]?\s*Power\s*(?:variations?\s*)?(?:of|is|are|:|=)|パワーレベルは)\s*('+LIST+r')',re.I)

def norm(s):
    return re.sub(r'\s+',' ',s.replace('_',' ')).strip().casefold()

def clean(s):
    s=unicodedata.normalize('NFKC',s)
    s=re.sub(r'\bpryus\b','Pyrus',s,flags=re.I)
    s=re.sub(r',\s*(and|or)\s+',r' \1 ',s,flags=re.I)
    s=re.sub(r'<!--.*?-->|<ref\b[^>]*?/>|<ref\b[^>]*>.*?</ref>','',s,flags=re.S|re.I)
    s=re.sub(r'\[\[(?:File|Image):[^\]]*\]\]','',s,flags=re.I)
    s=re.sub(r'\[\[([^\[\]]+)\]\]',lambda m:m.group(1).split('|')[-1],s)
    s=re.sub(r'<[^>]*>',' ',s)
    return re.sub(r"'{2,5}",'',s)

def sections(raw):
    hs=list(re.finditer(r'^==\s*([^=\n]+?)\s*==\s*$',raw,re.M))
    for i,h in enumerate(hs):
        k=h.group(1).strip().lower()
        if k in {'physical game','game','official description'}:
            yield k,raw[h.end():hs[i+1].start() if i+1<len(hs) else len(raw)]

def values(s):
    return [int(n) for n in re.findall(NUM,s)]

def extract(r):
    out=[]
    def add(kind,attr,nums,source,**kw):
        if not nums:return
        record={'kind':kind,'attribute':attr,'values':nums,'section':source,**kw}
        if record not in out:out.append(record)
    for sec,raw in sections(r['article_wikitext']):
        raw=re.sub(r'<!--.*?-->|<ref\b[^>]*?/>|<ref\b[^>]*>.*?</ref>','',raw,flags=re.S|re.I)
        for t in re.finditer(r'\{\{GBase\b(.*?)\}\}',raw,re.I|re.S):
            fields=list(re.finditer(r'\|\s*('+ '|'.join(ATTRS)+r')\s*=',t.group(1),re.I))
            for i,f in enumerate(fields):
                body=clean(t.group(1)[f.end():fields[i+1].start() if i+1<len(fields) else len(t.group(1))])
                for piece in re.split(r',\s*(?![^()]*\))',body):
                    for m in POWER.finditer(piece):
                        add('gbase',f.group(1).title(),values(m.group(1)),sec,qualifier=piece[m.end():].strip()[:160],notation=m.group(1))
        raw=re.sub(r'\{\{GBase\b.*?\}\}','',raw,flags=re.I|re.S)
        for table in re.findall(r'\{\|.*?\|\}',raw,re.S):
            blocks=re.split(r'^\s*\|-\s*$',table,flags=re.M)
            headers=[clean(h).strip().lower() for h in re.findall(r'^!([^\n]*)',blocks[0]+('\n'+blocks[1] if len(blocks)>1 else ''),re.M)]
            cols=[i for i,h in enumerate(headers) if re.search(r'\bg\s*power',h)]
            if len(cols)!=1:continue
            col=cols[0]
            for block in blocks[1:]:
                cells=[clean(x).strip() for x in re.findall(r'^\|(?![-+}])([^\n]*)',block,re.M)]
                if len(cells)!=len(headers):continue
                cell=cells[col]
                if re.fullmatch(r'\s*'+LIST+r'\s*',cell,re.I):
                    add('variation-table',None,values(cell),sec,product=cells[1] if len(cells)>1 else '',release=cells[col-1] if col else '',notation=cell)
        raw=re.sub(r'\{\|.*?\|\}','',raw,flags=re.S)
        allowed=True
        for line in raw.splitlines():
            if re.match(r'^={3,}',line.strip()):
                allowed=not bool(re.search(r'card|pentagon|ability|anime|video game|stats',line,re.I));continue
            if not allowed:continue
            line=clean(line).strip()
            if not line:continue
            if sec=='official description':
                for m in PREFIX.finditer(line):add('official-description',None,values(m.group(1)),sec,notation=m.group(1))
                continue
            for sentence in re.split(r'(?<=[.!?])\s+',line):
                attrs=list(ATTR.finditer(sentence)); segments=[]
                if attrs:
                    if attrs[0].start()>0:segments.append((None,sentence[:attrs[0].start()]))
                    for i,a in enumerate(attrs):segments.append((a.group(1).title(),sentence[a.end():attrs[i+1].start() if i+1<len(attrs) else len(sentence)]))
                else:segments=[(None,sentence)]
                if len(attrs)>1 and all(not POWER.search(seg) and not PREFIX.search(seg) for _,seg in segments[:-1]) and re.search(r'\b(and|or)\b',sentence[:attrs[-1].start()],re.I):
                    segments=[(None,sentence)]
                for a,seg in segments:
                    if a is None and len(attrs)==1 and re.search(r'only (?:available|avalable) in',sentence,re.I):a=attrs[0].group(1).title()
                    for m in list(POWER.finditer(seg))+list(PREFIX.finditer(seg)):
                        notation=m.group(1); k='prose'
                        if '+' in notation:k='additive-marking'
                        elif '/' in notation:k='slash-marking'
                        elif re.search(r'\b(top|bottom|upper|lower)\b',seg,re.I):k='component-marking'
                        add(k,a,values(notation),sec,notation=notation,qualifier=seg.strip()[:180])
    return out

def main():
    p=argparse.ArgumentParser()
    p.add_argument('source')
    p.add_argument('--output-dir',default='reference-output')
    args=p.parse_args()
    src=Path(args.source)
    d=json.loads(zipfile.ZipFile(src).read('wiki-export.json') if src.suffix=='.zip' else src.read_bytes())
    supplemental=json.loads((ROOT/'research/g-power-evidence.json').read_text())
    records=[]
    for r in d['records']:
        records.append({'inventory_name':r['inventory_name'],'article':r['title'],'revision':r['revision'],'timestamp':r['timestamp'],'redirect':r['redirect'],'source':'https://bakugan.fandom.com/wiki/'+r['title'].replace(' ','_'),'evidence':extract(r)})
    byname=collections.defaultdict(list)
    for r in records:byname[norm(r['inventory_name'])].append(r)
    bysupp=collections.defaultdict(list)
    for r in supplemental['records']:bysupp[norm(r['inventory_name'])].append(r)
    gaps=[]
    for name in d['requested_titles']:
        rs=byname[norm(name)];ev=[x for r in rs for x in r['evidence']]
        if ev:status='attribute candidates' if any(x['attribute'] for x in ev) else 'unassigned candidates'
        elif any(r['redirect'] for r in rs):status='redirect target needed'
        elif not rs:status='article not matched'
        else:status='no explicit power extracted'
        gaps.append({'inventory_name':name,'status':status,'articles':'; '.join(r['article'] for r in rs),'suggested_alias':supplemental['aliases'].get(name,''),'evidence_count':len(ev),'supplemental_records':len(bysupp[norm(name)])})
    summary=dict(collections.Counter(x['status'] for x in gaps))
    out=Path(args.output_dir);out.mkdir(parents=True,exist_ok=True)
    catalog={'format':'g-power-reference-draft-v1','source':d['source'],'archive_date':d['archive_date'],'license':d['license'],'warning':'Unreviewed candidates, not verified owned-piece values. Attribute, treatment, generation and mechanics require validation. No autofill.','summary':summary,'records':records,'supplemental_research':supplemental['records']}
    (out/'g-power-reference-draft.json').write_text(json.dumps(catalog,ensure_ascii=False,indent=2)+'\n')
    def write_csv(name,rows):
        if not rows:return
        with (out/name).open('w',newline='',encoding='utf-8-sig') as f:
            w=csv.DictWriter(f,fieldnames=list(rows[0]));w.writeheader();w.writerows(rows)
    write_csv('g-power-reference-gaps.csv',gaps)
    # An exact inventory-row audit. Candidate presence is not a release match.
    report=[]
    for tab in ('b1','priced','bakutech','support'):
        rows=json.loads((ROOT/'web/data'/(tab+'.json')).read_text())['values'][1:]
        for row in rows:
            name=row[1];a=row[4] if tab=='support' else row[2]
            treatment=row[5] if tab=='support' else row[3]
            ev=[e for r in byname[norm(name)] for e in r['evidence']]
            sup=[s for s in bysupp[norm(name)] if s['tab']==tab]
            same=[e for e in ev if e['attribute']==a]
            modern=[s for s in sup if s['attribute']==a]
            if tab=='support' and row[2]=='Trap':status='trap: separate attribute mechanic'
            elif same or modern:status='attribute evidence; release review required'
            elif ev or sup:status='mold evidence only; no matching attribute'
            else:status='no extracted power evidence'
            report.append({'collection':tab,'id':row[0],'name':name,'attribute':a,'treatment':treatment,'status':status,'archive_attribute_records':len(same),'supplemental_attribute_records':len(modern)})
    write_csv('inventory-g-power-review.csv',report)
    print(json.dumps({'requested':len(gaps),'evidence_records':sum(len(r['evidence']) for r in records),'summary':summary,'inventory_review':dict(collections.Counter(r['status'] for r in report))},indent=2))
if __name__=='__main__':main()
