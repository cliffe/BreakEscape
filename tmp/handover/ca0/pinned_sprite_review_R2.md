# pinnedSprite review R2 (delta)

Branch `ca0/sprite-restore-at-create`, delta `0b70df763..93fb2aea5` (644185e0b, 461d57c2c, 93fb2aea5). Read-only review. Test result is at the end.

## R1 findings

| R1 | Fixed? | Evidence |
|---|---|---|
| M1 | Yes | `Game.strip_pinned_sprite!` runs on template output at game.rb:8089, straight after `mission.generate_scenario_data` (8085) and before `inject_player_preferences`. It runs in `before_create`, so every `Game.create`/`Game.new...save!` path is covered, including new_session. swap-scenario-game.rb:53 strips after JSON.parse. m09 creation test (pinned_sprite_client_paths_test.rb:~140-160) asserts the raw render plants the marker first, then that the created game has none. |
| m1 | Yes | `apply!` has no `with_lock`; run-take.sh no longer holds the lock; `restore!` and restore-sprite.rb still lock. Nothing else needs it (see N3). |
| m2 | Moot but inconsistent | Strip removes the hand-added case. Dead code left behind, see R2-n1. |
| m3 | Yes | `carry_pinned_sprite_from` (game.rb:2391-2398), called at games_controller.rb:306. Test asserts carried pin and spriteSheet. |
| m4 | Yes | `sprite_choice_problem` is the one guard (game.rb:2383); controller `case` and `AvatarSwap.show_redirects?` both use it. |
| m5 | Yes | swap-scenario-game.rb:89-102 calls `AvatarSwap.apply!`. |
| n1 | Yes | Failed verify restores the `before` snapshot (avatar_swap.rb:136). |
| n2 | Yes | Test renamed, unused var gone, real mid-verify test added. |
| n3 | Yes | game.rb:2584 strips the clone; test asserts. |
| n4 | Partly | Regex widened, but test skips (no hyphenated catalogue key), so the widening is untested. R2-n2. |
| n5, n6 | Accepted as left | Documented. |

## M1 hunt: any path left that plants the marker?

I looked for every writer of `scenario_data`.
- Template to game: only `Game#generate_scenario_data` (before_create). Stripped. `Mission#generate_scenario_data` is also used by TTS and avatar-candidate code, none of which store it on a game.
- `new_session`: new Game goes through before_create (stripped), then `carry_pinned_sprite_from` copies from the old game's validated pin, server-side only. A hostile marker in the client params is never read. A planted marker could only be carried if the old game already had one, and the old game can only have one from tooling (or from a row created before the strip, an accepted window).
- `reset_player_state!` touches `player_state` only; the pin survives. `FormatUpgrade.upgrade!` edits stored data in place; the pin survives.
- Bootstrap JSON: stripped on a deep-dup, original untouched.
- Sync/delta/room/inventory writes: unchanged from R1; they write `player_state`, never `scenario_data`.
- `CarryOver` writes `globalVariables`/`importedGlobals` only.
- Tooling that assigns `scenario_data` from a file (make-pre-rename-game.rb:44, brief-note-game.rb:34, door-strip-game.rb:45) is operator-run and can pin by design; none take client input. Not a finding.

