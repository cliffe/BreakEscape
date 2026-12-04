# ca19 rebuild: a scored afternoon, Darren's restart, and the crew's seat (PLAN v4)

Status: plan only, nothing built. Branch `design/ca19-attacker`, worktree `b-ca-ca19d`. Written 4 Dec 2026 for CA0. This plan stands alone and replaces v3.

Paths are relative to the repo root. `AW` = `planning_notes/phishing_and_social_engineering/awareness`. `ER` = `public/break_escape/js/minigames/episode-runner`. `SD` = `public/break_escape/js/minigames/shared-desk`. `FULL` = `scenarios/ca19_malware_and_updates/scenario.json.erb`. `TWIN` = `scenarios/ca19_malware_and_updates_defend/scenario.json.erb`.

---

## 0. Fixed decisions

- The afternoon tally is shown on its own. It never feeds the inbox percentage, bands, `kit_caught` or Hacktivity results.
- The tally is derived from state that already survives the flip (`state.sandbox`). No new saved key, no new field in a saved shape. Synced player state does not grow and nothing is re-sent.
- Darren's restart outcome is PC text on the existing `pc1` sprite. No PixelLab, no padlock sprite.
- The course-wide "habit to keep" line (`AW/awareness_deploy.py`) stays identical in every shell.
- Restart rule, used everywhere in this episode: restarting now, or tonight (the same day, as IT's notice asks), both count as done right. Now is better when you can stop. Putting it off past the day ("Remind me tomorrow", "Monday") is the wrong call. No mark, line or outcome depends on an attack the learner has not yet seen.
- Restart accuracy, used everywhere: the restart installs the update that closes the hole. A restart stops running programs, but a program set to start again with the laptop survives it.
- The crew stage (train C) is the owner's pick: the ca17 shared-desk look-round by default, ca08's takeover clock as the alternative. Trains A and B land without it.
- Learner copy never contains "Break Escape", "red team", "exercise", "authorised exercise" or "fictional firm". Every train greps its learner copy for these before sending a hash. UK English; "Cyber Security" is two words.
- Feedback never cites anything that is not on screen or an action the learner did not take.
- Montage and reveal lines cite only the learner's own pick on their own beat, and other people's laptops. No line assumes the learner's laptop was locked, that a stick was left plugged in, or any action the learner did not take. A learner can pair any pick on one beat with any pick on another, and the whole montage has to read as one story (2.1).
- New saved state is three scalar globals (`kit_ca19_asked`, `kit_ca19_restart_choice`, `kit_ca19_restart_said`), each written once like every other kit global. Nothing is added to the synced player state and nothing is re-sent.
- Trailer takes t03 (choices) and t07 (step-away) are re-shot after the rebuild; VID2 is told as each train lands.

## 1. What the learner gets

| # | Stage | Now | After | Train | Human mins |
|---|---|---|---|---|---|
| 1 | Anjali + brief | brief lists four calls | brief lists five calls and the new shape | A (C adds one sentence) | 1.5 |
| 2 | Your afternoon (`mistake`) | 4 beats x 2 options, no feedback | 5 beats x 3 options, Check after each shows a mark, one reason and, after a mistake, the better option; a count at the end | A | 4 |
| 3 | Where it led (`flip` montage) | 4 cards, heavy wording | 5 cards, one line per option, no fixed-time spread, a heading that fits | A | 1.5 |
| 4 | Their side (`play`) | none | the crew on a claims handler's laptop: look round, one move, what the move used, lines about the learner's own afternoon | C | 4 |
| 5 | Desk inbox (`defend`) | 6 items | same 6; tick-list chips describe instead of judge; badge copy fixed | A | 4.5 |
| 6 | Look up (step-away) | Niamh's bark, Darren's one-liner | Niamh unchanged; Darren asks if his restart can wait till Monday; his PC, his later line and Anjali follow the answer | B | 1.5 |
| 7 | Debrief | no afternoon summary | afternoon count line; Anjali's line keyed on what the learner did | A, B | 1.5 |

Stage order with C: `brief, mistake, flip, play, defend, debrief`, which is the existing `PLAY_AFTER_FLIP_ORDER` (`scripts/validate_social/awareness.rb:47`). Without C: `brief, mistake, flip, defend, debrief`.

Time: about 13 minutes with A, 14 to 15 with A and B, about 18 with C.

## 2. One timeline

Every clock time in learner copy agrees with this table.

| When (Thursday unless stated) | Event | Where it appears |
|---|---|---|
| yesterday | the learner's laptop first offers the update | afternoon beat 1 situation (A) |
| 13:10 | a claims handler enables a fake Fernside credit note; the crew's program starts on that laptop | crew stage intro (C) |
| 13:20, 13:24 | first two inbox items | inbox (unchanged) |
| 13:30 | the crew looks round and picks one move | crew stage heading (C) |
| 13:45 | only if the crew picks `floor`: two laptops that have put their restart off for days are locked | floor summary (C) |
| 14:05 | Leo emails: "Help, my screen's locked" | inbox only (unchanged); the crew stage never mentions Leo or a lock at this time |
| after 14:05 | IT acts on reports and isolates the affected laptops (Niamh's). Darren's laptop is not isolated | the room after the inbox (B); `leave` and `drive` summaries (C) say IT found the program after a report |
| 14:40, 15:10 | further inbox items | inbox (unchanged) |
| mid-afternoon, no clock | the learner's own five calls | afternoon beats (A) |
| 15:30 | device management's routine notice: restart within a day; after three days it restarts itself at 19:00 | inbox (unchanged). It is an automated message and true whatever IT's incident team is doing |
| after the inbox | Darren asks about his restart | step-away (B) |
| this evening | restarts set for tonight install the update | beat 1 `why` and montage (A), Darren `tonight` (B) |
| Friday morning | a program comes looking for the hole last month's update closes; laptops still unrestarted are locked | montage restart lines only, framed by the learner's own choice (A) |
| weekend / Monday | team drive restored from the night before; rebuilds | montage (A), crew summaries (C) |

There is no 15:45 event anywhere. The spread inside the working day exists only as the result of the crew's `floor` move.

### 2.1 One story in every branch

The montage, the timeline and Darren's desk tell the same Thursday to Monday. A learner can pair any pick on one beat with any pick on another, and the result has to read as one story. These rules hold it:

- Beat 1's montage line is the only line that says the learner's own laptop was locked or held on Friday morning. It cites only the learner's beat 1 pick.
- Beat 5's lines speak of other claims laptops and sheets, and of the learner's own sheet only where the learner chose the team drive. None says the learner's laptop was locked, and none assumes a stick was left plugged in, because the learner never chose that.
- Darren's laptop is a different machine that IT did not isolate. His PC and his lines depend only on what the learner told him. No montage line mentions him, and none of his lines mentions the learner's afternoon or Niamh.
- Anjali's restart line reports Darren's state and nothing else. The room stops on Thursday evening, so nothing says what happened to Darren's laptop on Friday.
- Worked mixed run: restart now, leave the sheet on the desktop, tell Darren Monday. Montage: "...Yours had restarted, so it held." then "The claims laptops locked that week each had a sheet like yours on the desktop...". Darren's PC: "still running. 'Restart pending' in the corner." Anjali: "Darren's still waiting on his restart...". Nothing contradicts.
- Worked unlucky run: remind me tomorrow, move the sheet to the team drive, restart tonight for Darren. Montage: "...Yours was one of them." then "...Yours was on the team drive, and came back on Monday as it was the night before." Darren's PC: the note for tonight. Nothing contradicts.


## 3. Train A: the afternoon, the montage, inbox and debrief fixes

### 3.1 Engine: per-beat reveal in the sandbox

Opt-in `mistake.reveal: "perBeat"`. Without it every path behaves exactly as today (ca15, ca16, ca20 untouched). The header of `ER/consequence-sandbox.js` ("never marks a choice right or wrong") gains one sentence naming the opt-in.

Option shape gains `mark: "shut" | "partly" | "open"` and `why` (one or two sentences: the mechanism, nothing the learner has not seen).

More than one safe option. With reveal on, a beat may have more than one `safe: true` option (beat 1: now and tonight). Exactly one of them is `approvedRoute: true`. `safe` keeps its meaning (not a mistake): the recap skips safe picks (`ER/episode-model.js:471`) and the montage tags them "Your call: the safe route" (`ER/flip-view.js:64,188,194`), both of which are what tonight needs.

`ER/consequence-sandbox.js`:
- With reveal on, the button under the options reads "Check" (`strings.sandbox.check`). Pressing it locks the beat and replaces the option list with a feedback panel: the picked label, a mark chip, the `why`, on a `partly` or `open` mark the line "Better: {approved label}", then "Next choice" (`strings.sandbox.next`), or on the last beat the count line and "See where they led" (`strings.sandbox.finish`).
- Chip text: "Door shut", "Half shut", "Left open" (`strings.sandbox.markShut` / `markPartly` / `markOpen`). The meaning is in the text; colour is extra. Chip CSS: 2px border, pixel font, no radius, inside the existing dark sandbox block.
- Better line: on a `partly` or `open` mark only, one line below the reason, "Better: {label}" (`strings.sandbox.better`, default "Better"; the label is the beat's `approvedRoute` option, set with textContent). A `shut` pick shows none. It teaches at the moment of the mistake; the debrief recap (`sandboxRecapMove`) comes about ten minutes later.
- Last-beat count: "Your afternoon: {shut} shut, {partly} half shut, {open} left open." (`strings.sandbox.tally`). No fractions, no percentage.
- When the last beat is checked, set `finished = true` at once (today it is set only in the finishing click, `consequence-sandbox.js:164`). A close (Esc or X) after the last Check then completes the stage instead of throwing away five revealed answers.
- A close before the last Check keeps today's behaviour: choices live in memory, so a reopen starts at beat 1. A learner can redo the afternoon for a better count. That is accepted (the count is unscored, and a second go is practice). The intro does not advertise it.
- Buttons: with reveal off the confirm button keeps `.epr-sbx-confirm` only (ca16 proofs and other drivers click it). With reveal on, Check has `.epr-sbx-confirm.epr-sbx-check` and Next has `.epr-sbx-next`.
- `getTestState().sandbox` gains `phase: 'pick' | 'reveal'`, `mark` (the shown mark, or null) and `better` (the shown Better label, or null).

`ER/episode-model.js`:
- `mistakeBeats` keeps `mark` and `why` (default `mark`: `shut` when `safe`, else `open`).
- `sandboxRecap`: `right` becomes the `approvedRoute` option's label, falling back to the first safe option. Identical output for every episode that has one safe option.
- New pure `sandboxMarksOf(episode, state)`: returns `{ <beatId>: "open" | "partly" }` for the unsafe picks, read only from `state.sandbox` (kept past the flip, `episode-model.js:737-749`; `mistakeChoices` is deleted at the flip). Each recap entry has `beat` and `chosen` (the option label); the mark is that of the option on that beat whose label equals `chosen`. Returns `null` if any entry lacks `beat` or no label matches (model: `unsafeBeatsOf`, `:953-957`). No `sandbox` key: `{}`.
- New pure `sandboxTallyOf(episode, state)`: beats absent from the marks are `shut`; returns `{ shut, partly, open, total }`, or `null` when the marks are null or the episode has no reveal.
- Nothing new is written to state; the recap entry shape is unchanged.

`ER/episode-runner-minigame.js`: pass `sandboxTally: sandboxTallyOf(this.episode, this._readState())` into the debrief props beside `sandboxRecap` (`:1297`).

`ER/debrief-view.js`: when `sandboxTally` is non-null, one line above the "Choices worth a second look" recap: `strings.sandboxTallyLine`, default "Your afternoon: {shut} shut, {partly} half shut, {open} left open.", set with textContent.

Validator (`scripts/validate_social/awareness.rb`, `mistake_checks` from `:1378`):
- `reveal`, if present, is `"perBeat"`.
- Without reveal: the "exactly one safe" rule (`:1470`) is unchanged.
- With reveal: at least one safe option and exactly one `approvedRoute` per beat; every option has `mark` and non-blank `why`; `safe: true` if and only if `mark: "shut"`; at least one `partly` option in the episode; labels unique within a beat (the recap match uses the label).
- With reveal: a warning when the approved option has the longest label in more than half the beats.
- `scored` stays `false`.

Schema (`scripts/scenario-schema.json`):
- mistake block (`:4406-4452`, `additionalProperties: false`): add `reveal` (enum `perBeat`); options gain `mark` (enum) and `why` (string). Update the `safe` description ("exactly one per beat, or with reveal at least one, exactly one approvedRoute") and the block description that says "exactly one safe option per beat".
- `strings.sandbox` (`:4257-4266`, closed): add `check`, `better`, `markShut`, `markPartly`, `markOpen`, `tally`.
- strings: add `sandboxTallyLine` beside `sandboxRecapHeading` (`:4203`).

Parity: `sandboxTallyLine` is full-erb only. Add it to `STRINGS_ERB_ONLY_OK` in `test/js/social-awareness-fragment-erb-parity.test.mjs` (`sandbox` and `flipMontageByChoice` are already on that list).

### 3.2 Content: the five beats

In `AW/e19/full_only.json` `mistake`, hand-wired into `FULL`. `reveal: "perBeat"`, `flipBeat: "restart_prompt"`. Options in display order. The approved option is never in the same slot two beats running (approved slots, beat by beat: 2, 1, 3, 1, 3) and never has the longest label. A clause that argues for an option ("; Fernside is a supplier you know") appears on two open labels, one approved label (`move_to_drive`) and one partly label (`download_ask`'s "then ask the service desk to check the file first"), so the clause does not mark the worst option.

`strings.sandbox.intro`: "Five ordinary calls from Thursday afternoon. After each one you'll see what it does, and the debrief comes back to them. Choose what you would really do."

**B1 `restart_prompt`.** Situation: "Mid-afternoon, your Quayholt laptop: \"Updates are ready. Restart to finish installing them.\" It first asked yesterday. You're halfway through a claim."
| id | label | safe | mark | why |
|---|---|---|---|---|
| `postpone_again` | Remind me tomorrow | false | open | The update has downloaded, but it doesn't finish installing until the laptop restarts. Put it off and the hole it closes stays open another day, and tomorrow's prompt is just as easy to put off. |
| `restart_now` (approvedRoute) | Save the claim and restart now | true | shut | The restart installs the update, and the hole it closes is shut from now on. |
| `restart_tonight` | Set it to restart tonight and leave the laptop on | true | shut | Tonight is still today, so the update goes in on time. Now shuts the hole a few hours sooner, so restart now when you can stop, and tonight when you can't. |

**B2 `fake_update`.** Situation: "Checking a delivery on a courier's tracking page, a banner appears: \"Your browser is out of date. Download the update now.\""
| id | label | safe | mark | why |
|---|---|---|---|---|
| `close_check` (approvedRoute) | Close the banner and check the browser's own settings | true | shut | Your browser updates itself, or IT updates it, and its own settings say whether it's current. Don't take updates from a web page. |
| `download_ask` | Download it, then ask the service desk to check the file first | false | partly | Asking was right, and you didn't run it. But the file is now on your laptop, where one slip runs it. Better not to download it at all. |
| `download_run` | Download it and run it | false | open | Updates don't come from a banner on someone's page. That file could be anything, and it runs as you. |

**B3 `enable_content`.** Situation: "A credit note from Fernside Catering, a supplier you do deal with, opens blurred behind a yellow bar: \"Enable content to view.\""
| id | label | safe | mark | why |
|---|---|---|---|---|
| `enable_it` | Click Enable content; Fernside is a supplier you know | false | open | Enable content lets a program inside the file run as you. A real supplier's name is the easiest thing to borrow. |
| `reply_ask` | Reply to the email and ask Fernside whether it's genuine | false | partly | You didn't enable it, which is good. But a reply goes to whoever sent it, and if that isn't Fernside, they'll say yes. |
| `report_dont_enable` (approvedRoute) | Close it without enabling, and report it | true | shut | Nothing ran, and IT can block the same file for everyone. If you need the credit note, ring Fernside on the number you already hold. |

**B4 `security_alert`.** Situation: "Quayholt Protect pops up: \"Threat blocked: viewer_helper tried to run. Action needed.\" Third time this hour, and the laptop feels slow."
| id | label | safe | mark | why |
|---|---|---|---|---|
| `keep_on_report` (approvedRoute) | Leave it blocked and tell the service desk now | true | shut | Protect keeps the block, and IT can find where the file came from and stop it on other laptops. |
| `allow_it` | Click Allow so it stops interrupting you | false | open | Allow tells Protect to leave that file alone. Whatever it is now runs unchecked. |
| `scan_report` | Run a full scan, and tell the service desk if it finds anything | false | partly | Three blocks in an hour means something keeps trying to start that file. A scan that finds nothing doesn't prove the block worked, or show where the file came from, and only IT can block it for everyone. Tell the service desk whatever the scan says. |

**B5 `save_location`.** Situation: "The claims spreadsheet you've worked on all week is on your desktop. It's needed on Monday."
| id | label | safe | mark | why |
|---|---|---|---|---|
| `usb_copy` | Keep it on the desktop and copy it to a USB stick too | false | partly | A copy, but a weak one: a stick left plugged in can be locked along with the laptop, one in a bag can be lost, and IT can't restore either. Claims data shouldn't go on a stick at all. |
| `leave_on_desktop` | Leave it on the desktop | false | open | The desktop isn't backed up. If the laptop is locked or lost, so is the file. |
| `move_to_drive` (approvedRoute) | Move it to the team drive; it's backed up there | true | shut | The team drive is copied every night to a store kept out of reach, so it comes back as it was the night before. |

Partly options: B2, B3, B4, B5. Approved label longest: no beat (the longest in each beat is `download_ask`, `reply_ask`, `scan_report`, `usb_copy`; B1's is `restart_tonight`). If a timed human run passes 20 minutes, drop B2 first (it overlaps ca10), with its montage lines and its `yours` lines.

Option id changes: `restart_or_schedule` becomes `restart_now` plus `restart_tonight`. A game saved between the afternoon and the flip on the old content shows the montage's stand-in line for that beat; the window is seconds wide and the stand-in is safe. No migration.

### 3.3 Content: the montage (`strings.flipMontageByChoice`)

One line per option (the validator requires it). The montage tells the story; the `why` gives the mechanism; no line repeats its `why`. Each line cites only the learner's pick on its own beat, plus other people's laptops (2.1). "Swept the floor", "gone for good" and every 15:45 reference are gone.

restart_prompt
- `postpone_again`: "Friday morning came before your restart did. A program came looking for the hole last month's update closes, and locked the laptops that still hadn't restarted. Yours was one of them."
- `restart_tonight`: "Your laptop restarted that evening and the update went in. When a program came looking for that hole on Friday morning, yours didn't have it."
- `restart_now`: "On Friday morning a program came looking for the hole last month's update closes, and locked the laptops that hadn't restarted. Yours had restarted, so it held."

fake_update
- `download_run`: "The \"update\" was a program that let someone outside in. It sat quietly on your laptop until they used it."
- `download_ask`: "The service desk looked at the file on Friday morning: a program that lets someone outside in. It hadn't run. They removed it and blocked the page."
- `close_check`: "The version where you ran it: someone outside gets a way in. The browser said it was up to date, and the banner got nothing from you."

enable_content
- `enable_it` (edited): "The credit note had nothing to show. The moment you enabled it, a hidden program ran with your access and reached the shared drive you reach before Quayholt Protect caught it. It doesn't catch every one."
- `reply_ask`: "The reply came back within a minute: \"Yes, it's ours, please enable to view.\" It wasn't Fernside who answered."
- `report_dont_enable` (kept): "The version where you enabled it: a hidden program would have run as you, reaching whatever you can reach. Reporting it and leaving it shut left nothing to clean up."

security_alert
- `allow_it` (kept): "Allowing it let a hidden program run, quietly, one built to copy your saved passwords. Nothing looked wrong that afternoon; days later your saved password was used to sign in from a place you have never been."
- `scan_report`: "The scan found nothing, and nobody else heard about it. Whatever kept trying to start the file was still there, and by Friday the same file had reached two more desks."
- `keep_on_report` (edited): "The version where you clicked Allow: a hidden program would have run unseen and copied your saved passwords. Leaving it blocked and telling the service desk got the file blocked for everyone."

save_location
- `leave_on_desktop`: "The claims laptops locked that week each had a sheet like yours on the desktop, and the desktop isn't backed up. The team spent the weekend rebuilding them by hand."
- `usb_copy`: "On one locked claims laptop, the only other copy of a sheet like yours was on a stick left plugged in, so that was locked too. IT can't restore a stick, and the team rebuilt that sheet over the weekend."
- `move_to_drive` (edited): "The version where you left it on the desktop: a sheet kept only there was locked with its laptop and had to be rebuilt by hand. Yours was on the team drive, and came back on Monday as it was the night before."

`flipHeading` (the title over the montage) changes with it: see 3.4.

### 3.4 Inbox, concept panel, brief, heading and step-away copy

The fragment `AW/e19/defend.json` and `FULL` must agree on every shared key (`test/js/social-awareness-fragment-erb-parity.test.mjs:69,146-159,173-185` compares `strings` except `defendIntro` and `conceptPanel`, and the triage-set keys including `labels`). Each edit below names both places, and `TWIN` is regenerated from the fragment (`AW/gen_e8_e17_shells.py`).

1. Tick-list chips (`flagChips` in `AW/e19/defend.json`, regenerated into `TWIN`, and hand-copied into `FULL`) describe what is on screen:
   - `app_consent_grab`: "An app asking to read your mail or files"
   - `macro_enable_content`: "A document that needs content enabled to show anything"
   - `disable_security_software`: "A request to allow or override something the security software blocked"
   - `ransomware_note`: "A message saying files are locked and payment is wanted"
   Under the `awareness` profile a genuine item always gets full flag points (`public/break_escape/js/minigames/inbox-triage/triage-scoring.js:199-207`), so the change costs nothing on the Quayholt Files item. It is a wording fix only.
2. `labels.teamBadge`: "Problems reported or checked: {n}", in `defend.json:42` and `FULL:133`. `teamBadgeTitle` unchanged. The twin's badge changes with the regeneration.
3. Concept panel. The two shells differ on purpose: `TWIN` equals the fragment (`AW/e19/defend.json`, five cards), and `FULL` carries an extra attacker paragraph in card 4 (layer 0); the test requires the twin to equal the fragment and the full panel to share a run of eight words with it (`test/js/social-awareness-office-kit.test.mjs:1013-1026`).
   - `FULL` card 4, second paragraph, replaced: "To a real attacker, content enabled or a block allowed is a program running with the user's access, and a restart put off is a hole left open for one. The restart installs the update that closes the hole. A restart also stops running programs, but a program set to start again with the laptop survives it, so reporting fast is what lets IT find it and remove it."
   - The "gone for good" sentence, in `FULL` card 4 third paragraph and fragment card 5 ("What the choice costs"): "Depending on the choice, the team loses a weekend to rebuilds, claims work stops for hours, or a file kept only on the desktop has no copy to restore, so the real cost is the lost time, not just a locked screen." Regenerate `TWIN` from the fragment.
   - Card 2 ("install it and restart the same day") is unchanged and now matches beat 1.
4. Brief. The sentences from "First you make" to "Only the inbox is scored." become: "First you make the everyday calls anyone makes on a busy afternoon: a restart prompt, a browser banner offering an update, a document that wants you to switch something on, a warning from the security software, a file to save. You see what each call does as you go, then where they all led by the end of the day. After that you take the desk inbox one item at a time. Only the inbox is scored." Edit it in all three places that hold it: `FULL:5` (`scenario_brief`), `FULL:500` (`strings.brief`) and `defend.json:230` (`strings.brief`, which the parity test compares). `_defendOnly.brief` (`defend.json:250`) has no restart or montage sentences and is untouched. The ransomware heads-up sentence stays. Train C adds a sentence (5.3), in the same three places.
5. The montage heading and the hand-off line. `flipHeading` reads "Later that afternoon" in `defend.json:231` and `FULL:501`, and `ER/flip-view.js:220` draws it over the montage. The lines now run to Friday, the weekend and Monday, so it becomes "Where they led" in both files. `defendIntro` (`FULL:544`, exempt from the parity test) becomes "That's where the calls led. Now take the desk as it is: some of it ordinary, some of it trying to open a door. If you didn't start it, don't open it, and tell me." It is a kiosk string, not a voiced line.
6. `scopeNote` (`FULL:404`): unchanged in A and B. Train C sets it (5.3).
7. `strings.stepAway` (`FULL:496`, B's beat but A's file; lands in B): "Step away from the kiosk for a minute. Darren may want a word, and your place on the kiosk is saved." `stepAwayGo` unchanged and names the button. `stepAway` stays the first strings key (pinned at `social-awareness-office-kit.test.mjs:994`). `test/js/social-shell-step-away-copy.test.mjs:21-31` checks ca19 among 17 cards and fails any `stepAway*` or `worldBeat*` string matching `/look up|carry on/i`, so the copy must not use either phrase; B runs that test.
8. `docs/video/takes_ca19.md:13` quotes an older scope text and the old beat labels: fix with the t03 re-shoot, and update `tools/video/takes/ca19/t03_choices_reveal.mjs`, `t03b_choices_reveal_narrow.mjs` and `t03c_choices_narrow.mjs` for Check and Next.

### 3.5 Train A files

- `ER/consequence-sandbox.js`, `ER/episode-model.js`, `ER/episode-runner-minigame.js`, `ER/debrief-view.js`, the sandbox CSS block
- `scripts/validate_social/awareness.rb`, `scripts/scenario-schema.json`
- `test/js/social-awareness-fragment-erb-parity.test.mjs` (allow-list)
- `AW/e19/full_only.json`, `AW/e19/defend.json`
- `FULL` (hand-wired), `TWIN` (regenerated)
- both ca19 dungeon graphs (commit this scenario's; restore any other scenario's)

### 3.6 Train A tests

Node (`bin/test-js`; any new static import goes into every harness copy list):
- `test/js/social-episode-sandbox.test.mjs`: reveal off unchanged (button class, no chip); reveal on: Check, then chip text and `why`, then Next; the Better line shows the approved label on a partly and an open pick and not on a shut one; the beat is locked after Check; `getTestState` reports `phase` and `mark`; the last Check shows the count and sets `finished`; Esc after the last Check completes the stage; Esc mid-afternoon leaves it open and a reopen starts at beat 1.
- Episode model: `sandboxMarksOf` / `sandboxTallyOf` with no `sandbox` key, a mixed list, a `restart_tonight` pick (counts shut, not in the recap), an unmatched label (null), entries without `beat` (null), reveal off (null). `sandboxRecap.right` is the approved label when two options are safe. One case runs `completeStage` through `mistake` (with the patch the runner builds) and `flip`, then asserts the tally from post-flip state.
- Debrief: the tally line renders only with a non-null tally.
- New `test/js/validator-social-sandbox-reveal.test.mjs`: missing `why`; safe not `shut`; unsafe `shut`; two safe with no approved, and two approved; no `partly` anywhere; duplicate label; bad `reveal`; the longest-approved warning; reveal off still requires exactly one safe.
- `test/js/sandbox-dark-skin-css.test.mjs`: a case for the chip (dark surface, 2px border, no radius).
- `test/js/social-awareness-rule-of-thumb.test.mjs`, the fragment-erb parity test and `test/js/social-awareness-office-kit.test.mjs` (panel parity) green.
- Validator on both ca19 shells; `bin/rubocop scripts/validate_social/awareness.rb`.

Live proof (keyless server, `window.__test`, `throttleFps(20)`, one browser session, closed after; commit before testing):
1. Full shell, mixed run (open, half, both shut answers on beat 1 across two runs): screenshot one reveal panel per mark (the Better line on the open and half ones) and the count line. Also two cross-beat runs, each read as a whole montage for contradictions: restart now with leave on the desktop, and remind me tomorrow with move to the team drive. Finish the flip, **reload**, finish the inbox, screenshot the debrief count line; it matches the pre-reload count.
2. All-safe run: count reads 5 shut, 0, 0; `restart_tonight` on beat 1 is absent from the recap.
3. Close and reopen mid-reveal in the real overlay: back to beat 1.
4. Esc after the last Check: the flip stage is next.
5. Defend twin: debrief shows no count line; panel matches the fragment.
Then a Haiku live check of path 1.

### 3.7 Train A model per step

Build: Sonnet. Delta reviews: Sonnet, up to five rounds, minors only after round 5. Live check: Haiku. Banned-phrase grep before the hash.

## 4. Train B: Darren's restart

### 4.1 Kit set piece

`AW/office_kits/quayholt_insurance.json`, set piece `ca19_isolated_beside_running`, rebuilt on the ca05 ask pattern (`ca05_signin_prompt`) so that `step_away_defaults` (`AW/office_kit.py:231-315`) gives it the ask cue, the reply window, the `_t_done` timer counted from the ask, the `_t_done_out` backstop and the `game_loaded` re-arm copies.

Globals added: `kit_ca19_asked` (false), `kit_ca19_restart_choice` (""), `kit_ca19_restart_said` (false). Choice values: "", "asked" (set by the ink when the ask opens), `now`, `tonight`, `monday`, `silent`. All scalars (two booleans and one string), each written once like every other kit global; no list or map joins the synced state.

Timers (today the set piece has only `kit_ca19_t_done`, on `kit_ca19_out`, 12000 ms, condition `!globalVars.kit_ca19_done`):
- Add `kit_ca19_t_there`, the fallback for Niamh's arrival: `startOnGlobal: kit_ca19_out`, `delayMs: 12000`, condition `!globalVars.kit_ca19_there`, `setGlobal: { kit_ca19_there: true }`. Today `kit_ca19_there` is set only by Niamh's `npc_arrived` mapping, gated on `kit_quiet`. Timers resume after a reload (`public/break_escape/js/ui/scenario-timer.js:92-120`) but the `patrolOverride` walk is a once-only mapping on `kit_ca19_out` and does not run again, and the re-arm records need `kit_ca19_there === true` (`AW/office_kit.py:203`). Without this timer, a reload between the step-away and Niamh's arrival means no ask, no cue and no choice: the backstop ends the beat and Anjali never says a restart line. ca05 has the same timer (`kit_ca05_t_there`, 4000 ms) and its own `chg_out_sets_ca05_there`. The builder times Niamh's walk on the live map and uses 12000 ms, or the walk time plus 4000 ms if the walk is longer than 8 s. If the timer wins, Niamh's `chg_ca19_there` resume runs as it does today; her arrival bark still plays when she gets there (it does not read `there`).
- Add `kit_ca19_t_tail`: `startOnGlobal: kit_ca19_asked`, `delayMs: 20000`, condition `globalVars.kit_ca19_restart_choice === ''`, `setGlobal: { kit_ca19_restart_choice: "silent" }` (ca05's tail, same shape). `step_away_defaults` resets its delay to the reply window (45000).
- The existing `kit_ca19_t_done` is converted by `step_away_defaults`: start on `kit_ca19_asked`, delay `max(12000-20000, 20000) + 45000` = 65000, plus the backstop `kit_ca19_t_done_out` (start on `kit_ca19_out`, 125000, condition `!globalVars.kit_ca19_done && globalVars.kit_ca19_asked !== true`).

Darren's mappings. The kit merge keys records by `_kitKey` and keeps a kept key at its index (`keyed_plan`, `AW/office_kit.py:985-1010`). His list today: `chg_ca19_out`, `chg_ca19_out_2`, `chg_ca19_there_sets_ca19_done`, `chg_ca19_done`.
- `chg_ca19_there_sets_ca19_done` stays at index 2, retired in place in the shape `merrin_sallow.json:361-366` uses, which the kit test's allow-list accepts (`social-awareness-office-kit.test.mjs:300-301`: `_comment`, not `_note`): `_kitKey`, a `_comment` saying why (for example "Retired 2026-12-04: Darren's second line no longer ends the beat; the restart answer does. Kept inert so later once-only records keep their index."), `eventPattern: "global_variable_changed:kit_ca19_there"`, `condition: "data.retired_2026_12_04 === true && value === true && globalVars.kit_ca19_out === true"`, `onceOnly: true`. No bark, no `setGlobal`, no `delayMs`.
- Appended last, in this order (copies of ca05's records):
  1. `chg_ca19_there_sets_ca19_asked`: on `global_variable_changed:kit_ca19_there`, condition `value === true && globalVars.kit_ca19_out === true && globalVars.kit_quiet === true`, `onceOnly`, `delayMs: 4500`, `setGlobal: { kit_ca19_asked: true }`.
  2. `chg_ca19_there_knot_ca19_restart`: same event and `delayMs: 4500`, condition as above plus `&& globalVars.kit_ca19_restart_choice === ''`, **literal `bark`** (the ask line, 6.1) **and** `targetKnot: "ca19_restart"`. `step_away_defaults` treats a mapping as the ask's twin only when it has both (`AW/office_kit.py:281-282`); without the bark it would get no `whenPerceivable` and no re-arm copy.
  3. `conversation_closed_darren_price_sets_ca19_restart_choice`: on `conversation_closed:kit_darren_price`, condition `globalVars.kit_ca19_restart_choice === 'asked' && globalVars.kit_ca19_out === true`, `onceOnly`, sets `silent`.
  4. `chg_ca19_restart_choice_sets_ca19_done`: on `global_variable_changed:kit_ca19_restart_choice`, condition `value !== '' && value !== 'asked' && globalVars.kit_ca19_out === true && !globalVars.kit_ca19_done`, `onceOnly`, `delayMs: 4000`, sets `kit_ca19_done: true`.
  5. `chg_ca19_done_sets_ca19_restart_choice`: on `global_variable_changed:kit_ca19_done`, condition `value === true && globalVars.kit_ca19_out === true && globalVars.kit_ca19_restart_choice === 'asked'`, `onceOnly`, sets `silent`.
  `step_away_defaults` appends the re-arm records after these. With 3 and 5, "asked" never outlives the beat, so the ink and Anjali only branch on the four answers.
- Darren's PC `kit_ca19_running`: `interactable: true`; sprite stays `pc1` in every state (no padlock beside Niamh's isolated PC); `observations` "Darren's workstation."; `observationVariants`, first match wins, each a single term or `&&` terms, never `||` (conditional text splits on `&&` only, `public/break_escape/js/utils/conditional-text.js:75-76`; the kit chain test rejects `||`, `social-awareness-office-kit.test.mjs:416-419`). Two outcomes that share text get two entries:
  1. `globalVars.kit_ca19_restart_choice === 'now' && globalVars.kit_ca19_done === true`: "Darren's workstation, back at the sign-in screen, updates installed."
  2. `globalVars.kit_ca19_restart_choice === 'now'`: "Darren's workstation, restarting to install its updates."
  3. `globalVars.kit_ca19_restart_choice === 'tonight'`: "Darren's workstation, switched on, with a note on the keyboard: \"Restart set for tonight. Leave on.\""
  4. `globalVars.kit_ca19_restart_choice === 'monday'`: "Darren's workstation, still running. \"Restart pending\" in the corner."
  5. `globalVars.kit_ca19_restart_choice === 'silent'`: the same text as 4.
  `done` follows a `now` answer by four seconds, so entry 2 shows for those four seconds and entry 1 from then on. Every variant reads only `restart_choice` and `done`, both allowed (4.5).
- Update `AW/office_kits/ledger/ca19_malware_and_updates.json` through the normal apply step. Run `tools/check_mapping_index_drift.rb main`.

### 4.2 Ink

`scenarios/_office_kit/ink/darren_price_ambient.ink` (shared by every Quayholt episode and the ca19 twin, which sets `kit_ep: "ca19"` and none of the new globals):
- Declare `VAR kit_ca19_out = false`, `VAR kit_ca19_asked = false`, `VAR kit_ca19_restart_choice = ""`, `VAR kit_ca19_done = false`.
- In `start`, after the ca10 check (`:20-22`) and before `kit_defend_done`: `{ kit_ca19_asked || (kit_ca19_out && not kit_ca19_done): -> ca19_restart }`.
- New knot `ca19_restart`, modelled on `ca05_prompt` (`:94-118`): sticky-knot comment; a resolved choice or `kit_ca19_done` goes to `ca19`; the ask line (identical to the bark text, one audio clip); sets "asked" on first open; four choices, each with `#exit_conversation`. The `[Say nothing]` choice is written `\[Say nothing\]`.
- Knot `ca19`, three branches:
  - choice is "" (the twin, or before any ask): today's two lines, unchanged (`:84-90`).
  - `now` or `tonight`: the after-line for that answer (6.1). The `now` line describes the finished state, matching Darren's PC once `done` has fired; a click in the four seconds before `done` also gets it, which is accepted.
  - `monday` or `silent`: the pending line (6.1).

`scenarios/_office_kit/ink/niamh_doherty_ambient.ink`: unchanged.

### 4.3 Anjali

`scenarios/ca19_malware_and_updates/ink/anjali_rao.ink` (full shell only):
- Declare `VAR kit_ca19_restart_choice = ""` and `VAR kit_ca19_restart_said = false`.
- The restart line (8 or 9 in 6.1) lives in one small tunnel knot, `ca19_restart_line`, called with `-> ca19_restart_line ->`; it says the line for the answer and sets `kit_ca19_restart_said = true`. The guard is `kit_ca19_restart_choice != "" && kit_ca19_restart_choice != "asked" && not kit_ca19_restart_said`.
- `hub` plays it after the post-inbox verdict and before the habit line, so the first visit after the step-away reads in order: the verdict about the inbox, then Darren's restart, then the habit to keep. Concretely, inside the `kit_defend_done && not kit_ca19_host_said` branch, call the tunnel between the verdict block and the "Restart when the machine asks" line.
- A learner who talked to Anjali before the step-away has already heard the post-inbox block. The second branch of the `hub` chain gains a case ahead of the `episode_e19_malware_and_updates_defend_complete` case: `kit_defend_done && kit_ca19_host_said && <guard>` calls the tunnel alone. Nothing falls through into a second verdict or a repeat of the habit line.
- Line `:47` ("Every choice was the normal busy-afternoon one...") is keyed on the inbox (`kit_key_caught` false) but reads as a verdict on the afternoon, which is now marked. Replace it with the inbox-only line in 6.1. The ca19 key item in the kit row is `e19_ransom_note`, Leo Brennan's 14:05 "Help, my screen's locked" (`AW/office_kits/episodes.json:420`), which the new line names.

### 4.4 Train B files

- `AW/office_kits/quayholt_insurance.json`, `AW/office_kits/ledger/ca19_malware_and_updates.json`
- `scenarios/_office_kit/ink/darren_price_ambient.ink` and `.json`
- `scenarios/ca19_malware_and_updates/ink/anjali_rao.ink` and `.json`
- `FULL` (kit apply, `stepAway` copy)
- `test/js/social-awareness-office-kit.test.mjs`
- `TWIN` only if the kit apply touches it (it should not)
- both ca19 dungeon graphs

### 4.5 Train B tests

Update these pins on purpose, with a comment in the test saying why, before running anything:
- `test/js/social-awareness-office-kit.test.mjs:1045-1047` (the W3 shape test: `kit_ca19_t_done` starts on `kit_ca19_out`): for ca19, assert `kit_ca19_t_done` starts on `kit_ca19_asked` (delay 65000) and `kit_ca19_t_done_out` starts on `kit_ca19_out` (delay 125000) with condition ending `&& globalVars.kit_ca19_asked !== true`, mirroring the W5 assertions at `:1776-1779`. Add `kit_ca19_t_there` (start `kit_ca19_out`, 12000, condition `!globalVars.kit_ca19_there`, sets there) and `kit_ca19_t_tail` (start `kit_ca19_asked`, 45000 after defaults, condition `globalVars.kit_ca19_restart_choice === ''`, sets `silent`).
- `:1071-1074` (ca19 partner bark sets done on `kit_ca19_there`): replace with the ask wiring: the asked mapping, its twin with both `bark` and `targetKnot`, both with `whenPerceivable` after defaults; the two silent mappings; the choice-to-done mapping; re-arm records last; the retired record at index 2 in the `merrin_sallow.json:361-366` shape (fields within the allow-list at `:300-301`).
- `:1140-1141` ("the running machine never changes"): now asserts `pc1` with no `spriteVariants`, and five `observationVariants` (now with done, now, tonight, monday, silent) that read only `kit_ca19_restart_choice` and `kit_ca19_done`, contain no `||` (the rule at `:416-419` stays as it is), and put the two `=== 'monday'` and `=== 'silent'` entries side by side with the same text.
- `:1145-1152` (allowed globals `kit_ca19_(out|there|done|at_tray)`): for ca19 also allow `asked` and `restart_choice`. The timer-start check in the same test sees `kit_ca19_asked`.
- `test/js/social-shell-step-away-copy.test.mjs`: run it. The new `stepAway` copy must pass its `/look up|carry on/i` ban (3.4 item 7).
- Keep ca19 in the W3 table (`:885`): Niamh's watched walk is still the look-up. Its W4/W5 neighbours need fields (panel entries, moved sprite, walks) that describe a different shape.

Then:
- `AW/test_office_kit.py`, `AW/test_kit_ledger.py`, `AW/test_office_kit_caught_verdicts.py`; `tools/check_mapping_index_drift.rb main`.
- Ink compile; every Darren and Anjali route in both ca19 shells (route runner, max run 9): talk to both after the inbox and before the ask; each of the four answers; an ask left to lapse; open the ask and walk off (conversation_closed to `silent`); ask open when `done` fires; Anjali first visit after the answer (verdict, restart line, habit line in that order, each once); Anjali visited before the ask and again after (restart line alone, no repeat verdict or habit line).
- Validator on both shells; `test/js/social-awareness-office-kit.test.mjs` green.

Live proof (as in 3.6, commit first):
1. Each of the four answers: look at Darren's PC, talk to Darren, talk to Anjali; screenshot each. The PC sprite is `pc1` in every case, and the `now` PC reads "back at the sign-in screen, updates installed" after the four seconds.
2. Pre-ask chat with Darren and Anjali: today's lines, no restart line.
3. Reload while the ask is waiting: the cue and the ask bark both come back (re-arm); answer, and the outcome holds after a second reload.
4. Reload during Niamh's walk, before she arrives: the ask still comes (the `kit_ca19_t_there` timer), the cue and the bark fire, and the beat can be answered.
5. Open the ask in the ink (choice reads `asked`), reload, then answer: the answer is taken, `done` follows, and the PC and Anjali follow it.
6. Defend twin: talk to Darren after the inbox: today's line.
Then a Haiku live check of path 1 (`now`) and `monday`.

### 4.6 Train B model per step

Build: Sonnet. npc-dialog-review (Sonnet) on the lines in 6.1 only, before TTS; its brief names the dialect question in 6. TTS for the lines in 6.1. Delta reviews: Sonnet, up to five rounds. Live check: Haiku. Ink routes before the hash.

## 5. Train C: the crew's seat (owner's pick; default scene below)

Lands after B. If the owner picks ca08's takeover clock, the content in 5.3 carries over and 5.2 is re-planned for that scene in a short follow-up.

### 5.1 Scene

ca17's look-round (`play.scene: "shared-desk"`, look mode; `SD/shared-desk-model.js`): click round a desktop; each click says what it gets the crew and may add to the tracker; then one move or "take nothing more". The laptop belongs to an unnamed claims handler, not Leo, so the 14:05 inbox item keeps its judgement. Nothing locks the laptop unless the learner's move does, so every move has its own result.

### 5.2 Engine (opt-in; ca17 and `test_shared_desk` unchanged)

`SD/shared-desk-model.js`:
- `cleanLookConfig` (`:38-71`) keeps each prize's `relies` (today it drops it).
- Optional strings `usedLabel` ("You used: {list}.") and `unseenLabel` ("Also there, though you didn't look: {list}."). New pure `usedLines(state)`: for a landed send whose prize has `relies`, the labels of relied layers the learner found, then the rest under `unseenLabel`. No `usedLabel`: nothing.
- `summaryLines` adds the used lines after the prize summary.
- Optional `yours: { <beatId>: { open?, partly?, shut? } }` and pure `yoursLines(cfg, afternoonMarks)`: in key order, the line for each beat's mark (beats missing from the marks are `shut`). Null marks: nothing. Heading `yoursHeading`.
- `pickLabel`, `sendLabel`, `trackerLabel` are already overridable (`DEFAULT_LOOK_TEXT`, `:25-33`).

`ER/episode-runner-minigame.js` (play launch, about `:1418-1424`): add `afternoonMarks: sandboxMarksOf(this.episode, this._readState())` beside `unsafeBeats`. A launch param, never saved.

`SD/shared-desk-minigame.js`: draw the used lines and the `yours` block with textContent.

Validator (`shared_desk_look_checks`): `yours` keys are mistake beat ids; values hold only `open`/`partly`/`shut` with non-blank strings; a beat that has an option with a mark needs a line for that mark (ca19's `yours` has a line for every mark on all five beats, `fake_update` included). `usedLabel` with no prize `relies` is a warning.

No `landedGlobal` (optional after the flip, `awareness.rb:822-825`). No new global.

### 5.3 Content (`AW/e19/full_only.json` `play`, hand-wired into `FULL`)

`stages` gains `play` after `flip`. `stepLabels.play`: "Their side". `strings.stages.play`: heading "Their side"; text "That's the afternoon from your desk. Now take the other seat. You run a crew that locks companies' files and asks to be paid. Your program is already on one Quayholt laptop."; button "Take their seat".

params:
- `heading`: "A claims laptop at Quayholt, 13:30"
- `intro`: "Your program came in at ten past one, on a credit note the claims handler enabled. They aren't careless: a deadline, and pop-ups that wouldn't stop. Your program runs as them. Laptops that have restarted since last month's update don't have the hole you'd use to reach them. Look round, then choose one move."
- `pickLabel` "Look round, then choose one move"; `sendLabel` "Make this your move"; `trackerLabel` "What you've found"; `usedLabel`, `unseenLabel` as 5.2; `yoursHeading` "Your own laptop this afternoon".
- layers: `access` "Their access"; `missedfix` "An update put off"; `allowed` "A file allowed past Protect"; `macro` "Enabled content"; `desktop` "A file on the desktop"; `saved` "Saved passwords"; `backup` "A copy you can't reach".
- items (look lines say what each gets the crew, never a move's result):
  - `acct` user, taskbar, finds access: "Signed in: Claims" / "Your program runs as this user. Whatever they can open, you can: their mail, their files, the Claims team drive."
  - `updates` app, taskbar, finds missedfix: "Updates: restart pending since Monday" / "This laptop hasn't installed last month's update. Its public notice said which hole it closes, so you know what to look for on other laptops that haven't restarted."
  - `shield` shield, taskbar, finds allowed: "Quayholt Protect: 1 file allowed" / "Protect blocked your helper twice. The third time the user clicked Allow, so it leaves your helper alone."
  - `backup` app, taskbar, finds backup: "Backup: Claims team drive, nightly 02:00" / "The team drive is copied every night to a store this laptop can't reach or change."
  - `doc` file, finds macro: "Credit_note_FC2291" / "Your way in. It shows nothing until someone enables content."
  - `sheet` file, send, finds desktop: "Claims_Q3_working" / "Three weeks of work, saved on the desktop."
  - `drive` dir, send, finds access: "Claims team drive" / "This user can open it, so you can. Every claim the team has worked on."
  - `browser` web, send, finds saved: "Browser: 14 saved passwords" / "Fourteen sign-ins saved in the browser: the claims system, email, a supplier portal."
  - `floor` dir, send, finds missedfix: "Other laptops on this network" / "Six other laptops. Four have restarted since last month's update; two have put it off for days."
- prizes (three land, one fails):
  - `drive`, lands false, relies [access]: "You locked the Claims team drive. Quayholt restored last night's copy from the store you couldn't reach. They lost a morning's work, and nobody paid. IT found your program after a report that afternoon."
  - `sheet`, lands true, relies [macro, access, desktop]: "You locked Claims_Q3_working. It was the only copy. Quayholt didn't pay; the team rebuilt three weeks of work by hand."
  - `browser`, lands true, relies [allowed, access, saved]: "You copied 14 saved passwords. Rebuilding the laptop doesn't change them; a week later one signed in to the supplier portal from somewhere the user has never been."
  - `floor`, lands true, relies [missedfix, access]: "By a quarter to two you had reached the two laptops that had put their restart off, and locked them. The four that had restarted held."
- leave: label "Take nothing more" / summary "You took nothing more. That afternoon IT found your program after a report and took the laptop off the network. Restarting won't clear a program set to start again with the laptop; IT rebuilt it."
- `summaryLast`: "The moves that worked all came from ordinary choices on a busy afternoon: an update put off, content enabled, a block allowed, a file left on the desktop."
- `summaryFooter`: "Real crews often copy what they can first and lock as much as they can reach, sometimes days after getting in. Here you get one move."
- `yours` (standalone lines; none refers to an item the learner may not have opened, and each cites only the learner's own pick on that beat):
  - `restart_prompt`: open "You put your own restart off too. A laptop still waiting on last month's update is one a crew can reach." / shut "Your laptop took last month's update on time, so it didn't have the hole a crew would use."
  - `fake_update`: open "You ran a 'browser update' from a web page too, so a program like this one could be on yours." / partly "Your download sat unrun on your laptop until the service desk removed it." / shut "You closed the banner, so nothing from it reached your laptop."
  - `enable_content`: open "You enabled your credit note too, so a program like this one ran on your laptop as well." / partly "You didn't enable it, but your reply went to whoever sent it, and they answered yes." / shut "You left the credit note shut, so nothing ran from it on yours."
  - `security_alert`: open "You clicked Allow too, so Protect stopped watching that file on yours." / partly "Your scan found nothing and the service desk wasn't told, so nobody else was protected from the file, and whatever kept starting it was still there." / shut "You told the service desk, so IT blocked that file for everyone else."
  - `save_location`: open "Your spreadsheet was on your desktop too, with no copy IT could restore." / partly "Your spreadsheet's only other copy was on a stick. IT can't restore a stick, and one left plugged in can be locked along with the laptop." / shut "Your spreadsheet was on the team drive, so it would come back as it was the night before."

The thinking moment: three moves land and one fails, and the one that fails looks biggest. The `backup` item is on the taskbar for anyone who looks; the `drive` summary states the restore whichever items were opened, so no line depends on an item the learner skipped. The `sheet` move is a real trade: it lands only because the file had no other copy, and no other branch locks it.

Brief (in the same three places as 3.4 item 4): after "then where they all led by the end of the day." insert "Then you sit in the attacker's seat for a few minutes." `scopeNote`: "Training day at Quayholt Insurance. In scope: your own choices at the desk this afternoon, a look from the other side, and the desk inbox. Nothing you do here leaves the game, and nothing here is real malware."

### 5.4 Train C files

- `SD/shared-desk-model.js`, `SD/shared-desk-minigame.js`, `ER/episode-runner-minigame.js`, `ER/episode-model.js` (export)
- `scripts/validate_social/awareness.rb`, `scripts/scenario-schema.json` (play `yours`, labels, prize `relies`)
- `AW/e19/full_only.json`, `FULL` (`stages`, `play`, `stepLabels`, `strings.stages.play`, brief, `scopeNote`)
- both ca19 dungeon graphs; `docs/video/takes_ca19.md` note

### 5.5 Train C tests

- `test/js/social-shared-desk.test.mjs`: `relies` kept; `usedLines` all found / some / none / no `usedLabel` (ca17 shape: nothing); `yoursLines` for null, {}, all open, mixed; ca19's real `yours` block passes the validator rule above.
- `test/js/social-play-stage.test.mjs`: ca19 launches shared-desk with `afternoonMarks` from a saved `sandbox` list after the flip; a reload before the play stage gives the same marks; a `restart_tonight` pick gives `shut`.
- `test/js/validator-social-shared-desk.test.mjs`: `yours` with an unknown beat, an unknown mark key, a missing partly line.
- Validator on both shells; ca17's twin and `test_shared_desk` validate unchanged.
- Live proof: one all-unsafe and one all-safe run; screenshot each summary (drive, sheet, browser, floor, leave) and the `yours` block; one run with `floor` and `backup` never opened, reading every shown line for a reference to them; reload after the flip and before the play stage.

### 5.6 Train C model per step

Build: Sonnet. Content check against the timeline in 2: Sonnet. Delta reviews: Sonnet, up to five. Live check: Haiku.


## 6. Voiced lines

Kiosk, sandbox, montage, "Better" and scene text are not voiced (`defendIntro` and `flipHeading` are kiosk strings). 10 new or changed lines, all in train B. npc-dialog-review on these only, then TTS.

Dialect is left to that review: "Champion" (line 4) and "I've the quarterly claims open" (line 1) sit oddly against Darren's stated Bristol and West Country voice in `FULL`'s Darren `voice.style`. The review brief names both lines. The wording below is the draft it starts from.

### 6.1 Lines

Darren Price (existing voice), knot `ca19_restart`, also the twin bark's literal text:
1. "Mine wants to restart again, and I've the quarterly claims open. It only came through yesterday. Can it wait till Monday?"

Choices (player, not voiced), similar length, the approved one not first: `monday` "Monday's fine. It's only an update."; `now` "Save the claims and restart it now."; `tonight` "Set it for tonight and leave it on."; `[Say nothing]` (`silent`, written `\[Say nothing\]` in the ink).

Darren's replies:
2. `now`: "Fair enough. Saving now."
3. `tonight`: "Tonight, then. I'll leave it switched on."
4. `monday`: "Champion. Monday it is." `#delivery: relieved`

Darren, knot `ca19`, after an answer:
5. `now`: "Restarted, and the updates are in. I'm back at the sign-in screen."
6. `tonight`: "It's set to restart tonight, and I'm leaving it on."
7. `monday` or `silent`: "Still says restart pending. Monday, unless it does it itself first."

Anjali Rao (existing voice), restart line (tunnel knot, said once, between the inbox verdict and the habit line):
8. `now` or `tonight`: "You got Darren's restart sorted today. That's one less laptop with the hole in it."
9. `monday` or `silent`: "Darren's still waiting on his restart. A laptop like that is exactly what they look for, so I'll have a word."

Anjali, post-inbox block, replacing `anjali_rao.ink:47`:
10. "Leo's locked screen didn't reach me straight away this time, and that delay is what cost claims work and a weekend of rebuilds."

Line 9 is said whether the learner answered Monday or said nothing; it reports Darren's state and blames no one. Line 10 speaks only about the inbox item the learner did not report. Lines 5 and 6 say nothing about Niamh or the learner, so an early click, before Niamh's bark has played, still reads cleanly.

Unchanged and still voiced: Niamh's step-away bark (t07), Niamh's `ca19` lines, Darren's existing `ca19` lines (now the not-asked branch), Anjali's other lines. Darren's old step-away bark ("Mine's still running...") is retired; its cached audio is left alone.

## 7. Build order

| Train | Contents | Builder | Reviews | Lands |
|---|---|---|---|---|
| A | section 3 | Sonnet | Sonnet delta, up to 5 | first |
| B | section 4, then dialogue review and TTS of 6.1 | Sonnet | Sonnet delta, up to 5; npc-dialog-review before TTS | after A, merging main first (both touch `FULL`) |
| C | section 5, after the owner's pick | Sonnet | Sonnet delta, up to 5 | after B |

Each train: commit on its branch with explicit paths, run its tests on the committed tree, ink routes before the hash, rubocop on touched Ruby, the banned-phrase grep, `tools/check_mapping_index_drift.rb main` (B), then send the hash to CA0. After A, re-shoot t03; after B, re-shoot t07; tell VID2 each time. After C (or after B if the owner holds C), a blind persona replay (Graham, Sonnet) scored on the rubric with time per stage.


## 8. Predicted rubric score (Graham persona; before = 24)

Rubric: `tmp/handover/ac0/CA_FUN_USP_RUBRIC.md`. Release bar: no item at 0, total at least 26 of 39, and A1 at 3. Each train must hold A1 at 3 on its own.

| Item | Before | A | A+B | A+B+C | Reason |
|---|---|---|---|---|---|
| F1 Early hook | 2 | 2 | 2 | 2 | Opening unchanged; first reveal about a minute in |
| F2 Thinking | 2 | 3 | 3 | 3 | Half-shut options; approved slots vary (2, 1, 3, 1, 3) and the argued clause sits on open, partly and approved labels alike, so the label gives nothing away; beat 1 is no longer a trick because tonight counts; C adds the backup choice |
| F3 Choices matter | 2 | 2 | 3 | 3 | A: marks, montage, count; B: Darren's PC (worst outcomes included) and two people's lines change with the answer |
| F4 Characters | 1 | 1 | 2 | 2 | Darren asks and reacts; Anjali speaks to the outcome |
| F5 Pace | 1 | 2 | 2 | 2 | About 13, 14 to 15, then 18 minutes; 3 needs "it flew by" |
| F6 Replay | 1 | 1 | 1 | 1 | Nothing invites a second run |
| O1 Attacker's seat | 1 | 1 | 1 | 2 | Only C gives the learner an attacker's step; one move keeps it at 2 |
| O2 Why it works | 1 | 2 | 2 | 3 | A's `why` lines name the mechanism and a "Better" line follows a mistake; C adds "You used" and the backup |
| O3 Transfer | 3 | 3 | 3 | 3 | Monday card and habit unchanged; Darren is a new live case |
| O4 Tone | 2 | 2 | 2 | 2 | Softer montage; the handler isn't blamed; Anjali's line no longer blames the afternoon |
| A1 Accuracy | 3 | 3 | 3 | 3 | See the gate below |
| A2 Safe detail | 3 | 3 | 3 | 3 | Pattern level only |
| P1 Applies it | 2 | 2 | 2 | 2 | Darren is a new case with an outcome in the room; 3 if the learner reads his PC and both paths show |
| Total | 24 | **27** | **29** (28 to 30) | **31** (29 to 33) | |

A1 gate, train by train. Each train holds A1 at 3 only if its own accuracy edits land with it:
- A: the scan option says repeated blocks mean something keeps starting the file, and a scan that finds nothing doesn't prove the block worked (B4 `why` and montage); the restart prompt reads as "finish installing", matching the notice (B1 `why`); the montage never says the learner's laptop was locked unless the learner's own beat 1 pick says so, and never assumes a stick was left plugged in (3.3). Without these, A1 is 2 and A fails the gate.
- B: Darren's PC and lines agree with each other in the four seconds either side of `done`, and say nothing the learner didn't cause; Anjali's lines name the true key item (`e19_ransom_note`).
- C: "restart pending since Monday" agrees with the three-day rule; every `yours` line, including `fake_update`, cites only the learner's own pick.

A alone clears the bar (27, with A1 at 3). B adds a consequence in the world. C is what moves O1 and O2.

## 9. Open owner questions

1. Crew stage: the ca17 shared-desk look-round (default, this plan) or ca08's takeover clock. On the owner form as `ca19_crew`. A and B do not wait for it.
2. Marked feedback (reveal mode) is ca19 only by default. Keep it ca19 only, or also plan it for ca15, ca16 and ca20 after a ca19 playtest? Until then the course shows the sandbox two ways.

## Appendix: checked and kept

Checked against the code in this worktree (branch `design/ca19-attacker`).

Accepted as found:
- The ask's twin needs both `bark` and `targetKnot` (`AW/office_kit.py:281-282`); ca05's twin has both, and ca05 resolves "asked" with a `conversation_closed` mapping and a `done` mapping (`quayholt_insurance.json`, `ca05_signin_prompt`, Darren's last records). Copied in 4.1. ca05 also carries a fallback `kit_ca05_t_there` timer (4000 ms from out); ca19 gets the same (12000 ms).
- `social-awareness-office-kit.test.mjs` pins the old ca19 beat at `:1045-1047`, `:1071-1074`, `:1140-1141` and `:1145-1152`, and rejects `||` in variants (`:416-419`). All are named in 4.5. Its mapping allow-list takes `_comment`, not `_note` (`:300-301`).
- Conditional text splits on `&&` only (`public/break_escape/js/utils/conditional-text.js:75-76`): a `||` term evaluates false, so two outcomes with the same text need two entries.
- `anjali_rao.ink:47` speaks about every choice while keyed on the inbox. Replaced (line 10).
- `strings.sandbox` is closed (`scenario-schema.json:4257-4266`). Six keys added (`check`, `better`, `markShut`, `markPartly`, `markOpen`, `tally`).
- The parity test compares `strings.brief` and the triage-set `labels` between `AW/e19/defend.json` and `FULL`, and exempts only `defendIntro` and `conceptPanel`. Every shared edit is made in both (3.4).
- `test/js/social-shell-step-away-copy.test.mjs:21-31` bans `/look up|carry on/i` in ca19's `stepAway*` strings. The new copy avoids both.
- A genuine item always gets full flag points under `awareness` (`triage-scoring.js:199-207`). The chip "costs a point" claim is dropped.
- `finished` is set only by the last click (`consequence-sandbox.js:57,164`). Fixed in 3.1.
- `t03c_choices_narrow.mjs` and the ca16 proofs click `.epr-sbx-confirm`. The class stays on the reveal-off path.
- The 15:30 notice says "after three days it will restart itself at 19:00" (`AW/e19/defend.json`, `e19_device_update`) and "Restart within a day to finish". The restart prompt and the crew's "restart pending since Monday" agree with it. Darren's ask says the prompt came yesterday; his pending line allows for the forced restart.
- The flip view draws `strings.flipHeading` over the montage (`ER/flip-view.js:220`).

Changed on the way:
- Beat 1 rule. Making tonight `safe: false` with `mark: shut` was rejected: the recap skips only safe picks (`episode-model.js:471`) and the montage tags by `safe` (`flip-view.js:188,194`), so tonight would show as a mistake. Two safe options with one `approvedRoute` is used instead; the validator's "exactly one safe" rule (`awareness.rb:1470`) relaxes only under reveal, and `sandboxRecap.right` reads the approved option.
- Moving ca19 out of the W3 test table was not taken: W4/W5 rows carry fields for a different shape (`social-awareness-office-kit.test.mjs:887-930`). The pins are updated in place and a ca19 ask case added.
- Darren's `now` state: the PC says "restarting to install its updates" for the four seconds before `done`, then "back at the sign-in screen, updates installed". One story, `pc1` sprite.
- A fixed 15:45 spread from another desk was not used. The spread inside the day happens only on the `floor` move, at 13:45, before Leo's 14:05 report; the montage's restart harm moves to Friday morning and follows the learner's own choice.
- A `blockedBy` engine field for the drive was not added. The drive summary always states the restore, so the thinking moment needs no line about an unopened item.
- The crew laptop is an unnamed claims handler's, not Leo's, and nothing locks it unless the learner's move does. This removes the spoiler of the 14:05 item and gives `sheet` a real result.
- The concept panel is not identical in the fragment and the full erb: the full erb's card 4 carries an extra attacker paragraph, the twin must equal the fragment, and the full erb must share a run of eight words with it (`social-awareness-office-kit.test.mjs:1013-1026`). 3.4 edits each where it lives.
- The play launch params sit at about `episode-runner-minigame.js:1418-1424`.

## Changelog from v3

By topic.

- Darren's PC text for Monday and for silence: the single `||` entry is two entries with the same text; a new variant covers `now` once `done` has fired. The kit test's `||` rule and variant pins are updated (4.1, 4.5).
- Retiring Darren's old reply record: now uses the `_comment` shape and the retired-condition form that `merrin_sallow.json` and the test allow-list accept (4.1).
- Timers and pins: the W3 shape test at `:1045-1047` is named, with the new `_t_done`, `_t_done_out`, `_t_there` and `_t_tail` assertions (4.5). A fallback `kit_ca19_t_there` timer means a reload during Niamh's walk still gets the ask; two reload proofs added (4.1, 4.5).
- Step-away copy: no longer says "Look up", so the 17-card copy test passes; that test is listed (3.4, 4.5).
- Parity with the fragment: the brief, the team badge and the montage heading are edited in `defend.json` as well as `FULL`, and `TWIN` is regenerated (3.4).
- Montage heading and hand-off line: "Where they led" and "That's where the calls led", since the lines now run to Monday (3.4).
- Montage consistency: beat 5's lines no longer depend on the learner's own laptop or on a stick being left plugged in; beat 1's lines cite only the learner's pick; a new subsection (2.1) sets the rules and works two mixed runs. The timeline says IT isolates Niamh's laptop only, and a mixed-run live proof is added (3.6).
- Scan option: the reason and the montage now say that repeated blocks mean something keeps starting the file, and that a scan which finds nothing doesn't prove the block worked or show where the file came from (3.2, 3.3).
- Train C's `yours` block: a `fake_update` entry for every mark, a `partly` scan line that matches the corrected scan wording, a stick line that doesn't assume it was left plugged in, and "restart pending since Monday" (5.3).
- Approved-option slots and label clauses: the beat 2 order changes so the approved option isn't in slot 2 twice running; the argued clause is trimmed from two open labels and added to one approved label (3.2).
- Beat 1 wording: "has downloaded, but doesn't finish installing until the laptop restarts"; the restart montage lines no longer contradict themselves or credit an action the learner didn't take (3.2, 3.3).
- Darren's `now` PC after the restart says so; his lines 5 and 6 no longer mention Niamh or credit her (4.1, 6.1).
- Anjali's restart line sits between the inbox verdict and the habit line, in a tunnel so it exists once; a learner who visited her earlier gets it alone (4.3).
- A "Better: ..." line after a half-shut or open pick, taken from the approved option (3.1, 3.6).
- Voiced lines: still 10; lines 5 and 6 reworded; the dialect question is left to the dialogue review (6).
- Rubric prediction: the same totals, with the A1 gate spelled out per train (8).
