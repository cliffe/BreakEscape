# ca19 attacker stage plan: review round 1

Reviewer: opus55, 4 Dec 2026. Plan reviewed: `PLAN.md` at 5d3777e210 (branch `design/ca19-attacker`). Read against the p_ca19 playtest, the CA fun/USP rubric and the code on this branch. Paths are relative to the worktree root.

Counts: **1 blocker, 7 major, 15 minor.**

## Blocker

### B1. The debrief tally reads `mistakeChoices`, which the flip deletes
Plan 2.1 says `sandboxTally` is "computed from the saved `mistakeChoices`" and the debrief shows "Your afternoon: {score} of {total} doors shut".
- `public/break_escape/js/minigames/episode-runner/episode-model.js:746-749`: `completeStage(..., 'flip')` runs `delete next.mistakeChoices`. The header at :717 says so ("held only to feed the flip").
- `episode-runner-minigame.js:1437-1439`: the runner comment says the same and saves only `sandbox: sandboxRecap(...)` for the debrief.
- The debrief comes after the flip and the play stage, so at debrief time `state.mistakeChoices` is always absent. The tally line would never render (or would render 0 of 0) in every run. The plan's own tests would miss this unless they go through the real flip.

What does survive is `state.sandbox` (`episode-model.js:417-432`, `cleanRecapList`): one entry per **unsafe** beat, `{ beat, situation, chosen (the label), right, reason }`. It holds no option id and no entry for safe picks.

Fix (no new state, so the delta rule holds):
1. Derive the tally from `state.sandbox` plus the episode config: total = `mistakeBeats(ep).length`; for each recap entry find the option on its beat whose `label === entry.chosen` and read its `mark`; every beat with no entry is `shut`. Add `sandboxTallyFromRecap(episode, sandboxList)` as the pure function.
2. Validator: with `reveal: "perBeat"`, option labels must be unique within a beat (else the label match is ambiguous).
3. Same approach for the `yours` lines (see M7).
4. Tests: a model test that runs `completeStage` through `mistake` then `flip` and asserts the tally from the resulting state; a live proof that reloads **after** the flip and before the debrief and screenshots the tally line.
5. Rejected alternative: adding an option id to each recap entry. It is bounded, but it changes a synced shape that four other episodes write; only do it if the label match proves fragile.

## Major

### M1. The new times contradict each other and the inbox
The plan adds clock times. The learner reads all of these in one sitting:
- Leo's ransom email in the inbox is stamped **14:05** (`planning_notes/.../e19/defend.json:130`, "Help, my screen's locked").
- Attacker intro: Leo enabled the credit note at **14:41**; the scene is **15:05**; "His laptop restarts tonight" (plan 3.3). Leo's screen was locked at 14:05, before the crew got in.
- `floor` prize: locked "at a quarter to four"; the existing `postpone_again` montage line also says quarter to four, same day.
- B1 is now "**16:40**, your Quayholt laptop: Updates are ready". The montage then says the ransomware hit at 15:45, an hour before the prompt. The new `close_lid` line patches this with "next day", which disagrees with `postpone_again` (same day).
- The `browser` and `leave` outcomes leave Leo's laptop unlocked ("Leo restarts tonight"), and then the inbox shows his locked screen.

Fix: pick one timeline and check every line against it. For example: Leo enables at 13:10; the attacker scene is 13:30; the crew locks Leo's laptop at about 14:00 whatever the learner picks (his email at 14:05 stays true); the learner's one move is **what else** to take or reach before that. So `leave` becomes "Lock Leo's laptop and nothing else", and the floor lock happens "at about two" or keeps 15:45 as the second wave. B1 goes back to "mid-afternoon" with no clock time, or an early time such as 13:45. Drop "next day" from `close_lid`. Add a line to the plan's self-review that lists every clock time in learner copy.

### M2. Accuracy: a restart doesn't evict the crew, and a desktop file needs no exploit
- `leave`: "Leo restarts tonight and the fix closes the hole you came in by." The crew came in through enabled content (the intro says so). A patch closes the unpatched hole. It does not remove a program already running or set to start again. The plan teaches that a restart cleans an infection, which is wrong and could lead to a bad habit ("I'll just restart").
- Intro: "His laptop restarts tonight and finishes last month's fix, which closes your way back in." Same problem.
- `sheet` prize: "You used: enabled content, a fix not finished, a file on the desktop." Locking a user's own desktop file needs only the user's access. The missed fix is what lets the crew reach **other** machines (the `floor` item gets this right).

