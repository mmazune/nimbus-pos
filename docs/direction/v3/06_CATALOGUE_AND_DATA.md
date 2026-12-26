# 06 · The drinks and menu catalogue, and the data Nimbus collects and may sell

Written 26 Dec 2026. Read with `00_DIRECTION.md`. Decisions V3-18, V3-34 and O9 bind this document. Nothing here is built. Marks: [V] seen, [2H] second-hand, [PK] from memory, [P] proposal, UNKNOWN.

## In short
1. **The catalogue and the data product are one feature.** A master list of drinks sits above every Business; each branch links its own items to it. Without that link, stock from two clients cannot be added up (D1 "did not ask" item 6 [V]; W7 §0 item 2).
2. **The ladder is category → sub-category → brand → variant → pack → serve. The master never holds a price.** A seed exists (411 drink rows, 61 cocktail recipes, 85 food rows), but only 119 of the 411 drink rows (29 %) were seen on a page, and pack sizes are mostly from memory (W7 §7; seed, "What is weak"). It is checked against one distributor's price list and by a bartender before any venue uses it.
3. **Moses's three flows each get one screen and one right.** The bartender ticks items in a category and adds them as drafts. Finance types what the venue pays and what it charges, and sees the margin. An item with no price cannot be sold.
4. **What is collected is stock movement and volume, in millilitres of a master product.** No guest, staff or owner data ever enters the data set, and no venue's price leaves the venue. Selling personal data is a crime in Uganda: a fine of up to UGX 4,900,000, up to 10 years in prison, or both (GC §9.5 [V]).
5. **Three consent levels, asked plainly, never pre-ticked, set only by an Owner.** Grouped figures are published only with at least 5 venues, 3 owners and no venue above 35 % of a cell (V3-18).
6. **The order of products:** event sponsor report (first event) → named-venue deal (first venue) → free "How you compare" (about 10 venues) → grouped panel (about 30 venues) (O9; W7 §10.5 [P]).
7. **No price for such data is known, anywhere.** No seller publishes one (W7 §1.1, UNKNOWN), and whether Ugandan drinks companies will pay is untested. Five buyer conversations and a lawyer's answers (O12) come before the grouped pipeline is built.

**Evidence.** W7 data product and catalogue (main) · W7 catalogue seed · W10 §4 · GC §9, §10, §12.2 · GE §2.9, §4, §5, §6, §8, §9 · W8 §3 (measures 92 to 97), §6, §8, §11.3 · GF §4.2, §4.4, §5.7, §8, §9, §12 · D1 §5.4, §5.5, §5.12, §7.1, "did not ask" · W5 §3.2, §3.7, §3.8, §3.23 · W3 §1E (measures E1 to E12) · W4 §12 · W6 §15 · GG §1 H, §2 rows 5, 8, 18, 35, 46, §3 grid 11, §4, §6, §7.4.

## What Moses asked
| Id | His words (short) | Answered in |
|---|---|---|
| H1 | "us collecting this data… how stock moves in all our restaurants… how many bottles they sold, what they used in their cocktails… so that we can sell this data to these companies" | Part B; rules CD18 to CD29; scenarios 19 to 35 |
| H2 | "menu items, especially drinks, defaults that they can add and remove… we don't need to add Uganda Waragi from scratch… gins, liquors, beers, local beers, international beers" | Part A (A1 to A6, A10 to A12); rules CD1 to CD17 |
| H3 | "they select a category and see all the things in the category… the bartender adds the menu items, then finance puts how much they buy and how much they sell, cost of goods, profit margins" | A7 "The three flows in Moses's words"; screens 1, 2 and 4 |

## What exists today
| Piece | State | Where |
|---|---|---|
| Menu items and stock items | Built, per Business and branch: `MenuItem` and `InventoryItem`. Nothing sits above the organisation | D1 "did not ask" item 6 [V] |
| How an item is sold | Built. Rule R12: sold as bought, as a measure, from a recipe, or not tracked. `recipes` module (1,521 lines) gives cost per dish | D1 §7.1, §8 [V] |
| Stock ledger and stores chain | Built. `StockMovement` is append-only with 14 types (receive, issue, sale, waste, staff meal, on the house, missing and so on); stock leaves on Send (`stock.service.ts:164`); `stock` module 4,970 lines, 38 routes | D1 §5.5 [V] |
| Goods received and cost | Built. `Delivery` and `DeliveryLine` keep a moving average cost and raise "cost changed" | D1 §5.4 [V] |
| Sold out from stock | Built. Three sources (by hand, counted-down number, stock), reset at day close (R19, R20) | D1 §7.1 [V] |
| Supplier on a delivery | Half-built. `Supplier` lives in accounts payable, not joined to deliveries; a purchase order holds the supplier's name as text | D1 §5.4 [V] |
| Export | Half-built. CSV for each of the 24 reports; no spreadsheet writer, no "all my data" export, no route for an outside buyer | D1 §5.12 [V] |
| Master product (brand, variant, pack, barcode) | Missing | D1 [V]; GG §3 grid 11 |
| Rights for "add from catalogue" and "price" | Missing. W5 proposes the keys; they are not among the 328 built | W5 §3.2 [P] |
| Consent flag, data-sharing record, a step that strips personal data | Missing | D1 "did not ask" item 5 [V] |
| Import from a spreadsheet or another POS; a job runner for the nightly extract (arrives in P2) | Missing | GF §4.4 [P]; D1 "did not ask" item 7 [V] |

## The design
**Words.** In the product the place is a **branch**. In the data product and the Nimbus console it is a **venue**: one branch of a Business (GG §2 row 5). A **cell** is one group of venues in one period: venue type × price tier × area. "Brand owner" is the drinks company; "Owner" is the venue's owner.

### Part A. The catalogue
#### A1. Structure
| Level | Held by | Fields (names) | Example |
|---|---|---|---|
| Category | Master | name, order, alcoholic flag | Spirits |
| Sub-category | Master | name, category | Gin |
| Brand | Master | name, country of origin, dated brand-owner links | Uganda Waragi |
| Variant (brand + variant = product) | Master | variant, ABV, flags (local or imported, flavoured, low or no alcohol), status, source, grade | Coconut, 40 % |
| Pack | Master | container, size in ml, returnable, units per case, status, start date | 750 ml glass; case of 12 |
| Serve | Branch (the master only suggests serve kinds for a pack) | serve kind, ml, "sold as" | Tot of 30 ml; whole bottle |

A beer has one serve (the bottle). A spirit bottle has several. A keg has glass sizes. A cocktail has no pack: it is a recipe that draws on packs (W7 §6.1).

**A2. Identifiers.** (1) A permanent master id for each brand owner, brand, product and pack, never reused; a merged row keeps its id as an alias pointing to the survivor (W7 §9.2 rule 4). (2) Barcodes (GTIN) sit on the pack, many per pack, each marked unit or case; one barcode points to one pack only. A barcode is a helpful extra key, never the only one: the same product can carry different barcodes by plant or import route and some local products have none (W7 §6.2 [PK]). None are seeded; they are scanned from real bottles at the first three venues (seed, weakness 5). (3) The brand-owner link is dated (brand, company, role, valid from, valid to), so a 2025 report credits the 2025 owner. This is needed now: Diageo agreed in December 2025 to sell its 65 % of EABL to Asahi, and whether that completed is UNKNOWN (W7 §2.1 [2H]). (4) A tax hint on the product (suggested EFRIS commodity code, tax category, excise flag) only pre-fills the branch's item tax map; the branch's accountant confirms it (GE T91). The code list was not checked [PK] (W7 §12 item 8).

