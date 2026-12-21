# SupplyGuard AI

**Demand-anomaly monitoring, evidence-based investigation and recovery planning for supply chains.**

SupplyGuard AI replays 31 days of JD.com product-click data, flags unusual demand spikes, and lets an analyst trace each flag through traffic, catalog, warehouse-availability and history checks before comparing four recovery plans under explicit, adjustable assumptions.

**Live demo:** <https://supplyguard-psi.vercel.app>

![Walkthrough of the Overview, Investigations, Demand and Recovery views](docs/img/demo.gif)

> **Status: portfolio project.** It is built on a public research dataset and a single-operator server. It is not a production planning system. The [Results](#results) section reports what was measured, including where the system does not beat a simple baseline.

---

## Contents

1. [Features](#features)
2. [Results](#results)
3. [Quick start](#quick-start)
4. [Architecture](#architecture)
5. [Data](#data)
6. [Method](#method)
7. [Investigation agent, CLI and MCP server](#investigation-agent-cli-and-mcp-server)
8. [Evaluation and testing](#evaluation-and-testing)
9. [Configuration](#configuration)
10. [Deployment](#deployment)
11. [Limitations](#limitations)
12. [Roadmap](#roadmap)
13. [Author and acknowledgements](#author-and-acknowledgements)

---

## Features

| Area | What it does |
|---|---|
| **Overview** | Daily flagged product-days with priority, next check and supporting evidence. |
| **Investigations** | Per-flag traces: channel lift, anonymous traffic share, recurrence, seller type and warehouse availability. A 3D index of all 108 flags (sphere, helix and timeline views). |
| **Demand** | One-day click forecasts with eight methods, rolling error bands, WAPE, MAE and a count of days each method beats the last-day baseline. |
| **Fulfilment** | Regional warehouse network view and a delivery audit that handles duplicate packages, split lines, unknown outcomes and special promises. |
| **Recovery** | Four responses (wait, warehouse transfer, emergency purchase, alternate supplier) compared on units preserved and net contribution, with a daily service timeline and the exact range of assumptions over which the ranking holds. |
| **Evaluation** | Evidence checks, a persistence-based confusion matrix, analyst feedback and adjustable queue thresholds. |
| **Reports** | Export a brief, history, CSV or JSON, or print to PDF. |
| **Investigation agent** | A read-only SQL tool set with optional model routing and a deterministic fallback. Also available as a CLI and an MCP server. |
| **3D port scene** | A procedural cargo ship (7,518 triangles) with a WebGL water shader and a Canvas fallback. Motion can be set to Cinematic, Light or Off, and system reduced-motion settings are respected. |

![Recovery simulator](docs/img/recovery.jpg)

---

## Results

All figures are from the March 2018 JD.com data. The forecast, agent and recovery rows reproduce from this repository. The outcome row needs the two order and delivery files (`python refresh.py --download`, then `python evaluate_outcomes.py --data data`). The filter row needs the raw click file (`python refresh.py --full --download`).

| Question | Result | Interpretation |
|---|---|---|
| Does the anomaly filter beat flagging every candidate? | **No.** Precision 67.0% (69 of 103) against a 69.8% base rate (439 of 629). Recall 15.7%. | The Isolation Forest reduces 683 candidates to 108 flags (84.2% fewer reviews) but does not choose better ones on this proxy. |
| Does any forecast beat "same as yesterday"? | **No.** Eight methods on 10 held-out days. Last day: WAPE 7.80%. Drift (3-day) scored 7.40% but is not selected, because selection uses days 8 to 21 only. | No other method wins on more than 5 of 10 days. Ten days is a short test and is weak evidence either way. |
| Do flags match real orders and late deliveries? | **Orders: yes. Late deliveries: no detectable link.** On the 101 flags with enough order history, orders ran **+378%** above the product's usual level compared with similar unflagged days (95% interval +271% to +517%). 73.3% of flagged days had at least twice the usual orders, against 9.2% of unflagged days. Late rate on flagged days was 4.9%, +0.9 points against the product's prior week (95% interval -0.8 to +2.7). | Click spikes are backed by real order surges, so the flags are not click noise. The data cannot show that flagged days have more late deliveries, and with about 100 flags only large differences could be detected. Observational, so association only. Full report: [`docs/outcome_evaluation.md`](docs/outcome_evaluation.md). |
| Does the investigation agent report what the data says? | 108 of 108 flags reproduce against an independent recomputation. | Checks the code, not the rules behind it. See [`docs/agent_evaluation.md`](docs/agent_evaluation.md). |
| Can a misbehaving model make the agent run SQL, change a number or change the database? | 0 of 1,263 scripted bad-model attempts did. Each fell back to the fixed read-only checks. | Scripted failures only. No real model was called. |
| Is the recovery ranking robust? | It depends on one quantity: contribution per unit (price × margin). Emergency purchase leads above about ₹267 per unit. Warehouse transfer leads from about ₹100 to ₹267. | The default price (₹1,200) and margin (35%) are placeholders, not JD.com figures. |

**Known failures.** The anomaly filter does not improve on its own candidate rule. The naive forecast is the best-selected model. A flag is a click spike. Real orders confirm a demand surge, but nothing shows that a flag means a shortage or late deliveries, and the outcome check compares flags with all unflagged days, not with the candidates the filter rejected. Order and delivery files are not bundled in the app snapshot, so the Recovery scenario still uses assumed prices.

---

## Quick start

### Requirements

| Component | Version |
|---|---|
| Node.js | 24.x (static demo and frontend tests) |
| Python | 3.13 or 3.14 (data pipeline, server, evaluations, CLI) |

### Run the demo locally

```sh
git clone https://github.com/piyushT3003/SupplyGuard.git
cd SupplyGuard
npm start            # builds, then serves http://127.0.0.1:4173
```

`npm run build` writes a single self-contained file, `dist/index.html`, that also opens directly in a recent Chrome or Edge with no server. Browser storage under `file://` URLs varies, so export reviews before changing browsers.

### Run the private server (persistent reviews and the agent)

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt -r requirements-server.txt
npm run build
.\.venv\Scripts\python.exe run_local.py
```

On macOS or Linux use `.venv/bin/python`. Choose a password of at least 16 characters when prompted, open <http://127.0.0.1:8000> and sign in as `analyst`. Server mode adds SQLite-backed reviews and notes and the read-only investigation agent.

### Use the command line

```sh
python supplyguard_cli.py alerts --limit 5
python supplyguard_cli.py investigate 22-7f53769d3f
python supplyguard_cli.py forecast
python supplyguard_cli.py limits
```

---

## Architecture

```mermaid
flowchart LR
    A["JD.com CSV files"] --> B["build.py and pipeline.py<br/>DuckDB, Isolation Forest"]
    B --> C["src/replay.json<br/>aggregates only"]
    C --> D["bundle.cjs"]
    D --> E["dist/index.html<br/>static single page"]
    C --> F["agent.py and casebook.py<br/>read-only checks"]
    F --> G["server.py<br/>FastAPI and SQLite"]
    F --> H["supplyguard_cli.py"]
    F --> I["mcp_server.py"]
    A --> J["evaluate_outcomes.py<br/>real orders and deliveries"]
```

The browser application is static. The Python side builds the replay snapshot and serves optional server features. Nothing in the static build needs a key, database or network access.

### Repository layout

| Path | Purpose |
|---|---|
| `src/` | Frontend source: `app.js`, `logic.js`, `intelligence.js`, `voyage.js`, `vessel.js` and related files, plus `replay.json` and `evidence.json`. |
| `bundle.cjs` | Inlines `src/` into `dist/index.html`. Adds Open Graph, Twitter and canonical tags, `og-image.jpg`, `robots.txt` and `404.html`. |
| `build.py`, `pipeline.py`, `refresh.py` | Data pipeline: validation, anomaly scoring, forecasting, delivery audit and scheduled refresh. |
| `demand.sql`, `delivery.sql` | DuckDB SQL for demand series and the delivery SLA audit. |
| `agent.py`, `casebook.py` | Read-only case tools shared by the server, CLI and MCP server. |
| `server.py`, `run_local.py` | FastAPI server with authentication, SQLite reviews and bounded investigations. |
| `supplyguard_cli.py`, `mcp_server.py` | Command-line and Model Context Protocol interfaces. |
| `evaluate_outcomes.py`, `evaluate_agent.py` | Evaluation tooling. Reports are written to `docs/`. |
| `tests/` | JavaScript and Python test suites. |
| `vercel.json`, `netlify.toml`, `Dockerfile` | Deployment configuration. |

### Technology

Frontend: vanilla JavaScript, Canvas and WebGL, with no framework or CDN. Data and ML: DuckDB, NumPy, scikit-learn. Server: FastAPI, Uvicorn, SQLite, httpx. Tooling: Node's built-in test runner, `unittest`, Playwright, GitHub Actions, Docker.

---

## Data

Source (listed as ODbL on the dataset page): the [JD.com MSOM Data-Driven Challenge 2020 mirror](https://huggingface.co/datasets/a6687543/MSOM_Data_Driven_Challenge_2020/tree/main) ([challenge documentation](https://qn1-next.xuetangonline.com/16644635737635.pdf)). Check the upstream terms before publishing derived data externally.

The repository contains derived aggregates only. Raw CSV files and customer records are excluded.

| Fact | Value |
|---|---|
| Click rows read / retained | 20,214,515 / 20,214,001 across 31,867 products |
| Distinct user profiles | 457,298 |
| Catalog coverage of flagged products | 73 of 73 |
| Inventory coverage | 38 first-party products, 136,079 source rows, 56 centers in eight regions |
| Training window | March 8 to 21 (50,177 eligible SKU-days) |
| Replay window | March 22 to 31 (38,231 eligible rows) |
| Candidates / flags | 683 candidates, 108 flags across 73 products |

A missing inventory record does not reveal unit counts. The bundled snapshot was built without order and delivery records, so the app itself claims no delivery result or realized saving. Those files were used separately by `evaluate_outcomes.py` (see [Results](#results)).

### Adding the order and delivery files

```sh
python -m pip install -r requirements.txt
python refresh.py --download                 # fetches two files (about 84 MB) and verifies SHA-256
python evaluate_outcomes.py --data data      # compares flags with real orders and late deliveries
```

In the app, **Fulfilment → Fetch verified files** performs the same download and verification in the browser, with file pickers as a fallback. Browser uploads stay in the tab and do not rebuild the server snapshot.

Other refresh options:

| Command | Effect |
|---|---|
| `python refresh.py --full --download` | Fetch all seven tables and retrain. Requires `JD_click_data.csv` and `JD_user_data.csv`. |
| `python refresh.py --data "path"` | Use local files. Supply the SKU, network and inventory files together or omit all three. |
| `python refresh.py --download --every-hours 24` | Scheduled retry. It does not make the March dataset a live feed. |
| `python build.py --data data` | Analytics-only rebuild. Follow with `npm test`. |

A refresh stages its output and runs the UI tests before replacing `dist/index.html`. Run one refresh process at a time and back up `data/`, `src/replay.json` and `dist/index.html` before deploying.

---

## Method

**Anomaly detection.** A candidate is a product-day with at least twice its prior seven-day mean and at least 100 extra clicks. A 120-tree Isolation Forest, trained on March 8 to 21, scores candidates, and those above the 99th percentile of training scores become flags. The percentile measures rarity, not business impact.

**Persistence check.** A flag is a positive if the following day also reaches twice the original baseline. This is a proxy. There are no ground-truth disruption labels.

**Forecasting.** Eight one-day methods are compared on the 31-day click trend: last day, 7-day mean, weighted 3-day, 7-day drift, 3-day drift, and three weekly-lag variants (plain, level-adjusted and last-week ratio). Methods are selected on March 8 to 21 and scored walk-forward on March 22 to 31, so a forecast never uses later observations.

**Delivery audit.** Orders are joined to a single package summary. Multi-package orders use final arrival. One-day promises with unknown hourly cutoffs are excluded. Invalid dates and missing completions are reported separately. Imported line value is quantity × final unit price in CNY, and late-order value measures exposure.

**Recovery model.** Units exposed = daily demand × disruption days − opening stock, floored at zero. Each plan preserves at most `min(capacity, exposed units, daily demand × days remaining after arrival)`. Net benefit = preserved units × price × margin − plan cost. Unserved demand expires daily, with no backordering. Net benefit depends on price and margin only through contribution per unit, so the app computes exactly where the best plan changes.

| Plan | Assumption |
|---|---|
| Wait for supply | Zero-benefit baseline. |
| Warehouse transfer | Adjustable lead time, cost and capacity. |
| Emergency purchase | 2 days, 800 units, ₹85,000. |
| Alternate supplier | 3 days, 650 units, ₹55,000. |

Decisions record a simulated approval or decline. They never purchase or reserve goods.

**Outcome evaluation.** `evaluate_outcomes.py` tests whether flagged product-days show more orders and more late deliveries than controls. It uses cluster-robust regression by product on log order lift, a cluster-robust ratio comparison for late rates, and a permutation test for the dose-response correlation. The rules were fixed before the first run. On simulated data with no real effect, false alarms were 3.5% to 5.5% across the four tests, and a planted effect was found 50 of 50 times. The script refuses to write a report unless both input files match the published checksums. The result is observational and shows association, not cause.

---

## Investigation agent, CLI and MCP server

The agent reads five fixed checks (traffic, catalog, availability, history, orders) from a SQLite table. It never accepts SQL and never approves a decision.

* **Without a key** it runs deterministically.
* **With a key** (`SG_ENABLE_AI=1`) a model may choose one check and one follow-up from a fixed list of named tools. The server computes every number. Any invalid or unavailable response falls back to the deterministic path.

**MCP server.** Five read-only tools: `list_alerts`, `get_case`, `investigate_case`, `compare_forecasts`, `known_limits`.

```sh
pip install -r requirements-mcp.txt
python mcp_server.py        # stdio server for Claude Desktop, Claude Code and other MCP clients
```

Example client configuration:

```json
{ "mcpServers": { "supplyguard": { "command": "python", "args": ["/path/to/SupplyGuard/mcp_server.py"] } } }
```

When a model is enabled, only aggregate counts, seller category, recent daily counts and warehouse or order summaries for the requested case can be sent to the provider. Notes, customer IDs and uploaded browser files are never sent. Calls can incur usage charges. Set `SG_INPUT_USD_M` and `SG_OUTPUT_USD_M` to enable cost estimates.

---

## Evaluation and testing

```sh
npm test                                          # build and 23 frontend tests
python -m pip install -r requirements.txt -r requirements-server.txt -r requirements-mcp.txt
python -m unittest discover -s tests -v           # 27 Python tests
python evaluate_agent.py                          # writes docs/agent_evaluation.md
python evaluate_outcomes.py --data data           # needs the order and delivery files
```

| Suite | Covers |
|---|---|
| `tests/app.test.cjs` | Rendering, navigation, recovery arithmetic, the exact recommendation ranges (checked against a brute-force search), build output size and share tags, and the `vercel.json` headers. |
| `tests/test_supplyguard.py`, `tests/test_v3.py` | DuckDB import, no future leakage in forecasts, delivery joins, order lines and packages, authentication and permissions, persistence, the SQL agent, mocked model failover and rate limiting. |
| `tests/test_outcomes.py` | Calibration of the outcome statistics on simulated data with and without a real effect. |
| `tests/test_agent_eval.py` | Agent faithfulness and containment, plus a check that the evaluation fails when the agent is deliberately broken. |
| `tests/test_casebook.py` | CLI and MCP tools over a real client session. |
| `tests/browser.py` | Optional Playwright check: `python -m pip install playwright`, then `python -m playwright install chromium`. |

For environments without socket pairs, set `SG_SOCKETLESS_TESTS=1`. GitHub Actions (`.github/workflows/verify.yml`) runs the frontend suite, the Python suite and the browser check on pushes to `main`.

---

## Configuration

| Variable | Used by | Purpose |
|---|---|---|
| `SUPPLYGUARD_PASSWORD` | server | Required operator password, 16 or more characters. |
| `SG_ENABLE_AI` | server | Set to `1` to allow model-assisted investigations. |
| `OPENAI_API_KEY` | server | Provider key, only when `SG_ENABLE_AI=1`. |
| `OPENAI_MODEL` | server | Model name. Defaults to `gpt-4.1-mini`. |
| `SG_INPUT_USD_M`, `SG_OUTPUT_USD_M` | server | Price per million tokens, for cost estimates. |
| `SG_DB` | server | SQLite path. |
| `PORT` | server | Listen port. Defaults to 8000. |
| `SITE_URL` | build | Absolute site address for link-preview tags. Falls back to `VERCEL_PROJECT_PRODUCTION_URL`. |
| `SG_DIST` | build, tests | Overrides the output directory. |

Never commit credentials.

---

## Deployment

### Static hosting (Vercel or Netlify)

1. Import the repository, keep the root as the project directory and choose the **Other** framework preset.
2. Use the checked-in `vercel.json` (or `netlify.toml`). The build command is `npm run build` and the output directory is `dist`. Node 24 is required.
3. Deploy. No key, database or environment variable is needed.

The configuration sets a Content-Security-Policy, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy` and cache headers. The current production deployment is on Vercel, and pushes to `main` deploy automatically. Static deployments have no authentication.

### Docker (private server)

```sh
docker build -t supplyguard .
docker run --rm -p 127.0.0.1:8000:8000 -e SUPPLYGUARD_PASSWORD -v sgdata:/app/data supplyguard
```

For private hosting, use one replica and one worker, persistent writable storage at `/app/data` for UID 10001, and HTTPS at the edge with the public `Host` header preserved. Use `/healthz` for health checks and the authenticated `/api/status` for run counts, model-fallback counts, mean latency, tokens and cost. Rate-limit login attempts at the edge. The application limits investigations to 12 per minute per process. Arrange SQLite online backups and test recovery. To roll back a data refresh, restore the previous snapshot and restart.

---

## Limitations

* **Click spikes are not shortages.** Flags coincide with real order surges, but no link to late deliveries was detected, and the check could only detect large differences with about 100 flags.
* **The filter does not beat its own candidate rule** on the persistence proxy, and there are no ground-truth disruption labels.
* **Short evaluation windows.** The forecast comparison uses ten test days.
* **Recovery values are assumptions.** Prices, margins, capacities and costs are adjustable placeholders unrelated to JD.com history.
* **Availability is not stock.** A change in reporting centers does not measure units.
* **Historical replay.** The data covers March 2018 and the demo is not a live feed.
* **Single operator.** The server stores local reviews and has no per-person authentication or role enforcement. Avoid confidential data and do not use its decision log as a compliance record. Team use would need per-person authentication, versioned records, managed secrets, external alerting and a retention policy.
* **Not verified here:** Docker builds and live model calls.

---

## Roadmap

1. Rebuild the replay snapshot with the click data to report precision at a fixed review budget and the calibration of the anomaly score, and compare flagged days with the rejected candidates on real orders.
2. Replace placeholder prices with unit prices from the order data, or keep the sensitivity range as the primary output.
3. Measure the model-assisted agent path with a real model and a labeled set of cases.

---

## Author and acknowledgements

Built by **Piyush Tandale** ([GitHub](https://github.com/piyushT3003)).

Data from the JD.com MSOM Data-Driven Challenge 2020. This project is not affiliated with or endorsed by JD.com.

**License:** none has been specified yet. Until a license file is added, all rights are reserved by default.
