# ca19 attacker stage and stage 2 rebuild: PLAN

Status: plan only, nothing built. Branch `design/ca19-attacker`, worktree `b-ca-ca19d`, from main 9417edd9f8. Author: opus55 design agent for CA0, 4 Dec 2026.
Input: blind persona playtest p_ca19 (Graham, 24/39, `b-ca-readiness/tmp/handover/ca0/readiness/p_ca19/REPORT.md`), rubric `tmp/handover/ac0/CA_FUN_USP_RUBRIC.md`.

## 1. What changes, in one table

| # | Stage (learner sees) | Now | After | Mins (human) |
|---|---|---|---|---|
| 1 | Anjali + brief | same | brief copy updated for the new stages | 1.5 |
| 2 | Your afternoon (`mistake`) | 4 binary, unscored, no feedback, safe answer obvious | 5 beats x 3 plausible options, a mark and a one-line "what that does" after each, tally "Doors shut: n of 5" | 4 |
| 3 | Where it led (`flip` montage) | 4 cards | 5 cards, softer wording | 1.5 |
| 4 | **Their side (`play`, new)** | none | learner is the ransomware crew on Leo Brennan's laptop: look round, one move, summary in attacker terms, plus lines about the learner's own laptop from their stage-2 picks | 4.5 |
| 5 | Desk inbox (`defend`) | 6 messages | same 6; tick-list wording no longer states the verdict; badge copy fixed | 4.5 |
| 6 | Look up (step-away) | Niamh bark, Darren one-liner, nobody asks | Niamh bark unchanged; **Darren asks whether his restart can wait till Monday**, the learner answers, the PC and Anjali show the outcome | 1.5 |
| 7 | Debrief | generic "habit to keep" | afternoon tally line, ca19 habit text, shorter attacker card | 1.5 |

