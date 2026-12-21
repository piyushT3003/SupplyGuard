import os,json,tempfile,unittest
from pathlib import Path
from unittest.mock import patch
import httpx
from fastapi.testclient import TestClient
import duckdb
import agent, server, pipeline, build

CASE='25-f52ec33325'
DATA=json.loads((build.HERE/'src/replay.json').read_text(encoding='utf8'))


class Analytics(unittest.TestCase):
    def test_no_future_leak(self):
        y=[r['n'] for r in DATA['trend']]
        original=pipeline.predictions(y)
        for i in range(21,31):
            other=pipeline.predictions(y[:i]+[123456]*(31-i))
            self.assertEqual(other['winner'],original['winner'])
            for k in ('lower','estimate','upper'):
                self.assertEqual(other['points'][i-21][k],original['points'][i-21][k])
        self.assertEqual(sum(DATA['metrics']['matrix']),DATA['metrics']['scored'])

    def test_joins(self):
        e=DATA['evidence']
        self.assertEqual(set(e['catalog']),set(DATA['history']))
        self.assertEqual(len(e['inventory']),38)
        self.assertEqual(sum(e['inventoryDaily'].values()),136079)
        dcs={dc for _,dc in e['network']}
        self.assertEqual(len(dcs),56)
        for sku,days in e['inventory'].items():
            self.assertEqual(e['catalog'][sku]['type'],'1')
            for day,stock in days.items():
                self.assertEqual(len(set(stock)),len(stock))
                self.assertTrue(set(stock)<=dcs)

    def test_order_lines_and_packages(self):
        with tempfile.TemporaryDirectory(dir=build.HERE) as folder,duckdb.connect() as db:
            p=Path(folder)
            (p/'JD_order_data.csv').write_text("order_ID,sku_ID,order_date,promise,quantity,final_unit_price\nA,X,2018-03-25,2,3,100\nA,X,2018-03-25,2,1,25\nA,Y,2018-03-25,2,2,50\n")
            (p/'JD_delivery_data.csv').write_text("order_ID,package_ID,arr_time\nA,J,2018-03-26\nA,K,2018-03-28\n")
            delivery=build.delivery(db,p)
            r=pipeline.sales(db,{'delivery':delivery,'history':{'X':[]}})
            self.assertEqual(r['25-X'],dict(orders=1,late=1,units=4,value=325,lateValue=325))
            self.assertEqual(delivery['late_value'],425)
            self.assertNotEqual(delivery['examples'][0]['id'],'A')


# Optional in-memory scheduler for CI runners without loopback sockets.
options={}
if os.getenv('SG_SOCKETLESS_TESTS')=='1':
    import asyncio,time
    class Poll:
        def select(self,timeout=None):
            time.sleep(.001 if timeout else 0)
            return []
        def close(self): pass
    class MemoryLoop(asyncio.SelectorEventLoop):
        def __init__(self): super().__init__(selector=Poll())
        def _make_self_pipe(self): pass
        def _close_self_pipe(self): pass
        def _write_to_self(self): pass
    options={'loop_factory':MemoryLoop}


class Server(unittest.TestCase):
    def setUp(self):
        tmp=tempfile.TemporaryDirectory(dir=build.HERE)
        self.addCleanup(tmp.cleanup)
        self.auth=('analyst','example-only-for-tests')
        env=patch.dict(os.environ,{'SUPPLYGUARD_PASSWORD':self.auth[1],'SG_DB':str(Path(tmp.name)/'state.db'),'SG_ENABLE_AI':'0'})
        env.start()
        self.addCleanup(env.stop)
        server.recent.clear()
        self.client=self.enterContext(TestClient(server.app,backend_options=options))
        self.client.auth=self.auth

    def test_auth_and_permissions(self):
        c=self.client
        self.assertEqual(c.get('/healthz',auth=None).status_code,200)
        self.assertEqual(c.get('/api/state',auth=None).status_code,401)
        self.assertEqual(c.get('/',auth=('analyst','no')).status_code,401)
        self.assertNotIn('/*SERVER*/false',c.get('/').text)
        self.assertEqual(c.post('/api/review',json={'id':CASE},headers={'Origin':'https://invalid.example'}).status_code,403)
        self.assertEqual(c.post('/api/investigate',json={'id':'missing'}).status_code,404)
        self.assertEqual(c.post('/api/investigate',json={'id':CASE,'sql':'arbitrary'}).status_code,422)
        self.assertEqual(c.post('/api/events',json={'kind':'Approved','id':CASE,'extra':'invalid'}).status_code,422)

    def test_persistence(self):
        c=self.client
        review=dict(id=CASE,note='Confirm inventory',done=True,label='Useful')
        self.assertEqual(c.post('/api/review',json=review).status_code,200)
        row=dict(id=CASE,status='Approved',plan='Wait for supply',net=0,at='2026-12-14T10:00:00Z',inputs={'units':1})
        for kind,payload in [('Approved',row),('Follow-up',{'at':row['at'],'outcome':'Confirmed'})]:
            self.assertEqual(c.post('/api/events',json=dict(kind=kind,id=CASE,extra=json.dumps(payload))).status_code,200)
        saved=c.get('/api/state').json()
        self.assertTrue(saved['reviews'][CASE]['done'])
        self.assertEqual(saved['decisions'][0]['outcome'],'Confirmed')

    def test_sql_agent(self):
        c=self.client
        result=c.post('/api/investigate',json={'id':CASE}).json()
        self.assertIn('5 to 0',result['summary'])
        self.assertEqual(result['engine'],'SQL investigator')
        self.assertEqual(c.get('/api/status').json()['runs'],1)
        with server.database() as db:
            for case in server.app.state.ids:
                self.assertTrue(agent.investigate(db,case,False)['summary'])

    def test_mock_model_and_failover(self):
        def tool(name):
            return {'choices':[{'message':{'tool_calls':[{'id':'check','type':'function','function':{'name':name,'arguments':'{}'}}]}}],'usage':{'prompt_tokens':24,'completion_tokens':8}}
        with patch.dict(os.environ,{'SG_ENABLE_AI':'1','OPENAI_API_KEY':'test'}),patch('agent.call_model',side_effect=[tool('availability'),tool('recommend_availability'),httpx.TimeoutException('timeout'),tool('write_order')]):
            responses=[self.client.post('/api/investigate',json={'id':CASE}).json() for _ in range(3)]
            self.assertIn('AI-assisted',responses[0]['engine'])
            self.assertIn('5 to 0',responses[0]['summary'])
            self.assertTrue(all('fallback' in r['engine'] for r in responses[1:]))
            status=self.client.get('/api/status').json()
            self.assertEqual(status['failures'],2)
            self.assertEqual(status['tokens'],96)

    def test_rate_limit(self):
        results=[self.client.post('/api/investigate',json={'id':CASE}).status_code for _ in range(13)]
        self.assertEqual(results,[200]*12+[429])
