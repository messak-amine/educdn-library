import argparse, csv, time, uuid, statistics
from datetime import datetime
from http.client import HTTPException
from pathlib import Path
from urllib.request import urlopen, Request
from urllib.error import HTTPError, URLError

p=argparse.ArgumentParser()
p.add_argument('--pairs',type=int,default=10)
p.add_argument('--base',default='http://136.82.202.219')
p.add_argument('--output', type=Path, help='Nouveau fichier CSV à créer')
a=p.parse_args()
if not 1 <= a.pairs <= 50: p.error('pairs: 1 à 50')
a.base = a.base.rstrip('/')
out = a.output or Path(__file__).with_name(datetime.now().strftime('results-%Y%m%d-%H%M%S-%f.csv'))
if out.exists():
    p.error(f'Le fichier {out} existe déjà. Choisissez un autre nom avec --output.')
path='/supports/Big%20Data/Cours/Introduction%20au%20Big%20Data.pdf'
rows=[]
def test(label,url):
    start=time.perf_counter(); status=0; age=None; size=0; headers_ms=None
    cache = 'N/A'
    try:
        try: r=urlopen(Request(url),timeout=15)
        except HTTPError as e: r=e
        with r:
            headers_ms=round((time.perf_counter()-start)*1000,2)
            status=r.status; age=r.headers.get('Age'); size=len(r.read())
    except (URLError, OSError, HTTPException) as e:
        print('Erreur :', e)
    else:
        # Convention du rapport initial. Age seul ne confirme pas un HIT ou un MISS.
        if label.startswith('CDN') and status == 200:
            if age is None:
                cache = 'MISS probable'
            elif age.isascii() and age.strip().isdecimal():
                cache = 'HIT probable'
    total=round((time.perf_counter()-start)*1000,2)
    row=dict(test=label,http=status,age=age,cache=cache,headers_ms=headers_ms,total_ms=total,bytes=size,url=url)
    rows.append(row); print(row)
    return row

test('Catalogue',a.base+'/index.html')
for i in range(a.pairs):
    url=a.base+path+'?demo='+uuid.uuid4().hex
    test('CDN premier',url); test('CDN second',url); time.sleep(.3)
test('Bucket direct','https://storage.googleapis.com/bibliocloud-cours-prive'+path)
test('Objet inexistant',a.base+'/supports/inexistant-'+uuid.uuid4().hex+'.pdf')
with out.open('x',newline='',encoding='utf-8') as f:
    w=csv.DictWriter(f,fieldnames=list(rows[0])); w.writeheader(); w.writerows(rows)
for kind in ('HIT probable','MISS probable'):
    vals=[r['total_ms'] for r in rows if r['cache']==kind]
    if vals: print(kind, 'n=',len(vals),'moyenne ms=',round(statistics.mean(vals),2),'mediane ms=',round(statistics.median(vals),2))
cdn = [r for r in rows if r['cache'] != 'N/A']
if cdn:
    rate = 100 * sum(r['cache'] == 'HIT probable' for r in cdn) / len(cdn)
    print('Taux de HIT estimé sur', len(cdn), 'réponses classées :', round(rate, 2), '%')
print('CSV:',out)
