# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: journeys.spec.ts >> the other ways out, each clicked once: carry to tomorrow, send, remove, change the method
- Location: e2e/t12/journeys.spec.ts:140:5

# Error details

```
TimeoutError: locator.click: Timeout 20000ms exceeded.
Call log:
  - waiting for getByRole('dialog').getByRole('button', { name: 'Carry to tomorrow' })
    - locator resolved to <button type="button" class="inline-flex items-center justify-center gap-kit-8 rounded-kit-control whitespace-nowrap text-center text-kit-button font-kit h-kit-button-sm px-kit-20 flex-1 min-w-kit-0 bg-kit-primary text-kit-on-primary active:bg-kit-primary-2 outline-none focus-visible:shadow-kit-focus  transition-colors duration-kit-press ease-kit select-none touch-manipulation">Carry to tomorrow</button>
  - attempting click action
    - waiting for element to be visible, enabled and stable
  - element was detached from the DOM, retrying

```

# Page snapshot

```yaml
- generic [active] [ref=f2e1]:
  - generic [ref=f2e2]:
    - generic [ref=f2e3]:
      - banner [ref=f2e4]:
        - link "Nimbus POS, Today" [ref=f2e5] [cursor=pointer]:
          - /url: /manager/overview
          - generic [ref=f2e12]: Nimbus POS
        - navigation "Main" [ref=f2e13]:
          - link "Floor" [ref=f2e14] [cursor=pointer]:
            - /url: /manager/operations/floor
          - link "Menu" [ref=f2e15] [cursor=pointer]:
            - /url: /manager/menu
          - link "Stock" [ref=f2e16] [cursor=pointer]:
            - /url: /manager/stock
          - link "Staff" [ref=f2e17] [cursor=pointer]:
            - /url: /manager/staff/directory
          - link "More" [ref=f2e18] [cursor=pointer]:
            - /url: /manager/more
        - generic [ref=f2e20]:
          - search [ref=f2e21]:
            - generic [ref=f2e22]:
              - generic [ref=f2e25]: Search
              - textbox "Search" [ref=f2e26]
          - link "Alerts" [ref=f2e27] [cursor=pointer]:
            - /url: /manager/overview
          - generic [ref=f2e30]: Tapas Downtown
          - link "Daudi M., my account" [ref=f2e31] [cursor=pointer]:
            - /url: /manager/more
            - generic [ref=f2e32]: DM
      - generic [ref=f2e33]:
        - generic [ref=f2e34]:
          - button "Today ›" [ref=f2e35] [cursor=pointer]
          - heading "Close Sun 27 Dec" [level=1] [ref=f2e36]
        - button "Close the day · 23 loose ends left" [disabled] [ref=f2e38]
      - main [ref=f2e39]:
        - status [ref=f2e40]:
          - paragraph [ref=f2e41]:
            - generic [ref=f2e42]: "Table M15 has a line never sent: remove it — done."
        - generic [ref=f2e43]:
          - generic [ref=f2e44]:
            - generic [ref=f2e45]:
              - heading "23 loose ends · each has a way out" [level=2] [ref=f2e46]
              - paragraph [ref=f2e47]: The day cannot close until the list is empty. Business day ends 05:00 · now 21:21.
            - region "Loose ends" [ref=f2e48]:
              - generic [ref=f2e49]:
                - generic [ref=f2e50]:
                  - generic [ref=f2e51]:
                    - heading "Open tables · 16" [level=3] [ref=f2e52]
                    - button "Carry all 16 to tomorrow" [ref=f2e53] [cursor=pointer]
                  - generic [ref=f2e54]:
                    - generic [ref=f2e55]:
                      - paragraph [ref=f2e56]: Table M01 still open
                      - paragraph [ref=f2e57]: Sanyu A. · UGX 3,000 · last order 19:13
                    - generic [ref=f2e58]:
                      - button "Other ways" [ref=f2e59] [cursor=pointer]
                      - button "Carry to tomorrow" [ref=f2e60] [cursor=pointer]
                - generic [ref=f2e62]:
                  - generic [ref=f2e63]:
                    - paragraph [ref=f2e64]: Table M04 still open
                    - paragraph [ref=f2e65]: Sanyu A. · UGX 73,000 · last order 19:26
                  - generic [ref=f2e66]:
                    - button "Other ways" [ref=f2e67] [cursor=pointer]
                    - button "Carry to tomorrow" [ref=f2e68] [cursor=pointer]
                - generic [ref=f2e70]:
                  - generic [ref=f2e71]:
                    - paragraph [ref=f2e72]: Table V04 still open
                    - paragraph [ref=f2e73]: Gloria N. · UGX 235,000 · last order 19:46
                  - generic [ref=f2e74]:
                    - button "Other ways" [ref=f2e75] [cursor=pointer]
                    - button "Carry to tomorrow" [ref=f2e76] [cursor=pointer]
                - generic [ref=f2e78]:
                  - generic [ref=f2e79]:
                    - paragraph [ref=f2e80]: Table V02 still open
                    - paragraph [ref=f2e81]: Gloria N. · UGX 1,067,000 · last order 20:12
                  - generic [ref=f2e82]:
                    - button "Other ways" [ref=f2e83] [cursor=pointer]
                    - button "Carry to tomorrow" [ref=f2e84] [cursor=pointer]
                - generic [ref=f2e86]:
                  - generic [ref=f2e87]:
                    - paragraph [ref=f2e88]: Table M07 still open
                    - paragraph [ref=f2e89]: Sanyu A. · UGX 104,000 · last order 20:20
                  - generic [ref=f2e90]:
                    - button "Other ways" [ref=f2e91] [cursor=pointer]
                    - button "Carry to tomorrow" [ref=f2e92] [cursor=pointer]
                - generic [ref=f2e94]:
                  - generic [ref=f2e95]:
                    - paragraph [ref=f2e96]: Table T11 still open
                    - paragraph [ref=f2e97]: Brian O. · UGX 102,000 · last order 20:29
                  - generic [ref=f2e98]:
                    - button "Other ways" [ref=f2e99] [cursor=pointer]
                    - button "Carry to tomorrow" [ref=f2e100] [cursor=pointer]
                - generic [ref=f2e102]:
                  - generic [ref=f2e103]:
                    - paragraph [ref=f2e104]: Table M22 still open
                    - paragraph [ref=f2e105]: Gloria N. · UGX 130,000 · last order 21:21
                  - generic [ref=f2e106]:
                    - button "Other ways" [ref=f2e107] [cursor=pointer]
                    - button "Carry to tomorrow" [ref=f2e108] [cursor=pointer]
                - generic [ref=f2e110]:
                  - generic [ref=f2e111]:
                    - paragraph [ref=f2e112]: Table M15 still open
                    - paragraph [ref=f2e113]: Sanyu A. · UGX 110,000 · last order 20:37
                  - generic [ref=f2e114]:
                    - button "Other ways" [ref=f2e115] [cursor=pointer]
                    - button "Carry to tomorrow" [ref=f2e116] [cursor=pointer]
                - generic [ref=f2e118]:
                  - generic [ref=f2e119]:
                    - paragraph [ref=f2e120]: Table T04 still open
                    - paragraph [ref=f2e121]: Brian O. · UGX 229,000 · last order 20:46
                  - generic [ref=f2e122]:
                    - button "Other ways" [ref=f2e123] [cursor=pointer]
                    - button "Carry to tomorrow" [ref=f2e124] [cursor=pointer]
                - generic [ref=f2e126]:
                  - generic [ref=f2e127]:
                    - paragraph [ref=f2e128]: Table V05 still open
                    - paragraph [ref=f2e129]: Gloria N. · UGX 140,000 · last order 20:51
                  - generic [ref=f2e130]:
                    - button "Other ways" [ref=f2e131] [cursor=pointer]
                    - button "Carry to tomorrow" [ref=f2e132] [cursor=pointer]
                - generic [ref=f2e134]:
                  - generic [ref=f2e135]:
                    - paragraph [ref=f2e136]: Table M09 still open
                    - paragraph [ref=f2e137]: Sanyu A. · UGX 90,000 · last order 21:02
                  - generic [ref=f2e138]:
                    - button "Other ways" [ref=f2e139] [cursor=pointer]
                    - button "Carry to tomorrow" [ref=f2e140] [cursor=pointer]
                - generic [ref=f2e142]:
                  - generic [ref=f2e143]:
                    - paragraph [ref=f2e144]: Table T06 still open
                    - paragraph [ref=f2e145]: Brian O. · UGX 85,000 · last order 21:07
                  - generic [ref=f2e146]:
                    - button "Other ways" [ref=f2e147] [cursor=pointer]
                    - button "Carry to tomorrow" [ref=f2e148] [cursor=pointer]
                - generic [ref=f2e150]:
                  - generic [ref=f2e151]:
                    - paragraph [ref=f2e152]: Table B03 still open
                    - paragraph [ref=f2e153]: Brian O. · UGX 75,000 · last order 21:12
                  - generic [ref=f2e154]:
                    - button "Other ways" [ref=f2e155] [cursor=pointer]
                    - button "Carry to tomorrow" [ref=f2e156] [cursor=pointer]
                - generic [ref=f2e158]:
                  - generic [ref=f2e159]:
                    - paragraph [ref=f2e160]: Table T09 still open
                    - paragraph [ref=f2e161]: Brian O. · UGX 46,000 · last order 21:14
                  - generic [ref=f2e162]:
                    - button "Other ways" [ref=f2e163] [cursor=pointer]
                    - button "Carry to tomorrow" [ref=f2e164] [cursor=pointer]
                - generic [ref=f2e166]:
                  - generic [ref=f2e167]:
                    - paragraph [ref=f2e168]: Table M12 still open
                    - paragraph [ref=f2e169]: Sanyu A. · UGX 20,000 · last order 21:16
                  - generic [ref=f2e170]:
                    - button "Other ways" [ref=f2e171] [cursor=pointer]
                    - button "Carry to tomorrow" [ref=f2e172] [cursor=pointer]
                - generic [ref=f2e174]:
                  - generic [ref=f2e175]:
                    - paragraph [ref=f2e176]: Table M20 still open
                    - paragraph [ref=f2e177]: Gloria N. · UGX 28,000 · last order 21:18
                  - generic [ref=f2e178]:
                    - button "Other ways" [ref=f2e179] [cursor=pointer]
                    - button "Carry to tomorrow" [ref=f2e180] [cursor=pointer]
                - generic [ref=f2e181]:
                  - heading "Lines never sent · 6" [level=3] [ref=f2e183]
                  - generic [ref=f2e184]:
                    - generic [ref=f2e185]:
                      - paragraph [ref=f2e186]: Table M15 has a line never sent
                      - paragraph [ref=f2e187]: Sanyu A. · Chips · UGX 8,000
                    - generic [ref=f2e188]:
                      - button "Send it" [ref=f2e189] [cursor=pointer]
                      - button "Remove it" [ref=f2e190] [cursor=pointer]
                - generic [ref=f2e192]:
                  - generic [ref=f2e193]:
                    - paragraph [ref=f2e194]: Table T09 has a line never sent
                    - paragraph [ref=f2e195]: Brian O. · Cappuccino · UGX 26,000
                  - generic [ref=f2e196]:
                    - button "Send it" [ref=f2e197] [cursor=pointer]
                    - button "Remove it" [ref=f2e198] [cursor=pointer]
                - generic [ref=f2e200]:
                  - generic [ref=f2e201]:
                    - paragraph [ref=f2e202]: Table T09 has a line never sent
                    - paragraph [ref=f2e203]: Brian O. · Passion fruit cheesecake · UGX 20,000
                  - generic [ref=f2e204]:
                    - button "Send it" [ref=f2e205] [cursor=pointer]
                    - button "Remove it" [ref=f2e206] [cursor=pointer]
                - generic [ref=f2e208]:
                  - generic [ref=f2e209]:
                    - paragraph [ref=f2e210]: Table M12 has a line never sent
                    - paragraph [ref=f2e211]: Sanyu A. · Cola · UGX 8,000
                  - generic [ref=f2e212]:
                    - button "Send it" [ref=f2e213] [cursor=pointer]
                    - button "Remove it" [ref=f2e214] [cursor=pointer]
                - generic [ref=f2e216]:
                  - generic [ref=f2e217]:
                    - paragraph [ref=f2e218]: Table M12 has a line never sent
                    - paragraph [ref=f2e219]: Sanyu A. · Marinated olives · UGX 12,000
                  - generic [ref=f2e220]:
                    - button "Send it" [ref=f2e221] [cursor=pointer]
                    - button "Remove it" [ref=f2e222] [cursor=pointer]
                - generic [ref=f2e224]:
                  - generic [ref=f2e225]:
                    - paragraph [ref=f2e226]: Table M20 has a line never sent
                    - paragraph [ref=f2e227]: Gloria N. · House lager · UGX 28,000
                  - generic [ref=f2e228]:
                    - button "Send it" [ref=f2e229] [cursor=pointer]
                    - button "Remove it" [ref=f2e230] [cursor=pointer]
                - generic [ref=f2e231]:
                  - heading "Tills · 1" [level=3] [ref=f2e233]
                  - generic [ref=f2e234]:
                    - generic [ref=f2e235]:
                      - paragraph [ref=f2e236]: Till 1 not counted
                      - paragraph [ref=f2e237]: Opened 16:16 by Patience A.
                    - button "Count and close" [ref=f2e239] [cursor=pointer]
          - region "The day so far" [ref=f2e240]:
            - heading "The day so far" [level=2] [ref=f2e242]
            - generic [ref=f2e244]:
              - generic [ref=f2e245]:
                - paragraph [ref=f2e246]: Sales
                - paragraph [ref=f2e247]: UGX 407,000
              - generic [ref=f2e248]:
                - paragraph [ref=f2e249]: Voids
                - paragraph [ref=f2e250]: UGX 259,000 · 5
              - generic [ref=f2e251]:
                - paragraph [ref=f2e252]: Walk-outs
                - paragraph [ref=f2e253]: UGX 0 · 0
              - generic [ref=f2e254]:
                - paragraph [ref=f2e255]: Tills
                - paragraph [ref=f2e256]: 1 · 1 not counted · difference so far UGX 0
              - paragraph [ref=f2e258]: When the day closes, the day report goes to the owner and sold-out marks clear.
    - generic "Notifications"
  - alert [ref=f2e259]
```

