# QUICKPULSE Web Dashboard

A static, client-side analytics interface for the QUICKPULSE synthetic quick-commerce simulation.

## Run locally

```bash
npm install
npm run dev
```

Create a production build with `npm run build`; Vite writes the site to `dist/`.

## Data contract

The web experience creates a deterministic, seeded simulation in the browser (25,000 orders and 36,250 sessions; seed 42). Filters and KPI calculations run locally. Export CSV downloads the currently filtered order records.

The Python pipeline in `../../src` remains the canonical reproducible data-engineering implementation, with PostgreSQL schema, analytical SQL, validation and CI. The browser model is a self-contained presentation dataset with matching business concepts, not a live database connection or a claim that browser-generated records are the exact Python CSV rows.

All records and metrics are synthetic. They do not describe a real retailer, customer, delivery fleet or measured business outcome. The session outcome page is not an attributed conversion funnel because the data has no session-to-order key.

## Deployment

Vercel project root: `dashboard/web`  
Framework: Vite  
Build command: `npm run build`  
Output directory: `dist`

No secrets or external database credentials are required for this static demonstration.
