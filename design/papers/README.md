# The papers

`index.html` is the drawing: open it, press it. 18 papers, 80 and 58 mm, registered for VAT or not, simple or with everything on the bill, training on or off. Venue, people and numbers are invented.

- `papers.js` holds every paper and its rule. `app.js` is the page around it. `build.py` makes `index.html` (needs `pip install segno` for the square code). `node check.js` looks at every paper at 14 widths, adds the sums up again, checks each weekday against the calendar and that URA is on none of them.
- Rules: `docs/direction/v3/13_WHOLE_APPLICATION.md` part 7 and V3-48, V3-49, V3-61. Built by T18P.
