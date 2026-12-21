import sqlite3
from pathlib import Path
import tempfile
import unittest
import duckdb
import build

HERE = Path(__file__).resolve().parent
SMOKE = (HERE/'smoke.sql').read_text(encoding='utf8')


class SupplyGuardTests(unittest.TestCase):
    def test_reference(self):
        db=sqlite3.connect(':memory:')
        before,after=SMOKE.split('WITH expected')
        db.executescript(before)
        self.assertEqual(db.execute('WITH expected'+after).fetchone(),('PASS',))
        db.close()

    def test_actual_duckdb_import(self):
        with tempfile.TemporaryDirectory(dir=HERE) as tmp, duckdb.connect() as db:
            path=Path(tmp)
            orders=build.data_file(path,'order')
            packages=build.data_file(path,'delivery')
            self.assertEqual(len(build.delivery(db,path)['missing']),2)
            orders.write_text('order_ID,order_date,promise,quantity,final_unit_price\n'
                'A,2018-03-01,2,2,40\nA,2018-03-01,2,1,20\nB,2018-03-01,2,1,30\n'
                'C,2018-03-01,2,1,70\nD,2018-03-01,1,1,50\nE,2018-03-01,2,1,60\n'
                'F,2018-03-01,2,1,30\nF,2018-03-01,3,1,30\nG,2018-03-01,-,1,60\n'
                'H,2018-03-01,2,1,1\nI,2018-03-01,2,1,2\nJ,2018-03-01,1.5,1,1\n')
            self.assertEqual(build.delivery(db,path)['missing'],[packages.name])
            packages.write_text('order_ID,package_ID,arr_time\nA,A1,2018-03-03\nA,A2,2018-03-04\n'
                'B,B1,2018-03-03 23:59:59\nD,D1,2018-03-02\nE,E1,2018-03-03\nE,E2,\n'
                'H,H1,2018-03-04\nH,H1,2018-03-04\nI,I1,2018-02-25\n')
            r=build.delivery(db,path)
            self.assertEqual((r['orders'],r['late'],r['on_time'],r['unknown'],r['special'],r['invalid']),(10,1,1,4,1,3))
            self.assertEqual(r['late_value'],100)
            self.assertEqual(r['examples'][0]['days_late'],1)

    def test_sparse_week(self):
        with duckdb.connect() as db:
            db.execute("create table profiles as select 'u' user_ID from range(2)")
            db.execute("""create table clicks as select 'u' user_ID, 'abc' sku_ID, 'app' channel,
                case when i<70 then '2018-03-01' when i<190 then '2018-03-08'
                else '2018-03-09' end request_time from range(1000) t(i)""")
            db.execute((build.HERE/'demand.sql').read_text(encoding='utf8'))
            self.assertEqual(db.execute("select baseline,n,matched from features where dt='2018-03-08'").fetchone(),
                             (10,120,120))

    def test_built_replay(self):
        import json
        output=build.HERE/'dist'/'index.html'
        d=json.loads(output.read_text(encoding='utf8').split('const data=')[1].split(';\n')[0])
        self.assertEqual(sum(r['n'] for r in d['trend']),d['totals']['total'])
        self.assertEqual(d['totals']['total'],20214001)
        self.assertEqual(len(d['alerts']),108)
        for a in d['alerts']:
            day=a['day']
            self.assertTrue(22<=day<=31)
            h=d['history'][a['sku']]
            self.assertEqual(a['n'],h[day-1])
            self.assertAlmostEqual(a['baseline'],sum(h[day-8:day-1])/7)
            self.assertAlmostEqual(a['lift'],sum(a[k]-a['b_'+k] for k in ['app','mobile','wechat','pc','others']))
            self.assertTrue(a['ratio']>=2 and a['lift']>=100 and a['rank']>=99)

if __name__=='__main__':
    unittest.main()
