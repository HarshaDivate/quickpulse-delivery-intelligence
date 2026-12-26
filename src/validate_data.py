"""Run structural and business-rule checks against generated CSV files."""
import argparse
from pathlib import Path
import pandas as pd

REQUIRED={
 "orders":["order_id","customer_id","store_id","placed_at","promised_minutes","order_status","delivered_at"],
 "order_items":["order_id","product_id","quantity","unit_price","line_total","item_status"],
 "delivery_events":["order_id","event_type","event_at"],
 "sessions":["session_id","customer_id","session_at","session_outcome"],
 "stores":["store_id","zone"],"products":["product_id","unit_price"],
 "inventory_daily":["snapshot_date","store_id","product_id","closing_units","stockout_flag"]
}
def validate(folder:Path)->int:
    errors=[]
    frames={}
    for name,cols in REQUIRED.items():
        path=folder/f"{name}.csv"
        if not path.exists(): errors.append(f"Missing file: {path}"); continue
        df=pd.read_csv(path)
        frames[name]=df
        missing=set(cols)-set(df.columns)
        if missing: errors.append(f"{name}: missing columns {sorted(missing)}")
        if df.empty: errors.append(f"{name}: file is empty")
    if "orders" in frames:
        o=frames["orders"]
        if o.order_id.duplicated().any(): errors.append("orders: duplicate order_id")
        if (o.promised_minutes<=0).any(): errors.append("orders: non-positive promise")
        if (o.subtotal<0).any(): errors.append("orders: negative subtotal")
        if not set(o.order_status).issubset({"delivered","cancelled"}): errors.append("orders: invalid status")
    if "order_items" in frames:
        i=frames["order_items"]
        if (i.quantity<=0).any(): errors.append("order_items: quantity must be positive")
        if not (i.line_total.round(2)==(i.quantity*i.unit_price).round(2)).all(): errors.append("order_items: line_total mismatch")
    if "delivery_events" in frames and "orders" in frames:
        e=frames["delivery_events"]
        unknown=set(e.order_id)-set(frames["orders"].order_id)
        if unknown: errors.append(f"delivery_events: {len(unknown)} orphan order IDs")
    if "inventory_daily" in frames:
        inv=frames["inventory_daily"]
        if (inv.closing_units<0).any(): errors.append("inventory_daily: negative closing stock")
        if not (inv.stockout_flag==(inv.closing_units==0)).all(): errors.append("inventory_daily: stockout flag mismatch")
    if errors:
        print("VALIDATION FAILED")
        for err in errors: print(f" - {err}")
        return 1
    print("VALIDATION PASSED")
    for name,df in frames.items(): print(f" - {name}: {len(df):,} rows")
    return 0
def main():
    p=argparse.ArgumentParser(); p.add_argument("--input",type=Path,default=Path("data/raw"))
    raise SystemExit(validate(p.parse_args().input))
if __name__=="__main__": main()
