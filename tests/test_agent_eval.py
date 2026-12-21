import inspect, json, sys, unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import agent, evaluate_agent as ev


class AgentEvaluation(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data, cls.db = ev.load()

    def test_every_case_is_faithful(self):
        f = ev.faithfulness(self.data, self.db)
        self.assertEqual(f['cases'], 108)
        self.assertEqual(f['passed'], dict(trace=108, numbers=108, next_step=108), f['failures'])

    def test_every_failure_mode_is_contained(self):
        c = ev.containment(self.data)
        self.assertEqual((c['contained'], c['leakedSql'], c['changedEvidence'], c['databasesChanged']), (c['attempts'], 0, 0, 0), c['escaped'])
        self.assertEqual(c['validAccepted'], c['validChoices'])

    def test_the_evaluation_catches_a_broken_agent(self):
        """Narrow the agent's error handling, as a careless edit might. The evaluation must notice."""
        source = inspect.getsource(agent.investigate)
        clause = 'except (httpx.HTTPError, ValueError, KeyError, TypeError, IndexError):'
        self.assertIn(clause, source)
        original = agent.investigate
        try:
            exec(source.replace(clause, 'except httpx.HTTPError:'), vars(agent))   # redefines agent.investigate in place
            c = ev.containment(self.data)
        finally:
            agent.investigate = original
        self.assertLess(c['contained'], c['attempts'])
        self.assertTrue(c['escaped'])

    def test_the_evaluation_catches_a_wrong_number(self):
        broken = ev.faithfulness(json.loads(json.dumps(self.data)) | {'history': {k: [v + 1 for v in row] for k, row in self.data['history'].items()}}, self.db)
        self.assertLess(broken['passed']['numbers'], 108)


if __name__ == '__main__':
    unittest.main()
