# T19 gaps (anticipate-gaps, small mode), written before the first code

The thing: a right held by a person, and an ask that needs an answer, over one evening.

## His promise

"The owner can give the manager each permission… the same manager does the same for the supervisor." "He has super rights, he can perform anything anyone can perform." (Moses, 26 Dec 2026.)

## Grid: states of a right held by a person, by who or what can act

| State \ actor | Owner | Manager | Supervisor | The person | The clock | Another branch | A device still signed in |
|---|---|---|---|---|---|---|---|
| From a role at this branch | changes the role (reaches every holder) | changes what he holds himself, below his level | cannot give at all (B-RGT-003), gives timed only to floor (RS16) | sees source "Role: …" | role's last day ends it | does not count there (RS24) | next press reads it live (T19-D3) |
| An extra, open-ended | gives, chosen "no end" on purpose | gives within his own rights and limits | – | sees "Extra from …" | – | not there | live |
| An extra, timed | up to 90 days | up to 30 days | up to 12 hours | countdown | ends it by itself at `until` | not there | refused after `until`, at the next press |
| A removal | beats everything (RS18) | same, below his level | – | sees "Removed by …" | its `until` ends it | – | live |
| Waiting for a second person | the second (not giver, not receiver) | the second | – | not held yet | expires with the ask (7 days) | – | not held |
| Through a stand-in | sets it, someone above both | sets it if above both | – | the stand-in says yes first | `until` ends it; midnight in the real case | not there | live |
| Taken back while signed in | takes it | takes it | – | next press refused within 5 s | – | – | refused: live read (T19-D3) |
| Person stopped or let go | stops | stops below his level | – | every sign-in ends; tables, asks, till go to the supervisor | – | ends there too | every session revoked |

Unknown cells: 0. Ruled by a T19-D decision: on shift (D4), the evening (D5), the stand-in's exclusions (D6).

## Word check

| Word | What it means here, exactly |
|---|---|
| holds | the resolver's answer for this person, this branch, this moment (role at the branch with dates + extras − removals + stand-ins) |
| on shift | an OPEN `shifts` row opened by the person at this branch (T19-D4) |
| evening | the venue's business day by its cut-off hour (T19-D5) |
| alone | done by a supervisor holding a till after nobody answered in the venue's climb minutes, up to the evening's act-alone limit, marked `actedAlone` |
| answered | the first decision on the ask's own version and amount; any edit cancels it |
| sent | a line with `sent_at` set and not voided |

## The four closing questions

- **Nobody there for a night:** a timed right and a stand-in end by the clock of the next press (they are checked at every read, not by a job); an ask nobody answers climbs, then waits; it never answers itself.
- **Twice, and twice at once:** a limit is taken under one advisory lock per person, code and evening, so two at once cannot both pass; an answer claims the ask's row by version, so the second answer gets "already answered".
- **Stopped half way:** each grant, stand-in, take-over and count is one transaction with its rights-log line; nothing is left half written.
- **What we switched off:** the 30-second membership cache of the branch guard (it would let a stopped person press for 30 s) goes to 2 s; the token's list stops deciding rights. What they protected (speed) is measured in the perf runs.
