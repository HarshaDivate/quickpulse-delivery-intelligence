# Data dictionary

All data is synthetic, generated locally with NumPy and pandas. Fixed seed = 42 makes the default run reproducible.

| File | Grain | Purpose |
|---|---|---|
| stores.csv | one row/store | Store, zone, city and capacity band |
| products.csv | one row/product | Product category and unit price |
| orders.csv | one row/order | Customer, store, timestamps, promise, status and stage durations |
| order_items.csv | one row/order-product line | Quantity, line value and fulfilment outcome |
| delivery_events.csv | one row/order event | Lifecycle event timestamps |
| sessions.csv | one row/session | Mutually exclusive funnel endpoint, device and channel |
| inventory_daily.csv | one row/date-store-product sample | Opening, sold, closing units and stockout flag |

## Important fields

- `promised_minutes`: promised duration from order placement to delivery.
- `prep_minutes`: placement to ready-for-dispatch duration.
- `dispatch_minutes`: ready-for-dispatch to dispatch duration.
- `travel_minutes`: dispatch to delivery duration.
- `is_peak`: synthetic peak-period indicator for weekend evening demand.
- `session_outcome`: mutually exclusive endpoint of a session. It is not a timestamped event funnel; use outcome share and stage conversion with care.
- `item_status`: fulfilled, substituted or unavailable.
- `stockout_flag`: true when sampled daily closing inventory is zero.

## Caveats

Inventory is a sampled daily panel, not a full stock ledger. Session outcomes are generated independently of orders, so session-to-order conversion is a simulated funnel indicator and cannot be joined to order IDs. Delivery events are a simplified lifecycle log. No personally identifiable or real customer data is included.
