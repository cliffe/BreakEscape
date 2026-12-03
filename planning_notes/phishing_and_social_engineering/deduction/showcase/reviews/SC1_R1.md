# SC1 "The Last Course": review round 1

Reviewer: fresh read-only reviewer, 2026-12-02. Scope: `scenarios/showcase_deduction_board/` (data and ink) against
`cases/SC1_CASE_SHEET.md`, `SHOWCASE_PLAN.md` §0 and §2, and the handovers `SC1-data.md` and `SC1-ink.md`.

## Proof run

- Validator `--strict-social --no-graph`: **0 errors, 4 warnings, no DL finding.** The warnings are the
  `grant_facts` `facts` and `place` schema warnings, the 60 s `timedConversation`, and the lockpick's
  `puzzle_graph_unlocks`. Door alignment and room geometry are OK.
- dialoguelint: "Totals by rule: none". The longest lines are 23 words face to face and 21 on the phone.
- inkcheck: all six stories are clean. loopcheck: `start` and `hub` are clean in all six.
- Engine facts:
  - The pickup payload carries `itemId`, at `interactions.js:2181-2187`. A note in a container takes that path
    through `container-minigame.js:2634-2645`.
  - The `room_entered` payload carries `roomId` (`rooms.js:3249`).
  - `global_variable_changed` carries `value` (`npc-game-bridge.js:63`, `interactions.js:2171`).
  - The engine handles `grant_facts` with `place` (`apply-actions.js:708-715`).
  - DL25 holds: the tablet uses `contents` plus a pickup trigger, and no lock has `triggerOnInteract`.
  - EQ16 holds: every `where.itemId` names a note.
  - X18 holds: every route can be traced to a room. The npc route places Ashdown in the dining room, the object
    route places the keypad log in the study, and each trigger route follows its `where.itemId` to its container.
  - The board's `mode` is in `minigameData` (`scenario.json.erb:475-478`).
  - The ink tag `#trigger_minigame:case-file|mode=deduction` matches `README_scenario_design.md:4626`.
- Contract: every cell, route, trigger, verdict, stake, string, board setting, ending, credit and the mission.json
  match the sheet. Each difference has a recorded reason:
  - Cell ids are `sc1_<role>_door`, because of DL32.
  - `mission_failed` starts as `""`, because of DL13.
  - Dr Lark's speaker prefix is `Dr Edwin Lark:`, to match his displayName.
  - Dace's `come_now` asks "Not yet / Yes" first.
  - Ashdown's `ask_gain` key line has two branches.
  - The last letter is 54 words, within the sheet's 40 to 70.
- Sprites: all five sheets have their `_talk` and `_visemes` files. `lord` is a young woman, so it suits Pellow.
- Blind read, by a fresh Sonnet reader who was not told the truth:
  - Scores out of 10: Pellow 3, Thorne 5, Kestrel 2, Lark 5.
  - Best guess: "no real tell", Thorne or Lark at about 30 % each.
  - The four guest files are structurally identical: 31 lines each, the same topic counts and the same tags.
  - **P-g holds: there is no split between Thorne and the three.**

## Parity P-a to P-l

- P-a holds: no guest has a `characters` block, and each has 2 topics plus "Leave it there."
- P-b holds: no guest grants a clue.
- P-c holds: each of Ashdown's topics names all four guests (`sc1_housekeeper.ink:46-49`, `:56-58`, `:65-71`).
- P-d holds: the briefcase and the vanity case have identical lock fields (`scenario.json.erb:583-591`,
  `:613-621`).
- P-f holds.
- P-g holds, from the blind read above.
- P-j holds: every acting Dace choice is behind `not deduction_closed` (`sc1_inspector.ink:148-152`), and
  `t_sc1_car` checks `!deduction_closed`.
- P-l holds: the brief, Dace's first call (`:132`), `stakesStrict` and `finalConfirm` all warn the one call.
- P-e, P-h, P-i and P-k do not apply. There are no favours, tampers or foes, and P-i's cell ids are by suspect and
  slot.

The blind reader's leans are all ones the sheet allows:
- Pellow has the only concrete alibi.
- Pellow's name appears in two of Ashdown's three grants.
- Kestrel mentions the port.

## Findings

### Blockers

None.

### Major

**M1. The "aha" can be skipped, and the debrief then says something untrue.**
- Where: `scenario.json.erb:610` (the landing print's text) and `:816-831` (`sc1_partner_at_nine`, route
  `t_sc1_landing_print`).
- The problem:
  - The briefcase and the vanity case are in the library, the second room a player reaches. The start lockpick
    opens them at once (`:37-42`), and so does the desk key from Ashdown.
  - The vanity case's print shows Thorne in the study corridor at 20:57. A curious or hasty player opens both cases
    before the study. They then *see* Thorne upstairs and read his motive, and the keypad log just confirms it.
  - The pigeonhole and count step never happens. That step is the showcase's headline feature (plan §2 "The aha").
  - The debrief's `closingLine` (`:1188`) still says "elimination did the rest. You can be sure of a fact you never
    saw". That is false for this player.
- Fix (smallest): make the print show Pellow and *a blurred figure* at the far end of the corridor, "too dark to
  make out". This echoes Ashdown's "I heard the boards. I didn't see who." (`sc1_housekeeper.ink:49`).
  - Drop Thorne's `in_corridor` grant from `t_sc1_landing_print`. Remove the `sc1_partner_at_nine` fact, or keep it
    with no route.
  - Remove `se_intel_sc1_partner_at_nine` (`:163`) if the fact goes.
  - Thorne's place at nine is then *only ever* known by pigeonhole, in every play order. DL6 still decides all
    four: Thorne by count, as before.
  - The print stays as P-d's twin container and as a second route to Pellow's place.
  - Sheet §2.1, §5, §6, the §12 one-place row ("vanity case") and §14 P-f need the matching edit. P-f is then held
    by the agreement, which says something of Thorne.
- Alternative: keep the print as written and move both cases into the study. They are still reachable before the
  tablet, though, so this is weaker.

