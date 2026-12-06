# sis01 and sis02 handoff (3 Dec 2026)

Stream: SIS01 (sis01 "Northgate General: Code Black" and sis02 "Albion Energy"), coordinated by BE0. Written before the owner's account switch. Main at the time: 22ace830c.

## State

Both missions are content-complete and on main. Nothing from this stream is unlanded.

| | sis01 | sis02 |
|---|---|---|
| Pre-deploy blind playtest (current main at the time) | fun 4, pacing 4, clarity 4-5, decisions 4, teaching 5; 0 blockers, 0 majors | fun 4, pacing 4, clarity 5, decisions 4, teaching 5; 0 blockers, 0 majors |
| Report | `scenarios/sis01_healthcare/PLAYTEST_PREDEPLOY_BLIND.md` | `scenarios/sis02_energy/PLAYTEST_PREDEPLOY_BLIND.md` |
| Fix proofs (live, :3002) | `scenarios/sis01_healthcare/PLAYTEST_PREDEPLOY_PROOFS.md` | `scenarios/sis02_energy/PLAYTEST_PREDEPLOY_PROOFS.md` (sections 1-6) |
| Landed in | T519/T520 (41d7d85a3), T547 (f282f2adb) | same |
| Voice audio | complete; 4 new sis01 clips in 559ba4f5e, orphans moved to tmp/delete | unchanged |
| Lab sheet (HacktivityLabSheets) | current after `dfeb815` (unpushed, see below) | current |

What the pre-deploy round changed:
- sis01: David's safety-claim choices name the claim in words; Sarah's "what first" repeat is short; Ravi's timeline lead plays only for a player who has not read the timeline; command board and drug library dates agree (3 Nov 2025 was a Monday); ICO note explains the 63 hours; Ward 7 map row states the clinical cost; pump keeps KEEP MY ENTRY as the correct choice and shows PRESCRIPTION MATCHED; NAS scan end now raises a toast (Ravi's bark is lost after a reload).
- sis02: plain one-line flag confirm (`flagConfirmStep`); session-detail buttons stay in view; table scroll cue; amber pre-highlight off in the session log and the ENG TOOL HISTORY tab (`highlightAnomaly: false`, owner pick b).
- Engine (log-filter): `highlightAnomaly` option (default on). A user-keyed anomaly now marks only its own row; before, sis01's VPN log showed all 50 rows amber (since the minigame's first version, so production has that bug until the next deploy).

## Before deploy

1. Re-check on current main: DONE, PASS for both (3 Dec, main 22ace830c for sis01 and 6e04a62a9 for sis02; scripted Haiku runs on :3002). sis01: games 15823 and 15825, section 7/7b of its proofs file. Load, Sarah and David chats, pump, VPN flag (1 amber row) and a 56-turn debrief to the credits all pass; phone is N/A (voicemail only). sis02: games 15827, 15830 and 15833, section 7/7b. Load, Helen chat, Tom Hadley phone (3 exchanges), historian, ESD, HMI-ENG-02 (0 amber rows, flag, tool history) and a 48-turn debrief to the credits all pass. No script errors. Harness notes only: `--set priya_s_visible` at game creation does not fire her visibility mapping (the agent emitted the event live); the walkthrough's `npcManager.setGlobalVariable` hint is stale; the player `<key>_v2_talk.png` 404 is the documented fallback.
2. Reseed mission rows for both on prod if prod predates 29 Nov: sis01 `mission.json` changed 29 Nov (fbbaf378f), sis02 `mission.json` changed 23 Nov (2bb09ef67). Scenario content itself is read per game, so no reseed is needed for scenario.json.erb or ink changes.
3. HacktivityLabSheets: `dfeb815` (sis01 sheet quotes David's reworded choices) is committed on HLS main and not pushed. HLS main is also 1 commit ahead with another stream's `1fa6ff9` (physical pentest sheet). The earlier sis01 sheet commits d2c1f32 and 5f91593 are pushed.

## Open, not started

- sis02: in one live run (game 15732) the HMI-ENG-02 log window closed itself after the flag CONFIRM; in game 15725 it stayed open showing SESSION FLAGGED. The player can reopen it. Reproduce with a real pointer click on CONFIRM and check whether requireAllTabs/completion closes the minigame. Next sis02 pass.
- sis02 reading is 10,801 words (upper bound). Hotspots: Priya in the hall 547 words, Helen next_steps 269, incident_response_folder 247. A reading pass like sis01's is possible later; not asked for.
- Note-only from the sis01 fix round: the SIEM gives no hint how many alerts to escalate and closes after the four CRIT escalations, so routine alerts can go untriaged (not judged by design or not; check the SIEM minigame config); map dashed-line click targets are small (engine UX).

## Housekeeping

- Worktrees `.claude/worktrees/sis-predeploy`, `sis01-predeploy-fixes`, `sis02-predeploy-fixes` and `sis01-reading` are fully landed; `wt-clean.sh --apply` once the age gate allows.
- Old working notes are in the main checkout under `tmp/handover/sis01/reading_pass/` and `tmp/handover/sis_predeploy/` (gitignored; RESUME.md has the full 3 Dec log).

## Gotchas for whoever picks this up

- One blind agent cannot finish either mission in about 150k tokens: run a relay on one game id (scripted head start, then blind finish). `--set` head starts do not skip early rooms.
- New games: `BE_SPRITE=female_office_worker_v2` pins the sprite without touching the owner's pick; `restore-sprite.sh` is then a no-op.
- eventMappings on an NPC register only while that NPC's room is loaded, so barks are lost after a reload; use a timer `hint` action for anything the player must hear.
- Credits show one line at a time; a polling tester can report lines as missing.
- Re-record the DeductionT5 sis01 goldens (`DEDUCTION_T5_WRITE=1`, under `flock tmp/tests.lock`) after any sis01 opening or room change, and add a provenance line in `test/support/deduction_t5.rb`.
- Run `ruby tools/check_mapping_index_drift.rb main` after merging main, not before; a stale branch shows false failures.
- Log-filter CSS gradients must use hard stops (`minigame-consoles-fit.test.mjs`).
