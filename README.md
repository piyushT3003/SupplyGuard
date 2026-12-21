# SupplyGuard AI

SupplyGuard AI turns daily demand spikes into supply chain investigations. Follow a flagged product from an unusual click count to warehouse checks, then compare the costs and benefits of four recovery plans.

![SupplyGuard port with a cargo ship and illuminated globe](src/horizon.png)

**Live demo:** https://supplyguard-psi.vercel.app

![Walkthrough of Overview, Investigations, Demand and Recovery](docs/img/demo.gif)

## Results, read carefully

All figures come from the March 2018 JD.com data. The forecast, agent and recovery rows reproduce from this repository. The filter row needs the raw click file: run `python refresh.py --full --download`.

| Question | Result | What it means |
|---|---|---|
| Do the flags beat "flag every candidate"? | **No.** Precision 67.0% (69 of 103) against a 69.8% base rate (439 of 629). Recall 15.7%. | The Isolation Forest filter removes candidates but does not pick better ones. The 683 candidates already come from a simple rule (at least twice the prior week and 100 extra clicks). |
| Does any forecast beat "same as yesterday"? | **No.** Eight methods compared on 10 held-out days. Last day: WAPE 7.80%. The nearest, Drift (3-day), scores 7.40% but was not chosen, because the choice is made on days 8 to 21 only. | None of the other seven methods wins on more than 5 of 10 days. Ten days is a short test, so treat this as weak evidence either way. |
| Do the flags predict real orders or late deliveries? | **Not measured yet.** `evaluate_outcomes.py` is built and tested on simulated data. It has not been run on the real order and delivery files. | When it is run, the result goes into `docs/outcome_evaluation.md` whether it is good or bad. |
| Does the investigation agent report what the data says? | 108 of 108 flags reproduce against an independent recomputation. | See `docs/agent_evaluation.md`. This checks the code, not the rules behind it. |
| Can a misbehaving model make the agent run SQL, change a number or change the database? | 0 of 1,263 scripted bad-model attempts did. Each fell back to the fixed read-only checks. | Scripted failures only. A real model was not called. |
| Is the recovery ranking robust? | It depends on one number, contribution per unit (price x margin). Emergency purchase leads above about ₹267 per unit and Warehouse transfer between about ₹100 and ₹267. | The default ₹1,200 price and 35% margin are placeholders, not JD.com figures. The Recovery page shows this range. |

### Known failures

- The anomaly filter does not improve on its own candidate rule, as the table shows.
- The naive forecast is the best-chosen model. The forecasting tab is a fair comparison, not a better forecast.
- A flag is a click spike. Nothing in the repository yet shows that a flag means a shortage, a demand surge or late deliveries.
- Order and delivery files are not bundled, so the Recovery scenario uses assumed prices.

### Verify it yourself

```sh
python evaluate_agent.py                     # writes docs/agent_evaluation.md
python refresh.py --download                 # fetches the two verified JD.com files into data/
python evaluate_outcomes.py --data data      # flagged versus unflagged products on real orders and late deliveries
python supplyguard_cli.py alerts --limit 5   # read-only access to the flags
```

`evaluate_outcomes.py` refuses to write a report unless both input files match the published checksums. Its statistics (cluster-robust regression by product, a permutation test, and a late-rate comparison with the same clustering) were fixed before the first run. They were checked on simulated data: with no real effect they raised a false alarm 3.5% to 5.5% of the time across the four tests, and a planted effect was found 50 times out of 50.

### Use it from an AI assistant

`mcp_server.py` exposes five read-only tools: `list_alerts`, `get_case`, `investigate_case`, `compare_forecasts` and `known_limits`. None accepts SQL or writes anything.

```sh
pip install -r requirements-mcp.txt
python mcp_server.py        # stdio server for Claude Desktop, Claude Code and other MCP clients
```

### In 90 seconds

SupplyGuard watches daily product clicks, flags unusual spikes, and lets an analyst trace each one through traffic, catalog, inventory and history checks before comparing recovery options. I tested it against its own baselines. The filter does not beat a simple rule and the naive forecast wins. The tooling to check flags against real delivery outcomes is built, and the result will be published either way.

![Overview](docs/img/overview.jpg)
![Investigations](docs/img/investigations.jpg)

## Deploy the demo on Vercel

