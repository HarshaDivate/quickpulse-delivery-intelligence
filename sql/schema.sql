-- PostgreSQL 15+ schema. Load CSVs into staging tables or use COPY.
CREATE TABLE IF NOT EXISTS stores (
  store_id text PRIMARY KEY, store_name text NOT NULL, zone text NOT NULL,
  city text NOT NULL, capacity_band text
);
CREATE TABLE IF NOT EXISTS products (
  product_id text PRIMARY KEY, category text NOT NULL, unit_price numeric(10,2) NOT NULL CHECK(unit_price >= 0)
);
CREATE TABLE IF NOT EXISTS orders (
  order_id text PRIMARY KEY, customer_id text NOT NULL,
  store_id text NOT NULL REFERENCES stores(store_id), zone text NOT NULL,
  placed_at timestamptz NOT NULL, promised_minutes integer NOT NULL CHECK(promised_minutes > 0),
  order_status text NOT NULL CHECK(order_status IN ('delivered','cancelled')),
  subtotal numeric(12,2) NOT NULL CHECK(subtotal >= 0),
  prep_minutes numeric(8,2) NOT NULL, dispatch_minutes numeric(8,2) NOT NULL,
  travel_minutes numeric(8,2) NOT NULL, delivered_at timestamptz,
  is_peak boolean NOT NULL
);
CREATE TABLE IF NOT EXISTS order_items (
  order_item_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_id text NOT NULL REFERENCES orders(order_id),
  product_id text NOT NULL REFERENCES products(product_id),
  quantity integer NOT NULL CHECK(quantity > 0),
  unit_price numeric(10,2) NOT NULL,
  line_total numeric(12,2) NOT NULL,
  item_status text NOT NULL CHECK(item_status IN ('fulfilled','substituted','unavailable'))
);
CREATE TABLE IF NOT EXISTS delivery_events (
  event_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_id text NOT NULL REFERENCES orders(order_id),
  event_type text NOT NULL,
  event_at timestamptz NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
  session_id text PRIMARY KEY, customer_id text NOT NULL,
  session_at timestamptz NOT NULL,
  session_outcome text NOT NULL CHECK(session_outcome IN ('browsed','cart','checkout','ordered')),
  device text NOT NULL, acquisition_channel text NOT NULL
);
CREATE TABLE IF NOT EXISTS inventory_daily (
  snapshot_date date NOT NULL, store_id text NOT NULL REFERENCES stores(store_id),
  product_id text NOT NULL REFERENCES products(product_id),
  opening_units integer NOT NULL, units_sold integer NOT NULL,
  closing_units integer NOT NULL, stockout_flag boolean NOT NULL,
  PRIMARY KEY(snapshot_date,store_id,product_id)
);
CREATE INDEX IF NOT EXISTS idx_orders_placed_at ON orders(placed_at);
CREATE INDEX IF NOT EXISTS idx_orders_zone_placed ON orders(zone,placed_at);
CREATE INDEX IF NOT EXISTS idx_events_order_time ON delivery_events(order_id,event_at);
CREATE INDEX IF NOT EXISTS idx_sessions_time ON sessions(session_at);
