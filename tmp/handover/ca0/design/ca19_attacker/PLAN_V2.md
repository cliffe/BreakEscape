# ca19 rebuild: scored afternoon, Darren's restart, and the crew's seat (PLAN v2)

Status: plan only, nothing built. Branch `design/ca19-attacker`, worktree `b-ca-ca19d`, from main 9417edd9f8. Author: opus55 design agent for CA0, 4 Dec 2026. This plan stands alone; a builder needs nothing else from this folder.

Inputs: blind persona playtest p_ca19 (Graham, 24 of 39, `.claude/worktrees/b-ca-readiness/tmp/handover/ca0/readiness/p_ca19/REPORT.md`), the CA rubric (`tmp/handover/ac0/CA_FUN_USP_RUBRIC.md`), and owner decisions of 4 Dec (`DECISIONS.md` here).

Paths below are relative to the repo root. `AW` = `planning_notes/phishing_and_social_engineering/awareness`. `ER` = `public/break_escape/js/minigames/episode-runner`. `SD` = `public/break_escape/js/minigames/shared-desk`.

---

## 0. Fixed decisions

- The afternoon tally is shown on its own. It is never folded into the inbox percentage, bands, `kit_caught` or Hacktivity results, which keep keying on the defend score.
- The tally is worked out from state that already survives the flip. No new saved key, no new field in a saved shape. It is tested across a reload after the flip.
- Darren's restart outcome is PC text plus existing sprites (`pc1_locked`, `pc1_locked_note`). No PixelLab.
- The course-wide "habit to keep" line (`awareness_deploy.py`, aw4) stays identical in every shell. No ca19-only habit text.
- The crew stage (learner takes the attacker's seat) is the owner's pick: the ca17 shared-desk scene by default, ca08's takeover clock as the alternative. It is its own build train (train C). Trains A and B land without it.
- Trailer takes t03 (the choices stage) and t07 (the step-away) are re-shot after the rebuild; VID2 is told when each train lands.
- Learner copy never contains "Break Escape", "red team", "exercise", "authorised exercise" or "fictional firm". Every train greps its learner copy for these before sending a hash.

## 1. What the learner gets

| # | Stage (learner sees) | Now | After | Train | Human mins |
|---|---|---|---|---|---|
| 1 | Anjali + brief | same | brief names the new shape | A (C adds one clause) | 1.5 |
| 2 | Your afternoon (`mistake`) | 4 beats x 2 options, no feedback, safe answer obvious | 5 beats x 3 options, a mark and one-line reason after each, a count at the end | A | 4 |
| 3 | Where it led (`flip` montage) | 4 cards, heavy wording | 5 cards, softened, one line per option | A | 1.5 |
| 4 | Their side (`play`, new) | none | learner is the crew on Leo Brennan's laptop: look round, one move, a summary of what the move used, lines about the learner's own laptop | C | 4 |
| 5 | Desk inbox (`defend`) | 6 messages | same 6; tick-list chips describe, don't judge; badge copy fixed | A | 4.5 |
| 6 | Look up (step-away) | Niamh bark, Darren one-liner, nobody asks | Niamh bark unchanged; Darren asks whether his restart can wait till Monday; his PC and Anjali show the outcome | B | 1.5 |
| 7 | Debrief | no afternoon summary; attacker card overstates | afternoon count line; card 4 trimmed and corrected | A | 1.5 |

Stage order with train C: `brief, mistake, flip, play, defend, debrief`. That is the existing `PLAY_AFTER_FLIP_ORDER` (`scripts/validate_social/awareness.rb:47`), so no stage-order engine work. Without C the order stays `brief, mistake, flip, defend, debrief`.

Time: about 14 to 15 minutes for a human with A and B, about 18 with C. Graham's run was 8 to 11.

## 2. One timeline (every clock time in learner copy)

All copy must agree with this table. A reviewer checks each new or edited line against it.

| Time (Thursday) | Event | Where the learner sees it |
|---|---|---|
| 13:10 | Leo enables content on the fake Fernside credit note; the crew's program starts on his laptop | crew stage intro (C) |
| 13:20, 13:24 | first two inbox items | inbox (unchanged) |
| 13:30 | the crew looks round Leo's laptop and picks one move | crew stage heading (C) |
| 14:00 | the crew's program locks Leo's laptop (already set; happens whatever move is picked) | crew stage intro and the "take nothing more" summary (C) |
| 14:05 | Leo emails: "Help, my screen's locked" | inbox (unchanged) |
| 14:40, 15:10 | further inbox items | inbox (unchanged) |
| mid-afternoon, no clock | the learner's own restart prompt and the other four calls | afternoon beats (A) |
| 15:30 | IT's genuine notice: restart within a day, forced at 19:00 after three days | inbox (unchanged) |
| 15:45 ("a quarter to four") | ransomware reaches the laptops still waiting to restart | montage (A), floor move summary (C), `yours` restart line (C) |
| after the inbox, no clock | Darren asks about his restart; Niamh is on pen and paper | step-away (B) |
| tonight | restarts finish last month's fix and shut the hole to the other laptops; they do not remove a program already running | crew stage intro and "take nothing more" summary (C), Darren's `tonight` answer (B) |
| Friday / Monday | IT clean-up; team drive restored from the night before | montage (A), crew summaries (C) |

Two strands, kept apart on purpose. The montage is the strand of the learner's own choices, told as a flash-forward. The room after the inbox is the strand where IT acted on Leo's 14:05 report and pulled unfinished laptops (Niamh's) off the network. No line in the room mentions 15:45.

Because the spread happens at 15:45, a restart set for tonight is too late for it. So in the afternoon stage "restart now" is the only fully safe restart answer and "set it for tonight" is half shut. That still matches the course's concept card ("install it and restart the same day"): the reason line credits tonight as the fallback when now isn't possible.

## 3. Train A: the afternoon, the montage, inbox and debrief fixes

### 3.1 Engine: per-beat reveal in the sandbox

Opt-in `mistake.reveal: "perBeat"`. Without it the sandbox behaves exactly as today (ca15, ca16, ca20 untouched, and the header contract in `ER/consequence-sandbox.js:15-16`, "never marks a choice right or wrong", still holds for them; the header gains one sentence naming the opt-in).

Option shape gains `mark: "shut" | "partly" | "open"` and `why` (one sentence or two: the mechanism, not the story).

`ER/consequence-sandbox.js`:
- With reveal on, the button under the options reads "Check" (`strings.sandbox.check`). Pressing it locks the beat and swaps the option list for a feedback panel: the picked label, a mark chip, the `why`, then "Next choice" (or on the last beat the count and "See where they led").
- Chip text: "Door shut", "Half shut", "Left open" (`strings.sandbox.markShut` / `markPartly` / `markOpen`). The meaning is in the text; any colour is extra. Chip CSS: 2px border, pixel font, no radius (pixel-art UI rule).
- Last-beat count: "Your afternoon: {shut} shut, {partly} half shut, {open} left open." (`strings.sandbox.tally`). No fractions, no percentage.
- Closing mid-stage keeps today's behaviour: choices are held in memory, so a reopen starts again at beat 1. With reveal on, a learner can therefore redo the stage for a better count. That is accepted: the count is not scored, and a second go is still practice. The intro copy does not advertise it. A test pins the behaviour.

`ER/episode-model.js`:
- `mistakeBeats` keeps `mark` and `why` on each option (default `mark`: `shut` when `safe`, else `open`).
- New pure `sandboxMarksOf(episode, state)`: returns `{ <beatId>: "open" | "partly" }` for unsafe picks, or `null` when unknown. It reads only `state.sandbox` (the recap list that `completeStage` keeps past the flip; `mistakeChoices` is deleted at the flip, `episode-model.js:746-749`). Each recap entry carries `beat` and `chosen` (the option label); the mark is the mark of the option on that beat whose label equals `chosen`. If any entry lacks `beat` (a save from before beat ids existed) or no label matches, it returns `null`. No `sandbox` key means every pick was safe: `{}`.
- New pure `sandboxTallyOf(episode, state)`: from `sandboxMarksOf`; total = `mistakeBeats(episode).length`; beats absent from the map are `shut`. Returns `{ shut, partly, open, total }` or `null` (when marks are `null`, or the episode has no reveal).
- Nothing new is written to state. The recap entry shape is unchanged.

`ER/episode-runner-minigame.js`: pass `sandboxTally: sandboxTallyOf(this.episode, this._readState())` into the debrief render props, next to `sandboxRecap` (around :1297).

`ER/debrief-view.js`: when `sandboxTally` is non-null, one line above the "Choices worth a second look" recap: `strings.sandboxTallyLine`, default "Your afternoon: {shut} shut, {partly} half shut, {open} left open." Shown with textContent. Partly picks already appear in the recap (they are `safe: false`), with the safer move.

Validator (`scripts/validate_social/awareness.rb`, `mistake_checks` at :1378):
- `reveal`, if present, must be `"perBeat"`.
- With reveal: every option has `mark` and a non-blank `why`; the `safe: true` option is `shut`; no unsafe option is `shut`; at least one beat has a `partly` option; option labels are unique within a beat (the recap match uses the label).
- With reveal: a warning when the safe option has the longest label in more than half the beats.
- `scored` stays `false` (it still means "not in the inbox score").

Schema (`scripts/scenario-schema.json`): the mistake block and its options are `additionalProperties: false` (around :4409-4448). Add `reveal` (enum `perBeat`) to the mistake block, and `mark` (enum) and `why` (string) to options. Add `sandboxTallyLine` to the strings properties (next to `sandboxRecapHeading`, :4203).

Parity: `sandboxTallyLine` is a full-erb-only string. Add it to `STRINGS_ERB_ONLY_OK` in `test/js/social-awareness-fragment-erb-parity.test.mjs:87`. (`sandbox`, `flipMontageByChoice` and `conceptPanel` are already on that list.)

### 3.2 Content: the five beats

In `AW/e19/full_only.json` `mistake`, hand-wired into `scenarios/ca19_malware_and_updates/scenario.json.erb`. `reveal: "perBeat"`, `flipBeat: "restart_prompt"`. Options are listed here in the order shown to the learner; the safe one is never in the same slot twice running.

The labels were written to two rules: the safe label is never the longest in its beat, and "service desk" appears in at least one unsafe or half-shut label as well as safe ones. The reasons sit in the `why`, not the label.

**B1 `restart_prompt`.** Situation: "Mid-afternoon, your Quayholt laptop: \"Updates are ready. Restart to finish installing them. Postponed 3 times.\" You're halfway through a claim."
| id | label | mark | why |
|---|---|---|---|
| `postpone_again` | Remind me tomorrow | open | Putting it off leaves last month's fix downloaded but not finished, so the hole it closes stays open. |
| `restart_now` (safe, approved) | Save the claim and restart now | shut | The fix finishes in ten minutes and the hole is shut from now on. |
| `restart_tonight` | Set it to restart tonight and leave the laptop on | partly | It will finish, and that's a fair fallback when you can't stop. Until tonight the hole stays open, and an attack already on the network won't wait. |

"Remind me tomorrow" is the real button text and stays short; the other two labels carry the length.

**B2 `fake_update`.** Situation: "Checking a delivery on a courier's tracking page, a banner appears: \"Your browser is out of date. Download the update now.\""
| id | label | mark | why |
|---|---|---|---|
| `download_ask` | Download it, then ask the service desk to check the file first | partly | Asking was right, and you didn't run it. But the file is now on your laptop, where one slip runs it. Better not to download it at all. |
| `close_check` (safe, approved) | Close the banner and check the browser's own settings | shut | Your browser updates itself, or IT updates it, and its own settings say whether it's current. Don't take updates from a web page. |
| `download_run` | Download it and run it; it says it's an update | open | Updates don't come from a banner on someone's page. That file could be anything, and it runs as you. |

**B3 `enable_content`.** Situation: "A credit note from Fernside Catering, a supplier you do deal with, opens blurred behind a yellow bar: \"Enable content to view.\""
| id | label | mark | why |
|---|---|---|---|
| `enable_it` | Click Enable content; Fernside is a supplier you know | open | Enable content lets a program inside the file run as you. A real supplier's name is the easiest thing to borrow. |
| `reply_ask` | Reply to the email and ask Fernside whether it's genuine | partly | You didn't enable it, which is good. But a reply goes to whoever sent it, and if that isn't Fernside, they'll say yes. |
| `report_dont_enable` (safe, approved) | Close it without enabling, and report it | shut | Nothing ran, and IT can block the same file for everyone. If you need the credit note, ring Fernside on the number you already hold. |

**B4 `security_alert`.** Situation: "Quayholt Protect pops up: \"Threat blocked: viewer_helper tried to run. Action needed.\" Third time this hour, and the laptop feels slow."
| id | label | mark | why |
|---|---|---|---|
| `keep_on_report` (safe, approved) | Leave it blocked and tell the service desk now | shut | Protect keeps the block, and IT can find where the file came from and stop it on other laptops. |
| `allow_it` | Click Allow so it stops interrupting you | open | Allow tells Protect to leave that file alone. Whatever it is now runs unchecked. |
| `scan_report` | Run a full scan, and tell the service desk if it finds anything | partly | A clean scan only shows the block worked. The file still got as far as your laptop, and that is the part IT needs to hear about. |

**B5 `save_location`.** Situation: "The claims spreadsheet you've worked on all week is on your desktop. It's needed on Monday."
| id | label | mark | why |
|---|---|---|---|
| `usb_copy` | Keep it on the desktop and copy it to a USB stick too | partly | A copy, but a weak one: a stick left plugged in can be locked along with the laptop, one in a bag can be lost, and IT can't restore either. |
| `leave_on_desktop` | Leave it on the desktop; it's saved there | open | The desktop isn't backed up. If the laptop is locked or lost, so is the file. |
| `move_to_drive` (safe, approved) | Move it to the team drive | shut | The team drive is copied every night to a store kept out of reach, so it comes back as it was the night before. |

Safe label longest: in no beat. "Service desk" in labels: B2 half-shut, B4 safe and half-shut.

If a timed human run of the whole episode passes 20 minutes, drop B2 first (it overlaps ca10). Its montage lines go with it.

`strings.sandbox.intro`: "Five ordinary calls from Thursday afternoon. After each one you'll see what it does, and the debrief comes back to them. Choose what you would really do."

### 3.3 Content: the montage (`strings.flipMontageByChoice`)

The validator requires one line per option. The montage tells the story (who, when); the `why` gives the mechanism; no montage line repeats its `why`. "Swept the floor" and "gone for good" are gone. Lines for safe options keep the existing "The version where you ..." form and describe the unsafe road not taken.

restart_prompt
- `postpone_again`: "At a quarter to four, ransomware reached the floor. The laptops that hadn't restarted were the ones it locked, and yours was one of them."
- `restart_tonight`: "Your restart was set for tonight. At a quarter to four the ransomware reached the laptops that hadn't restarted yet, and yours still hadn't."
- `restart_now`: "The version where you put it off: at a quarter to four the ransomware locked the laptops that hadn't restarted. Yours had, so it held."

fake_update
- `download_run`: "The \"update\" was a program that let someone outside in. It sat quietly on your laptop until they used it."
- `download_ask`: "The service desk looked at the file on Friday morning: a program that lets someone outside in. It hadn't run. They removed it and blocked the page."
- `close_check`: "The version where you ran it: someone outside gets a way in. The browser said it was up to date, and the banner got nothing from you."

enable_content
- `enable_it` (existing, kept): "The credit note had nothing to show. The moment you enabled it, a hidden program ran with your access and reached the shared drive you reach. Quayholt Protect caught this one, but it doesn't catch every one."
- `reply_ask`: "The reply came back within a minute: \"Yes, it's ours, please enable to view.\" It wasn't Fernside who answered."
- `report_dont_enable` (existing, kept): "The version where you enabled it: a hidden program would have run as you, reaching whatever you can reach. Reporting it and leaving it shut left nothing to clean up."

security_alert
- `allow_it` (existing, kept): "Allowing it let a hidden program run, quietly, one built to copy your saved passwords. Nothing looked wrong that afternoon; days later your saved password was used to sign in from a place you have never been."
- `scan_report`: "The scan came back clean, because Protect had already blocked the file. Nobody else heard about it, and by Friday the same file had reached two more desks."
- `keep_on_report` (existing, one fix: "turned it off" becomes "clicked Allow"): "The version where you clicked Allow: a hidden program would have run unseen and copied your saved passwords. Leaving it blocked and telling the service desk got the file blocked for everyone."

save_location
- `leave_on_desktop` (existing, kept): "The file on the desktop was locked with everything else, and the desktop isn't backed up. The team spent Saturday rebuilding it by hand."
- `usb_copy`: "The stick was still in the laptop when it was locked, so the copy was locked too. The team rebuilt the sheet over the weekend."
- `move_to_drive` (existing, one fix): "The version where you left it on the desktop: it was locked with everything else, and the desktop isn't backed up. On the team drive it was restored by Monday, as it was the night before."

Option ids `restart_or_schedule` becomes `restart_now`, and `download_it`/`close_tell` are not used. A game saved between the afternoon and the flip on the old content shows the montage's unplayed fallback for that beat. That window is a few seconds wide and the fallback is safe; no migration.

### 3.4 Inbox, debrief and brief fixes

1. Tick-list chips describe what is on screen and stop naming the verdict. `flagChips` in `AW/e19/defend.json` and the full erb:
   - `app_consent_grab`: "An app asking to read your mail or files"
   - `macro_enable_content`: "A document that needs content enabled to show anything"
   - `disable_security_software`: "A request to allow or override something the security software blocked"
   - `ransomware_note`: "A message saying files are locked and payment is wanted"
   The genuine Quayholt Files consent item now matches a chip-shaped feature too, so ticking on reflex costs a point there.
2. `labels.teamBadge`: "Problems reported or checked: {n}" (it counted Verify answers under "reported"). `teamBadgeTitle` unchanged.
3. Concept card 4 ("Allow this app?") keeps its first paragraph and replaces the other two with: "To an attacker, a restart put off, content enabled or a block allowed is a way to run a program with your access. Reporting fast limits how far it reaches. A restart finishes a fix, but it doesn't remove a program that's already running." This fixes an accuracy slip in the current text ("Restarting when asked ... keeps the program off the machine") and the "gone for good" line. `conceptPanel` must stay identical in `AW/e19/defend.json` and the full erb; the twin is regenerated from `defend.json`.
4. Brief (`strings.brief` and `scenario_brief`): the sentence about the shape becomes "First you make the everyday calls anyone makes on a busy afternoon, and see what each one does as you go. Then where they led, then the desk inbox, which is scored." Train C inserts ", then the other side: the people waiting for those choices" after "where they led". The ransomware heads-up in the brief stays.
5. Not changed: the course-wide habit line; `mondayCard` (already malware-specific); `scopeNote` ("Training day at Quayholt Insurance...", already clear of banned phrases). `docs/video/takes_ca19.md:13` quotes an older scope text; fix that quote when t03 is re-shot.

### 3.5 Train A files

- `ER/consequence-sandbox.js`, `ER/episode-model.js`, `ER/episode-runner-minigame.js`, `ER/debrief-view.js`, the sandbox stylesheet (chip)
- `scripts/validate_social/awareness.rb`, `scripts/scenario-schema.json`
- `test/js/social-awareness-fragment-erb-parity.test.mjs` (allow-list line)
- `AW/e19/full_only.json`, `AW/e19/defend.json`
- `scenarios/ca19_malware_and_updates/scenario.json.erb` (hand-wired)
- `scenarios/ca19_malware_and_updates_defend/scenario.json.erb` (regenerated by `AW/gen_e8_e17_shells.py`)
- both ca19 dungeon graphs (commit this scenario's own regenerated graphs; restore any other scenario's)

### 3.6 Train A tests

Node (`bin/test-js`; any new static import goes into each harness copy list):
- `test/js/social-episode-sandbox.test.mjs`: reveal off is unchanged; reveal on shows Check, then the chip text and `why`, then Next; the beat is locked after Check; the last beat shows the count line; Esc mid-reveal leaves the stage open; close and reopen restarts at beat 1.
- Episode-model cases: `sandboxMarksOf` and `sandboxTallyOf` for no `sandbox` key (all shut), a mixed list, a label that matches nothing (null), entries without `beat` (null), reveal off (null). One case runs `completeStage` through `mistake` (with the `sandbox` patch the runner builds via `sandboxRecap`) and then `flip`, and asserts the tally from the state after the flip, where `mistakeChoices` is gone.
- Debrief: the tally line renders only with a non-null tally, with the right numbers.
- Validator cases (new file `test/js/validator-social-sandbox-reveal.test.mjs`): missing `why`, safe not `shut`, unsafe `shut`, no `partly`, duplicate label in a beat, bad `reveal` value, the longest-safe warning.
- `test/js/social-awareness-rule-of-thumb.test.mjs` and the fragment-erb parity test, both green.

Other: validator on both ca19 shells; `bin/rubocop` on `awareness.rb`.

Live proof (keyless server, `window.__test`, `throttleFps(20)`, one browser session, closed after): play the afternoon twice (all unsafe with a mix of open and half shut; all safe); screenshot a reveal panel per mark and the last-beat count; finish the flip, **reload**, then finish the inbox and screenshot the debrief count line (it must match the pre-reload count). Then a Haiku live check of the same path per house rules.

## 4. Train B: Darren's restart

### 4.1 Kit set piece

`AW/office_kits/quayholt_insurance.json`, set piece `ca19_isolated_beside_running`, rebuilt on the ca05 ask pattern so `step_away_defaults` (`AW/office_kit.py:231-315`) gives it the ask cue, the reply window, `_t_done` counted from the ask, the `_t_done_out` backstop and re-arm mappings.

- Globals added: `kit_ca19_asked` (false), `kit_ca19_restart_choice` (""). Values the choice can hold: "", "asked" (set by the ink when the ask opens, as ca05 does), `now`, `tonight`, `monday`, `silent`. Plus `kit_ca19_restart_said` (false) for Anjali (4.3). All fixed-size, written once.
- Timers: add `kit_ca19_t_tail` on the ca05 model (`startOnGlobal: kit_ca19_asked`, `setGlobal: { kit_ca19_restart_choice: "silent" }`, condition on the choice still being unanswered). ca05's tail checks only `=== ''`; the builder checks whether an opened-but-unanswered ask ("asked") should also lapse, matches ca05's behaviour, and pins it in a test either way. The existing `kit_ca19_t_done` (on `kit_ca19_out`) is converted by `step_away_defaults`.
- Darren's mappings. The kit merge keys records by `_kitKey` and keeps a record's index when its key stays (`keyed_plan`, `AW/office_kit.py:985`), so:
  - `chg_ca19_there_sets_ca19_done` stays at its index with the same key, retired in place: condition `"false"`, no bark, no `setGlobal`, and a `_note` saying why. Its ledger hash changes; that is the merge's normal "same key, new content" case.
  - Appended last, new key `chg_ca19_there_sets_ca19_asked`: on `global_variable_changed:kit_ca19_there`, condition `value === true && globalVars.kit_ca19_out === true && globalVars.kit_quiet === true`, `delayMs: 4500`, `setGlobal: { kit_ca19_asked: true }`, plus the bark twin with `targetKnot: "ca19_restart"` (no literal bark; the engine speaks the knot's first line), exactly as ca05 pairs them. `step_away_defaults` adds `askCue`, `whenPerceivable` and the re-arm mappings after it.
  - `kit_ca19_done` is now set by the converted `_t_done` timer (and the backstop), not by Darren's bark.
- Darren's PC `kit_ca19_running`: `interactable: true`; `observations` "Darren's workstation."; variants keyed on the choice once `kit_ca19_done` is true:
  - `now`: sprite `pc1_locked`, text "Darren's workstation: restarting to finish its updates. He's gone for a coffee."
  - `tonight`: sprite `pc1_locked_note`, text "Darren's workstation, switched on, with a note on the keyboard: \"Restart set for tonight. Leave on.\""
  - `monday`, `silent` or "asked": sprite `pc1`, text "Darren's workstation, still running. \"Restart pending\" in the corner."
  The builder looks at both sprites in game at 1x; if either reads wrong, that state keeps `pc1` and the text alone carries it.
- Step-away panel copy (`strings.stepAway` in the full erb): "Look up from the kiosk. Darren has a question for you. It takes a minute, and your place on the kiosk is saved."
- Update `AW/office_kits/ledger/ca19_malware_and_updates.json` through the normal apply step; run `tools/check_mapping_index_drift.rb main`.

### 4.2 Ink

`scenarios/_office_kit/ink/darren_price_ambient.ink` (shared by every Quayholt episode and by the ca19 defend twin, which also sets `kit_ep: "ca19"`):
- Declare `VAR kit_ca19_asked = false`, `VAR kit_ca19_restart_choice = ""`, `VAR kit_ca19_done = false`. The twin never sets them, so it reads the defaults.
- In `start`, before the `kit_defend_done` branch, the ca05 pattern: `{ kit_ca19_asked || (kit_ca19_out && not kit_ca19_done): -> ca19_restart }`. Declare `kit_ca19_out` too if it isn't yet. In the twin none of these is ever true.
- New knot `ca19_restart` on the `ca05_prompt` model (sticky-knot comment, a resolved choice or `kit_ca19_done` goes to `ca19`, sets "asked" on first open, `#exit_conversation` after each answer).
- Knot `ca19`, three branches:
  - Not yet asked or not answered (`kit_ca19_restart_choice` is "" or "asked", and `not kit_ca19_done`): today's lines, unchanged. This is what the twin and a pre-ask chat get, so neither hears about an ask that hasn't happened.
  - `now` or `tonight`: the new after-lines (5).
  - Otherwise (`monday`, `silent`, or done while still "asked"): the "still pending" line (5).

`scenarios/_office_kit/ink/niamh_doherty_ambient.ink`: unchanged. Her `ca19` lines cite the learner's catch or hearsay, so they are true in both shells and before or after the ask.

The defend twin's `ca19_react` knot (D280) is unchanged.

### 4.3 Anjali

`scenarios/ca19_malware_and_updates/ink/anjali_rao.ink` (full shell only):
- The existing post-inbox block (gated on `kit_defend_done && not kit_ca19_host_said`) is unchanged, so a learner who talks to her before Darren asks hears today's lines.
- A new block before it: `{ kit_ca19_done && not kit_ca19_restart_said && (kit_ca19_restart_choice != "" ) }`, which says the restart line for the outcome and sets `kit_ca19_restart_said = true`. If `kit_ca19_host_said` is still false it then falls through to the existing block, so both can play in one visit.
- Declare `VAR kit_ca19_done`, `VAR kit_ca19_restart_choice`, `VAR kit_ca19_restart_said` and add `kit_ca19_restart_said` to the full erb's globals.

### 4.4 Train B files

- `AW/office_kits/quayholt_insurance.json`, `AW/office_kits/ledger/ca19_malware_and_updates.json`
- `scenarios/_office_kit/ink/darren_price_ambient.ink` and its compiled `.json`
- `scenarios/ca19_malware_and_updates/ink/anjali_rao.ink` and `.json`
- `scenarios/ca19_malware_and_updates/scenario.json.erb` (kit apply plus `stepAway` copy and the new global)
- the ca19 twin erb only if the kit apply touches it (it should not)
- both ca19 dungeon graphs

### 4.5 Train B tests

- `AW/test_office_kit.py`, `AW/test_kit_ledger.py`, `AW/test_office_kit_caught_verdicts.py`; `tools/check_mapping_index_drift.rb main`.
- Ink compile; every Darren and Anjali route in both ca19 shells (the ink route runner, max run 9), including: talk to Darren and Anjali after the inbox and **before** the ask; each answer; an ask left to lapse; open the ask then walk off.
- Validator on both shells.
- Live proof (as in 3.6): each of the four answers, screenshot Darren's PC (look at it) and Anjali's line; a pre-ask chat with Darren and Anjali; reload while the ask is waiting (re-arm on `game_loaded`). Then the defend twin: talk to Darren after the inbox and confirm today's line. Haiku live check per house rules.

## 5. Train C: the crew's seat (owner's pick; default scene below)

Lands after A and B. If the owner picks ca08's takeover clock instead, the content in 5.3 (heading, intro, moves, `yours`) carries over and 5.2 is re-planned for that scene in a short follow-up plan.

### 5.1 The scene and why it fits

The ca17 look-round scene (`play.scene: "shared-desk"`, look mode; `SD/shared-desk-model.js`): click round a desktop, each click says what it gets the outsider and may add to the tracker, then one move or log off. For malware it fits: the crew sees what ordinary choices left open, and the biggest-looking prize (the team drive) is the one that fails, but only a learner who checks the backup knows that before choosing. ca19 differs from ca17 in framing (a crew choosing what to lock, against a spreading deadline), in the "You used" lines built from what the learner found, and in the lines about the learner's own afternoon.

### 5.2 Engine (opt-in; ca17's block and `test_shared_desk` stay unchanged)

`SD/shared-desk-model.js`:
- `cleanLookConfig` keeps each prize's `relies` (today it drops it; the validator already checks it, `awareness.rb:1164-1174`).
- New optional config strings `usedLabel` ("You used: {list}.") and `unseenLabel` ("Also there, though you didn't look: {list}."). New pure `usedLines(state)`: for a send outcome whose prize has `relies`, the labels of relied layers the learner found, then those not found. With no `usedLabel` it returns nothing.
- `summaryLines` puts the used lines after the prize summary.
- New optional `yours: { <beatId>: { open?, partly?, shut? } }` and pure `yoursLines(cfg, afternoonMarks)`: in `yours` key order, the line for each beat's mark (beats missing from the marks map are `shut`). `afternoonMarks` null shows nothing. Heading `yoursHeading` ("Your own laptop this afternoon").
- `pickLabel`, `sendLabel`, `trackerLabel` are already overridable (`DEFAULT_LOOK_TEXT`, :25-33); ca19 sets them.

`ER/episode-runner-minigame.js` (:1415-1423): every play scene also gets `afternoonMarks: sandboxMarksOf(this.episode, this._readState())`, beside `unsafeBeats`. A launch param, never saved.

`SD/shared-desk-minigame.js`: draw the used lines and the `yours` block (textContent).

Validator (`shared_desk_look_checks`): `yours` keys must be mistake beat ids; each value an object with only `open`/`partly`/`shut`, non-blank strings; a beat whose options include a mark must have a line for it. `usedLabel` without any prize `relies` is a warning.

No `landedGlobal`: the play stage comes after the flip, where nothing reads it, and the validator makes it optional there (`awareness.rb:824-826`). No new global.

### 5.3 Content (`AW/e19/full_only.json` `play`, hand-wired into the full erb)

`stages` gains `play` after `flip`. `stepLabels.play`: "Their side". `strings.stages.play`: heading "Their side"; text "That's what the afternoon looked like from your desk. Now take the other seat. You run a crew that locks companies' files and asks to be paid. Your program is already on one Quayholt laptop."; button "Take their seat".

params:
- `heading`: "Leo Brennan's laptop, 13:30"
- `intro`: "Your program came in at ten past one, on a credit note Leo enabled. Leo isn't careless: he had a claims deadline and the pop-ups wouldn't stop. At two your program locks his laptop; that's already set. Most laptops here finish last month's fix when they restart tonight, and that shuts the hole you'd use to reach them. A restart won't remove your program from Leo's laptop, but it will stop it spreading. Look round, then choose one move."
- `pickLabel` "Look round, then choose one move"; `sendLabel` "Make this your move"; `trackerLabel` "What you've found"; `usedLabel`, `unseenLabel` as in 5.2; `yoursHeading` "Your own laptop this afternoon".
- layers: `access` "Leo's access"; `missedfix` "A fix not finished"; `allowed` "A file allowed past Protect"; `macro` "Enabled content"; `desktop` "A file on the desktop"; `saved` "Saved passwords"; `backup` "A copy you can't reach".
- items (look lines say what each gets the crew; none states the outcome of a move):
  - `acct` user, taskbar, finds access: "Signed in: Leo Brennan, Claims" / "Your program runs as Leo. Whatever he can open, you can: his mail, his files, the Claims team drive."
  - `updates` app, taskbar, finds missedfix: "Updates: restart pending, postponed 5 times" / "Last month's fix is downloaded but not finished. Its public notice said which hole it shuts, so you know what to look for on laptops that haven't restarted."
  - `shield` shield, taskbar, finds allowed: "Quayholt Protect: 1 file allowed" / "Protect blocked your helper twice. The third time Leo clicked Allow, so it leaves your helper alone."
  - `backup` app, taskbar, finds backup: "Backup: Claims team drive, nightly 02:00" / "The team drive is copied every night to a store this laptop can't reach or change."
  - `doc` file, finds macro: "Credit_note_FC2291" / "Your way in. It shows nothing until someone enables content."
  - `sheet` file, send, finds desktop: "Claims_Q3_working" / "Three weeks of Leo's work, saved on the desktop."
  - `drive` dir, send, finds access: "Claims team drive" / "Leo can open it, so you can. Every claim the team has worked on."
  - `browser` web, send, finds saved: "Browser: 14 saved passwords" / "Fourteen sign-ins Leo saved: the claims system, his email, a supplier portal."
  - `floor` dir, send, finds missedfix: "Other laptops on this network" / "Six other laptops. Four have finished last month's fix; two are still waiting to restart."
- prizes:
  - `drive`, lands false, relies [access]: "You locked the Claims team drive. Quayholt restored last night's copy from the store you couldn't reach. They lost a morning's work, and nobody paid."
  - `sheet`, lands true, relies [macro, access, desktop]: "You locked Claims_Q3_working. There was no other copy. Quayholt didn't pay; Leo's team rebuilt three weeks of work by hand."
  - `browser`, lands true, relies [allowed, access, saved]: "You copied 14 saved passwords. Rebuilding Leo's laptop doesn't change them; a week later one signed in to the supplier portal from somewhere Leo has never been."
  - `floor`, lands true, relies [missedfix, access]: "At a quarter to four you reached the two laptops still waiting to restart and locked them. The four that had restarted held."
- leave: label "Take nothing more" / summary "You took nothing more. At two Leo's screen locked, as set. Tonight's restarts shut the hole to the rest of the floor, and IT found your program on Leo's laptop after his report."
- `summaryLast`: "The moves that worked all came from ordinary choices on a busy afternoon: a restart put off, content enabled, a block allowed, a file left on the desktop."
- `summaryFooter`: "Real crews often copy what they can first and lock as much as they can reach, sometimes days after getting in. Here you get one move."
- `yours` (B2 has none; four lines is enough):
  - `restart_prompt`: open "You put your restart off too, so at a quarter to four your laptop was on the same list as those two." / partly "Your restart was set for tonight, so at a quarter to four your laptop still had the hole." / shut "You restarted, so your laptop wasn't on that list."
  - `enable_content`: open "You enabled your credit note too, so a program like this one ran on your laptop as well." / partly "You didn't enable it, but your reply went to whoever sent it, and they answered yes." / shut "You left the credit note shut, so nothing ran from it on yours."
  - `security_alert`: open "You clicked Allow too, so Protect stopped watching that file on yours." / partly "Your scan came back clean and nobody told the desk, so the file wasn't blocked for the floor." / shut "You told the service desk, so IT blocked that file for everyone else."
  - `save_location`: open "Your spreadsheet was on your desktop too, with no copy IT could restore." / partly "Your spreadsheet's only other copy was on a stick, which goes with the laptop if it's plugged in." / shut "Your spreadsheet was on the team drive, so it would come back as it was the night before."

The thinking moment: three moves land and one fails, and the one that fails looks biggest. A learner who opens `backup` before choosing sees why; one who doesn't reads "Also there, though you didn't look: A copy you can't reach" after it. The floor move shows the deadline at work (two of six).

Brief (A's sentence): insert ", then the other side: the people waiting for those choices" after "Then where they led".

### 5.4 Train C files

- `SD/shared-desk-model.js`, `SD/shared-desk-minigame.js`, `ER/episode-runner-minigame.js`, `ER/episode-model.js` (if `sandboxMarksOf` needs exporting)
- `scripts/validate_social/awareness.rb`
- `AW/e19/full_only.json`, the full erb (`stages`, `play`, `stepLabels`, `strings.stages.play`, brief)
- both ca19 dungeon graphs; `docs/video/takes_ca19.md` note

### 5.5 Train C tests

- `test/js/social-shared-desk.test.mjs`: `relies` kept; `usedLines` with all found, some found, none found, no `usedLabel` (ca17 shape, nothing); `yoursLines` for null, {}, all open, mixed marks.
- `test/js/social-play-stage.test.mjs`: ca19 launches shared-desk with `afternoonMarks` derived from a saved `sandbox` list after the flip; a reload before the play stage gives the same marks.
- `test/js/validator-social-shared-desk.test.mjs`: `yours` with an unknown beat, an unknown mark key, a missing partly line.
- Validator on both shells; the ca17 twin and `test_shared_desk` validate unchanged.
- Live proof: one all-unsafe and one all-safe run; screenshot each summary type (drive with and without `backup` looked at, floor, browser, leave) and the `yours` block; reload after the flip and before the play stage. Haiku live check.

## 6. Voiced lines (npc-dialog-review on these only, then TTS)

Train B, 9 new lines. Kiosk, sandbox, montage and scene text are not voiced.

Darren (existing voice), knot `ca19_restart`:
- Ask: "Mine wants to restart again, and I've the quarterly claims open. Can it wait till Monday?"
- Choices (player, not voiced), similar length, safe one not first: `monday` "Monday's fine. It's only an update."; `now` "Save the claims and restart it now."; `tonight` "Set it for tonight and leave it on."; `[Say nothing]` (`silent`).
- Replies: `now` "Fair enough. Saving now. Coffee it is." / `tonight` "Tonight, then. I'll leave it switched on." / `monday` "Champion. Monday it is." `#delivery: relieved`

Darren, knot `ca19`, after the ask:
- `now`: "Restarted and back in. Ten minutes, and nothing like Niamh's afternoon."
- `tonight`: "Set for tonight and I'm leaving it on. Seeing Niamh's desk did that."
- `monday`/`silent`/lapsed: "Still says restart pending. I'll get to it Monday."

Anjali (existing voice), restart block:
- `now`/`tonight`: "You got Darren's restart sorted. That's one more laptop off the list whoever's behind this is working through."
- `monday`/`silent`/lapsed: "Darren's still waiting on his restart. A laptop like that is exactly what they look for, so I'll have a word."

Unchanged and still voiced: Niamh's step-away bark (t07), Niamh's and Darren's existing `ca19` lines (now the not-yet-asked branch), Anjali's existing lines. Darren's old step-away bark ("Mine's still running...") is retired; its cached audio is left alone.

## 7. Build split

| Train | Contents | Builder | Reviews | Lands |
|---|---|---|---|---|
| A | 3.1 to 3.6: sandbox reveal, tally, schema, parity, validator, five beats, montage, chips, badge, card 4, brief | Sonnet (engine and wiring; all copy is given above) | Opus 5.5 rounds 1 to 3, Sonnet delta reviews from round 4, up to 5 | first |
| B | 4.1 to 4.5: Darren's ask, PC states, ink, Anjali, ledger; then npc-dialog-review on the 9 lines, then TTS | Sonnet | as A, plus npc-dialog-review before TTS | after A (merges main first; both touch the full erb) |
| C | 5.1 to 5.5, only after the owner's pick | Sonnet (engine), Opus 5.5 (content check against the timeline in 2) | as A | after B |

Each train: commit on its branch, run its tests on the committed tree, ink routes before the hash, rubocop on touched Ruby, the banned-phrase grep, then send the hash to CA0. After A lands, re-shoot t03; after B lands, re-shoot t07; tell VID2 each time. After C lands (or after B if the owner holds C), a blind persona replay (Graham, Sonnet), scored on the rubric with time per stage.

## 8. Predicted score (Graham persona)

| Item | Before | A+B | A+B+C | Reason |
|---|---|---|---|---|
| F1 Early hook | 2 | 2 | 2 | Opening unchanged; the first reveal comes about a minute in |
| F2 Thinking moments | 2 | 3 | 3 | Five half-shut options whose labels don't give the answer away; in C, the backup check (could stay 2 if half-shut reads as a trick) |
| F3 Choices matter | 2 | 3 | 3 | Marks, montage lines, debrief count; Darren's answer changes his PC and two lines |
| F4 Characters react | 1 | 2 | 2 | Darren asks and reacts; Anjali cites the outcome |
| F5 Pace and length | 1 | 1 to 2 | 2 | About 14 min with A+B, about 18 with C |
| F6 Replay pull | 1 | 1 | 1 | Nothing invites a second run |
| O1 Attacker's seat | 1 | 1 | 2 to 3 | Recon and one move in C; short, so 3 is not certain |
| O2 Why it works | 1 | 2 | 3 | Mechanism lines in A; deadline, backup and "You used" in C |
| O3 Transfer | 3 | 3 | 3 | Unchanged |
| O4 Tone | 2 | 2 | 2 | Softer montage, Leo not blamed; may reach 3 |
| A1 Accuracy | 3 | 3 | 3 | Restart and backup claims corrected |
| A2 Safe detail | 3 | 3 | 3 | Pattern level only |
| P1 Applies it | 2 | 2 to 3 | 2 to 3 | Darren is a new case; 3 if the learner looks at his PC |
| Total | 24 | **27** (26 to 29) | **30** (28 to 32) | |

A+B alone should clear the 26 bar narrowly. C is what moves O1 and O2.

## 9. Open questions for the owner

1. The crew stage: the ca17 shared-desk look-round (default, this plan) or ca08's takeover clock reworked as "the hour before the spread". Already on the owner form as `ca19_crew`. Trains A and B do not wait for it.
2. Marked feedback in the afternoon stage is ca19 only, by opt-in. ca15, ca16 and ca20 use the same sandbox unmarked, so the course would show one concept two ways. Keep it ca19 only (default), or plan reveal mode for the other three after a playtest of ca19?

## Appendix: checked and kept

Each claim below was checked against the code on this branch.

- The 20% label-length band was not adopted. "Remind me tomorrow" is the real button text and stays short; the rule used instead is that the safe label is never the longest in its beat, and the validator warns when it is in more than half.
- The `pc1_locked_note` sprite is used for the `tonight` state only after an in-game look; it shows a note on a locked screen, which may read as "locked" rather than "left on for tonight". The text carries the state if it does.
- Retiring Darren's old bark mapping in place is safe for the ledger: the kit merge matches records by `_kitKey` and keeps a kept key at its index with new content (`AW/office_kit.py:985-1010`), so the changed hash is an allowed edit, not drift.
- Niamh's `ca19` knot is left as it is. Its lines cite the learner's catch or hearsay and are true in both shells and before or after the ask, so rewriting it would only add voicing.
- "Real sites show browser-out-of-date banners": true, so the new `why` lines make no claim about banners in general. The advice is about the source ("Don't take updates from a web page"). Concept card 2 ("never genuine") is left alone in this plan because it is shared with the twin and was not part of the playtest findings; a reviewer may still want it softened.