1. Open [New Project](https://vercel.com/new) and import [piyushT3003/SupplyGuard](https://github.com/piyushT3003/SupplyGuard).
2. Keep the repository root as the project directory. Use the **Other** framework preset and the checked-in defaults in `vercel.json`. Confirm that the production branch is `main`.
3. Select **Deploy**. No API key, database or environment variable is needed for this demo.

The build uses Node.js 24 and `npm run build`. It writes the self-contained application to `dist/index.html`, plus `og-image.jpg` for link previews, `robots.txt` and a `404.html` page. Link-preview tags use the production address that Vercel exposes during the build (`VERCEL_PROJECT_PRODUCTION_URL`), so they work on `*.vercel.app` and on a custom domain with no setup. To force a different address, add a `SITE_URL` environment variable such as `https://supplyguard.example.com`. All eight views use hash navigation. Vercel serves only the static output. The public demo performs investigations locally, stores reviews in the browser and uses a historical snapshot. To enable shared SQLite state and optional model calls, use the separate private server described below.

## Run locally

With Node.js 24 installed, clone and run the app.

```sh
git clone https://github.com/piyushT3003/SupplyGuard.git
cd SupplyGuard
npm start
```

Open [the local app](http://127.0.0.1:4173). The start command rebuilds the demo. Run `npm test` for the frontend suite. The Python tests require both requirements files and a built frontend.

## New in version 5

- **Follow an alert** on the opening screen links to a scroll-controlled three-step case study. The ship changes position and separates its container stacks as the story progresses. Use the three stage buttons for direct navigation. The first two stages use historical data. The third uses the simulator's current assumptions.
- **Explore alerts** in Overview or Investigations opens a 3D visual index of the 108 flagged SKU-days. Use the sphere or helix to browse. The sphere and helix are visual arrangements only. Use Timeline for a date and log-multiplier comparison. Choose a priority, then select a point or use the previous and next arrows. Enter opens that case when the canvas has focus.
- **PT → Motion** offers Cinematic, Light and Off. Light limits background motion. Off removes automatic scene movement and keeps direct interaction available. The pause button on the landing page and Overview is a shortcut. The operating system's reduced-motion preference takes priority on page load.
- The update adds scroll progress, pointer-responsive buttons, light ripples, animated detail panels and compatible-browser page transitions. No extra installation is required. See src/voyage.js, src/signals.js, src/experience.js and src/experience.css.


## Explore the 3D experience

Open **Explore in 3D** from the port or the **3D** button on the desktop dashboard. Drag the cargo ship with a mouse or finger, use the side, bow and deck presets or focus the canvas and press arrow keys. Scroll or use + and - to zoom. **Lift cargo** separates the stacks and **Reset** restores the default camera. **Guided tour** opens the three-stage analyst walkthrough. The vessel, water and globe illustrate the subject. They do not track physical shipments.

The port uses animated navigation lights, orbital trails and ocean highlights over the original maritime artwork. The 3D viewer uses a procedural mesh with 7,518 triangles, a real-time WebGL renderer with a water shader, and a Canvas fallback. The chapter illustrations use inline SVG. Demand uses the selected week's click counts and Evaluation uses the actual change in queue volume. The other illustrations are decorative.

Use the pause button on the port or Overview, or open the PT menu and choose Pause motion. The setting is saved in this browser. System reduced-motion preferences are respected on startup. Camera controls still work when paused.

New source modules are src/vessel.js for geometry, the camera and renderers, src/studio.js for section graphics and interactions, src/routes.js for the port, and src/studio.css and src/motion.css for layout and motion. No external graphics library or CDN is required.

## Analyst workspace

SupplyGuard helps an analyst decide which unusual demand signals warrant investigation, then compare responses under explicit assumptions. The bundled snapshot replays March 2018. It contains aggregated data and can run offline.

## Choose a launch mode

**Quick demo.** Run `npm run build` once, then open `dist/index.html` directly in recent Chrome or Edge. The standalone HTML is identical. No installation, passwords or keys are required. Browser storage under file URLs varies. Export reviews before changing browsers or moving files.

**Static hosting.** Deploy the source with `node bundle.cjs` and output directory `dist`. Netlify and Vercel configuration is included. For a local static web server install Node 24, then run `npm test` and `npm start`. Visit http://127.0.0.1:4173. Static mode has browser-only state, an automatic rules-based investigator and a limited local question parser. It has no shared database or model API.

**Private server in VS Code.** From the repository root, run `npm run build` first. With Python 3.13 or 3.14 installed, use the PowerShell terminal.

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements-server.txt
.\.venv\Scripts\python.exe run_local.py
```

Choose a password with 16 or more characters at the hidden prompt. Visit http://127.0.0.1:8000 and enter username **analyst** and your chosen password. Stop with Ctrl+C. The API reads the resulting single-page build. Server mode adds persistent SQLite reviews and decisions, audit events, a case agent and run metrics. The SQLite file remains when the server stops. The single password controls access to all stored state.

## Demonstrate the product in two minutes

1. Choose **Command center**. Ask “Which products lost coverage?” and open the priority case. The 10-day review covers March 22 through 31 independently of the daily cards.
2. On March 25, SKU **f52ec33325** had 2,080 clicks versus an average of 589.86 over the previous week. Its reported warehouse availability went from five centers to zero. Open **Trace the evidence**. This warrants checking feed completeness and outstanding orders. It does not establish a physical stockout.
3. In server mode choose **Ask server agent**. Inspect the tools used. Rate the recommendation, save a note and review the alert. Open **View network**, then select a region to inspect its distribution centers. The global landing globe is illustrative. The warehouse view uses actual region assignments and schematic positions.
4. Select **Compare plans**. In the default hypothetical case, 120 units per day for seven days against 170 in stock leaves 670 exposed. A two-day emergency purchase preserves up to 600 units. At ₹1,200 with a 35% contribution margin and ₹85,000 response cost, that is ₹167,000 net benefit. Increase transfer capacity to 800 units and compare the change. Select a day on the chart. Record a simulated approval or decline, then add a follow-up.
5. In **Demand**, show the out-of-time model comparison. Under **Evaluation**, run the evidence checks, explain the low proxy recall and tighten the queue thresholds. Use **Reports** to export a brief, history or print to PDF. **Fulfilment** has a labeled five-order example when source files are unavailable.

## Architecture and 12 improvements

| Capability | Implementation |
|---|---|
| 1. Data pipeline | DuckDB SQL validates the March replay and fills missing calendar days. Staged refresh and scheduled retries are available. |
| 2. Anomaly detection | A 120-tree Isolation Forest scores large increases against a frozen reference set. |
| 3. Automated triage | Each alert gets a priority, a next check and a trace of supporting observations. |
| 4. Investigation agent | A server-side, read-only SQLite tool set with optional two-call model routing and deterministic fallback. |
| 5. Evidence | Channel lift, anonymous share, recurrence, seller type, availability and optional order results separate observations from hypotheses. |
| 6. Network | Region drilldown, schematic 3D availability blocks and daily warehouse losses and gains. |
| 7. Delivery | A local worker or SQL audit handles duplicate packages, split lines, unknown outcomes and special promises. |
| 8. Forecasting | Eight one-day traffic methods with rolling error bands, WAPE, MAE and days better than the last-day baseline. |
| 9. Ask data | Local pattern matching for SKUs, dates, signals, recurring alerts and forecasts. No unrestricted text-to-SQL. |
| 10. Recovery | Four strategies, eight controls, daily service chart, net contribution, decision log and outcome notes. |
| 11. Evaluation and reporting | Evidence validation, proxy confusion matrix, analyst feedback, CSV, JSON, text and printable reports. |
| 12. Operations | Authentication, durable state, bounded investigations, metrics, Docker, CI and a last-good static build. |

The browser uses eight hash routes. Home opens at the root. Overview, Investigations, Demand, Fulfilment, Recovery, Evaluation and Reports use `#overview`, `#investigations`, `#demand`, `#operations`, `#recovery`, `#model` and `#reports`. Edit source files in src, then run `npm test`. The bundler embeds local artwork, scripts and JSON into one page. The Python server reads the same embedded snapshot on startup.

## Data and measurement

[JD.com MSOM source mirror](https://huggingface.co/datasets/a6687543/MSOM_Data_Driven_Challenge_2020/tree/main) · [Challenge documentation](https://qn1-next.xuetangonline.com/16644635737635.pdf)

The package includes derived summaries from clicks, users, SKU metadata, inventory and network. It excludes raw CSVs and customer records. Check upstream data terms before publishing derived data externally. Order and package records were unavailable when this release was prepared. No real delivery result or realized savings is claimed.

- 20,214,515 click rows read and 20,214,001 retained across 31,867 products. The user file contains 457,298 distinct profiles. Catalog coverage is 73 of 73 flagged products. Inventory covers 38 first-party products, with 136,079 source rows and 56 centers across eight regions. A missing record does not reveal units.
- Training used 50,177 eligible SKU-days on March 8–21. The March 22–31 replay has 38,231 eligible rows. A minimum of twice the prior seven-day mean and 100 extra clicks yields 683 candidates. Applying the 99th percentile of training anomaly scores leaves 108 flags across 73 products. This is 84.2% fewer reviews than the rule alone. The percentile measures rarity.
- The persistence check includes 629 candidates with an observed following day. A positive means the next day reached twice the original baseline. TP 69, FP 34, FN 370, TN 156. Precision 67.0%, recall 15.7%. The positive rate was 69.8%. The filtered set does not outperform the base rate on this proxy. Keep a separate persistence rule if missing sustained interest is costly. There are no ground-truth disruption labels.
- Eight one-day methods were compared. Last-day traffic won on March 8–21. Its March 22–31 walk-forward WAPE was 7.80% and MAE 58,454.9 clicks. Drift (3-day) scored 7.40% on the test days but was not the chosen method. No method beat last-day on more than 5 of the 10 test days. The test period has only ten days. A click forecast cannot establish sales.
- Scenario benefits are illustrative INR contribution, independent of JD.com historical prices. The best option maximizes preserved units times unit contribution less intervention cost. Unserved demand expires daily. Transfer lead time is adjustable. Emergency purchase assumes two days, 800 units and ₹85,000. Alternate supply assumes three days, 650 units and ₹55,000. Waiting is the zero-benefit baseline. Decisions record the highest-ranked plan and never purchase or reserve goods.

## Add the missing data without rebuilding clicks

In Fulfilment, **Fetch verified files** attempts two downloads totaling roughly 84 MB. The browser verifies SHA-256 and runs a local audit. Browser network policy or upstream access can prevent automatic download. The two CSV pickers are a fallback. Browser uploads remain local to the tab and do not rebuild the server snapshot.

For a reusable build with per-SKU order and late-value evidence, install Node 24 and run from the repository root.

```powershell
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe refresh.py --download
```

The importer downloads missing JD_order_data.csv and JD_delivery_data.csv to data, validates downloaded hashes, and uses the existing demand snapshot. Existing user-supplied files are treated as local inputs. Run with `--full --download` to fetch missing inputs for all seven tables and retrain. For local inputs use `--data "path-to-folder"`. Required full training files are JD_click_data.csv and JD_user_data.csv. Provide JD_sku_data.csv, JD_network_data.csv and JD_inventory_data.csv together or omit all three to reuse cached enrichment for an identical SKU set. Run `python build.py --data data` for an analytics-only rebuild, followed by `npm test`.

The scheduled form `python refresh.py --download --every-hours 24` retries failures and processes local files again. Existing downloads are reused. It does not turn the March dataset into a live feed. A refresh stages output and runs UI tests before replacing dist/index.html. Use one refresh process and restart the API after publication. Back up data, src/replay.json and dist/index.html before deployment. Restore the previous snapshot and restart to roll back.

The audit joins a single order summary to a single package summary. It uses final arrival for multi-package orders, excludes one-day promises with unknown hourly cutoffs, and reports invalid dates and missing completions separately. It cannot identify a completely absent additional package. Imported gross line value uses quantity times final unit price in CNY. Late-order value measures exposure.

## Optional model and deployment

The SQL agent works without a key. To opt in, provide **OPENAI_API_KEY** through the server environment and set **SG_ENABLE_AI** to **1** before starting it. **OPENAI_MODEL** defaults to gpt-4.1-mini. Only when you request a server investigation can aggregate counts, seller category, recent daily counts and warehouse or order summaries be sent to the provider. No notes, customer IDs or uploaded browser files are sent. The provider can choose a named read tool and a permitted follow-up. The server computes all numbers. Unavailable or invalid responses trigger the SQL fallback. The model never approves decisions or submits arbitrary SQL. Calls can incur usage charges. Set SG_INPUT_USD_M and SG_OUTPUT_USD_M to numeric rates per million tokens for an estimate at current configured rates. Failed requests with no usage metadata cannot be counted.

For Docker, set SUPPLYGUARD_PASSWORD to a long random password in your secret manager or terminal environment, then run

```sh
docker build -t supplyguard .
docker run --rm -p 127.0.0.1:8000:8000 -e SUPPLYGUARD_PASSWORD -v sgdata:/app/data supplyguard
```

For private hosting, use one replica and one worker, persistent writable storage at /app/data for UID 10001, and HTTPS at the edge. Preserve the public Host header. PORT defaults to 8000. SG_DB overrides the SQLite path. Use /healthz for health and authenticated /api/status for run and model-fallback counts, mean latency, tokens and cost. Rate limit login attempts at the edge. The application limits investigations to 12 per minute per process. Arrange SQLite online backups and test recovery. Never commit credentials. Static deployment has no authentication.

This is a single-operator portfolio application. It stores local copies of reviews on the device. Avoid confidential data. For team use add per-person authentication, role enforcement, versioned records, centrally managed secrets, external alerting and a retention policy. Do not use its decision log as a compliance record.

## Verification

Run `npm test` and `python -m unittest discover -s tests -v` with both requirements files installed. The model test uses mocked responses. For isolated environments without socket pairs the server tests support SG_SOCKETLESS_TESTS=1. Optional browser verification uses `python -m pip install playwright`, `python -m playwright install chromium` and `python tests/browser.py`. A GitHub Actions workflow includes the browser check. The release was tested with the JS harness and in-memory API, including numerical checks of the ship geometry and Canvas renderer. Live browser layout, GPU shader execution, Docker and live API calls were not verified here.
