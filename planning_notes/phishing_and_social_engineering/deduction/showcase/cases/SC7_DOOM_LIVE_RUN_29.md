# SC7 live run at start 29 (bridges and aging stages)

Run on HEAD `0d98c7d7d` (7ceac3e7b is an ancestor; the SC7 scenario and bridge files are unchanged since it). Keyless server on :3117, PID 1248392, stopped after the run. Games were made with `tools/playtest/swap-scenario-game.rb test_social_deduction_d scenarios/showcase_doom_bar` because `showcase_doom_bar` has no Mission row (`new-game.rb` aborts). The bridges ran with the `run-suite.sh` harness and `check-bridge.mjs`, one at a time. The aging stages ran through `run-sc7-aging.sh` with `GAME=1690`. Disk stayed above the floors (/ about 532 MB, /data about 2015 MB at the end). Logs: `/data/tmp/scratch/sc7-29-tmp/`.

| Job | Game | Passed | Expected | Result |
|---|---|---|---|---|
| bridge-sc7-doom | 1687 | 23 | 24 | FAIL (one `waitFor` after the reload: "Execution context was destroyed", log line 101) |
| bridge-sc7-fall | 1688 | 14 | 14 | PASS |
| bridge-sc7-forged | 1689 | 9 | 9 | PASS |
| sc7-age-1 | 1690 | 6 | 6 | PASS |
| sc7-age-2 | 1690 | 5 | 5 | PASS |
| sc7-age-3 | 1690 | 5 | 5 | PASS |
| sc7-age-4 | 1690 | 8 | 8 | PASS |

Notes:
- The doom failure is the same reload-step flake recorded in SC7_R1 re-run 4 (`a28924ad1`, 23/24). It is not fixed here.
- Stray dev games 1686 (a probe with a wrong bridge name) and 1687 to 1690 were created in the dev DB.
- **age-2 gap.** The A3 range is 35 to 39. Using the stage log close times, stage 1 closed at 19:41:19, the one-minute age step ran at 19:41:20, and stage 2 closed at 19:41:43. The gap between stages was seconds, well under the 40 s limit. The exact value was not logged, so the margin is measured only roughly. It is not tight in practice, but the 40 s limit would be easy to hit on a slow machine.