**M2. The keypad log contradicts the code Dace gives the player.**
- Where: `sc1_inspector.ink:134` against `scenario.json.erb:664`.
- The problem:
  - Dace says "Sir Aubrey gave the station its door code after his break-in. It's 1847."
  - The log, which is the record the whole deduction rests on, lists only two codes: "Codes issued for this door:
    R. Thorne …, M. Kestrel …".
  - A careful player asks who else holds the station's code, and whether the log is complete. That undermines
    "had the study code".
  - It also misses a free teaching beat: the player is opening the door with someone else's credential right now.
- Fix: add the code to the log, for example "Codes issued for this door: R. Thorne (partner's code), M. Kestrel
  (deliveries), Hollowmere police (emergency). Not issued: A. Pellow, E. Lark. Last used 20:58." Nothing else
  changes. The case sheet §2.1 `sc1_keypad_log` message needs the same edit.

### Minor

**m1. Ashdown's "He" points at the wrong man.** In `sc1_housekeeper.ink:66`, "He spoke kindly of Cook and Dr
Lark" follows a sentence about Mr Thorne, so it reads as Thorne praising them. The blind reader read it as leaning
toward Thorne by omission. Fix: "Sir Aubrey spoke kindly of Cook and Dr Lark."

**m2. The car hint pushes a player to call before they are ready.**
- `t_sc1_car` (`scenario.json.erb:323`) says "Make the call on the case file" at 4:00, whatever the player holds.
  A hasty player is invited to a strict call at the moment Dace's nudge would say "don't name … on a hunch".
- Fix: "Headlights in the drive: the inspector is here. Make the call on the case file when you're sure."
- Also, "Yes. Come now." puts Dace in the drive at once (`sc1_inspector.ink:202-203`), although she was "a few
  minutes out". Consider "Watch for headlights" plus a short delay. A tone fix only; it is optional.

**m3. The outside keypad is not by the study door.** `sc1_keypad_outside` sits at library (6,2)
(`scenario.json.erb:631-634`), but `predict_door_sides.py` puts the library's north door on the LEFT. Move the
keypad beside the door, for example (3,2), and check it in the first screenshot. The data handover also asks for
an eyeball check of the keypad, the desk and the briefcase.

**m4. Nothing says the desk key opens the guests' cases.** Critical-path step 12 opens the briefcase with the desk
key (sheet §13.0), but the key's observations (`scenario.json.erb:415`) and Ashdown's handover line
(`sc1_housekeeper.ink:96`) mention only the desk. Fix: observations "A small brass key on a green ribbon. Every
small lock in the library takes it." This names no guest, so DL32 stays quiet.

**m5. The lockpick makes the kind word moot, and the validator warns about it.** The start lockpick
(`scenario.json.erb:37-42`) opens all three key locks, so the kind word's key gates nothing. Add
`"puzzle_graph_unlocks": ["sc1_library_desk", "sc1_briefcase", "sc1_vanity_case"]`, which clears warning 3.
Optionally drop the lockpick so that the kind word matters (sheet §15.7 would then change). Not required if M1 is
fixed.

**m6. Small voice repeats.**
- Pellow and Lark both say "nowhere to be" in `hub` (`sc1_niece.ink:11`, `sc1_doctor.ink:11`). Vary one, for
  example Lark: "Yes? Ask away. The road isn't going anywhere, and neither am I."
- Dace's "Write it on your hand this time." (`sc1_inspector.ink:157`) reads oddly to a fresh reader. Try "1847,
  for the study door. Same as before."

**m7. The optional letter has no payoff.** Dace sells it with "Families always ask what it said"
(`sc1_inspector.ink:191`). The letter (`scenario.json.erb:698`) is about shutters and glasses. Give it one warm,
guest-free closing line within the 70-word cap, for example "… If I am grumpy at dinner, it is the knee, not the
company. A.F." The Finish warning names this task, so it should be worth reading.

**m8. The sticky-note PIN is a lesson left unsaid.** The PIN written on a note (`scenario.json.erb:690`) is a
second credential lesson. One Dace `study` line could say it in passing, for example "And if he left his PIN on a
sticky note again, that's how half my burglaries start." Optional, because the closing line stays one lesson.

**m9. Schema warnings for `grant_facts` are carried.** The `facts` and `place` warnings come from
`scripts/scenario-schema.json`'s generic `action` schema (`SC1-data.md` "For the next agents"). The schema owner
fixes them, not SC1. It is listed so that the round-2 count stays honest.

**m10. Check the win credit after a retry.** "Every call was right." (`scenario.json.erb:117-118`) keys on
`deduction_solved`. Bridge job 2 should assert whether that line shows after a wrong first attempt and a right
retry. If it does, the line overstates; condition it on `deduction_wrong_calls` too, or reword it to "The inspector
has her poisoner."

## Fun and teaching (played in the head)

