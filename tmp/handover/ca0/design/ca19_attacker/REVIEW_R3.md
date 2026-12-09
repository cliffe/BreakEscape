# ca19 PLAN_V3: review round 3

Reviewer: Opus 5.5, read cold against the tree at 9461818c69 (branch `design/ca19-attacker`). Decisions in DECISIONS.md and the orchestrator calls (now and tonight both shut, "remind me tomorrow" open, crew stage on the ca17 default) were not reopened. No SecGen XML or field guides opened.

Counts: 1 B, 9 M, 12 m.

## Blockers

**B1. Darren's PC variant for Monday or silence never shows.** Plan 4.1 writes the third `observationVariants` entry as `=== 'monday' || === 'silent'`. Conditional text splits on `&&` only (`public/break_escape/js/utils/conditional-text.js:75-76`), so a `||` term evaluates false, and the kit chain test rejects it (`test/js/social-awareness-office-kit.test.mjs:416-419`, "variants split on && only"). In the two "wrong" outcomes the learner would see the plain base text "Darren's workstation.", which removes train B's visible consequence on its worst paths, and the test fails.
Fix: two entries with the same text, `globalVars.kit_ca19_restart_choice === 'monday'` and `=== 'silent'`. Pin both in the 4.5 update of `:1140-1141`.

## Major

**M1. The retired record's shape fails the kit test.** Plan 4.1 retires `chg_ca19_there_sets_ca19_done` with condition `"false"` and a `_note`. The mapping allow-list has `_comment`, not `_note` (`social-awareness-office-kit.test.mjs:300-301`, "_comment: engine-ignored note, used by retired-in-place slots"), so the chain test fails on the extra field. Follow the precedent: `merrin_sallow.json:361-366` keeps `_kitKey`, a `_comment`, the original event, `onceOnly`, and a condition of `data.retired_<date> === true && value === true && globalVars.kit_<ep>_out === true`.
Fix: the same shape for ca19: `_comment` saying why, `data.retired_2026_12_04 === true && value === true && globalVars.kit_ca19_out === true`, no bark, no `setGlobal`, no `delayMs`.

**M2. A fourth test pin goes red and is not named.** The W3 shape test asserts `kit_ca19_t_done` starts on `kit_ca19_out` (`social-awareness-office-kit.test.mjs:1045-1047`). Once the piece has an `_asked` timer, `step_away_defaults` moves that timer to start on `kit_ca19_asked` and adds `kit_ca19_t_done_out` on `kit_ca19_out` (`AW/office_kit.py:259-275`). Section 4.5 names `:1071-1074`, `:1140-1141` and `:1145-1152`, but not this one.
Fix: add `:1045-1047` to 4.5. For ca19, assert `_t_done` on `kit_ca19_asked` (delay 65000: `max(12000-20000, 20000)+45000`) and `_t_done_out` on `kit_ca19_out` with `&& globalVars.kit_ca19_asked !== true`, mirroring the W5 assertions at `:1776-1779`.

**M3. The new step-away copy fails an existing test.** Plan 3.4 item 6 sets `strings.stepAway` to "Look up from the kiosk. Darren may want a word...". `test/js/social-shell-step-away-copy.test.mjs:21-31` checks ca19 among its 17 cards and fails any `stepAway*` string matching `/look up|carry on/i`, because the cards name the button rather than "Look up". The plan doesn't list this test.
Fix: for example "Step away from the kiosk for a minute. Darren may want a word, and your place on the kiosk is saved." Keep `stepAwayGo` naming the button. List the test under 4.5.

**M4. Fragment parity fails on the brief and the badge.** The parity test compares `strings.brief` (not exempt: `test/js/social-awareness-fragment-erb-parity.test.mjs:69,146-159`) and every triage-set key including `labels` (`:173-185`) between `AW/e19/defend.json` and `FULL`. Plan 3.4 item 4 edits the brief "at `FULL:5` and `strings.brief`", and item 2 edits `labels.teamBadge` at `FULL:133` only. `defend.json:42` and the fragment's `strings.brief` hold the old text, so the test goes red. Train C's brief sentence has the same problem.
Fix: make each edit in `defend.json` too (brief, `labels.teamBadge`) and regenerate `TWIN`. The twin's brief comes from `_defendOnly.brief`, so it stays the same, but its badge changes. This holds for train C as well.

