# T16B part 5: the demo venue's ten best sellers, tracked, with a true cost

A fresh demo venue loaded at 8a5f7ffe (nimbus_event_t16b_d27b): tracked 10, openingCounts 25 (the loader's counts); validate GREEN.
GET /api/cost/items as a manager (the owner's cost page), the rows of the ten (no ingredient without a cost in any):

```
House lager | {"cost": "3200.00", "margin": "2732.20", "marginPercent": "46.06", "noCostItems": [], "price": "7000.00", "priceWithoutVat": "5932.20"}
Draught lager | {"cost": "3380.00", "margin": "4247.12", "marginPercent": "55.68", "noCostItems": [], "price": "9000.00", "priceWithoutVat": "7627.12"}
Sparkling water | {"cost": "1300.00", "margin": "2937.29", "marginPercent": "69.32", "noCostItems": [], "price": "5000.00", "priceWithoutVat": "4237.29"}
Marinated olives | {"cost": "4480.00", "margin": "5689.49", "marginPercent": "55.95", "noCostItems": [], "price": "12000.00", "priceWithoutVat": "10169.49"}
Crème caramel | {"cost": "1675.00", "margin": "13579.24", "marginPercent": "89.02", "noCostItems": [], "price": "18000.00", "priceWithoutVat": "15254.24"}
African spiced tea | {"cost": "753.00", "margin": "5179.20", "marginPercent": "87.31", "noCostItems": [], "price": "7000.00", "priceWithoutVat": "5932.20"}
Goat curry with chapati | {"cost": "9410.00", "margin": "26183.22", "marginPercent": "73.56", "noCostItems": [], "price": "42000.00", "priceWithoutVat": "35593.22"}
Cola | {"cost": "1600.00", "margin": "1789.83", "marginPercent": "52.80", "noCostItems": [], "price": "4000.00", "priceWithoutVat": "3389.83"}
Beef burger | {"cost": "6991.00", "margin": "21822.56", "marginPercent": "75.74", "noCostItems": [], "price": "34000.00", "priceWithoutVat": "28813.56"}
Chocolate lava cake | {"cost": "4770.00", "margin": "13874.07", "marginPercent": "74.42", "noCostItems": [], "price": "22000.00", "priceWithoutVat": "18644.07"}
```

GET /api/menu/availability/stock: the ten read AVAILABLE (e.g. African spiced tea: 45 servings left, low at 5, mode WARN); /availability/unavailable: 0 rows.
