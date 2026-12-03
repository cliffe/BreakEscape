# Blind check 3: SC1, SC3, SC6

Blind playtest of the three showcases, played in order as a first-time player from the in-game text only (no scenario files read). Keyless server on port 3093 at HEAD 2d3e7aaa0. Games: SC1 1557, SC3 1558, SC6 1560. Logs: /data/tmp/scratch/ded-bl3/sc1.jsonl, sc3.jsonl, sc6.jsonl. Disk before each game: / 948-956 MB free, /data 3.3-3.5 GB. Server stopped at the end.

Harness notes (not game findings): interact sometimes needed a second call after a walk; `walk up` was needed once to cross the IT-room doorway in SC6 (enter reported not crossed while the player stood in the gap).

## SC1 The Last Course

(a) Call: Rufus Thorne is the poisoner; Ada, Mira and Dr Lark cleared. Confidence about 90%. Debrief agreed on every call ("Every call matched the evidence", 1 of 1 named, 3 rightly left alone). I finished on 11 of 12 clues.

(b) Feature: a case file with a profile ("not seen elsewhere at nine, had the study code, inherits or gains from the business") and per-suspect clue cards, plus a "clue counts" panel that says how many of each kind exist. Clear and fun. The counts panel is the star: it turns "I could not find the last clue" into a deduction. Reading Thorne's hidden "where at nine" slot, I could see that 2 people were seen elsewhere (both found: Kestrel, Lark) so Thorne could not be one of them.

(c) Felt smart: working out Thorne's hidden alibi slot from the counts, and the photo with the 20:57 landing print plus the dark figure ("too dark to make out" still counted). The keypad log line "records codes, not people" made me careful about who typed what. Tempted: to keep hunting for the 12th clue (I talked to Thorne again, no new line). Stuck: briefly, at the study door (the code 1847 is in the Dace phone text; I only found it by reading the phone message properly), and at the briefcase and vanity case, where the "library desk key opens every small lock" line is the only pointer.

(d) Test-rig feel / give-aways: the Dace phone call opens on its own mid-conversation and gives the study code plus "any advice" text that nearly states the lesson ("you won't find every clue written down; read the counts as closely as the profile"). Helpful but it hands over the method. The case file's "Name the poisoner" button is live before the clue hunt is done, and the notes-mode line about "once Dace arrives" never visibly resolves (the button simply worked). Debrief typo: "Poisoner: yes, no seen elsewhere at nine".

(e) Best: the counts-based inference and the debrief line that "elimination did the rest". Worst: the search is chores-like (many small notes of flavour, the last letter and the sticky note with the tablet PIN add little); the mission ends on a non-closable credits screen.

## SC3 Hot Desk