**M5. A reload during Niamh's walk drops Darren's ask.** In ca19, `kit_ca19_there` is set only by Niamh's `npc_arrived` mapping, gated on `kit_quiet` (`quayholt_insurance.json`, `ca19_isolated_beside_running`). ca05, the pattern being copied, also has a `kit_ca05_t_there` timer (4 s from out, `!there`) and Darren's own `chg_out_sets_ca05_there`. Timers survive a reload (`public/break_escape/js/ui/scenario-timer.js:92-120`), but the `patrolOverride` walk is a once-only mapping on `kit_ca19_out` and does not run again. The re-arm needs `globalVars.kit_ca19_there === true` (`AW/office_kit.py:203`). So a reload between the step-away and Niamh's arrival means no ask, no cue, and the backstop quietly ends the beat. Darren falls back to today's lines and Anjali never gives a restart line. This is the one train B path where the learner gets no decision at all.
Fix: add `kit_ca19_t_there` (start `kit_ca19_out`, about 12000 ms, condition `!globalVars.kit_ca19_there`, sets `kit_ca19_there`). Add two live proofs to 4.5: reload during Niamh's walk (the ask still comes), and reload after opening the ask in the ink (choice `asked`), then answer.

**M6. The montage heading still says "Later that afternoon".** `flipHeading` is "Later that afternoon" in `defend.json:231` and in `FULL` strings, and the flip view draws it over the montage (`ER/flip-view.js:220`). The new lines are set on Friday morning, Saturday and Monday (3.3), and the timeline (section 2) says every clock time agrees. `defendIntro` ("That's where the afternoon went") has the same drift.
Fix: change `flipHeading` to "Where they led" or "By Monday" in `defend.json` and `FULL` (shared key, so regenerate the twin), and change `defendIntro` to, for example, "That's where the calls led."

**M7. The montage contradicts itself across beats.** Each line is chosen per option with no knowledge of the other beats (`ER/episode-model.js:1052-1073`). With `restart_now` or `restart_tonight`, B1 says "Yours had, so it held" or "yours didn't have it". With `leave_on_desktop` or `usb_copy`, B5 says "The file on the desktop was locked with everything else" and "The stick was still in the laptop when it was locked". A learner who restarted and left the sheet on the desktop reads both in one montage. `usb_copy` also assumes the stick was left plugged in, which the learner never chose (it breaks the rule in 0).
Fix: write B5's lines so they don't depend on the learner's own laptop being locked. For example, `leave_on_desktop`: "Two claims laptops were locked that week, each with a sheet like yours on its desktop. The desktop isn't backed up, so the team rebuilt them by hand over the weekend." `usb_copy`: "On one locked claims laptop, the only other copy was on a stick left plugged in, and it was locked too. A stick isn't a backup IT can restore." Also add a mixed-run case (restart_now + leave_on_desktop) to live proof 1 and read the montage as a whole.

**M8. A1: the scan option's mechanism is wrong.** The B4 `scan_report` reason says "A clean scan only shows the block worked", and its montage line says "The scan came back clean, because Protect had already blocked the file." The situation says Protect has blocked the same file three times this hour. Repeat blocks mean something keeps trying to start it, and a block on running is not removal: a full scan that finds nothing says nothing about what keeps launching the file. A practitioner would object, and A1 is a gate.
Fix: reason: "A scan that finds nothing doesn't tell you where the file came from or what keeps trying to start it, and only IT can block it for everyone. Tell the service desk whatever the scan says." Montage: "The scan found nothing, and nobody else heard about it. Whatever kept trying to start the file was still there, and by Friday the same file had reached two more desks."