- **Careful order** (Ashdown, slip, Dace's code, keypad log, sticky note, tablet, briefcase, car, call): about 17
  interactions and 6 to 8 minutes. On the way to the tablet, Lark clears by card, Pellow clears by the log, and the
  garden photo flips Thorne by count while his place and motive are still blank. That is a good, earned "aha".
- **Hasty order:** the library cases come first, through the lockpick, which skips the aha (M1). The case still
  needs the study's log, because both Pellow and Thorne were in the corridor and both gain. So it cannot collapse
  from the cases alone, and it stays within 10 minutes.
- **The lesson** ("a door code records a credential, not a person") is correct and lands best with M2's fix. The
  log then shows three codes and the player is using one that is not theirs. The photo-timestamp lesson lands
  through the garden photo.
- **Voice:** the country-house voice lands. Examples are "the Hollowmere shuffle", "the way a cat takes a bath",
  "a railway station", Ashdown's "Guessing is how rumours start" and Dace's dry road lines.

## Ink quality

- Safe-first: Dace's arrival asks "Not yet" first (`sc1_inspector.ink:196`).
- The code is re-askable for good (`:155-159`), and the key and code lines carry their own conditions (`:133`,
  `sc1_housekeeper.ink:95`).
- The `~` assignment is written with the tag on all three in-chat globals.
- Every exit is a reply line with `#exit_conversation`.
- The guests' choices are flavour by design (P-b). Ashdown's questions and kind word move influence but never cost
  a clue in normal play, which is the sheet's intent.

## Count

| Severity | Count |
|---|---|
| Blocker | 0 |
| Major | 2 (M1, M2) |
| Minor | 10 (m1 to m10) |

## Round 1 outcomes

Validator `--strict-social --no-graph`: 0 errors, 4 warnings (2 `grant_facts` schema, the 60 s `timedConversation`, DL12 witness note for Dace). No DL8 or DL6 finding. dialoguelint none; inkcheck and loopcheck clean on all six.

- **M1 fixed.** The print shows Pellow and a figure too dark to make out. `t_sc1_landing_print` grants only `sc1_niece_at_nine`. DL3 and DL30 need Thorne's `at_nine` cell to exist and have a route, so `sc1_partner_at_nine` stays, earned only from Dace's `after_close` (npc route; new global `se_intel_sc1_partner_at_nine`). Before the call Thorne's place is known by count only. This costs one DL12 warning (Dace has no `reports` threshold). `closingLine` reworded. Case sheet §2.1, §5, §6, §12, §14, §15 updated.
- **M2 fixed.** Keypad log adds "Hollowmere police (emergency)".
- **m1, m3, m4, m6, m7, m8 fixed.** Ashdown's "Sir Aubrey spoke kindly"; keypad moved to (3,2) (needs a screenshot check); key observations; Lark's hub line; Dace's code line; the letter's closing line; Dace's sticky-note line.
- **m2 partly.** Car hint now says "when you're sure". The immediate arrival after "Yes. Come now." is unchanged (needs an engine-side delay).
- **m5.** Lockpick has `puzzle_graph_unlocks` for the three locks (and the phone for `sc1_study`) and says picking takes a while. The kind word now also gets the key's "opens every small lock" line and a pointer to the optional letter. Lockpick kept.
- **m9 deferred** to lint X20 (schema owner).
- **m10.** Credits now read "The inspector has her poisoner." plus "It took a second look to be sure." when `deduction_wrong_calls >= 1`. Bridge job 2 must check that `deduction_wrong_calls` counts a wrong first attempt before a right retry.
- **Blind read** (fresh Sonnet): fair but absence-based; Thorne 6 rising to 9 by elimination; no contradiction. Raised and not fixed: all four guests' "Where at nine?" answers are evasive filler; Ashdown says she kept guests in the dining room though they roam; the stakes warning repeats three times; the 20:58 log time versus the 21:02 photo. Watch-line duplicate fixed.
- **For the bridge writer.** No knot, cell or global renamed. Added: global `se_intel_sc1_partner_at_nine`; fact `sc1_partner_at_nine` now earned only after the close; the print no longer grants it; keypad at (3,2); credits line added.

## Round 2

Reviewer: fresh read-only reviewer, 2026-12-02. Scope: fix commit `c4d500fb4`, the scenario at that head, the case
sheet, and the engine paths the fixes lean on (`deduction_case.rb`, `deduction_eval.rb`, `deduction-model.js`).

### Proof run

- Validator `--strict-social --no-graph`: **0 errors, 4 warnings**. These are the 2 `grant_facts` schema warnings
  (m9), the 60 s `timedConversation`, and `DL12: witness 'sc1_inspector' has no social.characters entry with a
  reports threshold`. No DL6 or DL8 finding.
- dialoguelint: "Totals by rule: none".
- inkcheck: all six stories are clean at `start`. `sc1_inspector` is also clean at `start` with `deduction_closed=true`.
- loopcheck: `start` and `hub` are clean in all six.
- The compiled JSON carries the new lines. `For the file` is in `sc1_inspector.json`, and `every small lock` is in
  `sc1_housekeeper.json`.

### R1 findings: status

| R1 | Status | Check |
|---|---|---|
| M1 | **Fixed in play, not yet in the debrief.** See R2-M1. | The print (`scenario.json.erb:615`) names no one. `t_sc1_landing_print` grants only `sc1_niece_at_nine` (`:289-299`). Thorne's `at_nine` is now known only by count, in every play order. |
| M2 | Fixed | The log lists the police emergency code (`:669`). The sheet matches (§2.1 `:79`). |
| m1 | Fixed | `sc1_housekeeper.ink:66` |
| m2 | Partly fixed; the rest is open (engine) | The hint says "when you're sure" (`:328`). The arrival is still immediate (`sc1_inspector.ink:101-102`). |
| m3 | Fixed on paper | The keypad is at (3,2). The screenshot check is still owed. |
| m4 | Fixed | Key observations, and `sc1_housekeeper.ink:98` |
| m5 | Fixed | `puzzle_graph_unlocks` is on the lockpick. The validator's lockpick warning is gone. |
| m6 | Fixed | `sc1_doctor.ink:11`, `sc1_inspector.ink:55` |
| m7 | Fixed | The letter's closing line (`:703`) is within the cap. |
| m8 | Fixed | `sc1_inspector.ink:90` |
| m9 | Deferred to the schema owner (X20), as agreed | |
| m10 | **Not fixed: the new credit line can never show.** See R2-m1. | |

### Answers to the round's questions

- **Is M1's "aha" earned in every play order?** Yes. The garden photo (`t_sc1_photo`) grants `seen_elsewhere` to
  both Kestrel and Lark at once. That uses up the slot's count of 2, so Thorne's "not seen elsewhere" is settled
  by count the moment the photo is read, whatever came before. Nothing else grants it before the call.
- **Does Dace's `after_close` line read naturally, and is it honest?** Not quite. She says it after the call, so
  it is honest in itself, but in practice no player hears it. The cell's route also leaks into the debrief as an
  untrue "where to find it" (R2-M1). The line also comes straight after "Go and get some sleep", which makes it a
  non-sequitur.
- **DL12 on Dace:** see R2-M1. The warning is acceptable, but do **not** give Dace a `reports` threshold. She is a
  handler with no influence model. A threshold would make her a witness who can withhold, which is false to the
  role and adds influence noise. Keep the warning, and add a short note on it in the sheet's §15. The proper fix
  is engine-side (below).
- **m10:** the line is dead, as R2-m1 sets out.

### New findings

#### Blockers

None.

#### Major

**R2-M1. The debrief can name Inspector Dace as where Thorne's place "would have" come from.**
- Where: `scenario.json.erb:821-835` (`sc1_partner_at_nine`, the only route `via: npc, id: sc1_inspector`, with no
  `place`) and `sc1_inspector.ink:110-114`.
- The problem:
  - `settle_search` tries the suspect's **own** unheld cells first (`lib/break_escape/deduction_eval.rb:495-497`,
    `:523-526`). For Thorne, his own `sc1_partner_at_nine` alone settles him, so it is picked first.
  - The debrief then fills the place from the route. A bare npc route gives the NPC's name
    (`deduction-model.js:302-306`).
  - Two cases follow:
    - Thorne named Poisoner early (the slip, log and briefcase held, but not the tablet). The debrief reads
      "Right call, made before the evidence settled it. Thorne: in the study corridor at nine, from Inspector
      Dace, would have." (`deduction-strings.js:105`).
    - Thorne cleared without the tablet (`missed_guilty`). The settling list says the same.
  - Dace never said it before the call, so the debrief misdirects the player. It points away from the photo and
    the count, which are the lesson.
  - In addition, `after_close` is practically unreachable. `onClose` sets `sc1_ending`, which opens an ending card
    with `disableClose: true` (`scenario.json.erb:91-97`). So the route exists only to satisfy the lint.
  - On the failure path, the knot would also say "You did the hard part" (`sc1_inspector.ink:111`).
