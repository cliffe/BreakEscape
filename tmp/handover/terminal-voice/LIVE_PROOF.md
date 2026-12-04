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

## (b) One POST /tts per spoken line, none for `>` lines: PASS with two caveats

Voiced run, five `/tts` requests in total:

- Branch 1 ("Who is this?"): `> SIGNAL STRENGTH: LOW` made no request. Two spoken lines made one request each. A third line ("That is all anyone asks.") was requested after the player chose "think about it" and left the thread.
- Branch 2 ("What do you want?"): two spoken lines, one request each.
- `anySystemLineRequested: false`.
- Contact fx on the client: `voice-distortion`.

Typeout pacing: a 45-character line typed in about 1.8 s against the 2 s clip (branch 1), and about 1.8 s and 1.9 s for the two branch 2 lines. Skip: `_callVoice` active and playing before Space, inactive and not playing 120 ms after Space. The typeout completed on skip.

Caveats:

1. The request body is `{npc_id, text}` only. The voice is not on the wire by design: the server reads the voice from the game's NPC record (`games_controller.rb` `tts`) and resolves the line through `TtsLineResolver` against the game's own ink. The proof stubs `/tts`, so it cannot show that the server accepts these Ghost lines. The voice check is client side only (`npc.voice` = Iapetus, `voice-distortion`). A real server proof needs a game whose scenario row carries the Ghost voice and ink (the missing `test-terminal-voice` row, see Open).
2. The two opening lines ("You found the channel.", "Most people do not look.") are preloaded on first open and made no `/tts` request. They are spoken lines, so requirement (b) is not met for them. This matches the known gap in HANDOVER.md ("preloaded first-open terminal lines are not voiced for non-`voiced` contacts (not wired)"). Not fixed here, per the brief.

Log: `tmp/terminal-voice-shots/voiced-report.json`.

## (c) 503 path types out and closes cleanly: PASS with one caveat

Five `/tts` POSTs, each answered 503. Each line still typed out (about 0.6 to 1.2 s per line, unpaced). The thread closed on the endMinigame call (`phoneOpenAfterClose: false`). Page errors: none.

Console: five `Failed to load resource: the server responded with a status of 503` messages. These are Chrome's own network log lines for the 503 responses. The app logged no errors of its own. The brief asked for "no console errors", so read this as a strict fail on the literal wording and a pass on the app behaviour. Screenshots: `tmp/terminal-voice-shots/503-1-opening.png`, `503-3-branch1.png`, `503-4-branch2.png`. Report: `tmp/terminal-voice-shots/503-report.json`.

## Tests and checks

- `bin/test-js` (full suite): 1327 files passed, 0 failed. Log: `tmp/terminal-voice-testjs.log`.
- Ruby, `tts_line_extractor_terminal_test.rb`, `tts_line_extractor_calls_test.rb`, `tts_line_resolver_test.rb`: 20 runs, 85 assertions, 0 failures, 0 errors.
- `bin/rubocop` on the touched Ruby files (`app/services/break_escape/tts_line_extractor.rb`, `test/unit/break_escape/tts_line_extractor_terminal_test.rb`): no offences.
- Validator (`ruby scripts/validate_scenario.rb <dir>/scenario.json.erb`):
  - `test-terminal-voice`: 0 errors, 0 warnings.
  - `m02_ransomed_trust`: 0 errors, 31 warnings (office-life V4 attack-probe warnings, and person-chat cutscenes without `onceOnly`).
  - `m07_architects_gambit`: 0 errors, 23 warnings (same two kinds).

## Open

- No `test-terminal-voice` mission row in the dev DB, so the scenario cannot be played as a game. Creating one is a DB seed and needs the owner's yes (memory: ask before DB rows).
- Opening lines are not voiced (caveat 2 above).
- Server-side acceptance of the Ghost lines is not exercised by the stubbed run (caveat 1).
- The 503 console lines (above).
