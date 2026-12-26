"""Create curated, dashboard-ready KPI extracts from generated CSVs."""
import argparse
from pathlib import Path
import pandas as pd

def transform(input_dir:Path, output_dir:Path)->None:
    output_dir.mkdir(parents=True,exist_ok=True)
    orders=pd.read_csv(input_dir/"orders.csv",parse_dates=["placed_at","delivered_at"])
    delivered=orders.loc[orders.order_status.eq("delivered") & orders.delivered_at.notna()].copy()
    delivered["actual_minutes"]=(delivered.delivered_at-delivered.placed_at).dt.total_seconds()/60
    delivered["on_time"]=(delivered.actual_minutes<=delivered.promised_minutes)
    delivered["order_date"]=delivered.placed_at.dt.date
    daily=(delivered.groupby("order_date",as_index=False)
        .agg(delivered_orders=("order_id","count"),avg_delivery_min=("actual_minutes","mean"),
             median_delivery_min=("actual_minutes","median"),on_time_rate=("on_time","mean")))
    daily["on_time_rate"]=(daily.on_time_rate*100).round(2)
    daily[["avg_delivery_min","median_delivery_min"]]=daily[["avg_delivery_min","median_delivery_min"]].round(2)
    daily.to_csv(output_dir/"daily_delivery_kpis.csv",index=False)
    zone=(delivered.groupby("zone",as_index=False)
        .agg(delivered_orders=("order_id","count"),avg_delivery_min=("actual_minutes","mean"),
             p90_delivery_min=("actual_minutes",lambda s:s.quantile(.90)),
             on_time_rate=("on_time","mean")))
    zone["on_time_rate"]=(zone.on_time_rate*100).round(2)
    zone[["avg_delivery_min","p90_delivery_min"]]=zone[["avg_delivery_min","p90_delivery_min"]].round(2)
    zone.to_csv(output_dir/"zone_delivery_kpis.csv",index=False)
    print(f"Wrote {len(daily)} daily and {len(zone)} zone KPI rows to {output_dir}")
def main():
    p=argparse.ArgumentParser()
    p.add_argument("--input",type=Path,default=Path("data/raw"))
    p.add_argument("--output",type=Path,default=Path("data/processed"))
    a=p.parse_args(); transform(a.input,a.output)
if __name__=="__main__": main()