- Fix (smallest, data only): give the route an honest place, for example
  `"place": "elimination: the garden photo puts Kestrel and Lark on the terrace"`.
  - The early-call line then reads "… from elimination: the garden photo puts Kestrel and Lark on the terrace,
    would have." That is true and teaches the count.
  - Optionally, rewrite the Dace line so it does not hang: "He's talking, for what it's worth. He was the figure at
    the end of that corridor." Put it behind `{ deduction_solved: }` and change `:111` to
    `{ deduction_solved: You did the hard part. | It's with me now. I'll do what I can. }`. Add `deduction_solved`
    as an ink VAR.
- For the plan owner (engine/lint): a cell that is meant to be known only by count needs a sanctioned shape. One
  option is a route `via: "count"` that DL3, DL30 and DL12 accept. Another is to make `settle_search` skip cells
  whose only routes cannot be earned before the call. SC1 should not have to invent a witness.

**R2-M2. Ashdown's opening line is false, and she is the clue-granting witness.**
- Where: `sc1_housekeeper.ink:23`: "I've kept the guests in the dining room since Sir Aubrey fell."
- The problem:
  - Only Thorne and Pellow are in `sc1_dining` (`scenario.json.erb:425`, `:439`). Kestrel is in the kitchen
    (`:356`) and Lark is in the library (`:496`). The player sees the line is wrong within a minute.
  - It is not a marked lie and it is not in character. Ashdown's whole voice is "I'll answer plainly, and I won't
    guess" (`:24`).
  - Under the truth-only rule, an unmarked false statement from the NPC whose words grant three cells teaches the
    player to doubt true grants.
- Fix: make it true and turn it into wayfinding. It names all four, neutrally, which keeps P-c's spirit:
  "Mrs Ashdown: You're the one who did the locks. Good. Nobody has left the house since Sir Aubrey fell." /
  "Mrs Ashdown: Mr Thorne and Miss Pellow are in here with me. Cook's in her kitchen, and Dr Lark has taken the
  library." Then `:24` as now. Each line is 23 words or fewer.

**R2-M3. The log's time undercuts the photo's timestamp, which is the lesson.**
- Where: `scenario.json.erb:669` ("Last used 20:58"), against `:382` (slip "21:00. Terrace.") and `:563` (photo
  21:02).
- The problem:
  - A careful player does the sums. The door was opened at 20:58, and Kestrel holds a code. A photo of her on the
    terrace at 21:02, or a slip at 21:00, does not rule out a trip upstairs at 20:58.
  - The board's abstract "at nine" slot clears her, but the closing line claims "a photo's timestamp placed the
    others" (`:1192`). Here the timestamp does not place her at the moment that matters.
  - The fixer and the R1 blind reader both raised this, and it is still open.
- Fix (one string): "Last used 21:01." Kestrel is then on the terrace from 21:00 to 21:02 (slip and photo), so
  she cannot be at the study door at 21:01. Thorne's blurred figure at 20:57 sits before the entry. Make the
  matching edit to sheet §2.1 `:79`.

#### Minor

**R2-m1. m10's retry credit line can never show.**
- Where: `scenario.json.erb:122-125`.
- The problem:
  - At the first close, `deduction_retry_due?` holds the disclosure, so no count globals are written
    (`deduction_case.rb:420-424`).
  - On "retry", every final verdict is **deleted** (`:442-451`).
  - At the second close, `disclose_deduction_case!` writes `deduction_wrong_calls` from the *current* verdicts
    only (`:713-718`, `:668-671`). `rec['wrongCount']` is overwritten too (`:419`).
  - So a right retry gives `deduction_wrong_calls = 0`, and "It took a second look to be sure." is dead. No global
    records that a retry was used (`FIXED_SERVER_GLOBALS`, `:284`).
- Fix: delete the line, and the sheet's mention at `:315` and `:533`. Bridge job 2 can then assert that the
  success credits show only "The inspector has her poisoner." after a retry.
- If the line is wanted, it needs an engine change: a server global such as `deduction_retry_used`, which only the
  plan owner can add.

**R2-m2. The guests' "Where at nine?" answers are filler.** (`sc1_niece.ink:20-21`, `sc1_partner.ink:20-21`,
`sc1_cook.ink:20-21`, `sc1_doctor.ink:20-21`.)
- Keep each first line as it is, so the parity and the blind-read balance hold.
- Replace each second line with one true pointer to a **record**, a different one for each guest. That teaches
  "check the record, not the word", grants nothing (P-b), and gives every guest the same shape:
  - Pellow: "My prints have the time written on. Look at them if you don't believe me." (the print)
  - Thorne: "Aubrey's gadgets log every door now, don't they? You'd know better than me." (the keypad log)
  - Kestrel: "I write every tray on a slip. The kitchen will tell you where the coffee went." (the slip)
  - Lark: "Ask the garden album. Miss Pellow's tablet photographs everything that moves." (the tablet)
