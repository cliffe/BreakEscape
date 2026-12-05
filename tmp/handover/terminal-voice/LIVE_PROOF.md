# Terminal voice: live headless proof

Branch `feat/terminal-theme-voice`, feature head 4a7f8b2a31. Run on a keyless server on :3137 (PID 16981 at start, stopped after the run).

Setup: game 16393 of `test-phone-terminal` (mission id 110), created with `tools/playtest/new-game.rb`. The `test-terminal-voice` scenario has no mission row in this dev DB, so `new-game.rb test-terminal-voice` aborts. The proof script (`tools/playtest/terminal-voice-proof.mjs`) therefore uses the `signal` contact of `test-phone-terminal` and swaps in the Ghost story and voice in memory (client side only). `/ink` for that contact is answered from `scenarios/test-terminal-voice/ghost.json`. `/tts` is intercepted by the script: a silent WAV for the voiced branch, HTTP 503 for the fallback branch.

Run commands (from the worktree):

    MODE=voiced node tools/playtest/terminal-voice-proof.mjs 16393 3137
    MODE=503    node tools/playtest/terminal-voice-proof.mjs 16393 3137
    MODE=layout node tools/playtest/terminal-voice-proof.mjs 16393 3137

Reports and screenshots: `tmp/terminal-voice-shots/` (`voiced-report.json`, `503-report.json`, `layout-report.json`, and PNGs).

## (a) Wider terminal, no overflow: PASS

Terminal-theme container `.phone-messages-container.phone-terminal-theme`, measured at four viewports:

| Viewport | Container rect | Inside viewport | Page overflow |
|---|---|---|---|
| 1200x800 (desktop) | 880x550 at (160,20) | yes | no |
| 800x600 (small) | 800x475 at (0,20) | yes | no |
| 540x960 (9:16) | 540x550 at (0,20) | yes | no |
| 360x640 (phone) | 360x515 at (0,64) | yes | no |

Screenshots: `tmp/terminal-voice-shots/layout-wide-1200x800.png`, `layout-small-800x600.png`, `layout-9x16-540x960.png`, `layout-phone-360x640.png`. The wide and 9:16 shots were checked by eye: the frame fits, text is crisp, and the choices sit inside the frame.

Page errors: none. Console errors: none.

## (b) One POST /tts per spoken line, none for `>` lines: PASS (re-run on the opening-line fix)

Re-run on a keyless server on :3137 (PID 342876, stopped after), game 16394 of `test-phone-terminal`, feature fix in `phone-chat-minigame.js` (`_speakFirstOpenLine`) and `phone-chat-ui.js` (`addMessages` `speakLine`). Voiced run, seven `/tts` requests in total, each `{npc_id, text}`:

- First open: `> DEVICE ACTIVE` made no request. "You found the channel." and "Most people do not look." made one request each, in that order, typed and spoken one after the other (`openingPosts` in the report).
- Branch 1 ("Who is this?"): `> SIGNAL STRENGTH: LOW` made no request; "Someone who reached a conclusion months ago." and the follow-up line one request each.
- Branch 2 ("What do you want?"): two spoken lines, one request each.
- `anySystemLineRequested: false`. Contact fx on the client: `voice-distortion`.
- Skip: `_callVoice` active and playing before Space, inactive and not playing after. No page or console errors.
- Reopen: rows already read are redrawn silently (node test `reopen: rows already read are redrawn without a clip`). The live script does not reopen a thread.

The proof script opens the thread with no start knot (the contact list path), so it also exercises the widened first-open rule: a speaking terminal whose preloaded lines are all still unread types and speaks them. The real m02 path (`item_picked_up:phone`, `targetKnot: "start"`) takes the existing explicit-knot route into the same code.

The server side of caveat 1 is proved without a DB row by `test/unit/break_escape/tts_terminal_ghost_m02_test.rb`: m02's real Ghost lines (opening, mid-thread) resolve through `TtsLineResolver` and `> ` lines do not. The /tts stub here still stands in for the audio.

Log: `tmp/terminal-voice-shots/voiced-report.json`.

## (c) 503 path types out and closes cleanly: PASS with one caveat

Seven `/tts` POSTs (the two opening lines included), each answered 503. Each line still typed out (about 0.6 to 1.2 s per line, unpaced). The thread closed on the endMinigame call (`phoneOpenAfterClose: false`). Page errors: none.

Console: seven `Failed to load resource: the server responded with a status of 503` messages. These are Chrome's own network log lines for the 503 responses. The app logged no errors of its own. The brief asked for "no console errors", so read this as a strict fail on the literal wording and a pass on the app behaviour. Screenshots: `tmp/terminal-voice-shots/503-1-opening.png`, `503-3-branch1.png`, `503-4-branch2.png`. Report: `tmp/terminal-voice-shots/503-report.json`.

## Tests and checks

- `bin/test-js` (full suite, final run): 1326 of 1327 files passed; `client-purchase.test.mjs` failed under load (other sessions' suites were running) and passes alone (42/42). Earlier run's load flakes (validator-*) also pass alone. `phone-terminal-voice.test.mjs`: 17 tests (5 new for the first open). Log: `tmp/terminal-voice-testjs.log`.
- Ruby, `tts_line_extractor_terminal_test.rb`, `tts_line_extractor_calls_test.rb`, `tts_line_resolver_test.rb` and the new `tts_terminal_ghost_m02_test.rb`: 25 runs, 105 assertions, 0 failures, 0 errors.
- `bin/rubocop` on the touched Ruby files (`tts_line_extractor.rb`, the terminal extractor test, the new Ghost test): no offences.
- Validator (`ruby scripts/validate_scenario.rb <dir>/scenario.json.erb`):
  - `test-terminal-voice`: 0 errors, 0 warnings.
  - `m02_ransomed_trust`: 0 errors, 31 warnings (office-life V4 attack-probe warnings, and person-chat cutscenes without `onceOnly`).
  - `m07_architects_gambit`: 0 errors, 23 warnings (same two kinds).

## Open

- No `test-terminal-voice` mission row in the dev DB, so the scenario cannot be played as a game. Creating one is a DB seed and needs the owner's yes (memory: ask before DB rows).
- The 503 console lines (above).
