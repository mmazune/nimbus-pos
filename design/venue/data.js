/* The venue on one evening: Tapas Downtown, Saturday 26 December 2026, 20:12. Every name and figure is invented.
   Prices include VAT. A line is born when somebody taps it and every total on every screen is a sum of lines. */
(function (root) {
const T0 = 20 * 60 + 12, VAT = 18;
const AREAS = [{ id: 'bar', n: 'Bar', from: 1, to: 22 }, { id: 'rest', n: 'Restaurant', from: 23, to: 42 }, { id: 'garden', n: 'Garden', from: 43, to: 60 }];
const SEATS = n => n <= 22 ? [2, 2, 4, 2, 2, 4, 2, 4, 2, 2, 6][n % 11] : n <= 42 ? [4, 4, 6, 6, 4, 4, 4, 2, 4, 6][n % 10] : [6, 4, 4, 8, 6, 10][n % 6];
/* who is on tonight. in = the minute the shift started */
const PEOPLE = [
  { id: 'samuel', n: 'Samuel', role: 'waiter', in: 1020, area: 'rest' }, { id: 'patience', n: 'Patience', role: 'waiter', in: 1020, area: 'rest' }, { id: 'aisha', n: 'Aisha', role: 'waiter', in: 780, area: 'garden' }, { id: 'joel', n: 'Joel', role: 'waiter', in: 780, area: 'bar' },
  { id: 'brian', n: 'Brian', role: 'bartender', in: 600, area: 'bar' }, { id: 'stella', n: 'Stella', role: 'bartender', in: 1020, area: 'bar' },
  { id: 'mercy', n: 'Mercy', role: 'cashier', in: 780, till: 1 }, { id: 'ivan', n: 'Ivan', role: 'cashier', in: 1020, till: 3 },
  { id: 'ruth', n: 'Ruth', role: 'supervisor', in: 780 }, { id: 'fatuma', n: 'Fatuma', role: 'host', in: 1020 }, { id: 'okello', n: 'Okello', role: 'chef', in: 780 }, { id: 'esther', n: 'Esther', role: 'manager', in: 900 },
  { id: 'dembe', n: 'Dembe', role: 'headchef', in: 840 }, { id: 'allan', n: 'Allan', role: 'headbar', in: 960 }, { id: 'kizito', n: 'Kizito', role: 'runner', in: 1020 }, { id: 'ronald', n: 'Ronald', role: 'keeper', in: 480 }, { id: 'judith', n: 'Judith', role: 'storeman', in: 540 }, { id: 'peter', n: 'Peter', role: 'buyer', in: 420 }, { id: 'sarah', n: 'Sarah', role: 'team', in: 960, job: 'Cleaner' }, { id: 'daniel', n: 'Daniel', role: 'accountant', in: 540 }, { id: 'naomi', n: 'Naomi', role: 'owner', in: 1080 }, { id: 'victor', n: 'Victor', role: 'auditor', in: 1100 },
  { id: 'martin', n: 'Martin', role: 'supervisor', in: null, due: 1290 }, { id: 'grace', n: 'Grace', role: 'waiter', in: null, was: [600, 1080] },
];
const ROLE = { waiter: 'Waiter', cashier: 'Cashier', supervisor: 'Supervisor', host: 'Host', runner: 'Runner', bartender: 'Bartender', headbar: 'Head bartender', chef: 'Chef', headchef: 'Head chef', keeper: 'Store keeper', storeman: 'Store manager', buyer: 'Buyer', team: 'Team member', accountant: 'Accountant', manager: 'Manager', owner: 'Owner', auditor: 'Auditor' };
/* the menu: food or drinks, then a group, then the thing. made: who makes it. m: minutes it usually takes. has: what somebody may be allergic to */
const G = { drinks: ['Popular', 'Beer', 'Spirits', 'Bottles', 'Cocktails', 'Wine', 'Soft drinks', 'Coffee and tea'], food: ['Popular', 'Tapas', 'Grills', 'Mains', 'Sides', 'Desserts'] };
const COOK = ['Rare', 'Medium', 'Well done'], SIDE = ['Chips', 'Salad', 'Rice', 'Matooke'], HOT = ['Mild', 'Hot'];
const M = [];
const add = (kind, g, made, rows) => rows.forEach(([n, p, m, x = {}]) => M.push({ id: M.length, n, kind, g, made, p: typeof p === 'number' ? p : null, sv: typeof p === 'number' ? null : p, m, ...x }));
add('drinks', 'Beer', 'bar', [['Nile Special', 8000, 3, { pop: 1 }], ['Club Pilsener', 8000, 3, { pop: 2 }], ['Bell Lager', 7000, 3, { pop: 6 }], ['Guinness', 10000, 3, { pop: 7 }], ['Castle Lite', 8000, 3, { pop: 10 }], ['Heineken', 12000, 3], ['Tusker Lager', 8000, 3], ['Smirnoff Ice', 9000, 3], ['Savanna Dry', 12000, 3], ['Hunter\u2019s Gold', 12000, 3], ['Tusker on tap', [['Glass', 7000], ['Jug', 24000]], 3]]);
const tot = (a, b, c) => [['Tot', a], ['Double', b], ['Bottle', c]];
add('drinks', 'Spirits', 'bar', [['Uganda Waragi', tot(6000, 11000, 90000), 3, { sub: 'Gin', pop: 15 }], ['Tanqueray', tot(15000, 28000, 240000), 3, { sub: 'Gin' }], ['Gordon\u2019s', tot(12000, 22000, 180000), 3, { sub: 'Gin' }], ['Johnnie Walker Black', tot(18000, 34000, 320000), 3, { sub: 'Whisky' }], ['Johnnie Walker Red', tot(13000, 24000, 190000), 3, { sub: 'Whisky' }], ['Jameson', tot(16000, 30000, 260000), 3, { sub: 'Whisky' }], ['Jack Daniel\u2019s', tot(17000, 32000, 290000), 3, { sub: 'Whisky' }], ['Smirnoff', tot(9000, 17000, 130000), 3, { sub: 'Vodka' }], ['Absolut', tot(13000, 24000, 200000), 3, { sub: 'Vodka' }], ['Captain Morgan', tot(10000, 19000, 150000), 3, { sub: 'Rum' }], ['Jose Cuervo', tot(14000, 26000, 230000), 3, { sub: 'Tequila' }], ['Hennessy VS', tot(28000, 54000, 480000), 3, { sub: 'Cognac' }]]);
/* for the table: a whole bottle, with ice and glasses */
add('drinks', 'Bottles', 'bar', [['Hennessy VS', 650000, 4], ['Belaire Ros\u00e9', 650000, 4], ['C\u00eeroc', 600000, 4], ['Belvedere', 700000, 4], ['Mo\u00ebt Brut', 850000, 4], ['Glenfiddich 15', 950000, 4], ['Martell Blue Swift', 1200000, 4], ['Hennessy XO', 2600000, 4], ['Johnnie Walker Blue', 2800000, 4], ['Don Julio 1942', 3200000, 4], ['Dom P\u00e9rignon', 3900000, 4]]);
add('drinks', 'Cocktails', 'bar', [['Mojito', 22000, 6, { pop: 5 }], ['Gin and tonic', 24000, 4, { pop: 8 }], ['Old Fashioned', 28000, 6], ['Passion caipirinha', 25000, 6, { pop: 11 }], ['Espresso martini', 30000, 6], ['Margarita', 26000, 6], ['Sangria jug', 75000, 6], ['Virgin mojito', 15000, 5]]);
add('drinks', 'Wine', 'bar', [['House red', [['Glass', 18000], ['Bottle', 85000]], 3, { pop: 14 }], ['House white', [['Glass', 18000], ['Bottle', 85000]], 3], ['Malbec', [['Glass', 24000], ['Bottle', 110000]], 3], ['Prosecco', [['Glass', 30000], ['Bottle', 140000]], 3]]);
add('drinks', 'Soft drinks', 'bar', [['Soda', 4000, 2, { pop: 3, ch: [['Which', ['Coke', 'Fanta', 'Sprite', 'Stoney']]] }], ['Water', 3000, 2, { pop: 4, ch: [['Which', ['Still', 'Sparkling']]] }], ['Fresh passion juice', 10000, 5, { pop: 9 }], ['Fresh mango juice', 10000, 5], ['Tonic water', 5000, 2, { pop: 12 }], ['Red Bull', 12000, 2]]);
add('drinks', 'Coffee and tea', 'coffee', [['Cappuccino', 10000, 5, { pop: 13, has: ['Milk'] }], ['African coffee', 9000, 5, { has: ['Milk'] }], ['Espresso', 7000, 4], ['African tea', 8000, 5, { has: ['Milk'] }]]);
add('food', 'Tapas', 'kitchen', [['Patatas bravas', 18000, 12, { pop: 2 }], ['Beef samosas', 12000, 10, { has: ['Gluten'], pop: 5 }], ['Croquettes', 20000, 12, { has: ['Milk', 'Gluten'] }], ['Meatballs', 26000, 14, { pop: 10, has: ['Gluten', 'Egg'] }], ['Calamari', 35000, 12, { has: ['Shellfish', 'Gluten'] }], ['Garlic prawns', 45000, 12, { has: ['Shellfish'], pop: 7 }], ['Tomato bread', 12000, 8, { has: ['Gluten'] }], ['Chorizo in wine', 30000, 12], ['Grilled halloumi', 26000, 10, { has: ['Milk'] }], ['Fish tacos', 32000, 14, { has: ['Fish', 'Gluten'] }]]);
add('food', 'Grills', 'kitchen', [['Goat ribs platter', 55000, 22, { pop: 3, ch: [['With', SIDE]] }], ['Chicken wings', 38000, 18, { pop: 1, ch: [['Heat', HOT]] }], ['Nyama choma platter', 48000, 22, { pop: 4, ch: [['With', SIDE]] }], ['Pork ribs', 45000, 22, { pop: 11, ch: [['With', SIDE]] }], ['Whole tilapia', 45000, 25, { has: ['Fish'], ch: [['With', SIDE]] }], ['Beef fillet skewers', 42000, 18, { ch: [['Cooked', COOK], ['With', SIDE]] }], ['Lamb chops', 65000, 22, { ch: [['Cooked', COOK], ['With', SIDE]] }]]);
add('food', 'Mains', 'kitchen', [['House burger', 32000, 16, { has: ['Gluten', 'Milk', 'Egg'], pop: 6, ch: [['Cooked', COOK], ['With', SIDE]], ex: [['Bacon', 6000], ['Extra cheese', 4000]] }], ['Chicken paella', 38000, 25, { has: ['Shellfish'] }], ['Vegetable paella', 30000, 22], ['Chips masala', 15000, 10, { pop: 8 }], ['Chef\u2019s rolex', 14000, 8, { has: ['Egg', 'Gluten'], ex: [['Extra cheese', 4000]] }], ['Caesar salad', 28000, 8, { pop: 12, has: ['Fish', 'Egg', 'Milk'] }]]);
add('food', 'Sides', 'kitchen', [['Chips', 8000, 8, { pop: 9 }], ['Rice', 6000, 5], ['Matooke', 8000, 8], ['Green salad', 9000, 5], ['Kachumbari', 6000, 5]]);
add('food', 'Desserts', 'kitchen', [['Churros', 18000, 8, { has: ['Gluten', 'Milk'] }], ['Chocolate cake', 20000, 4, { has: ['Gluten', 'Milk', 'Egg', 'Nuts'] }], ['Crema catalana', 19000, 4, { has: ['Milk', 'Egg'] }], ['Fruit plate', 15000, 6]]);
const by = Object.fromEntries(M.map(x => [x.n, x]));
/* a side is a dish of its own */
const SIDEOF = { Chips: 'Chips', Rice: 'Rice', Matooke: 'Matooke', Salad: 'Green salad' };
const ALLERGIES = ['Nuts', 'Shellfish', 'Fish', 'Milk', 'Egg', 'Gluten'];
const LATE = 20, COLD = 5, /* a ticket turns yellow at the usual minutes of its slowest dish, and is late so many minutes after that */ GR = { kitchen: 5, bar: 5, coffee: 5 }, SPOT = { bar: 'Bar', kitchen: 'Kitchen', coffee: 'Coffee bar' };
const CODES = { MTN: '600 100', Airtel: '700 200' };                         // the venue's own pay codes
const NOTES = [50000, 20000, 10000, 5000, 2000, 1000], COINS = [500, 200, 100];
/* cheaper for some hours. The price is fixed when the line is written, so a glass ordered at 21:59 keeps it */
const OFFERS = [{ m: 'Sangria jug', p: 60000, from: 1080, to: 1320 }, { m: 'Passion caipirinha', p: 19000, from: 1080, to: 1260 }, { m: 'Chicken wings', p: 30000, from: 1080, to: 1290 }, { m: 'Mojito', p: 15000, from: 1020, to: 1140 }];
root.DATA = { SIDEOF, OFFERS, T0, VAT, AREAS, SEATS, PEOPLE, ROLE, G, M, by, ALLERGIES, LATE, COLD, GR, SPOT, CODES, NOTES, COINS };
if (typeof module !== 'undefined') module.exports = root.DATA;
})(typeof window !== 'undefined' ? window : globalThis);
