"""Score SupplyGuard's flags against what happened to real orders.

The question: when the detector flags a product-day from click traffic alone, do real orders
for that product behave differently from comparable product-days that were not flagged?

The analysis is fixed before it is run on the JD.com order and delivery files, and whatever it
shows gets published, favourable or not. It is observational, so it cannot prove cause.

    python evaluate_outcomes.py --data data

Needs JD_order_data.csv and JD_delivery_data.csv in the data folder (see refresh.py --download).
Uses the same "late" rule as the app (delivery.sql) and the same replay flags (src/replay.json).
"""
import argparse, hashlib, json
from pathlib import Path
import numpy as np
from scipy.stats import spearmanr, t as student_t

ROOT = Path(__file__).parent
WINDOW = 7          # prior days used as each product's own baseline
MIN_PRIOR = 5       # a product-day needs at least this many orders in the prior week to be scored
CONVERT = 2.0       # "orders spiked" means (orders+1)/(prior daily mean+1) >= this
FIRST_DAY, LAST_DAY = 22, 31
BOOTSTRAPS = 2000   # permutations for the correlation test
SEED = 42


def load_daily(db):
    """{(sku, day): (orders, evaluable, late)} for March, using the app's own order status table."""
    db.execute("create or replace temp table order_skus as select order_id, sku_id as sku from orders group by 1,2")
    rows = db.execute("""select sku, day(placed), count(*), countif(status in ('late','on_time')), countif(status='late')
        from order_skus join sla using(order_id)
        where placed between date '2018-03-01' and date '2018-03-31' group by 1,2""").fetchall()
    return {(sku, d): (n, ev, late) for sku, d, n, ev, late in rows}


def _prior(daily, sku, day):
    cells = [daily.get((sku, d), (0, 0, 0)) for d in range(day - WINDOW, day)]
    return sum(c[0] for c in cells), sum(c[1] for c in cells), sum(c[2] for c in cells)


def _interval(values):
    return [float(np.percentile(values, 2.5)), float(np.percentile(values, 97.5))]


def _reading(low, high, more, less):  # low/high: interval around the difference
    return more if low > 0 else less if high < 0 else "No difference that the data can distinguish from chance."


def _clustered_ols(X, y, groups):
    """OLS with cluster-robust (CR1) standard errors. Returns coefficients, standard errors, clusters."""
    beta, *_ = np.linalg.lstsq(X, y, rcond=None)
    resid = y - X @ beta
    inv = np.linalg.pinv(X.T @ X)
    meat = np.zeros((X.shape[1], X.shape[1]))
    for g in np.unique(groups):
        score = X[groups == g].T @ resid[groups == g]
        meat += np.outer(score, score)
    n, k, clusters = X.shape[0], X.shape[1], len(np.unique(groups))
    scale = clusters / (clusters - 1) * (n - 1) / (n - k)
    return beta, np.sqrt(np.diag(inv @ meat @ inv) * scale), clusters


def _ratio_gap(cells):
    """Difference of two ratios of sums, with a cluster-robust interval. cells = per product (a1, b1, a2, b2)."""
    cells = cells[cells[:, 1] > 0]
    a1, b1, a2, b2 = cells.sum(axis=0)
    r1, r2 = a1 / b1, a2 / b2
    influence = (cells[:, 0] - r1 * cells[:, 1]) / b1 - (cells[:, 2] - r2 * cells[:, 3]) / b2
    clusters = len(cells)
    se = np.sqrt(clusters / (clusters - 1) * np.sum(influence ** 2))
    half = float(student_t.ppf(.975, clusters - 1) * se)
    return float(r1 - r2), [float(r1 - r2 - half), float(r1 - r2 + half)], float(r1)


