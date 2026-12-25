# Sugar Board

[![checks](https://github.com/realcdh/sugar-board/actions/workflows/check.yml/badge.svg)](https://github.com/realcdh/sugar-board/actions/workflows/check.yml)

A web page that makes the sugar board CBSE asked its schools to put up, using the snacks and drinks their own students buy.

CBSE circular Acad-26/2025 asks all CBSE schools to put up a board showing the recommended daily sugar intake, the sugar in common foods, the health risks and better alternatives. Sugar Board turns the names of those products into one A3 sheet with all four, drawn in teaspoons against daily limit lines by age.

It runs in the browser without a server, an account or an API key, and it calls no AI.

## Open it

https://realcdh.github.io/sugar-board/

You can also double-click `index.html`, or serve the folder from any static host.

### A finished board in one click

[The three-drink board from the Gurgaon report](https://realcdh.github.io/sugar-board/#b=WzEsIkRlbGhpIFB1YmxpYyBTY2hvb2wgR3VyZ2FvbiIsIldhdGVyLCBwbGFpbiBtaWxrLCBmcmVzaCBmcnVpdCIsW1siRnJvb3RpIiwxNS42LDIwMCwibWwiLDAsMl0sWyJQZXBzaSIsMTAuOSwyMDAsIm1sIiwwLDJdLFsiU3ByaXRlIiw5LjgsMjAwLCJtbCIsMCwyXV1d) — nothing to type, press "Print A3". The whole board rides in the link, so any board you make can be sent to a colleague the same way with "Copy a link to this board".

`checks/walkthrough.py` opens that link on the published page in a cold browser at 360, 768 and 1440 px wide; `checks/walkthrough.json` holds what it measured each time: the load, the drawn board, the one A3 page at 420 x 297 mm, three products found and added with the network switched off, and the link the page hands out opening the same board again.

## Try it in one minute

1. The board at the bottom already shows six example products.
2. Press "These six are examples. Start my own board".
3. Type `Coca-Cola`, pick the first record, compare the two numbers with a bottle, press "Matches my pack". No bottle at hand? Compare with a photo of the pack and press "Matches a photo of the pack", or press "Add without checking".
4. Type `Limca`. The record is a 1000 ml sharing pack, so the tool asks how much one student has.
5. Type something that is not there, such as `zzzz`. Copy the two numbers from the pack by hand.
6. Press "Print A3", or "Copy a link to this board" to send it on.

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

### The board draws total sugars, the limit is about added sugar

The daily lines come from a recommendation about added sugar, so the two have to be close for the board to mean anything. On the 218 single-serve drinks counted here (no milk, no chocolate), 170 records also give an added-sugar value. On those, added sugar is 90.5% of total sugar at the median, and on 67 of them the two are the same number. The three drinks on the example board say so on their own labels: Pepsi 10.9 g and Sprite 9.8 g per 100 ml are all added sugar, and Frooti's label splits 15.6 g into 14.2 g added and 1.4 g fruit sugar.

The gap still matters at the edge. Counting total sugars, 146 of the 218 drinks go over the 17 g line for ages 4 to 6; counting added sugar on the 170 records that carry it, 85 of them do, against 116 of the same 170 on total sugars. The board shows total sugars because added sugar matched the pack photo in only 26 of 33 records, and the sheet says which number it is drawing. Run `python3 -I checks/added_vs_total.py data/off_india_20261223.csv.gz .` to repeat the count.

## What the page takes over

On 25 December 2026 I made the same three-drink board by hand to see what is left to the tool. Reading the three pack labels and working out 200 ml of each took a couple of minutes. Drawing was where it went wrong: I set the spoon rows and the limit lines on two different scales, so the finished sheet put Frooti's 31.2 g at about 25 g, 1.4 spoons short and on the wrong side of the 30 g line. Pepsi and Sprite happened to land right. The page draws the rows and the lines off one scale, `axisX` in `core.js`, which check 20 in `test.mjs` holds to it, so that mistake cannot happen, and it marks how each value was checked. Both sheets are in `checks/`: `board_by_hand.svg` with its rendering, and `board_from_the_page.png`.

## Limits

- The bundled list covers packaged foods and drinks sold in India that have a sugar value. Staples such as bread and spice mixes are in it too. It can include discontinued products.
- Pack sizes and recipes differ. Check yours.
- The mismatch warning only catches values that contradict each other within one record. A wrong value can pass it.
- Name search works on the bundled list only.
- The board holds 10 products and is saved in this browser only.

## Rebuild the data and run the tests

    python3 build_data.py
    node test.mjs                    # 22 checks
    python3 -I checks/reproduce.py   # every figure in the write-up, recomputed from data/
    python3 -I checks/walkthrough.py  # the published page, measured (needs playwright)

The extract in `data/off_india_20261223.csv.gz` has, among others, these Open Food Facts columns for products sold in India: code, product_name, quantity, product_quantity, brands, categories_en, energy-kcal_100g, carbohydrates_100g, sugars_100g, added-sugars_100g.

## Every figure, recomputed from this repository

`python3 -I checks/reproduce.py` reads the data in `data/` and recomputes all 16 figures quoted in the write-up, printing claim, quoted value and computed value side by side. It exits non-zero if one of them disagrees, and the `figures` job in `.github/workflows/check.yml` runs it on every push and once a day.

| Claim | Where it comes from |
|---|---|
| 5,625 products, 1,270 single-serve, 325 drinks, 219 over the 17 g line | `checks/reproduce.py` from `data/off_india_20261223.csv.gz` |
| 146 of 218 no-milk drinks over it, 29 over the WHO 10% line of 34 g | the same script, same data |
| added sugar 90.5% of total at the median, 116 to 85 over the line | the same script, same data |
| 40 of 43 total-sugar values and 26 of 33 added-sugar values matched the pack photo | the same script from `data/label_check.csv` |
| 17, 21, 26, 30 g daily lines | the same script, from the ICMR-NIN energy figures named above |
| the search finds the right record for all 73 checked names | `node test.mjs`, check 8, from `data/search_expected.csv` |
| rows and limit lines share one scale | `node test.mjs`, check 20, which also refuses any `app.js` that maps the axis itself |
| a board survives the trip through a link, and a changed link is refused | `node test.mjs`, checks 18 and 19 |

## Not affiliated

This project is not connected with CBSE, Open Food Facts or any brand on the board. Product names are used only to say which pack is meant.

## Use of AI

This prototype and its documentation were developed with AI coding assistance (Claude Code). The running tool calls no AI.
