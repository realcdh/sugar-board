# Sugar Board

A web page that makes the sugar board CBSE asked its schools to put up, using the snacks and drinks their own students buy.

CBSE circular Acad-26/2025 asks all CBSE schools to put up a board showing the recommended daily sugar intake, the sugar in common foods, the health risks and better alternatives. Sugar Board turns the names of those products into one A3 sheet with all four, drawn in teaspoons against daily limit lines by age.

It runs in the browser without a server, an account or an API key, and it calls no AI.

## Open it

https://realcdh.github.io/sugar-board/

You can also double-click `index.html`, or serve the folder from any static host.

## Try it in one minute

1. The board at the bottom already shows six example products.
2. Press "These six are examples. Start my own board".
3. Type `Coca-Cola`, pick the first record, compare the two numbers with a bottle, press "Matches my pack". No bottle at hand? Compare with a photo of the pack and press "Matches a photo of the pack", or press "Add without checking".
4. Type `Limca`. The record is a 1000 ml sharing pack, so the tool asks how much one student has.
5. Type something that is not there, such as `zzzz`. Copy the two numbers from the pack by hand.
6. Press "Print A3".

A barcode (8 to 14 digits) that is not in the bundled list is looked up on Open Food Facts when you press Enter. That is the only request the page ever sends.

## The numbers on the board

- 1 teaspoon = 4 g of sugar.
- Daily limit lines: 17 g (ages 4-6), 21 g (7-9), 26 g (10-12), 30 g (13-18). **These are our calculation, not official gram values**: 5% of daily energy (ICMR-NIN) ÷ 4 kcal per g, lower of girls and boys from age 10. The 5% is the limit named in the CBSE circular. It is the stricter of two WHO levels: WHO strongly recommends less than 10%, and suggests less than 5% for further benefit.
- Total sugars are shown. Products marked * may include the sugar milk has by itself, which the WHO limit does not count. The mark is set from words such as milk, lassi, curd and chocolate in the name and category. Fruit drinks, juice and honey get no mark, because the limit does count their sugar.
- ✓ means someone checked the value on the pack. (✓) means it was checked on a photo of the pack. ○ means it is open data that nobody checked. The key under the board lists only the marks that are on it.
- The six example products carry (✓): their values were read from pack photos on Open Food Facts.

## Data and licences

Product data: [Open Food Facts](https://world.openfoodfacts.org) contributors, dump of 2026-12-23, ODbL 1.0 (single contents: DbCL 1.0). See `DATA_LICENSE.md`. Code: MIT, see `LICENSE`.

The `data` folder holds the India extract that `products.js` is built from, the 73 search checks, and the 48 records that were compared with pack photos. The page itself does not load it.

## How accurate is the open data

| Check | Result |
|---|---|
| 50 common products, chosen before opening the data: in the open data with a sugar value and pack size | 50 of 50 |
| The same 50 names typed into this page: at least one record comes up | 48 of 50 at first, 50 of 50 after two search fixes |
| Total sugars per 100 g or ml against the pack photo, random packaged foods and drinks with photos (right = within 10% or 0.5 g) | 40 of 43 |
| Added sugars, same records | 26 of 33 |
| Single-serve packs off by 4 g (one teaspoon) or more | 0 of 19 |
| 30 further product names: first search result is the right product (judged by eye) | 26 of 30 |

The two misses were faults of the search, so 50 of 50 is a repair and not a second test. The filter that hides "light" and "diet" versions also hid names such as "Orange Delight" (46 products), and "aam" now also finds "mango". Test 8-2 in `test.mjs` covers both.

Because added sugar was less reliable, the board uses total sugars. Because 3 of 43 total-sugar values were wrong, the tool has a "check the pack" step.

## Limits

- The bundled list covers packaged foods and drinks sold in India that have a sugar value. Staples such as bread and spice mixes are in it too. It can include discontinued products.
- Pack sizes and recipes differ. Check yours.
- The mismatch warning only catches values that contradict each other within one record. A wrong value can pass it.
- Name search works on the bundled list only.
- The board holds 10 products and is saved in this browser only.

## Rebuild the data and run the tests

    python3 build_data.py
    node test.mjs

The extract in `data/off_india_20261223.csv.gz` has, among others, these Open Food Facts columns for products sold in India: code, product_name, quantity, product_quantity, brands, categories_en, energy-kcal_100g, carbohydrates_100g, sugars_100g, added-sugars_100g.

## Not affiliated

This project is not connected with CBSE, Open Food Facts or any brand on the board. Product names are used only to say which pack is meant.

## Use of AI

This prototype and its documentation were developed with AI coding assistance (Claude Code). The running tool calls no AI.