**A3. Never in the master.** Selling price, cost price, margin, the wording on a menu, printer route, station, a branch's tot size, any venue's sales, any brewer's deal with a venue. Serve sizes, prices and wording belong to the branch (W7 §6.1, §9.2 rule 8).

#### A4. Records
| Record | Fields (names only) |
|---|---|
| `catalogue_company`, `catalogue_brand`, `catalogue_brand_owner` (W7 says catalogue_owner; renamed so "owner" keeps one meaning, GG §2 row 8) | company: name, kind, country · brand: name, origin · link: brand, company, role (owner, licensee, importer), valid_from, valid_to |
| `catalogue_product`, `catalogue_pack`, `catalogue_gtin` | product: brand, variant, category, sub_category, abv, flags, status, source, grade, tax_hint · pack: product, container, size_ml, returnable, units_per_case, status, valid_from · gtin: pack, gtin, level |
| `catalogue_ingredient`, `catalogue_recipe` with lines, `catalogue_food_template` | ingredient: generic name (gin, white rum, lime juice) · recipe: name, family, glass; line: ingredient or product, ml or count, tracked flag · food: category, dish, variants |
| `catalogue_suggestion` | from Business, typed name, size, barcode, state, decided_by, decided_at |
| `item_link` | Business item, pack, state, linked_by, linked_at; one override row per branch (V3-16) |
| `serve_setting`, `pouring_choice` | Business default and branch override: tot_ml, double_ml, wine_glass_ml, draught sizes, keg_yield_pct · branch, generic ingredient, product, valid_from, valid_to |
| Catalogue stamp on the sale line, frozen at Send | master pack id, sold_as, serve_ml, total_ml (beside the cost that V3-7 freezes) |
| `import_batch` | branch, sheet, rows read, rows accepted, rows rejected with reason, confirmed_by, undone_by (GF §12.1) |
| `venue_profile`, `promotion` | type, area, city, seats, standing capacity, price tier, hours, kitchen, music nights, pouring deal (private), chain or single, sole-trader flag · branch, brand or product, mechanic, start, end |
| `data_sharing`, `named_deal`, `share_log`, `venue_week` | Business, level, set_by, set_at, wording_version, history, branch exclusions · venue, brand owner, brands, dates, events, blocks shown, fee or credit, state · venue, report, version, period, date · venue, week, state, reason |

#### A5. States, and who moves each
| Record | States | Who moves it |
|---|---|---|
| Master product or pack | proposed → published → retired; merged (alias) | Nimbus catalogue editor only. Nothing is deleted |
| Suggestion | sent → accepted (linked for the venue), merged into an existing row, or declined with a reason | Sent by anyone who may add items; decided by the editor, target 2 working days (W7 §9.2 rule 2 [P]) |
| Item link | suggested (the system guessed) → linked (a person accepted) → verified (a barcode matched, or the editor accepted the suggestion). Side states: own item, needs review, rejected | Store keeper or manager accepts or rejects; the system sets "needs review" when a master row is merged or its pack changes |
| Menu item or cocktail from the catalogue | draft (no price) → for a cocktail, bound (every tracked line has a pouring brand) → priced → on sale → archived | Bartender or manager creates and binds; finance prices; manager archives. A recipe change follows W5's `recipe:edit` (always a second person) |
| Data sharing | not asked (treated as Level 0) → Level 0, 1 or 2; paused | An Owner only (O5) |
| Named deal | offered → accepted → live → ended; lapses after 14 days unanswered [P] | Offered by Nimbus or the venue; accepted by an Owner; ends on its date |
| Venue-week | eligible, or excluded with one reason | The pipeline |

#### A6. How a branch item links to a master item
| Branch item | Link | Counted in the data product |
|---|---|---|
| Straight product ("Nile Special") or a tot or glass ("JW Black (tot)") | One pack; one serve in ml | Yes |
| Cocktail ("Negroni") | Recipe lines, each bound to a product, with ml | Yes, line by line |
| Bundle (bottle service, beer bucket) | Several packs with quantities; included mixers leave stock at zero price with the reason "included in bottle service" (W7 §8.3 [P]) | Yes, part by part |
| House pour ("House red, glass") | A product the branch picks, dated, changeable | Yes |
| Own item ("Mama's ginger shot") | No master; marked "own item" | Category total only |
| Food | Template category, no brand | Category level only |

**Items not in the catalogue, and one link per Business.** A branch is never blocked: the person creates an own item on one screen and sells it as soon as it is priced. "Suggest for the catalogue" sends only the typed name, size and barcode to Nimbus, by the venue's own act; on acceptance the item is linked for the venue and its name, price and history do not change (W7 §9.2 rules 1 to 2). Nimbus staff see unsuggested unlinked items only as a count and a value total, never as a list (GE §5 rule 2). GG grid 11 left "one mapping for the group or one per branch" open; under V3-16 the link sits on the Business's item and a branch may hold one override row.

#### A7. The three flows in Moses's words
| His words | Who | Screen | Right (W5 short names; shipped with the `pos:` prefix) | Result |
|---|---|---|---|---|
| "they select a category and see all the things in the category" | Bartender, store keeper, manager | 1. Add from catalogue | `menu:catalogue:import` | Every product in the category, most common in Uganda first, each with a tick box; search on top |
| "the bartender adds the menu items" | Bartender (or manager) | 1. Add from catalogue; 4. Add a cocktail | `menu:catalogue:import`, `menu:item:create` | "Add 14 items" makes 14 drafts with pack and default serves and no price. They join "Needs price". The till shows "Not priced yet: ask a manager" |
| "then finance puts how much they buy and how much they sell" | Accountant; also manager and Owner | 2. Price and cost sheet | `menu:item:price:edit` (accountant: up to 20 % change at once, a second person above it), `stock:delivery:cost:edit`, `cost:margin:view` | The item moves to priced and can be sold |

**Ruling on the bartender.** W5 §3.2 makes the bartender ask a manager each time; W7 §9.1 lets them create at once; GG §1 H3 asked for a ruling. This document follows Moses's words: by default the bartender adds drafts without asking. The control is that a draft cannot be sold until a second person prices it, and the right can be taken from any one person (owner decision CD-O1).

**The margin view finance sees** (every ratio on net sales before VAT, V3-3; the label on screens is "net sales ex VAT"). One row per item and serve: cost per serve (moving average cost of the pack × serve ml ÷ pack ml, keg yield applied; typed and marked "typed" if no delivery exists yet, D1 §5.4) · selling price in whole shillings, VAT included · net price before VAT (price ÷ 1.18 where the legal entity is VAT-registered) · margin in UGX and % of net price · pour cost % (cost ÷ net price, W3 measure E1) · flags: price zero, price below cost, cost changed since the price was set, margin under the branch's target. Worked example with made-up prices [P]: a 750 ml bottle at UGX 60,000 and a 30 ml tot give UGX 2,400 a tot; sold at UGX 6,000 the net price is UGX 5,085, the margin UGX 2,685 (52.8 %), the pour cost 47.2 %.

