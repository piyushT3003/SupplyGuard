import asyncio, json, subprocess, sys, unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
from casebook import Casebook
import supplyguard_cli


class Casebook_(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.book = Casebook()

    def test_alerts_are_sorted_and_limited(self):
        out = self.book.list_alerts(5)
        self.assertEqual((out['total'], out['shown']), (108, 5))
        ratios = [a['ratio'] for a in out['alerts']]
        self.assertEqual(ratios, sorted(ratios, reverse=True))
        self.assertEqual(self.book.list_alerts(0)['alerts'], [])
        self.assertEqual({a['day'] for a in self.book.list_alerts(200, day=26)['alerts']}, {26})

    def test_case_numbers_match_the_replay_file(self):
        a = json.loads((ROOT / 'src' / 'replay.json').read_text())['alerts'][0]
        c = self.book.get_case(f"{a['day']}-{a['sku']}")
        self.assertEqual((c['clicks'], c['day']), (a['n'], a['day']))
        self.assertIn('not orders', c['note'])

    def test_unknown_case_is_a_clear_error_and_sql_is_not_run(self):
        for bad in ('nope', "1' OR '1'='1", '22-7f53769d3f; DROP TABLE cases'):
            with self.assertRaises(KeyError):
                self.book.investigate(bad)
        self.assertEqual(self.book.db.execute('select count(*) from cases').fetchone()[0], 108)

    def test_forecast_reports_the_naive_baseline_honestly(self):
        f = self.book.forecast()
        self.assertEqual(len(f['models']), 8)
        self.assertEqual(f['models'][0]['method'], 'Last day')
        for m in f['models'][1:]:
            self.assertLess(int(m['betterThanLastDayOn'].split()[0]), 6)   # none wins on most days

    def test_cli(self):
        self.assertEqual(supplyguard_cli.main(['case', 'nope']), 2)
        out = subprocess.run([sys.executable, str(ROOT / 'supplyguard_cli.py'), 'limits'], capture_output=True, text=True, cwd=ROOT)
        self.assertEqual(out.returncode, 0)
        self.assertEqual(json.loads(out.stdout)['flagged'], 108)


class McpServer(unittest.TestCase):
    def test_tools_over_a_real_client_session(self):
        try:
            from mcp import Client
        except ImportError:
            self.skipTest('mcp is not installed (pip install -r requirements-mcp.txt)')
        import mcp_server

        async def run():
            async with Client(mcp_server.server) as client:
                names = sorted(t.name for t in (await client.list_tools()).tools)
                ok = await client.call_tool('investigate_case', {'case_id': '22-7f53769d3f'})
                bad = await client.call_tool('get_case', {'case_id': 'nope'})
                huge = await client.call_tool('list_alerts', {'limit': 100000})
                return names, ok, bad, huge
        names, ok, bad, huge = asyncio.run(run())
        self.assertEqual(names, ['compare_forecasts', 'get_case', 'investigate_case', 'known_limits', 'list_alerts'])
        self.assertFalse(ok.is_error)
        payload = lambda r: r.structured_content or json.loads(r.content[0].text)
        self.assertIn('4,710 clicks', payload(ok)['summary'])
        self.assertTrue(bad.is_error)
        self.assertLessEqual(len(payload(huge)['alerts']), 50)


if __name__ == '__main__':
    unittest.main()
