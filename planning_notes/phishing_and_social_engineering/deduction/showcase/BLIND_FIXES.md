# Showcase blind-playtest fixes: SC1, SC3, SC6

Design pass, 3 December 2026. This pass plans the fixes; it builds nothing. The sources are the three blind runs
(`/data/tmp/scratch/ded-bl/{sc1,sc3,sc6}/session.jsonl`, all calls right), `SHOWCASE_PLAN.md` §0, §2, §4 and §7,
the case sheets, the scenarios and the engine at branch head `3faef00cc`. Line numbers are from that head; packets
re-read before they edit.

**The goal.** Each showcase must show its feature so that a newcomer feels it. SC1 is the board and counting, SC3 is
favours, and SC6 is the reporting channels.

**Severity.** **High**: the feature or lesson does not land, or the game leaks the answer. **Medium**: the player
is confused or slowed, or the showcase feels unfinished. **Low**: polish.

**Rule kept.** Every engine change below is opt-in by a new field, or sits on a deduction-only path (the board, the
deduction strings, the favour debrief, the deduction lints). Scenarios without `social.deduction` see no change.

---

## 1. SC1 "The Last Course" (`showcase_deduction_board`)

What the run showed (seq numbers are from the SC1 session). The tester marked from the board, read the keypad log,
the tablet photo and the vanity case, and never opened the briefcase. They finished on "10 of 12". The missing two
were Thorne's `in_corridor` and his `business_gain`. The inspector's car arrived on its timer at seq 235. The board
was then opened at seq 245, and it showed "Make the call" under an intro line that said "Your marks are notes;
nothing counts until you act on it".