**A8. Cocktail templates bound to the pouring brand.** The 61 templates name generic ingredients ("gin", "white rum", "sweet vermouth"). When a branch adds its first cocktail the app asks once per ingredient, "Which gin do you pour?", and saves a `pouring_choice` that every later cocktail reuses. That gives the branch a true cost per drink and gives the data product "what they used in their cocktails" by brand (W7 §8.4 [P]). A change of pouring brand is dated: lines already sent keep the old brand. The branch may change any amount; the IBA measure is often 45 to 60 ml and a venue pouring 25 or 30 ml tots will rescale (seed, Part B). Lines for mint, sugar or ice may be marked "not tracked" (R12).

**A9. Serve sizes, and the tot as a branch setting.** Uganda's legal or customary tot is UNKNOWN: no rule was found; 30 ml was seen in Nairobi [2H], 40 ml in Tanzania [V], and 25 ml is the UK measure [2H] (W7 §8.1). So the tot is a setting in ml, default 30, set for the Business with a branch override. Set-up asks one question: "How many tots do you get from a 750 ml bottle?" (25 means 30 ml; 30 means 25 ml). Volume is always stored in ml of a master product; cases, bottles and tots are views (W7 §10.4 rule 8).

| Serve | Default ml | Note (W7 §8.2; sizes [PK] unless that report marks them seen) |
|---|---|---|
| Tot; double | 30; 60 | Branch may set 25, 30, 35 or 40; a double is two tots |
| Quarter, half, full bottle, litre | 200 or 250; 350 or 375; 750; 1,000 | Each is its own pack, sold sealed |
| Beer bottle; soda | 500 or 330; 300 or 500 | One serve. Crates differ (25 bottles for some beers, 20 for others, W7 §8.3 [2H]), so units per case sits on the pack |
| Draught; wine glass | 300 and 500; 150 | From a 30 or 50 litre keg with a yield setting for foam loss; 5 glasses from a bottle, branch may set 125 or 175 |

