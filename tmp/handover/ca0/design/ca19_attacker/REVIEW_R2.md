# ca19 PLAN_V2 review, round 2

Reviewer: opus55, 4 Dec 2026. Read cold against branch `design/ca19-attacker` (22ff14888a). REVIEW_R1 was not read. DECISIONS.md taken as settled (separate tally, Darren PC text only, re-shoots, crew pick open).

Paths: `ER` = `public/break_escape/js/minigames/episode-runner`, `SD` = `public/break_escape/js/minigames/shared-desk`, `AW` = `planning_notes/phishing_and_social_engineering/awareness`, `erb` = `scenarios/ca19_malware_and_updates/scenario.json.erb`.

## What checks out

- `state.sandbox` survives the flip and a reload. `completeStage` sets it from the patch and only deletes `sent` and `mistakeChoices` at the flip (`ER/episode-model.js:737-749`). `cleanRecapList` keeps `beat` when it is a string (`:417-432`), and the runner writes `{ beat, situation, chosen: label, right, reason }` at mistake completion (`ER/episode-runner-minigame.js:1436-1439`, `ER/episode-model.js:465-485`). So deriving marks from `beat` + `chosen` label works, and nothing new is saved. The player-state rule holds: no key grows, the recap is written once, `afternoonMarks` is a launch param.
- `unsafeBeatsOf` is the model for the null-on-old-save rule (`ER/episode-model.js:953-957`); `sandboxMarksOf` copies it correctly.
- Debrief props sit at `ER/episode-runner-minigame.js:1297`; play launch params at `:1415-1423`, with `landedGlobal` optional. The validator only checks it after the flip when it is set (`scripts/validate_social/awareness.rb:822-825`). `PLAY_AFTER_FLIP_ORDER` is `awareness.rb:47` as claimed.
- `_kitKey` retire-in-place: `keyed_plan` keeps a matched key at its index with new content (`AW/office_kit.py:985-1010`). Darren's ledger list has four records and `chg_ca19_there_sets_ca19_done` is index 2 (`AW/office_kits/ledger/ca19_malware_and_updates.json`). The new ask mapping goes last. That part is right.
- `step_away_defaults` picks up the timer names the plan uses (`_asked` start, `_choice` set, `_t_done` on `_out`; `AW/office_kit.py:231-279`).
- `pc1_locked` and `pc1_locked_note` exist (`public/break_escape/assets/objects/`).
- `#delivery:` tags are already used in Darren's ink (`scenarios/_office_kit/ink/darren_price_ambient.ink:54,112`).
- `SD/shared-desk-model.js:38-71` does drop `relies`, and `DEFAULT_LOOK_TEXT` (`:25-33`) holds the overridable labels.
- No banned learner phrase in any new copy (grep of the plan: only the rule line itself). "Cyber Security" does not appear in learner copy.
- Voiced lines: no printed variables, no inline stage directions; `#delivery` is a tag.

## Findings

### B1. "Restart tonight" is taught three different ways

The afternoon marks `restart_tonight` as "Half shut", and its `why` rests on "an attack already on the network won't wait" (plan 3.2 B1). The montage then gives tonight the same outcome as postponing (locked at 15:45). Within the same episode:
- the genuine IT notice the learner must Trust in the inbox says "Restart within a day to finish. After three days it will restart itself at 19:00" (`AW/e19/defend.json`, item `e19_device_update`, 15:30), and its feedback calls that "how a genuine update prompt reads";
- concept card 2 says "install it and restart the same day" (`erb` conceptPanel);
- in Train B, Darren's `tonight` answer gets the same praise from Anjali as `now` ("You got Darren's restart sorted. That's one more laptop off the list", plan 6), and Darren's PC shows the "good" sprite.

So the learner is told tonight is half-right (afternoon), fully fine (IT notice, card 2) and fully right (Anjali). The half-shut mark also depends on a fact the learner cannot know at beat 1: no attack has been shown yet, so the `why` cites something not on screen. A practitioner would object to marking IT's own guidance down. This hits the A1 gate.

