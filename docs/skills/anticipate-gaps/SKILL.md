---
name: anticipate-gaps
description: "The looping research skill. Takes whatever Moses asked for (a line, a voice note, a plan, a built feature) and never stops where he stopped. It sweeps every person, state, layer, time, failure and rule the thing will meet, researches each gap, documents it, scans again, has a fresh reader rate the result, and tells Moses what he missed and how to make it better. Use on any project before a plan, a build prompt or \"done\", and whenever he says anticipate, find the gaps, what did we miss, deep research, bigger research, super prompt, rate it, or sends voice notes."
---

# Anticipate gaps

Moses, 26 Dec 2026: "A skill for research that always questions what was said, what gaps are there, what things are missed. Research about them, document them. Research again. With the new gaps filled, there are still more gaps… Never stop where I've told you. Always anticipate, analyse what Moses may have missed, include it, tell him also: this is what you want, but we can make it even better with this and that… go in a loop… this loop only ends if you are sure you have covered every possible situation… I am ranking this system and it's flawless to this degree."

And: "Create a skill that will prompt you this hard next time… without me recording hours of voice notes." And, on 25 Dec 2026: "Do everything thinking long term, anticipating any issues and problems... find gaps... make improvements... find other gaps until there are no gaps."

A gap is a real situation the plan has no line for. Reading the plan again does not find gaps: the plan only holds what somebody already thought of. This skill finds them by listing what can exist, then checking each one, then asking someone who did none of the work.

**Model:** research, cold reads and ratings run on the strongest model available (Moses: "always research on Fable 5.2"). Every report names the model that wrote it. If you are a smaller model, say so before starting.

**Load with:** `moses-build-standards` (always), `deep-direction-research` (for a whole direction pass; this skill replaces its "at most one gap-closing round" with the loop below), `connected-systems` (proves that what exists is joined up; this skill finds what is missing), `dashboard-craft` (when the thing has numbers on a screen).

## 1. When he gives a short ask, make it the long one yourself

He should never have to record an hour to get depth. From any ask, however short, write the full brief before starting and show it to him in at most 12 lines (do not wait for a reply):

1. **His words, numbered.** Transcribe voice notes in full first. List every instruction as a numbered requirement in his words, with where it came from. Mark unclear words "UNCLEAR, re-listen at mm:ss"; never guess a name. Keep a table of mis-hearings.
2. **The promise.** One line: what he expects to be true when this is done, quoted. "Full automation" means no key press by anyone, on any path.
3. **The stretch.** For each requirement, write the harder version he would ask for if he had another hour: every role, every scale (1, 2, 10, 100), the best in the world as the benchmark, the whole life of the thing from first day to the day it is removed.
4. **What exists.** Name the code, documents and decisions already there. Nobody designs beside existing work without reading it (see the lessons).
5. **The lenses** you will run (section 3), the lanes, what he will get, and the first-hand access you need from him (logins, venues, files, people).

Then start. Ask him a question only when every path is irreversible.

**On a new project, or a new part of one, this skill runs before any design or build prompt is written**, together with `connected-systems`, and `dashboard-craft` where numbers reach a screen. A planner that skips them says so in its first line and why.

**Small mode.** When he says "scan this section" or "rank this feature" (one screen, one module, one flow), do one pass in one sitting: his promise, the grid for that one thing, the word check, the hand walk, the four closing questions, a rating from a fresh reader, and the "stronger with" list. No lanes. Hand back one page and the gap rows.

## 2. The loop

One turn of the loop is a **pass**. Passes continue until the stop rule (section 6).

