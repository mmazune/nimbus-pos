# T16B part 5: the demo venue's ten best sellers, tracked, with a true cost

How the ten are chosen (D27), by units sold in the demo evening (data/service.json):

- House lager 7, Draught lager 4 and Sparkling water 4 lead.
- The other seven are taken from the 27 dishes sold twice that have a recipe: Negroni, Cola, Chocolate lava cake, Mojito, Goat curry with chapati, Cappuccino and Crème caramel.

Two dishes are left out:

- **Marinated olives (3 sold).** The older T10 suite "writes from the screens reach the server" takes this dish off and puts it back. A stack-database watcher during the run shows the olives SOLD_OUT / MANUAL by manager1. With the olives tracked, the screen shows no "Back on the menu" button. The test was red in three runs with three different lists (`browser/try10-D.txt`, `browser/probe-D.txt`). It was green with nothing tracked (`browser/bisect/`, `browser/ctl-D.txt`).
- **Beef burger (2 sold).** The older suites count its buns and mince: T8 "Twelve buns short" and T10 journey 5.

The API answers for the olives agree with each other once a manager takes them off: workspace, `/availability`, `/unavailable` and `/availability/stock` each say SOLD_OUT, source MANUAL (`olives_probe.txt`). So the missing button is a question for the screen (S0's).

A fresh demo venue loaded by this loader (nimbus_event_t16b_d27f):

- tracked 10, openingCounts 25;
- validate GREEN, lowest cost share 9.3 %.

GET /api/cost/items as a manager (the owner's cost page), the rows of the ten. No ingredient is without a cost in any of them:

```
House lager | {"cost": "3200.00", "margin": "2732.20", "marginPercent": "46.06", "noCostItems": [], "price": "7000.00", "priceWithoutVat": "5932.20"}
Draught lager | {"cost": "3380.00", "margin": "4247.12", "marginPercent": "55.68", "noCostItems": [], "price": "9000.00", "priceWithoutVat": "7627.12"}
Sparkling water | {"cost": "1300.00", "margin": "2937.29", "marginPercent": "69.32", "noCostItems": [], "price": "5000.00", "priceWithoutVat": "4237.29"}
Negroni | {"cost": "6909.00", "margin": "18514.73", "marginPercent": "72.82", "noCostItems": [], "price": "30000.00", "priceWithoutVat": "25423.73"}
Cola | {"cost": "1600.00", "margin": "1789.83", "marginPercent": "52.80", "noCostItems": [], "price": "4000.00", "priceWithoutVat": "3389.83"}
Chocolate lava cake | {"cost": "4770.00", "margin": "13874.07", "marginPercent": "74.42", "noCostItems": [], "price": "22000.00", "priceWithoutVat": "18644.07"}
Mojito | {"cost": "4656.00", "margin": "17377.90", "marginPercent": "78.87", "noCostItems": [], "price": "26000.00", "priceWithoutVat": "22033.90"}
Goat curry with chapati | {"cost": "9410.00", "margin": "26183.22", "marginPercent": "73.56", "noCostItems": [], "price": "42000.00", "priceWithoutVat": "35593.22"}
Cappuccino | {"cost": "1674.00", "margin": "6800.58", "marginPercent": "80.25", "noCostItems": [], "price": "10000.00", "priceWithoutVat": "8474.58"}
Crème caramel | {"cost": "1675.00", "margin": "13579.24", "marginPercent": "89.02", "noCostItems": [], "price": "18000.00", "priceWithoutVat": "15254.24"}
```

GET /api/menu/availability/stock, the ten (servings left from the first count: 50 servings of the biggest use; the mojito reads 47). /availability/unavailable: 0 rows.

```
Cappuccino | AVAILABLE | left 50 | low at 5 | WARN
Chocolate lava cake | AVAILABLE | left 50 | low at 5 | WARN
Cola | AVAILABLE | left 50 | low at 5 | WARN
Crème caramel | AVAILABLE | left 50 | low at 5 | WARN
Draught lager | AVAILABLE | left 50 | low at 5 | WARN
Goat curry with chapati | AVAILABLE | left 50 | low at 5 | WARN
House lager | AVAILABLE | left 50 | low at 5 | WARN
Mojito | AVAILABLE | left 47 | low at 5 | WARN
Negroni | AVAILABLE | left 50 | low at 5 | WARN
Sparkling water | AVAILABLE | left 50 | low at 5 | WARN
```
