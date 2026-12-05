# ca20 regate2 handover (stopped at context guard, ~150k)
Worktree b-ca20-regate2, branch fix/ca20-regate2 from main 5212fe272e. Nothing tested live yet, no merge of main, no suites.

## Done (committed in the "ca20 regate2: edits" commit)
scenario.json.erb:
- cafe_wifi beat: new option sign_in_planted; flipMontageByChoice lines for sign_in_fake (skip path: "a copy, run from a box in the window plant ... would have gone to whoever runs that box"), sign_in_planted ("the copy you set up ... your own trap"), venue_or_hotspot reworded; flipMontageUnplayed cafe_wifi reworded. No "typed" claims: the portal boxes are inert and "Sign in" fills canned text (wifi-panel-minigame.js fillBoxes), so finding 5 is by design; copy now says "signed in".
- Zainab mapping ~l.861 sign_in_fake only when !ca20_twin_guest; NEW appended Zainab mappings (last): sign_in_planted when twin_guest, unlockAim cafe_morning_aim on cafe_open, completeTask cafe_morning_task on cafe_done.
- New aim cafe_morning_aim (locked, order 1, optional task cafe_morning_task) = the café pointer in the task panel.
- ca20_laptop_pick no longer set by mapping (l.865 now sets new global ca20_laptop_left_lit, declared). Kofi (cafe_barista) NEW appended mappings: workstation_owner_left:player_laptop (unlocked, cafe open, pick '') -> person-chat knot laptop_open; ca20_call_due -> bark "Is that your phone going, love?" (ring cue).
- worldBeatCafeWaiting names laptop at window table, Kofi at counter, phone. Kit item observations and plant_the_box title name the tall leafy east-side window plant, not the fig by the door.
ink: cafe_barista.ink knot laptop_open (Lock the screen before I queue / It's two minutes. Leave it; sets ca20_laptop_pick, set_global player_laptop_screen_locked); zainab_hussain.ink: closer "you'd already signed in to one" for sign_in_fake or sign_in_planted, new conditional line (read_it_out or leave_it: "In the café, a code read out loud or a screen left lit is as good as handed over. Lock up, and say you'll ring back." ; both safe: "And in the café you locked up and kept the code to yourself. That's the habit."), trap_again line now "The big leafy plant by the window, on the east side past the tables. Nobody looks at it till lunch." Both ink compiled.
Validator --strict-social on ca20: 0 errors, 22 warnings (not compared to main baseline).

## NEW VOICED LINES needing npc-dialog-review then TTS (ca20 only, tts:wasted 0, orphans to tmp/delete/)
Kofi: "That your laptop on the window table, love? The screen's still lit." ; "Sensible. Queue's this way." ; "Your call. Queue's this way." ; bark "Is that your phone going, love?"
Zainab: reworded sign_in closer; the two new conditional lines; trap_again line (old clip orphaned).

## Open / not done
- PLANTING verdict: SIS01 dir b-ca-readiness/tmp/handover/ca0/readiness/ca20_plant_check/ had only an empty shots/ at 08:49. Static read: the window plant (cafe_window_plant, hidingSpot true, pos 7.6,6.6) should be a spot per plant-hiding.js _spotInfo/spotsFor; the persona only tried the Planter and foosball plant (neither a spot, by design), so the likely root cause is discoverability, not a dispatch bug. UNPROVEN: needs a real click/E on the window plant live (check Yusuf at 7.1,6.3 does not block it; he only appears after cafe_open). If it fails, diagnose interactions.js ~l.1027 and plant-hiding claims().
- Objective toast "The attacker's morning" still fires on skip (engine: skipped tasks complete the aim); left as an engine note for CA0.
- Not done: ring_audio (keyless harness has no sound; ringtone exists in phone-ringer-dom.js, untilAnswered already set; Kofi bark added instead), merge main, test_proof5 (twin untouched, no fragment change needed), test-js, rails tests, drift check, ink routes (scripts/ink_runtime_check/ca20_routes / tools/run-ink-routes.sh, new routes should cover laptop_open and both closer branches), graphs (ca20 graphs regenerated and committed; check git status for other scenarios), live proof + shots in tmp/handover/ca0/build/ca20_regate2/proof/ (plant confirm, laptop_open choice, debrief skip + planted paths, Zainab variants), TTS.
- Risks to check live: person-chat auto-opening mid-walk from workstation_owner_left; #set_global player_laptop_screen_locked really shows the lock; Kofi ink var ca20_laptop_pick syncs to the scenario global; debrief shows sign_in_planted label; cafe_morning_aim unlock shows in the panel.

## Session 2 (second agent, stopped at the 150k guard)
Commits on fix/ca20-regate2 after 4ab805b5d2: hotel line + ink routes, graph regen, kit ledger resync, kit set piece ca20_host_hotel, TTS (9 new clips, 2 orphans moved to tmp/delete/tts_ca20/), test fix. HEAD b660328c0a.
DONE: (1a) closer already conditional: sign_in_fake/planted -> "signed in to one"; else "You stopped the one that counted". ca20_wifi_pick is only set to those when ca20_copy_signed_in. (1b) NEW global kit_hotel_caught (messageGlobals e20_wifi_eviltwin, declared; kit set piece ca20_host_hotel so apply_training_room keeps it); Zainab line when not caught: "At the hotel, the strong one shouting FREE wasn't the name on your key-card sleeve. Anyone can call a hotspot that. Check at the desk, or use your own." (2) npc-dialog-review: no findings on new lines (existing lint hits only). (3) main merge: already up to date at 5212fe272e. (4) routes r1,r10-r17 added, all 642 ink routes pass, maxRun 9. (5) validator --strict-social: 22 warnings = main's 22; test_proof5 OK; mapping drift 0 failures; JS suite ran on 4ab..+ commits, one failure (ca20-attacker-morning-routes) fixed in b660328c0a, file passes alone (rerun full bin/test-js to confirm); rails suite started in background writing scratchpad rails.txt (check it; may be incomplete); no Ruby touched so no rubocop. (7) TTS: tts:wasted 0 of 139.
OPEN: rails result check; full test-js rerun; step 6 live proof not started (server stopped; game 16296 on :3420 was created, unused). Plan: new-game.sh fresh, drive kiosk like tools/playtest/ca0_proofs/ca11-twin-proof.mjs (training_kiosk, .epr-start/.epr-launch), take kit from Zainab, plant via E. Coordinator note: SIS01 proved E/click plant WORKS (b-ca-readiness ca20_plant_check, probe2.mjs); hideable retires on ca20_cafe_open by design. Static read: cafe_open comes from beat cafe_day (after mistake), and ca20_trap_done is set only by Zainab's trap_reasoning_close, so kit should be held until planting; the real-flow order is UNPROVEN live, check whether a player can reach cafe_day (kiosk Skip) with kit unplanted, and Yusuf at 7.1,6.3. Objective toast on skip: engine, not changed.

## Session 3 (merge main + reconcile, context guard at ~152k)
Worktree b-ca20-regate2. HEAD 7ae6eb26d6. Merge of main is DONE and committed.

### Done and committed
- Merge commit 0ac1df55ec: `git merge main` (main was 800 commits ahead; merge-base 5212fe272e). Four conflicts resolved:
  - scenario.json.erb: main had evolved ca20 heavily (cafe_day_aim/work_cafe_day HUD aim, honest unfinished-call debrief, closedToastOnSkip toast opt-in, plant naming, Jun dud text, staff chatter). The branch's parallel `cafe_morning_aim`/`cafe_morning_task` was SUPERSEDED by main's cafe_day_aim/work_cafe_day: I DELETED the branch's aim block and its two mappings. Kept branch's genuinely-new `sign_in_planted` wifi pick and its mapping, appended LAST after main's device_hidden bark (index 37, length 38). Café beat strings combined: kept main's worldBeatCafe (lock message) and merged branch's laptop/Kofi/phone naming into worldBeatCafeWaiting plus main's lock reminder.
  - zainab_hussain.json (compiled): regenerated via scripts/compile-ink.sh (merged .ink had both main's trap_reasoning line and branch's kit_hotel_caught + closer + trap_again).
  - office_kits/ledger/ca20...json: regenerated via `python3 apply_training_room.py --rebuild-ledger ca20_remote_and_mobile_working` from the worktree (shell tarrowby_logistics.json auto-merged clean with both sides).
  - test/js/ca20-attacker-morning-routes.test.mjs: rewrote the mappings test to assert main's structure (z[31..36]) plus the appended sign_in_planted mapping at z[37], length 38.
- Commit 7ae6eb26d6: renamed scripts/ink_runtime_check/ca20_routes/r12_closer_planted.json -> r18_closer_planted.json (duplicate r12 prefix with main's r12_call_defer_then_porch).

### Verified GREEN
- Validator --strict-social on ca20: 0 errors, 23 WARNING lines == main's 23 baseline (no new warnings). Graph regenerated, staged, deterministic.
- Mapping index drift vs main: 0 failures.
- ca20 ink routes: 18/18 pass (includes r10-r18). Ink compiles (zainab, cafe_barista, lorna).
- npc-dialog-review on the NEW lines: pass, no fixes. Kofi laptop_open choices have spoken replies before #exit_conversation (not exit-no-reply). Lint baseline for the file: blank-reentry 1, exit-no-reply 4, phone-self-prefix 12 (pre-existing, not the new lines).

### Design calls made
- Dropped branch's cafe_morning_aim/cafe_morning_task (dup of main's cafe_day_aim/work_cafe_day). Café HUD aim is now main's.
- ca20_laptop_left_lit is set but never read (validator SUGGESTION, not a warning). KEPT it: deleting the mapping that sets it would shift indices and break mapping-index-drift vs main. The real laptop lock/leave choice moved to Kofi's laptop_open ink knot (sets ca20_laptop_pick). Acceptable dead marker preserving main's index slot.
- PLANTING verdict: unchanged from session 2. SIS01 proved E/click plant WORKS (b-ca-readiness ca20_plant_check probe2.mjs); needs confirming live on the real flow. Not a blocker.

### STILL OPEN (next agent, fresh context)
1. Full `bin/test-js` to a file, record counts. The merged ca20-attacker-morning-routes.test.mjs MUST be confirmed (I only reasoned the indices; run it). Main also changed other test harness copy lists potentially.
2. Rails check for touched areas (no app/lib Ruby touched by this branch; merge brought main's — a full `bin/rails test` is the safe call, or scope to CA).
3. Engine note "The attacker's morning toast fires on skipped tasks": main added `closedToastOnSkip` (opt-in, commit a244aac50c) and ca20 now has `"closedToastOnSkip": true`. CHECK LIVE whether the toast still fires on skip; likely fixed by main. If still firing, small fix or list.
4. Live proof (step 6) on :3620 on a FRESH ca20 game (new-game.sh). Save shots to tmp/handover/ac0/reviews/ca20-regate2-proof/. Prove: plant via E (window plant cafe_window_plant at 7.6,6.6), Kofi laptop_open lock/leave choice + screen-lock, debrief skip + planted paths, Zainab closer variants, cafe_day_aim shows in panel. Driver model: tools/playtest/ca0_proofs/ca11-twin-proof.mjs (training_kiosk .epr-start/.epr-launch).
5. TTS: voice/re-voice the 9 new/changed spoken lines (tts-audio skill; TTS pre-approved). The branch already committed 9 clips + 2 orphans to tmp/delete/tts_ca20/ in session 2; after the merge re-check tts:wasted and top up any missed. Prune orphans.
6. mapdrift already 0; re-run after any further edits.

### Exact next commands
```
cd /home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/.claude/worktrees/b-ca20-regate2
ln -sf ../p-9-2-h/node_modules node_modules   # if missing
bin/test-js 2>&1 | tee /tmp/claude-1000/s/510681293983/scratchpad/ca20-testjs.txt | tail -20
bin/rails test 2>&1 | tail -20
```