# Test source

```ts
  62  |   const opened: string[] = [];
  63  |   for (const r of book.reports as Json[]) {
  64  |     const url = r.key === "waste" ? "/manager/reports/waste" : `/manager/reports/${r.key}`;
  65  |     await lap.goto(url);
  66  |     await answered(lap);
  67  |     // T14 (a T12 D18 lift): "to buy" is a list of now; it has no period, so no date chips.
  68  |     if (r.key === "to-buy") {
  69  |       await expect(lap.getByRole("button", { name: "Yesterday", exact: true })).toHaveCount(0);
  70  |     }
  71  |     // Filter by date: Yesterday, and the request carries yesterday's business day.
  72  |     if (r.key !== "to-buy") {
  73  |       const asked = lap.waitForRequest((q) => q.url().includes(`/api/report-book/${r.key}?`) && /from=\d{4}-\d{2}-\d{2}/.test(q.url()) && !q.url().includes("format=csv"));
  74  |       await lap.getByRole("button", { name: "Yesterday", exact: true }).click();
  75  |       const req = await asked;
  76  |       const from = new URL(req.url()).searchParams.get("from");
  77  |       expect(lap.url(), `${r.key}: the period is in the address`).toContain(`from=${from}`);
  78  |       await expect(lap.getByRole("button", { name: "Yesterday", exact: true })).toHaveAttribute("aria-pressed", "true");
  79  |       await lap.getByRole("button", { name: "Today", exact: true }).click();
  80  |       await answered(lap);
  81  |     }
  82  |     // Download the CSV: the server's file, with a header row.
  83  |     const dl = lap.waitForEvent("download");
  84  |     await lap.getByRole("button", { name: "Download", exact: true }).click();
  85  |     const file = await dl;
  86  |     const text = readFileSync((await file.path()) as string, "utf8");
  87  |     expect(text.split(/\r?\n/)[0].length, `${r.key}: the CSV has a header`).toBeGreaterThan(3);
  88  |     expect(file.suggestedFilename(), `${r.key}: named after the report`).toContain(r.key);
  89  |     opened.push(r.key);
  90  |     await prove(lap, DRAWN[r.key] ?? `Report-${r.key}`);
  91  |     await ph.goto(url);
  92  |     await answered(ph);
  93  |     await prove(ph, `${DRAWN[r.key] ?? `Report-${r.key}`}-Phone`);
  94  |   }
  95  |   expect(opened.length).toBe(24);
  96  |   await lap.goto("/manager/reports");
  97  |   await expect(lap.getByText("Your reports")).toBeVisible();
  98  |   await prove(lap, "Reports-List");
  99  |   await ph.goto("/manager/reports");
  100 |   await expect(ph.getByText("Your reports")).toBeVisible();
  101 |   await prove(ph, "Reports-List-Phone");
  102 |   // The owner and the accountant open their own reports; a report not theirs says so.
  103 |   const acc = await signIn(browser, "accountant1", LAPTOP);
  104 |   await acc.goto("/accounting/reports/cost-and-margin");
  105 |   await answered(acc);
  106 |   await prove(acc, "Accountant-Report-Cost-Margin");
  107 |   await acc.goto("/accounting/reports/voids");
  108 |   await expect(acc.getByText("This report is read by other roles")).toBeVisible();
  109 |   await acc.context().close();
  110 |   await lap.context().close();
  111 |   await ph.context().close();
  112 | });
  113 | 
  114 | test("the manager downloads the voids CSV and its rows match the screen", async ({ browser }) => {
  115 |   await voidLines(2);
  116 |   const lap = await signIn(browser, "manager1", LAPTOP);
  117 |   await lap.goto("/manager/reports/voids");
  118 |   await answered(lap);
  119 |   const table = lap.getByRole("region", { name: "Rows" });
  120 |   const shown = await table.locator("[data-row]").allInnerTexts();
  121 |   expect(shown.length, "voids on the screen").toBeGreaterThan(0);
  122 |   const dl = lap.waitForEvent("download");
  123 |   await lap.getByRole("button", { name: "Download", exact: true }).click();
  124 |   const rows = parseCsv(readFileSync((await (await dl).path()) as string, "utf8"));
  125 |   const head = rows[0];
  126 |   const body = rows.slice(1);
  127 |   expect(body.length, "CSV rows = screen rows").toBe(shown.length);
  128 |   const vi = head.indexOf("value");
  129 |   const ii = head.indexOf("item");
  130 |   const fromCsv = body.map((r) => `${r[ii]}|${Number(r[vi]).toLocaleString("en-GB")}`).sort();
  131 |   const fromScreen = shown.map((t) => {
  132 |     const cells = t.split(/\n|\t/).map((x) => x.trim()).filter(Boolean);
  133 |     return `${cells[0].replace(/ × \d+$/, "")}|${cells[cells.length - 1]}`;
  134 |   }).sort();
  135 |   expect(fromScreen, "item and value of every row").toEqual(fromCsv);
  136 |   await prove(lap, "Report-Voids-After-Download");
  137 |   await lap.context().close();
  138 | });
  139 | 
  140 | test("the other ways out, each clicked once: carry to tomorrow, send, remove, change the method", async ({ browser }) => {
  141 |   const st = await venue.ok("manager1", "GET", "day-close");
  142 |   const ends = st.looseEnds as Json[];
  143 |   const unsent = ends.filter((e) => e.kind === "UNSENT_LINE");
  144 |   expect(unsent.length, "the venue has unsent lines").toBeGreaterThan(1);
  145 |   const lap = await signIn(browser, "manager1", LAPTOP);
  146 |   await lap.goto("/manager/overview/close");
  147 |   // Send one unsent line, remove another.
  148 |   const sendRow = lap.locator('[data-loose-end="UNSENT_LINE"]').first();
  149 |   await expect(sendRow.getByRole("button", { name: "Send it" })).toBeVisible();
  150 |   const before = await lap.locator('[data-loose-end="UNSENT_LINE"]').count();
  151 |   await sendRow.getByRole("button", { name: "Send it" }).click();
  152 |   await expect(lap.locator('[data-loose-end="UNSENT_LINE"]')).not.toHaveCount(before);
  153 |   const mid = await lap.locator('[data-loose-end="UNSENT_LINE"]').count();
  154 |   if (mid > 0) {
  155 |     await lap.locator('[data-loose-end="UNSENT_LINE"]').first().getByRole("button", { name: "Remove it" }).click();
  156 |     await expect(lap.locator('[data-loose-end="UNSENT_LINE"]')).not.toHaveCount(mid);
  157 |   }
  158 |   // Carry one open table to tomorrow, with a reason.
  159 |   const tables = await lap.locator('[data-loose-end="OPEN_TABLE"]').count();
  160 |   await lap.locator('[data-loose-end="OPEN_TABLE"]').first().getByRole("button", { name: "Carry to tomorrow" }).click();
  161 |   await lap.getByRole("dialog").getByLabel("Why, if you want to say").fill("Guests past midnight");
> 162 |   await lap.getByRole("dialog").getByRole("button", { name: "Carry to tomorrow" }).click();
      |                                                                                    ^ TimeoutError: locator.click: Timeout 20000ms exceeded.
  163 |   await expect(lap.locator('[data-loose-end="OPEN_TABLE"]')).toHaveCount(tables - 1);
  164 |   // A pending mobile-money payment, settled by changing the method to cash.
  165 |   const open = (await venue.ok("manager1", "GET", "day-close")).looseEnds.find((e: Json) => e.kind === "OPEN_TABLE");
  166 |   const pend = await venue.ok("cashier1", "POST", `pos/orders/${open.subjectId}/payments/pending`, { amount: "5000", payerPhone: "+256700000124" });
  167 |   await lap.reload();
  168 |   await lap.locator('[data-loose-end="PAYMENT_PENDING"]').getByRole("button", { name: "Change the method" }).click();
  169 |   await lap.getByRole("dialog").getByLabel("Why the method changes").fill("Guest paid in cash instead");
  170 |   await prove(lap, "Day-Close-Change-Method");
  171 |   await lap.getByRole("dialog").getByRole("button", { name: "Change the method" }).click();
  172 |   await expect(lap.locator('[data-loose-end="PAYMENT_PENDING"]')).toHaveCount(0);
  173 |   const pays = await venue.ok("manager1", "GET", `pos/orders/${open.subjectId}/payments`);
  174 |   const p = (Array.isArray(pays) ? pays : pays.data ?? pays.payments ?? []).find((x: Json) => x.id === pend.id);
  175 |   expect(p?.method, "the method changed on the server").toBe("CASH");
  176 |   // The phone: tapping a loose end offers its ways out in a sheet.
  177 |   const ph = await signIn(browser, "manager1", PHONE);
  178 |   await ph.goto("/manager/overview/close");
  179 |   await ph.getByRole("button", { name: /still open/ }).first().click();
  180 |   await expect(ph.getByRole("dialog").getByRole("button", { name: "Carry to tomorrow" })).toBeVisible();
  181 |   await prove(ph, "Day-Close-Phone-Ways-Out");
  182 |   await ph.context().close();
  183 |   await lap.context().close();
  184 | });
  185 | 
  186 | test("a day that will not close: three loose ends, each cleared its own way, then the close", async ({ browser }) => {
  187 |   const day = await businessDay();
  188 |   // Set the day up as the floor leaves it at closing: every open bill but one carried to tomorrow by the
  189 |   // manager, a mobile-money payment left pending, and the till still uncounted (three loose ends).
  190 |   let st = await venue.ok("manager1", "GET", "day-close");
  191 |   const opens = (st.looseEnds as Json[]).filter((e) => e.kind === "OPEN_TABLE");
  192 |   const hasUnsent = new Set<string>();
  193 |   let last = "";
  194 |   for (const e of st.looseEnds as Json[]) {
  195 |     if (e.kind === "OPEN_TABLE") last = e.subjectId;
  196 |     if (e.kind === "UNSENT_LINE") hasUnsent.add(last);
  197 |   }
  198 |   const keep = opens.find((e) => !hasUnsent.has(e.subjectId))!;
  199 |   expect(keep, "an open table with every line sent").toBeTruthy();
  200 |   let pendOn = "";
  201 |   for (const e of opens) if (e.subjectId !== keep.subjectId) {
  202 |     pendOn ||= e.subjectId;
  203 |     await venue.ok("manager1", "POST", `pos/orders/${e.subjectId}/carry-over`, { reason: "Guests past midnight" });
  204 |   }
  205 |   const pend = await venue.ok("cashier1", "POST", `pos/orders/${pendOn}/payments/pending`, { amount: "10000", payerPhone: "+256700000123" });
  206 |   st = await venue.ok("manager1", "GET", "day-close");
  207 |   expect((st.looseEnds as Json[]).map((e) => e.kind).sort(), "three loose ends").toEqual(["OPEN_TABLE", "PAYMENT_PENDING", "TILL_NOT_COUNTED"]);
  208 |   const till = (st.looseEnds as Json[]).find((e) => e.kind === "TILL_NOT_COUNTED")!;
  209 | 
  210 |   const ph = await signIn(browser, "manager1", PHONE);
  211 |   await ph.goto("/manager/overview/close");
  212 |   await expect(ph.getByRole("button", { name: "Close the day · 3 loose ends left" })).toBeDisabled();
  213 |   await prove(ph, "Day-Close-Phone");
  214 |   await ph.context().close();
  215 | 
  216 |   const lap = await signIn(browser, "manager1", LAPTOP);
  217 |   await lap.goto("/manager/overview/close");
  218 |   const closeBtn = lap.getByRole("button", { name: /^Close the day/ }).first();
  219 |   await expect(closeBtn).toHaveText("Close the day · 3 loose ends left");
  220 |   await expect(closeBtn).toBeDisabled();
  221 |   await prove(lap, "Day-Close");
  222 |   // The server refuses too, naming the loose ends.
  223 |   const refused = await venue.call("manager1", "POST", "day-close", { day });
  224 |   expect(refused.status, "close refused with loose ends").toBe(409);
  225 | 
  226 |   // 1. The open table: a walk-out, with what happened.
  227 |   // T14 (a T12 D18 lift): the row keeps its usual way out; Walk-out is under "Other ways".
  228 |   await lap.locator('[data-loose-end="OPEN_TABLE"]').getByRole("button", { name: "Other ways" }).click();
  229 |   await lap.getByRole("dialog").getByRole("button", { name: "Walk-out" }).click();
  230 |   await lap.getByRole("dialog").getByLabel("What happened").fill("Left without paying after the band");
  231 |   await prove(lap, "Day-Close-Walk-Out");
  232 |   await lap.getByRole("dialog").getByRole("button", { name: "Walk-out" }).click();
  233 |   await expect(lap.locator('[data-loose-end="OPEN_TABLE"]')).toHaveCount(0);
  234 |   await expect(closeBtn).toHaveText("Close the day · 2 loose ends left");
  235 |   const walked = await venue.ok("manager1", "GET", `pos/orders/${keep.subjectId}`);
  236 |   expect(walked.status, "the bill is closed as a walk-out").toBe("VOIDED");
  237 | 
  238 |   // 2. The till: counted blind and closed, at what the drawer holds.
  239 |   const tills = await venue.ok("manager1", "GET", `report-book/till?from=${day}&to=${day}`);
  240 |   const tr = (tills.rows as Json[]).find((r) => r.status === "OPEN");
  241 |   await lap.locator('[data-loose-end="TILL_NOT_COUNTED"]').getByRole("button", { name: "Count and close" }).click();
  242 |   await lap.getByRole("dialog").getByLabel("Cash counted in the drawer, UGX").fill(String(Math.round(Number(tr?.expected ?? 0))));
  243 |   await lap.getByRole("dialog").getByRole("button", { name: "Count and close" }).click();
  244 |   await expect(lap.locator('[data-loose-end="TILL_NOT_COUNTED"]')).toHaveCount(0);
  245 |   const counted = await venue.ok("manager1", "GET", `tills/${till.subjectId}`);
  246 |   expect(counted.status, "the till is counted").not.toBe("OPEN");
  247 | 
  248 |   // 3. The pending mobile money: its reference entered.
  249 |   await lap.locator('[data-loose-end="PAYMENT_PENDING"]').getByRole("button", { name: "Enter the reference" }).click();
  250 |   await lap.getByRole("dialog").getByLabel("The mobile-money reference").fill("MP-T12-0001");
  251 |   await lap.getByRole("dialog").getByRole("button", { name: "Enter the reference" }).click();
  252 |   await expect(lap.locator('[data-loose-end="PAYMENT_PENDING"]')).toHaveCount(0);
  253 |   const payments = await venue.ok("manager1", "GET", `pos/orders/${pendOn}/payments`);
  254 |   const paid = (Array.isArray(payments) ? payments : payments.data ?? payments.payments ?? []).find((p: Json) => p.id === pend.id);
  255 |   expect(paid?.status, "the payment is confirmed").toBe("COMPLETED");
  256 | 
  257 |   // The close, then the day report.
  258 |   await expect(closeBtn).toHaveText("Close the day");
  259 |   await prove(lap, "Day-Close-Ready");
  260 |   await closeBtn.click();
  261 |   await lap.waitForURL(/\/manager\/reports\/day\?/);
  262 |   await answered(lap);
```