Skills loaded first: build-start, data-money, slow-qa, pipeline. Read as files: docs/skills/connected-systems/SKILL.md, docs/skills/anticipate-gaps/SKILL.md. Not listed here: none missing.

# T21A progress

Model: Opus 5.5 (claude-opus-5-5). Branch `t21a/days` from `fce0d76a`.

| Item | State | Proof |
|---|---|---|
| Preflight | T19 report present; e2e database `nimbus_event_t21a_e2e` migrated and seeded at `fce0d76a`; baseline e2e 137 suites passed, 0 failed; demo copy `nimbus_event_t21a_democopy` loaded at `fce0d76a` | `proof/T21A/baseline_e2e.txt` |
| Read-back, gaps | written | `reports/T21A_READ_BACK.md`, `reports/T21A_GAPS.md` |
| Part 0 red at the base | 12 of 14 red, each for its own bug; 0g and the PIN clash passed at the base (see D20) | `proof/T21A/part0_red.txt` |
| Part 0 and 1 green | 14 of 14 on a freshly migrated database | `proof/T21A/part0_green_try1.txt` |
| 0i timings | before: 7 reads for one answer of the resolver; after: see the after file | `proof/T21A/part0i_perf_before.json`, `part0i_perf_after.json` |

## Decisions taken

T21A-D1 to D12 are in `reports/T21A_READ_BACK.md`.

- **T21A-D13. What a stand-in carries is judged by the stand-in's own roles.** The RS7 wall (buying, suppliers, the books) is carried only when the stand-in's own roles are not all walled (waiter, cashier, supervisor). The owner's acts, Nimbus's keys and `dev:*` are never carried. A stand-in source is never the second person for a grant (403 STAND_IN_NOT_SECOND).
- **T21A-D14. Take-back answers no reset token** (T15's rule: a token is never in an answer). It answers when the new password set-up expires and the new PIN's set-up token, which only the person types. A person let go (TERMINATED) is not taken back.
- **T21A-D15. The PINs of before.** A PIN set before T21A is moved to the person only for the branch of the last PIN set-up they used (the one place the old lookup's branch is known). Where none is known (a seeded PIN), the one function still finds it by the old lookup, and the first sign-in carries it to the person's other branches. Nobody at the demo venue sets a new one.
- **T21A-D16. The clock inside a closed day.** After the close, a new act whose clock still falls inside the closed day is refused (409 DAY_CLOSED, with when the next day starts): the next day opens at the cut-off, by hand (`pos:day:open`), or early for a bill carried over. An act on a bill of the closed day is refused too: it comes in as a late entry.
- **T21A-D17. The list has two grades.** The five kinds that carry money into the day (bills, lines not sent, tills, payments waiting, goods on the road) block every close but a forced one. The rest (asks waiting, lone acts, people on shift, papers not in, papers not checked, the phones and the card not read) are "to see": the close by itself waits for them too (the prompt's ruling on RS36 and V3-66: nothing left), the manager's own close turns each one left into a follow-up with a name and a date, and a forced close (two names) leaves the money lines too, each a follow-up. The old `GET /api/day-close` keeps `looseEnds` as the five kinds, so the screen and the T14 browser suite read what they always read; the whole list is in `left`.
- **T21A-D18. The second name of a forced close** is anybody here who may close or answer for a supervisor, by PIN, not the person closing (G-82: a venue with one manager has the supervisor).
- **T21A-D19. The phones' difference by network.** The register (T17) has no split of mobile money by network; the card's figure is its `money.taken_card`, and MTN and Airtel are read from the same payment rows by their network, marked `register-exempt` with the reason. T23 builds the map on these reads.
- **T21A-D20. 0g at the base.** The race of a cash payment between the take-over's figure and its lock did not land in 12 rounds at the base (the window is a few milliseconds). The repair is proven by reading the order of the code and by the test that runs the two at once; a deterministic red is made in part 0's report by the planted order (see the report).
- **T21A-D21. The ANSWER limit.** The limit of an extra right "may answer, up to N a night" is obeyed through `useLimit` under its own code `ANSWER` (one act: refused over N; the evening: the sum).
- **T21A-D22. The drawer lock.** A cash payment with no till code (a bill paid at the table) takes the drawer lock of `*`, which every take-over takes after its own till's: a take-over never counts across a payment in flight.

## Left out, and why

(filled as the run goes)
