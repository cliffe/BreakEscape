# R4 live proof: ca07_voice_ceo (CA0 readiness, fix/ca-readiness-r4)

Result: stuck at the attack half. Checks 1 and 3 are not proven. Check 2 was not observed. Check 4 passes for the screens reached.

Setup: branch fix/ca-readiness-r4 at 119c6f480b. Keyless server on :3490 (headless, stopped at the end). Browser slot f, headless Chromium, BE_SPRITE=female_office_worker_v2, throttleFps(20). Machine load average was about 50 during the run, so page load took about 3 minutes.

Games (fresh, via tools/playtest/new-game.sh ca07_voice_ceo, mission id 178):
- 16119: probe only (clock, kiosk open, buttons). Not used for a check.
- 16129: the proof run. Driver: `r4-proof-driver.mjs` (copied from tools/playtest/ca0_proofs, with launch helper `_pl.mjs`). Console: `r4_run1_console.log`. Full data: `r4_result.json`.

## Checks

1. Game clock: NOT PROVEN.
   - Observed: first reading 09:13:00 (game 16129, after page load). Clock advanced 09:13:07 to 09:17:29 over 40 polls (about 2.3 real seconds per poll). This shows the clock runs. It does not show rate 3 exactly.
   - The 09:04 start was not read directly: the load took about 3 real minutes, so the first reading was already 9 game minutes on.
   - Not reached: kit_attack_done, so the 13:00 anchor is untested. Authored mail times (13:05, 14:48, 15:20, 15:31, 15:44) not seen. The kiosk text had no clock times at all. The player's sent reply not reached.

2. Toasts over the kiosk: NOT OBSERVED.
   - No "Task Complete" or "Objective Complete" text in the DOM during the run, and none in any screenshot. The brief task completed at the start (done: ["brief"]) with no toast seen.
   - Screenshots: r4_00_kiosk_open.png, r4_step_00/04/08/12/16/20/24/28/32/36.png, r4_99_kiosk_end.png. Position over the kiosk and button overlap are unchecked.
   - Code-level only: objectives-manager.js lines 1572, 1578, 1643, 1647 pass overEpisode: true. Not verified live.

3. Scammer address analyst@brightwell-foods.example: NOT PROVEN.
   - Not reached. The only address on screen was the CEO's real address, ravinder.sandhu@brightwellfoods.example (the company domain, not the scammer). This is expected and not a fail.
   - The scenario file has analyst@brightwell-foods.example at scenarios/ca07_voice_ceo/scenario.json.erb lines 573 and 608 only.

4. No banned learner copy: PASS, for the screens reached.
   - Kiosk and browser text scanned for "break escape", "red team", "authorised exercise", "exercise", "fictional firm": no hits (r4_result.json, banned.banned = []).
   - Scope: the pre-attack research stage only. The attack half is not covered.

## Where it stopped

The generic driver got to the Research step ("Open the browser", then the Browser app with brightwell-foods.example, Friendface and the leadership page). It kept clicking the site links and never advanced. The learner has to research and then close the browser. Getting past this needs a scripted research pass, which was not written. The stuck rule (about 10 calls on one step) applied, so I stopped.

To finish checks 1 to 3, someone needs to script the research and attack half (Write, Your message, Defend) so that kit_attack_done fires, then read the clock, the toasts and the mail senders. Owner's call: whether to script that path now or to take it with the next run.

## Environment cleanup

- Server on :3490 stopped (pid 3679670, its own pid file, cmdline checked first).
- Browser lock: `flock -n ca0_browser_f.lock -c true` succeeds after the run.
- No db tasks, no game-row edits, no code changes. new-game.rb did not change the saved sprite (cliffe_schreuders untouched).
