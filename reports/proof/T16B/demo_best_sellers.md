# T16B part 5: the demo venue's ten best sellers, tracked, with a true cost

How the ten are chosen (D27): units sold in the demo evening (data/service.json). House lager 7, Draught lager 4, Sparkling water 4 and Marinated olives 3 are the clear leaders. After them, 27 dishes tie at 2 sold. Six are taken from those that have a recipe: Cola, Chocolate lava cake, Mojito, Goat curry with chapati, Cappuccino and Crème caramel. Left out: the Beef burger, whose mince and buns the older browser suites count (t8 "Twelve buns short", t10 journey 5), and the five dishes tried in their place (Gin and tonic, Chicken curry with rice, Fresh passion fruit juice, Fish and chips, Whole grilled tilapia). With those five tracked, t10 "writes from the screens reach the server" found no "Back on the menu" button, so one of them is the dish that suite takes off and puts back (reports/proof/T16B/browser/try10-D.txt).

A fresh demo venue loaded by this loader (nimbus_event_t16b_d27e): tracked 10, openingCounts 24, validate GREEN (lowest cost share 9.3 %).
GET /api/cost/items as a manager (the owner's cost page), the rows of the ten. No ingredient is without a cost in any of them:

```
House lager | {"cost": "3200.00", "margin": "2732.20", "marginPercent": "46.06", "noCostItems": [], "price": "7000.00", "priceWithoutVat": "5932.20"}
Draught lager | {"cost": "3380.00", "margin": "4247.12", "marginPercent": "55.68", "noCostItems": [], "price": "9000.00", "priceWithoutVat": "7627.12"}
Sparkling water | {"cost": "1300.00", "margin": "2937.29", "marginPercent": "69.32", "noCostItems": [], "price": "5000.00", "priceWithoutVat": "4237.29"}
Marinated olives | {"cost": "4480.00", "margin": "5689.49", "marginPercent": "55.95", "noCostItems": [], "price": "12000.00", "priceWithoutVat": "10169.49"}
Cola | {"cost": "1600.00", "margin": "1789.83", "marginPercent": "52.80", "noCostItems": [], "price": "4000.00", "priceWithoutVat": "3389.83"}
Chocolate lava cake | {"cost": "4770.00", "margin": "13874.07", "marginPercent": "74.42", "noCostItems": [], "price": "22000.00", "priceWithoutVat": "18644.07"}
Mojito | {"cost": "4656.00", "margin": "17377.90", "marginPercent": "78.87", "noCostItems": [], "price": "26000.00", "priceWithoutVat": "22033.90"}
Goat curry with chapati | {"cost": "9410.00", "margin": "26183.22", "marginPercent": "73.56", "noCostItems": [], "price": "42000.00", "priceWithoutVat": "35593.22"}
Cappuccino | {"cost": "1674.00", "margin": "6800.58", "marginPercent": "80.25", "noCostItems": [], "price": "10000.00", "priceWithoutVat": "8474.58"}
Crème caramel | {"cost": "1675.00", "margin": "13579.24", "marginPercent": "89.02", "noCostItems": [], "price": "18000.00", "priceWithoutVat": "15254.24"}
```

GET /api/menu/availability/stock, the ten (servings left from the first count, which is 50 × the biggest use per serving; the olives read 45 and the mojito 47). /availability/unavailable: 0 rows.

```
Cappuccino | AVAILABLE | left 50 | low at 5 | WARN
Chocolate lava cake | AVAILABLE | left 50 | low at 5 | WARN
Cola | AVAILABLE | left 50 | low at 5 | WARN
Crème caramel | AVAILABLE | left 50 | low at 5 | WARN
Draught lager | AVAILABLE | left 50 | low at 5 | WARN
Goat curry with chapati | AVAILABLE | left 50 | low at 5 | WARN
House lager | AVAILABLE | left 50 | low at 5 | WARN
Marinated olives | AVAILABLE | left 45 | low at 5 | WARN
Mojito | AVAILABLE | left 47 | low at 5 | WARN
Sparkling water | AVAILABLE | left 50 | low at 5 | WARN
```