Fix: frame the deadline as the spread window. Intro: "...His laptop restarts tonight and finishes last month's fix. That shuts the hole you'd use to reach the other laptops. Your program on Leo's machine stays until IT find it, and that's why reports matter." `leave`: "You stayed quiet on Leo's laptop. Tonight's restart shut the hole to the rest of the floor; IT found your program on Monday, after Leo's report." `sheet` used-list: "enabled content, Leo's access, a file on the desktop".

### M3. Plan 4.5 (ca19-specific `ruleOfThumb`) breaks the aw4 spine and its test
- `planning_notes/.../awareness/awareness_deploy.py:1-11,62-69`: the rule of thumb "must be identical in all 38 awareness shells". The generators read it from there, not from the fragment, and not from `gen_e8_e17_shells.py:822` (that entry has no `ruleOfThumb`).
- `test/js/social-awareness-rule-of-thumb.test.mjs:1-10` fails if any shell differs.
- Finding 5's real complaint (a generic habit block in a malware episode) is already answered on the same screen. `strings.mondayCard` (defend.json) is malware-specific: "restart when they ask; keep a backup... save where it's backed up".

Fix: drop 4.5. If the owner wants a per-episode habit, that is a course-wide decision (owner question, see m15). It would mean an engine key such as `strings.habitLine` shown above the shared rule, not an edit to the shared rule.

### M4. The rewritten ambient knots fire before the ask and in the defend twin
- `scenarios/_office_kit/ink/darren_price_ambient.ink:84` and `niamh_doherty_ambient.ink:53` (`=== ca19 ===`) are reached whenever `kit_ep == "ca19"`. The defend twin sets `kit_ep: "ca19"` too (`scenarios/ca19_malware_and_updates_defend/scenario.json.erb:63`). The twin has no step-away, no Darren ask, and no isolated PC (tier S).
- In the full shell, Graham talked to Darren and Niamh after the inbox and **before** the step-away (report shot 05). Plan 5's Darren lines branch only "now/tonight" vs "monday/silent". With the choice still `""`, the else branch plays "Still says restart pending. I'll get to it.", which refers to an ask the learner hasn't had. Niamh's "hence the pen and paper" refers to the isolated PC, which the twin never shows.
- Anjali (`scenarios/ca19_malware_and_updates/ink/anjali_rao.ink:39-50`): the post-defend block is gated on `kit_defend_done && not kit_ca19_host_said`, and `kit_defend_done` is true straight after the inbox. Plan 5 puts the restart branches there. A learner who talks to Anjali before Darren asks gets "Darren's still waiting on his restart", and then `kit_ca19_host_said = true` stops the real line from ever playing after the ask.

Fix: three-way branches in every rewritten knot: `kit_ca19_restart_choice == ""` keeps a neutral line that cites only the inbox; `now`/`tonight`; `monday`/`silent`. Gate Anjali's restart lines on `kit_ca19_done` (or choice `!= ""`), and set `kit_ca19_host_said` only in that branch. Declare `kit_ca19_restart_choice` (and read it safely) in the twin as well, or branch the shared knot on a full-only global so the twin keeps today's lines. Add a twin live check and an ink-route test for both shells.

### M5. The safe options still give themselves away
Graham's finding: "one option telegraphing the safe route". In the new beats:
- "tell the service desk" or "tell IT" appears in the safe label of B2, B3 and B4, and in no other option.
- The safe label carries its own justification and is the longest in B1, B2 and B3 ("...; your updates come from IT", "...ring Fernside on the number you already have if you need the credit note").

A skimmer picks "the long one that mentions the service desk" and gets 5 of 5 without thinking, which undoes the F2 gain the plan is counting on.

Fix: give at least two `partly` options a reporting clause too (B4 partly: "Run a full scan, and tell the desk if it finds anything"; B2 partly: "Download it and ask IT to look at the file"). Strip the reasons out of the safe labels; the `why` carries them. Keep the three labels in each beat within about 20% of each other's length. Add a validator warning, or a content-test check, when the safe label is the longest in more than half the beats.

