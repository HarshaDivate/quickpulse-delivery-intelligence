"""Generate a reproducible synthetic quick-commerce dataset."""
from __future__ import annotations
import argparse
from pathlib import Path
import numpy as np
import pandas as pd

def generate(output: Path, seed: int = 42, n_orders: int = 25000) -> None:
    rng = np.random.default_rng(seed)
    output.mkdir(parents=True, exist_ok=True)
    start = pd.Timestamp("2025-01-01")
    end = pd.Timestamp("2025-04-01")
    stores = pd.DataFrame({
        "store_id": [f"S{i:02d}" for i in range(1, 19)],
        "store_name": [f"Micro-fulfilment {i:02d}" for i in range(1, 19)],
        "zone": [f"Zone {(i-1)//3+1}" for i in range(1, 19)],
        "city": ["Bengaluru"] * 18,
        "capacity_band": rng.choice(["S", "M", "L"], 18, p=[.25,.5,.25])
    })
    products = pd.DataFrame({
        "product_id": [f"P{i:03d}" for i in range(1, 151)],
        "category": rng.choice(["Fresh", "Dairy", "Snacks", "Beverages", "Household", "Personal Care"], 150),
        "unit_price": np.round(rng.uniform(18, 650, 150), 2)
    })
    customers = [f"C{i:05d}" for i in range(1, 9001)]
    created = pd.to_datetime(rng.integers(start.value//10**9, end.value//10**9, n_orders), unit="s")
    created = pd.Series(created).sort_values().reset_index(drop=True)
    store_idx = rng.integers(0, len(stores), n_orders)
    store_ids = stores.store_id.to_numpy()[store_idx]
    zones = stores.zone.to_numpy()[store_idx]
    customer_ids = rng.choice(customers, n_orders)
    prep = np.clip(rng.normal(6.5, 2.2, n_orders), 1.5, 18)
    dispatch = np.clip(rng.normal(2.2, .9, n_orders), .5, 7)
    travel = np.clip(rng.normal(11.5, 4.8, n_orders) + (np.array([int(z[-1]) for z in zones])-3)*.7, 2, 35)
    promised = rng.choice([20, 25, 30, 35], n_orders, p=[.15,.35,.35,.15])
    total_minutes = prep + dispatch + travel
    placed = created
    ready = placed + pd.to_timedelta(prep, unit="m")
    dispatched = ready + pd.to_timedelta(dispatch, unit="m")
    delivered = dispatched + pd.to_timedelta(travel, unit="m")
    status = rng.choice(["delivered", "cancelled"], n_orders, p=[.955,.045])
    # Add realistic operational pressure on weekend evenings.
    peak = (created.dt.dayofweek >= 4) & (created.dt.hour >= 17) & (created.dt.hour <= 21)
    prep = prep + peak.to_numpy()*rng.uniform(0, 3, n_orders)
    total_minutes = prep + dispatch + travel
    ready = placed + pd.to_timedelta(prep, unit="m")
    dispatched = ready + pd.to_timedelta(dispatch, unit="m")
    delivered = dispatched + pd.to_timedelta(travel, unit="m")
    orders = pd.DataFrame({
        "order_id":[f"O{i:06d}" for i in range(1,n_orders+1)],
        "customer_id":customer_ids,"store_id":store_ids,"zone":zones,
        "placed_at":placed,"promised_minutes":promised,
        "order_status":status,"subtotal":np.round(rng.gamma(2.2, 180, n_orders),2),
        "prep_minutes":np.round(prep,2),"dispatch_minutes":np.round(dispatch,2),
        "travel_minutes":np.round(travel,2),"delivered_at":delivered.where(status=="delivered",pd.NaT),
        "is_peak":peak
    })
    # Item-level records: 1–5 items per order, with synthetic stockout substitution.
    item_counts = rng.integers(1,6,n_orders)
    item_order_idx = np.repeat(np.arange(n_orders), item_counts)
    product_idx = rng.integers(0,len(products),len(item_order_idx))
    qty = rng.integers(1,4,len(item_order_idx))
    item_rows = pd.DataFrame({
        "order_id":orders.order_id.to_numpy()[item_order_idx],
        "product_id":products.product_id.to_numpy()[product_idx],
        "quantity":qty,
        "unit_price":products.unit_price.to_numpy()[product_idx],
        "item_status":rng.choice(["fulfilled","substituted","unavailable"],len(item_order_idx),p=[.965,.025,.01])
    })
    item_rows["line_total"] = (item_rows.quantity*item_rows.unit_price).round(2)
    # Delivery lifecycle event log: timestamps are derived from stage durations.
    events = []
    for row in orders.itertuples(index=False):
        events.extend([
            (row.order_id,"placed",row.placed_at),
            (row.order_id,"ready_for_dispatch",row.placed_at+pd.Timedelta(minutes=float(row.prep_minutes))),
            (row.order_id,"dispatched",row.placed_at+pd.Timedelta(minutes=float(row.prep_minutes+row.dispatch_minutes))),
        ])
        if row.order_status == "delivered":
            events.append((row.order_id,"delivered",row.delivered_at))
        else:
            events.append((row.order_id,"cancelled",row.placed_at+pd.Timedelta(minutes=float(rng.uniform(2,15)))))
    event_df=pd.DataFrame(events,columns=["order_id","event_type","event_at"]).sort_values(["order_id","event_at"])
    # Sessions provide a genuine funnel denominator; each session has one terminal outcome.
    n_sessions=int(n_orders*1.45)
    session_time=pd.to_datetime(rng.integers(start.value//10**9,end.value//10**9,n_sessions),unit="s")
    session_status=rng.choice(["browsed","cart","checkout","ordered"],n_sessions,p=[.30,.27,.20,.23])
    sessions=pd.DataFrame({
        "session_id":[f"SS{i:07d}" for i in range(1,n_sessions+1)],
        "customer_id":rng.choice(customers,n_sessions),
        "session_at":session_time,"session_outcome":session_status,
        "device":rng.choice(["Android","iOS","Web"],n_sessions,p=[.68,.25,.07]),
        "acquisition_channel":rng.choice(["Organic","Paid Search","Referral","Push"],n_sessions,p=[.42,.25,.18,.15])
    })
    # Daily product/store stock snapshots; low-stock state is deliberately represented.
    dates=pd.date_range(start.normalize(),end.normalize()-pd.Timedelta(days=1),freq="D")
    inv=pd.MultiIndex.from_product([dates,stores.store_id,products.product_id],names=["snapshot_date","store_id","product_id"]).to_frame(index=False)
    inv["opening_units"]=rng.integers(8,70,len(inv))
    inv["units_sold"]=rng.integers(0,inv.opening_units.to_numpy()+8)
    inv["closing_units"]=(inv.opening_units-inv.units_sold).clip(lower=0)
    inv["stockout_flag"]=(inv.closing_units==0)
    # Keep the repository manageable while retaining a useful daily panel.
    inv=inv.sample(n=min(60000,len(inv)),random_state=seed).sort_values(["snapshot_date","store_id","product_id"])
    for name,df in [("stores",stores),("products",products),("orders",orders),("order_items",item_rows),("delivery_events",event_df),("sessions",sessions),("inventory_daily",inv)]:
        df.to_csv(output/f"{name}.csv",index=False)
    print(f"Generated {len(orders):,} orders, {len(item_rows):,} order items, {len(event_df):,} delivery events and {len(sessions):,} sessions in {output}")

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--output",type=Path,default=Path("data/raw"))
    parser.add_argument("--seed",type=int,default=42)
    parser.add_argument("--orders",type=int,default=25000)
    args=parser.parse_args()
    generate(args.output,args.seed,args.orders)

if __name__=="__main__": main()
