-- Inputs are string-typed CSV views named clicks and profiles.
-- Use a semi-join to keep one row per click regardless of duplicate profile IDs.
CREATE TEMP TABLE daily AS
WITH events AS (
  SELECT try_cast(request_time AS timestamp)::date AS dt, sku_ID AS sku,
         channel, user_ID, user_ID IS NULL OR user_ID = '-' AS anon
  FROM clicks
)
SELECT dt,sku, count(*) AS n,
       countif(anon) AS anonymous,
       countif(NOT anon AND user_ID IN (SELECT user_ID FROM profiles)) AS matched,
       countif(channel='app') AS app, countif(channel='wechat') AS wechat,
       countif(channel='mobile') AS mobile, countif(channel='pc') AS pc
FROM events GROUP BY dt,sku;

CREATE TEMP TABLE series AS
WITH calendar AS (
  SELECT d::date AS dt FROM range(date '2018-03-01',date '2018-04-01',interval 1 day) t(d)
), products AS (
  SELECT sku,min(dt) AS first_seen FROM daily
  WHERE dt BETWEEN '2018-03-01' AND '2018-03-31' AND sku IS NOT NULL GROUP BY sku
)
SELECT dt,sku,first_seen,coalesce(n,0)::integer AS n,
       coalesce(anonymous,0)::integer AS anonymous,coalesce(matched,0)::integer AS matched,
       coalesce(app,0)::integer AS app,coalesce(wechat,0)::integer AS wechat,
       coalesce(mobile,0)::integer AS mobile,coalesce(pc,0)::integer AS pc,
       coalesce(n-app-wechat-mobile-pc,0)::integer AS others
FROM products CROSS JOIN calendar LEFT JOIN daily USING(dt,sku);

CREATE TEMP TABLE features AS
WITH lagged AS (
  SELECT *,avg(n) OVER hist AS baseline, stddev_pop(n) OVER hist AS sd,
         avg(app) OVER hist AS b_app, avg(wechat) OVER hist AS b_wechat,
         avg(mobile) OVER hist AS b_mobile, avg(pc) OVER hist AS b_pc,
         avg(others) OVER hist AS b_others,avg(anonymous) OVER hist AS b_anonymous
  FROM series WINDOW hist AS (PARTITION BY sku ORDER BY dt ROWS BETWEEN 7 PRECEDING AND 1 PRECEDING)
)
SELECT *,n-baseline AS lift,n/baseline AS ratio,
       (n-baseline)/greatest(sd,sqrt(baseline)) AS surprise
FROM lagged WHERE dt-first_seen>=7 AND baseline>=10 AND n>0;
