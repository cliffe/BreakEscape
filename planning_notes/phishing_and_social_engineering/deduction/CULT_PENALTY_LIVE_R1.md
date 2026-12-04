# Cult penalty live proofs, round 1 (CP-L)

Mission `eh_lodge`, HEAD `05f9f7080` (CP-D: `e7836132f`, `05f9f7080`), keyless server :3124 (stopped by PID afterwards), headless Chromium
through the `window.__test` bridge. Games made with `swap-scenario-game.rb test_seating eh_lodge`: 1724 (check 1, 6a, 4 post-LOST),
1727 (2, 4, 65 score), 1876 (3, 55 score), 1880 (5), 2029 (6b). Scripted proof, not a blind run: the scenario was read and the bridge
used for set-up. Logs: `/data/tmp/scratch/cp-live/s<game>.jsonl`. Screenshots: `/data/tmp/scratch/cp-live/a1-dagon-rise.png`,
`a1-lost-screen.png`.

Set-up shortcuts (all bridge, none touch the code under test): `objectivesManager.completeTask` for "Answer your handler" and "Read the
profiles" (a real run does these); wrong names by `deductionRuntime.recordVerdict(s,'guilty','report')`; the case closed through the
rite confirm "Go below" and the case file's "Finish" (or `deductionRuntime.close()` in game 1880); foes KO'd with `debugKO` in 1880.
The vouch and the right name in checks 6a/6b went through the real conversations.

## Result

| # | Check | Result |
|---|---|---|
| 1a | Dagon in full flood revealed, in the middle, non-hostile, no health bar | PASS (game 1727 screenshot: glowing figure at the circle; `isHostile` false; no health-bar element). Threat music: PASS by data only, the scenario has no threat-music event (only the win and LOST events) and the fed reveal fires `npc_became_hostile`, not `npc_hostile_state_changed`; audio not heard (headless) |
| 1b | Chat opens within about 6 s; cause lines match the mistakes; handler line | PASS with a margin note. Game 1724: `lodge_fed_below` at t0, `lodge_fed_speaks` t0+5.97 s, PersonChat open t0+6.6 s. Lines: "Dagon has fed on every mistake tonight:", then Quayle never named, Menon, Wrona and Hargreaves "named for nothing", Oduya "vouched for" (exactly the 3 wrong names, 1 vouch, 1 unnamed), then "Handler: It's done. Get out of there." |
| 1c | LOST: header, status, threat active, no "Case closed" | PASS: header "THE RITE WAS FINISHED", STATUS "LOST", closing credits lines per member, no "CASE CLOSED" anywhere. The THREAT row is not in the DOM or on the canvas in this layout (screenshot shows none), so ACTIVE is verified from the LOST event's `outcome: "active"` through `creditsThreat` (returns ACTIVE, tone bad), not on screen |
| 1d | Reload afterwards shows the game ended | PASS (1724): title, Enter, credits overlay with status LOST and the same header; objectives list shows "Get out" done, gate tasks SKIPPED |
| 1e | Server score | PASS in substance: formula 10 per task + 15 per aim. 1724 (only 2 tasks done) scored 20; 1876 (answer, read, ready, go down; case_solved skipped) scored **55**; 1727 (plus "Find the tide gate" by bridge) scored **65** |
| 2 | Chat never opens: 45 s fallback ends LOST | PASS (1727, person-chat start blocked in the page): `lodge_fed_below` to `lodge_lost` = 44.95 s; LOST screen, 65 |
| 3 | Reload mid-chat ends LOST via the backstop, nothing twice | PASS with a timing note (1876). Reloaded 9.4 s after descent with the chat open; chat did not reopen; `lodge_lost` set once, status LOST, score 55. Server log: one `lodge_rite_lost` POST, one `/conclude`, one credits root. Note: LOST came about 103 s after the descent (about 94 s after the reload), not 45 s; the reload had put the "Mission Brief" notes window up and the timers count game time (`scenario-timer-dispatcher`), so the delay is probably the clock being held while that window was open. Not confirmed; worth a look |
| 4 | `lodge_fed` true: complete/skip `lodge_close_gate` refused | PASS (1727, before descending, no LOST yet): complete 422 "Closed off", skip 422 "Closed off"; task still active. After LOST (1724): complete 422; skip returns "Already skipped" (the trusted skip from `lodge_rite_lost`) |
| 5 | Non-fed M=4: normal finale, no fed chat, one win screen | PASS (1880: 2 wrong + 2 unnamed, tide 77): fed NPC stayed hidden, no `lodge_fed_*` globals, doormen and risen Dagon present; after KO (bridge) and the gate panel: `lodge_ending` true, `lodge_lost` false, "CASE CLOSED"/"CLOSED", one status element, one `/conclude`, score 90 |
| 6a | Vouch for a cultist: +30 with its beat | PASS (1724, Oduya): doom 23 to 53; beat "Delphine Oduya is one of the circle, and you've just vouched for her. The tide jumps a foot and a half." plus "Getting every call right is off the table now." |
| 6b | A right name does not raise the tide | PASS (2029, Oduya named to her face): doom stays 23; beat "One fewer voice at the rite. She won't help you again." |

## Notes and possible bugs (not fixed)

1. Check 3 timing: the backstop fired about 94 s after the reload (see above). A player who reloads in the chat waits much longer than 45 s on
   the foyer/notes window. Needs a decision on whether the clock should keep running.
2. After a reload the player is in the foyer (not the undercroft) while `lodge_fed_below` is already true; the chat does not reopen.
3. The THREAT row of the closing screen is not visible in the headless 1400x1000 screenshot; confirm with a person looking at it.
4. Chat start was 6.6 s after the descent in headless (throttle off), slightly over "about 6 s".
5. The handler phone in game 1880 would not take "I'm ready to go below" twice in a row (menu returned without the warning); not
   investigated, possibly a bridge issue (the persona logged phone trouble too).
6. Score 55 and 65 need the other tasks done; a LOST right after Finish with nothing else done scores 20 (formula-consistent).
