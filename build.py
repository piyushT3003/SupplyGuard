"""Refresh the historical replay data. Use node bundle.cjs to package the site."""
from pathlib import Path
import argparse
import hashlib
import tempfile
import urllib.request
import shutil
import json
import pipeline
import duckdb
import numpy as np
from sklearn.ensemble import IsolationForest

HERE = Path(__file__).resolve().parent
HASHES = {
    'delivery': 'a21d711b4a718429dd5b9f5fc654958cba751107208f025c9bc733ecbbb1fe65',
    'order': 'ed7749ce2b6bd38afc872c020711baf315531860221e7a7c572e5bbfb9dfdccc',
}


def fetch_missing(folder):
    base = 'https://huggingface.co/datasets/a6687543/MSOM_Data_Driven_Challenge_2020/resolve/main/'
    folder.mkdir(exist_ok=True,parents=True)
    for key, expected in HASHES.items():
        path = data_file(folder,key)
        if path.exists():
            continue
        print('Downloading', path.name)
        with tempfile.TemporaryDirectory(dir=folder) as tmp:
            partial = Path(tmp)/path.name
            with urllib.request.urlopen(base+path.name,timeout=60) as response, partial.open('wb') as out:
                shutil.copyfileobj(response,out)
            if hashlib.sha256(partial.read_bytes()).hexdigest()!=expected:
                raise ValueError(f'Checksum mismatch on {path.name}. Verify the source version.')
            if not path.exists():
                partial.rename(path)


def rows(db, query):
    result = db.execute(query)
    return [dict(zip([col[0] for col in result.description], row)) for row in result.fetchall()]


def data_file(folder, key):
    return folder / f'JD_{key}_data.csv'


def attach(db, folder, key, name):
    path = data_file(folder, key)
    if not path.is_file():
        raise FileNotFoundError(f'Missing {path}. See README.md for the MSOM source.')
    db.read_csv(str(path), header=True, all_varchar=True).create_view(name)


def delivery(db, folder):
    missing = [data_file(folder, k).name for k in ['order', 'delivery'] if not data_file(folder, k).exists()]
    if missing:
        return dict(missing=missing)
    attach(db, folder, 'order', 'orders')
    attach(db, folder, 'delivery', 'deliveries')
    for table in ('orders', 'deliveries'):
        if db.execute(f"select count(*) from {table} where nullif(trim(order_ID),'') is null").fetchone()[0]:
            raise ValueError(f'Blank order IDs in {table}. Fix the source before measuring delivery.')
    db.execute((HERE/'delivery.sql').read_text(encoding='utf8'))
    summary = rows(db, """select count(*) as orders,countif(status='late') as late,
       countif(status='on_time') as on_time,countif(status='unknown_completion') as unknown,
       countif(status='excluded_special_promise') as special,
       countif(status='invalid_promise_or_date') as invalid,
       round(sum(order_value) filter(status='late'),2)::double as late_value,
       countif(status='late' and order_value is null) as unpriced from sla""")[0]
    summary['examples'] = rows(db, """select 'Example ' || row_number() over(order by days_late desc, order_ID) as id, due::varchar as due,
       completed::varchar as completed, days_late, packages from sla
       where status='late' order by days_late desc, order_ID limit 20""")
    return summary


def demand(db, folder):
    attach(db, folder, 'click', 'clicks')
    attach(db, folder, 'user', 'profiles')
    db.execute((HERE/'demand.sql').read_text(encoding='utf8'))
    totals = rows(db, """select sum(n) as total,sum(matched) as matched,sum(anonymous) as anonymous,
                        count(distinct sku) as products from series""")[0]
    totals['raw'] = db.execute('select sum(n) from daily').fetchone()[0]
    totals['profiles'] = db.execute('select count(distinct user_ID) from profiles').fetchone()[0]
    trend = rows(db, """select day(dt) as day,sum(n) as n,sum(matched) as matched,sum(anonymous) as anon,
                     countif(n>0) as active from series group by dt order by dt""")
    if len(trend)!=31 or any(d['n']==0 for d in trend):
        raise ValueError('Expected full March 2018 coverage. Check click file for missing dates.')
    # Freeze training on Mar 8-21. March 22-31 never participates in fitting or calibration.
    cols = 'ln(1+n), ln(1+baseline), ln(ratio), asinh(surprise), anonymous/n'
    train = np.asarray(db.execute(f"""select {cols} from features where dt<'2018-03-22'
                                       order by dt,sku""").fetchall())
    if len(train)<256:
        raise ValueError('Insufficient eligible training data for this historical replay.')
    detector = IsolationForest(n_estimators=120, random_state=42, n_jobs=1).fit(train)
    reference = np.sort(-detector.score_samples(train))
    # Score eligible increases. A minimum absolute increase stops tiny spikes flooding the queue.
    queue = rows(db, """select day(dt) as day,sku,n,baseline,lift,ratio,surprise,anonymous,matched,
                b_anonymous,app,wechat,mobile,pc,others,b_app,b_wechat,b_mobile,b_pc,b_others
                from features where dt>='2018-03-22' and ratio>=2 and lift>=100
                order by dt, lift desc, sku""")
    if queue:
        if any(not r['sku'].isalnum() for r in queue):
            raise ValueError('Unexpected product ID format. Expected alphanumeric JD identifiers.')
        x = np.array([[np.log1p(r['n']), np.log1p(r['baseline']), np.log(r['ratio']),
                       np.arcsinh(r['surprise']),r['anonymous']/r['n']] for r in queue])
        percentiles = np.searchsorted(reference,-detector.score_samples(x))*100/len(reference)
        for item, pct in zip(queue, percentiles):
            item['rank'] = float(pct)
    alerts = [r for r in queue if r['rank']>=99]
    wanted = {a['sku'] for a in alerts}
    histories = {s:h for s,h in db.execute("select sku,list(n order by dt) from series group by sku").fetchall()
                 if s in wanted}
    return dict(totals=totals,trend=trend,train=len(train),alerts=alerts,history=histories,
                metrics=pipeline.evaluate(db,queue),forecast=pipeline.predictions([r['n'] for r in trend]))


def build(folder, output):
    with duckdb.connect(config={'threads':4,'memory_limit':'1200MB'}) as db:
        db.execute('set enable_progress_bar=false')
        report = demand(db,folder)
        report['delivery'] = delivery(db,folder)
        report['sales']=pipeline.sales(db,report)
        report['evidence']=pipeline.evidence(folder,report)
    text = json.dumps(report,separators=(',',':'),allow_nan=False).replace('<', r'\u003c')
    output.parent.mkdir(exist_ok=True,parents=True)
    tmp=output.with_suffix('.json.tmp')
    tmp.write_text(text,encoding='utf8')
    tmp.replace(output)
    print(report['totals'], 'training rows',report['train'], 'alerts',len(report['alerts']))
    print('Delivery:', {k:v for k,v in report['delivery'].items() if k!='examples'})
    print(output.resolve())


if __name__=='__main__':
    parser = argparse.ArgumentParser()
    default = HERE/'data' if data_file(HERE/'data','click').exists() else Path.home()/'Downloads'
    parser.add_argument('--data', type=Path, default=default)
    parser.add_argument('--with-delivery',action='store_true',help='Download missing order and delivery files before building.')
    parser.add_argument('--out',type=Path,default=HERE/'src'/'replay.json')
    args=parser.parse_args()
    if args.with_delivery:
        fetch_missing(args.data)
    build(args.data, args.out)
