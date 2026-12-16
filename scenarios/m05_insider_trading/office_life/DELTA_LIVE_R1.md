# m05 office delta: live run R1 (Owen's mug)

Driver: Haiku. Build: `feat/m05-office-delta` at d1b46a0f08 (worktree `.claude/worktrees/m05-office`).
Game: 24573 (`m05_insider_trading`, seeded `--unlock open_office_area`). Scenario name reads "Break escape" on this build; `open_office_area` is in the loaded rooms.
Server: keyless, port 3874, puma PID 2721773 (log notes GEMINI_API_KEY not set, as expected).
Driver PID: 2722864 (session closed, PID confirmed gone).
Session log: `tmp/handover/missions/m05_office_delta/runs_r1_r4/session_24573.jsonl` (main checkout, gitignored).
Shots: `tmp/handover/missions/m05_office_delta/runs_r1_r4/shots/owen_sip.png`.
Static check before the run: `validate_scenario.rb --office-summary` reads 0 errors, 58 warnings.
Throttle: `throttleFps(20)` gave `before` 55, `after` 18.3, `fixedStep` true.

## Checks

**R1a: PASS.** First `npc_use_started:owen_mug` at page time 207.7 s after load (under the 4-minute limit; the recipe measured 163 s on the build). The player was parked at (217, -233), beside the desk and clear of Owen's home cell (196, -236). Owen's spawn is (191.998, -256.002). Owen's thirst was 44.13 at the start.
- Pose: not confirmed at this sip. I read the sprite after the sip had ended (`npc-owen_gallagher-idle-down`). The pose key `pose_drink` was seen on the second sip, in R1b (`npc-owen_gallagher-pose_drink-down`, 19 samples).

**R1b: PASS (with one caveat).** Monitor ran 582 s (about 9.7 minutes, not the full 10). 2,908 samples at 200 ms. Max drift from spawn 0.42 px. Modes: idle 2885, job 22, returning 1 (one 200 ms sample, so under 1 s). Walking samples 0. `npc_left_post:owen_gallagher` events 0 (checked in the drain).

**R1c: PASS, with one gap.**
- Thirst forced to 5, `job.phase === 'using'` reached in 0.26 s.
- `server_badge_obtained` read false before the clone.
- Talk path: "help with access" (option 2), then "(Lean over his log screen, close enough for the cloner to reach his lanyard.)" (option 5). That opened the `rfid` minigame ("Cloning Card...").
- `mg clickText ["Darkside"]` returned `no-control-matching`, so the card was not picked by label. `clickText ["Save"]` succeeded.
- `server_badge_obtained` went false to true.
- Saved cards: one entry after the clone. I did not read the count before the clone, and I did not confirm the entry is the staff badge (its value is an identifier string, not printed).
- Back at spawn: 0.5 px, idle, at the first read about 25 s after the × close. The 10-second window was not timed tightly.

**R1d: PASS.** Thirst forced to 5, sip reached, reload with `?skip_resume=1`, bootstrap through the title screen, re-entered `open_office_area`. At 0 s and 16 s Owen was at (192, -256), d = 0, idle, not walking.

## Deviations from the recipe

- `bootstrap` used `autoBrief:true`. Without it the briefing stayed open (`briefingPending`).
- `waitFor` takes `kind:"condition"` and `fn`, not `for`.
- The pose key was not read at the first sip (see R1a).
- R1b ran 582 s, not 600 s.
- The `Darkside` label did not match the RFID control (see R1c).
- `verify-run.rb` was not run. The brief's hard rules forbid opening server-side game session records, and the recipe does not ask for it. Flag this for the orchestrator if the playtest skill's verifier is required for these runs.

## Surprising

- Owen's sip restored thirst to about 51 to 65 between sips, so sips came roughly every 4 minutes at the throttled clock.
- A background `waitFor` chain of two minutes hit the 120 s bash limit and was moved to the background. It completed normally and I read the state afterwards.
