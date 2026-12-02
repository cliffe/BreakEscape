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
