# Look-up slice 1: live proof (test_ca_step_aways)

Worktree: `b-ca-lookup-build`, branch `feat/ca-lookup-build`, HEAD `a857a49d6` at the start of the run.
Server: keyless Rails on `127.0.0.1:3402`, PID 1059630 (puma). Stopped at the end of the run.
Browser: headless Chromium through Playwright, one at a time, under `ca0_browser_a.lock`. `window.__test.throttleFps(20)` called after load in every run.
Sprite: `BE_SPRITE=female_office_worker_v2` on every game. new-game reported the saved sprite untouched.

## Method

Each run used a fresh game from `tools/playtest/new-game.sh` with entry-state `--set` flags, so the episode opens on the beat under test without clicking through brief, osint, write and defend. The take scripts use the same approach.

- World beat games (15380, 15381): `episode_ca_step_aways_state={"done":["brief","osint","write"],"stage":"flip"}`. The world beat is pending.
- Post-defend games (15386, 15387): `episode_ca_step_aways_state={"done":["brief","osint","write","flip","defend"]}`, `episode_ca_step_aways_defend_complete=true`, `kit_defend_done=true`, `kit_attack_done=true`, `episode_ca_step_aways_defend_percent=100`.

The kiosk object is `ep_kiosk`. The slice 0 helper `openKiosk` looks for `training_kiosk`, so the run drove `ep_kiosk` directly. Buttons were clicked by class (`.epr-look-up`, `.epr-carry-on`), not by label.

Game 15382 was created by a duplicate command and never played. Game 15380 was the go/back run, 15381 the skip run, 15386 the post-defend Go run (and the later reopen check), 15387 the post-defend Skip run.

## Results

| # | Item | Result |
|---|------|--------|
| 1 | World beat card, choose mode | PASS |
| 2 | Press Go, reopen kiosk: waiting mode | PASS |
| 3 | Press Back, episode continues | PASS |
| 4 | Skip path on the world beat, episode continues | PASS |
| 5a | Post-defend card copy and tag | PASS |
| 5b | Post-defend Go: step-away works and the debrief follows | PARTIAL: step-away works; debrief does not follow on its own (see finding F1) |
| 5c | Post-defend Skip: debrief follows | PASS |
| 6 | Console errors | None in any run |

### 1. World beat card, choose mode: PASS

Game 15380, screenshot `s1_world_go_01_card.png` (same card in `s1_world_skip_01_card.png`).

On-screen text, exact:
- Tag: `Test attacker's side`
- Heading: `Test beat`
- Body: `Test text. Walk through the east door and talk to the courier, or skip it. Your place on the kiosk is saved.`
- Time line: `About 1 minute`
- Buttons: `Meet the courier` (class `epr-button aw-button epr-look-up`, enabled), `Skip the courier` (class `epr-button aw-button epr-carry-on aw-button-secondary`, enabled)

A ready-wait note (`Meet the courier is ready in a moment.`) is in the DOM but hidden while Go is enabled. It does not appear in the visible text.

### 2. Go, then reopen the kiosk: waiting mode: PASS

Screenshots: `s1_world_go_02_after_go.png` (runner closed after Go), `s1_world_go_03_waiting.png` (reopened).

Waiting panel, exact text:
- Tag: `Test attacker's side` (still shown)
- Heading: `Test beat`
- Body: `Test text. Still out there. Go back to the courier, or press the button below when you have finished.`
- Time line: none
- Buttons: `I'm done with the courier` only (class `epr-carry-on`). No Skip label.

### 3. Back, episode continues: PASS

Screenshot `s1_world_go_04_after_back.png`. After the click, the panel was gone and `tcs_beat_done` was `true`. I did not walk to the courier or check the next stage's content beyond the panel closing.

### 4. Skip path on the world beat: PASS

Game 15381, screenshot `s1_world_skip_02_after_skip.png`. Skip the courier closed the panel. `tcs_beat_done` was `true` and `kit_e1_out` stayed `false`.

