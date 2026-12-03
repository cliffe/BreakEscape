# Look-up slice 2: live proof

Worktree `b-ca-lookup-build`, branch `feat/ca-lookup-build`, code commit `bdd50f6e4d` (the first card text pass was `cb0742a8c7`; the shots for ca16 were retaken after names were removed). Keyless Rails on `127.0.0.1:3470` (stopped afterwards). Headless Chromium under `ca0_browser_a.lock`, one browser at a time, `window.__test.throttleFps(20)`, `BE_SPRITE=female_office_worker_v2`, fresh games from `tools/playtest/new-game.sh` with entry-state `--set` flags. Buttons were read from the DOM; no console errors in any run.

| Card | Game | Screenshot | Go button (new) | Skip button |
|---|---|---|---|---|
| ca19 post-defend step-away | 15733 | `proof/ca19_01_card.png` | Check the two workstations | Straight to the debrief |
| ca16 post-defend step-away | 15739 | `proof/ca16_01_card.png` | Check the colleague's PC | Straight to the debrief |
| ca16 world beat, Ross's desk | 15736 | `proof/ca16ross_01_card.png` | Be Ross for a minute | Skip this part |

The skip labels are the slice 1 engine defaults and were not touched. Neither is "Skip the attacker's side": the brief says that label stays unchanged, but the engine default for step-away is "Straight to the debrief" and for beats "Skip this part". Plan slice 3a sets "Skip the attacker's side" only on attack-role beats. Flagged for CA0.

Not run: pressing Go or Skip (text-only slice; slice 1 proved the button behaviour). A ca12 game was created (15735) but its kiosk path differs from the helper used, so no card was captured.
