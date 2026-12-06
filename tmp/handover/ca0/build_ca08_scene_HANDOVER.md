# ca08 takeover-clock scene handover (27 Nov, ~150k)

## Done (in c36fe9854, swept in by ca11's commit through the shared index, plus 11ade0276 which removed a duplicate CSS link line in show.html.erb)
- Scene public/break_escape/js/minigames/takeover-clock/takeover-clock-minigame.js, CSS public/break_escape/css/takeover-clock-minigame.css, link line in show.html.erb, registration in minigames/index.js, shell-x scene count 22 -> 24 in test/js/playtest-shellx-open-wait.test.mjs.
- Validator: awareness.rb `takeover_clock_param_checks(ctx, play, issues)` (called from play_scene_checks); rubocop clean.
- Tests (all green): test/js/takeover-clock-model.test.mjs (25: 545/442/230/212, 132/98, 52, 70, 191, 240, rules 1-7, replays, zero ties, noWorse), takeover-clock-scene.test.mjs (16), validator-social-takeover-clock.test.mjs (7), validator-social-play.test.mjs (9, unchanged). Fixture of full params: test/js/fixtures/takeover_clock_params.json.
- No other test harness imports index.js statically, so no other copy lists needed.

## Not done
1. Live proof on :3456 (display :147): needs a test fixture scenario (e.g. scenarios/test_takeover_clock, a copy of test_play_stage with play.scene 'takeover-clock', params = the fixture JSON, landedGlobal + kit_ca08_response declared) and a fresh game via tools/playtest/new-game.sh. Proof list: quiet hour (QUIET = read,rule,copy,reply,reset,phone), loud hour (LOUD = read,reply,reset,phone, rings 15:20), replay with all three of tell/password/let, X writes nothing, reload. Screenshots.
2. Full bin/test-js run.
3. Scenario wiring (out of scope).
## Notes
- End screen shows count only, not the log; the seat shows the replay log.
- Response global value is the id string 'tell'|'password'|'let'.
- Hana badge is a CSS initials badge (no headshot).
