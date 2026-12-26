# Power BI report build specification

This file defines the semantic model and report layout so the dashboard can be recreated consistently in Power BI Desktop. The generated `.pbix` is intentionally not committed until the report is assembled and validated in Power BI Desktop.

## 1. Load data

Generate the CSVs first:

```bash
python -m src.generate_data --output data/raw --seed 42 --orders 25000
python -m src.validate_data --input data/raw
python -m src.transform_data --input data/raw --output data/processed
```

In Power BI Desktop, use **Get Data → Text/CSV** to import:
- `data/raw/orders.csv`
- `data/raw/stores.csv`
- `data/raw/products.csv`
- `data/raw/order_items.csv`
- `data/raw/sessions.csv`
- `data/raw/inventory_daily.csv`
- `data/processed/daily_delivery_kpis.csv`
- `data/processed/zone_delivery_kpis.csv`

Set `placed_at`, `delivered_at`, `session_at` as Date/Time; `snapshot_date` as Date; IDs as Text; amounts and durations as Decimal Number.

## 2. Model relationships

Create one-to-many, single-direction relationships:
- stores[store_id] → orders[store_id]
- products[product_id] → order_items[product_id]
- orders[order_id] → order_items[order_id]
- orders[order_id] → delivery_events[order_id] (if events are loaded)
- stores[store_id] → inventory_daily[store_id]
- products[product_id] → inventory_daily[product_id]

Create a dedicated Date table and relate it to orders[placed_at] (date-only key), sessions[session_at] and inventory_daily[snapshot_date]. Keep sessions separate from orders: the synthetic data does not contain a session-to-order key.

## 3. Core DAX measures

Create a calculated column on orders:

```DAX
Actual Delivery Minutes =
IF (
    orders[order_status] = "delivered" && NOT ISBLANK(orders[delivered_at]),
    DIVIDE(
        DATEDIFF(orders[placed_at], orders[delivered_at], SECOND),
        60
    )
)
```

Then create measures (see `measures.dax`):
- Total Orders
- Delivered Orders
- Cancelled Orders
- Cancellation Rate
- On-Time Deliveries
- On-Time Delivery Rate
- Average Delivery Minutes
- P90 Delivery Minutes
- Stockout Snapshot Rate
- Unavailable Item Line Rate
- Session Count
- Ordered Session Share

## 4. Report pages

### Page 1 — Executive pulse
- KPI cards: Total Orders, On-Time Delivery Rate, P90 Delivery Minutes, Cancellation Rate.
- Daily trend: delivered orders and on-time rate.
- Zone comparison: on-time rate by zone.
- Slicers: date, zone, store.

### Page 2 — Delivery performance
- Distribution: actual delivery minutes histogram.
- Matrix: zone/store with delivered orders, on-time rate, average and P90.
- Stacked bar: average preparation, dispatch and travel minutes by zone.
- Peak vs non-peak comparison.

### Page 3 — Fulfilment & inventory
- Cancellation rate by zone/store.
- Unavailable item lines by category/product.
- Stockout snapshot rate by category and zone.
- Table of products with highest unavailable-item share.

### Page 4 — Session outcomes
- Session outcome mix by channel and device.
- Ordered-session share by channel/device.
- Explicit note: session outcomes are not joined to order IDs; this is not attributed conversion or a customer-level funnel.

## 5. Visual and interpretation rules

Use a restrained editorial style: warm off-white canvas, charcoal text, one vivid lime accent, thin gridlines and compact typography. Keep the same definitions and denominators across pages. Display counts alongside percentages. Do not describe synthetic values as actual retailer performance.