- Thorne pointing at the log that implicates him is a bluff, but all four now point at something. Re-run the
  blind read to confirm P-g still holds.

**R2-m3. The stakes are said four times, and the authored `stakesStrict` is dead.**
- Where the warning appears:
  - The brief (`:4`) and the board's `briefText` line (`deduction-view.js:116`). DL9(d) and DL10 require both.
  - Dace's first call: `sc1_inspector.ink:30`, almost word for word.
  - Her nudge: "One call, so make it count." (`:85`).
- With `retry: 1`, the board ignores the authored `stakesStrict` (`:1186`) and shows the engine default
  (`deduction-model.js:71`).
- Fix:
  - Cut `:30` to "I act on every name you give me, so make it the right one."
  - Change `:85` to "Settle what you can before I get there."
  - Drop the dead `stakesStrict` key, or keep it with a sheet note that it applies only without a retry.
  - P-l still holds, through the brief, the board, `finalConfirm` and the shortened `:30`.

**R2-m4. The closing line puts the figure in the wrong place.**
- Where: `scenario.json.erb:1192` says "A figure too dark to see on the landing". The print puts the figure "at
  the far end of the study corridor" (`:615`). Pellow is the one on the landing.
- Fix: "A figure too dark to make out in the corridor was still a fact you could be sure of." Make the same edit in
  the sheet (`:188`).

**R2-m5. The sheet has stale cell ids.** §2.1 `:79` still lists `sc1_partner_door_code` and its three siblings.
The scenario uses `sc1_<role>_door` (DL32). This is a doc fix only.

### Count (round 2)

| Severity | Count | Items |
|---|---|---|
| Blocker | 0 | |
| Major | 3 | R2-M1 (debrief place for Thorne's count cell), R2-M2 (Ashdown's false line), R2-M3 (log time 20:58) |
| Minor | 5 | R2-m1 (dead retry credit), R2-m2 (guest answers), R2-m3 (stakes repeats), R2-m4 (closing line place), R2-m5 (sheet ids) |
| R1 carried open | 3 | m2 arrival delay (engine), m3 screenshot, m9 schema (X20) |

## Round 2 outcomes

Validator `--strict-social --no-graph`: 0 errors, 4 warnings (2 schema, 60 s delay, DL12 on Dace, accepted). dialoguelint none; inkcheck and loopcheck clean on all six.

- R2-M1: Thorne's `at_nine` npc route now has `place` "elimination: the garden photo puts Kestrel and Lark on the terrace". M2: Ashdown's opening says where each guest is. M3: log and outside keypad now say 21:01.
- m1: retry credit deleted. m2: each guest's second "Where at nine?" line points at a different record (print, log, slip, tablet) and grants nothing. m3: Dace's two stakes lines trimmed (`stakesStrict` kept; the board shows the engine default while `retry: 1`). m4: closing line says "corridor". m5: sheet ids fixed.
- Blind read (fresh Sonnet): guest files structurally identical; Thorne 6, Pellow 3, Kestrel 3, Lark 4. Thorne was a mild outlier because his pointer was the door log alone, so it now says "everything, doors and photos and all". Lark's pointer now says "the house's tablet".
- Bridge writer: no id change since R1. Retry credit line removed, so job 2 should expect only "The inspector has her poisoner." Strings changed: keypad time 21:01, Ashdown's opening, guests' second lines. Still open: m2 arrival delay (engine), m3 keypad screenshot, m9 (X20).

## Round 3 (delta)

Reviewer: fresh read-only reviewer, 2026-12-02. Scope: fix commit `06b10e825`, the scenario at that head, the
debrief place code (`public/break_escape/js/minigames/intel-board/deduction-model.js:302-340`).

### Proof run

- Validator `--strict-social --no-graph`: **0 errors, 4 warnings**, the same four as R2 (2 `grant_facts` schema
  (m9), the 60 s `timedConversation`, DL12 on Dace, accepted). No DL18 warning for the npc route that now carries
  a `place`.
- Ink: all six `.ink` files recompile to JSON identical to the committed JSON.
- inkcheck: clean at `start` in all six, and `sc1_inspector` clean with `deduction_closed=true`.
- loopcheck: `start` and `hub` clean in all six.

### R2 findings: status

