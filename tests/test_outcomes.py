"""The outcome evaluation must find a planted effect and must stay quiet when there is none."""
import tempfile, unittest
from datetime import date, timedelta
from pathlib import Path
import numpy as np
import duckdb
import build, evaluate_outcomes as ev

SKUS = [f"s{i:03d}" for i in range(150)]
SCALE = {sku: (2, 4, 8)[i % 3] for i, sku in enumerate(SKUS)}  # usual orders per day


def simulate(seed, effect):
    """Per-day order counts for every SKU, plus 40 flagged SKU-days.

    With effect on, flagged days get 3x the usual orders and a late rate of 30% instead of 10%.
    With effect off, the flagged days are drawn exactly like every other day."""
    rng = np.random.default_rng(seed)
    daily, alerts = {}, []
    picks = {(SKUS[int(i)], day) for day in range(22, 32) for i in rng.choice(len(SKUS), 4, replace=False)}
    for sku in SKUS:
        for day in range(1, 32):
            flagged = (sku, day) in picks
            orders = int(rng.poisson(SCALE[sku] * (3 if flagged and effect else 1)))
            late = int(rng.binomial(orders, .30 if flagged and effect else .10))
            daily[(sku, day)] = (orders, orders, late)
            if flagged:
                # with the effect on, a bigger click spike goes with more orders; otherwise the two are unrelated
                ratio = 2 + (orders / SCALE[sku] if effect else rng.exponential(1.0)) + rng.normal(0, .3)
                alerts.append(dict(sku=sku, day=day, ratio=float(ratio)))
    return daily, alerts


class PlantedEffect(unittest.TestCase):
    def test_finds_conversion_lateness_and_the_dose_relationship(self):
        r = ev.evaluate(*simulate(7, True), permutations=300)
        self.assertGreater(r['conversion']['ci95'][0], 0.3)
        self.assertGreater(r['conversion']['relativeOrders'], r['conversion']['ci95'][0])
        for name in ('vsOwnPriorWeek', 'vsOtherProducts'):
            lo, hi = r['late'][name]['ci95']
            self.assertTrue(0 < lo < .20 < hi, (name, lo, hi))   # planted gap is 20 points
        self.assertLess(r['dose']['pValue'], .05)
        self.assertGreater(r['dose']['spearman'], 0)

    def test_quiet_when_nothing_is_there(self):
        runs, alarms = 100, 0
        for seed in range(runs):
            r = ev.evaluate(*simulate(100 + seed, False), permutations=100)
            for lo, hi in (r['conversion']['ci95'], r['late']['vsOwnPriorWeek']['ci95'], r['late']['vsOtherProducts']['ci95']):
                alarms += not (lo <= 0 <= hi)
            alarms += r['dose']['pValue'] < .05
        # 400 checks at a 5% false-alarm rate would raise about 20 alarms; 32 is the 99th percentile.
        self.assertLessEqual(alarms, 32, alarms)

    def test_repeatable(self):
        daily, alerts = simulate(3, True)
        self.assertEqual(ev.evaluate(daily, alerts, permutations=100), ev.evaluate(daily, alerts, permutations=100))

    def test_too_few_flags_gives_no_estimate(self):
        daily, alerts = simulate(5, True)
        r = ev.evaluate(daily, alerts[:3], permutations=50)
        self.assertNotIn('conversion', r)
        self.assertNotIn('vsOwnPriorWeek', r['late'])
        text = ev.report(r, {})
        self.assertIn('Not enough scored', text)
        self.assertIn('too few', text)


class FromCsvFiles(unittest.TestCase):
    def test_reads_orders_and_deliveries_the_way_the_app_does(self):
        with tempfile.TemporaryDirectory() as tmp:
            folder = Path(tmp)
            orders, packages = ["order_ID,sku_ID,order_date,quantity,type,promise,original_unit_price,final_unit_price"], ["order_ID,package_ID,arr_time"]
            start = date(2018, 3, 1)
            # sku A: day 5 has 3 orders (one late, one on time, one never delivered), day 6 has one on-time order
            plan = [("A", 5, 4, False), ("A", 5, 3, False), ("A", 5, None, False), ("A", 6, 3, False)]
            for i, (sku, day, arrive, _) in enumerate(plan):
                placed = start + timedelta(days=day - 1)
                orders.append(f"o{i},{sku},{placed},1,1,3,10,10")
                if arrive is not None:
                    packages.append(f"o{i},p{i},{placed + timedelta(days=arrive)}")
            orders.append("o9,A,2018-03-05,1,1,3,10,10")  # second line of the same order must not double count
            orders.append("o9,B,2018-03-05,1,1,3,10,10")
            packages.append("o9,p9,2018-03-07")
            (folder / "JD_order_data.csv").write_text("\n".join(orders) + "\n")
            (folder / "JD_delivery_data.csv").write_text("\n".join(packages) + "\n")
            with duckdb.connect() as db:
                summary = build.delivery(db, folder)
                daily = ev.load_daily(db)
            self.assertEqual((summary['late'], summary['on_time'], summary['unknown']), (1, 3, 1))
            # day 5: o0 (4 days, late), o1 (3 days, on time), o2 (unknown), o9 (2 days, on time) -> 4 orders, 3 known, 1 late
            self.assertEqual(daily[("A", 5)], (4, 3, 1))
            self.assertEqual(daily[("A", 6)], (1, 1, 0))
            self.assertEqual(daily[("B", 5)], (1, 1, 0))


if __name__ == '__main__':
    unittest.main()
