import tempfile
import unittest
from pathlib import Path
import pandas as pd
from src.generate_data import generate
from src.transform_data import transform

class PipelineTests(unittest.TestCase):
    def test_generator_creates_expected_files_and_unique_orders(self):
        with tempfile.TemporaryDirectory() as tmp:
            raw=Path(tmp)/"raw"
            generate(raw,seed=7,n_orders=500)
            orders=pd.read_csv(raw/"orders.csv")
            self.assertEqual(len(orders),500)
            self.assertTrue(orders.order_id.is_unique)
            self.assertTrue(set(orders.order_status).issubset({"delivered","cancelled"}))
            for name in ["stores","products","order_items","delivery_events","sessions","inventory_daily"]:
                self.assertTrue((raw/f"{name}.csv").exists())

    def test_transform_writes_dashboard_kpis(self):
        with tempfile.TemporaryDirectory() as tmp:
            raw=Path(tmp)/"raw"; processed=Path(tmp)/"processed"
            generate(raw,seed=9,n_orders=500)
            transform(raw,processed)
            daily=pd.read_csv(processed/"daily_delivery_kpis.csv")
            zones=pd.read_csv(processed/"zone_delivery_kpis.csv")
            self.assertGreater(len(daily),0)
            self.assertGreater(len(zones),0)
            self.assertTrue(daily.on_time_rate.between(0,100).all())
            self.assertTrue(zones.on_time_rate.between(0,100).all())

if __name__=="__main__": unittest.main()