**M9. Train C's `yours` fails the plan's own validator rule.** Section 5.2 says "a beat that has an option with a mark needs a line for that mark". With reveal on, every beat has marks, but the `yours` block in 5.3 has no `fake_update` entry, so the validator as specified errors on ca19.
Fix: either add `fake_update` lines (open: "You ran a 'browser update' from a web page too, so a program like this one could be on yours." / partly: "Your download sat unrun on your laptop until the service desk removed it." / shut: "You closed the banner, so nothing from it reached your laptop.") or limit the rule to beats listed in `yours`. The lines are the better choice, because the crew's `shield` and `doc` items reflect beats B3 and B4 but nothing in the scene reflects B2.

## Minor

m1. The `restart_now` montage line contradicts itself: "The version where you put it off: ... Yours had, so it held." Fix: "On Friday morning a program came looking for the hole last month's update closes, and locked the laptops that hadn't restarted. Yours had restarted, so it held."

m2. The `postpone_again` line says "You put it off again on Friday morning", an action the learner did not take (rule in 0). Fix: "Friday morning came before your restart did. A program came looking for the hole ... and locked the laptops that still hadn't restarted. Yours was one of them."

m3. The approved option is in slot 2 in both B1 (`restart_now`) and B2 (`close_check`), against 3.2's "never in the same slot two beats running". Fix: put `close_check` first or last in B2.

m4. Four of the five fully open options carry a rationalising clause ("; it says it's an update", "; Fernside is a supplier you know", "so it stops interrupting you", "; it's saved there"). A reader learns that the clause marks the worst option, which weakens F2. Fix: give a reason clause to some approved and partly labels too, or cut it from two of the open ones.

m5. B1 `postpone_again` reason says the update "isn't installed until the laptop restarts", but the situation reads "Restart to finish installing them" and the 15:30 notice says "Updates have been installed on your laptop. Restart within a day to finish" (`defend.json`, `e19_device_update`). Fix: "The update has downloaded, but it doesn't finish installing until the laptop restarts."

m6. The timeline (section 2) has IT isolate "affected and unfinished laptops (Niamh's)". Darren's laptop is unfinished and left running, so the plan contradicts itself. Fix: "affected laptops (Niamh's)".

m7. Train C's `updates` item reads "restart pending since last week", but the device notice forces a restart after three days. Fix: "restart pending since Monday", or "two days".

m8. Darren's lines 5 and 6 cite Niamh ("nothing like Niamh's afternoon", "Seeing Niamh's desk did that"). The `start` divert (`kit_ca19_out && not kit_ca19_done`) lets an early click answer before Niamh's bark has played. Line 6 also credits Niamh rather than the learner who just told him. Fix: line 6 "Tonight, and I'll leave it on. Fair point." Line 5 without the Niamh reference, or gate it on `kit_ca19_there`.

m9. The `now` PC text "restarting to install its updates" stays for the rest of the session. Fix: add an `&&` variant first, on `kit_ca19_restart_choice === 'now' && globalVars.kit_ca19_done === true`: "Darren's workstation, back at the sign-in screen, updates installed."

m10. Anjali's restart block sits before the post-inbox block and falls through. The first visit after the step-away then plays the restart line, the inbox verdict, then the habit line (four lines in reverse order). Fix: put the restart block after the post-inbox block, or have it end the visit when the post-inbox lines have already played.

m11. After a partly or open pick, the reveal never names the better option. The `scan_report` and `usb_copy` reasons don't say what to do, and the recap that does (`sandboxRecapMove`) comes ten minutes later. Fix: below the reason on a non-shut mark, add "Better: {approved label}" (`strings.sandbox.better`), taken from the approved option. It is a small engine line, and it teaches at the moment of the mistake.

m12. Dialect: "Champion", and "I've the quarterly claims open", against Darren's stated Bristol/West Country voice (`FULL` Darren `voice.style`). Leave this to npc-dialog-review, but name it in that brief.