Total about 17 to 19 min for a human (Graham's 8 to 11 min plus about 8). Stage order `brief, mistake, flip, play, defend, debrief` is ca16's `PLAY_AFTER_FLIP_ORDER` (`scripts/validate_social/awareness.rb:47`), so no stage-order change.

## 2. Stage 2: "Your afternoon" (scored, non-obvious, with feedback)

### 2.1 Engine: sandbox reveal mode (E1)
Opt-in `mistake.reveal: "perBeat"`. Without it the sandbox behaves exactly as today (ca15, ca16, ca20 untouched).
- Option shape gains `mark: "shut" | "partly" | "open"` and `why: string` (one sentence, the mechanism, not the story).
- `consequence-sandbox.js`: after Confirm, the card swaps to a feedback panel: the picked label, a mark chip ("Door shut" / "Half shut" / "Left open", text plus a 2px-bordered chip in the pixel-art UI rules, no colour-only meaning), the `why`, then Next. Last beat shows the tally ("Doors shut: {n} of {total}", partly counts 0.5, shown as "3½") before "See where they led".
- `episode-model.js`: `mistakeBeats` keeps `mark`/`why`; new pure `sandboxTally(episode, choices) -> { shut, partly, open, total, score }`, computed from the saved `mistakeChoices`. **Nothing new is persisted** (player-state delta rule): the tally is derived on render.
- `debrief-view.js`: a line above "Choices worth a second look": "Your afternoon: {score} of {total} doors shut." (string key `sandboxTallyLine`). The recap list already shows the safer move for unsafe picks; partly picks show too (they are `safe:false`).
- The tally is **not** folded into the inbox percentage (bands, `kit_caught`, Hacktivity results keep keying on `_defend_percent`). See owner question 2.
- Validator (`awareness.rb` mistake_checks): `reveal` must be `"perBeat"` if present; with it, every option needs `mark` and non-blank `why`; the `safe:true` option must be `shut`; no unsafe option may be `shut`; at least one beat must carry a `partly` option (else the reveal teaches nothing new). `scored` stays `false` (the lint keeps meaning "not in the inbox score").
- Copy for `strings.sandbox.intro`: "Five ordinary calls from Thursday afternoon. Each one shows what it does as you go, and the tally comes back in the debrief. Choose what you would really do."

### 2.2 The beats (full_only.json `mistake`; `flipBeat` stays `restart_prompt`)
Option order is shuffled per beat by authoring so the safe one is never always first or last. Labels kept for trailer take t03: "Remind me tomorrow", "Leave it on the desktop".

**B1 restart_prompt** - "16:40, your Quayholt laptop: 'Updates are ready. Restart to finish installing them. Postponed 3 times.' You're halfway through a claim."
- `postpone_again` "Remind me tomorrow" - open - "Postponing leaves last month's fix downloaded but not working; the hole it closes stays open."
- `close_lid` "Close the lid at five; it'll install overnight" - open - "Closing the lid puts the laptop to sleep. The update only finishes on a restart, so the hole stays open all night."
- `restart_or_schedule` (safe, approved) "Save the claim, then restart now, or set a restart for tonight and leave it plugged in and switched on" - shut - "Either way the fix finishes today. A scheduled restart only works if the laptop is on."

**B2 fake_update (new)** - "Checking the Fernside supplier portal, a banner appears: 'Your browser is out of date. Download the update now.'"
- `download_it` "Download it and run it; updates are good" - open - "A web page offering an update is never the real thing. Real updates come from your device or from IT."
- `download_hold` "Download it, but don't run it till IT have looked" - partly - "Better than running it, but the file is now on your laptop, one double-click from running. Close the page and tell IT instead."
- `close_tell` (safe) "Close the page and tell the service desk; your updates come from IT" - shut - "Your browser is updated by IT and by itself, never by a banner on a website."

**B3 enable_content** - "A credit note from Fernside Catering, a supplier you do deal with, opens blurred behind a yellow bar: 'Enable content to view.'"
- `enable_it` "Click Enable content; Fernside is a real supplier" - open - "Enable content lets a program inside the file run as you. A real supplier's name is the easiest thing to borrow."
- `reply_ask` "Reply to the email and ask Fernside if it's genuine" - partly - "You didn't enable it, good. But a reply goes to whoever sent it, and if that's not Fernside, they'll say yes. Check on the number you already hold."
- `report_dont_enable` (safe) "Leave it shut and report it; ring Fernside on the number you already have if you need the credit note" - shut - "Nothing ran, and IT can block the same file for everyone else."

**B4 security_alert** - "Quayholt Protect pops up: 'Threat blocked: viewer_helper tried to run. Action needed.' Third time this hour; the laptop feels slow."
- `allow_it` "Click Allow so it stops" - open - "Allow tells Protect to leave that file alone. Whatever it was now runs without being stopped."
- `scan_continue` "Run a full scan and carry on if it comes back clean" - partly - "A scan is fine, but a blocked file means something reached your laptop. If nobody tells the service desk, the colleague next to you gets the same file."
- `keep_on_report` (safe) "Leave it blocked and tell the service desk what it found" - shut - "Protect keeps working and IT can find where it came from."

**B5 save_location** - "The claims spreadsheet you've worked on all week is on your desktop. It's needed on Monday."
- `usb_copy` "Copy it to a USB stick as well, as a backup" - partly - "A copy, but not a safe one: a stick left plugged in gets locked along with the laptop, one in a bag gets lost, and IT can't restore either."
- `leave_on_desktop` "Leave it on the desktop" - open - "The desktop isn't backed up. If the laptop is locked or lost, so is the file."
- `move_to_drive` (safe) "Move it to the team drive" - shut - "The team drive is backed up every night to a copy kept out of reach."

### 2.3 Montage (`strings.flipMontageByChoice`, 15 lines; the validator requires a line for every option)
Keep the 8 existing lines, softened (finding 6): "ransomware swept the floor" -> "ransomware reached the floor"; "a weekend of rebuilds" unchanged; "gone for good" not used. New lines (draft, plain sentences, no "Your choice" prefix):
- restart_prompt.close_lid: "The lid went down at five and the fix waited for a restart that never came. At a quarter to four next day it was one of the laptops the ransomware locked."
- fake_update.download_it: "The 'update' was a program that gave someone outside a way in. It sat quietly on your laptop until it was used."
- fake_update.download_hold: "The file sat in Downloads. On Friday, tidying up, you double-clicked it by mistake. IT found it on Monday."
- fake_update.close_tell: "The version where you ran it: someone outside gets a way in. Telling the desk got the page blocked for the floor."
- enable_content.reply_ask: "The reply came back within a minute: 'Yes, it's ours, please enable to view.' It wasn't Fernside who answered."
- security_alert.scan_continue: "The scan came back clean, because Protect had already blocked the file. The service desk never heard, and the same file reached two more desks."
- save_location.usb_copy: "The stick was still in the laptop when it was locked, so the copy was locked too. The team drive had nothing; the team rebuilt it."

## 3. Stage 4: "Their side" (new attacker stage)

### 3.1 Choice of scene
Reuse `shared-desk` look mode (ca17's `play` scene, `public/break_escape/js/minigames/shared-desk/`): click round a desktop, each click says what it gets the outsider and may add a "way in" to the tracker, then ONE send or log off. It fits malware: the attacker sees what ordinary choices left open, and the biggest-looking prize (the team drive) is the one that fails, because of backups. Distinct from ca17 by framing (a ransomware crew choosing what to lock, against a restart deadline) and by the own-afternoon lines (E2). See owner question 1 on reuse.

### 3.2 Engine: own-afternoon lines (E2, small)
`params.yours: { <mistakeBeatId>: { unsafe: string, safe: string } }`. The scene already receives `unsafeBeats` (`episode-runner-minigame.js:1423`) and ignores it. `shared-desk-model.js` gains pure `yoursLines(cfg, unsafeBeats)` (beat order; `null` unsafeBeats shows nothing); the scene draws them under the summary under a heading `yoursHeading` ("Your own laptop this afternoon"). Validator (`shared_desk_look_checks`): `yours` keys must be mistake beat ids, both strings non-blank. Partly picks count as unsafe (they are `safe:false`), which matches the lines below.

### 3.3 Content (full_only.json `play`)
```
"play": { "scene": "shared-desk", "landedGlobal": "e19_crew_landed", "params": { ... } }
```
`landedGlobal` must be declared in `globalVariables` (false). `stepLabels.play` "Their side". `strings.stages.play`: heading "Their side", text "That's what it looked like from the desk. Now take the other seat. You run a crew that locks companies' files and asks to be paid. Your program is already on one Quayholt laptop.", button "Take their seat".

- heading "Leo Brennan's laptop, 15:05"
- intro "Your program came in on a credit note Leo enabled at 14:41. Leo isn't careless: he had a claims deadline and the pop-ups wouldn't stop. His laptop restarts tonight and finishes last month's fix, which closes your way back in. Look round, then make one move."
- layers: `access` "Leo's access", `missedfix` "A fix not finished", `allowed` "A file allowed past Protect", `macro` "Enabled content", `desktop` "A file on the desktop", `saved` "Saved passwords"
- items:
  - `acct` user, taskbar, finds access: "Signed in: Leo Brennan, Claims" / "Your program runs as Leo. Whatever he can open, you can: his mail, his files, the Claims team drive."
  - `updates` app, taskbar, finds missedfix: "Updates: restart pending (postponed 5 times)" / "Last month's fix is downloaded but not finished. The public notice for it said which hole it closes, so you knew what to look for."
  - `shield` shield, taskbar, finds allowed: "Quayholt Protect: 1 file allowed" / "Protect blocked your helper twice. The third time Leo clicked Allow, so it leaves your helper alone now."
  - `doc` file, finds macro: "Credit_note_FC2291" / "Your way in. Nothing to read in it until someone enables content."
  - `sheet` file, send, finds desktop: "Claims_Q3_working" / "Three weeks of Leo's work, on the desktop. The desktop isn't backed up."
  - `drive` dir, send, finds access: "Claims team drive" / "Leo can reach it, so you can. It would hurt. It is also copied every night somewhere your program can't reach."
  - `browser` web, send, finds saved: "Browser: 14 saved passwords" / "Copied out, these keep working after the laptop is wiped and rebuilt."
  - `floor` dir, send, finds missedfix: "Other laptops on this network" / "Six laptops. Four finished last month's fix and restarted, so that hole is shut on them. Two are still waiting to restart, like Leo's."
- prizes:
  - drive, lands false: "You locked the Claims team drive. By Monday Quayholt had it back from the nightly copy you couldn't reach, and nobody paid. You used: Leo's access."
  - sheet, lands true: "You locked Claims_Q3_working. There was no other copy. Quayholt didn't pay; Leo's team rebuilt three weeks of work by hand. You used: enabled content, a fix not finished, a file on the desktop."
  - browser, lands true: "You copied 14 saved passwords. Rebuilding the laptop doesn't change them; days later one signs in from somewhere Leo has never been. You used: a file allowed past Protect, Leo's access."
  - floor, lands true: "You reached the two laptops still waiting to restart and locked them at a quarter to four. The four that had restarted held. You used: a fix not finished."
- leave: "Log off with nothing" / "You left. Leo restarts tonight and the fix closes the hole you came in by."
- summaryLast: "Every door you used was opened by an ordinary choice on a busy afternoon, not by anything clever."
- summaryFooter: "Real crews copy what they can first and lock as much as they can reach, often days after getting in. One move is this game's limit."
- yours (E2):
  - restart_prompt: unsafe "You put your restart off too, so your laptop was on the same list as Leo's." / safe "You restarted, so your laptop wasn't on that list."
  - enable_content: unsafe "You didn't open the door the way Leo did, or not fully: the credit note was still a way in." / safe "You left the credit note shut, so there was nothing running on yours."
  - security_alert: unsafe "Your Protect warning went unreported, so nobody blocked the file for the rest of the floor." / safe "You told the service desk, so the file was blocked for everyone."
  - save_location: unsafe "Your spreadsheet had no copy IT could restore." / safe "Your spreadsheet was on the team drive, so it would have come back by Monday."
  (fake_update: no `yours` line; four lines is enough on the summary.)

## 4. Inbox, step-away and debrief fixes (minors)

1. **Tick list gives the answer (finding 4).** `flagChips` in `e19/defend.json` and the full erb describe what is on screen, not the verdict: app_consent_grab "An app asking to read your mail or files"; macro_enable_content "A document that needs content enabled to show anything"; disable_security_software "A request to allow or override something the security software blocked"; ransomware_note "A message saying files are locked and payment is wanted". The genuine Quayholt Files consent item now also matches a chip-shaped feature, so ticking without thinking costs points there.
2. **Verify counted as a report (finding 7).** `labels.teamBadge` "Problems reported or checked: {n}"; the debrief already says "3 reported, 1 checked by another route".
3. **"Someone may ask you something" was false (finding 3); P1 restart practice (finding 8).** Office kit set piece `ca19_isolated_beside_running` in `office_kits/quayholt_insurance.json` gains a Darren ask on the `ca05_signin_prompt` pattern (step_away_defaults, reply window, re-arm on `game_loaded`):
   - globals: `kit_ca19_asked` false, `kit_ca19_restart_choice` "" (values `now`, `tonight`, `monday`, `silent`).
   - Darren's existing bark mapping (index kept) is retired in place, condition `false && ...`, so mapping indexes do not move (memory: append event mappings; load-bearing oddities). The new ask mapping and its re-arm mappings are **appended last**. Run `tools/check_mapping_index_drift.rb main`; update `office_kits/ledger/ca19_malware_and_updates.json`.
   - timer `kit_ca19_t_done` becomes ask-based (`_t_done` plus `_t_done_out` backstop from `step_away_defaults`).
   - `kit_ca19_running` gets `observationVariants`: `now`/`tonight` "Restarting: installing updates. Darren's gone for a coffee." / "Restart set for 23:00. Left switched on, with a note on the keyboard." ; `monday`/`silent` "Darren's workstation, still running. 'Restart pending' in the corner." Text only unless the owner wants a sprite (question 4).
   - `stepAway` string: "Look up from the kiosk. Darren has a question for you. It takes a minute, and your place is saved."
4. **NPC praise for unseen events (finding 3).** Rewrite only the `ca19` knots in `scenarios/_office_kit/ink/niamh_doherty_ambient.ink` and `darren_price_ambient.ink`, so they cite only what the learner saw (Leo's locked screen in the inbox, Niamh's isolated PC, Darren's restart).
5. **Generic habit (finding 5).** `social.awareness.ruleOfThumb.text` (both shells): "When your computer asks to restart for updates, save and restart that day, or set a time tonight and leave it on. If a file, a pop-up or a web page wants you to enable, allow or download something you didn't ask for, leave it shut and tell the service desk. Keep work where it's backed up." Check that `gen_e8_e17_shells.py` copies `ruleOfThumb` from the fragment; if it writes a default, add the e19 override to its e19 entry (`gen_e8_e17_shells.py:822`).
6. **Attacker card.** The 4th `conceptPanel` card drops its two attacker paragraphs (the stage now shows them) and keeps one sentence: "Each door the crew used was an ordinary choice: a restart put off, content enabled, a block allowed, a file left on the desktop." The conceptPanel must stay identical in `e19/full_only.json` and `e19/defend.json`.
7. **Brief.** `strings.brief` and `scenario_brief`: "...First you make the afternoon's everyday calls, and see what each one does. Then where they led, then the other side: the crew who was waiting for those choices. Then the desk inbox, which is scored."
8. Not changed: the ransomware heads-up in the brief (a content note, kept), Finish then two end cards (already logged elsewhere).

## 5. Voiced lines (need npc-dialog-review, then TTS)
All lines below are spoken (ink or bark). Kiosk, scene and montage text are not voiced.

Darren (Orus), ask knot `ca19_restart` in `darren_price_ambient.ink` (bark `targetKnot`, like `ca05_prompt`):
- "Mine wants to restart again. I've got the quarterly claims open. Can it wait till Monday?"
- choice `now` "Save the claims and restart now. Ten minutes, grab a coffee." -> "Fair enough. Saving now. Coffee it is."
- choice `tonight` "Set it to restart tonight and leave it switched on." -> "Tonight, then. I'll leave it on."
- choice `monday` "Monday's fine, it's only an update." -> "Champion. Monday it is." #delivery: relieved
- `[Say nothing]` (silent, no line)
Darren `ca19` ambient knot (after the beat):
- now/tonight: "Restart's sorted. Funny how ten minutes feels like forever till you see what happened to Niamh's."
- monday/silent: "Still says restart pending. I'll get to it."
Niamh (Leda) `ca19` knot:
- key caught: "You flagged Leo's screen, didn't you? IT checked every laptop that missed the fix after that. Mine was one, hence the pen and paper."
- not caught: "IT pulled mine because it missed last month's fix. Pen and paper till they rebuild it."
Anjali (Kore) `anjali_rao.ink`, after step-away (replaces the generic post-defend line, kept under `kit_defend_done && not kit_ca19_host_said`):
- restart now/tonight: "You got Darren to restart. That's the hole closed on one more machine, and it's the same move the crew was counting on nobody making."
- monday/silent: "Darren's still waiting on his restart. That gap is exactly what the crew looks for, so I'll have a word."
- then the existing closing line, kept: "Restart when the machine asks, and report anything odd straight away. That's what keeps one bad click from becoming everyone's week."
Niamh's step-away bark ("IT have taken mine offline...") is unchanged (trailer take t07). About 12 new voiced lines; run `npc-dialog-review` on these only, then voice (TTS accepted without asking, from 22 Nov).

## 6. Files

Engine (E1, E2):
- `public/break_escape/js/minigames/episode-runner/consequence-sandbox.js`, `episode-model.js` (`mistakeBeats`, `sandboxTally`), `debrief-view.js`, `episode-runner-minigame.js` (pass tally to the debrief)
- `public/break_escape/js/minigames/shared-desk/shared-desk-model.js`, `shared-desk-minigame.js`
- CSS for the mark chip in the sandbox stylesheet (2px border, pixel font)
- `scripts/validate_social/awareness.rb` (mistake reveal rules, `yours` rule); schema for the new keys (`BreakEscape::ScenarioSchema`, the socialAwarenessEpisode mistake option and play params)
Content:
- `planning_notes/phishing_and_social_engineering/awareness/e19/full_only.json` (mistake, montage, play, stepLabels, stages, strings.sandbox, strings.stages.play, conceptPanel)
- `.../e19/defend.json` (flagChips, teamBadge, conceptPanel, ruleOfThumb if the generator reads it)
- `scenarios/ca19_malware_and_updates/scenario.json.erb` (hand-wired from the above; `stages` gains `play`; new globals `e19_crew_landed`, `kit_ca19_asked`, `kit_ca19_restart_choice`)
- `scenarios/ca19_malware_and_updates_defend/scenario.json.erb` (regenerated by `gen_e8_e17_shells.py`)
- `scenarios/ca19_malware_and_updates/ink/anjali_rao.ink` and `.json`
- `scenarios/_office_kit/ink/darren_price_ambient.ink`, `niamh_doherty_ambient.ink` and `.json`
- `planning_notes/.../office_kits/quayholt_insurance.json`, `office_kits/ledger/ca19_malware_and_updates.json`
- both `dungeon_graph.*` for ca19 (commit own graphs only)
- `docs/video/takes_ca19.md` note (see question 3)

## 7. Tests
- Node (`bin/test-js`): `test/js/social-episode-sandbox.test.mjs` (reveal panel after Confirm, chip text, tally on the last beat, default mode unchanged, Esc mid-reveal keeps the stage); new episode-model tally cases; debrief tally line present only with reveal; `test/js/social-shared-desk.test.mjs` (`yoursLines` for null, [], all-unsafe, mixed); `test/js/social-play-stage.test.mjs` (ca19 launches shared-desk with unsafeBeats); `test/js/validator-social-shared-desk.test.mjs` and a new validator case file for reveal rules (missing `why`, safe not `shut`, unsafe `shut`, no `partly`). New static imports get added to each harness copy list.
- Python: `test_office_kit.py`, `test_kit_ledger.py`, `test_office_kit_caught_verdicts.py` for the ca19 set piece; the generator/parity test for the defend twin.
- Validator on both shells; ink compile; `tools/check_mapping_index_drift.rb main`; `bin/rubocop` on `awareness.rb`.
- Live proof (keyless server, `window.__test`, throttleFps(20)): play all stages twice (all-unsafe and all-safe), screenshot the reveal panel, the shared-desk summary with `yours` lines, the Darren ask with each answer, the debrief tally; reload mid-ask (re-arm). One session at a time, closed after.
- Then a blind persona replay (Graham, Sonnet) scored on the rubric with time per stage.

## 8. Build size
Medium. Engine about 250 to 350 JS lines and 60 to 90 Ruby lines, tests about 300 lines; content about 15 option labels and whys, 7 new montage lines, the play block (about 120 JSON lines), the kit ask (about 150 JSON lines), 12 voiced lines. Suggested split: one Sonnet engine agent (E1+E2+validator+tests), one opus48 content agent (beats, play block, voiced lines; SE/awareness content routes to opus48 under the safeguard memory), then npc-dialog-review, TTS, Opus review rounds per the usual loop.

## 9. Self-review

### Pass 1 (rubric walk)
- F2: thinking moments are now the `partly` options (B2, B3, B4, B5), the team-drive trap in Their side, and the consent pair in the inbox. Risk: partly options read as "trick questions". Fix applied: each `why` credits the good half first ("You didn't enable it, good").
- F3: picks change the mark, the montage line, the `yours` lines and the debrief recap; Darren's answer changes his PC, his line and Anjali's. Two runs would differ visibly.
- O1/O2: the learner performs reconnaissance (taskbar, updates, Protect, files) and one attacker move, and each summary names what it used. "Why now" is the restart deadline; "why Leo" is the deadline and pop-ups, a process weakness. O4 check: Leo is framed as busy, not careless (intro sentence).
- A1: closing the lid puts the laptop to sleep and does not install the update; a USB stick plugged in during encryption is at risk; saved browser passwords survive a rebuild; offline nightly backups defeat a single-drive lock; "a web page offering an update is never genuine" matches the existing concept card. The vendor notice is described at pattern level only (A2).
- Issue found: the shared-desk look validator needs at least one non-landing prize (the drive) and one landing; met.

### Pass 2 (risks and pace)
- Length: 5 beats with reveal adds clicks (Graham already disliked four clicks per inbox item). Mitigation: Next on the reveal panel is the only extra click, and the `why` lines are one sentence. Predicted 17 to 19 min; if a timed run passes 20, drop B2 (fake_update) first: it overlaps ca10.
- Reveal vs montage overlap: `why` is mechanism, the montage is story; the reviewer should check that no montage line repeats its `why`.
- Overlap with ca17 (same scene, close in course order, topic touches the same habits). Mitigated by framing and `yours` lines; owner question 1.
- Trailer: changing B1's option count and adding a reveal panel break take t03 timings; Darren's bark is muted in t07 anyway. Owner question 3.
- Event mappings: retire-in-place plus append-last keeps saved games safe.
- Learner copy grep before hash: no "Break Escape", "red team", "exercise", "fictional firm". **Note:** the live scopeNote box reads "Authorised exercise at Quayholt Insurance, a fictional company" (takes_ca19.md, t02). That text is engine or scope copy outside this plan; flag it to CA0 as a banned-phrase hit to fix separately.

### Predicted score (Graham persona, same rubric)
| Item | Before | After | Why |
|---|---|---|---|
| F1 | 2 | 2 | Hook unchanged in the first 2 minutes; the first reveal lands earlier (about minute 2) |
| F2 | 2 | 3 | Four partly options plus the team-drive trap give several thinking moments that end in success |
| F3 | 2 | 3 | Choices visibly change four outputs, and Darren's answer changes the room |
| F4 | 1 | 2 | Darren asks and reacts; Niamh and Anjali cite things the learner saw |
| F5 | 1 | 2 | 17 to 19 min predicted; 3 needs "it flew by" |
| F6 | 1 | 2 | "Go again" isn't built in, but a second desk move and the tally invite a replay |
| O1 | 1 | 3 | Performs recon and a move as the crew |
| O2 | 1 | 3 | Restart deadline, missed fix, backups and "used / didn't need" lines |
| O3 | 3 | 3 | Unchanged, plus the habit text |
| O4 | 2 | 2 to 3 | Softer montage; Leo not blamed |
| A1 | 3 | 3 | Claims checked above |
| A2 | 3 | 3 | Pattern level only |
| P1 | 2 | 3 | New situation (Darren) applied unprompted, with the outcome shown |
| Total | 24 | **33** (range 31 to 34) | |

## 10. Open questions for the owner
1. Reusing ca17's shared-desk scene for ca19's attacker seat (recommended, small engine change) or generalising ca08's takeover-clock into a "the hour before the restart" scene (more distinct, roughly double the engine work)?
2. Keep the afternoon tally separate from the scored inbox percentage (recommended), or fold it into the episode score and bands?
3. The ca19 trailer has scripted takes and r2 VO (29 Nov). Re-script takes t03 and t07 after the rebuild, or hold the trailer until then?
4. Darren's restart: text-only PC state (recommended), or one new PixelLab object sprite `pc1_updating`?
