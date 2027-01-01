Model: Opus 5.5 (claude-opus-5-5). Skill: anticipate-gaps, small mode, written before the first line of code.

# S0 gaps: the kit, the look, and an app that opens without a server

## His words, numbered
1. "The drawings are okay. I just wanted it to feel more premium, especially the display screens. They're a bit too gray for my liking. Just make it feel visually striking, shows the points." (1 Jan 2027)
2. "I want you to compare both of them side by side… whichever one wins is the one we go with" (1 Jan 2027, V3-112)
3. "Whatever I see here will be identical to what will be programmed." (28 Dec 2026)
4. The prompt's real case: 800-wide tablet at 20:12; the same at 23:48 with 56 of 60 tables, 50 tabs, 62 tickets; then the web server switched off and the app still opens.

**The promise.** What the owner sees in `design/venue/` is what the kit draws, at every width and in the worst house, and the app no longer needs a web server to open.

## The grid: the app's life on one machine (states × actors)

States are rows. Actors are columns: the person, the route guard, the API, the network, the machine (sleep, reload, text size), the operator who serves the files, and a second tab. A cell holds what happens and the rule.

| State | Person | Guard | API | Network | Machine | File server / operator | Second tab |
|---|---|---|---|---|---|---|---|
| Files served, nobody signed in | sees the sign-in | sends every guarded address to `/login`, **before any page content paints** (rule: guard renders nothing until it knows) | not asked | if down: the sign-in still opens (files are local); asking says "no internet" | reload keeps the address | `nimbus.json` missing: own origin (S0-D3) | same |
| Signing in | types PIN | waits | answers or refuses | drops mid-request: the error part, typed PIN cleared (a PIN is never kept) | | | |
| Signed in, allowed page | works | renders | answers | drops: "no internet" strip; the page keeps its last copy | sleeps and wakes: the live line asks again once, no storm (one live function) | | signs out in one tab: the other finds the token gone on its next ask, and goes to sign-in |
| Signed in, page not allowed for the role | refused, or sent to the role's home **as before** (the before matrix is the rule) | decides from one registry | the API refuses as before (unchanged) | | | | |
| Token expired | | | 401 | | | | refresh as today (AuthProvider unchanged) |
| Address with square brackets, opened directly | sees the record | | | | reload: the same record | a plain folder server has no rewrite: the `404.html` hand-off or a query (open; settled in the spike) | |
| Address of a retired page (the 8 redirects) | lands where it landed before, query kept | | | | | no server redirect exists any more: the page redirects in the browser, and shows nothing while it does | |
| The other server (address changed in `nimbus.json`) | signs in again (tokens belong to one API) | | the second API | | the machine's own setting wins over the file (S0-D3) | changing the file takes effect on the next load, not mid-session | |
| This machine alone (V3-58, T18A) | the "alone" part shows | | unreachable | | | | the place is left in `send()` and `useLive()` (not built in S0) |
| Text size large (1.25) | the parts hold: nothing cut, no sideways scroll | | | | kept on the machine | | the other tab reads it on load |
| Gallery asked for in a venue build | "Not found" | | | | | the build without the flag does not hold the gallery's parts | |

Unknown cells before the spike: 2 (the bracket addresses, and clean addresses on a plain folder server). Both are settled in part 6 by numbered decisions.

## The word check

| Word | What each layer means | The exact meaning here |
|---|---|---|
| "opens without a server" | web server (Next) versus the API | No **web** server: plain files from any folder server. The API is still needed to sign in and to work |
| "grey" | a colour with no hue | A token whose R, G and B lie within 8 of each other (S0-D2) |
| "late" | the drawing's lanes; V3-71 | `lateness(waited, usual)`: late when waited is more than usual + 5 minutes; soon from usual to usual + 5; waiting below; new under 2 minutes (the drawing's `engine.js`; checked in part 4) |
| "part" | a kit component | A component in `components/kit/` that takes data and calls back, and never calls the API |
| "flash" | a paint of what the role may not see | Any frame whose DOM holds the page's content before the guard has decided |
| "the same line again" (Back) | scroll and the chosen row | The scroll offset of the page's own scroller and the focus on the row that was opened |

## The four closing questions

- **What still happens here when nobody is there for a night?** The live line keeps asking on its timer (today's 34 timers). In S0 it goes through `useLive()`, which pauses while the page is hidden: React Query's `refetchIntervalInBackground: false`, kept as it is today.
- **What does this do the second time, and when asked twice at once?** `send()` keeps today's behaviour: the callers that pass an idempotency key still pass it, and a key is never added or dropped. A double tap is kept out by the buttons, as today.
- **What is left behind when it stops half way?** A page that stopped half way through the export move has a half-built `out/`. The build writes `out/` whole each time, and `web.sh` serves only a finished `out/`.
- **What did we switch off to make this work, and what was that protecting?** The server-side rendering of 73 pages. It protected nothing but build-time prerendering; the guard was always in the browser. The server redirects of 8 pages go too: their targets stay the same, and the browser redirect keeps the query.

## Gap register

| No. | How bad | What happens | Evidence | Where fixed | State |
|---|---|---|---|---|---|
| S0-G1 | service | A deep link to a `[param]` page 404s on a plain folder server | Next export writes `[id].html` | Part 6, spike decision | open |
| S0-G2 | annoyance | Changing the API in `nimbus.json` leaves the old API's tokens in storage, so the first ask is a 401 | tokens in localStorage have no owner | Part 6: tokens are kept per API address | open |
| S0-G3 | service | A page that reads its query in `getServerSideProps` (3 redirects) loses the query when it moves to the browser | `cashier/queue`, `manager/operations/tables`, `waiter/orders/new` | Part 6: the browser redirect copies the query | open |
| S0-G4 | annoyance | The old screens' words are not in the words file | S0-D6 | S1 to S3 rebuild them | carried |
| S0-G5 | service | Sound, the service worker, the store on the machine and the waiting list are not in S0 | prompt, "Not in it" | T18A, T18B: their place is left in `send()` and `useLive()` | carried |