### M6. The attacker's choice is telegraphed and mostly cost-free
- The `drive` look line says outright "It is also copied every night somewhere your program can't reach." The only trap is announced before it springs.
- Three of the four prizes land; `leave` is the only other miss. Any choice except the drive "wins", so there is no thinking moment, which F2/O2 need.
- After the flip, nothing reads `landedGlobal`. `episode-runner-minigame.js:22-26` says "after it, nothing reads the record", and the validator makes it optional there (`scripts/validate_social/awareness.rb:824-826`). `e19_crew_landed` would be a dead global.

Fix: make the learner find the backup through recon. Put it on its own item (taskbar `backup`: "Backup agent: team drive copied 02:00 nightly, held off this network"; finds a new layer, say `backup`), and keep the drive look line attacker-greedy ("Leo can reach it. Every claim the team has."). Make `floor` partial: say what landed and what didn't ("two of six"). Either drop `landedGlobal` (no new global) or give it a use: one Anjali or debrief line on what the crew took.

### M7. Summaries and `yours` lines cite things the learner may not have seen, or get them wrong
- `shared-desk-model.js:100-106`: a prize summary is static text. The plan's prizes name layers in "You used:" whether or not the learner opened them. A learner who sends the sheet without clicking `updates` reads "a fix not finished". This is the recurring "cites text the learner never saw" bug.
- `yours.enable_content.unsafe`: "You didn't open the door the way Leo did, or not fully". That is false for `enable_it`, where the learner did exactly what Leo did. `unsafeBeats` (`episode-model.js:953-957`) carries beat ids only, so the scene can't tell `enable_it` from `reply_ask`.
- `yours.enable_content.safe`: "so there was nothing running on yours". That is false when B4 was `allow_it`.

Fix: render "You used:" from the prize's `relies` (the validator already knows the key, `awareness.rb:1163-1173`), listing found layers by label and unfound ones as "(there, though you didn't look)". Key `yours` by beat then mark (`partly`/`open`/`shut`), resolved by the same label match as B1, so `enable_it` and `reply_ask` get different lines. Reword the safe line: "nothing ran from the credit note".

## Minor