Result: no client or template-output path remains. The strip only removes `player.pinnedSprite`; the wider raw `vm_ips` interpolation (can still rewrite other scenario fields in the player's own game) is untouched and already routed to AC0.

## Findings

### R2-m1. swap-scenario-game.rb strip has no test and no effect on the success path

- tools/playtest/swap-scenario-game.rb:53. `apply!` (line ~99) overwrites `player.pinnedSprite` unconditionally, so the strip matters only on the failed-verify path, where `before` is restored: a template-carried marker would survive in the restored row, while `abort "AVATAR FAIL"` leaves a game that the owner could open wearing a marker. swap_scenario_game_test.rb only checks the pin exists and equality without pin keys. Removing line 53 fails no test.
- Fix: add a test that runs swap-scenario-game.rb on a fixture scenario dir whose JSON carries `player.pinnedSprite` plus a stubbed/forced `AvatarSwap::Error` (or simply: assert that the scenario copy fed to `apply!` has no pin before apply). Cheapest: unit-test `Game.strip_pinned_sprite!` is already there, so the minimum is a comment saying the strip is belt-and-braces. Preferred: strip inside `AvatarSwap.apply!`'s `before` snapshot (`strip_pinned_sprite!(before)`) so a failed verify never restores a marker, and test that at avatar_swap_test.rb with a game whose scenario_data carries a hand marker and a stubbed failure.

### R2-m2. `apply!` failure restore can clobber an unrelated concurrent write to the same game row

- avatar_swap.rb:121-136. `before` is a snapshot of in-memory `game.scenario_data`; the restore writes the whole column. With the lock gone, a second tool or the live page writing `scenario_data` between snapshot and failure would be lost. In practice only `new-game.rb` and `swap-scenario-game.rb` call `apply!`, on a game no browser has opened yet, so the window is theoretical.
- Fix: restore only the two keys (`sd = game.reload.scenario_data.deep_dup; player = sd['player']; player.delete('pinnedSprite'); restore or delete 'spriteSheet' from `before`), or note in the comment that apply! must run before the page is opened.

### R2-n1. Stale comment and dead branch in game.rb

- game.rb:2358-2360 still says "a scenario author who adds it by hand only pins that mission's avatar". Creation now strips it; the README (line 302) says so. Rewrite the sentence.
- game.rb:8346-8357. The `pinned` branch in `inject_player_preferences` can no longer be reached at create (the strip runs first, and swap-scenario-game strips before calling it). Only tests call it with a marker. Harmless, but the code and test document a case that cannot occur. Either drop it (and the test, returning to the R1 m2 solution of "strip") or keep it with a comment that it exists for tooling that injects after stamping.

### R2-n2. Hyphen regex widening is untested and may be unnecessary

- game.rb:2367 and show test `a hyphenated catalogue key can be pinned` (skips: no hyphenated key). `show.html.erb:230` puts the pin in a single-quoted JS string; `-` is safe there. Widening is harmless, but it is a change with no covering assertion.
- Fix: delete the widening until a hyphenated avatar exists, or add a test that stubs `AvatarUnlocks.catalogue` with a `{'a-b' => ...}` entry.

### R2-n3. Header text in avatar_swap.rb and lth_game/run.sh

- tools/video/takes/lth_game/run.sh:22 still takes the avatar lock "from swap to restore". Needless now (R1-m1 pattern) though it only blocks, never breaks. Mention-only.
- run-take.sh:76 comment "(it takes the lock itself)" has an odd bracket/comma ("however this script ends (a kill included), (it takes the lock itself)"). Cosmetic.

## New-bug check

- `sprite_choice_problem` single guard: correct. Returns `nil` for a pinned game, `:not_selected`, `:invalid`, or nil via the trailing `:invalid unless ...` (an `unless` that does not fire returns nil, intended). `case` in the controller falls through on nil. It is public on a model; `pinned_sprite` stays public for the controller. No behaviour change for unpinned games.
- `inject_player_preferences` for a pinned game with no saved sprite: works as tested, but see R2-n1 for reachability. For unpinned games the early return is unchanged.
- Restore on failed verify: correct for both keys (marker and `spriteSheet` both revert). Whole-column write is R2-m2.
- `carry_pinned_sprite_from`: `deep_dup`, merge, `update_column`: fine. It runs after `save!`, so the new row briefly exists unpinned; a concurrent GET /games/:id in that window would redirect or show the owner's sprite. The client is told the redirect URL only after, so not reachable.
- `new_session` carries the pin in Hacktivity mode too. Fine: server-side from a trusted old pin.
- Dropping the avatar lock: `apply!` writes one game row, no shared state; the legacy restore keeps its own lock. A live old-style swap in another worktree is covered by the new test. Nothing else needs the lock held through a take.

## Tests: would each fail if its fix were removed?

- m09 creation test: yes (precondition proves the payload plants it; R1 fix log reports the bite run). Meaningful.
- strip unit test: yes, trivially.
- new_session carry test and "plain stays plain": yes; the HOSTILE new_session test now allows `[nil, PIN]`, which still bites if a hostile key were read.
- bootstrap test: yes.
- `sprite_choice_problem` test: yes for each branch; the `@pref` nil path is not covered, but show tests cover the redirects through the real controller.
- avatar_swap_test "apply! takes no avatar lock" (stub `with_lock` to raise): bites if the lock returns. "mid-verify moved": bites on the third branch, since the first two are forced past. "redirect" test: bites. "live old-style swap" and "two pins": they run the real new-game.rb, so they fail if apply! wrote the preference or a restore file; they would not fail if only the lock came back, which the lock test covers.
- swap_scenario_game_test edit: bites on the pin; does not cover the strip (R2-m1). The `except('pinnedSprite','spriteSheet')` comparison also hides a spriteSheet difference, which is intended.

## Test run

Not run. `flock -w 590` on the main checkout's tmp/tests.lock timed out (exit 1, no test output): another session held the lock for the whole wait. I did not bypass the lock. The R1 fix log reports 37 runs, 0 failures, 1 skip on 644185e0b and a train-check rerun on the tip; I could not confirm either. Findings above are from the code and tests as written.

Nits: 3 (R2-n1 to n3).

R2: 0B/0M/2m