#### A10. The seed: its structure and grades
| Part (`research/W7_catalogue_seed.md`; not copied here) | Rows | Columns | Grades (W7 §7) |
|---|---|---|---|
| Drinks, 22 tables | 411: beer, cider and ready-to-drink 58; spirits 164 (34 Ugandan and regional, 130 international); liqueurs, vermouth and bitters 32; wine and sparkling 68; soft drinks, water, juice, energy, mixers and hot drinks 89 | sub-category, brand, variant, usual pack sizes in ml, brand owner or distributor in Uganda, grade | 119 [V], 97 [2H], 195 [PK] or [P] (181 from memory, 14 generic or house rows) |
| Cocktails | 61 | cocktail, measured ingredients in ml, other ingredients, glass, source | 50 from an open copy of the IBA's 2011 list, 6 read on the IBA's own page, 5 house serves [P] |
| Food | 85 | category, dish, common variants or portions, grade | 0 [V], 66 [2H] (a Kampala cafe chain's menu through a third-party copy, and reviews), 19 [PK] |

Weak points (seed, last section): pack sizes for beer and soft drinks are mostly from memory; the Ugandan importer of most imported spirits is unknown; local low-price spirits are thin; no barcodes; some rows (Japanese whisky, several premium gins) have no Ugandan listing. Two traps already caught: "Pilsner" is two beers from two brewers and "Castle" is three products, never to be merged (W7 §7 [V]).

**Verified before use (the gate before P7):**
1. One distributor's price list is laid against every drink row: pack sizes, units per case, who distributes it. About one hour fixes most of it (seed, weakness 1).
2. A working bartender checks the 61 recipes against the IBA's current page and against how Kampala bars pour (W7 §8.4).
3. Each row keeps its grade as a "verified" flag with a source link (W7 §9.2 rule 11). Rows confirmed by the list are published; rows still from memory and not on the list stay "proposed", hidden from "Add", until seen on an invoice or a bottle [P].
4. Barcodes and the real tot are captured at the first three venues, not before.

**A11. Keeping it alive.** Who adds a product: a branch (bartender, store keeper, manager) searches, adds, creates an own item or suggests; the Nimbus catalogue editor approves, edits, merges, retires and dates owner changes ("Drinks data and catalogue" is held by Founder and Analyst only, W8 §11.3); a brand owner may later propose rows for its own brands by portal (75 or more venues); the system proposes links and flags likely duplicates (W7 §9.1). De-duplication runs before any master row is saved: an exact barcode match; then a normalised match on brand + variant + size (lower case, no punctuation, "ml", "cl" and "L" made equal, 70 cl never equal to 75 cl); then a fuzzy match shown to the editor (W7 §9.2 rule 3). A catalogue update never changes a live menu: new products appear under "New in the catalogue" and the branch chooses. A limited edition or a repack is a new row with a start date. Until the console screen exists (P10), master changes go in through a reviewed seed file [P].

**A12. The food template, and import.** Food is a lighter seed: 85 dishes in categories (breakfast, starters and bites, mains, desserts and so on). A new branch picks the categories it serves and deletes the rest. No food recipes are seeded; the kitchen writes its own. Food has no brand level and enters the data product at category level only (seed, Part C; W7 §6.3). Import (GF §4.4 [P]) is one workbook of six sheets: Items, Modifiers, Stock items (with a "catalogue match" column), Recipes, Staff (no PINs), Tables. SambaPOS exports menu, portion, price and barcode as one CSV row per portion through Reports › Data Export (GF §4.2 [V]); the Items sheet accepts that shape. An import runs as a preview first (counts, duplicates, zero prices, unmatched stock items, a reason per row); nothing is saved until the manager taps Confirm; each import is one batch that can be undone. Free import is already the market norm (GF §0 item 6 [V]).

### Part B. The data product
#### B1. What is collected, and what never is
| Collected, by allow-list (GE T94) | Never collected into the data set, never shared |
|---|---|
| Venue code (keyed, changed yearly, GE T95) | Any guest field: name, phone, mobile-money number, booking, tab name |
| Business day, hour, weekday | Any staff field: name, id, PIN, sales per person |
| Master pack id, sold as, serve ml, quantity, total ml | Any Owner field. A sole trader's venue is treated as personal data and takes the stricter path (GE T97) |
| Stock movement by master pack: received, issued, sold, wasted, given free, each with its reason code | Table, bill number, device, any free text (notes, item wording, typed reasons) |
| Sold-out spans whose source is stock (GG §2 row 35) | A venue's selling price, cost price, margin or sales value in shillings |
| Event flag; promotion id | A venue's pouring or exclusivity deal; other suppliers' terms |
| Supplier kind on goods received (brewer direct, distributor, other), never the supplier's name [P] | Recipe methods; anything from the audit trail |

**Ruling on prices.** W7 §3.3 allows lagged price bands and a "tot price index"; GG §2 row 46 lets a Business show a sponsor the prices of that sponsor's own brands by a signed deal. V3-34 now rules it: a sponsor or named report shows the brand's own volumes, and its price block ("value and average selling price of your own brands") is off until the lawyer answers question 7; `08` A10 follows. For the grouped data set this document is stricter still, because price is the competition-law risk (F10; GC §10): no shilling figure enters it until the lawyer answers question 5 below.

#### B2. The three consent levels, and how consent is asked
| Level | What leaves | What the venue gets | Who sets it |
|---|---|---|---|
| 0. Nothing leaves | Nothing | No benchmark | Owner. "Not asked" is treated as Level 0 |
| 1. Grouped only | Volumes inside cells that pass every threshold in B3; the venue is never named | "How you compare", free | Owner |
| 2. Named, by deal | The venue's own figures for named brands, dates or events, to one brand owner, under a signed deal with a start and an end | A fee or a credit set in the deal | Owner, deal by deal |

GF §8 proposed four levels (a "benchmark only, never sold" level between 0 and 1). V3-18 fixes three; the fourth is put to Moses as CD-O3. How it is asked (O9; GE §9 row 7; W7 §3.2):
1. On the Owner's own screen, after a strong sign-in (O5, O6). It is one of the six owner-only acts and is never a grantable right (W5 §3.23).
2. Three choices of equal weight on one screen, none pre-selected. "Decide later" is allowed and means Level 0. W7's "Level 1 as the recommended default" is overruled by GE and O9.
3. Each choice says what leaves, what never leaves and what the venue gets. Draft wording [P]: "Share grouped figures. Your drink volumes are added to those of at least four other venues. Nobody outside can see your venue, your prices, your staff or your guests. In return you see how you compare."
4. It is never a tick box inside sign-up and never a condition of a lower price; that could make consent look forced (GF §5.7 [PK], for the lawyer).
5. The record keeps who, when, the level and the wording version. A lower level takes effect at the next run; figures already inside published totals stay, and the screen says so (W7 §3.2; W8 §8 scenario 21).
6. It is asked again when the Business changes hands (GE §8 scenario 3) and shown once a year as a reminder [P].

#### B3. The thresholds
| Rule | Value | Source |
|---|---|---|
| Venues in any published cell | At least 5 | V3-18; W7 §3.3 [P]. The leaders have a minimum and do not publish it (W7 §1.3 [V]) |
| Separate owners (Businesses) in a cell | At least 3 | V3-18 |
| Dominance | No venue above 35 % of the cell's volume; the top two not above 60 % together | V3-18; the 60 % is W7 §3.3 [PK] |
| Second suppression | When one cell is hidden, a second is hidden so it cannot be worked out from the total | GE T92 [P] |
| Differencing | A cell is published only if its membership changed by 0 or by 2 or more venues since the last issue; fixed cells per period; no free filters for buyers; volumes rounded | GE T93 [P] |
| Small areas | An area and a venue type are not crossed if the cross holds fewer than 5 venues; roll up one level | W7 §3.3 [P] |
| Brands in a category (named reports) | No share figure if fewer than 3 other brands sold; the buyer sees its own volume only | W10 §4.2; GG §2 row 46 |
| Events | One event is one venue by nature: an event report is always Level 2 | W7 §3.3 |

#### B4. The pipeline and its checks
| Step | What happens | Check |
|---|---|---|
| 1. Capture | Sale lines, stock movements, goods received, sold-out spans, promotions, from days that are Closed or later (V3-10) | Open and Closing days never enter |
| 2. Link | Each line resolved to a master pack; cocktails to their bound lines | Linked share of drink net sales before VAT per venue: 95 % or more (W7 §4.4 [P]) |
| 3. Convert | Every line to ml of a master product | Serve ml present; recipe bound; tots per bottle within a sane range of the standard (W7 §12 item 16) |
| 4. Quality gates | Venue-weeks that fail are excluded with a reason | Every day closed; a stock count in the last 35 days; sales volume within a set band of ledger depletion; no zero-price item without a reason code (W7 §4.4) |
| 5. Strip | Only allow-listed columns travel; no free text at all | A phone number and a name planted in every free-text field: the scan finds none (GE §6 gate 25) |
| 6. Read consent | The level is read at every run, per venue | A venue switched to Level 0 is absent from the next run (GE T96) |
| 7. Group and suppress | Venue code replaced by cell; B3 applied | Suppression log; a planted 4-venue cell is withheld |
| 8. Publish | Benchmarks and reports | Every figure shows its base (venues, weeks); a method page in every report (W7 §10.4 rule 6, §12 item 15) |
| 9. Log | Which venue fed which report; who ran which extract | The venue reads its own share log. Analysts work on cells; venue-level work is in a logged workspace; console exports are totals only and anything wider needs two people (GE §5 rules 13 to 14) |

**B5. What a venue gets back for free.** "How you compare" (Level 1): beer share by brewer against venues like yours; cocktail share of spirits; top movers; three products that sell in similar venues and are not on your menu (W7 §10.3 screen 8). It is hidden with a plain reason when the cell is under 5 venues. W7's price index is held back until question 5 is answered. No cash discount for opting in: UGX 50,000 a month off for 100 venues gives away UGX 60 million a year, against one public anchor of USD 2,450 for a modelled country report (GF §5.7 [P]; W7 §2.3 [V]). A revenue share is promised in principle; its rate is set when the first buyer signs (GF §5.7).

#### B6. The first products, in order
| Order | Product | Starts at | Consent | Phase | Price |
|---|---|---|---|---|---|
| 1 | Event sponsor report: one event, one brand, one venue. Thirteen blocks (own volumes, share of category, uplift, rate of sale, featured serves, samples, free stock, availability and more; the price block is off under V3-34); a one-page snapshot next morning, the full report within 7 days; previewed and approved by the Owner; stored exactly as sent (W10 §4, §10.4 rule 10; drawn in `08` A10) | First sponsored event | Level 2: the clause in the sponsorship agreement plus the switch in the service terms | P8 | UNKNOWN; often inside the sponsorship |
| 2 | Named-venue deal: a venue shares its own numbers for one brand owner's brands over a period | First venue | Level 2, signed per deal | P10 | UNKNOWN. One US seller lets the venue set it (W7 §1.1 [V]) |
| 3 | "How you compare" | About 10 venues, 5 in one cell | Level 1 | P10 | Free |
| 4 | Grouped panel (category tracker): share, rate of sale, distribution, cocktails, by cell | About 30 venues, 5 or more per cell | Level 1 | P10, last | UNKNOWN |
| 5 | Brand-owner portal | 75 to 100 venues | Level 1 | After direction v3 | UNKNOWN |

The venue counts are judgement, not a benchmark (W7 §10.5). Honest limits: Nimbus's venues will be mid to upper Kampala table-service places, so the product is "premium Kampala on-trade", not "Uganda"; and without a census of all venues it can say "in our panel", never "in the market" (W7 §5).

#### B7. Who might buy, and what they ask
| Buyer | Grade (W7 §2.1) | What they would want to know |
|---|---|---|
| Uganda Breweries (beer, Uganda Waragi, licensed and imported spirits) | [V] | Share against the other brewer by venue type; Uganda Waragi flavours; spirits by tot against by bottle; cocktail use |
| Nile Breweries (beer; a waragi launched July 2026 [2H]) | [V] | The same, mirrored; whether its waragi takes pours from Uganda Waragi |
| The two soft-drink bottlers (Coca-Cola Beverages Uganda; Crown Beverages) | [2H] | Mixer attach rate; tonic and soda share; water and soda per cover |
| Hariss International; Kakira Distillery; spirit and wine importers | [2H]; [V]; [2H] | Whether they are in bars at all; how many venues stock them; rate of sale by venue tier; where to send a sales rep |
| Their agencies | [PK] | Proof that a sponsored night moved volume |

W7 §2.2 lists thirteen questions a brand asks and the field each needs. Volume alone answers ten: how much, by pack, share, rate of sale, where stocked, mixed with what, when, at events, out of stock, new-product trial. Held back: "what do bars charge" (price) and "did the promotion work" until promotions are recorded. "Bought or just listed" needs purchasing joined to suppliers (`05`). **Before the grouped pipeline is built, five conversations: two brewers, two bottlers, one importer** (W7 §5). Ask each which three questions it would pay for, how often, in what form, and who signs. No price is known, so none is quoted; the placeholder prices in O8 stay hidden.

#### B8. The contract set
| Document | Between | Must say |
|---|---|---|
| Terms of service and data processing agreement | Business and Nimbus | Nimbus is processor for staff and guest data and never uses it for itself; clause 12: the data product is a separate, clear choice; no personal data; no venue named without a signed deal; the share log (GE §4.5; GF §8) |
| Data licence schedule | Business and Nimbus | The three levels; what is never included; how to change level and when it takes effect; past totals stay; the revenue-share principle; full export on leaving (W7 §3.2, §10.4 rule 10) |
| Named-venue deal | Business, brand owner, Nimbus | Brands, branches, dates, blocks shown, fee or credit, end date, internal use only |
| Sponsor report clause, and the guest notice at events | Business and sponsor; Business to guests | W10 §4.3 wording: the sponsor's own products in full, the rest of each category in total only, no guest or staff, no other supplier by name, no passing on. Notice: "We count entries and sales at this event. We share totals with our event partners. We never share your name, number or what you bought." |
| Buyer licence [P] | Nimbus and brand owner | Internal use; no attempt to identify a venue; no passing on; one price list for all buyers and no exclusive licence (W7 §3.4); the method note; corrections by re-issue |

#### B9. Every legal point that needs the lawyer (O12)
| No. | Question | Source |
|---|---|---|
| 1 | Is venue-level sales data of a registered company wholly outside the Data Protection and Privacy Act? And of a sole trader? What makes it personal data? | W7 §3.5 point 1; GC L4; GE T97 |
| 2 | Must Nimbus register with the data protection office as controller, processor or both, and does the data product change that? (Nimbus and each venue must both register; UGX 100,000 a year, GC §9.1 [V]) | W7 §3.5 point 2; GC L1 |
| 3 | Wording of the data licence and the three levels so consent is "freely given, specific, informed". May opting in ever be tied to a price or a revenue share? | W7 §3.5 point 3; GF §5.7 |
| 4 | Hosting outside Uganda (s.19): does a data set that holds no personal data raise any duty? | W7 §3.5 point 4; GC L2 |
| 5 | A competition opinion with S.I. 60 of 2025 in hand: may a venue see how it compares with an anonymous local average? What grouping and delay are safe? Is any price figure safe? Has the technical committee issued guidance? | GC L5; W7 §3.5 point 5 |
| 6 | The two brewers are the likely first buyers, and dominance is presumed at 30 % of a market (GC §10 [V]). Does selling to one before the other, or a brand paying a venue's subscription, create a risk? | W7 §3.4; GF §9 scenario 24 |
| 7 | May a sponsor or named report show the venue's selling price of the buyer's own brands, given the ban on resale price maintenance? | GG §2 row 46; GC §10 |
| 8 | Who owns the derived figures; what happens to them when a venue leaves; may past totals stay? | W7 §3.5 point 6; GC L9 |
| 9 | Do brewers' supply or sponsorship contracts forbid a bar from sharing its sales? Read one real contract | W7 §11 item 14 |
| 10 | Alcohol rules on marketing to venues or guests through the POS; the 200 ml minimum for spirits and what it means for small packs in the catalogue | W7 §3.5 point 7; GC L6 |
| 11 | Tax (for the tax adviser): is data income subject to 18 % VAT, and how is a fee or credit to a venue treated? | W7 §3.5 point 8 |
| 12 | Is an impact assessment required before the data product is switched on? | GE §12 item 5 [2H] |

### Rules
| No. | Rule |
|---|---|
| CD1 | The master has no price field. No screen shows one venue's price to another venue or to Nimbus staff |
| CD2 | A branch is never blocked by the catalogue: an own item is created on one screen |
| CD3 | An item with no selling price cannot be sold. A zero price needs the item marked as a free item with a reason code |
| CD4 | The bartender adds drafts; a different person prices them, unless one person holds both rights by a deliberate grant |
| CD5 | Master pack id, sold-as, serve ml and total ml are frozen on the sale line at Send, beside the cost (V3-7). Re-linking never changes a closed day. A line sold before its item was linked is resolved through the link's date, for periods not yet published only [P] |
| CD6 | Catalogue changes never alter a live menu. A merge or pack change sets the branch's link to "needs review". Retire, never delete; a merge leaves an alias and old sales follow it |
| CD7 | Brand-owner links are dated; a report credits the owner at the time |
| CD8 | The branch's wording wins on its own menu: "UG Coco" still links to Uganda Waragi Coconut |
| CD9 | Volume is stored in ml. The tot is a setting with a branch override; a change applies from the next Send, is logged, and never rewrites past lines |
| CD10 | A cocktail is sellable only when every tracked line is bound to a product |
| CD11 | Stock that leaves without a sale carries a reason code: complimentary, staff drink, spillage, breakage, expired, promo sample, included in bottle service (W7 §4.2; V3-7) |
| CD12 | An import is a preview first, then one batch that can be undone until any imported item has a sale. PINs are never imported (GF §12.4) |
| CD13 | Seed rows carry their grade. A row from memory is not published until seen on a distributor list, an invoice or a bottle |
| CD14 | A new pack size is a new pack row with a start date. A stock item may hold both packs; each receipt names its pack; recipes and tots, being in ml, do not change [P] |
| CD15 | A price change follows the limits in `04`: the accountant's limit is 20 % at once; above it a second person confirms (W5 §3.2) |
| CD16 | The published master list is cached on every device with the menu, so "Add from catalogue" works offline and queues drafts in the device outbox (V3-20). Pricing needs a live connection [P] |
| CD17 | A returnable flag and units per case sit on the pack; the empties ledger itself belongs to `05` (W6 §15 item 3) |
| CD18 | No personal data in the data set. Columns are allow-listed; free text never travels; a test fails the build if a personal field appears |
| CD19 | No shilling figure (price, cost, margin, sales value) enters the grouped data set until question 5 is answered |
| CD20 | Nothing is published under 5 venues, 3 owners, or with a venue above 35 % of the cell (V3-18), nor against the other rows of B3 |
| CD21 | The data-sharing level is set only by an Owner, on a strong sign-in, never pre-ticked, never as a term inside sign-up. It is set for the Business; the Owner may exclude a branch [P]. It is read at every run; lowering it stops future use from the next run |
| CD22 | A named figure leaves only under a signed deal with an end date. A brand that asks Nimbus about one named venue is refused (W8 §8 scenario 20) |
| CD23 | One price list for all buyers. No exclusive data deal and no exclusive place in the catalogue (W7 §3.4; GF §9 scenario 24) |
| CD24 | Every figure shows its base (venues, weeks). Every report is stored exactly as sent; a correction is a new version and the old one is kept |
| CD25 | Only days that are Closed or later feed the data set. A change after close re-runs that venue-week if unpublished; if published, the next issue carries the correction and a note |
| CD26 | Only sold-out spans whose source is stock count as "out of stock" (GG §2 row 35) |
| CD27 | A sponsor report is made inside the venue's own records and sent by the venue. Nimbus staff read it only under a venue grant (V3-23) or where the deal names Nimbus as a party [P] |
| CD28 | "How you compare" opens only for a venue on a paid plan that has contributed 8 eligible venue-weeks [P] |
| CD29 | A venue that leaves keeps read-only access with full export for 180 days (V3-34); its past numbers stay inside published totals only; a cell that falls under 5 is withheld from then on (W7 §10.4 rule 10; W8 §8 scenario 21). A pouring deal that forbids sharing keeps the venue at Level 0 for the brands it covers |

### Screens
| No. | Screen | Who | What is on it | The one main action | Tap path from the role's home | Phone and laptop |
|---|---|---|---|---|---|---|
| 1 | Add from catalogue | Bartender, store keeper, manager | Category chips; the category's products with tick boxes, most common first; search; "New in the catalogue"; "It's not here: add our own". From P10, scan a barcode: a known one opens its pack, an unknown one becomes a suggestion | "Add n items" | Bartender: Me › Add drinks › category [P] (R9 keeps Menu off the touch bottom bar). Manager: More › Menu › Add from catalogue | Phone first; laptop shows category rail and list side by side |
| 2 | Price and cost sheet | Accountant, manager, Owner | "Needs price" first; then all items with the columns of A7; filter by category and by flag | "Save prices" | Menu › Prices | Laptop: a grid with keyboard entry. Phone: one card per item |
| 3 | Starter packs | Manager at set-up | "Kampala bar (about 120 items)", "Restaurant with bar (about 80)", "Cafe (about 40)", "Start empty" (W7 §10.3 screen 3 [P]) | "Use this pack" | Set-up checklist › Menu | Both |
| 4 | Add a cocktail | Bartender, manager | The 61 templates by family; "Which gin do you pour?" asked once per ingredient; cost per drink | "Add cocktail" | Same as screen 1 › Cocktails | Phone first |
| 5 | Links inbox | Store keeper, manager | "23 items not linked", ranked by sales; per row the branch's name for it, the best guess, and Accept, Pick another, It's our own | "Accept" | Stock › Links | Phone cards; laptop table |
| 6 | Bar measures | Manager | Tot ml (with the "tots from a bottle" question), double, wine glass, draught sizes, keg yield; branch override | "Save" | More › Settings › Bar measures | Both |
| 7 | Import | Manager | Upload; preview with counts and row reasons; confirm; undo | "Confirm import" | Set-up checklist › Import | Laptop first; phone can review |
| 8 | Data sharing | Owner only | The three choices; what leaves and what never does; "What we have shared" log; live deals; registration reminder (GE §10, Settings › Privacy) | "Save my choice" | More › Settings › Privacy › Data sharing | Phone first |
| 9 | How you compare | Owner | Share by brewer; cocktail share of spirits; top movers; three products you do not stock; the base under every figure | Open the products behind a figure | Home card › How you compare | Follows `dashboard-craft` (V3-21) |
| 10 | Named deal | Owner | Who is asking, for which brands, branches, dates, blocks, fee; a preview of exactly what will be sent | "Accept deal" | Data sharing › Deals | Phone first |
| 11 | Catalogue management (console) | Nimbus catalogue editor | Suggestion queue ranked by sales value; master list by category; likely duplicates; merge and retire; dated owner changes (W8 §6) | "Decide next item" | More › Catalogue | Needs a real laptop layout (W8 §9 row 8) |
| 12 | Data and insights (console) | Founder, analyst | Venues opted in of live; linked share; products tracked; thin-cell count; freshness; extract log (W8 §6) | "Export a data cut" (totals only; wider needs two people) | More › Data | Laptop first |

### Measures, rights and notifications
| Kind | Added here |
|---|---|
| Measures for the branch [P names; the registry in `02` holds the final ids] | linked share of drink net sales before VAT · items not priced · items not linked · cocktails not bound · item margin % and pour cost % (W3 E1, E3) · tots per bottle against standard (W3 E6) · brand share in category (W3 E12) |
| Measures for the console (W8 §3, ids 92 to 97) | venues opted in ÷ live · linked share (W8 calls it mapping rate) · products with sales in 30 days at 5 or more opted-in venues · unlinked queue (count and UGX) · recipe coverage · hours since the last full day loaded |
| Right keys (W5 names, to enter the key map of V3-8) | `menu:catalogue:import` · `menu:item:create` · `menu:item:price:edit` · `cost:margin:view` · `stock:item:edit` · `recipe:create` · `recipe:edit` · `recipe:approve` · new [P]: `stock:link:manage`, `settings:serves:edit`, `setup:import:run` |
| Not rights | Setting the data-sharing level and accepting a named deal are owner-only identity acts (O5). In the console, catalogue editing and running an extract belong to console roles (W8 §11.3) |

| Event | Who is told | Where |
|---|---|---|
| Drafts are waiting for a price; a cost moved past the branch's tolerance on a priced item | Accountant and manager | "Needs price" count on Menu; flag on the price sheet; Needs-you after 7 days [P] |
| A suggestion was accepted, merged or declined; a link went to "needs review" | The sender; store keeper | In-app notice; Links inbox count |
| The data-sharing level changed; a named deal was offered, went live or ended | Every Owner | In-app and email; the audit trail |
| A report that used the venue's figures was published | Owner | Share log; one line in the morning message, weekly at most |
| A venue-week was excluded | Manager | "Why you are missing from this week's comparison", with the reason |
| The suggestion queue is older than 2 working days | Catalogue editor, founder | Console home |

## Connection table
| Record | Born where | Stored where | Changes what else | Shows where | Counted where | Who is told | Who may see and do | How corrected | How it leaves |
|---|---|---|---|---|---|---|---|---|---|
| Master product and pack | Seed file; console screen 11; a venue's suggestion | Above every Business; Nimbus's own data | Options in "Add from catalogue"; link suggestions; "needs review" on a merge | Screens 1, 5, 11 | Products tracked (console) | Sender of a suggestion | Every venue reads; the editor writes | Edit, merge to an alias, retire; dated rows | Never deleted |
| Item link | Add from catalogue, import, or the links inbox | With the Business's item; branch override row | Whether lines count in the data product; the tax hint; cost per serve | Screen 5; a "linked" mark on the item | Linked share | Store keeper | Store keeper and manager | Pick another; reject; history kept | With the item's archive; stays in the export |
| Draft and priced menu item | Screen 1, 4 or 7 | Menu, per Business with branch price | What the till can sell; margin measures | Order screen; price sheet | Items not priced; margin | Accountant, manager | Bartender creates; finance prices | Price edit within the limit; archive | Archived, never deleted once sold |
| Serve setting and pouring choice | Screens 6 and 4 | Business default, branch override; dated | ml on every later line; cost per drink; tots per bottle | Screens 2, 4, 6 | Pour measures | Manager | Manager sets; bartender binds | A new dated row; never rewrites past lines | Stays for history |
| Catalogue stamp on a sale line | At Send | On the line | Stock ledger in ml; brand share; the data extract | Every drill that opens bills | Every volume measure | Nobody | By the line's own rights | Never edited; a void or return is a new line | Export; the extract, stripped |
| Import batch | Screen 7 | With the branch | Items, modifiers, stock items, recipes, tables | Import history | Set-up depth (console) | Manager | Manager | Undo the batch before any sale; after that, item by item | Kept as a record |
| Data-sharing level | Screen 8 | With the Business; history kept | Whether the next run includes the venue; whether screen 9 opens | Screen 8; console Data | Venues opted in | Every Owner | Owner only | Change at any time; effect from the next run | Asked afresh on a change of owner; ends when the Business leaves |
| Named deal | Screen 10 | With the Business | What a named report may contain | Screens 8, 10; console | Live deals | Every Owner; the brand contact | Owner accepts; Nimbus drafts | End early; a new deal for new terms | Ends on its date; kept as a record |
| Report, share-log row and venue-week | Pipeline steps 4 and 8, or the sponsor report in `08` | Stored exactly as sent | Which cells reach 5 venues | Share log; console extract log | Reports issued; eligible venue-weeks | Owner; manager for an excluded week | Owner reads own log; analysts read cells | A new version, old kept; a re-run if unpublished | Kept 5 years after the tax period (V3-34) |

## Scenarios and the rule for each
| No. | Scenario | Rule |
|---|---|---|
| 1 | A bartender at Tapas Downtown adds 14 gins on a Friday with no internet | The cached master list works offline; drafts queue in the device outbox and arrive when the line returns (CD16). They stay unsellable until priced |
| 2 | The drink is not in the catalogue | Own item on one screen; sold once priced; a suggestion goes to Nimbus only if the person taps it (CD2) |
| 3 | Finance has not priced a draft and a guest orders it | The till says "Not priced yet: ask a manager". A manager with the price right prices it on the spot; the act is logged |
| 4 | Drafts sit unpriced for weeks (GG grid 11) | Needs-you after 7 days; archived after 30 days and restorable [P] |
| 5 | The accountant raises a price by 35 % and the manager who would confirm has left | Above the 20 % limit a second person confirms on their own phone (V3-12); the rule engine in `04` climbs to an Owner |
| 6 | A price is changed while tables are open | Lines already sent keep their price; the new price applies from the next Send (GG §2 row 18) |
| 7 | The day is closed and a link is found to be wrong | Fix the link. Closed days keep their stamp; the data set back-fills unpublished periods only (CD5) |
| 8 | The tot was set to 30 ml but the bar pours 25 | Tots per bottle runs above the standard and is flagged; the manager corrects the setting from that day (CD9); the affected venue-weeks are excluded |
| 9 | Tapas Kololo pours a different house gin from Tapas Downtown; an item is "own" at one and catalogue at the other | The Business has one item and one link; a branch override row holds the difference (A6) |
| 10 | The house pour changes mid-month | A new dated pouring choice; earlier lines keep the old brand (A8) |
| 11 | A brewer changes a bottle from 500 ml to 450 ml | A new pack row with a start date; links go to "needs review"; stock on hand in both sizes is held as two packs under one stock item (CD14) |
| 12 | A brand changes hands (the Asahi sale completes) | The editor adds a dated owner link; old reports still credit the old owner (CD7) |
| 13 | A store keeper types "Pilsner" | The matcher offers both beers and never links by itself; the person picks (A10) |
| 14 | One barcode is scanned against two packs | A barcode points to one pack only; the clash goes to the editor's queue |
| 15 | The catalogue editor is away for a week | Venues are never blocked; the queue alarm reaches a founder after 2 working days; any holder of the console role can decide |
| 16 | The master retires a product a branch still sells | The branch sells through; the link stays; the product is hidden from "Add" only (CD6; W4 §12 scenario 31) |
| 17 | An import of 600 rows has 40 duplicates and 12 zero prices | The preview lists them with a reason per row; nothing is saved until Confirm; zero-price rows arrive as drafts |
| 18 | An import is found wrong after two days of trading | The batch can no longer be undone as a whole; items with sales are archived one by one (CD12) |
| 19 | The Owner never answers the data-sharing question; a manager tries to answer it | "Not asked" is Level 0 and nothing leaves. The control is not shown to a manager; it is an owner-only act (O5). No nagging pop-up |
| 20 | An Owner lowers Level 1 to Level 0 on a Tuesday | The next run leaves the venue out; published totals stay; a cell that falls under 5 is withheld from then on (CD21, CD29) |
| 21 | Two co-owners disagree about the level | The last change by any Owner stands and every Owner is told. OPEN: should raising the level need two Owners? Moses decides (CD-O6) |
| 22 | The Business is sold | The level is asked again of the new Owner; until then it is Level 0 (GE §8 scenario 3) |
| 23 | A cell holds 6 venues, 5 of them one chain; or Harbour Grill is 50 % of its cell's gin volume | Fails the 3-owner rule or the 35 % rule: rolled up one level or withheld |
| 24 | A venue joins a cell between two issues; or one hidden cell could be worked out from the total | Membership changed by 1, so the cell is held back for that issue; a second cell is hidden (B3) |
| 25 | A brand owner asks Nimbus for one named venue's numbers | Refused. Named figures come only through a deal the venue signs (CD22) |
| 26 | A brand offers to pay the subscriptions of venues that pour it | Allowed as open sponsorship, in writing, on the same terms for any brand; the brand gets grouped data only unless a venue signs a named deal (GF §9 scenario 24). Lawyer question 6 |
| 27 | A venue's contract with a brewer forbids sharing sales | The private pouring-deal field keeps it at Level 0 for those brands (CD29). Lawyer question 9 |
| 28 | A third of Friday's sales bypass the till | Sales and ledger depletion disagree; the venue-week is excluded and the manager is told why (B4 step 4) |
| 29 | An adjustment is posted to a Closed day after the weekly report went out | The next issue carries the corrected figure with a note (CD25) |
| 30 | A sponsor finds a pricing error in last year's report (GG §4 scenario 93) | A new version is issued and logged; the first stays stored as sent (CD24) |
| 31 | A gin-sponsored event sold only two other gins; or a named deal ends during a live night | No share figure, only the sponsor's own volume (B3). Sharing stops at the end of that business day; the report for the deal period still arrives within 7 days |
| 32 | A competitor signs up for a trial to read the benchmark (GG §4, noted) | The benchmark needs a paid plan and 8 eligible venue-weeks of the venue's own data, and shows no venue names and no prices (CD28) |
| 33 | A venue owned by one person wants a named deal | OPEN until the lawyer answers question 1. Default: grouped only |
| 34 | A venue leaves Nimbus and asks for everything to be deleted | Read-only access with full export for 180 days (V3-34); then personal data is deleted as in `07` §2 (Archived); grouped figures already published remain (GF §9 scenario 25) |
| 35 | An analyst tries to match a "nameless" venue by its event nights | Analysts cannot read the key table; venue-level work is in a logged workspace; codes change yearly (GE T95) |
| 36 | A new device is set up with no internet at all, and the catalogue is needed | Ruled by `09` (09-25, scenario 20): a device cannot be enrolled offline; enrolment pulls the branch snapshot, which carries the cached master list (CD16); the installer brings a 4G router for set-up day |
| 37 | A supplier gives one free in ten, or a brand's rep leaves promotion bottles, outside any event | OPEN (pass 3, GAPS G-79): the `promotion` record (A4) and the "given free" reason code (B1) exist, but stock received free in ordinary trade has no rule; `08` EG-15 covers event stock only (P8). Ruled with `05` scenario 37; P2 or P7 |

## Build steps
| Step | What | Phase | Prompts | Done when | Test that proves it |
|---|---|---|---|---|---|
| 0 | Reason codes for unsold pours; cost frozen at Send; job runner (already in P2; this document adds only the code list of CD11) | P2 | 0 extra | A pour with no sale cannot be saved without a code | A waste entry with no code is rejected |
| 1 | Master lists, the seed loader with grades and the "verified" flag, de-duplication | P7 | 1 | The checked seed loads twice with no duplicate row | Loading "Jonny Walker Black 75cl" proposes the existing pack; "70cl" does not |
| 2 | Item link with states, automatic suggestions, links inbox; the catalogue stamp on the line at Send | P7 | 1 to 2 | A sold tot writes pack id, sold-as and ml on its line | Re-linking after day close leaves the closed line unchanged |
| 3 | Add from catalogue, starter packs, drafts, own items; the two rights | P7 | 1 | A bartender reaches a category's list in 3 taps and adds 14 items; none can be sold | Sending an unpriced item is refused at the API, not only on screen |
| 4 | Price and cost sheet with the margin view | P7 | 1 | Margin on screen equals the registry's function for the same item | A price below cost is flagged; a 35 % change waits for a second person |
| 5 | Bar measures; cocktail templates bound to the pouring brand; bundles | P7 | 1 | A Negroni deducts three bound products in ml | Changing the pouring gin leaves yesterday's lines on the old brand |
| 6 | Import workbook with preview, reasons, confirm, undo; a SambaPOS pack | P7 | 1 | A 600-row file previews with every bad row explained | Undo restores the exact prior state; undo is refused after a sale |
| 7 | Sponsor report (W10 step E3; specified in `08`) | P8 | Inside P8's count, about 1 | The report as sent is stored and cannot be edited | A category with two other brands shows no share |
| 8 | Console catalogue management; scan to add | P10 | 1 | A suggestion can be accepted, merged or declined and the venue's link follows | A merge leaves an alias and old sales still resolve |
| 9 | Data-sharing level, consent record, share log, venue profile, Privacy screen | P10 | 1 | Only an Owner on a strong session can change the level | A manager's call to the route is refused; nothing is pre-selected on first open |
| 10 | Extract with allow-list, conversion to ml, quality gates, venue-week states | P10 | 1 to 2 | A closed week of the demo venue lands as ml by master pack | Planted personal data in every free-text field never arrives |
| 11 | Grouping and suppression engine; console Data screen; extract log | P10 | 1 | A cell prints only when every row of B3 passes | The planted faults below are all red |
| 12 | Named deal, brand report as a PDF, "How you compare" | P10 | 1 | A named report matches the deal's blocks and dates exactly | A report run one day after the deal's end holds no later data |

Steps 1 to 6 are 6 to 7 prompts; with happy hour as a scheduled price list (1 prompt, `09` section E, feature 11) P7 is 7 to 8, as in `10_MILESTONES_AND_PROMPTS.md`; the first venue takes steps 1 to 4 (4 to 5 prompts, since step 2 is 1 to 2; `10` gives the same). Steps 8 to 12 are 5 to 6 of P10's 14 to 18; the console in `07` takes 10. W7 §10.5 put the consent switch in its first phase; the one order of work (V3-1) puts it in P10, so P7 only makes sure the stamp, the reason codes and the links exist from the first venue's first day. Steps 10 and 11 do not start until the lawyer has answered, five buyer conversations have happened and about 10 venues are live (GG §7.4; the gate before P10 data).

## Checks and gates
| Gate | Planted fault | Must be red |
|---|---|---|
| Seed gate (before P7) | A drink row with no source; a pack marked "verified" that is not on the distributor's list | The loader refuses it |
| No price in the master | A price column added to any `catalogue_` table | Schema test fails |
| Unsellable draft | A draft sent from the till by a direct API call | Refused |
| Frozen stamp | A link changed after day close | Closed lines unchanged; the nightly tie-out still agrees |
| ml conversion | A tot item with no serve ml | Rejected at Send, not silently counted as zero |
| De-duplication | "Club Pilsener" and "Pilsner Lager" offered for merge | The matcher does not merge by itself |
| Allow-list and personal data | A free-text column added to the extract; a phone number and a name planted in every free-text field | Build fails; the data-set scan finds none (GE §6 gate 25) |
| Thresholds | A cell of 4 venues; a cell of 5 venues from 2 owners; a venue at 36 % of a cell; one venue added to a cell between two runs | None is published |
| Consent | A venue flipped to Level 0; a manager's token calls the level route | Absent from the next run and shown in the share log; the call is refused and audited |
| No shillings | A value column added to the grouped extract before the question-5 flag is set | Build fails |
| Stored as sent | An edit to a sent report | Refused; only a new version is possible |
| Console access | A console session with no venue grant asks for a venue's item list | Returns nothing at the database layer (GE §5 rule 2) |

## For the owner
| No. | Decision | Default until Moses says otherwise |
|---|---|---|
| O9 | Data product start and how consent is asked | Sponsor reports and named deals first; a grouped panel at about 30 venues; never pre-ticked |
| O12, O11, O5 | A Ugandan lawyer; hosting and registration with the data protection office; data sharing as an owner-only act | Appoint the lawyer before step 9 and give them the twelve questions in B9 with GC §12.2; register before the first real venue stores a phone number; yes |
| CD-O1 | May the bartender add drafts without asking a manager each time? | Yes: your words were "the bartender adds the menu items". A draft cannot be sold until someone else prices it |
| CD-O2 | Who is "finance" for prices | The accountant, with a 20 % limit per change; manager and Owner without it |
| CD-O3 | Three consent levels, or GF's four (a "benchmark only, never sold" level) | Three, as V3-18 |
| CD-O4 | No shilling figure leaves in grouped data, and no price index in the free benchmark, until the competition opinion. V3-34 rules that the "own-brand price" block in a sponsor or named report starts switched off | Yes to both, until the lawyer answers questions 5 and 7; `08` A10 now says the same |
| CD-O5 | What a venue earns from grouped data | Promise a revenue share in principle; set the rate when the first buyer signs; no discount for opting in |
| CD-O6 | Should raising the level need two Owners where a Business has several? | No; every Owner is told at once |
| CD-O7 | One distributor's price list and a bartender for half a day, before P7 (part of the outside track, V3-33) | Moses arranges both |
| CD-O8 | Who holds the five buyer conversations, and who is the catalogue editor | Moses for both, until a named person is hired |

## Still unverified
1. Any price for bar and restaurant drinks data: none is public from any seller read (W7 §11 item 1). Willingness to pay in Uganda is untested.
2. That nobody measures the Ugandan on-trade from tills: "we looked and found nobody", not proven (W7 §2.3). Whether NielsenIQ or Ipsos audit Ugandan bars is UNKNOWN.
3. That a company's sales data sits outside the Data Protection and Privacy Act: the report's own reading (W7 §3.1; GG §6 row 18). The 2021 Regulations were not read in the original; W7 did not read the 2025 Competition Regulations and GC saw them only through a law firm's guide; whether the competition committee is working is UNKNOWN (GC §9, §10).
4. Whether brewers' contracts let a bar share its sales (W7 §11 item 14), and whether the Diageo to Asahi sale of EABL completed.
5. The usual tot in Uganda; pack sizes for most beers and soft drinks; the importers of most spirits and wines; whether the 100 ml Uganda Waragi pack is still legal (a trade summary says spirits must be 200 ml or more [2H]) (W7 §11).
6. The current IBA wording of 50 recipes (from an open copy of the 2011 list). No real Kampala bar's printed drinks list was seen.
7. The EFRIS commodity code list, and whether URA treats a resold bottle as goods needing stock-in (GC §2.8, adviser question T1). The tax hint on the master waits for that answer.
8. SambaPOS table names beyond the three in one forum thread; the export must be tested on a real backup (GF §13 item 9).
9. The thresholds themselves (5, 3, 35 %, 60 %; 10, 30 and 75 venues) are judgement, not a benchmark. Nothing here was tested against code: `MenuItem`, `InventoryItem` and the `recipes` module are described from D1, which does not say how a recipe line names its stock item today.