Fix: pick one rule and apply it everywhere. The simplest honest version:
- Afternoon: keep three options but make the half-shut one a different weak move (for example "Restart at the weekend when it's quiet" or "Pause updates for a week"), and make "Save and restart now" and "Set it for tonight and leave it on" both `shut`, with `why` lines that say now is best and tonight is the fallback. Validator rule "exactly one safe option" may need a `shut`-but-not-`safe` allowance, or keep `safe: true` on `restart_now` and mark `restart_tonight` `shut` with `safe: false` removed from the recap (the recap keys on `safe`, so decide which).
- If tonight must stay half shut, the reason must be one the learner can see at the time: put "IT's message this morning: an attack is going round; restart today, before you go home is too late" into the B1 situation, change Darren's tonight path to "half" (PC note sprite, Anjali: "Tonight's better than Monday. With this going round I'd rather it was now; I'll check he does"), and add a line to card 2 for the incident case.
Either way, the montage `restart_tonight` line and the `yours` partly line follow the chosen rule.

### M1. Darren's ask is wired off the ca05 pattern, so the shared step-away mechanism misses it

The plan says the bark twin carries `targetKnot: "ca19_restart"` with "no literal bark; the engine speaks the knot's first line ... exactly as ca05 pairs them". ca05 does not do that: its twin has both a literal `bark` and `targetKnot` (`AW/office_kits/quayholt_insurance.json`, `ca05_signin_prompt`, Darren `chg_ca05_there_knot_ca05_prompt`). `step_away_defaults` only treats a mapping as the twin when it has both (`AW/office_kit.py:281-282`: `b.get('bark') and b.get('targetKnot')`). Without a bark the twin gets no `whenPerceivable` and no `game_loaded` re-arm copy (`_rearm_mappings`, `:207-228`). The ask line can then play while the kiosk is still open, and a reload during the wait re-arms the cue but not the line.

The plan also leaves out two ca05 mappings that make `"asked"` resolve: `conversation_closed:kit_darren_price` (asked → `silent`) and `kit_ca05_done` (asked → `silent`) (same set piece, last two Darren mappings). Without them the tail timer (condition `=== ''`) never lapses an opened-but-unanswered ask, and the plan has to special-case "asked" in the ink and in Anjali.