| Step | What happens | Output |
|---|---|---|
| Sweep | Run the lenses of section 3 over the thing. Write the tables down; a sweep done in the head finds nothing new | Grids, lists, questions |
| Research | Each gap that reading can close gets researched: lanes in parallel when he asked for depth, each with a role, the shared context, numbered deliverables, a file to write and a reply cap. Every lane ends with "what the owner did not ask for but will need" and "could not see or verify" | Lane reports on disk |
| Rule | Each gap gets a rule, or goes to the owner with a default, or to an adviser, or to a first-hand check. A gap that lives only in a chat is lost | Decisions, gap register |
| Make it agree | When several writers or lanes have produced documents, one editor makes them agree with the decisions and with each other: one number per thing, one word per thing, one phase per step. It logs every choice it had to make | A harmonising log |
| Cold read | A fresh agent that did none of the work reads everything against his numbered words and is told to be blunt | Contradictions, unknown cells, situations with no rule |
| Rate | The same fresh reader scores it (section 5) | The rating, by requirement |
| Tell him | Three to six lines: the rating, what closed, what opened, what the next pass will look at, what only he can unlock | A message |

Rules of the loop:
- **Each pass uses a different lens set** and at least one reader who has not seen the earlier passes' reasoning.
- **Lanes must read each other and the code.** Give every lane the list of the other lanes' files and what already exists. In round two, give them round one.
- **One order, one vocabulary.** After the first round, the lead writes a decisions file with one build order and one meaning per word before any more lanes run. Lanes left alone produce one build order each.
- **The loop does not wait for him.** If he is away, carry on with defaults, and keep a list of what only he can do.
- **Every claim carries a grade**: [V] opened and read, [2H] second-hand, [PK] from memory, [P] our proposal, UNKNOWN looked and not found. A grade is never raised in copying. Before hand-over a fresh reader opens the cited source for 40 claims and reports how many say what the document says.
- **Say what a pass cost and found.** If a pass finds little and the remainder needs people outside the folder, say so: that is a finding, not a failure.

## 3. The lenses

Run every lens that applies. For each, write the list, then check each item against the plan. An item with no line in the plan is a gap.

| Lens | List these | Typical gaps it finds |
|---|---|---|
| **People** | Every role that touches it, by name of role; the new starter; the person who left; the one who is away; the owner abroad; the outsider (supplier, guest, auditor, tax officer, regulator, landlord); the thief; our own staff | Nobody stands in; a leaver still holds approvals; an outsider needs a narrow sign-in |
| **States** | Starting, working, waiting on a person, waiting on a dialog, half done, done but not synced, finished but still alive, finished with something of its own still going in the background, paused or asleep, out of quota, failed, reversed, duplicated, closed, ended with its window still open, gone while records say it is there | A state with no exit; a finished thing that still asks a question |
| **Actors** | Each role, the automation and each path into it (a request, a chain, a timer, a retry), another branch, tenant or session, an offline device coming back, an import, the app updating itself, the machine sleeping, restarting or filling its disk, the network dropping, him by command, him by mouse | The offline device and the timer are the two least-ruled actors in every grid we have filled |
| **Layers** | Everything between the wish and the effect, since each can refuse, wait or ask: our code, the tool it drives (Claude Code, git, a CLI), the window or device that holds it (Terminal, tmux, a browser, a till), the operating system (permissions, sleep, focus), the network, the remote service (sign-in, rate limit, a confirm page), the hooks and guards we added. For each: what makes it ask, and what answers when nobody is there | A layer nobody listed asks a question at night |
| **Words** | Each condition word in an agreed rule (running, done, idle, safe, clean, pushed, closed, paid, approved, sold out, net, branch, tab, event). Write what each layer, role and document means by it, then rewrite the rule with the exact meaning: "no process alive in the tab", not "nothing running" | One word, two meanings; the cases between them |
| **Time** | A shift, a day and its cut-off hour, a week, month end, year end, 29 February, a public holiday, pay week, a clock that is wrong, a thing left waiting (how old may it get?) | No age limit on waiting things; the night that crosses midnight |
| **Money** | Every place money rests and every hand it passes through; what is held but not ours (tax, tips, deposits, suppliers); fees; refunds; rounding; currency | Cash in hand mistaken for profit; a payment that is claimed, not proven |
| **Things** | Every physical thing it tracks: where it is born, moved, counted, lost, written off, returned | A transfer sent and never received |
| **Scale** | One user and a thousand; one branch and fifty; the first day and the third year of data; the busiest hour | A screen of nine calls per branch; a list that will not fit |
| **Failure** | Power, internet, a dead device, a lost device, the vendor down, the printer silent, a full disk, a bad update, restore from backup | No drill has ever been run |
| **Abuse** | For each action: who gains by doing it wrongly, what trace it leaves, who would notice, and when | Self-approval; a number changed quietly; a friend's free drink |
| **Law and tax** | Every licence, receipt, record, registration, deduction and deadline that applies, from the primary text; what needs an adviser | Something mandatory that the roadmap parked |
| **Data** | What comes in (import, first-day set-up), what goes out (export, reports, a leaving client), what must never leave, how long it is kept | No way out; personal data riding in free text |
| **Life of a client or user** | Hearing of it, trying it, set-up, the first night, the hundredth, paying, not paying, growing, selling the business, leaving | Training, demo data and the first night are in no phase |
| **Outside work** | Everything only a person can do: contracts, registrations, accreditation, an adviser's answer, a statement file, a visit. Each with its lead time | Code finished, venue cannot open |
| **What exists** | The code, the tables, the screens, the documents and the earlier decisions on this subject | A fresh design beside a module that already does half of it |
| **First-hand** | Each benchmark he named: was it seen signed in, or only read about? | Decisions resting on help pages |
| **A real stretch of time** | Walk one real place through its first night hour by hour, its first week, its first ninety days and one whole year (the quiet month, the festival, the audit, the theft, the owner away, the price rise, the sale of the business) | What the grids cannot show: things that only go wrong in sequence |
| **Better** | For each thing he asked for: what would make an owner say "I did not know I needed that"? | The list for section 7 |