def evaluate(daily, alerts, seed=SEED, permutations=BOOTSTRAPS):
    rng = np.random.default_rng(seed)
    skus = sorted({k[0] for k in daily})
    where = {s: i for i, s in enumerate(skus)}
    flagged = {(a['sku'], a['day']) for a in alerts}
    day_totals = {d: [sum(v[i] for k, v in daily.items() if k[1] == d) for i in (1, 2)] for d in range(1, 32)}

    # 1. Do flagged product-days see more orders, relative to the product's usual level, than similar unflagged ones?
    units = []
    for sku in skus:
        for day in range(FIRST_DAY, LAST_DAY + 1):
            total, _, _ = _prior(daily, sku, day)
            if total < MIN_PRIOR:
                continue
            mean = total / WINDOW
            ratio = (daily.get((sku, day), (0, 0, 0))[0] + 1) / (mean + 1)
            units.append((mean, ratio, (sku, day) in flagged, (sku, day)))
    flag = [u for u in units if u[2]]
    ctrl = [u for u in units if not u[2]]
    result = dict(alertsTotal=len(alerts), alertsScored=len(flag), controlsScored=len(ctrl),
                  minPriorOrders=MIN_PRIOR, orderSpikeRatio=CONVERT)
    if len(flag) >= 5 and len(ctrl) >= 30:
        cuts = np.percentile([u[0] for u in ctrl], [33.3, 66.7])
        band = np.array([int(np.searchsorted(cuts, u[0])) for u in units])
        X = np.column_stack([[float(u[2]) for u in units], band == 0, band == 1, band == 2]).astype(float)
        y = np.log([u[1] for u in units])
        groups = np.array([where[u[3][0]] for u in units])
        beta, se, clusters = _clustered_ols(X, y, groups)
        half = float(student_t.ppf(.975, clusters - 1) * se[0])
        low, high = np.exp(beta[0] - half) - 1, np.exp(beta[0] + half) - 1
        result['conversion'] = dict(
            flaggedSpikeRate=float(np.mean([u[1] >= CONVERT for u in flag])),
            controlSpikeRate=float(np.mean([u[1] >= CONVERT for u in ctrl])),
            relativeOrders=float(np.exp(beta[0]) - 1), ci95=[float(low), float(high)],
            reading=_reading(low, high, "Flagged product-days had more orders, relative to the product's usual level, than similar unflagged ones.",
                             "Flagged product-days had fewer orders, relative to the product's usual level, than similar unflagged ones."))
        # 3. Within the flags, do bigger click spikes go with bigger order spikes? (permutation test)
        ratios = {(a['sku'], a['day']): a['ratio'] for a in alerts}
        x = np.array([ratios[u[3]] for u in flag])
        z = np.array([u[1] for u in flag])
        if len(x) >= 8 and len(set(x)) > 1 and len(set(z)) > 1:
            rho = float(spearmanr(x, z)[0])
            beyond = sum(abs(spearmanr(x, rng.permutation(z))[0]) >= abs(rho) - 1e-12 for _ in range(permutations))
            p = (beyond + 1) / (permutations + 1)
            result['dose'] = dict(n=len(x), spearman=rho, pValue=float(p),
                                  reading=("Bigger click spikes went with bigger order spikes." if rho > 0 else "Bigger click spikes went with smaller order spikes.")
                                  if p < .05 else "No relationship that the data can distinguish from chance.")

    # 2. Were orders on flagged days delivered late more often than the same product's prior week, and than other products that day?
    own = np.zeros((len(skus), 4))
    peer = np.zeros((len(skus), 4))
    counted = usable = 0
    for a in alerts:
        _, ev, late = daily.get((a['sku'], a['day']), (0, 0, 0))
        _, pev, plate = _prior(daily, a['sku'], a['day'])
        day_ev, day_late = day_totals[a['day']]
        counted += ev > 0
        if ev > 0 and pev > 0:
            usable += 1
            own[where[a['sku']]] += (late, ev, plate, pev)
            peer[where[a['sku']]] += (late, ev, ev * (day_late / day_ev if day_ev else 0.0), ev)
    result['late'] = dict(alertsWithOrders=int(counted), alertsUsable=int(usable))
    if usable >= 5:
        d1, ci1, rate = _ratio_gap(own)
        d2, ci2, _ = _ratio_gap(peer)
        result['late'].update(
            flaggedLateRate=rate, evaluableOrders=int(own[:, 1].sum()),
            vsOwnPriorWeek=dict(difference=d1, ci95=ci1,
                                reading=_reading(*ci1, "Orders on flagged days were late more often than the same product's prior week.",
                                                 "Orders on flagged days were late less often than the same product's prior week.")),
            vsOtherProducts=dict(difference=d2, ci95=ci2,
                                 reading=_reading(*ci2, "Orders on flagged days were late more often than the same-day average.",
                                                  "Orders on flagged days were late less often than the same-day average.")))
    return result


def _pct(x):
    return f"{100 * x:+.1f} pts"


