-- Collapse line items and packages independently before joining.
CREATE TEMP TABLE sla AS
WITH lines AS (
  SELECT order_ID,try_cast(order_date AS date) AS dt,
    CASE WHEN regexp_full_match(trim(promise),'[0-9]+([.]0+)?') THEN try_cast(promise AS integer) END AS days,
    try_cast(quantity AS decimal(14,3)) AS qty,try_cast(final_unit_price AS decimal(16,4)) AS price
  FROM orders
), summaries AS (
  SELECT order_ID,min(dt) AS placed,min(days) AS days,
    count(dt)=count(*) AND count(distinct dt)=1 AND count(days)=count(*) AND count(distinct days)=1
      AND min(days) BETWEEN 1 AND 3650 AS valid,
    CASE WHEN count(qty)=count(*) AND count(price)=count(*) AND min(qty)>0 AND min(price)>=0
      THEN sum(qty*price) END AS order_value
  FROM lines GROUP BY order_ID
), packages AS (
  SELECT order_ID,count(*) AS packages,count(distinct package_ID) AS unique_packages,
         count(try_cast(arr_time AS timestamp)) AS received,
         min(try_cast(arr_time AS timestamp)::date) AS earliest,
         max(try_cast(arr_time AS timestamp)::date) AS latest
  FROM deliveries GROUP BY order_ID
), joined AS (
  SELECT order_ID,order_value,placed,days,valid,
    CASE WHEN valid AND days>1 THEN placed+days END AS due,
    CASE WHEN packages=unique_packages AND received=packages AND earliest>=placed THEN latest END AS completed,
    coalesce(packages,0) AS packages,coalesce(received,0) AS received
  FROM summaries LEFT JOIN packages USING(order_ID)
)
SELECT *, CASE WHEN NOT valid THEN 'invalid_promise_or_date'
               WHEN days=1 THEN 'excluded_special_promise'
               WHEN completed IS NULL THEN 'unknown_completion'
               WHEN completed>due THEN 'late' ELSE 'on_time' END AS status,
          CASE WHEN completed>due THEN completed-due END AS days_late
FROM joined;
