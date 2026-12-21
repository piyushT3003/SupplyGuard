"""Daily evidence, outcome evaluation and time-respecting one-step forecasts."""
import csv, json, math, statistics as stats
from pathlib import Path
from collections import Counter,defaultdict
from datetime import date
ROOT=Path(__file__).parent

MODELS=['Last day','7-day mean','Weekly lag','Weighted 3-day','Drift (7-day)','Drift (3-day)',
        'Weekly lag, level-adjusted','Weekly lag, last-week ratio']

def forecasts(a):
    """One-step forecasts from history a. Models that need more history fall back to the last day."""
    last=a[-1]
    drift7=last+(last-a[-8])/7 if len(a)>=8 else last
    drift3=last+(last-a[-4])/3 if len(a)>=4 else last
    level=a[-7]*stats.mean(a[-7:])/stats.mean(a[-14:-7]) if len(a)>=14 else last
    ratio=a[-7]*last/a[-8] if len(a)>=8 else last
    return [last,stats.mean(a[-7:]),a[-7],.6*last+.3*a[-2]+.1*a[-3],drift7,drift3,level,ratio]

def predictions(y):
    """Pick the method on March 8-21 only, then score every method on March 22-31."""
    n=len(MODELS)
    def errors(i,k):
        return [abs(y[j]-forecasts(y[:j])[k]) for j in range(7,i)]
    def score(k):
        e=errors(31,k)[14:]
        base=errors(31,0)[14:]
        return dict(mae=round(stats.mean(e),2),wape=sum(e)/sum(y[21:]),beats=sum(a<b for a,b in zip(e,base)))
    best=min(range(n),key=lambda k:sum(errors(21,k)))
    run=[]
    for i in range(21,32):
        center=forecasts(y[:i])[best]
        e=sorted(errors(i,best))
        radius=e[min(len(e)-1,math.ceil(.9*(len(e)+1))-1)]
        run.append(dict(target=i+1,actual=y[i] if i<len(y) else None,estimate=round(center),
                        lower=max(0,math.floor(center-radius)),upper=math.ceil(center+radius)))
    return dict(models=[dict(name=name,**score(i)) for i,name in enumerate(MODELS)],
                winner=best,points=run,coverage=sum(p['lower']<=p['actual']<=p['upper'] for p in run[:-1])/10)

def evaluate(db,candidates):
    future={(r[0],r[1]-1):r[2] for r in db.execute("select sku,day(dt),n from series where dt>='2018-03-23'").fetchall()}
    valid=[c for c in candidates if c['day']<31]
    # Outcome proxy only, never a scoring feature.
    def counts(rank):
        tp=fp=fn=tn=0
        for c in valid:
            actual=future[c['sku'],c['day']]>=2*c['baseline']
            keep=c['rank']>=rank
            if actual and keep:tp+=1
            elif actual:fn+=1
            elif keep:fp+=1
            else:tn+=1
        return [tp,fp,fn,tn]
    return dict(eligible=db.execute("select count(*) from features where dt>='2018-03-22'").fetchone()[0],
                candidates=len(candidates),candidateProducts=len(set(c['sku'] for c in candidates)),
                scored=len(valid),matrix=counts(99),ruleMatrix=counts(0))

def evidence(folder,report):
    files=[folder/f'JD_{name}_data.csv' for name in ['sku','network','inventory']]
    if not any(p.is_file() for p in files):
        base=json.loads((ROOT/'src'/'evidence.json').read_text())
        if set(base['catalog'])!=set(report['history']):
            raise ValueError('The SKUs changed. Supply all three enrichment CSVs.')
        return base
    if not all(p.is_file() for p in files):
        raise ValueError('Provide sku, network and inventory together for a full refresh.')
    def rows(p):
        with p.open(encoding='utf-8-sig',newline='') as f:
            for row in csv.DictReader(f): yield {k.strip().lower():v.strip() for k,v in row.items()}
    sku,network,stock=files
    ids=set(report['history'])
    catalog={}
    count=0
    for r in rows(sku):
        count+=1
        if r['sku_id'] in ids:
            catalog[r['sku_id']]={'type':r['type'],'brand':r['brand_id']}
    pairs=[[int(r['region_id']),int(r['dc_id'])] for r in rows(network)]
    dcs={p[1] for p in pairs}
    if len(pairs)!=len(dcs) or ids!=set(catalog): raise ValueError('Network or catalog mismatch')
    days=Counter()
    inventory=defaultdict(lambda:defaultdict(list))
    for r in rows(stock):
        dt=date.fromisoformat(r['date'])
        dc=int(r['dc_id'])
        if (dt.year,dt.month)!=(2018,3) or dc not in dcs: raise ValueError('Invalid date or unknown warehouse')
        days[dt.day]+=1
        item=r['sku_id']
        if item in ids and dc not in inventory[item][dt.day]:inventory[item][dt.day].append(dc)
    if len(days)!=31:raise ValueError('Incomplete inventory month')
    return dict(network=pairs,inventory=inventory,inventoryRows=sum(days.values()),inventoryDaily=days,catalog=catalog,catalogRows=count)

def sales(db,report):
    if 'missing' in report['delivery']:return {}
    # Aggregate order lines once per SKU/order and attach one delivery outcome.
    db.execute("""create temp table lines_by_sku as select order_id,sku_id as sku,
        sum(try_cast(quantity as integer)) units,
        sum(try_cast(quantity as integer)*try_cast(final_unit_price as double)) as gross
        from orders group by 1,2""")
    results={}
    for sku,day,n,qty,amount,late,latevalue in db.execute("""select sku, day(placed), count(*),sum(units),sum(gross),
       countif(status='late'),sum(gross) filter(where status='late')
       from lines_by_sku join sla using(order_id)
       where placed between date '2018-03-01' and date '2018-03-31' group by 1,2""").fetchall():
        if sku in report['history']:
            results[f'{day}-{sku}']=dict(orders=n,units=qty,value=round(amount or 0,2),late=late,lateValue=round(latevalue or 0,2))
    return results