- **m1. Darren's PC outcome can't be seen.** `kit_ca19_running` is `"interactable": false` (`office_kits/quayholt_insurance.json:473`), so the planned `observationVariants` never show. Set it interactable. For `tonight`, reuse the existing `pc1_locked_note` sprite (it exists in `public/break_escape/assets/objects/`). That answers owner question 4 with no PixelLab cost.
- **m2. Lid-closing claim is too absolute.** "Closing the lid puts the laptop to sleep... the hole stays open all night." Many Windows laptops on Modern Standby can install updates and restart while asleep on mains power. Reword: "A closed lid usually means sleep, and in a bag or on battery nothing installs. You can't tell whether it finished; a restart is the only sure way." `open` stays fair.
- **m3. "A web page offering an update is never the real thing."** Real sites do show "your browser is out of date" banners. The safe advice is about the source, not the banner. Reword: "Don't take updates from a web page. Real updates come through the browser's own settings or from IT."
- **m4. Nightly backup recovers last night's copy.** B5 `move_to_drive` and the `drive` prize imply nothing is lost. Add "as it was last night" so the learner hears the real trade-off, and keep "kept out of reach" (offline or immutable). Accurate and short.
- **m5. Default shared-desk strings don't fit a ransomware crew.** `shared-desk-model.js:25-33`: `sendLabel` "Send this one", `pickLabel` "Pick one thing to take", `trackerLabel` "Ways in found" (and `access`, `desktop` and `saved` are not ways in). Set `sendLabel` ("Make this your move"), `pickLabel` ("Look round, then pick one move"), `trackerLabel` ("Openings found").
- **m6. "3½" glyph.** The pixel fonts may not have U+00BD, and "Doors shut: 3½ of 5" mixes two ideas. Show counts: "Shut 3, half shut 1, left open 1".
- **m7. Closing mid-sandbox resets it with the marks already seen.** `consequence-sandbox.js` holds choices in memory (constructor, index 0). With reveal on, a learner can close at beat 3 and replay for a perfect tally. Decide whether that is a feature ("try again") or not; either way, test it and say so in the intro copy.
- **m8. Schema and parity.** The schema that rejects new keys is `scripts/scenario-schema.json` (`additionalProperties: false` around :4426-4445 for mistake and options); add `reveal`, `mark` and `why` there. `strings.sandboxTallyLine` would be a new erb-only strings key, so add it to `STRINGS_ERB_ONLY_OK` in `test/js/social-awareness-fragment-erb-parity.test.mjs:87`, or the parity test fails.
- **m9. Montage `fake_update.download_hold` invents a learner mistake** ("you double-clicked it by mistake"). That is blame for something the learner didn't do (O4). Use "Someone tidying the shared Downloads... " or "On Friday it was still there, one double-click from running; IT removed it on Monday."
- **m10. The scopeNote banned-phrase flag is stale.** `scenarios/ca19_malware_and_updates/scenario.json.erb:404` and `defend.json:224` read "Training day at Quayholt Insurance...". "Authorised exercise" now appears only in `test_*` scenarios and `lab_social_engineering`. `docs/video/takes_ca19.md:13` quotes old text. Drop the flag from 9.2, or turn it into a takes-doc fix.
- **m11. Retire-in-place and the ask mapping need detail.** Changing Darren's bark condition changes its ledger hash at a kept index (`office_kits/ledger/ca19_malware_and_updates.json`, `chg_ca19_there_sets_ca19_done`). Confirm `test_kit_ledger.py` treats this as an allowed edit, not drift. The retired mapping also sets `kit_ca19_done`, so say what sets it now (the `_t_done` timer from `step_away_defaults`, `office_kit.py:259-279`). Name the event the new ask mapping fires on (`kit_ca19_there`?) and that it sets `kit_ca19_asked`, which `step_away_defaults` needs to attach the cue and re-arm (`office_kit.py:283-311`).
- **m12. Predicted score is high.** F6 2 has no replay affordance (one desk move, no "go again"). P1 3 depends on the learner seeing Darren's outcome (m1). O1 3 depends on M6 (recon that finds something). Realistic: about 31, still above the 26 bar.
- **m13. Montage and `why` overlap.** Plan 9.2 asks the reviewer to check that no montage line repeats its `why`. Two nearly do: B4 `scan_continue` ("If nobody tells the service desk, the colleague next to you gets the same file" vs "the same file reached two more desks") and B5 `leave_on_desktop`. Make the montage the story (who, when) and the `why` the mechanism.
- **m14. Tests and live proof gaps.** Add: the flip-then-debrief tally test and reload (B1); a defend-twin live check and both-shell ink routes for the ambient knots (M4); `social-awareness-rule-of-thumb.test.mjs` and the parity test in the run list; validator on the twin; `commit own dungeon graph` for both ca19 graphs; the Haiku live check per house rules; one browser session at a time, closed after. Live proof should also cover a learner who talks to Darren and Anjali **before** the ask.
- **m15. Build split and owner questions.** Split into two trains: (a) stage 2 reveal, inbox and step-away fixes; (b) the attacker stage. Then (a) lands if (b) needs more rounds. Owner questions: Q1 to Q3 are the right ones. Q4 can be answered without asking (m1). Add two: (i) **reveal mode course-wide**: ca15, ca16 and ca20 also use the sandbox, and the sandbox's own contract says it "never marks a choice right or wrong" (`consequence-sandbox.js:15-16`). Should reveal become the norm, or stay ca19 only? (UI rule: one look per concept.) (ii) per-episode habit line vs the aw4 single rule (M3).

## What holds
- `PLAY_AFTER_FLIP_ORDER` exists as stated (`awareness.rb:47`). The shared-desk look validator needs a landing and a non-landing prize (`awareness.rb:1159-1161`), and the plan meets it.
- `unsafeBeats` is passed and ignored as stated (`episode-runner-minigame.js:1423`, `shared-desk-minigame.js:10`). It survives the flip because it comes from `state.sandbox`.
- `step_away_defaults` gives the ask cue, the reply window, `_t_done`/`_t_done_out` and re-arm mappings appended last (`office_kit.py:231-311`). Darren's ca19 mappings are the last in his list, so appending is safe.
- Saved browser passwords surviving a rebuild, a plugged-in USB stick being encrypted with the laptop, offline nightly backups defeating a single-drive lock, and the `reply_ask` mechanism are all accurate at pattern level. A2 holds.
- No new learner copy uses "Break Escape", "red team", "exercise" or "fictional firm".
- New globals (`kit_ca19_asked`, `kit_ca19_restart_choice`) are fixed-size, written once, and add no growing state.