| R2 | Status | Check |
|---|---|---|
| M1 | Fixed | The route has `place` (`scenario.json.erb:828-829`). `routePlace` uses an authored `place` before the npc name (`deduction-model.js:303`), so the debrief no longer names Dace. It reads awkwardly; see R3-m2. The optional Dace line rewrite was not done; see R3-m1. |
| M2 | Fixed | `sc1_housekeeper.ink:23-24`. Thorne, Pellow and Ashdown are in `sc1_dining` (`scenario.json.erb:382-482`), Kestrel in `sc1_kitchen` (`:344`), Lark in `sc1_library` (`:483`, `:492`). No NPC has a walk or routine, so the line stays true. |
| M3 | Fixed | 21:01 on the outside keypad (`:631`), the log (`:665`) and the sheet. No 20:58 is left in the scenario or the sheet. The timeline is: print 20:57 (Pellow on the landing, a figure at the corridor's end, `:611`), slip 21:00 (`:378`), log 21:01, photo 21:02 with Kestrel and Lark (`:559`). Kestrel is boxed in on the terrace either side of the entry, and the figure is upstairs before it. That holds for a careful player, except for R3-m3. |
| m1 | Fixed | The retry credit is gone (`:116-121`). Only "The inspector has her poisoner." is left. The sheet (§10 and job 1 step 13) matches. |
| m2 | Fixed | Each guest's second `ask_nine` line points at a different record and carries no tag (`sc1_niece/partner/cook/doctor.ink:21`). See the blind read below. |
| m3 | Fixed | `sc1_inspector.ink:30` and `:85` are trimmed. `stakesStrict` is kept, with the sheet note. |
| m4 | Fixed | The closing line says "in the corridor" (`:1189`). |
| m5 | Fixed | The sheet uses `sc1_<role>_door`. |
| R1 m2, m3, m9 | Still open, as before | m2 needs an engine delay. m3 still owes a keypad screenshot. m9 is X20. |

### Blind read (fresh Sonnet, given only the four guest ink files, not told the truth)

- Ratings: Thorne 7, Lark 6, Kestrel 4, Pellow 3. Thorne leads, but by vagueness and motive guesswork rather than
  any line that gives him away. R1 gave Thorne 6 and R2 gave him 6.
- No hard fact: "None of the four files gives a grant tag, a confirmed time or place, or an admission." P-b holds.
- Shape parity: all four answers are two sentences, and each second line points to a system. The reader singled
  out Pellow as the only guest who names a concrete place ("Upstairs, fetching my camera"). That is her R1 first
  line, unchanged by design, and it points the right way for the lesson (she *was* there and has no code). It is
  not a finding.
- The reader also noted that Lark's "The house's tablet photographs everything that moves" sounds untrue: the
  tablet holds the album, it takes no pictures. See R3-m4.

### New findings

#### Blockers

None.

#### Major

None.

#### Minor

**R3-m1. Dace's `after_close` knot is still the R2 text.** (`sc1_inspector.ink:110-114`.)
- "You did the hard part" plays on the failure path too, and "For the file: Thorne was at the end of that
  corridor" hangs after "Go and get some sleep".
- The knot is almost unreachable (the ending card has `disableClose`), so this is minor.
- Fix (R2's optional fix): `{ deduction_solved: You did the hard part. | It's with me now. I'll do what I can. }`,
  with `deduction_solved` added as an ink VAR. Put the grant line before the goodbye.

**R3-m2. The honest debrief place reads clumsily.**
- With `place` "elimination: the garden photo puts Kestrel and Lark on the terrace", `earlyRight`
  (`deduction-strings.js:105`) renders: "Thorne: in the study corridor at nine, from elimination: the garden photo
  puts Kestrel and Lark on the terrace, would have."
- The settling list and `ruledOut` (`:147`) carry the same colon mid-sentence.
- The line is true but hard to parse.
- Fix (data only): set `place` to "the garden photo, by elimination". It then reads "…, from the garden photo, by
  elimination, would have." That is still true and still points the player at the photo and the count.

**R3-m3. The log's "Last used 21:01" ignores the player's own entry.**
- The player reads the inner log (`scenario.json.erb:665`) after opening the study with the police code 1847
  (`sc1_inspector.ink`, the `study` knot). So the last use is the player's, minutes ago.
- The same applies to the outside screen if the player reads it after entering.
- A careful player notices. R1 M2's point was that the player is using someone else's credential, and this is
  that point again.
- Fix (one string, in both places and the sheet): "Last used: just now (police code). Before that: 21:01."
  Naming the code on the player's own entry makes the credential lesson concrete. The 21:01 entry still names no
  code, so "one of these two" stays true.
- If naming any code reopens the question "then why not name the 21:01 code?", use "Last two uses: just now, and
  21:01" instead.

**R3-m4. Lark's pointer line is slightly untrue.**
- `sc1_doctor.ink:21`: "The house's tablet photographs everything that moves". The tablet only holds the shared
  album (`scenario.json.erb`, `sc1_photo_tablet` observations).
- Fix: "Ask the garden album. Everyone's photos end up on the house's tablet." That is 12 words, it is true, and
  it points at the same record.

### Count (round 3)

| Severity | Count | Items |
|---|---|---|
| Blocker | 0 | |
| Major | 0 | |
| Minor | 4 | R3-m1 (after_close text), R3-m2 (debrief place wording), R3-m3 (log ignores the player's entry), R3-m4 (Lark's tablet line) |
| R2 fixed | 8 of 8 | M1, M2, M3, m1 to m5 |
| R1 carried open | 3 | m2 arrival delay (engine), m3 screenshot, m9 schema (X20) |

## Round 3 outcomes

Round 3 outcomes: loop closed after round 3 (0B/0M). m1 Dace after_close rewritten (deduction_solved VAR, grant before goodbye); m2 route place is now "the garden photo, by elimination"; m3 keypad screen and log say "before you: 21:01"; m4 Lark says "Everyone's photos end up on the house's tablet". Validator 0 errors, dialoguelint none, inkcheck and loopcheck clean. Blind read (fresh Sonnet): Niece 2, Cook 3, Thorne 6, Lark 6; no hard fact; four guest shapes identical.

## R3 live run

Run on the keyless server on :3089 at HEAD `8a7bb08c2` (`git status --short` showed 17 entries before the run, all others' work; none in this file). Logs and screenshots: `/data/tmp/scratch/ded-sc1live/`.

Method. `swap-scenario-game.rb test_social_slice scenarios/showcase_deduction_board` failed twice at bootstrap (games 1446 and 1451): the harness waited 60 s for the page, then the tutorial prompt and the "Continue?" card never cleared. Logs are `attempt1-sc1-board.*`. `new-game.rb showcase_deduction_board` (the method `run-suite.sh` uses) bootstraps cleanly, so every job after that uses it. Each job is one fresh game and one `playtest-session.js` run, scored with `check-bridge.mjs --expect`.

| Job | Game | Pass | First failure | Log |
|---|---|---|---|---|
| 1 sc1-board | 1453 | 56/59 | seq 131 (see below) | `sc1-board.log`, `sc1-board.check` |
| 2 sc1-decline | 1457 | 23/23 | none | `sc1-decline.log` |
| 3 sc1-reload | 1459 | 32/32 | none | `sc1-reload.log` |
| 4 sc1-retry | 1461 | 26/26 | none | `sc1-retry.log` |

Job 1 detail. The first open is fine: `interact sc1_case_file` (seq 28 to 31) opens `intel-board`, and `waitBoard` is true (seq 33). Later the bridge walks from the kitchen back into the dining room and tries the case file again. `moveToNear` fails twice with `arrived-but-outside-plain-range` (seq 123, 125; the pathfinder ends about 40 to 70 px short, at (76,169) and (100,142)). The next `interact` (seq 127) gets `no-effect-confirmed` at distance 46. So the board never opens, `waitBoard` is false (seq 131, the first failure), and seq 133 and 247 fail on the missing board. This is not explained yet: the probes below start from the room's start point, not from the kitchen door, so they do not cover this walk. The owner should look at the walk from the kitchen door to the case file.

First-click check (R3-1.5). Scratch bridges in `approach/`, one fresh game each, a `moveTo` to a point N, E or S of the case file, then one `interact sc1_case_file`:

| Approach | Game | Result of the one interact | Board opened |
|---|---|---|---|
| north, (116,86) | 1463 | ok, mode `approach-click-acted`; the entity reports distance 35.7 (not in range when reported) | yes (`intel-board`) |
| east, (138,110) | 1464 | ok, mode `direct`, distance 17.6 | yes |
| south, (116,134) | 1466 | ok, mode `direct`, distance 5 | yes |

All three open on the first call, from the start of the room. The north case is worth a look: the click acted from 35.7 px away and the probe does not show whether that is the engine's approach-click or a near miss.

Screenshots.
- Dining table with the case file: `shots/dining-case-file.png` (the case file is on the table, the player stands beside it).
- Library: `shots/library-room-m09-front-equivalent.png`. `room_m09_front` is not a room in this scenario, so this is `sc1_library`. It shows Dr Edwin Lark (`sc1_doctor`), the leather briefcase (`sc1_briefcase`), the red vanity case (`sc1_vanity_case`) and the study keypad on the wall (`sc1_keypad_outside`).
- North, east and south approach shots: `approach-north.png`, `approach-east.png`, `approach-south.png` (after the board opens).

Stopped the server on :3089 after the run.

## R3 follow-ups: case file reach, library map

Static analysis only (no live game; the fix is unproven in a live run and needs the sc1-board bridge re-run).

### 1. The case file did not reopen from the kitchen side

Cause: the bridge was not wrong and no collision rect was involved. `room_meeting` has no `Object Layer 1` collision rects; the blockers are the four table sprites (legacy table body: the bottom quarter of each sprite, inset 10 px, padded by the path grid). Together they form a solid block about x 84 to 236, y 140 to 170. The case file at tile (3,3) has its centre at (116,110), on the table's far (north) edge. Standing within the 32 px gather radius of it means standing north of the table (feet at y 137 or less). From the kitchen door the nearest standing point `moveToNear` chose was west of the file at (88,104), which the pathfinder could not reach from the south strip, so it fell back to the nearest reachable cell: the south edge of the table, (100,173) feet, plain distance 46 from the file. The click then found nothing inside the gather radius (hence `no-effect-confirmed`; the engine's 14.6 px figure measures from a facing offset). The first game worked only because the player started in the middle and the chosen spot (140,104) is on the north strip. The north-first-click at 35.7 px was the engine's own approach-click and is fine.

Fix: the case file moved to tile (3.8, 3.5), centre about (142,126), on the table's top surface. That is within range from both sides of the table: standing on the north strip (feet y 137, centre y 106) the distance is about 20 px, and standing at the south edge (feet y 172 or more, centre y 141) it is about 16 px. The x was chosen to line up with the gap between the two chairs under the table (x 121 to 162), so the south approach is not behind a chair. The doors the player uses are both on the west wall (south door to the kitchen, north door to the library); the case file is now reachable from either strip without using the west corridor.

### 2. Library map

`room_m09_front` was replaced by `room_uni_special` (10x10, "SPECIAL COLLECTIONS" sign, four bookcases, red carpet, a big reading table, a display case, a portrait; no STAFF ONLY, records or returns signs). `scripts/check_door_lanes.py --maps`: clear on N, S, E and W; the scenario run reports 6 doors clear, 0 blocked. Candidates seen and rejected: `room_aw_*` (queue and service-counter signs), `room_uni_common`, `room_uni_foyer` (student-union look), `room_uni_seminar` (bare teaching room), `room_ceo` and `room_lw_ceo` (used for or too close to the study). `room_uni_special` is the library-looking one; its only signage reads as a library's.

Positions (tile units; the map's bookcases do not collide, the table, chairs and cabinet are in the 3 to 7 and 8 columns):

| Object or NPC | Was | Now |
|---|---|---|
| `sc1_keypad_outside` | (2,2) | (2,1), on the wall beside the north door |
| `sc1_library_desk` | (2,3) | (2,4), west of the table |
| `sc1_photo_tablet` | (5,4) | (8,4), east strip |
| `sc1_briefcase` | (8,3) | (8,5), east strip |
| `sc1_vanity_case` | (7,2) | (8,6), east strip |
| `sc1_doctor` (Dr Lark) | (6,5) | (5,8), south of the table (the old spot is on it) |

Why they moved: the old spots would sit on the table, the bookcases or the top-right cabinet. The east strip (x 256 to 288) is free floor beside the chair at x 224 to 241. The SC1 bridges use ids only (`moveToNear`, `interact`, `enter`), so none changed. Not yet checked live: the keypad on the wall row and the three items in the east strip need a screenshot in the next live run.

## R3 re-run

Run after commit `03ad39f1b` (case file at (3.8, 3.5); library on `room_uni_special`). HEAD at the start: `03ad39f1b157a19332fab19d17faccb62c112a1e`. Keyless server on :3089, started at that HEAD and stopped after the run. Method as in R3 live run: `new-game.rb showcase_deduction_board`, one fresh game per job, `playtest-session.js` then `check-bridge.mjs --expect`. Disk before each job stayed above 800 MB free (`/data` about 3.4 GB, `/` about 1.0 GB). Logs and screenshots: `/data/tmp/scratch/ded-sc1live2/`.

| Job | Game | Pass | First failure | Log |
|---|---|---|---|---|
| 1 sc1-board | 1473 | 57/59 | seq 133, J1.4 board after the slip: the Lark assertion (decidable true, no nudge, no nudge-how, no summary line) returned false. Seq 247 (J1.8 Thorne decidedBy count) also false. No harness warnings. | `sc1-board.log`, `sc1-board.check` |
| 2 sc1-decline | 1477 | 23/23 | none | `sc1-decline.log`, `sc1-decline.check` |
| 3 sc1-reload | 1479 | 32/32 | none (four harness warnings at seq 143 to 179, navigation during waitFor; the assertions pass) | `sc1-reload.log`, `sc1-reload.check` |
| 4 sc1-retry | 1482 | 26/26 | none | `sc1-retry.log`, `sc1-retry.check` |

Job 1 detail. The walk that failed in the R3 live run (kitchen door to the case file) now completes. `interact sc1_case_file` opens the board (`waitBoard` true at seq 131), and no `moveToNear` or `interact` warnings appear. The two remaining failures are board-state assertions, not walk or reach failures: seq 133 (Lark's card state) and seq 247 (Thorne's decidedBy count, which is checked against the guilty count and the nudge state). The cause is not yet diagnosed; the owner should read the board state at seq 132 and 246 in `sc1-board.log`.

Diagnosis (both bridge-stale; the model is right, no engine change). Checked by running `buildDeductionModel` offline (`deduction-model.js`) on the rendered SC1 `social` block with the held facts at each point (script and output in `/data/tmp/scratch/ded-sc1live2/model/`).
- Seq 133 (J1.4): held = Pellow at_nine and gain, Kestrel door, Lark at_nine. Lark `decidable` true, `nudge` false, `nudgeHow` null, others not decidable: all as asserted. The false clause was `!querySelector('.ded-nudge-summary')`, written when the summary was expected to hide. The model (`deduction-model.js:252-254`) shows the summary when `settleN > 0`, at least two cards hold a clue and at least two cards are unmarked; here three cards hold a clue (Pellow 2, Kestrel 1, Lark 1) and one is decidable, so the board correctly shows "You could settle 1 more of them now." The bridge comment "one card holds a clue" was stale. Now asserts that exact line.
- Seq 247 (J1.8): held adds Thorne door and Kestrel at_nine (6 facts). Thorne `decidable` true and the nameless summary "You could settle 4 more of them now." both pass. The false clauses were `nudgeHow==='count'` (Thorne) and `nudgeHow==='card'` (Kestrel, Pellow). Under `nudge: "summary"` `nudgeOn` is false (`deduction-model.js:121`), so `nudge` is false and `nudgeHow` null on every card (`:216-217`); the per-card count/card readout no longer exists. Now asserts decidable true and `nudgeHow` null for Thorne, Kestrel and Pellow.
- Re-run needed: only `sc1-board` (the other three jobs passed and are unchanged). Expected 59/59.

Screenshots (game 1485, `bridge` `shots.jsonl`, `tutorial: decline`):
- Dining table with the case file: `/data/tmp/scratch/ded-sc1live2/shots/dining-case-file.png`. The case file is on the table, with the "Case file" caption showing.
- Library (`sc1_library`, `room_uni_special`): `/data/tmp/scratch/ded-sc1live2/shots/library-room-m09-front-equivalent.png`. Visible: the keypad on the north wall beside the north door (small, top left of the room), the library desk with its tablet on the left, the leather briefcase and the red vanity case on the east wall, and Dr Lark (the figure at the table's south side). The keypad is small at this scale; a close crop would make it clearer.

Server stopped. Job bridges: `tools/playtest/showcase/bridge-sc1-{board,decline,reload,retry}.jsonl` (unchanged).

## R3 re-run 2

Run after commit `31227df21` (SC1 board bridge: seq 133 and seq 247 updated). HEAD at the start: `31227df21`. Keyless server on :3089, started at that HEAD and stopped after the run. Method as in R3 re-run: `new-game.rb showcase_deduction_board`, fresh game, `playtest-session.js` then `check-bridge.mjs --expect`, sc1-board only. Disk before the job: `/data` 3398 MB free, `/` 1031 MB free. Logs: `/data/tmp/scratch/ded-sc1live3/`.

| Job | Game | Pass | First failure | Log |
|---|---|---|---|---|
| 1 sc1-board | 1489 | 59/59 | none | `sc1-board.log`, `sc1-board.check` |

## R3 sweep: sc1-reload 30/32 (bridge-stale, no engine bug)

Sweep run at `/data/tmp/scratch/ded-sweep/sc1-reload/` scored 30/32: seq 199 (R2 "the case file reopens on the debrief") false and seq 203 (Finish warning) errored with an undefined box. Cause, from `sc1-reload.log`:
- After the R2 reload the case is closed and the mission is done, so `game_loaded` reopens the debrief on its own (`deduction-runtime.js` `on('game_loaded')` -> `openDebrief`, by design). The bridge's `bootstrap` (seq 183) then closed that open `intel-board`. On the debrief, x is Finish (`deduction-view.js` `requestClose` -> `finish`), so closing it raised the ending warning ("1 optional objective is still open: Read Sir Aubrey's last letter"). Seq 191 to 197 show `moveToNear`/`interact` refused as `blocking-ui`, the board wait timing out, and seq 199 and 203 failing because no board was open.
- Which change did it: none of the three named. `ca53a42ab` (notClause, earlyRight), `03ad39f1b` (case file move) and R3-1.4 are not involved; the assertions still match. It is `c2997f2f3` (3 Dec 07:40, after the 32/32 run): `bootstrap` now leaves deduction and doom confirms alone (`leaveConfirms` defaults true). Before it, `bootstrap` answered the warning with "Keep going", the debrief reopened (`reopenDebriefSoon`) and the later steps ran.
- Reload behaviour is correct: the case file reopens on the debrief, and x on it is Finish with the warning.
- Fix: `tools/playtest/showcase/bridge-sc1-reload.jsonl` line 91 (the R2 bootstrap) now passes `"leaveConfirms": false`, restoring the old answer. The R1 bootstrap (line 74) is unchanged: its case is open, so nothing reopens. Not re-run live (a sweep is running); expected 32/32 on the next sweep. If the warning is not answered in time, the alternative is a bridge step clicking `#ending-check-keep` after the bootstrap.
