---
name: playtest-scenario
description: Plays a Break Escape scenario end to end in a real browser via the window.__test bridge, driving movement, interactions, dialogue and minigames with synthetic input, and reports pass/fail per walkthrough step. Trigger when the user asks to "playtest", "play through", "test the scenario in the browser", "drive the game", "run the walkthrough", "check the critical path actually works", or wants to watch an automated player attempt a mission. Also trigger when the user asks to "iterate on the playtests", "keep playtesting and fixing", "improve the mission from playtest findings", "run a blind playtest", or "playtest until it's clean": see "The improvement loop" below.
---

# Break Escape playtest-scenario skill

Actually play the game and report what happened. This complements `validate-scenario` (schema) and `walkthrough-scenario` (paper trace): this skill runs the real build in a real browser and finds the things only playing can find — an item out of reach, a door whose lock never resolves, a conversation that dead-ends, a task that never fires.

**Read `docs/test-bridge.md` before your first run of a session.** It is the API reference for `window.__test`; this file only covers how to run a playtest with it.

## What a playtest is for

Three different questions, and a run should say which it is answering. They are not mutually exclusive — one run can do all three — but the report must separate them, because a pass on one says nothing about the others.

1. **Does the plumbing work?** Every interaction, minigame, dialogue branch and task fires as designed on the intended route. This is the default run.
2. **What happens when the player does something unexpected?** Talk to the NPC twice, leave a conversation half-finished and come back, open the safe before reading the clue, submit the wrong flag, walk out of the room mid-minigame, do the objectives out of order. Players have autonomy and will do all of this. Wandering off the walkthrough is not a harness error — it is the test. Report what broke.
3. **Can the mission be finished without doing the work?** m01–m08 are designed so the VM challenges must be completed. A route to the ending that skips them is a serious design defect, and worth actively hunting for.

### Earn the answer before you use it

You start the run already knowing the solutions — the PINs, the codes, the flag values, which NPC hands over which key. A real player does not. Almost nothing in a scenario is gated mechanically: a PIN is four digits and the game cannot tell whether you read the note or guessed; a flag is a string the station simply accepts. What stops a player skipping ahead is **not knowing the value yet**. So a run that types the answers straight in exercises the locks and proves nothing about whether the scenario teaches the player what they need.

**The rule: for each secret, go and get it in-game first, then use it.** Don't pretend you don't know it — knowing it is what lets you navigate efficiently and recognise the source when you find it. Aim to earn it.

Say a scenario's test fixture holds a locked door and you know its PIN. Rather than walking up and typing it, go to the place the clue is meant to be (a phone message, a note on a desk), and *then* open the door with the PIN it gave you. The information you were handed becomes the thing you verify: the message exists, it is reachable before the door, it actually states the code, and the code it states is the one the door takes.

This is where most real scenario defects live — a clue in a container that can only be opened with the code the clue contains, a note that names the wrong value after an edit, an NPC who only gives up the key on a branch the player has no reason to pick, a password list behind a lock it was supposed to open. None of these show up in a run that already knows the answer, and none of them show up in the schema validator either.

### The earned-secrets table

Every report carries this table, above the step results. One row per secret the run used — every key, PIN, code, passphrase and flag.

| Secret                  | Value used | In-game source                                                      | Obtained at                                                      | Earned?                                     |
| ----------------------- | ---------- | ------------------------------------------------------------------- | ---------------------------------------------------------------- | ------------------------------------------- |
| Office Key              | (item)     | <NPC name>, <room> — dialogue reward                                | step 2                                                           | yes                                         |
| Door PIN                | `<PIN>`    | <note name>, <room> desk                                            | step 4                                                           | yes                                         |
| Safe PIN                | `<PIN>`    | — never found a source in this run                                  | —                                                                | **no**                                      |
| `<server>:flag_2`       | `<flag:2>` | <password list item> (<container>) → SSH to <VM host> → VM challenge | password list at step 12; **VM work not possible in standalone** | **no — prerequisite held, flag not earned** |

Columns:

- **Value used** — the literal PIN or code, or `<flag:N>` for a session-supplied flag. Write the token, not the flag value.
- **In-game source** — the specific object, NPC or container that reveals it. Not "the solution guide". If you never found one, say so; that is a finding.
- **Obtained at** — the step number in *this run* where you got it. Must be earlier than the step that used it.
- **Earned?** — `yes` only if this run reached the source before using the value.

**Flags get the full chain, not just the flag.** A flag's in-game prerequisite is whatever makes the VM work possible — for a mission's SSH flags that is the in-game list or note that gives the VM credentials; the walkthrough or orchestrator brief names it. Record whether the run obtained *that*, separately from whether the flag itself was earned. A run that found the password list has tested everything the game can be tested on in standalone; a run that submitted the same flag without it has not, and the two must not look alike in the table.

**Rows marked `no` are the boundary of what the run proves.** State it in words underneath: those steps were exercised, not tested, and everything downstream of them is unproven. A run with no `no` rows is a genuine solvability pass.

**When it is fine not to earn it.** Deliberately using a secret early is a legitimate test — question 2 above, and the only way to answer question 3. Do it on purpose, say so, and mark the row. What must not happen is drifting into it by convenience and then reporting a pass.

### Blind runs and regression runs

Both are useful; say which one the run is.

- **Regression run (the default).** The tester knows the answers, from the walkthrough or the playtest script, and plays the route to show it still works. Knowing the answer is fine. The earned-secrets table is what keeps it honest: each secret must still be fetched from its in-game source before it is used, which proves the source exists, is reachable in time and states the right value.
- **Blind run (for puzzles and deductions).** Use one when the question is "can a player work this out?": a whodunnit, a money trail, a code hidden in documents. The tester must not read anything that names the answer before solving: not the walkthrough, the solution guide, the erb, the ink, the design review, *nor a playtest script that lists the answer* (m05 and m06 testers were not blind because the script named the culprit or the slot). The orchestrator writes a blind script that gives the route and the reload point but not the solution. Report when the tester first suspected what, which clue moved them, which hints they used, how long it took, and whether it was fun.

Don't run every puzzle blind every time: one blind run after a puzzle changes is enough, and regression runs cover it afterwards.

**Blind runs find what scripted runs can't.** sis01 (October 2026) passed four scripted confirmation runs, then its first blind run found a blocker (the debrief unreachable after a reload), a control nobody could discover (the network map's Sever button, unlocked only by clicking unmarked lines), an orphan task, and choices whose answer was given away by colour or wording. Run one before calling a mission finished, not only after a puzzle changes. How to run one:

- **What the tester may read:** this skill, AGENTS.md "Housekeeping", and only what a player gets: the lab sheet's getting-started part and reflection questions, the information pack, the mission brief on screen. Nothing in the scenario folder, no reviews or earlier reports, and no reading game state or JS to find answers. If the harness can't drive a control, a DOM click on a *visible* control is fine, said so; inspecting the DOM to discover a hidden mechanic is not. Time how long the tester was stuck first, because that is the finding.
- **Two personas, a fresh game each.** "Do your best", with a page reload at a risky moment (after meeting a character who gates the ending is a good one). Then "struggling player": rushed, trusts devices over paperwork, takes the quickest-looking option, skips side checks, lets deadlines pass (moving a timer from the console is fine, marked "exercised, not earned"). The second persona reaches the failure branches and shows whether the debrief explains mistakes fairly.
- **Report**, in addition to the evidence below:
  - a timeline with what the tester thought the goal was at each point;
  - every "didn't know what to do" moment: where, for how long, what they tried, and what unstuck them;
  - each real decision: whether it felt arguable or obvious from wording or colour, and whether its consequence showed later;
  - what they learned, in their own words, and which lab-sheet questions play answered;
  - the five best and five worst lines;
  - scores of 1–5 for fun, pacing, clarity of goals, openness of decisions and teaching;
  - the severity table (Step 5).
- Subagents may be refused a Write: tell the tester to put the whole report in its final message if that happens, and save it to the scratchpad yourself for the fixer.

**Flags never block a blind or regression run, but their in-game prerequisites still have to be earned.** Use the `session` policy (Step 4): the tester submits `<flag:N>` from the seeded flags when they reach a flag station, and marks the row "flag supplied". The flag value is outside the game; what the game controls is everything before it. In VM missions the player must find the in-game credentials item before the SSH flags can be done at all, so the tester must find it first. Submitting the flag without it tests nothing. In a blind run, record how the tester found each prerequisite, and how long it took. A missing or undiscoverable prerequisite is a real finding, not a flag problem.

**Flags are the case where earning may be impossible.** Standalone has no VMs, so a `<flag:N>` value cannot be earned by any route; mark those rows "no" and say the mission's solvability is unproven past that point. Where VMs do exist and the run is about solvability, use the `pause` policy and let a human do the VM work — that is the only way that row becomes a "yes".

### Off-path runs for softlocks

A happy-path run does not find softlocks. After the critical path passes, run the ordinary wrong orders listed in `docs/agents/SOFTLOCK_PATTERNS.md`: call the handler or an NPC before you have anything to report, then come back with each kind of evidence; reach a later room or item before the earlier one (loose keys, open doors); open a conversation and close it without choosing; take a decision branch, then check every later gate still opens. A run that strands the player is a **blocker**.

## Evidence: a report is not a run

The harness writes a session log — one JSON line per command and per result — to `tools/playtest/session-<timestamp>.jsonl`, or wherever `--log` points. You do not write it and cannot edit it.

**Two things are mandatory in every report, and a report without them is void:**

1. The **session log path**, and step numbers that cite line ranges in it.
2. The output of the post-run verifier, pasted in full:

   ```bash
   BREAK_ESCAPE_STANDALONE=true bin/rails runner tools/playtest/verify-run.rb <game_id>
   ```

   The `flags submitted` line shows each value as `<redacted len=N sha=xxxxxx>`; keep it that way in reports. `--show-flags` prints the values in full and is for your own debugging only.

   Send `{"cmd":"sync"}` before `quit` — globals and notes are otherwise flushed on a 30-second timer, and the verifier reads persisted state, so without it a real run can look less far along than it was.

   It prints the server's own record — rooms unlocked, inventory, globals, flags submitted — and exits non-zero unless the game shows something that could only have come from playing: a room beyond the first, an object opened, or a flag submitted. Globals and encountered NPCs do not count; mission setup and the opening cutscene set those. Run it at the end of every playtest. If it says NO PROGRESS RECORDED, you did not play the game, whatever your notes say.

This exists because a run has previously been reported in full — steps, dialogue, an earned-secrets table, a verdict of "provably solvable" — against a game whose inventory never changed from the two starting items. Nothing in the prose gave it away. The log and the verifier are the parts that cannot be written from the solution guide.

Never reconstruct a trace from what you expected to happen. If a command was not run, it does not appear.

## Small things that have each cost a run

