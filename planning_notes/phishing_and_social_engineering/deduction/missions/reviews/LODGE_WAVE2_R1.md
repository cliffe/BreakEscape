# Lodge fix plan, wave 2 build: review round 1

Reviewed 3 Dec 2026 against `LODGE_FIX_PLAN.md` rev 3 and `LODGE_WAVE1_R1.md`, at `build/deduction` fb1cb3625 (it includes
55276dbd4, the test-62 anchor fix). Read-only review: no scenario, ink or code was changed. Line numbers are at that head.

Commits reviewed: D2 d8eea79b8, 1c08f826d, dd50f1ec3, 502112227, 66d81ba65, e075b006a, 68ea1ff31; E2 d1eca53df, db0ccd279,
289560ba0; S2 6d5295dcd, 450715219; H2 6f123cade, c607cc271; W2 0d017e04d.

## Proof run

| Check | Result |
|---|---|
| Validator `scenarios/eh_lodge/scenario.json.erb --no-graph` | **0 errors**, 72 warnings. The two phone-call "no voice" warnings (`ded_l_handler`, `ded_l_secretary_line`) are expected and accepted until L9. Dialoguelint: "No dialogue lint findings". No DL8 lines |
| `test/js/lodge-tide-sim.test.mjs` | At 68ea1ff31: 66 tests, 65 pass, **test 62 fails** (see below). At 55276dbd4 and later: **66/66 pass** |
| `bin/test-js` on the 17 deduction, lodge and has-type-sync files | 17 passed, 0 failed (541 tests in the 16 non-sim files, plus 66 in the sim) |
| `test/js/item-drop.test.mjs` (E2's F-089 test) | 33 tests, 33 pass |
| Rails (flock, `RAILS_ENV=test`): `deduction_*_test.rb` (controllers and models), `lodge_office_card_test.rb`, `lodge_p10_profiles_test.rb`, `ink_compiled_staleness_test.rb` | **166 runs, 1815 assertions, 0 failures, 0 errors** (wave 1's B1 is fixed) |
| Dialogue parity (five suspect inks) | equal: 45 speaker lines, 8 Narrator lines and 22 knots each |
| Wave 2 live proofs (plan "Wave 2 live proofs", port 3100) | **not run**: no results in the tree |

### Test 62's anchor

`test/js/lodge-tide-sim.test.mjs:975` (at 68ea1ff31) asserted `/^\+ \{ eh_called_alarm && not code_given \}/m`. S2's
450715219 (R1 m6) added `&& not deduction_closed` to the line it was anchored on, so the regex matched nothing. The line the test means
is **`scenarios/eh_lodge/ink/ded_l_secretary_line.ink:69`**:

    + { eh_called_alarm && not code_given && not deduction_closed } [My engineer's at the panel; he needs the spare card to test the loop.]

followed by `-> give_code` on :70. 55276dbd4 already re-anchors the test on exactly that choice and its divert (now `:976`). It passes.
Nothing more is needed.

## Wave 1 findings: fixed?

| R1 item | Status |
|---|---|
| B1 `old.reload` | **Fixed** (d1eca53df). The Rails run is clean |
| M1 vouch credits | **Fixed** (502112227). The five rows now also need `deduction_verdict_<id> === 'clear'` (erb:2888-2892). Naming two and leaving three alone gives no "You stood up for" line |
| M2 "clear" greetings | **Fixed** (6d5295dcd). All five hubs test `== "clear"` (menon:47, oduya:48, quayle:57, wrona:48, hargreaves:48), and no `== "trust"` is left in any lodge ink |
| M3 phone route | **Fixed** (d8eea79b8). The notice board sets `lodge_alarm_firm_seen` (erb:453), and the firm's name is on its own line. The desk line has a `call` entry with `when: !globalVars.lodge_desk_wary` and `unavailable: no_answer` (erb:336-340). `t_lodge_desk_wary_clear` clears the flag on any `room_entered`. The handler points at "the notice board" by that name (`ded_l_handler.ink:220`), which also settles m4 |
| M4 nudge | **Fixed**: `"nudge": false` (erb:4198) |
| m1 P10 wording | **Fixed**: an "A and B" join (`deduction-model.js` `andList`), and the count line reads "you named them by the count, before a profile was met". It is used only for a rightly named cultist with no held profile (`deduction_case.rb:699-702`), so the "you named them" is always true |
| m2 lodge P10 test | **Fixed**: `lodge_p10_profiles_test.rb` |
| m3 brief hook first | **Fixed** (6f123cade, c607cc271). See "The handler brief" below |
| m5 Hargreaves's tip beat | **Fixed**: all five read "tells you, low. It goes on your board." |
| m6 desk line after the close | **Fixed** (450715219). Every claim is hidden behind `not deduction_closed` (:65-74). After the close only "wrong number" or "(Hang up.)" is left |
| m7 DL8 fixed point | **Fixed** (db0ccd279) |
| m8 a `reward` that grants a cell | **Open** (no validator check). It does not bite: none of the five lodge tip facts carries a `deduction` block (checked) |
| m9 old-save tasks | Open, dev saves only |
| Nit: the "Prof." on the cane credit | Open (erb:2898) |

## Findings

### Major

**M1. The forum lure's acknowledgements say it failed when it landed.** `lodge_lure_forum_landed` is set only when the lure
**lands** (erb:4524). Ravi's landed reply is "renewal confirmed on the host's page" (erb:4516), and the credits' teaching line is
"What would have stopped the forum lure: MFA on the forum host, and not sharing the admin login" (erb:2872). Every in-world line then
says the opposite:

- Ravi: "I didn't click, and Siobhan has it now." (`ded_l_menon.ink:46`, "quietly pleased with himself")
- Siobhan's aside: "Ravi forwarded me a dodgy renewal email. I've flagged it." (erb:5022 trigger)

A player whose phish worked is told that it did not, and the lesson in the credits then contradicts the people in the building. The
plan's example ("I didn't click") was written for a lure that missed. Fix (S2 and D2, opus48 for the wording): keep the landing, and make
Ravi the victim who reports straight away. That is the defender behaviour worth teaching. For example, Ravi: "I put the forum password
into a renewal page before I'd read the address. I've changed it, and Siobhan knows." Siobhan: "Ravi typed the forum password into a
fake renewal page. He's changed it. Good lad for telling me." The bystanders' "forged/fake renewal" lines can stay as they are.

**M2. The forum lure is told up to six times.** After one landing the player can hear it from Siobhan, Ravi, Quayle
(`ded_l_quayle.ink:56`), Wrona (`ded_l_wrona.ink:47`) and Hargreaves (`ded_l_hargreaves.ink:47`), and then again in the credits. The
collector lure gets one line (Oduya's). Three suspects passing on the same news, each opening with "Siobhan says/tells me" or "Did you
hear?", feels like a test rig rather than gossip. Fix without breaking parity: the three bystander branches share one once-only global
(e.g. `lodge_lure_gossip_heard`, set by whichever plays first) in place of `<name>_lure_heard`. Each ink keeps its line, so the parity
counts do not move, but only the first of the three the player greets says it. Hargreaves's "I'm checking every sender twice now" is the
best of the three if one is chosen by hand.

**M3. The wave 2 proofs that matter most are still missing.** None of the six wave 2 live proofs has run (P4 desk line, P5 toasts and
aside, P7 bag teaching and the carry, the review fixes, P8 favours and the sea door, F-089 doorways). P8's lodge shortcut check is also
not in the tree: "meet all five, one topic each, do all five favours: no decided card". The engine side is tested on fixture B
(`deduction_routes_test.rb:781`), and the data supports it (the five rewards grant tip facts with no cells, and the `unlockFact`s are
gone), but nothing runs it on the lodge. Wave 1's own live proofs P3, P5, P9, P11 and P12 are still open as well.

### Minor

- **m1. The pretext call teaches defence only when it fails.** The refusals are good defender answers: name the firm, place the caller, and
  check back through the contact on the contract (`ded_l_secretary_line.ink:85-114`). They end the call, and the line rings out until the
  player changes room, which is a fair cost. The success needs real reconnaissance (the notice board) and the plausible on-site reason, so it
  feels earned. But a player who gets it right first time never hears what Siobhan should have done. Siobhan's "I shouldn't read codes down
  the phone, but…" is the only marker. Add one credits line beside the MFA line, keyed on a global set in `give_code` (e.g.
  `#set_global:lodge_desk_code_given:true`): "What would have stopped the desk call: ringing Saltgate back on the number on the contract."
  It is not a fact and opens nothing, so DL8 is unchanged.
- **m2. Kwame's lost property does not teach the bag lever.** Only Gwen's six `_2` items fire the new triggers (erb:5799-5844). Kwame's
  hand-overs (`lodge_lv_*_3`, `ded_l_barman.ink:142-172`) are in the bar, an open room the player may reach first, and they still fall back
  to the suitcase trigger, which fires mid-window. Add the same rows for the `_3` items.
- **m3. Siobhan's aside comes from nowhere.** It is a hint panel titled "Siobhan" on a room entry, while she is behind the locked office
  door and is not a phone contact. Send it through the handler ("Siobhan's flagged a renewal email Ravi got…") or as her bark when the
  player is in her room. This is minor beside M1, and both can be fixed in one rewrite.
- **m4. The brief never names the circle.** "Cultists" is spoken only on the "Go on." reply (`ded_l_handler.ink:84`). Through "Who opened
  it?", and in the text `start`, the player hears of "the circle" and "their rite" (:89) with no "their" to refer to. Suggested: "...and the
  circle's rite rides it." The line count is fine (see below).
- **m5. The doorway fix leaves some doorways silent, and E2's notice goes unused.** noticeRooms covers the doorways the blind run used.
  A drop on the far side of a doorway that is not listed is still silent: Menon's item on the library or bar side of the hall doors, and the
  bar owners' items on the terrace side. E2's opt-in `itemDrop.doorwayNotice` (289560ba0) would explain those drops, but the lodge does not
  set it. Gwen and the handler both say "not in a doorway", so this is acceptable. Either opt in with a lodge sentence or note in
  `EH_LODGE_PLAN.md` that the lodge relies on the spoken rule.
- **m6. The plan and the build disagree on where Brinesong is.** P7 asked for the AV desk set list in the hall; D2 put it on the office
  booking sheet (erb:2334). The build is the better choice, because a hall set list would be a free route to the laptop from an opening room.
  Update P7's text and `EH_LODGE_PLAN.md` to match.
- **m7. A validator warning that is not true.** It says `lodge_lure_collector_landed` is "read by nothing", but `ded_l_oduya.ink:45` reads
  it (the validator does not scan ink). Accept it with a note, or teach the check to read ink VARs.
- **m8. Hargreaves's tip is a charm, not something said.** The "tells you, low" beat is followed by a charm, and her tip fact is "presses her
  grandmother's lucky charm on you". This is the cost of parity: a nit.

### Hygiene (not wave 2's fault, but in the shared tree)

Ten untracked `scenarios/eh_lodge/ink/ded_l_*.ink.json` files (a compile's default output) sit beside the tracked `.json` files.
Their owner should remove them with `tools/safe-rm.sh`. This review did not touch them.

## The questions asked

- **Favours.** They tempt and do not decide. `favourGrants: "reward"` (erb:4109) and no `unlockFact` on any of the five: the server's gate is
  "met", and a favour earns only its tip and item. The five tips are real tools: the gate panel, the print source, the laptop password,
  the sea door and the ward charm. None of the tip facts carries a cell. In person, each ask needs `<name>_questions > 0` (one small-talk
  topic) and stays open unless the member is named (verdict `!= "guilty"`, so it stays open after a vouch). There is no reward preview in
  any ask. Each hand-over has a confirm ("Give X his/her …?" / "Not yet"). The asks are short and plausible ("my knees are too old for that
  hatch"). The cultists' asks read the same as the innocents', so they are fair. A cultist's favour leaves nothing visible until the finale,
  and that is right. The handler's line now says the truth: "A favour earns you a tip or a tool, never an answer about them... Help one of
  the circle, and you've helped the rite." The close hint "The sea door stays chained…" (erb:4066) fires only for an innocent Wrona left
  alone or vouched with the tip missed. It comes after every verdict is final, so it gives nothing away.
- **Three suspects on the forum lure.** Yes, that is too much (M2), and the lines also contradict the landing (M1).
- **Doorway drops.** The choices are right. Each owner's room joins the rest of the lodge only through the hall (library: hall only; bar: hall
  and terrace), and Menon's hall joins the foyer, so home plus that one room covers the natural approach. The lever tag only changes, so
  food and raffle scans are untouched. No pre-placed lever item sits in a new notice room (the `_1` items are in the bar and the foyer,
  outside their owners' lists), so nobody sets off on their own at the start. Radius: the default 24 tiles from where the owner stands,
  so the near part of the hall. For the gaps, see m5.
- **Brinesong.** The laptop stays fair to find: four routes, none of them free. They are the keylogger (taught in `tool_devices_text`),
  the card in Menon's bag (erb:1048), Oduya's favour tip, and now the office booking sheet. The booking sheet is the weakest (band name to
  password is a guess with no prompt) and sits in the room whose door log already gives Menon's `where`. So it adds little, but it does no
  harm, and it keeps the hall clean of a free laptop route. See m6.
- **The handler brief.** Hook first in all three openers: "The tide bell rang at 21:13. The same minute, my sensor saw the vestry door
  open." The callback and slow-answer variants prefix it and add no line. Then the "Who opened it?" / "Go on." reply (one line; the joke is
  on "Go on."), the cover, the five and the board, how to name, the tide with the rite ("...and their rite rides it"), and "Start at the
  board. Marks are only notes." That is six fact lines plus one reply line, which is within the budget. The rite is now spoken. See m4 for
  the missing word "circle"/"cultists".
- **The bag window.** Dwell 10 s on all five owners (erb:542, 869, 891, 913, 935), and nobody says a number. Gwen's opener teaches it once,
  in character and without naming anyone: "I keep everyone's lost property, love. Folk come for their own things. If you take something
  back, leave it well inside their room, not in a doorway, and they'll fetch it themselves." Her menu offers all six. The handler's bag
  text then arrives on the first Gwen hand-over (the `global_variable_changed:lodge_taught_bags` mapping, erb:258), before any window.
  The suitcase trigger is kept as a fallback (`lodge_taught_bags !== true`). The leaving barks all read as "I'll put it away / take it
  through". Gap: Kwame (m2). Whether 10 s plus the walk is enough is for the live run.
- **The pretext call.** It is earned and readable, and it models defence: see m1 for the one gap. There is no how-to beyond the fiction.
  The named firm comes from a board in the world, the reason is an on-site one, and each wrong approach gets a defender's refusal and a
  short lock-out (a room change).
- **New give-aways.** None found. The lure lines are driven by the player's own lures, not by guilt. The favour backfire is silent until
  the finale. The sea-door hint plays after the close. The close check's "Leaving someone alone can be the right call" is generic.
  **Dead ends:** none. The desk line always recovers on a room change, the print-dust route stays, and every Brinesong route needs work
  but exists. **Test-rig feel:** M2, and to a lesser degree the five raffle toasts ("<name> signed in at the drum. Your capture log has
  it."). They are once each and useful, but read like system messages; acceptable.

## Verdict

**Not yet for the full live persona play-through.** The build is sound: the validator shows 0 errors, the sim passes 66 of 66, JS and
Rails are green, and every wave 1 finding that had to be fixed is fixed. Before the persona play-through:

1. S2 and D2 (opus48 wording): M1 (the forum lure's landing told truthfully: Ravi slipped and reported it) and M2 (one shared once-only
   global for the three bystanders). Small text and ink edits, with dialoguelint and parity re-run.
2. D2: m2 (Kwame's `_3` items teach the bag lever too). Optionally m1 (the desk-call credits line) in the same pass.
3. Run the wave 2 Haiku live proofs (plan "Wave 2 live proofs" 1 to 6) and P8's lodge shortcut check, and write the results into the plan.
   Also close the wave 1 proofs that are still open (P3, P5, P9, P11, P12).

Once 1 to 3 are green, run the full persona play-through. Nothing found here blocks the wave 2 train on the static checks.