| # | Finding | Real or by design | Smallest fix | Sev |
|---|---|---|---|---|
| 1.1 | "Poisoner (Poisoner)" | Being fixed in the engine (`sameWord`, `deduction-model.js:106`) | None here | — |
| 1.2 | "10 of 12", felt unfinished | **By design, but nothing signals it.** Thorne's `in_corridor` (`scenario.json.erb:816-831`) has only Dace's after-close route (`sc1_inspector.ink:113-115`), so it can only be worked out by count. That count is the headline "aha" (plan §2). `business_gain` *is* findable (the briefcase, `:565-592`), but the count had already settled it, and the debrief's pigeonhole line does not say where it was | **Data (P1):** Dace's nudge knot (`sc1_inspector.ink:66-88`) ends with "Nobody saw who was on that landing. You won't find it written down: count it." Ashdown's `ask_upstairs` (`sc1_housekeeper.ink:50`) already sets this up. **Engine (P2, E2-d):** an intelFact may set `deduction.countOnly: true`. The board then shows the cell as "Work it out: no record shows this", not "Hidden", and the progress line reads "10 of 11 clues found; 1 to work out" (`deduction-model.js:133-134`, `deduction-strings.js:59-60`). The debrief's `pigeonholeUnfound` (`deduction-strings.js:194`) adds the clue's place ("...the agreement in the briefcase would have shown it directly") | Medium |
| 1.3 | The keypad, tablet and study codes are handed over in the open, so the locks felt decorative | **Partly by design.** SC1 teaches the board, not locks. The gates exist for DL8 and to put the study before the tablet. But two things make them hollow: the start lockpick (`:37-43`) opens the desk and both cases, so Ashdown's kind word, the one witness-influence lever, never matters; and the code from Dace is used without any consequence | **Data.** (a) Remove the lockpick from `startItemsInInventory` (`:37-43`). The desk key from Ashdown's kind word (`sc1_housekeeper.ink:91-101`) becomes the only route to the desk and the cases, so being kind to her pays. No clue is lost: Ashdown also gives Pellow's `in_corridor`, and the briefcase clue is count-decidable. (b) Make the study code teach lesson (1). The keypad log's message (`:665`) gains a last line: "21:14: Hollowmere police code. (That was you. The log names the code, not who typed it.)" The outside panel (`:631`) says "Last code used: Hollowmere police, just now". (c) The sticky note stays. Dace's "that's how half my burglaries start" (`sc1_inspector.ink:92`) is the joke and the lesson | Medium |
| 1.4 | The kettle and the tray are pointless pickups | **Real.** They are room-map decor cups and a kettle dispenser (`core/rooms.js:2936-2955`, `systems/dispensers.js:35-41`, `consumables.js:83-91`). In a `disableAttacks` mystery they look like leads and do nothing | **Engine (E1-c):** an opt-in scenario key `"ambientConsumables": false`, read at `rooms.js:2939` (the decor cup stays scenery with no pickup) and by the dispenser setup (the kettle says "Not now: there's a poisoner in the house" or is plain scenery). **Data:** SC1, SC3 and SC6 set it (the SC3 tester also tried `sc3_floor_office-misc-cup_9`) | Low |
| 1.5 | "Make the call" appears before Dace arrives, then a second "Confirm the call", with no gating text | **Real, three gaps.** (a) Before the car, the board falls back to the generic `notesHowFinal`, "The call comes later" (`deduction-strings.js:88`), and never says it waits for Dace. (b) After the car, the intro still says "nothing counts until you act on it" (`boardIntro`, `deduction-strings.js:121`, chosen at `deduction-model.js:288`) right above a live button. (c) The arrival is a toast only (`t_sc1_car`, `scenario.json.erb:313-327`). The two-step make-then-confirm is **by design** (the warned confirm, P-l). The plan promised it would be voiced "Name the poisoner", but `makeCall` and `confirmCall` are not in `OVERRIDABLE_KEYS` (`deduction-strings.js:16-21`) | **Data:** `strings.notesHow`: "The call is made here once Inspector Dace arrives. Until then your marks are notes." (`:1182-1187`). The task title at `:82` becomes "Make the call when the inspector arrives". **Engine (E2-a):** a new `boardIntroSubmit` ("Mark every suspect, then make the call below.") is used when `canSubmit` (`deduction-model.js:248`, `:288`). `makeCall` and `confirmCall` join `OVERRIDABLE_KEYS`, and SC1 sets them to "Name the poisoner" and "Give Dace the names". **Lint DL43** (§4) | Medium |
| 1.6 | Dace's phone options are oddly phrased | **Real.** "Read me what's on your board." (`sc1_inspector.ink:49`) is the player asking Dace to read *their* board. "I'm ready. Get here as fast as you can." (`:52`) reads oddly when she is already on her way. The nudge gives four near-identical "Don't name X on a hunch" lines (`:66-88`) | **Ink:** `:49` becomes "[Let me read you my board.]". `:50` becomes "[Who can I settle yet?]". `:52` becomes "[I'm ready for you. Come now.]". `:53` becomes "[Talk later.]". The nudge says one short line per guest ("Pellow: settled." / "Pellow: not yet."), then 1.2's count line | Low |

Also from SC1's debrief (seq 271): "Rightly left alone: 3, 0 with a reason" reads like missed homework. See E2-c.

---

## 2. SC3 "Hot Desk" (`showcase_deduction_favours`): make a favour matter

What the run showed (seq 198-312). The tester **lockpicked the reception drawer at once** (the start lockpick,
`scenario.json.erb:31-42`, which HaX recommends at `sc3_hax.ink:36`). That read the parcel book and cleared Halloway
by records. They then did Halloway's favour, which by then cost nothing and told them nothing new. Pike's favour, the
only one that backfires, was never on the table. The master key, the drawer and the pedestal went unused, so they
went unexplained.

### 2.1 The redesign (finding 1, **High**)

The owner's S4 rule: a favour always pays its reward, and `onBackfire` runs only for a guilty suspect
(`deduction_case.rb:497-503`). The engine already makes the reward tempting. `#deduction_favour` earns **every cell
of the asker** (`:477`, `:497`), so a favour is a shortcut to that person's whole card. What is missing is a choice.
Today the safe path is free and quick, so a favour is never a risk. The fix makes the player choose, before the
evidence is in their hands, between waiting and taking a favour. The cost of the guilty favour is stated beforehand,
lands hard when it happens, and is shown in the debrief to players who avoided it.

1. **Make the favour the fast way in (data).**
   - Remove the lockpick (`:31-42`). The drawer and the pedestal open only with the master key in the IT cupboard
     (`:707-720`).
   - The cupboard has three ways in: Halloway's guest card, Pike's `unlock_door` reward, and a new **slow, safe
     route**. HaX gets a new choice, "Can you get me into the IT cupboard?", offered once the floor plan is read (the
     same neutral event that opens both asks, P-e). It sets `sc3_hax_cupboard_asked`. A `timers[]` entry with
     `startOnGlobal` on that global, `delayMs` 120000 and `cancelOnGlobal: "deduction_closed"` runs `unlock_door
     sc3_it_cupboard` and a HaX line: "Building IT have buzzed the cupboard open for you."
   - HaX's `start_tip` (`sc3_hax.ink:33-37`) loses the lockpick line and says: "The records you need are behind the
     IT cupboard door. I can get it opened, but it takes a couple of minutes. Or someone here will open it for a
     favour."
   - So the player either **waits about two minutes (verify first)**, or **takes a favour now**. At that moment,
     Halloway and Pike look the same on the board (DL8 table, plan §4: both are open). That is the honest risk.
2. **Make the cost visible before the choice (ink and data).**
   - HaX's warning (`sc3_hax.ink:16-17`) names the price: "A favour for the Collector costs you. They'll use it to
     clean up: pages go missing, and the drop walks out the door."
   - Both hand-over confirms (`sc3_manager.ink:60-64`, `sc3_developer.ink:57-61`, same shape, P-e) say what the
     player gets and what they risk: "Hand it over and you'll see everything about <Name>. If <Name> is the
     Collector, this helps the drop. Hand it over now?" The safe "Not yet." stays first.
   - Each ask names its reward (SO-S4): "and the master key for the drawers hangs in there".
   - `disclosure` stays **`hidden`** (`:1233`). SC3 is the only showcase that covers `hidden` and `twistNote`
     (coverage table, plan §8). The verdict stakes stay hidden; only the favour's price is told, in the story.
3. **Make the cost felt when it lands (data).**
   - The `onBackfire` list (`:1284-1311`) keeps its two tampers. Because the favour has just earned Pike's own parcel
     cell, both tampers now fall on the **innocents' parcel cells** (first unheld, `deduction-runtime.js:963-983`).
     The favour tells the player about Pike and costs them the record that clears everyone else. Getting it back
     means a trip to Lunt's scanner in the pedestal.
   - `sc3_drop_away` gets an in-world consequence. Pike gets two `eventMappings` copied from Lunt's (`:391-401`),
     `setVisible: false` on `global_variable_changed:sc3_drop_away` and on re-entering the floor, so **Pike leaves
     with the box**. HaX gets a phone bark on it that names no one ("The member you helped just walked out with that
     box. Pages are missing from the parcel book. The courier's scanner keeps its own record."), which signposts the
     way back.
   - The post shelf (`:543-554`) gets an `observationVariants` entry on `sc3_drop_away`: "A taped charger box sat
     here a minute ago."
   - `twistNote` (`:1234`) and the drop-away credits line (`:111-113`, `:152-154`) already close the story.
4. **Show every player what the guilty favour costs (engine E2-e, data).**
   - A new optional `favours[s].declinedLine` is shown in the debrief when that favour was offered, was not taken,
     and the suspect is guilty. The server adds it beside `debriefLine` in the reveal (`deduction_case.rb:156-158`,
     after close only, so nothing leaks). The model renders it beside `favoursBackfired` (`deduction-model.js:602-611`).
   - SC3 sets it on Pike: "Dario Pike asked too. His charger box was the drop parcel. Fetching it would have cost
     you two pages of the parcel book, and the drop would have walked out with him."
   - So a careful player still meets the cost. They see it as the bullet they dodged.

**What stays true.**
- P-e: both asks open on the floor-plan batch, both rewards reach the cupboard, and the confirms have the same shape.
- P-k: the tamper list, the `closedBy` routes and the recovery through the scanner are unchanged.
- DL8: the lockpick never opened anything in the validator's opening set (plan §0.3), and a timer-opened room is not
  free. The opening table (Lunt clear, three open) and the one-place check stand. The packet re-runs `--strict-social
  --no-graph` to prove it.
- Critical path, careful route: about 14 steps (ask HaX and wait, in place of the lockpick).
- Bridge jobs change: `showcase-favours` (careful) waits for HaX's timer; `showcase-favours-backfire` asserts that
  Pike leaves, the bark plays and the shelf variant shows; a new job asserts the debrief's `declinedLine` after a
  careful run.

### 2.2 The other SC3 findings

| # | Finding | Real or by design | Smallest fix | Sev |
|---|---|---|---|---|
| 2.2 | "The stakes are not known" read as a placeholder | **Real.** The override (`:1316`) still opens with the engine default (`deduction-strings.js:50`) | **Data:** `stakesHidden` becomes "Stakes: HaX is keeping them quiet until the end. One thing he did say: a favour for the Collector costs you evidence." **Engine (E2-b):** the default becomes "Stakes: not told. You'll see what your choices cost when the case closes." | Medium |
| 2.3 | The floor plan grants its clue silently | **Real.** It is a `notes` object with `readable: false` whose `triggerOnInteract` (`:424-450`) runs and returns (`interactions.js:1198-1205`). The text is a hint toast that fades (`apply-actions.js:372-384`), and re-clicking shows no panel. The same pattern is SC6's gateway and noticeboard, and SC1's keypad log | **Engine (E1-a)** and **lint DL42** (§4). **Data:** its hint gets `"display": "panel"` | Medium |
| 2.4 | The master key, the locked drawer and the pedestal are never explained | **Real.** The only explanation is the favour reward's tip (`:994-1000`), and it arrives after the player has used it | **Data:** the drawer's `observations` (`:493`) becomes "The reception drawer, where the parcel book lives. Locked; the master key for the drawers hangs in the IT cupboard." The pedestal's (`:564`) becomes "Ezra's corner pedestal. His courier scanner docks here and logs every signature. Locked: the same master key." Noticeboard rule 1 (`:464`) adds "...booked in the parcel book in the reception drawer". 2.1's asks name the master key | Medium |
| 2.5 | "Seen anything odd on the post shelf?" is a dead end on every NPC | **Real.** Each `ask_shelf` is a guarded line that goes nowhere (`sc3_manager.ink:31-33`, `sc3_developer.ink:28-30`, `sc3_bookkeeper.ink:18-20`, `sc3_courier.ink:30-32`) | **Ink:** keep one guarded line each (P-g). Add one **non-granting pointer to a record** (SO-S12: a record, never their word), a different one each. Halloway: "Ask the parcel book. It's in my drawer, and the master key's on the IT cupboard hook." Pike: "The forum's admin console shows where every post came from. Not that I'd know." Osei: "When reception's empty I sign parcels in myself. It all goes in the book." Lunt: "My scanner logs every signature. It's docked in my pedestal." None grants a cell, so P-b holds | Low |
| 2.6 | The optional "What rules them out?" field felt unfinished | **Real.** The fieldset renders even when the cleared suspect has no shown cells (an empty box, `deduction-view.js:303-315`). Nothing says what it is for | **Engine (E2-c):** no fieldset when `held` is empty. The legend becomes "Which clues clear them? (optional: your debrief checks them)" (`deduction-strings.js:70`). The summary drops ", 0 with a reason" when the count is 0 (`deduction-strings.js:139`, `deduction-model.js:599`) | Low |

---

## 3. SC6 "Referral" (`showcase_deduction_channels`)

What the run showed (seq 300-490).
- The tester submitted the **review form before the concern**. That wrote three trust verdicts. They said "Not yet",
  then filed the concern, then opened HaX's list, which now offered only Callum.
- They tried the outbox, the status screen and the board marks, and needed about 15 steps to find the close.
- They pressed POST on the simulation console, and nothing happened.
- They re-clicked the gateway and read only toasts.

| # | Finding | Real or by design | Smallest fix | Sev |
|---|---|---|---|---|
| 3.1 | The close flow has too many overlapping steps | **Real.** Five surfaces can be used in any order: board marks (notes), the concern form, HaX's list, the review form and the outbox, plus a status screen. The footer `closeRoute` (`:1395`) points at the outbox, which is the fallback | **Data: one ordered pipeline**, enforced and signposted. (a) The review PC (`:759`) gets `minigameData.requiresGlobal: "sc6_referrals_done"` with `lockedMessage` "HR wants the facts and your referrals first: the concern form, then HaX's list." Engine one-liner **E1-d**: the `coverage_decision_form` branch (`interactions.js:1785-1792`) reads the existing `requiresGlobal` gate, which today covers only the starter types (`:1561-1570`). Fallback if E1-d is refused: `revealOnGlobal` on the PC. (b) HaX's `ref_close` (`sc6_handler.ink:136-138`) sets `sc6_referrals_done` (VAR plus a scenario global). (c) The outbox (`:997`) and the status screen (`:902`) get `revealOnGlobal: "sc6_review_form"`, so they appear only once the form is in, as the fallback after "Not yet". (d) `closeRoute` becomes "How this case closes, in order: 1. Send HR the facts on the concern form. 2. Refer names through HaX. 3. The review form for everyone else, then Send to HR." `closeHint` (`:1394`) points at the review form's confirm. (e) `strings.notesHow`: "Calls go through HR: facts on the concern form, names through HaX, the rest on the review form." The critical path stays at 25 (the order is forced, no step is added) | **High** |
| 3.2 | HaX's name menu offered only Callum, so the answer showed before the commitment | **Real (a sequencing leak).** Each name is hidden once `deduction_verdict_<s>` is set (`sc6_handler.ink:75-78`). The review form had already written three trust verdicts, so the one name left read as the game's answer. Fixture-wide, this is the same family as DL40: a menu that changes shape as calls land | **Data:** 3.1(a) puts the referral list before any other verdict channel. **Ink:** keep all four names visible. A name already called diverts to "<Name>'s call is already with HR." (condition on `sc6_referred_<s>` or a verdict set), not to a hidden option. **Lint DL44** (§4) | **High** |
| 3.3 | The gateway console and the noticeboard grant by toast only; no readable text, and re-clicking shows nothing | **Real.** The same pattern as 2.3 (gateway `:1048-1075`, noticeboard `:567-592`) | **Engine (E1-a)** and **lint DL42**. **Data:** both hints get `"display": "panel"`. The noticeboard's panel shows the posted note, so a player can re-read what the team was told | Medium |
| 3.4 | Joss says "Is this about the email?" before any email is sent | **Real.** `ask_week` is unconditioned (`sc6_intern.ink:27-30`) | **Ink:** the line sits under `{ sc6_pack_visited: ... }` (declare the VAR). Before the send, Joss says "Busy! I'm learning the brand guide. It has rules about the rules." | Low |
| 3.5 | Every NPC gives the same "I don't count my emails" line | **Real, over-applied P-g.** P-g asks one shared construction between a clear and a guilty suspect, not all four (`sc6_designer.ink:28`, `sc6_admin.ink:29`, `sc6_lead.ink:29`, `sc6_intern.ink:29`) | **Ink:** keep it for Reyes and Baird only (P-g holds). Whitlock gets "Mostly the client. I send them more than I send my mum." (true, and no tell: her contract explains it). Joss gets 3.4's lines | Low |
| 3.6 | The simulation console's POST button seemed to do nothing | **Real.** `command_board` always draws the incident timeline and a free-text "LOG ACTION / POST" bar (`command-board-minigame.js:278-303`). A status-only board has nothing to post to | **Engine (E1-b):** `commandBoard.statusOnly: true` hides the timeline column and the entry bar, and the status list takes the full width. Inert unless set. **Data:** the console (`:620`) and the status screen (`:902`) set it | Low |
| 3.7 | The "Not yet" confirm mentions HaX before the player can refer through him | **Real.** The review form's confirm text (`:289-292`) assumes the referral step; it could fire first | **Data:** fixed by 3.1(a) (the form opens only after referrals). The text is also tightened: "Send the review to HR? Anyone marked 'Referred' without a referral is recorded as no further action." The outbox's text (`:1011`) is unchanged | Medium |

---

## 4. Engine-wide fixes and lints

**E1, world (one Sonnet packet, `interactions.js`, `apply-actions.js`, `command-board-minigame.js`, `rooms.js`,
`dispensers.js`).**
- **E1-a. A clue object must stay readable.** I chose an **opt-in panel plus a lint**, not an always-on engine
  readout.
  - A `hint` action gains `"display": "panel"`. With it, the hint opens the examine layout that `readDisplay` and
    `observationDisplay: "gameDisplay"` already share (`interactions.js:836-890`), titled with the hint's `title`,
    with the object's `observations` and the hint's `message`. It is not a toast (`apply-actions.js:372-384`).
  - Because `triggerOnInteract` re-runs on every click (`interactions.js:1203-1205`), re-interacting re-shows the
    panel. When every fact the same list grants is already held, the panel adds one line: "Noted: already in your
    case file." The first grant still raises the "Noted: n clues from <place>" toast (`deduction-strings.js:62-65`).
  - Why opt-in: an always-on change would turn every `hint` in every mission into a modal. A plain toast is right
    for many beats (SC1's car, HaX's barks).
- **E1-b.** `commandBoard.statusOnly` (3.6).
- **E1-c.** The scenario key `ambientConsumables: false` (1.4). Default true, so every other mission is unchanged.
- **E1-d.** The `requiresGlobal` / `lockedMessage` gate on the `coverage_decision_form` branch (3.1). Inert unless set.

**E2, board (one Sonnet packet, `deduction-strings.js`, `deduction-model.js`, `deduction-view.js`,
`deduction_case.rb`). All on the deduction path.**
- **E2-a.** `boardIntroSubmit`, and `makeCall` / `confirmCall` made overridable (1.5).
- **E2-b.** The `stakesHidden` default (2.2).
- **E2-c.** The reasons fieldset and the summary clause (2.6).
- **E2-d.** `deduction.countOnly` cells, and the place in `pigeonholeUnfound` (1.2). This is P2. If the packet runs
  short, it ships after the rest.
- **E2-e.** `favours[s].declinedLine` (2.1 step 4). This touches the server reveal (`deduction_case.rb:156-158`) and
  needs a Rails test, plus a T10 check that the bootstrap still carries only `unlockFact`, `room` and `item`.

**L, lints (one Sonnet packet, `scripts/validate_social/deduction.rb`, after DL41 at `:3552`). Deduction scenarios
only.**
- **DL42 (warn). A clue object that can only be read once.** An object whose `triggerOnInteract` holds `grant_fact`
  or `grant_facts`, whose player-facing text is only a `hint` without `display: "panel"`, and which has no readable
  `text`. Message: "'<id>' grants case facts but shows its text only as a toast; give its hint `display: \"panel\"`."
- **DL43 (warn). A final call that waits silently.** `verdicts.finalCall.requireGlobal` is set and
  `strings.notesHow` is not. Message: "the board can't say what the call waits for; set strings.notesHow."
- **DL44 (warn). A verdict menu that narrows as calls land** (the DL40 family). An ink choice that leads to a
  `#verdict` line (by the DL40 walk, `:3575-3596`) is conditioned on `deduction_verdict_<s> == ""` (or `!= ""`), and
  another channel can write a verdict for that suspect: a trigger or event mapping with a `verdict` action, or a
  `#verdict` in another story. Message: "the menu hides <name> once a call lands elsewhere, so the last name left
  reads as the answer. Keep every name and divert an already-called one to a line that says so, or gate the other
  channel after this menu." It must not double-report with DL37, which already flags the `== ""` comparison itself.
- Each new lint needs a passing and a failing case in the validator tests. Fixtures A to D and the six showcases are
  re-run, and any new warning is either fixed by its showcase packet below or recorded with a reason.

**Not engine-wide, on purpose.** The SC3 favour redesign, the SC6 pipeline order and SC1's lockpick removal are
scenario choices. The engine already offers the parts (timers with `startOnGlobal`, `eventMappings` with
`setVisible`, `revealOnGlobal`, `requiresGlobal`).

---

## 5. Packets and order

| Order | Packet | Model | Scope | Proof |
|---|---|---|---|---|
| 1 | **BF-E1** world | Sonnet | E1-a to E1-d | JS tests for the hint panel, `statusOnly` and the consumables flag; the existing interactions, command-board and consumables tests; one live check that a non-deduction mission's hint is still a toast |
| 1 | **BF-E2** board | Sonnet | E2-a to E2-e (E2-d last, droppable) | `social-deduction-board-model.test.mjs` and the strings tests; Rails test for `declinedLine` and T10 |
| 1 | **BF-L** lints | Sonnet | DL42 to DL44 | Validator unit cases; fixtures A to D and SC1 to SC6 re-run with `--strict-social --no-graph`; warnings listed |
| 2 | **BF-SC1** | Sonnet | 1.2 (data), 1.3, 1.4, 1.5, 1.6, plus `display: "panel"` on the keypad log; case sheet and bridge `bridge-showcase-board*.jsonl` updated | Validator, ink compile, dialoguelint, inkcheck, loopcheck; bridge jobs 1 to 3 green; DL42 and DL43 quiet |
| 2 | **BF-SC3** | Sonnet | 2.1 (whole redesign), 2.2 to 2.6; case sheet §§ for favours, DL8, walkthrough; bridges `showcase-favours`, `-backfire`, `-release`, plus the new `declinedLine` job | Validator (DL8 table unchanged, numbers pasted); ink checks; bridges green; P-e and P-k re-checked |
| 2 | **BF-SC6** | Sonnet | 3.1 to 3.7; case sheet's close section and critical path; bridges `showcase-channels*` (job 1's order becomes concern, then HaX, then form; `-overlap` and `-uncalled` follow the gate) | Validator; ink checks; all SC6 bridges green; DL44 quiet |
| 3 | **Blind replay** | Haiku, Sonnet reviewing | One fresh blind run per showcase on the built branch, same brief as before | Each finding above is closed or re-filed |

**Why this order.** The three engine and lint packets touch separate files and run in parallel. The showcase packets
need E1 (`display: "panel"`, `statusOnly`, `ambientConsumables`, the form gate), E2 (`notesHow` with the new intro,
the overridable button labels, `declinedLine`) and the lints (so they prove themselves quiet). Ink-only items (1.6,
2.5, 3.4, 3.5) may start before step 1 lands, if a packet wants the head start.

**Shared files.** `SHOWCASE_PLAN.md` §2, §4 and §7 need matching text: SC1's lockpick and keypad line, SC3's
three-way cupboard and `declinedLine`, and SC6's pipeline. Each showcase packet hands its exact text to the plan's
owner. Packets do not edit the plan.