- **The end-of-mission credits overlay never closes, and that is correct.** A scenario whose conclusionScreen is `bond_visualiser` opens a fullscreen `bv-stage` overlay with `autoStop: true` (music stops, visualiser stays open) and `disableClose: true` (no × button, Esc blocked). Nothing closes it, by design — it is the terminal state. Two runs have been lost waiting for it to clear, one of them concluding the game had hung on blocked audio. It has not hung. **Mission conclusion is decided server-side**, in `check_mission_conclusion`, and depends only on every `concludeRequires.tasksCompleted` task being persisted. Check the game record; never wait on the screen.
- **Combat: F is the punch key** (`pressKey` `f`; jab, jab, cross on successive presses; a held key's auto-repeat does not count). Q held blocks. Space and Enter do not attack, and a gate playtest lost time pressing them (core/player.js key handler).
- **Don't read an NPC's combat state before it turns hostile.** `npcHostileSystem.getState(id)` (or `getNPCHostileState`) creates a default combat state with 10 damage when none exists, and turning hostile then keeps it, so the fight runs at 10 per hit instead of the configured value. Three 2026-10-14 runs reported "Torres hits for 10" this way; real play uses the configured damage. Measure damage from the player's HP drops, and read NPC state only after the first hit.
- `mg type(i, text, {submit:true})` sends Enter **and** clicks a submit button if Enter changed nothing. Flag stations ignore Enter entirely; before this, a submitted flag silently never arrived. Check `submittedVia` in the result.
- `mg clickControl` takes an index **or** a label substring — `clickControl("submit")`. Prefer the label: indices shift as a minigame re-renders. A failure lists the controls that were available.
- **The test tool refuses greyed-out buttons.** Calling `.click()` from a script skips that check, so don't use it to press buttons.
- `mg clickControl` indices match `getState().controls` exactly (fixed November 2026). The minigame X (`#minigame-close`, control 0 in most overlays) is `position: fixed`; clickControl and `mg close` used to drop it (null offsetParent), so indices were off by one and `close` always fell back to Esc. Both now use the minigame's own visibility test, so `clickControl(0)` and `mg close` click the X. Older traces that add 1 to an index, or note a close that went via Esc, predate this. `mg type` and `mg select` field indices match `getState().fields` the same way (same list, same 30-field cap). Visibility is now computed style plus size, so `clickControl` by label no longer matches a `visibility:hidden` or zero-size control (an off-screen skip link, say); it returns `no-control` and lists what was available.
- `mg clickControl` also reaches the mail client's Create-account address rows (`label.mail-create-option`, then `clickControl("Confirm")`) and the blank-picker options in the mail composer and pretext-prep cards (`[role="option"]`, so `clickControl("Beta")` by label). They show up in `getState().controls` once open.
- `{"cmd":"select","field":"template","option":"urgent"}` sets a `<select>` inside the open minigame and fires `input` then `change` (same as `mg select`). `field` is an index into `getState().fields` or text matched against the select's id, name, class, aria-label or label; `option` matches a value, then the option text exactly, then by substring. This opens the mail client's account switcher too (`field:0, option:"create:freemail"`). A miss lists the selects and options that were there. Compose selects (template, subject, attach, To, Send as) only render once earlier choices make them relevant, and re-render after each change, so re-read `getState()` between selects.
- `brief` waits up to 15 s for the player sprite after a reload. If it never appears, `brief` returns `{ready:false, reason:"player-not-ready"}` rather than throwing.
- `bootstrap` stops on an ending: the credits overlay (`state.missionEnd`) or an end card whose only buttons leave the game ("Return to Missions"). It returns `settled:true, ended:true, endKind:"credits"|"end-card"` and does not click. Use `brief` after that. It cannot be used to get past an ending.
- A container shows "Loading contents..." for a beat after opening. `mg getState` now waits that out; a state read during it reports an empty safe.
- `mg getState` returns at most 2000 characters of minigame text. When the result says `textTruncated: true` (check `textLength`), rows past the cut are still on screen: scroll or read by row before reporting anything as missing. A blind run on 17 Nov reported a "missing" capture row that was only past the cut. In the phone and person chat scenes the cut keeps the END instead (newest lines last): `text` opens with `[... earlier text cut, newest lines below ...]` and the reply adds `textKeeps: 'tail'`. Read a tablet or log again a second after opening too: values that load from the server can show a placeholder first.
- **Dust with `drag`, not a click grid (November 2026).** `mg clickCanvas` lays one brush tick per click, so a grid over the middle of the print needed about 8 sweeps (and about 650 clicks) to unlock Lift in the m09 gate run, and plateaued short of the threshold because the print's edges were never reached. A mouse drag lays a tick every radius/3 px along the stroke. Use `window.__test.minigame.drag('canvas', points, {stepMs:16})` with 128x128 canvas pixels, horizontal strokes across the print about one brush radius apart (the print's centre is `getState().debug.printCentre`, harness-only). Measured on the m09 stamp (magnetic wand, medium): 5 strokes reached 54% against the 45% threshold. `test/js/dusting-sweeps.test.mjs` pins the drag cost.
- **Dusting by keyboard (December 2026, eh_lodge blind run stalled at 25%): a harness limit, not a game bug.** `mg pressKey` is a down then up, so Space is never held and arrows alone brush nothing. Press `Enter` once (sticky brushing on; `stickyBrush` in `getState`), then each arrow press is one 4 px brush step (`{"shift":true}` in the args options makes it 12 px, like Shift+arrow). Sweep in rows across the print (about 18 presses a row of 4 px, rows about 1.5 brush radii apart, `debug.printCentre` for where the print is): about 50 presses unlocked Lift on easy (40%) in a live run on :3119. A random wiggle over one patch fogs it (every press lays powder) and stalls near 20 to 25% with the Puff line; that is the pattern the blind run used. Prefer `drag` where mouse is acceptable; use the Enter-and-arrows route only to test keyboard access. `test/js/dusting-sweeps.test.mjs` pins both.
- An unlocked door can still be shut, and `enter` opens it before walking through. An unlocked door that has *vanished* is normal: opening a door removes its sprite on both sides. `enter` doesn't need the sprite.
- `converse` stops once the conversation stops saying anything new, so hub NPCs no longer burn the whole turn budget. Pass `choices` when you need a branch. It never takes an option you did not name (see "Conversations" below): at an unnamed choice it stops and lists the options.

### Harness gotchas from the phone calls track (November 2026)

- **`--start-room` strands mappings owned by NPCs in other rooms.** The client loads NPCs per room, so a person NPC outside the start room never registers its eventMappings. m03's `closing_debrief` owns the debrief mappings: start in `conference_room_01` without `--carry-npc closing_debrief` and the debrief never fires. new-game.rb prints a WARNING naming each such NPC; carry them (only possible from the original start room), or walk there.
- **`--set` now seeds `objectivesState`.** Story-gated aims used to stay shut on a `--set`-only game because the controller sends `objectivesState` only when it is present; the workaround was a throwaway `--complete-task`. Not needed any more.
- **`new-game.rb --start-room` changes speaker resolution.** It rewrites the game's room copy, so records move rooms and a display-name prefix shared by two records (HaX in m09/m10) can resolve to the other one: voice requests then 403 in that game only. Reach a scene with `--set` and `--imports` when voices matter.
- **`--set` is overwritten for imported globals** (`importGlobals` are re-applied by the server). Use `--imports=<file.json>` for those.
- **`--set` never fires `global_variable_changed:<name>`**, so mappings keyed on that change don't run. NPCs that start `behavior.initiallyHidden` and are shown by a `setVisible` mapping on the change stay hidden, with their bodies disabled, and the needs layer treats them as unavailable: `needs.set` returns ok, but no trip ever starts. In m08, `--set found_badge_audit=true` leaves the ops officers julian_sallow and agnieszka_duda hidden, and a cooler check stalls (games 10643 to 10696, 20 Nov 2026). Set such a global in the page after load, with a write that emits the change event, then wait for the NPCs to appear. A real player can't reach the preset state: a reload after the real change restores visibility from the saved NPC state.
- **Assigning a global through the bridge does not emit `global_variable_changed`**, so event mappings keyed on it don't fire. Trigger the real action, or emit the event yourself after setting the value.
- **Prove texts and calls from the player's side.** For a text with a toast: ignore the toast and open the thread by hand, tap the toast, open the thread before the text arrives, and reload before and after delivery. For a voiced line, record the `/tts` requests (`npc_id`, text, delivery) and compare them with a known-good run; a screenshot of the subtitle doesn't show which voice was asked for.
- **Compare saved conversation state without the seed.** `storySeed` is random per run, so compare `storyState` hashes with the seed removed.
- **A ring times out after 20 s.** A script that waits longer before clicking Answer finds no banner. Auto-click it from the page (a `setInterval` on the incoming-call Answer button) rather than polling from the shell.
- **`bootstrap` can ring out an opening call.** It waits up to 20 s (`OPENING_WAIT_MS`) while an opening call is pending, which equals the ring timeout. If `.incoming-call` is showing, answer it yourself first.
- **`bootstrap` leaves deduction and doom confirms alone (December 2026).** In a game where `window.deductionRuntime` or `window.doomBar` is installed, a blocking dialogue whose buttons are "Go below", "Not yet", "Fight", "Keep going", "End the mission", "End now", "Finish them first" or "Go on now" is the player's decision, not something to clear: after a reload bootstrap used to press its first button ("Go below") and close a case nobody chose to close. It now stops and returns `settled:false, confirmPending:{text, buttons}`; answer it yourself with `dismiss` {"label": ...}. `{"cmd":"bootstrap","leaveConfirms":false}` restores the old first-button answer. The tutorial and resume overlays are handled as before, and in any other mission (no deduction runtime, no doom bar) bootstrap answers every dialogue as it always did, ending and resume confirms included.
- **A keyless server runs a call to its end in about 2 s** (no TTS to wait for). To prove something "during a call", use a call that stops at a choice and check `phoneRinger.callActive()` when the event fires.
- **`{"cmd":"sync"}` is not a command.** Run `await window.stateSync.sync()` in the page before a reload test; state syncs on a 30 s tick, and a reload sooner leans on the unload flush.
- **`jq '.x // .'` treats `false` as missing**, so a `false` result prints the whole reply and `grep -q true` matches `"ok":true`. Use `jq -e` or compare to the literal.
- **A patrolling guard with a `player_in_view` mapping opens a person-chat about 30 s in**, which looks like an engine popup bug in a hold or popup proof. Turn it off (`guard_off`) first.
- **An NPC cannot reach the player inside a minigame.** For a "hit" over a keypad use `playerHealth.damage(...)`; it does not close a legacy (non-ringer) voiced call, a real guard attack does.
- **Hold proofs:** emit `ring_hold` directly once the object is open; `open_obj` retries when a neighbouring object opens.
- **Never edit a route script while it runs**; bash reads it incrementally.
- **`conversation_closed:<npc>` fires once per call**, including a call placed from that contact's thread, and again on a later visit to the thread. Count one per conversation.
- **`ring.ringWhile` drops a queued or ringing call with no row, event or callback**, so check `phoneRinger` state, not the thread. An answered or held call is never dropped, and a mapping's trigger `condition` is not re-checked after it fires. The drop puts back the mapping's own `setGlobal` keys (only those still holding the value it wrote) and emits no `global_variable_changed`: read the global after the drop.
- **A ring under a tutorial step panel waits** up to 20 s of unpaused time (or until the step changes), then rings with the banner clear of SKIP TUTORIAL. A route that skips the tutorial sees no wait.
- **A terminal-look call that closes itself stays open for its read beat.** Wait for the phone to close before the next step.
- **A choice written wholly in parentheses (`(Close.)`) posts no player bubble.** Don't count it as one.
- **A contact's thread opened from a normal phone's list shows in the device look** even with `phoneTheme: "terminal"`. That is intended.
- **The lab Dev and Ruth `sha256_noseed` hashes are the regression check** for anything that touches the phone.
- **The Mission Brief popup reappearing after a resume is intended**, and a ring under it is frozen, not lost.
- **jsdom harnesses for the ringer need `pretendToBeVisual`**, or `document.hidden` pauses it.

### Harness gotchas from pass 4 (October 2026)

Each of these cost at least one pass-4 run (reports in `tools/playtest/m0*-pass4-*report.md`):

