-- 1. Delivery SLA: only completed deliveries are eligible for delivery-time SLA.
WITH delivered AS (
 SELECT order_id, zone, store_id, placed_at,
        EXTRACT(EPOCH FROM (delivered_at-placed_at))/60.0 AS actual_minutes,
        promised_minutes
 FROM orders WHERE order_status='delivered' AND delivered_at IS NOT NULL
)
SELECT zone, COUNT(*) AS delivered_orders,
       ROUND(100.0*AVG((actual_minutes<=promised_minutes)::int),2) AS on_time_pct,
       ROUND(AVG(actual_minutes)::numeric,2) AS avg_delivery_min,
       ROUND((PERCENTILE_CONT(.50) WITHIN GROUP (ORDER BY actual_minutes))::numeric,2) AS p50_min,
       ROUND((PERCENTILE_CONT(.90) WITHIN GROUP (ORDER BY actual_minutes))::numeric,2) AS p90_min,
       ROUND((PERCENTILE_CONT(.95) WITHIN GROUP (ORDER BY actual_minutes))::numeric,2) AS p95_min
FROM delivered GROUP BY zone ORDER BY on_time_pct;

-- 2. Where does operational time accumulate?
SELECT zone, COUNT(*) AS orders,
       ROUND(AVG(prep_minutes),2) AS avg_prep_min,
       ROUND(AVG(dispatch_minutes),2) AS avg_dispatch_min,
       ROUND(AVG(travel_minutes),2) AS avg_travel_min,
       ROUND(AVG(prep_minutes+dispatch_minutes+travel_minutes),2) AS avg_total_min
FROM orders WHERE order_status='delivered'
GROUP BY zone ORDER BY avg_total_min DESC;

-- 3. Peak vs non-peak service comparison.
SELECT is_peak, COUNT(*) AS delivered_orders,
       ROUND(AVG(prep_minutes+dispatch_minutes+travel_minutes),2) AS avg_total_min,
       ROUND(100.0*AVG(((prep_minutes+dispatch_minutes+travel_minutes)<=promised_minutes)::int),2) AS on_time_pct
FROM orders WHERE order_status='delivered' GROUP BY is_peak ORDER BY is_peak DESC;

-- 4. Store performance with a window-function rank.
WITH store_kpis AS (
 SELECT store_id, zone, COUNT(*) AS delivered_orders,
        AVG(prep_minutes+dispatch_minutes+travel_minutes) AS avg_total_min,
        AVG(((prep_minutes+dispatch_minutes+travel_minutes)<=promised_minutes)::int)*100 AS on_time_pct
 FROM orders WHERE order_status='delivered' GROUP BY store_id,zone
)
SELECT *, DENSE_RANK() OVER(PARTITION BY zone ORDER BY on_time_pct DESC) AS zone_rank
FROM store_kpis ORDER BY zone,zone_rank;

-- 5. Funnel outcome distribution. Outcomes are mutually exclusive session endpoints.
SELECT session_outcome, COUNT(*) AS sessions,
       ROUND(100.0*COUNT(*)/SUM(COUNT(*)) OVER(),2) AS share_pct
FROM sessions GROUP BY session_outcome ORDER BY
 CASE session_outcome WHEN 'browsed' THEN 1 WHEN 'cart' THEN 2 WHEN 'checkout' THEN 3 ELSE 4 END;

-- 6. Cancellation and item availability.
SELECT zone, COUNT(*) AS total_orders,
       COUNT(*) FILTER(WHERE order_status='cancelled') AS cancelled_orders,
       ROUND(100.0*COUNT(*) FILTER(WHERE order_status='cancelled')/COUNT(*),2) AS cancellation_pct
FROM orders GROUP BY zone ORDER BY cancellation_pct DESC;

SELECT product_id, COUNT(*) AS item_lines,
       ROUND(100.0*COUNT(*) FILTER(WHERE item_status='unavailable')/COUNT(*),2) AS unavailable_pct
FROM order_items GROUP BY product_id HAVING COUNT(*)>=50 ORDER BY unavailable_pct DESC;

-- 7. Repeat customer behaviour among the generated order population.
WITH customer_orders AS (
 SELECT customer_id, COUNT(*) AS order_count FROM orders GROUP BY customer_id
)
SELECT CASE WHEN order_count=1 THEN '1 order' WHEN order_count=2 THEN '2 orders' ELSE '3+ orders' END AS cohort,
       COUNT(*) AS customers
FROM customer_orders GROUP BY 1 ORDER BY 1;