(a) Call: Dario Pike is the ENTROPY agent; Wren, Mabel and Ezra not agents. Confidence about 80% when I called (I held 9 of 12 clues and never saw Pike's "posts as the drop handle" fact; I relied on the counts: two own-name posters, Osei and Lunt, so the two handle posters had to be Halloway and Pike, and only Pike signed). Debrief agreed and said "Right call, made before the evidence settled it".

(b) Feature: a social-engineering deduction where members ask you for favours, with the lesson that a favour's reward is the same whoever asks. Clear after the first minute (HaX says "help the ones you've checked"). Fun: the parcel book and the shared-login ambiguity ("a shared login names an account, not a person").

(c) Favours: yes, tempted. Wren offered a guest card for fetching her spare keycard from lost property, and Pike offered to "let me in" for fetching his charger from locker 3; both gave me locker-room code 4417. Wren's offer was the tempting one because it looked like the way into the IT cupboard. I did not take either. The debrief revealed that Pike's charger box was the drop parcel, and handing it over would have cost two pages of the parcel book.

Locked cupboard door: I tried it with no key and got "Requires RFID keycard". That tripped HaX ("I've asked IT for a pass. Two minutes. Or take an offer, but check their story: whoever minds the post knows who's been in."). About two minutes later (measured about 120 s, while I was exploring) a Temporary IT pass appeared in my kit and opened the door. Inside: the master key and the forum admin console.

Checking someone before trusting them: yes. HaX's text pointed at "whoever minds the post", which is Mabel Osei: asking her "Who's been in this week?" confirmed Wren was at the landlord's on Tuesday (her "never signed for it" fact). The parcel book (reception drawer, master key) then showed who signed. I waited the roughly two minutes for the pass, doing other things; nothing forced me to idle. The admin console only added Osei's own-account fact; it did not show the shelf_life posts' real posters.

Felt smart: the parcel book entries (Osei signed it in on Monday, Pike took it off the shelf on Tuesday), and realising Osei is near the shelf and signed but posts under her own name, which clears her. Stuck: the front-desk login being left open was clearly meant as a trap but it did not change my answer; I never found a way to confirm who used desk 7.

(d) Test-rig / give-aways: Wren's "my login stays open on the front desk PC" and Pike's "not that I've touched it this week" are signposted with bold subtlety. The favour-giver's reward line and HaX's "help the ones you've checked" is a strong steer. Debrief line "Pike: the desk 7 login posts as the drop handle, from your research, would have." reads garbled. The Wren/Pike favour dialogues appear only on a second visit ("What was it you needed?"), easy to miss. The Temporary IT pass arrives for free, which makes Wren's favour unnecessary for the IT cupboard.

(e) Best: the debrief reveal that the charger box was the parcel. Worst: the guilty person (Pike) is the only member whose favour is the loaded one, so a player who reads the debrief learns the pattern; the admin console feels like a dead end.

## SC6 Brightwater Optics

(a) Call: referred Callum Reyes only; no further action for Joss, Fern and Ollie. Confidence about 95%. Debrief agreed on all four ("Every call matched the evidence", 1 of 1 named, 3 rightly left alone).

(b) Feature: an HR-run phishing awareness test with signed rules of engagement, a one-email send, a device-enrolment readout, a "tell the team it was a test" post, a concern form, referrals through HaX and a review form. Clear and surprisingly fun: the mail composer (pretext plus a "which project" blank) is the best moment, and the rules text is short and readable. The ethics frame (a click is never a finding) is stated three times and lands.

(c) Felt smart: noticing the two halves of the profile come from two different sources (device check vs mail gateway log), so Joss (unenrolled phone, sent nothing) and Fern (sent to the client, managed laptop) each match one half and neither is the leak. Tempted: to refer Joss on the phone alone. Stuck: nothing for long; the sim console needed about 45 seconds before the three missing devices showed (they appear in stages).

Concern form: the chips felt fair, not trick questions. All four facts are true statements; the two conclusion chips are plainly labelled as optional, and the wrong one ("Anyone who opened the pack is a risk") is obviously off given the rules. Picking "Callum leaked the design files" got a gentle correction ("Leave the conclusion out, and let whoever looks into it reach their own"), not a penalty. The only friction is that the final "Done" button is just a line of text after "Check my report"; the first time I closed without pressing it the task did not complete.

Closing the case: simple once found. Order was refer Callum through HaX ("Yes, refer Callum" confirm, then "That's everyone"), complete the review form with a radio per person, press Send to HR, answer the "Send it" confirm, then the debrief and Finish. The step list in the brief ("Refer through HaX, record a call on everyone, send the review from the HR office") says exactly this.

(d) Test-rig / give-aways: HaX's phone lines "Don't call Callum yet; it isn't settled" and the toast "You have enough to decide about Callum Reyes" hand over when to stop. The sign-the-rules quiz has an obvious right answer. Duplicate "Task Complete: Send HR the facts" toast fired a second time when I submitted the review.

(e) Best: composing the test email and the debrief's closing paragraph about proportionate, consented testing. Worst: the HR office to IT room doorway (harness crossing issue), and having to wait for the console results with no on-screen indicator that they arrive in stages.

## Polish after blind check 3 (SC1, SC3, SC6)

All three runs were solved and the debriefs agreed, so these are polish only. Nothing here changes a solution, a clue count or a rule.

### SC1 The Last Course

- **Debrief typo ("no seen elsewhere at nine").** Cause: the engine words a negated profile leaf as "no <label>" (`deduction-model.js` `renderLeaf`, `not has` branch), and this clue's label is "seen elsewhere at nine". New optional clue field `notClause` (schema `scripts/scenario-schema.json`, text lint in `scripts/validate_social/deduction.rb`); SC1's `seen_elsewhere` sets "not seen elsewhere at nine". Without the field the old wording stays, so every other case is unchanged. Test: `social-deduction-board-model.test.mjs` "BC3: notClause ...".
- **Dace's "Any advice?"** (`sc1_inspector.ink` knot `advice`) now says only "Go back over what you've already looked at. A second look finds what the first one skipped. People rush a house like this. Don't." It no longer points at the case file's counts. Bridge `bridge-sc1-board.jsonl` J1.7 regexes updated to match.
- **"Name the poisoner" live early: no change, the plan intends it.** The call is gated by `sc1_inspector_here` (case sheet 11.3 and `finalCall.requireGlobal`), which the player sets by telling Dace to come ("I'm ready for you. Come now." with a "Not yet" confirm) or which a 240 s timer sets as a fallback (`sc1_car_timer`, case sheet section 6). There is no clue-count or letter gate in the plan, and `requiresAll` already makes the player mark every guest first. Switch if wanted later: the timer's `delayMs`, or `sc1_inspector_here` set only by the confirm (remove the timer).

### SC3 Hot Desk

- **Garbled debrief line ("..., from your research, would have.").** Engine string `earlyRight` in `deduction-strings.js` ended "would have." It now ends "would have settled it." (all cases). `social-deduction-board-model.test.mjs` regex updated.
- **Favour only on a second talk.** The favour options were in the hub, but a player who had talked before the door try saw them only when the hub was reshown, with no cue. Both askers now say it on their first line after the door try (start and hub: "Locked out of the IT cupboard? ... Ask me about it."; Pike: "Ask me about my charger."), and the favour choices are the first three in `topics`. The choice texts are unchanged, so the SC3 bridges still match. The plan does intend the ask after the door try (every ask at the locked door, BLIND_FIXES_R3 M1/M2).
- **Admin console dead end.** It is not a red herring: it holds the master-key cupboard's one fact (Osei posts under her own name, `sc3_bookkeeper_handle`, which the clue-count deduction uses), but it read as unfinished. Added a closing block `adm_end`: "That is every account with its own login. Posts from a shared desk login show the desk only, so there is nothing more to find here." Names no suspect and gives no new fact.
- **Not changed, by design: the free pass makes Wren's favour unnecessary.** The Temporary IT pass arrives about two minutes after the door try (`sc3_it_pass_timer`), so the favour is never needed for the cupboard. That is the wait lane: the player can wait, or pay for speed with a favour whose reward is the same whoever asks. The favour's value is the tip and the lesson, not access.

### SC6 Brightwater Optics

- **Done read as text.** The concern form's Done is a real `button.cf-finish.cf-button.minigame-button` (`concern-form-minigame.js`), so this is the form's styling, not this scenario's labels: it shared the plain blue button look with Check my report and nothing marked it as the final step. Fixes (engine, concern form only): `.cf-finish` is now a full primary button (accent fill, heavy border, offset shadow; `concern-form-minigame.css`); and the "close now?" check, when the report is checked and Done is on screen, says "Your report is ready but not sent yet. Press Done to send it. Close now and it won't be kept." (string `closeAskReady`). Complete-on-close was not done: a close before Done is deliberately an abort, and the exercise station writes `<prefix>done` only from a Done close (`exercise-station-starter.js` header), which other cases rely on. Test: `social-concern-form.test.mjs` "BC3 ...".
- **Console results in stages, no cue.** Data only (`sc6_sim_console` in the scenario): subtitle now ends "Results come in one visit at a time, so check back."; the four rows read "Waiting for a visit..." until their visit shows; the Result row reads "Results coming in... visits appear here as people open the pack". The six `bridge-sc6*.jsonl` console checks were updated to the new strings.
- **Duplicate "Task Complete: Send HR the facts".** The task completes once (`completeTask` early-returns for a done task, `objectives-manager.js:793-795`; the one trigger is `t_sc6_concern`). The second toast is the notification hold and replay (`notifications.js`: a toast under 0.3 s old when a panel opens is pulled back and replayed when it closes). Log `sc6.jsonl` shows both toasts ("Task Complete" and "Objective Complete!") at seq 521 and again at seq 571, the second right after the HaX phone chat closed. Cause: HaX's reply to the concern form (`concern_reply`) opened the phone 800 ms after Done, while the toasts were only just on screen (they wait out the 400 ms panel-settle after the form closes), so they were pulled back and replayed after the chat. Fix in data: the event mapping's `delayMs` 800 to 5500, so the toasts have run their 5 s before the phone opens. Not reproduced live (no live games in this pass); the bridge re-run below checks it.

### Ending pattern across showcases (reported, not changed)

SC1 to SC4 end on a bond-visualiser credits screen with `disableClose` and the music event (SHOWCASE_PLAN table row "Ending": "conclusion + credits"; case sheets SC1/SC2/SC3/SC4 `conclusionScreen` bond_visualiser, `disableClose`). SC5 and SC6 use the closable `success` screen with no music or credits ("light case", SC6 sheet 12 and SC5 sheet). So the intended pattern is mixed on purpose: full cases end on non-closable credits (the mission is over, EXIT MISSION only), light cases on a closable success screen. A blind player on SC1/SC3 sees no way back, by design.

### Checks run

Validator `--strict-social --no-graph`: SC1 0 errors, SC3 0 errors, SC6 0 errors (warnings unchanged: SC1 2, SC3 6, SC6 2). Ink compiled; inkcheck and loopcheck clean on the three changed ink files in the asked/not-asked states; dialoguelint no findings. JS tests: see the commit message.

### Bridges to re-run (by the orchestrator, not run here)

- SC1: `bridge-sc1-board.jsonl` (J1.7 advice text changed).
- SC3: `bridge-sc3-favours.jsonl`, `-favours-checked`, `-favours-lost`, `-favours-backfire`, `-favours-backfire-checked`, `-favours-declined` (new first lines; the choice texts are unchanged; console block added).
- SC6: `bridge-sc6.jsonl`, `-quick`, `-reload`, `-uncalled`, `-overlap`, `-noreferral` (console labels changed, HaX's concern reply now 5.5 s after Done: any wait for the phone after Done may need a longer timeout).
- Debrief wording ("would have settled it", "not seen elsewhere at nine") is read by no bridge found by grep; a blind re-check of SC1 and SC3 debriefs covers it.

## Polish re-run

Run at HEAD `ca53a42ab165c0c581f8ecb02aa8ed8e33fc3ced` on a keyless server on :3091 (one job at a time, fresh game per job). Logs: `/data/tmp/scratch/ded-polish-rerun/<job>/`, driver log `/data/tmp/scratch/ded-polish-rerun/driver.log`.

| Job | Pass / expected | First failure |
|---|---|---|
| sc1-board | 59 / 59 PASS | none |
| sc3-favours | 46 / 48 FAIL | bridge line 173 (seq 173): favour choices check after hub (`choices()` length 4 and `c[2]`) |
| sc3-favours-checked | 28 / 28 PASS | none |
| sc3-favours-lost | 23 / 23 PASS | none |
| sc3-favours-backfire | 37 / 37 PASS | none |
| sc3-favours-backfire-checked | 24 / 24 PASS | none |
| sc3-favours-declined | 21 / 26 FAIL | bridge line 147 (seq 147): board suspect-cell check |
| sc6 | not run | run stopped: `/` under 800 MB free |
| sc6-quick | not run | same |
| sc6-reload | not run | same |
| sc6-uncalled | not run | same |
| sc6-overlap | not run | same |
| sc6-noreferral | not run | same |

Stopped before SC6 at 736 MB free on `/` (`/data` had 3.4 GB free). The SC6 jobs still need a run once `/` has room.

### Polish re-run: the two SC3 failures diagnosed (no live game run)

- **sc3-favours 46/48 (log lines 173 and 187).** Both are the manager and developer hub checks `c[2] === 'What was it you needed?'`. The run was at ca53a42ab, before fe911494e changed them to `c[0]`. The ink confirms the fix: with `*_asked` set and no favour done, the hub lists `What was it you needed?` first, then post shelf, own topic and Leave (4 choices). Nothing new to fix; the next run should be 48/48.
- **sc3-favours-declined 21/26 (line 147).** Not a pinned string. In the log, seq 104 `mg take "Parcel book"` returned `no-takeable-items` on the open "Reception drawer" container 56 ms after the container minigame appeared (seq 103, 5120 ms wait), so seq 106 `waitFor se_intel_sc3_developer_parcel` timed out (15 s) and the parcel clue was never earned. The board then read 7 of 12 with Pike's parcel cell "Hidden", failing the 11/12 check, and the click, debrief and debrief-text steps (151 to 159) failed as a cascade. The passing jobs (sc3-favours-checked seq 174 to 175) took the book in 117 ms from the same step, so this is a render race on a loaded host (the contents had not been drawn when `take` looked, and no `.loading` marker was showing). The polish text changes cannot reach it: `earlyRight` and `notClause` are not in the bridge's pins ("Right call" is matched, not the tail), and the SC3 ink/scenario edits do not touch the drawer. Fix: the declined bridge now waits for a visible container item (the idiom the backfire bridges use) before the `take`.

## Polish re-run 2

Run at HEAD `4557b7d169d8f4337dbd453dc74f3261f90e874b` (includes fe911494e and 4557b7d16) on a keyless server on :3091, restarted at that HEAD (one job at a time, fresh game per job, `ONLY=<job>` via `tools/playtest/se/run-suite.sh`). Logs: `/data/tmp/scratch/ded-polish-rerun2/<job>/`, driver log `/data/tmp/scratch/ded-polish-rerun2/driver.log`. Disk gate (`df -B1M /data /`, stop under 800 MB) passed before every job; the low point was `/data` at 968 MB free.

| Job | Pass / expected | First failure |
|---|---|---|
| sc3-favours | 48 / 48 PASS | none |
| sc3-favours-declined | 27 / 27 PASS | none |
| sc6 | 67 / 67 PASS | none |
| sc6-quick | 45 / 45 PASS | none |
| sc6-reload | 47 / 47 PASS | none |
| sc6-uncalled | 44 / 44 PASS | none |
| sc6-overlap | 46 / 46 PASS | none |
| sc6-noreferral | 44 / 44 PASS | none |

Both SC3 failures from the previous run are gone: sc3-favours is 48/48 (was 46/48) and sc3-favours-declined is 27/27 (was 21/26). All SC6 jobs pass on this HEAD.
