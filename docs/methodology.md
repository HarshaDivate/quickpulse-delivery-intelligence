# KPI methodology and analytical guardrails

## Delivery SLA

For delivered orders only:

- Actual delivery minutes = delivered_at − placed_at.
- On-time delivery = actual delivery minutes less than or equal to promised_minutes.
- On-time rate = on-time delivered orders / all delivered orders.
- P50/P90/P95 describe the distribution and expose long-tail delays that an average can hide.

Cancelled orders are excluded from delivery-time SLA but reported separately in cancellation rate. Always show the delivered-order denominator.

## Operational stage time

Preparation, dispatch handoff and travel durations are generated separately. Compare averages and percentiles by zone, store and peak flag. These are simulated stage durations, not observed telemetry.

## Fulfilment

- Cancellation rate = cancelled orders / all orders.
- Unavailable item rate = unavailable item lines / all item lines.
- Stockout rate = stockout rows / inventory snapshot rows.

Do not interpret an unavailable item line as an order cancellation; these are different grains.

## Customer funnel

Sessions have one exclusive terminal outcome (browsed, cart, checkout or ordered). Report distribution by channel/device and label it an outcome distribution. Because sessions are not linked to order IDs, do not claim a causal or user-level conversion attribution.

## Reproducibility

Run generator with the same seed and row count to recreate the same CSVs. The generated timestamps cover 1 Jan–31 Mar 2025. All synthetic assumptions are explicit and should be stress-tested before drawing business conclusions.
