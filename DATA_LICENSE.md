# Data licence

`products.js` and the files in `data/` are derived from [Open Food Facts](https://world.openfoodfacts.org), © Open Food Facts contributors, and are made available under the [Open Database License (ODbL) 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The single contents of the database are under the [Database Contents License (DbCL) 1.0](https://opendatacommons.org/licenses/dbcl/1-0/).

`data/off_india_20261223.csv.gz` holds the rows of the 2026-12-23 dump that list India as a country of sale, with a subset of the columns. `data/label_check.csv` adds the values we read from the pack photos.

Changes made in `products.js` (by `build_data.py`):

- kept only packaged foods and drinks sold in India that have a name and a total sugar value, one record per barcode;
- kept barcode, name, first brand, total sugars per 100 g or ml and pack size;
- read the pack size from the size text (g or ml) where possible;
- added a flag for records whose values contradict each other, and a mark for names or categories that suggest milk, leaving out plant-milk and cocoa powder categories.

No product photos or logos are included.