### 5a. Post-defend card copy: PASS

Games 15386 and 15387, screenshot `s1_post_go_01_card.png` (same as `s1_post_skip_01_card.png`).

On-screen text, exact:
- Tag: `Try it in the room`
- Heading: `Before the debrief`
- Body: `Test text. Go and see the post-defend beat, or go straight to the debrief.`
- Buttons: `Go and see` (class `epr-look-up`), `Straight to the debrief` (class `epr-carry-on`)
- Ready-wait note in the DOM, hidden: `Go and see is ready once your result has saved.`

The heading, tag and both button labels match the defaults in `episode-runner-minigame.js`. The body is the scenario's `stepAway` string.

### 5b. Post-defend Go: PARTIAL

Screenshots: `s1_post_go_02_after_press.png` and `s1_post_go_held_reopen.png`.

- Step-away works: the runner closed, and `kit_e1_out` became `true`. Step-away fired.
- The debrief did not follow on its own. Over 40 seconds, the page showed the room with the objective still at `0/1 Finish the episode`, and no debrief text.
- Reopening the kiosk on the same game (15386) shows the debrief, with a single `Finish` button. The text check found `debrief` on screen.

See finding F1.

### 5c. Post-defend Skip: PASS

Game 15387, screenshot `s1_post_skip_02_after_press.png`. Straight to the debrief put the debrief on screen within about 2 seconds, the panel closed, and `kit_e1_out` stayed `false`.

### 6. Console errors: none

The `console` error and `pageerror` listeners recorded nothing in any run.

## Pixel-art check (description only)

Source: the card screenshots and computed styles of `.epr-step-away`.

- Corners: square. The panel's computed `border-radius` is `0px`, and the buttons are square-cornered in the screenshots.
- Panel border: the panel element has no border of its own (computed `0px none`). The runner frame around it has a visible dark outline.
- Buttons: thin light outlines. I did not measure their border width, so I cannot confirm 2px.
- Font: computed font stack starts with `GNF`, and the heading, body and buttons render in a pixel-style face.
- Box shadow: none on the panel.

## Findings

- **F1 (behaviour, for the owner's call).** On test_ca_step_aways, Go on the post-defend card does not bring the debrief up by itself. `stepAwayBeatLive` holds the success screen while `kit_e1_out` is true and `kit_e1_done` is not true. Nothing in this scenario sets `kit_e1_done`: the post-defend beat ends with the Host bark only. The debrief shows once the kiosk is reopened, so the learner can still reach it. The README says the screen "stays held until that beat has run", but this stub has no beat finisher. Either the stub needs a finisher or the hold needs an end condition. Not changed, per the brief.
- **F2 (tooling).** The slice 0 helper `openKiosk` looks for `training_kiosk`. This scenario's kiosk is `ep_kiosk`. The take helpers do not work here without a change.
- **F3 (tooling).** `bridge.getState().globals` returns `"[object Object]"` for `episode_ca_step_aways_state`. The state object itself was not read back, so the `done` list and `stage` were not verified. The boolean globals were checked instead.

## Assumptions

- Assumption: the entry-state `--set` head start stands in for clicking through brief, osint and write. The README's real click path (steps 1 and 6) was not run, so the world beat was reached by state, not by the learner's own write.
- Assumption: no sprite restore is needed, because `BE_SPRITE` pins the sprite on the game row only, and new-game reported the saved sprite untouched.
- Assumption: the README's "the success screen stays held until that beat has run" is the spec for F1, and "the debrief follows" in the brief means the debrief appears without a kiosk reopen.

## Files

Screenshots and logs are in this folder (`s1_*.png`, `s1_*_log.json`). The scratch scripts are in the scratchpad, not the repo:
`/tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/ad8eaaeb-1d0e-460b-9802-75c392a3c39c/scratchpad/ca0_slice1/proof.mjs` and `reopen.mjs`.
