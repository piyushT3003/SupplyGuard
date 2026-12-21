"""Read-only questions about the flagged demand anomalies, shared by the CLI and the MCP server.

Nothing here accepts SQL or changes anything. Every answer comes from src/replay.json, the same
file the web app replays, through the same investigator that agent.py uses.
"""
import json, sqlite3
from pathlib import Path
import agent

REPLAY = Path(__file__).resolve().parent / 'src' / 'replay.json'


class Casebook:
    def __init__(self, path=REPLAY):
        self.data = json.loads(Path(path).read_text(encoding='utf8'))
        self.db = sqlite3.connect(':memory:', check_same_thread=False)
        self.db.row_factory = sqlite3.Row
        agent.load_cases(self.db, self.data)
        self.alerts = {f"{a['day']}-{a['sku']}": a for a in self.data['alerts']}

    def _alert(self, case_id):
        if case_id not in self.alerts:
            raise KeyError(f"Unknown case '{case_id}'. Case ids look like '22-7f53769d3f' (day-product). Use list_alerts to see them.")
        return self.alerts[case_id]

    def list_alerts(self, limit=10, day=None):
        """Flagged product-days, strongest first (by how far clicks exceeded the preceding week)."""
        rows = [a for a in self.alerts.values() if day is None or a['day'] == day]
        rows.sort(key=lambda a: a['ratio'], reverse=True)
        return dict(total=len(rows), shown=min(limit, len(rows)), alerts=[
            dict(case=f"{a['day']}-{a['sku']}", day=a['day'], clicks=a['n'], baselineClicks=round(a['baseline'], 1),
                 ratio=round(a['ratio'], 2), surprise=round(a['surprise'], 2)) for a in rows[:max(0, limit)]])

    def get_case(self, case_id):
        a = self._alert(case_id)
        anon = a['anonymous'] / a['n'] - a['b_anonymous'] / a['baseline']
        seller = self.data['evidence']['catalog'][a['sku']]['type']
        return dict(case=case_id, day=a['day'], clicks=a['n'], baselineClicks=round(a['baseline'], 1), ratio=round(a['ratio'], 2),
                    surprise=round(a['surprise'], 2), anonymousShareChangePoints=round(anon * 100, 1),
                    firstPartySeller=seller == '1',
                    note='Clicks are a demand signal, not orders. This flag has not been checked against delivery outcomes.')

    def investigate(self, case_id):
        self._alert(case_id)
        r = agent.investigate(self.db, case_id, False)
        return dict(case=case_id, summary=r['summary'], checksRun=r['tools'], engine=r['engine'])

    def forecast(self):
        f = self.data['forecast']
        base = f['models'][0]['wape']
        return dict(note='Models were chosen on days 8-21 and scored on days 22-31 of the 31-day click trend.',
                    models=[dict(method=m['name'], wape=round(m['wape'], 4), betterThanLastDayOn=None if i == 0 else f"{m['beats']} of 10 days",
                                 beatsLastDayOverall=None if i == 0 else m['wape'] < base) for i, m in enumerate(f['models'])])

    def limits(self):
        m = self.data['metrics']
        return dict(candidates=m['candidates'], flagged=len(self.data['alerts']),
                    statement='Flags are click anomalies. They are not proven shortages or demand surges, and no ground-truth outcome has been attached to them in this file.')
