# T16B Done-when 6: the old answers before and after, on copies of the demo venue

Before: read at 1838d639 on nimbus_event_t16b_old1 (reports/proof/T16B/old_answers_before.json.gz). After: read at 3c8e8184 on nimbus_event_t16b_old3, a fresh copy of the same demo base with the four T16B migrations applied. Same test (apps/api/test/t16b-old-answers.e2e-spec.ts), clock frozen at the same moment.

Routes: 116; the same byte for byte: 87; different: 29.

## Every difference, by field (kind | path | routes | first three)

CHANGED rows are only the eight fields that already moved between two identical copies before T16B (the machine's clock, reports/proof/T16B/old_answers_noise.txt). ADDED rows are new fields beside the old ones. No field was removed; no old field changed its value.

```
ADDED | .allergensAdded | 1 | ['/api/menu/items/<id>']
ADDED | .dishState | 1 | ['/api/menu/items/<id>']
ADDED | .isAlcohol | 1 | ['/api/menu/items/<id>']
ADDED | .items[].allergyReadAt | 1 | ['/api/pos/orders/<id>']
ADDED | .items[].allergyReadById | 1 | ['/api/pos/orders/<id>']
ADDED | .items[].menuItemPriceId | 1 | ['/api/pos/orders/<id>']
ADDED | .items[].recipeVersionId | 1 | ['/api/pos/orders/<id>']
ADDED | .items[].upAt | 1 | ['/api/pos/orders/<id>']
ADDED | .items[].upById | 1 | ['/api/pos/orders/<id>']
ADDED | .kitchenName | 1 | ['/api/menu/items/<id>']
ADDED | .photoDocumentId | 1 | ['/api/menu/items/<id>']
ADDED | .recipeVersionNo | 1 | ['/api/menu/items/<id>']
ADDED | .restsUntil | 1 | ['/api/menu/items/<id>']
ADDED | .sellHours | 1 | ['/api/menu/items/<id>']
ADDED | .sentBackOnce | 1 | ['/api/menu/items/<id>']
ADDED | .stateSince | 1 | ['/api/menu/items/<id>']
ADDED | .stationId | 1 | ['/api/menu/items/<id>']
ADDED | .usualMinutes | 1 | ['/api/menu/items/<id>']
ADDED | .weighedAt | 1 | ['/api/menu/items/<id>']
ADDED | .weighedById | 1 | ['/api/menu/items/<id>']
ADDED | .writtenById | 1 | ['/api/menu/items/<id>']
ADDED | [].allergens | 1 | ['/api/inventory/items']
ADDED | [].allergensAdded | 2 | ['/api/menu/items', '/api/menu/items?activeOnly=true']
ADDED | [].dishState | 2 | ['/api/menu/items', '/api/menu/items?activeOnly=true']
ADDED | [].isAlcohol | 2 | ['/api/menu/items', '/api/menu/items?activeOnly=true']
ADDED | [].kitchenName | 2 | ['/api/menu/items', '/api/menu/items?activeOnly=true']
ADDED | [].photoDocumentId | 2 | ['/api/menu/items', '/api/menu/items?activeOnly=true']
ADDED | [].pieceWord | 1 | ['/api/inventory/items']
ADDED | [].recipeVersionNo | 2 | ['/api/menu/items', '/api/menu/items?activeOnly=true']
ADDED | [].restsUntil | 2 | ['/api/menu/items', '/api/menu/items?activeOnly=true']
ADDED | [].sellHours | 2 | ['/api/menu/items', '/api/menu/items?activeOnly=true']
ADDED | [].sentBackOnce | 2 | ['/api/menu/items', '/api/menu/items?activeOnly=true']
ADDED | [].stateSince | 2 | ['/api/menu/items', '/api/menu/items?activeOnly=true']
ADDED | [].stationId | 2 | ['/api/menu/items', '/api/menu/items?activeOnly=true']
ADDED | [].usualMinutes | 2 | ['/api/menu/items', '/api/menu/items?activeOnly=true']
ADDED | [].weighedAt | 2 | ['/api/menu/items', '/api/menu/items?activeOnly=true']
ADDED | [].weighedById | 2 | ['/api/menu/items', '/api/menu/items?activeOnly=true']
ADDED | [].writtenById | 2 | ['/api/menu/items', '/api/menu/items?activeOnly=true']
CHANGED | .at | 1 | ['/api/floor/state']
CHANGED | .cursor | 1 | ['/api/menu/availability']
CHANGED | .data[].elapsedSeconds | 6 | ['/api/kds/queue', '/api/kds/queue?pageSize=200', '/api/kds/queue?station=BAR']
CHANGED | .data[].remainingSecondsToAmber | 4 | ['/api/kds/queue', '/api/kds/queue?pageSize=200', '/api/kds/queue?station=BAR']
CHANGED | .data[].remainingSecondsToRed | 5 | ['/api/kds/queue', '/api/kds/queue?pageSize=200', '/api/kds/queue?station=BAR']
CHANGED | .data[].urgencyState | 5 | ['/api/kds/queue', '/api/kds/queue?pageSize=200', '/api/kds/queue?station=BAR']
CHANGED | .tables[].counts.late | 1 | ['/api/floor/state']
CHANGED | .tables[].state | 1 | ['/api/floor/state']
```

## Route by route

```
200 9cc6fc0d0a5e2aea /api/menu/catalog  same
200 18fc7ce2f11a94a3 /api/menu/workspace  same
200 ca6af748d4be40c3 /api/menu/items  DIFFERS -> 200 e94b9a9106613cd6
200 ca6af748d4be40c3 /api/menu/items?activeOnly=true  DIFFERS -> 200 e94b9a9106613cd6
200 cf3e137aed68afdb /api/menu/navigation  same
200 fc11d53945f6ad11 /api/menu/categories  same
200 fa04d08dafc5d0c9 /api/menu/modifier-groups  same
200 9e9a274c3f2b6b50 /api/menu/browse-groups  same
200 39493260ee72b786 /api/menu/availability  DIFFERS -> 200 39654da0e4cfcecd
200 eef46741adfc3a9f /api/menu/availability/unavailable  same
200 26c42bed4d246efa /api/menu/availability/yesterday  same
200 eef46741adfc3a9f /api/menu/availability/stock  same
200 feb16d8be8862637 /api/menu/items/<tdx1q2>  DIFFERS -> 200 b241e4525e244503
200 a7d7bc1e254c7302 /api/menu/items/<74reza>  DIFFERS -> 200 3f90f2e9df522332
200 dc036d880d98ef3b /api/menu/items/<zr7rpp>  DIFFERS -> 200 a37f32b0e063c682
200 f37c2483e6ee4295 /api/menu/items/<25dcor>  DIFFERS -> 200 b264115cb91f2f44
200 a7c3b3f3fc7ccfe0 /api/menu/items/<ke7j9x>  DIFFERS -> 200 d27f9ec5a05740d9
200 dd93f44207e4a101 /api/menu/items/<xt2tlp>  DIFFERS -> 200 8845b2ec5413a437
200 0addbd908928b8b0 /api/menu/items/<0cdqy2>  DIFFERS -> 200 de188cf33d1dda5e
200 3d60c9af4a038d48 /api/menu/items/<4ope9r>  DIFFERS -> 200 417afffe99d6cf54
200 63f94b61603a8574 /api/menu/items/<llr7rh>  DIFFERS -> 200 c31ef5b3601eec10
200 7ab7b6c3dfa37b20 /api/menu/items/<b8uwh2>  DIFFERS -> 200 bc15a14fc809063c
200 2e8d1a374a350d61 /api/menu/items/<ybrot3>  DIFFERS -> 200 fcdc0b937334f638
200 29ad602a7d1268c3 /api/menu/items/<d5cy5m>  DIFFERS -> 200 ad9a3700333385ce
200 4f53cda18c2baa0c /api/menu/items/<tdx1q2>/servings  same
200 cac603eb5fd6dab4 /api/menu/items/<74reza>/servings  same
200 248072b5fd631727 /api/menu/items/<zr7rpp>/servings  same
200 3ad801cdbe51ac0d /api/menu/items/<25dcor>/servings  same
200 4f53cda18c2baa0c /api/menu/items/<ke7j9x>/servings  same
200 4f53cda18c2baa0c /api/menu/items/<xt2tlp>/servings  same
200 4f53cda18c2baa0c /api/menu/items/<0cdqy2>/servings  same
200 4f53cda18c2baa0c /api/menu/items/<4ope9r>/servings  same
200 4f53cda18c2baa0c /api/menu/items/<llr7rh>/servings  same
200 2d3d20bf3fad7731 /api/menu/items/<b8uwh2>/servings  same
200 4f53cda18c2baa0c /api/menu/items/<ybrot3>/servings  same
200 4f53cda18c2baa0c /api/menu/items/<d5cy5m>/servings  same
200 4f53cda18c2baa0c /api/menu/items/<tdx1q2>/modifier-groups  same
200 a43df666490d6565 /api/menu/items/<74reza>/modifier-groups  same
200 a43df666490d6565 /api/menu/items/<zr7rpp>/modifier-groups  same
200 4f53cda18c2baa0c /api/menu/items/<25dcor>/modifier-groups  same
200 4f09a6fa0249e1a3 /api/menu/items/<ke7j9x>/modifier-groups  same
200 4f53cda18c2baa0c /api/menu/items/<xt2tlp>/modifier-groups  same
200 4f53cda18c2baa0c /api/menu/items/<0cdqy2>/modifier-groups  same
200 4f53cda18c2baa0c /api/menu/items/<4ope9r>/modifier-groups  same
200 4f53cda18c2baa0c /api/menu/items/<llr7rh>/modifier-groups  same
200 a43df666490d6565 /api/menu/items/<b8uwh2>/modifier-groups  same
200 4f53cda18c2baa0c /api/menu/items/<ybrot3>/modifier-groups  same
200 f8cae1280072701f /api/menu/items/<d5cy5m>/modifier-groups  same
200 35689b7bb7e0b85e /api/inventory/recipes/<tdx1q2>  same
200 a8333b057dce4a89 /api/inventory/recipes/<74reza>  same
200 aba4a5f7c8532042 /api/inventory/recipes/<zr7rpp>  same
200 0951ecc5c1ffb6f7 /api/inventory/recipes/<25dcor>  same
200 ad8b8eaee1884f43 /api/inventory/recipes/<ke7j9x>  same
200 f5e4e1d98064664e /api/inventory/recipes/<xt2tlp>  same
200 b58949da08c2fd1a /api/inventory/recipes/<0cdqy2>  same
200 a5077806ab2ad6c6 /api/inventory/recipes/<4ope9r>  same
200 14d9271f1e412332 /api/inventory/recipes/<llr7rh>  same
200 dcad2f022a8918c4 /api/inventory/recipes/<b8uwh2>  same
200 edc99de7e89ebca1 /api/inventory/recipes/<ybrot3>  same
200 1c2f714b687f694a /api/inventory/recipes/<d5cy5m>  same
200 aa8357dc0d6cf681 /api/inventory/recipes/<tdx1q2>/cost  same
200 70059cd2d0dbb7de /api/inventory/recipes/<74reza>/cost  same
200 b454404258d11c5e /api/inventory/recipes/<zr7rpp>/cost  same
200 3302a4006c4afe58 /api/inventory/recipes/<25dcor>/cost  same
200 ced3c496ba9f6d7e /api/inventory/recipes/<ke7j9x>/cost  same
200 65493f877b00e0be /api/inventory/recipes/<xt2tlp>/cost  same
200 25ece34062ebf1e3 /api/inventory/recipes/<0cdqy2>/cost  same
200 58fbe547d1868b53 /api/inventory/recipes/<4ope9r>/cost  same
200 d9550fb93eab93af /api/inventory/recipes/<llr7rh>/cost  same
200 2ebd5c22d6827cf5 /api/inventory/recipes/<b8uwh2>/cost  same
200 9483eff5010e7884 /api/inventory/recipes/<ybrot3>/cost  same
200 83cfb9e5b2769f1a /api/inventory/recipes/<d5cy5m>/cost  same
200 1d1072955703d039 /api/cost/items/<tdx1q2>  same
200 ebf530dfe4d2de66 /api/cost/items/<74reza>  same
200 2979e128adcfb126 /api/cost/items/<zr7rpp>  same
200 5c24202888c904f1 /api/cost/items/<25dcor>  same
200 57b34a9b4b8ca738 /api/cost/items/<ke7j9x>  same
200 640d864af3fd4023 /api/cost/items/<xt2tlp>  same
200 3abfc9599267c969 /api/cost/items/<0cdqy2>  same
200 7491fe808ee8cacf /api/cost/items/<4ope9r>  same
200 6d89a943ccde2cfb /api/cost/items/<llr7rh>  same
200 8058d7e43fdfe9b2 /api/cost/items/<b8uwh2>  same
200 536e3f0ccee45cf7 /api/cost/items/<ybrot3>  same
200 04498512e3ed32c9 /api/cost/items/<d5cy5m>  same
200 ce47b6a5647e84c0 /api/kds/queue  DIFFERS -> 200 922c09610de64e00
200 d91aed7ba08a02e9 /api/kds/queue?station=KITCHEN  DIFFERS -> 200 4df5aa9cf3e439e7
200 b93f1176118c9cd9 /api/kds/queue?station=BAR  DIFFERS -> 200 8c19164d04270ed9
200 0987dfa338968f1f /api/kds/queue?station=COLD_KITCHEN  DIFFERS -> 200 0ce72f35302102ad
200 c5be5d5134cb4fe0 /api/kds/queue?station=DESSERT  DIFFERS -> 200 d2dd2a28f81343fe
200 81d3a0d4879912e5 /api/kds/queue?pageSize=200  DIFFERS -> 200 0c585ff758212ba2
200 59fa108d7c6baff6 /api/kds/stations  same
200 937e3e9232f8ab36 /api/kds/ready  same
200 2e97fe4d41c59b3b /api/kds/sla-config/KITCHEN  same
200 36c510ea90c4f798 /api/kds/sla-config/BAR  same
200 9b636f3c4e167d65 /api/floor/state  DIFFERS -> 200 6dc00473c1fb3c11
200 d97f0a05fa3b910e /api/pos/orders/<mrlzri>  DIFFERS -> 200 1dc73423fe0ede8b
200 451853fb698594cc /api/pos/orders/<lzjdrq>  DIFFERS -> 200 116fbc96e1020503
200 937753627ae4b4f5 /api/pos/orders/<yqn6vk>  DIFFERS -> 200 538f1d6256fc549a
200 21bd07ddb4313818 /api/pos/orders/<spu3k6>  DIFFERS -> 200 82e01f990033824f
200 4fe6a8f78d13136e /api/pos/orders/<l9r9ro>  DIFFERS -> 200 f8068a7f482ca2a6
200 8b40e77e8648bc0a /api/pos/orders/<nubxs2>  DIFFERS -> 200 222f1db1247c06eb
200 9564452bd85ca614 /api/stores  same
200 2b86425f9894a323 /api/stores/<zwoto6>/suggestion  same
200 93fd5b4feec7a9fd /api/store-requests  same
200 06e1eb553e4b4fbb /api/to-buy  same
200 93fd5b4feec7a9fd /api/cost-changes  same
200 47668a2cc7fa75d1 /api/stock/levels  same
500 506a0c04167350dc /api/stock/servings-left  same
200 93fd5b4feec7a9fd /api/stock/movements  same
200 93fd5b4feec7a9fd /api/stock/count-tasks  same
200 93fd5b4feec7a9fd /api/cost/items  same
200 93fd5b4feec7a9fd /api/cost/no-cost  same
200 fde262b2db1dc38e /api/inventory/items  DIFFERS -> 200 358df84c0ef73af6
200 b0c31b4b405b3f19 /api/inventory/levels  same
200 4f53cda18c2baa0c /api/inventory/batches  same
200 89b93fa39654176e /api/devices/printers/routes  same
```

## A fresh demo venue loaded by this run's loader (D27)

The copies above were loaded at 1838d639, so they hold no tracked dish. A demo venue loaded by this run's loader tracks its ten best sellers (prompt line 79), so three of the old reads answer 10 rows where they answered 0, on purpose:

- `GET /api/menu/availability`: 10 rows (the ten, each AVAILABLE) where there were 0;
- `GET /api/menu/availability/stock`: 10 rows (47 to 50 servings left each, low at 5, mode WARN; demo_best_sellers.md) where there were 0;
- `GET /api/cost/items`: 10 rows with a true cost (`demo_best_sellers.md`) where there were 0.

`/api/menu/availability/unavailable` stays at 0 rows. The stock shelves hold the first count of what the ten are made from (25 OPENING moves); every other stock item stays at 0, as before.
