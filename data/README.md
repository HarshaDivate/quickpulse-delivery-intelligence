# Generated data

Run the generator to populate `raw/`, then run the transformation to populate `processed/`. Generated CSVs are intentionally excluded from Git to keep the repository reproducible and lightweight.

```bash
python -m src.generate_data --output data/raw --seed 42 --orders 25000
python -m src.validate_data --input data/raw
python -m src.transform_data --input data/raw --output data/processed
```