## Checked and fine

- The validator relaxation works as described. `mistake_checks` (`scripts/validate_social/awareness.rb:1445-1469`) is the only place enforcing one safe option. The recap skips safe picks (`episode-model.js:471`), `right` reads `find(o.safe)` today, so the approved-option fallback is needed and correct, the montage tags by `safe` (`flip-view.js:188,194`), and `unsafeBeatsOf` reads the recap only. ca15, ca16 and ca20 have no reveal and stay as they are. `validator-social-mistake.test.mjs:80-83` still holds with reveal off.
- `sandboxMarksOf` reading `state.sandbox` (kept at the flip, `episode-model.js:737-749`) by `beat` plus label is sound, and the plan requires unique labels. `cleanRecapList` keeps `beat` (`:426-429`). There is no new saved key, so synced state does not grow.
- The ask wiring matches ca05: a twin with both bark and `targetKnot` and equal delay (`office_kit.py:281-284`), a tail timer that `step_away_defaults` detects (it ends in `_asked`/`_choice`), the conversation_closed and done-to-silent resolvers, re-arm records appended last, and the retired slot kept at index 2 (the shape is M1). The bark cap holds: Niamh's bark, the twin and one re-arm bark make three, which is the tier-O cap of 2 plus 1 for the ask (`:381-388`).
- Anjali's replacement line names the right item: the ca19 row's `keyMessage` is `e19_ransom_note` (`AW/office_kits/episodes.json:420`), Leo Brennan's 14:05 "Help, my screen's locked".
- Banned phrases: none in the plan's learner copy, `FULL`, `TWIN`, Darren's or Anjali's ink. UK spelling is fine.
- Voiced lines: no printed variables or inline directions. `#delivery` is a tag. Remember to escape `[Say nothing]` in the ink.
- The twin's Darren uses `ca19_react` (`social-twin-reactions.test.mjs`) and is not touched by the `ca19` knot change.
- Restart and update accuracy (0, the concept card 4 paragraph, Darren, the `leave` summary) is right: a restart finishes the install and stops running programs, and a program set to start again with the laptop survives it.

## Rubric (Graham persona, A+B as written; after fixes in brackets)

| Item | Score | Reason |
|---|---|---|
| F1 Early hook | 2 | The opening is the same; the first reveal comes about a minute in |
| F2 Thinking | 2 (3) | Partly options make real choices, but the label tells (m4) and repeated slot (m3) give the answer away |
| F3 Choices matter | 3 | Marks, the count, the montage, and Darren's PC and two people's lines change with the answer (once B1 is fixed) |
| F4 Characters | 2 | Darren asks and reacts, Anjali speaks to the outcome; the lines are short |
| F5 Pace | 2 | 14 to 15 minutes; the five Check/Next steps add clicks but have content |
| F6 Replay | 1 | Nothing invites a second run |
| O1 Attacker's seat | 1 | No attacker step until train C |
| O2 Why it works | 2 | The reasons name the mechanism; B4's is wrong (M8) |
| O3 Transfer | 3 | The Monday card and Darren's live case |
| O4 Tone | 2 | No blame; line 10 is causal but not harsh |
| A1 Accuracy | 2 (3) | The scan mechanism (M8), the montage contradiction (M7) and "installed" vs "finish" (m5) |
| A2 Safe detail | 3 | Pattern level only |
| P1 Applies it | 2 | Darren is a new case with an in-world outcome |
| Total | 27 (29) | Clears 26 on total, but A1 is at 2, so the A1 gate fails as written |

## Verdict

Not ready as written. All fixes are local text or wiring edits, so no redesign is needed. Fold them into v4 or the build brief:
- Train A can build after M4, M6, M7, M8, m1, m2, m3 and m5. A1 then returns to 3 and A alone scores about 27.
- Train B can build after B1, M1, M2, M3 and M5, with M5's two reload proofs added to 4.5.
- Train C needs M9 and m7 before it is briefed.