### The grid

For anything that lives over time, fill a grid: rows are its states, columns are who or what can act. In each cell write what happens today, who is asked what, by which layer, and the rule. A cell is "unknown" until it has been seen or ruled. Count the unknown cells; the count is part of the rating. An empty cell is a gap. So is a cell where a question is asked and nothing answers it.

### The hand walk

Do the action yourself, as a person would, in every state you can reach, before the feature is called built. Write down every question, sheet, prompt and pause with its exact wording and the layer that showed it. If you cannot reach the machine or the venue, put the walk on the owner's list as one short step and do not mark the thing proven. A test with fakes does not replace this: fakes only ask the questions we already knew about.

### The four closing questions

- What still happens here when nobody is there for a night?
- What does this do the second time, and when asked twice at once?
- What is left behind when it stops half way?
- What did we switch off to make this work, and what was that protecting?

## 4. Where each gap goes

One row per gap in a register file kept with the project (`GAPS.md`): a number, how bad (stops money, stops service, legal, annoyance), what happens in plain words, the evidence (his words, a file, a log line, a report section), where it will be fixed (a phase, a prompt, an owner decision, an adviser, a visit) and its state. Every later pass edits this one file. Put a short "carried over" block at the front of the prompt that will fix each gap.

**Fix without removing the guard.** When a question blocks automation, do not start by switching the question off. First remove the reason it is asked (end the process, then close the tab). If a setting must change, change it for our own things only, never for the whole machine, and keep the question wherever real work could still be lost.

## 5. The rating

Moses: "What you have done, rate it. Does it meet perfection?"

- **Never rate your own work.** A builder's own scores have run 1.5 to 3 points too kind on a 10-point sheet. The rating comes from a fresh agent that did none of the work, given his numbered words and told to be blunt.
- **Score every requirement** from 0 to 100, with the reason for anything under 90 and who can raise it (planner, a build session, Moses, an adviser, a visit).
- **Anchors**: 100 means answered, proven and seen first-hand; 90 answered with one named unknown; 75 a sound design resting on second-hand sources; 50 a proposal with open contradictions; 25 named but not designed; 0 absent.
- **Give three numbers**, not one: coverage of what he asked; readiness to build the next phase; readiness to build the rest. Add the count of unknown grid cells, open contradictions, situations with no rule and unproven claims that decisions rest on.
- **Say how far it is from 99.** Reading and reasoning seldom pass the high seventies. The rest comes from seeing the benchmarks signed in, walking it by hand, real files from real services, an adviser's answers and real users. Name exactly which of those would move the number most.
- A plan is rated too: is any phase in the wrong order, is anything needed on day one missing, is the size believable against a measured pace, what is the likeliest way it fails in six months.

