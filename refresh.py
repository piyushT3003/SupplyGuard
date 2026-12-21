"""Refresh the bundled JD replay. All checks run on a staged build first."""
from pathlib import Path
import argparse
import json
import shutil
import subprocess
import tempfile
import time
import urllib.request
import logging

import duckdb
import build
import pipeline

ROOT = build.HERE
BASE = 'https://huggingface.co/datasets/a6687543/MSOM_Data_Driven_Challenge_2020/resolve/cbad25bd35202e98e6ae7fc23de4913695c28927/'


def get_inputs(folder):
    for key in ('click','user','network','inventory','sku'):
        dest = build.data_file(folder,key)
        if dest.exists():
            continue
        with tempfile.TemporaryDirectory(dir=folder) as wd:
            temp = Path(wd)/dest.name
            with urllib.request.urlopen(BASE+dest.name,timeout=180) as r, temp.open("wb") as f:
                shutil.copyfileobj(r, f)
            with temp.open("rb") as f:
                header = f.readline(2048)
                if b',' not in header or b'<' in header or not f.read(1):
                    raise ValueError("Unexpected data format for "+key)
            temp.replace(dest)


def refresh(folder, download=False, full=False):
    if download:
        build.fetch_missing(folder)
        if full:
            get_inputs(folder)
    with tempfile.TemporaryDirectory(dir=ROOT) as td:
        work = Path(td)
        for name in ('src','tests'):
            shutil.copytree(ROOT/name,work/name,ignore=shutil.ignore_patterns('__pycache__'))
        shutil.copyfile(ROOT/'bundle.cjs',work/'bundle.cjs')
        replay = work/'src/replay.json'
        if full:
            build.build(folder,replay)
        else:
            report = json.loads(replay.read_text(encoding='utf8'))
            with duckdb.connect(config={'threads':4,'memory_limit':'1200MB'}) as db:
                report['delivery'] = build.delivery(db,folder)
                if 'missing' in report['delivery']:
                    raise FileNotFoundError("Missing order or delivery CSV. Run with --download.")
                report['sales'] = pipeline.sales(db,report)
            replay.write_text(json.dumps(report,allow_nan=False,separators=(',',':')),encoding='utf8')
        snapshot = json.loads(replay.read_text(encoding="utf8"))
        if snapshot['totals']['total']!=20214001 or len(snapshot['alerts'])!=108:
            raise ValueError("Unexpected March cohort. Review before publishing.")
        if 'missing' in snapshot['delivery'] and 'missing' not in json.loads((ROOT/'src/replay.json').read_text(encoding='utf8'))['delivery']:
            raise ValueError("Will not replace existing delivery coverage with missing data.")
        subprocess.run(['node','bundle.cjs'],cwd=work,check=True)
        subprocess.run(['node','--test','tests/app.test.cjs'],cwd=work,check=True)
        (ROOT/'dist').mkdir(exist_ok=True)
        replay.replace(ROOT/'src/replay.json')
        (work/'dist/index.html').replace(ROOT/'dist/index.html')
        print("Published dist/index.html. Restart any running API to load the new snapshot.")


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--data',type=Path,default=ROOT/'data')
    parser.add_argument('--download',action='store_true',help="Fetch missing CSVs")
    parser.add_argument('--full',action='store_true',help="Rebuild demand and inventory too")
    parser.add_argument('--every-hours',type=int,default=0)
    args=parser.parse_args()
    if args.every_hours<0:parser.error("Specify a positive interval or zero for one run")
    while True:
        try:
            refresh(args.data,args.download,args.full)
        except Exception:
            if not args.every_hours:raise
            logging.exception("Refresh failed. Will retry on schedule.")
        if not args.every_hours:break
        time.sleep(3600*args.every_hours)