def report(result, files, verified=True):
    c, d, l = result.get('conversion'), result.get('dose'), result['late']
    out = ["# Outcome evaluation: do the flags match what happened to real orders?", "",
           *([] if verified else ["> **Unverified input.** These files do not match the published JD.com checksums. Do not publish these numbers.", ""]),
           "Generated by `evaluate_outcomes.py` on the JD.com March 2018 order and delivery files. The analysis rules were fixed before the first run.",
           "It is observational: it shows association, not cause. Intervals are 95% intervals with standard errors clustered by product.", "",
           f"Flagged product-days: {result['alertsTotal']}. Scored for order conversion: {result['alertsScored']} "
           f"(needs {result['minPriorOrders']}+ orders in the prior week). Comparison product-days: {result['controlsScored']}.", ""]
    out += ["## 1. Do flagged click spikes turn into more orders?", ""]
    if c:
        out += ["Each product-day is scored by its orders against the product's own prior-week daily mean, compared with unflagged product-days of similar usual volume.",
                f"- Orders at least {result['orderSpikeRatio']:g}x the usual level: {100 * c['flaggedSpikeRate']:.1f}% of flagged days, {100 * c['controlSpikeRate']:.1f}% of unflagged days (descriptive).",
                f"- Orders relative to usual, flagged versus similar unflagged days: {100 * c['relativeOrders']:+.1f}% (95% interval {100 * c['ci95'][0]:+.1f}% to {100 * c['ci95'][1]:+.1f}%).",
                f"- Reading: {c['reading']}"]
    else:
        out += ["Not enough scored product-days to estimate this."]
    out += ["", "## 2. Were orders on flagged days delivered late more often?", ""]
    if 'vsOwnPriorWeek' in l:
        out += [f"{l['alertsUsable']} flagged days had orders both on the day and in the prior week ({l['evaluableOrders']} orders with a known outcome on those days).",
                f"- Late rate on flagged days: {100 * l['flaggedLateRate']:.1f}%.",
                f"- Versus the same product's prior week: {_pct(l['vsOwnPriorWeek']['difference'])} (95% interval {_pct(l['vsOwnPriorWeek']['ci95'][0])} to {_pct(l['vsOwnPriorWeek']['ci95'][1])}). {l['vsOwnPriorWeek']['reading']}",
                f"- Versus all products on the same day: {_pct(l['vsOtherProducts']['difference'])} (95% interval {_pct(l['vsOtherProducts']['ci95'][0])} to {_pct(l['vsOtherProducts']['ci95'][1])}). {l['vsOtherProducts']['reading']}"]
    else:
        out += [f"Only {l['alertsUsable']} flagged days had usable orders, which is too few to estimate."]
    out += ["", "## 3. Do bigger click spikes go with bigger order spikes?", ""]
    out += [f"Spearman correlation {d['spearman']:+.2f} across {d['n']} flagged product-days (permutation {'p < 0.001' if d['pValue'] < .001 else 'p = %.3f' % d['pValue']}). {d['reading']}"] if d else ["Too few scored flags."]
    out += ["", "## Limits", "",
            "- Orders and clicks come from the same challenge sample, so some products have very few orders. Low-volume products are excluded from sections 1 and 3 by the minimum-orders rule.",
            "- Late means the same thing as in the app: final delivery after the promised date, ignoring one-day promises and orders with unknown completion.",
            "- Section 2 compares against the same-day average over all products, including the flagged ones. The effect of that overlap is small.",
            "- With about 100 flags, only large differences can be detected. A wide interval means the data cannot say, not that the effect is zero.",
            "- Nothing here shows that acting on a flag would have prevented a late order.", "",
            "## How the method was checked", "",
            "`tests/test_outcomes.py` plants a known effect in simulated orders and confirms it is found, and simulates 100 datasets with no effect to confirm the false-alarm rate stays near 5%.",
            "", "## Input files", ""]
    out += [f"- `{name}` sha256 `{digest}`" for name, digest in files.items()]
    out += ["", "Both checksums match the files published with the JD.com MSOM challenge." if verified else "The checksums do not match the published files."]
    return "\n".join(out) + "\n"


def main():
    import duckdb
    import build
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('--data', type=Path, default=ROOT / 'data')
    parser.add_argument('--markdown', type=Path, default=ROOT / 'docs' / 'outcome_evaluation.md')
    parser.add_argument('--json', type=Path, default=ROOT / 'docs' / 'outcome_evaluation.json')
    parser.add_argument('--allow-unverified', action='store_true', help='Write a report even if the inputs are not the published files (testing only)')
    args = parser.parse_args()
    alerts = json.loads((ROOT / 'src' / 'replay.json').read_text(encoding='utf8'))['alerts']
    with duckdb.connect() as db:
        db.execute('set enable_progress_bar=false')
        summary = build.delivery(db, args.data)
        if 'missing' in summary:
            raise SystemExit('Missing ' + ', '.join(summary['missing']) + '. Run: python refresh.py --download')
        result = evaluate(load_daily(db), alerts)
    files = {build.data_file(args.data, k).name: hashlib.sha256(build.data_file(args.data, k).read_bytes()).hexdigest() for k in ('order', 'delivery')}
    verified = all(files[build.data_file(args.data, k).name] == build.HASHES[k] for k in build.HASHES)  # published SHA-256 values
    if not verified and not args.allow_unverified:
        raise SystemExit('These files do not match the published JD.com checksums, so no report was written. '
                         'Download them again with: python refresh.py --download (or pass --allow-unverified for a test run).')
    args.markdown.parent.mkdir(parents=True, exist_ok=True)
    args.markdown.write_text(report(result, files, verified), encoding='utf8')
    args.json.write_text(json.dumps(dict(result=result, files=files, verified=verified), indent=2), encoding='utf8')
    print(args.markdown.read_text(encoding='utf8'))


if __name__ == '__main__':
    main()