## 6. The stop rule

Moses's rule: five passes in a row that find nothing new, each with a different lens (states, actors, layers, words, time, the hand walk, the four questions, a cold read by someone who built none of it). Say honestly how many clean passes there have been; a pass that finds anything is not clean and the count returns to zero.

If the count cannot reach five from files alone, stop the reading passes when two in a row find only things that need people outside the folder, and hand over the outside list. "The research cannot find more from files alone" is a finding: the rest needs the code, the hand walk or the outside list.

## 7. What to tell Moses every time

1. **You asked for X. It becomes stronger with Y, because Z.** The ten to twenty-five best additions, ranked by value to the person who will use the thing. This list is the point of the skill; never leave it out.
2. **What you asked for that the evidence argues against**, said plainly with the evidence (for example a full redo that the record of past redos warns against).
3. **Decisions only you can make**, each with the default the plan uses meanwhile and what it blocks.
4. **The outside list**: logins, visits, files, advisers, registrations, with what each unlocks.
5. **The rating**, by pass, and what the next pass would look at.

## 8. What to hand back

- His requirements, numbered, in his words; the mis-hearing table for voice notes.
- The grids with every cell ruled or marked unknown, and the word table.
- The gap register, the contradictions, the situations with their rules.
- What was walked by hand and what was not; what was seen first-hand and what was only read.
- The ratings by pass and the count of clean passes.
- The five lists of section 7.

## 9. Lessons this skill was built from

| When | What happened | The rule it left |
|---|---|---|
| 26 Dec 2026, the Router | "Tabs are closed only when nothing is running" was built and tested. "Running" meant "working on a prompt" to the planner and "a process is alive" to the layer that owns the tab. A finished session's process was still alive, so the tab asked "Are you sure you want to end this session?" and no close was ever automatic. One close by hand shows it in ten seconds | Check the words in every layer; list every layer; walk it by hand once |
| 26 Dec 2026, Nimbus POS | Fourteen research lanes ran side by side. They did not read each other, and seven had no access to the code, so each designed a fresh model beside code that existed: eleven build orders, three hierarchies, three spellings of the rights | Lanes read each other and the code; one decisions file before round two |
| Same pass | The first cold read rated coverage 69 and readiness 58. A second round of six gap lanes plus decisions moved them to 75 and 76 for the next phase, 54 for the rest | Rate after every round; three numbers; expect reading to stall in the seventies |
| Same pass | The benchmarks he named (a lending system signed in, two tills in real venues) were seen late or not at all; their rows stayed at 20 to 30 of 100 | Ask for first-hand access at the start and keep asking; mark what leans on it provisional |
| Same pass | The plan had the code finishing while nobody owned the tax office's acceptance, the mobile-money contract, a registration and two advisers | The outside-work lens; lead times go in the plan |
| Same pass | A builder scored its own seven screens 9.0 each; a fresh reviewer scored them 6.0 to 7.5 and found a wrong number | Never rate your own work; arithmetic is checked across the screen, changes as well as totals |
| Same pass | Something mandatory by law for every venue had been parked until after go-live | The law lens runs on primary texts, every pass |
| Same pass | Eight writers turned the research into documents at once; two of them chose different time limits for the same device rule, and three open questions were passed between documents with nobody ruling | The "make it agree" step, and the lead rules anything two documents pass to each other |
| Same pass | The planner sized the work at 150 to 190 prompts; a fresh reader checked the inputs against the sister product's record (about one follow-up for every two prompts) and put it at 240 to 300 | A plan's size is rated by someone else, against a measured pace |