- **`bootstrap` leaves the opening briefing alone (changed October 2026).** It used to auto-pick choice 1 at each menu, which committed story choices the tester never made and looped on long hubs (m07 Netherton, ~90 s; m03). Now it clears the resume prompt, tutorial prompt, title screen and notes, and when a dialogue is on screen it stops and returns `briefingPending:true` with that dialogue in `state`. Drive the briefing yourself with `converse` / `mg`, then call `bootstrap` again to clear whatever opens after it (the tutorial prompt appears once the briefing closes). `{"cmd":"bootstrap","autoBrief":true}` opts back in to the old auto-driving, for regression runs where the briefing choices do not matter. Don't close the title screen with `mg close` either; that has closed the briefing underneath it (m03, m06).
- **`close()` closes a `gameDisplay` dialog first (changed November 2026).** A read note or the sis02 NIS form is a plain DOM overlay above every minigame, so `minigame.close()` / `mg close` clicks its X and answers `closed:'game-display'`, leaving any minigame or person-chat underneath open. Ending a conversation or minigame with a display up therefore needs a second `close()`. It answers `ok:false, reason:'game-display-did-not-close'` if the dialog is still there, so do not loop on `ok` alone without a cap.
- **`bootstrap` after a reload (fixed October 2026).** A reload shows the "Continue?" title card first, and `minigame.close()` does not close it (it needs a player gesture), so bootstrap used to retry `close title-screen` up to 400 times (4-6 minutes) while the session stopped answering. It now waits for the prompt, presses Enter, then does a real click if the card is still up, and the trace says which ("title screen: Enter then click on \"Continue?\" -> closed"). Expect ~20 s after a reload in headless mode (title typing plus world build). `bootstrap` is bounded: `timeoutMs` (default 90000) and a per-overlay retry cap make it return `ok:false` with an error naming the last steps and the screen, instead of looping. The Resume button is matched by word and the OTHER SESSIONS Prev/Next/Load session links are never clicked. Use `?skip_resume=1` (the session's default URL) to avoid the overlay altogether. **Buttons that erase progress:** the overlay's "Start over" (once, then again in its confirm step; the first `dismissBlockingUi("Start over")` answers `ok:false, reason:'still-blocked-after-dismiss'` because the overlay stays up with the step open, which is not a failure; the X, `dismissBlockingUi("Close")` or Escape backs out; `bootstrap` with `resume:"restart"` clicks both) POSTs `/reset` and wipes the game's objectives, rooms, items and submitted flags. The KNOCKED OUT screen's "Respawn" keeps all progress (full HP, back in the start room, calmed hostiles) and reloads with `skip_resume=1`. Neither was ever the same button: older notes say "Restart" for both. Do not call `dismissBlockingUi("Start over")` on a game you mean to keep.
- **Run `verify-run.rb` through Rails:** `BREAK_ESCAPE_STANDALONE=true bin/rails runner tools/playtest/verify-run.rb <game_id>`. Plain `ruby` fails.
- **Read the credits while they play.** They are one `#bv-cr-label` element (inside `#bv-credits-overlay`) that changes about every 3.5 s, and they don't replay after a reload (the last frame now stays up after the roll, with a `#bv-replay-btn` REPLAY button in the controls bar that rolls them again; it is hidden while the roll runs). Attach a MutationObserver to `#bv-cr-label` before the last debrief line, and read the lines from it; `.bv-stage` is the visualiser panel, not the credits.
- **Use a private scratch subfolder** of the session scratchpad named for your run (`<mission>-<role>/`), never a generic name at the root (`lint.txt`, `matrix.sh`, `session.jsonl`): parallel agents overwrite each other's files.
- **Go headless when the machine is loaded.** The headed default is for the user to watch, but with other playtests running a headed browser has hung at "ready", and a backgrounded Wayland window throttled the game to a few px per second (m02, m03, m04). Check `uptime`; above a load of about 10, or with other playtests running, pass `--headless` and say so in the report. Timings from a loaded machine aren't representative.
- **`enter` crosses in one call, both ways (fixed October 2026).** It used to need 2-3 calls on side doors and failed with `no-known-doorway` on every return trip. It now takes the doorway from the engine's own door placement, so no `room` call is needed first, opens a shut door at any distance, lines the feet up on the gap and walks straight through. If it ever reports `did-not-cross`, its `trace` gives the feet position after aligning and after crossing against `doorway.gap`; report those numbers, don't just retry. `door-locked` means solve the lock first.
- **`moveTo` coordinates are where the feet go**, about 31px below the sprite centre that `arrivedAt` reports. Compare `feetAt` with your target, not `arrivedAt`. A move that walks into something now returns `reason: "stuck"` within a second instead of hanging for 20s.
- **`mg choose` is unreliable on long hubs and number-only choices.** A regex on a choice whose text is just a number ("5093.") reads as a list number and fails with `choice-no-match`; on long menus pick with `{"cmd":"mg","action":"clickText","args":["<exact choice text>"]}` instead.
- **Interaction range is 32 px (24 px for some objects), measured from the sprite centre (`player.x/y`), not the feet.** `interact` from 36 px reports `no-effect-confirmed`. `moveToNear` used to stop 37-62 px short on the far side of desks (it clicked the sprite-centre spot as if it were a feet target); since October 2026 it clicks the feet position that puts the sprite centre on the spot, and then closes the last few px on the arrow keys. If it still reports `arrived-but-outside-plain-range`, its `nudges` show whether something blocked the way: report that as a layout finding for the scenario (m02 Bed 4, m06 rack sheet and Satoshi, m08 locker, m01 encrypted archive).
- **In a cloud or headless container, always pass `--headless true`.** There's no X server, so the headed default never starts.
- **Throttling a headless run (physics-timed proofs).** Call `{"cmd":"eval","fn":"() => window.__test.throttleFps(20)"}` (or start the session with `--throttle-fps 20`). It sets the loop limit the way Phaser 3.60.0 needs (`fpsLimit`, `hasFpsLimit` and `_limitRate`, then `loop.sleep()` and `loop.wake(true)`), refuses if physics `fixedStep` is off, and replies `{ok, before, after, rafFps, limitRate, fixedStep}` with `before` and `after` in game steps per second (expect `after` of about 17 to 20, `before` about 60). `window.__test.unthrottleFps()` undoes it. Setting only `fpsLimit` and `hasFpsLimit` does nothing in 3.60.0, so do not do that by hand, and `loop.actualFps` cannot show the effect (it keeps reading the browser's rate of about 60). Measured on a headless run: 60 steps/s and about 210% browser CPU unthrottled, 17 steps/s and about 75% throttled. A reload makes a new loop, so call it again after one. Never turn `fixedStep` off: bodies tunnel through 8 px walls.
- **Skipping a real wait for a timed radio, text or call.** `{"cmd":"eval","fn":"() => window.__test.advanceScenarioClock(60000)"}` moves the scenario clock 60 s and runs what falls due on the way, in due order (scenario timers, NPC timed texts and calls, mail jobs). It replies `{ok, advancedMs, leftMs, stopped, fired, cancelled, texts, conversations, waiting, pendingConversations, pendingDelayedMappings, steps}`. `stopped: 'conversation'` means a call or scene is waiting to open: let it open, play it, then call again with `leftMs`. Mapping `delayMs` follow-ups are not moved (`pendingDelayedMappings`). `waiting` lists timers held because the player is busy (close the chat). It refuses a negative or non-number value, a paused game and the Resume dialog. NPC routines, needs and barks do not move. A reload keeps the jump. Details: `docs/test-bridge.md`.
- **No tutorial prompt.** Start the session with `--skip-tutorial` to preset localStorage `tutorial_declined` before the first load, so a new game never asks. Leave it off when the tutorial prompt is what you are testing.
- **RFID flipper menu items aren't in the `mg` control list.** Click the visible `.flipper-menu-item` through the DOM (an `eval` that finds it by its text) instead of `mg clickControl`.
- **Never decode in a shell.** Pipes (`base64 -d | tr …`) were refused by the permission layer. Either give the tester the decoded values and log them as "exercised, not earned", or decode with the in-game CyberChef: open the Crypto Analysis Station (`{"cmd":"openInventoryItem","item":"workstation"}`), then `{"cmd":"cyberchef","input":"<text>","recipe":"ROT13(true,true,false,13)"}`, which pastes into the Input pane and returns the Output. Don't hand-build `#recipe=…&input=<base64>` URLs: CyberChef splits the fragment on `=`, so a raw base64 value ending in `=` or `==` loses its padding, fails to decode and leaves the input empty without an error. If you must use a hash, pass the base64 through `encodeURIComponent` (`=` becomes `%3D`, `+` becomes `%2B`); stripping the padding is not enough because a raw `+` is read as a space. CyberChef itself is unmodified; this was never a game regression.
- **To reload, navigate to the game URL with `?skip_resume=1`** (`eval` `location.href = location.pathname + '?skip_resume=1'`), then press Enter on the title screen. A plain reload shows the resume overlay and the harness picks "New Session", which starts a new game: `location.reload()` drops the query string, because the page rewrites its URL (slice 9.2, game 1187 became 1188).
- **`openTasks` matches the on-screen panel** (fixed October 2026): locked tasks are listed separately in `lockedTasks`, and skipped tasks in neither. Older reports that list a task in `openTasks` before it could be seen predate this fix.
- **A subagent's Write of `REPORT.md` is refused by Claude Code, not by our settings.** The refusal reads "Subagents should return findings as text, not write report files". `.claude/settings.json` allows `Write(*)`; the block is a built-in rule on the file name (observed, not documented: of four probes, `REPORT.md` was refused and `run-notes.txt`, `playtest-m02.md` and `m02-findings.txt` were accepted; the rule may also cover other words, so avoid `report`, `summary`, `findings` and `analysis` in `.md` names). Subagents therefore return the report as their final message, and the orchestrator saves it to `tools/playtest/<scenario>-report.md`. Brief testers that way; if one needs a file for its own notes, name it without those words (`<mission>-run-notes.md`) in its scratch subfolder.

## Token discipline

Playtests are long. These constraints matter more here than in most skills:

- **One state read per decision.** Use `{"cmd":"brief"}`, not `{"cmd":"state"}`. `brief` is the decision-sized projection: room, player, active minigame, blocking UI, dialogue with numbered choices, nearby interactables, inventory, open tasks, recently-set globals. Full `state` is for diagnosing a failure.
- **Deterministic waits, never polling loops.** `{"cmd":"waitFor",...}` resolves off the game's own frames and events. Never write a sleep-and-re-check loop.
- **No routine screenshots.** Assert on globals and tasks. Take a screenshot only when a step has already failed and the state doesn't explain why.
- **Don't re-read the walkthrough file.** Read it once, extract the steps, work from that.
- **Read the page before you screenshot it.** Feedback cards, debriefs, objectives and dialogue are text: read them from the DOM or `brief`. Keep screenshots for layout, art and "why is this stuck" questions, save them to the scratchpad, and view one only when you need it. Screenshots fill the context faster than anything else in a run.
- **Close the SAFETYNET Relay before any screenshot or text dump:** it lists submitted flags in full.

### Context budget (orchestrators: size the run when you brief it)

Plan each playtest to finish inside one agent's budget (about 150k tokens, roughly 80 tool calls, fewer with screenshots). A handover partway through is the fallback, not the plan.

- **One episode or mission per blind or persona agent.** Put two in one agent only when both are short (a scripted Haiku run, or two defend-only shells). Earlier rounds gave one agent four episodes; split those.
- **Blind runs must stay blind.** If one has to hand over anyway, the note holds state only: game id, server and port, current room, stages done, any reload in progress. No route, hints or answers. Tell the fresh agent it is continuing a blind run, and have the report say where the handover happened, since findings after it are a little less blind.
- **Bridges and long batches.** An agent starts the awareness bridges (one at a time, minutes each) or any other long batch, writes where the logs go, and stops. The orchestrator waits (its cache lasts an hour; a subagent's about five minutes) and starts a fresh agent to read the results.
- **Report back short.** The full write-up goes in the playtest file (`R21.md`, `PLAYTEST_P7_*.md`). The report to the orchestrator is at most 15 lines: B/M/m counts, stuck moments, timing, the file path. It never quotes scenario text; awareness and lab findings often contain phishing text that trips the orchestrator's classifier.
- **Each agent runs its own keyless server and stops it, by PID.** A fresh agent can resume the same game id, because game state lives in the database.

---

## Step 1 — gather inputs

Ask the user only for what you cannot determine:

| Input     | How to resolve it                                     |
| --------- | ----------------------------------------------------- |
| Scenario  | From the user. Maps to `scenarios/<name>/`            |
| Game URL  | Needs a running server and a game id — see below      |
| `speed`   | `fast` (default) or `human`                           |
| VM policy | Only if the scenario has VM-backed steps — see Step 4 |

### Servers: with and without TTS

Two servers share one database, so a game made by `new-game.rb` plays on either port.

| Port | Server | TTS | Use for |
| ---- | ------ | --- | ------- |
| 3001 | keyless (`tools/playtest/start-keyless-server.sh`) | none: no `GEMINI_API_KEY` | **Default.** Any mission still in draft |
| 3000 | the user's `./start_server.sh`, has the Gemini key | live | Only when audio is wanted: a final confirmation run of a finished mission, or checking voice lines |

The TTS cache is keyed on line text, voice, style, language and model (see the tts-audio skill). Audio generated for draft lines is paid for and then orphaned the moment the text changes, so draft runs go to :3001.

**:3001 serves the main checkout.** A draft run there tests only code that is in the main checkout. When the code under test is in a worktree, start a second keyless server from the worktree on its own port (`tools/playtest/start-keyless-server.sh <port>`, run from the worktree, and `PLAYTEST_PORT=<port>` for `new-game.rb`), and stop it when done with `tools/playtest/stop-keyless-server.sh <port>`. Never use :3000 or :3001 for that. **Ports 3085 and 3086 are reserved**: do not start anything on them. Worktrees share the dev database, so see the database warning in AGENTS.md.

```bash
ss -ltn | grep -E ':300[01]'                  # which are up
tools/playtest/start-keyless-server.sh        # idempotent: reports and exits 0 if :3001 is already up
tools/playtest/start-keyless-server.sh 3136   # optional port argument, or PLAYTEST_PORT (default 3001, never 3000); log tmp/keyless-3136.log
                                               # works from a worktree: BUNDLE_PATH defaults to the main checkout's vendor/bundle
tools/playtest/stop-keyless-server.sh [PORT]  # kills only the pid in test/dummy/tmp/pids/server-<PORT>.pid (default 3001)
```

You may start and stop the :3001 server. **Never stop, restart or start the :3000 server**: it is the user's. If :3000 is down and you need it, ask. Note that `./start_server.sh` runs `pkill -9 -f puma`, which also kills :3001; if it vanishes after the user restarted theirs, run the start script again. The keyless log is `tmp/keyless-3001.log`; its boot output carries a "GEMINI_API_KEY environment variable is not set" warning.

**On :3001 a missing voice is expected, not a finding.** A line with no cached audio makes a TTS request that returns 503 (or 400 on a keyless server, where no API key is set), the line plays silent and the game carries on. A 503 or 400 on a TTS request in the network log or console is that, nothing else. Cached lines still play.

### Server and game id

Create the game with the **checked-in helper**, never by hand:

```bash
PLAYTEST_PORT=3001 BREAK_ESCAPE_STANDALONE=true bin/rails runner tools/playtest/new-game.rb <scenario_name>
```

`PLAYTEST_PORT` sets the port in the printed `URL` (default 3000; use 3000 only for audio runs). Don't edit the URL by hand.

`<scenario_name>` is the directory under `scenarios/` — `m02_ransomed_trust`. A numeric mission id works too; a name that doesn't exist prints the list.

**The player's character is set explicitly.** The shared demo user's saved avatar is never inherited and never written: `new-game.rb` pins `BE_SPRITE=<key>` (must be offered for the mission) or a neutral default (`female_office_worker_v2` if offered, else the first offered avatar no NPC wears, else it aborts with `AVATAR FAIL`) on the new game as `scenario_data.player.pinnedSprite`, a tooling-only marker that `games#show` honours (config `playerSprite`, no preference redirect), then checks the rendered sprite is the pick with the account's saved sprite unchanged. There is nothing to restore; `session-stop.sh <game id>` and `tools/playtest/restore-sprite.sh <game id>` stay as quiet no-op fallbacks for restore files an older new-game.rb left. A scenario author adding the marker by hand only pins that mission's avatar.

One argument is the whole of setup. The helper reads the scenario to find which VM it draws flags from and how many it references, synthesises distinctive stand-in values, seeds them the way the standalone new-game form does (before `save!`, so the ERB renders with them), and writes them out as a flag-hints XML for the session's `--flags`. It prints:

```
MISSION=m02_ransomed_trust (id 46)
GAME_ID=987
URL=http://127.0.0.1:3001/break_escape/games/987
FLAG_SOURCE=derived from scenario
FLAGS_EXPECTED=hospital_backup_server:4
VALID_FLAGS=4
PREFLIGHT OK
FLAGS_XML=tools/playtest/m02_ransomed_trust-flags-game987.xml
```

Pass `URL` to `--url` and `FLAGS_XML` to `--flags`. **If it aborts, stop and report it — do not play on.** With no valid flags every submission returns `Invalid flag` and the back half of a VM mission is unreachable; that failure looks exactly like a scenario bug and is not one. A `PREFLIGHT WARN` means fewer flags rendered than the scenario references — usually a VM name mismatch.

Seeded flags reach the scenario only in standalone mode. In Hacktivity mode with a live VmSet (a `vm_set_id` in player_state), the rendered scenario takes its flags and IPs from the VmSet, and seeded `flags_by_vm` / `vm_ips` are ignored (`Game#generate_scenario_data`).

Pass a flag-hints XML as a second argument only when the exact values matter — a real SecGen build, or reproducing someone else's run. Never use `flag{1}`..`flag{4}`: when something goes wrong, a generic value is indistinguishable from the others in a response body.

A scenario with no VM flags needs no special handling; `VALID_FLAGS=0` with no `FLAGS_EXPECTED` is correct there.

The generated XML is named after the game, so it stays matched to the run that used it — `<scenario>-flags-game<id>.xml`. Keep it alongside the session log; together they say exactly what that run was given.

Note `bin/rails runner` chokes on some inline scripts (`IndexError: string not matched`) — pass a file path, which is what the helper is.

Always start a fresh game unless the user asks to resume one.

**Check after bootstrap that you are on the game you created.** m01 seeds `encounteredNPCs` at creation, so `has_progress?` is true even on a brand-new game and the session-resume overlay always appears. It lists every other session for that mission as "Load session #N" — links to *other games*. The session script now suppresses the overlay with `?skip_resume=1` and refuses to click those links, but verify anyway: the bootstrap trace must not mention "OTHER SESSIONS", and your opening tasks must be OPEN, not already complete. If earlier steps look done before you did them, you are on the wrong game.

### Prerequisites

The bridge only exists outside production (`breakEscapeConfig.testBridge`). Playwright lives in the repo (`node_modules`, chromium already installed). If `window.__test` never appears, the server is in production mode or `main.js` failed to load — say so rather than retrying.

The harness needs Node 24, and the system Node is 18 on this machine: run it with `~/.cache/ms-playwright-go/1.57.0/node`. Use `--headless true` here, because headed mode is unreliable.

---

## Step 2 — read the scenario's walkthrough

Scenarios document their critical path in **`scenarios/<name>/TESTING_WALKTHROUGH.md`**. The format is consistent across missions:

- Prose preamble: room layout diagram, prerequisites, minigames used, "the central rule to test against".
- `## Aim: <title>` sections, each with `[Unlocks after: …]`.
- **Numbered steps**, continuing across aims (1…23+), each shaped `**<Location> — <Thing>** — <action> → <expected outcome>`.
- Outcomes are stated as **globals set** (`bernie_gave_key`), **tasks completed** (`task sign_in_at_reception complete`), and **items given**.
- Steps marked *optional*, *(opt)* or "Optional but recommended" are not pass/fail.
- Each aim ends with `**Aim completes when:** …`, listing the required step numbers.
- Some steps are `*KO fallback*` alternates — do not run these on the main path.

Parse those numbered steps into a checklist of `{ number, location, action, expect: { globals[], tasks[], items[] }, optional }`. The stated outcomes are your assertions — you do not need to invent success criteria.

### When there is no TESTING_WALKTHROUGH.md

Not every scenario has one (m01_first_contact does not). Fall back in this order:

1. **`scenarios/<name>/SOLUTION_GUIDE.md`** — where it exists this is often a *better* source, because it carries the actual answers a playtest needs. Its format is numbered step tables grouped into phases:

   ```markdown
   ### Phase 2: Build the Case

   | Step | Action                       | Result                                    |
   | ---- | ---------------------------- | ----------------------------------------- |
   | 8    | Enter IT Room (PIN **<PIN>**) | Task: Access IT Room ✓                    |
   | 9    | Talk to <NPC name>           | Get **<item>** + **<keycard>** |
   ```

   Parse `Step` → number, `Action` → what to do, `Result` → the assertion. Bolded values in the Action column are the literal inputs (PINs, codes). A `—` step number marks an *alternative* route, not a required one. Look for a "Puzzle Solutions Reference" section too — PINs, keys and codes collected in one place.
2. **`scenarios/<name>/dungeon_graph.md`** — lock/key dependency order. Useful for deciding what must happen before what, but it is not a step list on its own. Alongside it, `scenarios/<name>/dungeon_graph.json` holds the same puzzle graph in machine-readable form (`nodes` / `edges`, `soft: true` meaning an optional or narrative edge). Both are regenerated by `ruby scripts/validate_scenario.rb <scenario>`; regenerate before a run so the graph matches the scenario you are playing.
3. **An ad hoc list from the user** — a description of what to try, in order.

Say which source you used at the top of the report; a reader needs to know whether "step 9" refers to a walkthrough or a solution guide.

> Note for future maintenance: if any of these formats change, only this step needs updating — everything downstream works from the parsed checklist.

---

## Step 3 — run the session

The harness keeps one browser open for the whole playtest, reading one JSON command per line on stdin and writing one JSON result per line on stdout.

```bash
node .claude/skills/playtest-scenario/scripts/playtest-session.js \
  --url <URL from new-game.rb> \
  --speed human \
  --flags <FLAGS_XML from new-game.rb> \
  --log tools/playtest/<scenario>-session.jsonl
```

Browsers queue for one of six machine-wide slots: the session takes one before it launches and frees it when it ends, and its stderr says when it waits. Check `tools/heavy-slot.sh --status` first and, when every browser slot is taken, start the session in the background (foreground commands stop at 10 minutes). A driver that opens its own browser runs as `tools/heavy-slot.sh --pool browser node drv.mjs`. `HEAVY_SLOT_SKIP=1` skips the queue for an urgent run.

| Option    | Effect                                                                                                                                                    |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `--flags` | `FLAGS_XML` from `new-game.rb` — the flag values that game was seeded with. A comma-separated list also works                                             |
| `--log`   | Where the session log goes. Defaults to `tools/playtest/session-<timestamp>.jsonl`; `--no-log` disables it — never do that for a run you intend to report |
| `--capture-responses` | A file for every JSON response the game server sends, one line each (method, path, status, body, the session log `seq` of the command that was running and, on a `/feed_post` line, the `npcId` its request named; on sign-in, sign-out, lock and second-step lines a `pc` tag, and on a `/crack` line a `hash` tag, below). For the access model leak check below |

**Browser build mismatch.** If `chromium.launch` fails because the project's Playwright wants a Chromium build that is not installed (seen in cloud containers), set `PLAYWRIGHT_CHROMIUM_EXECUTABLE=/opt/pw-browsers/chromium` and pass `--headless` (there is no display).

### Access model checks

Scripted runs of the access model scenarios (`docs/achitechture/ACCESS_MODEL_PLAN.md`, "How the slice is tested") start the session with `--capture-responses <scratch>/<scenario>-responses.jsonl` and make two checks after every beat, besides what is on screen. What the server recorded: `BREAK_ESCAPE_STANDALONE=true bin/rails runner tools/playtest/verify-run.rb <game_id> --access` (sessions, signed-in PCs, server-recorded card copies, copied files, failed sign-ins per PC and username, lockouts), compared with the record the scenario's `PLAYTEST.md` expects. What reached the browser: `BREAK_ESCAPE_STANDALONE=true bin/rails runner tools/playtest/access-leak-check.rb <game_id> <responses.jsonl>` over the responses so far; any finding (an NPC password, sign-in PC or profile content outside its own desktop, a locked container's contents) fails the beat. The leak check reads the secrets from the server and never prints a value, only the rule, route, response line and owner, so blind runs can use it. `window.__test.access` (`sessions()`, `workstation(pcId)`, `savedCards()`) shows the client's side of the same state.

Tags on capture rows. A `POST` row for `/login`, `/logout`, `/lock_session`, `/mfa/verify`, `/mfa/prompt` or `/mfa/approve` carries `pc: { "pcId": "<id>" }`, and a `POST /crack` row carries `hash: { "hashId": "<id>" }`. The tag is the request's own word for the PC or hash record, and the key is on every such row. It is `null` when the request could not be read (no JSON body, no id, an id over 200 characters, a second-step request about something that is not a PC, or the same field in the query string). Nothing else from the request is stored: no username, password, code, credential or facts. The key is `pc`, not `login`, on purpose: `access-leak-check.rb` reads these tags and refuses a capture with a `login` key. A tagged capture (recorder 1.0.21 and later) takes no `--signin` and no `--logout` (exit 2 if given): the tags place each sign-in, sign-out and lock, so never name them for a new run. `--resume` stays in both modes, because no tag reaches a session that survived a power cut. A capture made before 1.0.21 holds no tags: check it with `--untagged`, and only then give its `--signin` and `--logout` entries as that scenario's `PLAYTEST.md` says. A tagged capture checked with `--untagged`, or an untagged one checked without it, exits 2.

From slice 9.1 the leak check allows a password in two places only: at `postitNote` of a `/login_accounts` answer for a writesDown owner's own PC, and in `savedNotes` once such an answer has carried it; it also reports any NPC record carrying creds, role, awareness, habits or workarounds. The `habits` block of `verify-run.rb --access` and the validator's habits report name who never locks and whose password is on a note, so neither is shown to a tester playing blind. From slice 9.1 step 5, `verify-run.rb --access` prints a `gate` line for each gate with a `noHold`; like the rest of the habits block it is not for a tester playing blind.

Networks (`docs/achitechture/ACCESS_MODEL_SLICE_9_3_PLAN.md`): `verify-run.rb --access` also prints `footholds`, `gainedFootholds`, and `remote` and `foothold` beside each session; the leak check also reports a file share's content outside a `/container` answer for that share, and a network or resource name, host or observations outside `GET /network`, `/network/*`, `/container` and the `footholds` block of `/scenario`; `window.__test.access.footholds()` and `networkView(footholdId)` show the client's side. Drive the network screens by their stable attributes while the network view is the active minigame: `data-host-id` on a host row, `data-resource-id` on a resource row, `data-action` (`sign-in`, `open`, `observe`) on the control, for example `{"cmd":"mg","action":"clickSelector","args":["[data-host-id=\"lena_pc\"] [data-action=\"sign-in\"]"]}`. A jack's prompt (the plant confirm, "Unplug it", "Leave it") is a `gameConfirm`, not a minigame, and `mg clickSelector` looks only inside one: answer it with `{"cmd":"dismiss","label":"Unplug it"}`, which clicks the overlay button whose text contains the label.

`--flags` is what makes a non-VM playthrough possible. Pass the XML once at startup and write `<flag:1>`, `<flag:2>`, … in the trace wherever a flag value is needed; the harness substitutes the real value before dispatch and records the substitution in the log. `{"cmd":"flags"}` reports what was configured and every token used so far — that list is the raw material for the flag rows of the earned-secrets table.

### Keeping the session alive between tool calls

The harness holds one browser for the whole playtest, so it must outlive the
call that starts it. Do not launch it and pipe a single command in — that closes
stdin, the browser dies, and the next command starts a fresh game. Use the
checked-in pair:

```bash
tools/playtest/session-start.sh \
  --url <URL from new-game.rb> \
  --speed human \
  --flags <FLAGS_XML from new-game.rb> \
  --log tools/playtest/<scenario>-session.jsonl

tools/playtest/cmd.sh <game id> '{"cmd":"brief"}'
tools/playtest/session-stop.sh <game id>
```

`session-start.sh` passes every argument through to `playtest-session.js`, keys
the session on the game id in `--url`, and prints `SESSION=<tag>` once the
browser reports ready. Never put a query string on the `session-start.sh` URL:
the session tag comes from the number at the URL's end, so with a query string
it falls back to the process id and `cmd.sh <game id>` finds no session. The
harness adds `?skip_resume=1` itself. `cmd.sh` sends one JSON command and prints the reply.
`session-stop.sh` syncs before quitting and removes the scratch.

Difficulty and role pages before the game: pass `--difficulty <name>` and `--role <name or id>` to `session-start.sh`.
Without them the page's default is taken and reported (`start-page` line); an unknown name fails, listing those offered.
The driver never changes a saved sprite or name unless `BE_SPRITE=<key>` is set (with no saved sprite it takes the first offered and says so); if it cannot get in without that, it stops.

Its working files — `tools/playtest/pipes-<tag>/` and `<tag>.pid` — are
gitignored and belong to that run alone. Do not write a per-run copy of these
scripts; that is how `cmd1047.sh`, `cmd1048.sh` and friends accumulated. What is
kept from a run is the report, the trace, the flags XML and the session log.

**The browser is headed by default — the user is meant to watch it.** Only pass `--headless` if the user explicitly asks, or if there is no display.

Movement is already legible to a watcher: `moveTo` issues a real canvas click, so the game's own click indicator and pathfinding animation play exactly as they do for a human. Do not add a separate movement marker.

### Speed

| `--speed`        | Between steps | After a dialogue line | Use for                                |
| ---------------- | ------------- | --------------------- | -------------------------------------- |
| `fast` (default) | none          | 120 ms                | Automated regression runs              |
| `human`          | 900 ms        | 850 ms                | Watchable demos, showing someone a bug |

Speed changes pacing only. Waits stay deterministic in both, so `fast` is not less reliable — it is just not watchable. Prefer `human` whenever the user is present, and switch mid-run with `{"cmd":"speed","value":"human"}`.

### Approaching things: use moveToNear

`moveTo(entity.x, entity.y)` then `interact()` is the obvious move and it is wrong. The engine measures range from a point offset up to 45px in the direction the player faces, so walking as close as possible can push that point *past* a near target and the interaction is refused at a distance the player is practically standing on. This has twice been misreported as a game bug on a mission that works.

```json
{"cmd":"moveToNear","id":"derek_cabinet"}
{"cmd":"interact","id":"derek_cabinet"}
```

**When people walk about, use `walkTo`.** It re-aims while a character moves, goes through unlocked doors one room at a time, and never tries a locked one. For missions with needs, `sendTo` sends a character to an object through the mission's own routine (no teleport), `waitUntilUsing` waits until they are using it, and `where` says where they are:

```
{"cmd":"walkTo","id":"<npc or object>","interact":true}
{"cmd":"sendTo","npc":"<npc>","id":"<object>","useSeconds":20}
{"cmd":"waitUntilUsing","npc":"<npc>","id":"<object>","timeoutMs":60000}
{"cmd":"where","npc":"<npc>"}
```

An untold playtest uses `walkTo` only: sending people about is for proofs and scripted checks. Reasons for each refusal are in `docs/test-bridge.md`.

`getState().nearby` reports `distance` (plain) and `interactDistance` (the engine's actual measure). **`inRange` follows `interactDistance`.** If you see a small `distance` but `inRange:false`, that is the offset, not a bug — call `moveToNear`. Full mechanism in `docs/test-bridge.md`.

### Locks and doors: `lock` and `enter`

`{"cmd":"lock"}` solves the lock minigame that is currently open: it picks the key (add `"key":"Main Office"` to choose among several), clicks the keyhole, and waits for the unlock to finish. For PIN and password locks pass `{"cmd":"lock","code":"<PIN>"}`; it handles both a typed field and a keypad that has to be tapped digit by digit. Do not click canvas coordinates by hand: the coordinates a lock reports are **centres**, reading them as top-left corners silently does nothing, and that mistake has cost a run. The reply's `ok` is the lock's own verdict (`result.success`), never what opened next: `chainedInto` only names the minigame that followed (a container after a solve, or after a lockout).

Key locks record no success in their result, so with no own verdict `ok` falls back to the target's real locked state: it was locked when the command began, the pad has closed, a key was inserted (or the pad was in key or pick mode), and the target is now unlocked (`ok:true`, `via:"lockable-state"`). Still locked, or an unlock by a script while the pad is open, gives `ok:false`.

A code is sent once and the command waits for that attempt to be answered, however slow the server (up to 8 s), instead of re-tapping. Reply reasons when `ok` is false: `wrong-code` (an answered wrong attempt; carries `attemptsUsed`, `maxAttempts`, `lastFeedback`, filled for password locks too), `not-submitted` (nothing was sent after 1.5 s, for example a missed tap), `network-error` and `time-locked` (the same silence, but the screen shows a network error or a lockout), sign-in and Wi-Fi join screens have no attempt counter, so they are judged by the message line (`wrong-code` when it changes, otherwise `no-answer` after 8 s), `no-answer` (sent, but no answer within 8 s), `lock-failed` (the lock reported failure, such as a lockout; keeps the attempt count), `refused` (the target refused, for example a PC that is off), `no-verdict` (the pad closed without a result and the target is still locked), `unsolved` (still open), `pad-closed` (the pad closed before it became actionable), `lock-never-became-actionable`, `no-active-minigame`.

**Flag redaction.** Typed flag values stay out of everything the harness writes except the `--capture-responses` file (server bodies, kept raw on purpose for the leak check). A value typed at a real flag station is registered as a secret, and any `flag{...}`-shaped text is masked wherever it appears, in stdout replies and in every session jsonl record (`in`, `out`, `flag`, `vm`), `drain` entries, `mg getState`, and error replies. Values given with `--flags` and values that `<vmflag:REF>` resolves to are registered too, so they are masked wherever they turn up (a `lock` code, a terminal or field that does not mention a flag, `eval`). Masked text becomes `[redacted N chars]`; `<flag:N>` tokens stay as tokens. A plain, non-`flag{...}` value typed at some other screen (even one whose text mentions "flag", such as an inbox triage screen) is not registered, so only that one `mg type` echo is masked; use `<flag:N>` or `<vmflag:REF>` to be safe. To see a typed value in the reply, put `"showTyped":true` at the top level of the command, `{"cmd":"mg","action":"type","args":[0,"..."],"showTyped":true}` (inside `args` it is ignored); it shows in that reply only and is never written to the jsonl.

`{"cmd":"enter","room":"main_office_area"}` walks through to an adjacent room. Use it rather than `moveTo` coordinates. Two things make doors awkward and both have ended runs:

- Rooms load lazily, so the destination does not exist until you are in it.
- **An unlocked door is removed from the scene once opened, on both sides.** `moveToNear("door:...")` then fails with `unknown-entity`, which reads like a broken door and is not one. `enter` doesn't depend on the sprite: it works out the doorway from the room's connections, in either direction, with no `room` call needed first. `window.__test.doorways()` lists them.

The normal sequence for a locked door is: `room` → `moveToNear` the door → `interact` → `lock` → `enter`.

### Finding things: `room`, not `brief`

`brief` lists only what is within about six tiles, capped at 25 entries. That is right for deciding what to do next and wrong for finding anything: stand in a doorway and you will see two chairs and conclude the desk you want is not in the scenario.

`{"cmd":"room"}` lists every interactable in the current room at any distance — objects, doors and NPCs, with ids and coordinates. Pass `{"id":"<room_id>"}` for another room. Use it on entering a room, then `moveToNear` the id you want.

`visible: false` means the object exists but has not been revealed yet. That is content gated behind something, not a missing object — do not report it as absent.

### Conversations: use `converse`, not a hand-rolled loop

`{"cmd":"converse","id":"<npc_id>"}` opens a conversation and drives it forward in one command: it continues while the dialogue continues, takes the choices you named, and at the first choice you did not name it stops and lists the options (below). When the conversation ends it closes the minigame and returns the transcript, the branches it chose, and the inventory afterwards.

Use it for every NPC. An unfinished conversation input-locks the main world, so every later movement and interaction is refused with `minigame-active` — three runs have died exactly this way, marching through a hundred commands into a game that stopped listening. `converse` closes the conversation when it finishes; the one case it leaves open is a stop at an unnamed choice, which says so (`ok:false, reason:"stopped-at-choice"`) and must be answered or closed before anything else.

- `choices: ["^Yes", "audit"]` — regexes matched against the visible options; the first option any of them matches is taken. **If none matches, `converse` does not pick for you** (choices are real story decisions; in m01 the old default took the fight option with Derek). It stops at that choice point with **`ok:false`** (a stop means decide, not carry on), leaves the conversation open and the world input-locked, and returns `stoppedAtChoice: {speaker, options:["1. …","2. …"]}` with `reason:"stopped-at-choice"`. Answer with `{"cmd":"converse","choices":["<regex>"]}` (no `id` continues the open dialogue) or `{"cmd":"mg","action":"chooseIndex","args":[n]}`. `"close":true` closes the conversation at a stop instead (still `ok:false, reason:"closed-at-choice"`, so the stop is never read as a finished conversation).
- `explore: true` is the opt-in for the old behaviour: take each option not taken before, then stop when the hub is spent. Use it only where every branch is safe to commit (a hub of information questions), never on a briefing or a confrontation.
- `exhaustedBranches: true` means the conversation was a hub with nothing new left (only with `explore`, or after a named pattern repeated).
- `hitTurnLimit: true` means it ran to `maxTurns` — report it; it may be a loop.
- `ok: false, reason: "no-dialogue-appeared"` means the target opened something that is not a conversation. Phones are the common case: they open a **contact list** first. Read `contacts` from `mg getState`, then `{"cmd":"mg","action":"clickText","args":["<contact name>"]}` to open the message, and read the transcript from the state text.

### Clustered targets and the disambiguation menu

Where interactables sit close together — a memo on the desk beside the NPC you want — the engine gathers everything within 32px of the click and, with more than one, raises a disambiguation menu. This is the normal path, not an error: `interact(id)` drives the menu itself and picks your target by name, reporting `mode: "via-interaction-menu"`. `moveToNear` warns you to expect it with `viaMenu: true` and names the rival in `nearestCandidate`.

Two consequences worth knowing:

- **Plain centre distance is the binding measure**, not `interactDistance`. A target outside 32px plain is not gathered at all, so it can neither be clicked nor appear in the menu — however close `interactDistance` looks. That is what `arrived-but-outside-plain-range` means.
- **`moveTo` walks on the keyboard when the destination is near an interactable**, because a world click there would open it instead of moving. You will see `via: "keyboard(avoids-click-trigger)"` and `avoidedTrigger`. It is slower and can report `blocked`; that is a real obstruction, not a bug.

### `ok: true` is not enough — check `mismatch`

Interactables sit close together and the game routes a click by proximity to the click point, so asking for an NPC can open a note lying on the desk beside them. `interact()` now reports what actually opened:

```json
{"ok":false,"mismatch":true,"reason":"wrong-target-opened","opened":{"id":"notes","title":"Visitor Sign-In Log"}}
```

**`mismatch: true` is a FAILURE.** Close it and approach again with `moveToNear`, or pick your target from the disambiguation menu. Recording it as a pass means the rest of your trace is playing a different mission.

How it is decided (changed October 2026): the bridge records which object, NPC or door the engine's own handlers (`handleObjectInteraction`, `tryInteractWithNPC`, `handleDoorInteraction`) were given for this click and compares its id with the one you asked for; a different one is `ok:false, mismatch:true, reason:"wrong-target-opened"` with `engineTarget` naming what the engine acted on. This check runs on every confirmation path (minigame, overlay, event). It no longer compares the object's name with the minigame's title, which reported working interactions as failures (Infected Terminal opens "Ransomware Impact Display", a Signing Case opens "Fingerprint Reader").

Two limits. A door's own click zone calls its handler directly, so a door opened that way leaves no record; for a door whose lock minigame opened, the bridge reads the minigame's door instead. When neither source exists the reply carries **`targetUnverified:true`**: a minigame, overlay or event confirmed the click but nothing proves it is the target you asked for, so check what opened yourself. Overlays: see the `gameDisplay`/`gameConfirm` rule below under the command loop; a tutorial or session prompt, or a message that appears on a timer, comes back `ok:false, reason:"unrelated-overlay"`. A minigame that opens during the approach walk with no recorded target is accepted when it is the target door's own lock, and otherwise is `ok:false, reason:"unrelated-minigame"` (a timed or forced event, or an earlier interaction's delayed open). `enter` passes that reason through. Door overlays (`gameAlert`) never count as a click's effect.

### Where the click lands, and what a move can report (November 2026)

`interact(id)` clicks a point inside the target's own hit area that no other interactable claims (it used to click the object's top-left corner, which could sit inside a neighbour: sis02's HMI-OPS-01 opened the status board that way). Read these fields on every reply:

- **`picked`** is what the engine's handler actually got. **`picked.matches:false` is a failed step**, whatever opened. `matches:null` means the engine's target had no id: check what opened before recording a pass, as with `targetUnverified`.
- **`aim.clean:false`** means the target shares every point with `aim.sharedWith`. A menu may appear, and `interact` answers it by name.

Use `moveToNear`, not `moveTo`, to get beside a target: it walks without sending any click. A move can come back `ok:false` for these reasons:

- **`move-triggered-interaction`**: a click the harness sent to walk landed on something and opened it. That is a harness fault, not a finding: close what opened and reposition with `moveToNear`.
- **`move-interrupted-by-game-event`**: the game started something on the way (a conversation, a call, a sight challenge, a timed event). Any player gets that, so it is not a failed step: deal with it, since it may be the mission's next beat, then repeat the move. Any range or contest warning the move had reached is kept in `arrival`.
- **`blocking-ui`** names what is in the way (`blockingUi.kind`): an interaction menu to choose from or close, or an overlay to dismiss.
- **The ending-check overlay** ("Before the mission ends", or "Before you go on" for an `#ending_check:early` ask, `#ending-check-overlay`) shows in `brief` as `blockingUi` with its buttons. Escape answers it "Keep going" ("Finish them first" when early) and holds the debrief, so `mg close` and `pressKey Escape` refuse while it is up. Answer it with `{"cmd":"endingOverlay","action":"end"}` (clicks `#ending-check-end`: "End the mission now", or "Go on now" when early) or `"keep"` (`#ending-check-keep`: "Keep going", or "Finish them first").
- **`movement-prevented`**: a script has switched movement off. Finish whatever holds the player.

To test that progress survives closing the tab, close with `page.close({runBeforeUnload:true})`. Playwright's `browser.close()` skips pagehide, so it behaves like a crash and loses the last few seconds by design.

### Inventory items: `openInventoryItem`

`{"cmd":"openInventoryItem","item":"phone"}` clicks the item in the inventory tray the way a player does. `item` is a tray index, an item id, a type (`phone`, `workstation`, `notepad`) or a name (exact, then substring); `{"cmd":"inventory"}` lists the tray with those fields. Matching goes index, id, exact name, type, then name substring; a tier that hits more than one item fails with `ambiguous-item` and the candidates (use the id or index). The reply names what opened (`opened:{id,title}`) and `matchedBy`. If another element covers the item the reply is `item-obscured`. Keys on a key ring are not separate tray items; open the ring. Notes you pick up are not tray items: they go into the Notepad, so open `notepad` and read them there. A forced conversation (briefing, debrief) blocks the tray, and the reply says `blocking-ui` or `minigame-active`. A droppable item (the lab's kit devices, the parcel) opens a menu, "Drop here" and "Examine": `openInventoryItem` then replies `menu:{title,items}` and leaves it open, and `{"cmd":"inventoryAct","item":"kit_deviceB","entry":"Drop here"}` clicks the item and the entry in one step (`menu-entry-disabled` with a reason in a doorway or between rooms). `inventoryAct` reports a confirm overlay as confirmed without clicking Confirm; follow it with `dismiss` "Confirm".

**Phone contacts are not room entities.** `converse` and `moveToNear` resolve only people and objects in the current room, so a phone contact such as `agent_0x99_handler` (Agent HaX) always returns `unknown-entity`. That is a harness limit, not a bug: an m05 run on 19 Dec reported the HaX hub unreachable for this reason. Open a contact the way a player does: `{"cmd":"openInventoryItem","item":"phone"}`, then `{"cmd":"mg","action":"clickControl","args":["<contact name>"]}` on the contact row, then `{"cmd":"mg","action":"clickText","args":["<exact choice text>"]}` on the choice. An incoming call with `ring.untilAnswered` is not an `activeMinigame` while it rings: it shows as a banner in `#phone-ring-layer` with Answer and Decline, and it rings until someone clicks one, so a driver must click Answer, as a player would. A run that only waits for a minigame reports "no call" (m01 R2, 19 Dec), and an unanswered call can be replaced silently by the next call from the same contact.

On a genuine failure, `interact()` reports `plainDistance` and `engineDistance`. Compare **`engineDistance`** against `range` — `plainDistance` is not what the game tests, and comparing it has already sent one run chasing a phantom inconsistency.

### Two traps that will cost you a run

**A bridge code change never reaches an already-open session.** The page imported the ES module at load; editing anything under `systems/test-bridge/**` has no effect until you quit the harness and start a new one. If a method you just added is missing from `Object.keys`, that is why — restart, do not re-issue the command.

**`resume` can rewind inventory while leaving story globals ahead of it.** After `{"cmd":"bootstrap","resume":"resume"}`, check `inventory` against what you expect: an NPC's `hasTalked` can reset even when the global it set is still true, so you may need to redo the most recent conversation. `resume` now defaults to `"resume"`, which keeps the game you are on; `"new"` clicks New Session and abandons the current game for a fresh one, so pass it only when you want that, and pass `"resume"` explicitly in briefs so the intent is on the page. Prefer a fresh game from `new-game.rb` and `resume:"resume"` over `resume:"new"`.

### The command loop

Always open with `bootstrap`. It clears the staggered opening overlays — session resume prompt, tutorial prompt, title screen, notes — by clicking real controls, and confirms the overworld is *stably* clear before returning. It does **not** play the opening briefing (a conversation whose choices commit the story). If a dialogue is open it stops with `briefingPending:true, settled:false` and the dialogue in `state`; play it with `converse` / `mg`, then call `bootstrap` again (the tutorial prompt appears once the briefing closes). `"tutorial":"decline"` is how bootstrap *answers* that prompt (it clicks `#tutorial-no`); it does not stop the prompt appearing, so a run that plays the briefing by hand sees the modal and needs a second `bootstrap` to dismiss it. That is intended. For regression runs where the briefing choices do not matter, add `"autoBrief":true` and it drives the briefing with choice 1 as before:

```json
{"cmd":"bootstrap","tutorial":"decline","resume":"resume"}
{"cmd":"bootstrap","tutorial":"decline","resume":"resume","autoBrief":true}
```

Then, per walkthrough step, the loop is: **read `brief` → act → wait deterministically → assert**.

```json
{"cmd":"room"}
{"cmd":"moveToNear","id":"receptionist"}
{"cmd":"converse","id":"receptionist","choices":["sign in","^Yes"]}
{"cmd":"waitFor","kind":"task","id":"sign_in_at_reception","timeoutMs":8000}
```

**Send one command, read its result, then choose the next.** Do not queue the mission up front. This is the single most common way a run dies: an early `ok:false` goes unread, the world is input-locked behind an open minigame, and the run sends hundreds more commands into a game that stopped listening. Five runs have ended this way, one of them 200 commands past the refusal. Treat every `ok:false` as a stop-and-fix.

`eval` takes a function expression that runs in the page: `{"cmd":"eval","fn":"async () => { ... }"}`. Do not pass an async IIFE string (`(async () => {...})()`): it would run in Node, so the session refuses it with `eval-not-a-function`. An error thrown in the page comes back as an `ok:false` reply (`reason:"eval-failed"`, with `error`) and does not end the session.

A `gameDisplay`/`gameConfirm` overlay counts as a click's effect only when the target's own handler raised it (during the handler or within 150 ms of it returning). A timed message that appears later is `unrelated-overlay`. `enter` returns `wrong-door-opened` (with `engineTarget`) when the door click acted on a different door, and `openInventoryItem` scrolls the tray item into view before its hit test (`item-off-screen` if it is still outside the viewport).

Prefer the high-level commands — `room`, `converse`, `lock`, `enter`, `openInventoryItem`, `cyberchef` — over hand-rolled `mg` and `eval` sequences. Each of them exists because the hand-rolled version failed a run.

Full command list is in the header of `scripts/playtest-session.js`.

**Viewport.** The default is 1400x1000. Pass `--vw 600 --vh 900`, or set `VW` and `VH` in the environment (the arguments win), to check a narrow or phone-sized layout. Confirm with `{"cmd":"eval","fn":"() => window.innerWidth"}`.

**Toasts.** `{"cmd":"toasts"}` returns every notification shown since the last call, then clears the list: `{count, toasts:[{at, type, title, message}], messages:["Locked: Requires key. ..."]}`. A MutationObserver installed at page load records each `.notification` element as it is added, so a toast that has already faded is still caught (don't poll `.notification-message` yourself). Call it once before the action to clear anything from the opening, then again after. Info and success toasts raised while a minigame is open are held by the engine until it closes, so they appear after the close, not during. A page reload clears the list.

### Driving dialogue

Use `converse` (above) for whole conversations. The manual actions here are for when a step turns on one specific line or branch — asserting what an NPC says, or steering a choice that gates a later step.

`brief().dialogue` gives you `speaker`, `text`, and `choices` as `"1. …"` strings matching the on-screen numbers.

- `awaitingChoice: true` → `{"cmd":"mg","action":"choose","args":["^<pattern>"]}`
- `canContinue: true` → `{"cmd":"mg","action":"continue"}`

**Select choices by regex, not by number.** `choose(2)` is fine while exploring, but a recorded step must use a pattern: Ink options are conditional, so an index silently picks a different line once a gated option appears above it, and the run continues down the wrong branch still passing. A pattern turns the same edit into a failure naming the choices that were actually on screen (`choice-no-match`), and refuses to guess when a pattern matches two options (`choice-ambiguous`). Anchor patterns with `^` and keep them short — enough to identify the line, not so much that any rewording breaks them.

Use `{"cmd":"mg","action":"matchDialogue","args":["<pattern>"]}` to assert an NPC's line without acting, where a step's point is what a character *says*.

Pressing continue while choices are showing does nothing — that is correct game behaviour, not a failure. The session waits for `waitForDialogue` after each advance, so you never need to sleep between lines.

Choose the option the walkthrough names. Where it says "any opening choice", pick the one matching the outcome under test — m02 step 4 notes that a truthful line sets `was_honest` → `bernie_trusts_player`, which gates a later step, so the choice is not arbitrary.

### Minigames

When `brief().activeMinigame` is non-null, main-world actions are refused (`reason: 'minigame-active'`) — the engine has disabled scene input. Drive `{"cmd":"mg","action":…}` instead. `{"cmd":"mg","action":"getState"}` returns that minigame's own state; every minigame at minimum reports its visible `text`, `controls[]` and `fields[]`, so you can act on any of the 43 without special-casing.

Two need judgement:

- **`lockpicking`** renders into its own nested Phaser canvas, so `clickText` and `clickControl` have nothing to act on. Note that a key-type lock opens this same minigame *even when the player holds the right key* — a "key lock" step is a real step, not a skip. Read `getTestState()` and branch:
- **`container`** nests. `getState().items` lists each entry with a `kind`:

  - `kind: "take"` → the item goes into the inventory and the container stays open.
  - `kind: "view"` → the item is taken **and** a viewer (notes, text file) opens on top. Closing that viewer **re-opens the container**, it does not return you to the overworld. `returnsToContainer: true` on the viewer's state says so, and `close()` reports `returnedToContainer`.

  Use `{"cmd":"mg","action":"take","args":["<item name>"]}` — it clicks the real element whichever markup the container uses (`.container-content-item` for bins and safes, `.desktop-icon` for PCs) and tells you whether a viewer opened. To empty a container: `take` each item, and after a `view` item close the viewer once and expect to be back in the container. Do not treat the reappearing container as a stray minigame and close it in a loop. `take` waits up to 5 s while a reopened container still shows "Loading contents..."; with a note viewer on top it answers `reason:'note-open'` (close the viewer first, it returns to the container). `close()` of a viewer waits (up to 5 s) until the container is back and loaded, and `returnsToContainer` is false when the item taken was the last one in an ordinary container: that close ends in the world (`nowActive:null`).

  - `keySelection: [...]` present → the player holds more than one key, so a *selection* screen is showing first. `clickCanvas` the chosen entry's `x`/`y` (each has a `label`), then re-read state; `keyTarget` appears afterwards.
  - `keyMode: true` with `keyTarget` → one `{"cmd":"mg","action":"clickCanvas","args":[keyTarget.x, keyTarget.y]}` inserts the key, checks the cuts and completes the lock by itself. Report a plain **PASS**.
  - pick mode → picking is dexterity and cannot be driven. Use `{"cmd":"mg","action":"completeLockpick"}`, which refuses unless the player is genuinely carrying a lockpick kit, and report **PASS (assisted)**. Prefer `{"cmd":"eval","fn":"() => window.__test.pickLock('<door or object id>')"}`: it walks up, opens the lock, switches from key mode and waits for the unlock event. `completeLockpick` now also waits (up to 8 s) until the lock reads open and returns `unlockApplied`, so an `enter` straight after it no longer reads `door-locked`.
  - Mark **BLOCKED** only when the player has no lockpick and no key — i.e. when a real player could not open it either. That is a scenario finding worth reporting.
- **`flag-station`** reports `requiresExternalVm: true`. See Step 4.

### When an action is refused

`{"ok": false, "reason": …}` is informative, not a crash:

| reason                  | Do this                                                                                                                                                              |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `minigame-active`       | Drive `mg` instead                                                                                                                                                   |
| `blocking-ui`           | `{"cmd":"dismiss","label":"<button text>"}`                                                                                                                          |
| `ambiguous-blocking-ui` | `dismiss` with no label presses only an X (`.minigame-close-button`, `aria-label=Close`) or a lone close-like button (close, ok, continue, got it, done reading, dismiss; a lone "Continue" or "OK" can be a game's own advance button when its X is hidden), and never a real action such as "I'm done at the desk", "Read the debrief again" or "Close anyway" (fixed December 2026; before that it did, and produced false bug reports). Check `ok` on the result. When it returns `labels`, re-issue `dismiss` with an explicit label only if you mean that action. **Never guess** — the session-resume overlay's buttons include "New Session", which discards the save and reloads mid-run |
| `still-out-of-range`    | The game walked the player but stopped short; `moveTo` closer, then retry                                                                                            |
| `different-room`        | The target is within reach on distance but belongs to another room than the one the player's feet are in (typically standing behind a south room's back wall, which counts as the north room). The game refuses it by design; walk into the target's room (`moveToNear` does) and retry |
| `unknown-entity:<id>`   | Not loaded or not in the scan; check `brief().nearby`                                                                                                                |

If `interact` reports `ok: true` but `brief()` shows **no** active minigame and **no** state change, and `drain()` shows no event, suspect a game-side bug before retrying the same call. The bridge is reporting truthfully that it clicked; the game simply did not react. Retrying identically will not help — capture the log and report it.

---

## Step 4 — VM-backed steps

Missions like m02 include steps performed on a real VM (SSH in, exploit ProFTPD, recover a flag) and submitted through the `flag-station` minigame. The browser bridge cannot do this work. When you reach such a step, **ask the user** which they want, unless they set a policy up front:

| Policy              | Behaviour                                                                                                                                                                        |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `vm-step`           | Real VMs under a Hacktivity playtest game: run the mission's named solve steps and submit `<vmflag:REF>`. The only automated policy that earns a flag. See "VM steps" below |
| `session` (default) | Submit `<flag:N>`, substituted from the `--flags` XML given at session start. The normal choice for any non-VM playthrough                                                       |
| `pause`             | Stop and wait for the user to do the VM work themselves, then continue. Only meaningful where VMs actually exist — and the only policy that can produce a solvability pass       |
| `test-flags`        | Submit the positional stand-in `test:flag:1`, `test:flag:2`, … Use only when no real flags were seeded; it proves the station wiring and nothing else                            |
| `skip`              | Mark **BLOCKED** and continue, so the rest of the path still gets exercised. Downstream steps gated on that flag are BLOCKED too — say so rather than reporting them as failures |
| `stop`              | End the run there and report everything up to that point                                                                                                                         |

Under `session` and `test-flags`, still go and get the flag's **in-game prerequisite** first — the in-game item that gives the VM credentials (the brief names it). The flag value itself cannot be earned without a VM, but the route to it can, and the earned-secrets table must show which half the run covered.

### The two environments, one trace

The game is developed in two places, and a playtest must work in both:

| Environment               | VMs  | Flags come from                                    |
| ------------------------- | ---- | -------------------------------------------------- |
| This machine (standalone) | none | Flag-hint XML you supply at game creation (Step 1) |
| The VM dev environment    | real | The VM build, via Hacktivity's `vm_context`        |

**Write traces with `<flag:N>`, never literal values.** The harness substitutes it from `--flags` and logs the substitution, so one trace runs unchanged in both environments and the log records exactly which flags were handed over rather than earned. A trace with hardcoded flag values breaks against real opaque flags and hides the handover.

`test:flag:N` is the older stand-in, resolved server-side to that station's Nth real flag. It remains valid where no flags were seeded.

```json
{"cmd":"mg","action":"type","args":[0,"<flag:1>",{"submit":true}]}
```

Note the token is **not** `flag{1}` — SecGen XML often uses `flag{1}`…`flag{4}` as the actual values, so that form is always treated literally and never positionally.

### VM steps (a Hacktivity playtest game with real VMs)

Setup and recovery are in Hacktivity's `docs/vm_playtest/RUNBOOK.md` (read it first; commands, environment, `--status`, `--bump`, `--start`, `--finish`). The game runs on Hacktivity as a playtest account, not standalone, so there is no `--flags` XML: flags are earned from the VM.

You run **named steps only**. You never run a command on a VM and never see or write exploit text; the solve (`lib/playtest/solves/<mission>.rb` in Hacktivity) holds that and `vm_step.rb` runs it. Start the session with the extra options:

```bash
PLAYTEST_PASSWORD=... node tools/video/capture/login.mjs --email <playtest account full email>   # prints the storage state file
tools/playtest/session-start.sh --url <game url> --storage-state <that file> \
  --game-id <id> --hacktivity-dir <path to Hacktivity> --log tools/playtest/<mission>-session.jsonl
```

`login.mjs` signs in through the Devise form (password from `PLAYTEST_PASSWORD`, token from the dev letter_opener folder), saves a Playwright storage state per account and signs in again when the session has timed out. `HACKTIVITY_DIR` replaces `--hacktivity-dir`. One browser per game: quit this session before any filming.

Order of a run:

1. Play the game to the VM launcher (the Kali post-it gives the desktop login) as for any scenario.
2. Run the steps in the order `{"cmd":"vm","list":true}` shows (`requires` says what must come first). `desktop_login` first, with the credentials you read in game:
   `{"cmd":"vm","step":"desktop_login","args":{"desktop_user":"...","desktop_pass":"..."}}`.
   Inputs the game hands the player (a sticky-note password) go in `args`; they are kept out of the session log.
3. `vm` returns `{"job":"vm-1"}` at once. Collect it with `{"cmd":"vmwait","job":"vm-1"}`, sent through `cmd.sh` **with a timeout and `run_in_background`**, so a long step costs no tokens and the 60 s default does not cut it off: `tools/playtest/cmd.sh <game id> '{"cmd":"vmwait","job":"vm-1"}' 1800`. The session handles commands one at a time, so browser commands queue behind a pending `vmwait`; send them after it returns. The reply is the step's JSON (`ok`, `exit`, `seconds`, `flags` as refs, `facts_used`, `summary`). Exit 1 is a step that ran and did not meet its check; exit 2 is a refusal. Report both as findings with the JSON; do not retry blindly (steps are safe to repeat, but a repeat that fails the same way is the finding).
4. A flag comes back as a ref such as `shatter_server:flag_1`. At the flag station type the token `<vmflag:shatter_server:flag_1>`; the session fetches the value (`vm_step.rb --flag-value`), substitutes it and logs `source: "vm-step"`. Never ask for or write a flag value yourself.
5. At the end run `BREAK_ESCAPE_STANDALONE=true bin/rails runner tools/playtest/verify-run.rb --log <session log> <game id>` (in the Break Escape checkout, as for any run): flags with `source: "vm-step"` count as **earned in game** in the earned-secrets table; `--flags` and `test:flag` stay "handed over". A log claiming more VM-earned flags than the game recorded fails.

**Finishing.** On a pass, the orchestrator runs `mission_vm_session.rb --game <id> --finish`; on a failure, `--finish --keep` (the set is kept for 24 hours; relinquish later). You do not run either, and you never delete, rebuild or revert anything.

**Escalation if you are stopped by the safety classifier.** Do not retry or reword. Report to the orchestrator `{"blocked":"classifier","step":"<step name>","session":"<TAG>"}` and stop. The orchestrator starts one opus48 subagent with a clean context (the same task brief and the session tag, without the earlier transcript), which resumes at that step in the same live session. If that agent is stopped too, the orchestrator asks the user. Because you only name steps, this should be rare.

Where VMs genuinely exist outside a Hacktivity playtest game and the point of the run is to verify the VM work itself, use `pause` and let a human do it; `test:flag:N` proves the station, rewards and task wiring, and nothing about whether the box is exploitable.

Real flag values still work everywhere, so `flags` and `test-flags` can be mixed in one run. Never set the flag global directly.

Pick the policy from the purpose of the run (see "What a playtest is for"). `test-flags` is right for plumbing and for unexpected-behaviour runs, and is the only option in standalone. It is never a solvability pass: a flag that could not be earned in this run is a row marked "no" in the earned-secrets table, and everything downstream of it is exercised but unproven. Only `vm-step` (named steps on a Hacktivity playtest game) or `pause` (a human doing the VM work) turns that row into a "yes".

---

## Step 5 — report

**You may not classify a finding as a game or scenario bug.** Report what you observed and what you could not complete, with evidence. Every time this harness has asserted a game bug it has been wrong, and the wrong classification is what wastes the reader's time. If you believe the game is at fault, say "could not complete step N; suspect engine, evidence: ..." and let a human rule on it. Rule out these three first, in order: (1) the target was never actually in engine range — check `interactDistance`, not `distance`; (2) the harness reported success without confirming anything opened; (3) you drove the UI wrongly. Only when all three are excluded is "suspect engine" worth writing.

Write the report to `tools/playtest/<scenario>-report.md` and the replayable command trace to `tools/playtest/<scenario>-trace.md`. **A subagent's Write of a file named `REPORT.md` is refused** (Claude Code rule; see the gotchas list), so a subagent tester returns the report as its final message and the orchestrator saves it. Do NOT append run reports to this skill — a skill is instructions, and a growing pile of past runs inside it costs every future run tokens for no benefit. `tools/playtest/m02-report.md` is the shape to copy.

Scenarios run 15–25 numbered steps across 4–6 aims, so report per step, grouped by aim, and keep each line to one row.

The report opens with four things, in this order, before the step results:

1. **Which of the three questions** the run answers (plumbing / unexpected behaviour / solvability).
2. **The session log path**, and the game id.
3. **`verify-run.rb` output**, pasted in full.
4. **The earned-secrets table**, in the format given above.

Rows marked "no" are the boundary of what the run proves; state plainly that the steps downstream of them were exercised but not tested. Step results cite the session log.

After the step results, give **every finding a severity**. List the findings in a table, then give the counts on one line ("0 blockers, 3 majors, 9 minors"). The orchestrator compares those counts across rounds to decide whether to keep iterating:

| Severity    | Meaning                                                                                                                                                                                |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **blocker** | The player cannot finish, or loses the ending: a soft-lock, a crash, an unreachable debrief or credits, a required task that can never complete                                        |
| **major**   | Wrong outcome, misleading teaching, or a player stuck for minutes with no in-game way out: a contradiction with what happened, a choice whose answer is given away, a stale scene, an undiscoverable control |
| **minor**   | Wording, a line that reads as written rather than spoken, cosmetic layout, small inconsistencies                                                                                         |

| #  | Severity | Finding                                    | Repro (log lines)          |
| -- | -------- | ------------------------------------------ | -------------------------- |
| D1 | blocker  | Debrief ends at once after a mid-run reload | game 1521, lines 2335–2936 |

## The improvement loop (iterating on playtest findings)

Use this when the user asks for iterative improvement from playtests ("keep playtesting and fixing", "run a blind playtest", "playtest until it's clean"). This is the orchestrator's procedure. The tester still follows the rest of this skill, and the tester never fixes anything.

1. **Regression playtest** (Haiku, see "Which model drives") from the scenario's playtest script, reporting with the severity table.
2. **Fix round.** One fixer (Sonnet, since the design decisions are settled first; Opus only for a finding that still needs one) takes the findings. Batch the design decisions for the user first, as checkbox questions with the recommended option first: colour cues, which options should be arguable, how a timer reads, and so on. The fixer runs the static checks (ink compile, tagdiff, validator, dialoguelint, loopcheck) and writes a short confirmation list into the playtest script.
3. **Confirmation playtest** (Haiku) of exactly what changed, plus a quick regression: credits roll, reload, the main minigames. Commit when it's clean.
4. **Repeat 2–3 while blockers or majors keep appearing.** Watch the counts. sis01 went from 6/37/24 to 0/6/78, 0/8/40 and then a handful of minors. When a round finds no blockers, a few majors that are edge cases, and minors that are mostly taste, more scripted or text-review rounds have stopped paying.
5. **Then a blind playtest** (Sonnet, two personas, see "Blind runs"), which finds what the scripted runs can't. Fix its findings with the same loop, confirm, and run a **second blind playtest** with a fresh tester to check the fixes from a player's side.
6. **Done** when a blind run finds no blockers and no "stuck for minutes" moments. Then hear it: generate a sample of audio, have the user listen, fix what sounds wrong, then do the full audio run.

Keep each round's report in the scratchpad, and record each round's decisions at the top of a review or fixes file in the scenario folder, so the next fixer has them.

```markdown
## The m01 baseline

`m01_first_contact` is the calibration scenario: it is deployed, known good, and
has a verified end-to-end run. When something fails in another mission, ask
whether the same shape of thing worked in m01 before concluding the scenario is
at fault.

- Orchestrators and regression testers only; a blind tester must not open these, they name m01's answers.
- `tools/playtest/m01-baseline-report.md` — the run: 13 rooms, 9 containers,
  4 flags, 37 items, every secret earned in-game before use.
- `tools/playtest/m01-baseline-session.jsonl` — its 947-command log. A worked
  example of the whole vocabulary against a real mission.
- `tools/playtest/m01-confirm-verification.md` — the eighteen harness defects
  found getting there, and what each looked like before diagnosis. Read this
  before reporting a suspected engine or scenario fault; the failure you are
  looking at is probably in there.

Two m01 findings are open and may recur elsewhere. `moveToNear` used to stop
short (up to 59.7px) on three server-room objects; after the October 2026
harness fix the VM launcher and the flag station are reached, but the
encrypted archive can't be approached closer than about 31px, and from there
the flag station takes the click. The final abort/launch confirmation was never
completed, so the debrief path is untested.

**Which model drives.** Haiku 5.5 for regression and confirmation runs that
follow a script or walkthrough: in October 2026 it completed six of eight
missions at about $1 a run, against $4–8 for a short Sonnet run and $15–28 for
a full one. Sonnet for blind runs, struggling-player runs, dialogue playtests,
and for checking any Haiku report of "stuck", "blocked" or "no command for
this" before anyone treats it as a bug. Haiku follows a route well and reacts
to `ok:false`, but it recovers badly from an unexpected state: in m01 it let
`converse` take the fight option, lost, and missed a non-dialogue option;
in sis02 it called a reachable panel blocked. The previous Haiku failed five runs
(not reacting to `ok:false`), so use 5.5 or later.

---

## Related skills

- `/validate-scenario` — schema and solvability, before playing
- `/walkthrough-scenario` — generates the `TESTING_WALKTHROUGH.md` this skill consumes
- `/scenario-design-review` — design judgement, not execution
```
