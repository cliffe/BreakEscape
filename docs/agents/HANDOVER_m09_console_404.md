# Handover: m09 console 404s (branch fix/m09-console-404)

Status: 404s NOT reproduced; no code change made yet; extra item (drop_terminal_screen observations) not started.

## Done
- Keyless server on :3005 from this worktree (pid pid=1488166, may still be running; stop by PID when finished). Never stop 3000/3001/3002/3099.
- Own games on :3005: 10642 (default), 10644/10652/10654/10655/10663 (all rooms unlocked), 10670 (no skip_resume), 10676 (late-state globals, start_debrief), 10680 (--start-room reading_room, for the drop-screen before/after).
- Scripts (untracked, in tmp/): m09-404.mjs (boot + loadRoom), m09-404b.mjs (CDP network log with initiators, opening/briefing auto-click, BFS over rooms via enterRoom, NPC and object interactions), m09-404c.mjs (boot without skip_resume), m09-drop.mjs (drop_terminal_screen: moveToNear + interact, prints modal text, screenshot to argv[4]).
- Result: zero 404s (and zero console errors) at boot, through the opening briefing, 8 of 11 rooms, 27 objects, Jesse and Sorensen hatch talks, both vm-launchers. Only 403s for locked rooms on game 10642 (expected). Run on game 10676 (tmp/m09-run7.txt) was in progress when I stopped; check its BAD list.
- All m09 asset paths named in the scenario exist (scripted check); music-config files exist.

## Leading hypothesis (unproven)
Two 404s = vm_panel iframe GET and POST unlock_vm_console in games_controller.rb (return head :not_found unless hacktivity_mode? && vm_set_id). The m09 vm-launchers (field_laptop, field_kit_link) call them only when the scenario has hacktivityMode true; standalone never calls them. So a re-check in Hacktivity with no VM set assigned would see exactly two 404s. That is environmental, not a scenario defect. Other candidates: headshot or player _v2_talk candidate misses (see docs/achitechture/HEADSHOT_MISS_CACHE.md), triggered only on bark toasts/phone taskbar.
Not yet tried: ask the coordinator which environment and which step the re-check ran; phone contacts (recruiter, nightshade, torres, gary) and barks; the ending/credits.

## Extra item (coordinator, separate commit)
drop_terminal_screen (scenario.json.erb ~1754) default observations repeats text in the gameDisplay em header. Grep result: observations also shown by info-label.js:133 (hover/proximity label), core/game.js:2906 (tap-pick detail), examine/inventory paths not used for this object (readable + gameDisplay). So per the brief keep a SHORT non-empty default observation (not ""), e.g. "The drop desk's public catalogue screen." and leave text untouched. Note: sibling commit 1181bc69a set variants to "", so those states have an empty hover label (worth telling the coordinator). Still to do: edit, run m09 validator and tools/check_mapping_index_drift.rb, before/after with tmp/m09-drop.mjs (new game each side; game rows copy the scenario at creation), commit that one file with explicit git add.
