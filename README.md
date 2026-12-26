# QUICKPULSE — Quick-Commerce Delivery Intelligence

**An end-to-end analytics engineering project** that simulates a quick-commerce network and analyzes delivery SLA, store fulfilment, inventory availability and customer-session outcomes.

> **Synthetic-data disclosure:** All records are generated locally for portfolio demonstration. They do not represent a real retailer, customers, riders or measured business performance.

## What this project answers

- Which zones and stores miss delivery promises most often?
- Is time lost in store preparation, dispatch handoff or last-mile travel?
- How do peak periods affect delivery performance?
- Where are cancellations, unavailable items and inventory stockouts concentrated?
- How do session outcomes vary by device and acquisition channel?

## Architecture

```text
Synthetic data generator (Python / NumPy / pandas)
                 |
                 v
        Raw CSV datasets
                 |
                 v
       Structural + KPI checks
                 |
                 v
        PostgreSQL star schema
                 |
                 v
       Analytical SQL / KPI layer
                 |
                 v
          interactive web dashboard
```

## Quick start

Python 3.10+:

```bash
python -m venv .venv
# Windows: .venv\\Scripts\\activate
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt

python -m src.generate_data --output data/raw --seed 42 --orders 25000
python -m src.validate_data --input data/raw
```

Generated files include stores, products, orders, order items, delivery events, sessions and a sampled daily inventory panel. See [data dictionary](docs/data-dictionary.md) and [KPI methodology](docs/methodology.md).

## SQL

1. Create a PostgreSQL database.
2. Run `sql/schema.sql`.
3. Import CSVs into the corresponding tables (use PostgreSQL `\copy` from psql; see below).
4. Run `sql/analysis.sql`.

Example import commands (run from repository root in psql):

```sql
\copy stores FROM 'data/raw/stores.csv' CSV HEADER;
\copy products FROM 'data/raw/products.csv' CSV HEADER;
\copy orders FROM 'data/raw/orders.csv' CSV HEADER;
\copy order_items(order_id,product_id,quantity,unit_price,line_total,item_status) FROM 'data/raw/order_items.csv' CSV HEADER;
\copy delivery_events(order_id,event_type,event_at) FROM 'data/raw/delivery_events.csv' CSV HEADER;
\copy sessions FROM 'data/raw/sessions.csv' CSV HEADER;
\copy inventory_daily FROM 'data/raw/inventory_daily.csv' CSV HEADER;
```

## Interactive dashboard

- **Executive overview:** delivered orders, on-time rate, median/P90 delivery time, cancellation rate and trend.
- **Delivery performance:** SLA by zone/store, peak comparison and stage-time decomposition.
- **Fulfilment & inventory:** cancellation, item unavailability and stockout concentration.
- **Session outcomes:** outcome mix by channel/device with explicit non-attribution caveat.

The interactive Vite dashboard lives in `dashboard/web`. It includes period and zone filters, operational KPI views, session outcome analysis and filtered CSV export. See [dashboard setup and data boundaries](dashboard/web/README.md). A separate Power BI build specification and DAX measures are retained under `dashboard/` for desktop recreation.

## Engineering practices

- Deterministic generation via a configurable random seed.
- Explicit grain and KPI definitions.
- Referential and business-rule validation.
- PostgreSQL constraints and analytical window functions.
- GitHub Actions workflow to regenerate and validate the dataset.

## Limitations

This is a portfolio simulation, not a production dispatch or forecasting system. Session outcomes are not linked to order IDs; inventory is a sampled daily panel; generated stage durations are assumptions. Do not present synthetic findings as real company outcomes.

## Repository structure

```text
src/                 Python generator and validation
sql/                 PostgreSQL schema and analytical queries
docs/                Data dictionary and KPI methodology
.github/workflows/   Automated pipeline validation
data/raw/            Generated locally (not committed)
dashboard/           Web dashboard, DAX measures and Power BI specification
```

MIT License.
