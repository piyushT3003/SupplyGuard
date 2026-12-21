-- SupplyGuard AI | synthetic delivery SLA smoke test (SQLite)
-- Run in a fresh in-memory database: sqlite3 :memory: < supplyguard_sla_smoke_test.sql
-- Or open the whole file in a SQLite editor and execute it as a script.
-- Output: five order rows, a summary (late rate 0.5), then a PASS/FAIL check.
-- No JD.com rows. Source semantics: Shen et al., Tables 4–5 and note 13,
-- https://qn1-next.xuetangonline.com/16644635737635.pdf#page=7
-- v1: promise > 1 is calendar days; promise = 1 has separate time cutoffs.
-- No package record or a missing recorded arrival => unknown completion.
-- Only observed, eligible orders count in the late-rate denominator.

CREATE TEMP TABLE order_lines (
  order_id TEXT NOT NULL,
  order_date TEXT,
  promise_days INTEGER,
  quantity INTEGER NOT NULL,
  final_unit_price NUMERIC NOT NULL
);
INSERT INTO order_lines VALUES
  ('A','2018-03-01',2,2,40),
  ('A','2018-03-01',2,1,20),
  ('B','2018-03-01',2,1,30),
  ('C','2018-03-01',2,1,70),
  ('D','2018-03-01',1,1,50),
  ('E','2018-03-01',2,1,60);

CREATE TEMP TABLE packages (
  order_id TEXT NOT NULL,
  package_id TEXT NOT NULL,
  arrival_date TEXT,
  PRIMARY KEY (order_id, package_id)
);
INSERT INTO packages VALUES
  ('A','A1','2018-03-03'),
  ('A','A2','2018-03-04'),
  ('B','B1','2018-03-03'),
  ('D','D1','2018-03-02'),
  ('E','E1','2018-03-03'),
  ('E','E2',NULL);

CREATE TEMP VIEW order_delivery_sla AS
WITH orders AS (
  SELECT order_id, MIN(order_date) AS order_date,
         MIN(promise_days) AS promise_days,
         SUM(quantity * final_unit_price) AS order_value,
         COUNT(*) = COUNT(order_date) AND COUNT(DISTINCT order_date) = 1
         AND COUNT(*) = COUNT(promise_days) AND COUNT(DISTINCT promise_days) = 1 AS consistent
  FROM order_lines GROUP BY order_id
), deliveries AS (
  SELECT order_id, COUNT(*) AS packages_recorded, COUNT(arrival_date) AS arrivals_recorded,
         CASE WHEN COUNT(*) = COUNT(arrival_date) THEN MAX(arrival_date) END AS completed_date
  FROM packages GROUP BY order_id
), joined AS (
  SELECT o.order_id, o.order_value, o.consistent, o.promise_days,
         CASE WHEN o.consistent AND o.promise_days > 1
              THEN DATE(o.order_date, '+' || o.promise_days || ' days') END AS promised_date,
         d.completed_date, COALESCE(d.packages_recorded, 0) AS packages_recorded,
         COALESCE(d.arrivals_recorded, 0) AS arrivals_recorded
  FROM orders o LEFT JOIN deliveries d USING (order_id)
)
SELECT order_id, order_value, promised_date, completed_date, packages_recorded, arrivals_recorded,
       CASE WHEN NOT consistent OR promise_days < 1 THEN 'invalid_promise_or_date'
            WHEN promise_days = 1 THEN 'excluded_special_promise'
            WHEN promised_date IS NULL THEN 'invalid_promise_or_date'
            WHEN completed_date IS NULL THEN 'unknown_completion'
            WHEN completed_date > promised_date THEN 'late'
            ELSE 'on_time' END AS sla_status,
       CASE WHEN completed_date > promised_date
            THEN CAST(JULIANDAY(completed_date) - JULIANDAY(promised_date) AS INTEGER) END AS days_late
FROM joined;

SELECT * FROM order_delivery_sla ORDER BY order_id;

CREATE TEMP VIEW sla_summary AS
SELECT SUM(sla_status = 'late') AS late_orders,
       SUM(sla_status = 'on_time') AS on_time_orders,
       SUM(sla_status = 'unknown_completion') AS unknown_orders,
       SUM(sla_status = 'excluded_special_promise') AS excluded_orders,
       SUM(sla_status = 'invalid_promise_or_date') AS invalid_orders,
       1.0 * SUM(sla_status = 'late') / NULLIF(SUM(sla_status IN ('late','on_time')), 0) AS late_rate,
       SUM(CASE WHEN sla_status = 'late' THEN order_value ELSE 0 END) AS late_order_value
FROM order_delivery_sla;

SELECT * FROM sla_summary;

WITH expected(order_id, order_value, sla_status, days_late) AS (
  VALUES ('A',100,'late',1), ('B',30,'on_time',NULL), ('C',70,'unknown_completion',NULL),
         ('D',50,'excluded_special_promise',NULL), ('E',60,'unknown_completion',NULL)
), actual AS (
  SELECT order_id, order_value, sla_status, days_late FROM order_delivery_sla
), unexpected AS (
  SELECT * FROM actual EXCEPT SELECT * FROM expected
), missing AS (
  SELECT * FROM expected EXCEPT SELECT * FROM actual
), naive AS (
  SELECT SUM(quantity * final_unit_price) AS inflated_value
  FROM order_lines JOIN packages USING(order_id) WHERE order_id = 'A'
)
SELECT CASE WHEN NOT EXISTS (SELECT 1 FROM missing) AND NOT EXISTS (SELECT 1 FROM unexpected)
                 AND (SELECT COUNT(*) FROM actual) = 5
                 AND (SELECT inflated_value FROM naive) = 200
                 AND late_orders = 1 AND on_time_orders = 1 AND unknown_orders = 2
                 AND excluded_orders = 1 AND invalid_orders = 0
                 AND late_rate = 0.5 AND late_order_value = 100
            THEN 'PASS' ELSE 'FAIL' END AS smoke_test
FROM sla_summary;

-- Evidence card from order A (synthetic):
-- Promised March 3; completed March 4; 2/2 package arrivals observed.
-- One day late; order value associated with late delivery: 100 (not revenue lost).
-- Package A2 arrived after the promise date. The reason for delay is not observed.