Fix: copy ca05 exactly. Put the ask text as a literal `bark` on the twin as well as at the top of the `ca19_restart` knot (same text, one TTS clip). Add `conversation_closed_darren_price_sets_ca19_restart_choice` and `chg_ca19_done_sets_ca19_restart_choice` (both last, in that order, before the defaults' re-arm records). Then "asked" never survives the beat, and the ink and Anjali branches only need `now`/`tonight`/`monday`/`silent`.

### M2. Existing tests pin the old ca19 beat; Train B's test list doesn't name them

`test/js/social-awareness-office-kit.test.mjs` will go red:
- `:1071-1074` requires Darren's bark on `kit_ca19_there` that sets `kit_ca19_done` and is gated on `kit_quiet`. The plan retires exactly that mapping.
- `:1140-1141` requires `kit_ca19_running` to have no `spriteVariants` and no `observationVariants` ("the running machine never changes").
- `:1145-1152` requires every kit sprite or observation variant and every kit timer start to read only `kit_ca19_(out|there|done|at_tray)`. The new variants read `kit_ca19_restart_choice`, and `kit_ca19_t_tail` and the converted `_t_done` start on `kit_ca19_asked`.

Fix: add this file to 4.4 and 4.5. Move ca19 out of the wave-3 "watched chain" table (`:885`) into whatever group holds the ca05/ca10 ask pieces, and update the three assertions on purpose, with a note in the test saying why. Do this before running the suites, not after a red train.

### M3. The restart claims are still not quite accurate

- Card 4 (plan 3.4 item 3): "A restart finishes a fix, but it doesn't remove a program that's already running." A restart does stop running programs. What survives is a program that has set itself to start again with the laptop. Suggested: "A restart finishes a fix, but it won't remove a program that's already got in; it starts again with the laptop."
- The same card says "a restart put off ... is a way to run a program with your access". A put-off restart doesn't run anything; it leaves a hole open for one. Suggested: "a restart put off leaves a hole open; content enabled or a block allowed lets a program run with your access."
- Crew intro (5.3): "A restart won't remove your program from Leo's laptop, but it will stop it spreading." Restarting Leo's laptop doesn't stop his laptop attacking others; the other laptops' restarts shut the hole. It also sits badly with card 3 ("leave the device switched on"). Suggested: "Restarts won't remove your program from Leo's laptop. But each laptop that restarts tonight shuts the hole you'd use to reach it."
- Timeline row "tonight" and the leave summary should use the same wording.

### M4. Train C contradicts the montage on the 15:45 spread, and IT's timeline doesn't hold

The montage (shown before the crew stage) states as fact that ransomware reached the floor at 15:45 (`postpone_again`, `restart_tonight`, `restart_now` lines). In the crew stage that spread happens only if the learner picks `floor`. The `leave` summary says "Tonight's restarts shut the hole to the rest of the floor", which implies no spread. A learner who picks the drive or leaves has just been told the opposite of what the montage said two minutes earlier.

Also, Leo reports at 14:05, and the plan's room strand says IT acted on that report. If IT pulled Leo's laptop after 14:05, his laptop can't reach the floor at 15:45. And IT's genuine 15:30 notice ("restart within a day") reads oddly if IT has known about live ransomware since 14:05.

Fix: make the 15:45 spread a fixed event in every branch, from a source other than Leo's laptop (for example "the same credit note was enabled on another desk at 15:30"), or change the floor prize to "you reach the two laptops waiting to restart before IT pulls Leo's laptop at half two" and give that a matching clock. Have `leave` and `drive` acknowledge the 15:45 spread ("The spread at a quarter to four wasn't yours; another desk enabled the same note"). Add the 15:30 notice to the two-strands note and decide whether IT knew. Update the section 2 table.

### M5. Train C: the `sheet` move is not a real choice

The intro says the program locks Leo's laptop at 14:00 "whatever move is picked", and the inbox's 14:05 email ("all my files are encrypted") is fixed content. So `Claims_Q3_working` on Leo's desktop is locked in every branch, yet the `sheet` prize presents locking it as the move's result, and `leave` ("You took nothing more") doesn't mention it. Spending the one move on something that happens anyway is a hidden trap with no lesson.

Fix: either the 14:00 lock is the screen and the desktop, with the `sheet` prize removed and its lesson ("no other copy") moved into the `leave` and `drive` summaries, or the sheet prize becomes something off the laptop that the move reaches (for example a Claims mailbox export). Keep three landing moves and one that fails.

### M6. Train C cites things the learner may not have seen

- `yours.restart_prompt` lines say "the same list as those two" and "that list". "Those two" exists only in the `floor` item's look line and the floor prize. A learner who never opened `floor` meets an unexplained reference. Fix: say it outright: "You put your restart off too, so at a quarter to four your laptop was one of the ones still waiting to restart."
- The thinking moment (5.3 last paragraph) relies on "Also there, though you didn't look: A copy you can't reach" after a `drive` pick. `unseenLabel` lists only layers in the prize's `relies` (5.2), and `drive.relies` is `[access]`. `backup` is never listed, so the payoff line never shows. Fix: add a `blockedBy: [backup]` field to the prize and a `blockedLabel` ("What stopped it: {list}.") shown whether or not the layer was found. Or, at minimum, add `backup` to `drive.relies` and accept the wording.

### M7. Feedback that blames choices the learner may not have made

- Anjali's post-inbox block is kept unchanged (plan 4.3), including "Every choice was the normal busy-afternoon one, and this time it cost claims work and a weekend of rebuilds" (`scenarios/ca19_malware_and_updates/ink/anjali_rao.ink:47`). It is keyed on `kit_key_caught` (the inbox), not on the afternoon. Once the afternoon is visibly marked, a learner who scored five "Door shut" hears that every choice was the risky one. Fix: reword so it speaks about the inbox only ("The ransom message got past this time, and that's what cost claims work and a weekend of rebuilds."), and voice it (one more line for review and TTS).
- The `restart_tonight` `why` cites "an attack already on the network" before the learner has seen one (folded into B1).

### M8. Darren's "now" outcome contradicts itself on screen

With `now`, his PC says "restarting to finish its updates. He's gone for a coffee." Darren's `ca19` line says "Restarted and back in. Ten minutes ...". `kit_ca19_done` fires roughly a minute after the answer (`_t_done` re-timed from the ask), and Darren resumes needs at the water cooler (there is no coffee in the room). A learner who looks at the PC and then talks to him gets both stories within a minute. The `pc1_locked` sprite is a padlock screen. Next to Niamh's isolated PC in a ransomware episode, it reads as "Darren got locked", the opposite of the good outcome.

Fix: `now` keeps `pc1` and the text says "Darren's workstation: updates finished, restarted, signed back in." Darren's line drops "Ten minutes" ("Restarted and back in. Nothing like Niamh's afternoon."). His reply becomes "Fair enough. Saving now." (no coffee). Decide the sprite now (keep `pc1`) instead of leaving it to the builder's eye.

### m1. Schema: `strings.sandbox` is closed

`strings.sandbox` has `additionalProperties: false` with keys intro, progress, legend, empty, next, finish, pickPrompt (`scripts/scenario-schema.json:4257`). Plan 3.1 adds `check`, `markShut`, `markPartly`, `markOpen`, `tally` but its schema list names only `reveal`, `mark`, `why` and `sandboxTallyLine`. Add the five keys.

### m2. The chip change has no scoring effect

Plan 3.4 item 1 says ticking the new consent chip on the genuine Quayholt Files item "costs a point there". Under the `awareness` profile a real message always gets full flag points, and phish have no false-claim term (`public/break_escape/js/minigames/inbox-triage/triage-scoring.js:199-207`). Drop the claim. The descriptive wording is still worth having.

### m3. Test bridge and existing drivers for the sandbox

`getTestState().sandbox` (`ER/consequence-sandbox.js`, end of file) has no reveal phase. `tools/video/takes/ca19/t03c_choices_narrow.mjs` and the ca0 proof scripts click `.epr-sbx-confirm` once per beat. Add `phase: 'pick' | 'reveal'` and the shown `mark` to the test state, give the Check and Next buttons distinct classes, and list the t03c script in the re-shoot note.

### m4. Esc after the last Check loses the whole afternoon

On beat 5, after Check shows the count, `finished` is still false until "See where they led", so Esc or X sends the learner back to beat 1 with five answers already revealed. Set `finished = true` when the last beat is checked, so a close there completes the stage, and pin it in the sandbox test.

### m5. Brief and scope copy

`scenario_brief` (`erb:5`) and `strings.brief` list four calls ("a restart prompt, a document ..., a warning ..., a file to save"). The plan replaces "the sentence about the shape" but doesn't say whether that list goes. If it stays, add the browser banner. With Train C, `scopeNote` ("In scope: your own choices at the desk this afternoon, and the desk inbox") also needs the crew stage.

### m6. A kept montage line contradicts itself

`enable_it` (kept): "a hidden program ran with your access and reached the shared drive you reach. Quayholt Protect caught this one". If it ran and reached the drive, Protect didn't catch it. Suggested: "... reached the shared drive you reach before Quayholt Protect caught it. It doesn't catch every one."

### m7. Darren's Monday line ignores the genuine notice

The 15:30 notice says a laptop restarts itself at 19:00 after three days. "Still says restart pending. I'll get to it Monday." is fine only if Darren is under three days. Add "It's only been a day" to his ask, or have the line end "... unless it does it itself tonight."

### m8. Step-away copy promises an ask that can be dropped

"Darren has a question for you" is promised in the panel, but if the ask never becomes perceivable, the `_t_done_out` backstop ends the beat without one (`AW/office_kit.py:262-270`). Soften it to "Darren may want a word."

### m9. USB `why` misses the data point

Claims spreadsheets hold personal data. Most insurer policies forbid them on an unencrypted stick. Add "and claims data shouldn't go on a stick at all" to the `usb_copy` `why`. A practitioner would raise this.

### m10. Chip CSS and dark skin

The new mark chip needs a case in `test/js/sandbox-dark-skin-css.test.mjs`, alongside the pixel-art rule already stated.

### m11. Live proof gaps

Train A's live proof should also cover: the defend twin's debrief shows no tally line; close and reopen mid-reveal restarts at beat 1 in the real overlay; Esc after the last Check (m4). Train C: run the proof once with `floor` unopened to read the `yours` lines (M6).

### m12. Crew stage spoils one inbox item

The crew stage sits before the inbox and tells the learner that Leo's 14:05 "screen locked" email is the crew's ransomware. That item then needs no judgement. Either accept it (it becomes a recall item, fine for O3) and say so in the plan, or move Leo's report to a time the learner hasn't been told about.

## Fun

Train A turns a four-click quiz into five decisions with a third, plausible middle option, and an answer straight after each one. That is a real gain for F2 and O2, provided the half-shut options stay credible. B1 is the risk: if "tonight" reads as a trick, the learner learns to second-guess IT rather than think. The tally is text, but it reappears in the debrief, which makes the choices feel kept. Train B is the best part. One question, four answers, and the PC, Darren and Anjali all change. That is a visible consequence in the world, as long as M8 is fixed so the visible result tells one story. Train C gives the episode its attacker seat. As written it has one hidden trap (M5) and its one thinking moment can't fire (M6), so it would add more reading than deciding until those are fixed. The plan says nothing about replay pull. A one-line "Try the afternoon again" on the debrief after a mixed count would cost little and might move F6.

## Rubric grade of the predicted score

Graham persona, plan as written (A+B), then A+B+C after the fixes above.

| Item | A+B as written | A+B+C fixed | Reason |
|---|---|---|---|
| F1 Early hook | 2 | 2 | Brief and first beat unchanged; the first reveal lands at about a minute |
| F2 Thinking | 2 | 3 | Half-shut options make you think, but B1 makes beat 1 feel like a trick; C's backup moment works only after M6 |
| F3 Choices matter | 3 | 3 | Marks, montage, tally, and Darren's answer changes the PC and two people's lines |
| F4 Characters react | 2 | 2 | Darren asks and answers back; Anjali cites it; nobody yet reacts to the afternoon itself |
| F5 Pace | 2 | 2 | About 14 min with A+B (just under the band), about 18 with C |
| F6 Replay | 1 | 1 | Nothing invites a second run |
| O1 Attacker's seat | 1 | 2 | No attacker action without C; C is one move, short |
| O2 Why it works | 2 | 3 | Mechanism lines ("a real supplier's name is the easiest thing to borrow"); C adds the deadline and "You used" |
| O3 Transfer | 3 | 3 | Monday card and habit unchanged; Darren's beat is a fresh case |
| O4 Tone | 2 | 2 | Softer montage, Leo not blamed; M7's line blames the learner wrongly |
| A1 Accuracy | 2 | 3 | B1 and M3 would be challenged by a practitioner; 3 once fixed |
| A2 Safe detail | 3 | 3 | Pattern level only; patch-notice line stays general |
| P1 Applies it | 2 | 3 | Darren is a new situation with an outcome in the room; 3 once the outcome is consistent (M8) and tonight is settled (B1) |
| Total | 27 | 32 | |

The plan's own 27 for A+B is a fair count, but as written A1 sits at 2, which fails the release gate (A1 at 3). With B1 and M3 fixed, A+B reaches about 28 and passes. The plan's A+B+C estimate of 30 is reachable, and more, only once M4 to M6 are fixed. As written C scores about 29 with A1 still at 2.

## Verdict

Not ready to build. One blocker (B1) and eight majors. B1, M1, M2, M3, M7 and M8 need to be in a v3 before trains A and B start. M4, M5, M6 and m12 can wait for the owner's crew pick but must be in the C plan. The engine approach (derive marks from the kept recap, launch-param marks, retire-in-place on the ledger) is sound and needs no change.
