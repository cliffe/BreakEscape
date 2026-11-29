# pinnedSprite review R3 (delta)

Branch `ca0/sprite-restore-at-create`, delta `6dd3ccb45..c2cd69031` (code commit 520da6186, fix log c2cd69031). Read-only review plus one run of the four focused test files. Whole-change pass on `git diff main...HEAD -- app lib tools test` (merge base 302e555d7).

## R2 findings

| R2 | Fixed? | Evidence |
|---|---|---|
| m1 | Yes, behaviour proved; the named mechanism is not what proves it (R3-n1) | avatar_swap.rb:125 strips the snapshot; restore_pin_keys (146-158) never writes `pinnedSprite` back. Test avatar_swap_test.rb:134. |
| m2 | Yes | avatar_swap.rb:146-158 re-reads the row and changes only `player.pinnedSprite` and `player.spriteSheet`. Test avatar_swap_test.rb:148 writes `someoneElse` from a second `Game.find` inside the stubbed verify; the old whole-column restore would drop it, so the test bites. |
| n1 | Yes in game.rb (2359-2360); the same stale sentence survives in avatar_swap.rb (R3-n2) | |
| n2 | Left, as instructed | Show test still skips. |
| n3 | Yes | lth_game/run.sh:21 no longer holds the lock; nothing in the script needed `BE_AVATAR_LOCK_HELD` (its trap calls restore-sprite.sh, whose Ruby takes the lock itself). run-take.sh:76 comment now reads cleanly. |

## Question 1: can restore_pin_keys lose a write or half-restore?

- Half-restored state: no. The two keys change in one in-memory copy and land in one `update_column`, a single UPDATE. There is no state where only one of the two keys has been put back.
- Lost write: much narrower than R2-m2, not zero. `game.reload` (147) and `update_column` (157) are a plain read-modify-write with no row lock, so a write to `scenario_data` that lands between those two statements is overwritten. That is a gap of a few milliseconds, on a game only the creating tool has touched. See R3-n3.
- A writer that read the row after apply! stamped the pin and writes after the restore will put the pin back in its own copy. Nothing in restore_pin_keys can prevent that, and no current writer exists (the browser has not opened the game). Not a finding.
- `spriteSheet` written by someone else in the window is overwritten from the snapshot. That is the intended ownership of the two keys.
- Re-read safety: `game.reload` refreshes the caller's object too, which is fine (the caller raises straight after). If the row has gone, `reload` raises `ActiveRecord::RecordNotFound` in place of `AvatarSwap::Error`; new-game.rb:544 and swap-scenario-game.rb:101 rescue only `AvatarSwap::Error`, so the run still exits non-zero, with a stack trace in place of `AVATAR FAIL` and the original verify reason lost. Only reachable if the game is deleted mid-verify. See R3-n3.
- Edge cases checked: snapshot with no `player` (key removed again, test 148 asserts); snapshot `player` that held only the stripped marker (left as `{}`, harmless); snapshot `player` that was a non-Hash (dropped, as apply! already replaced it; no template does this).

## Question 2: regressions in earlier fixes

None found.
- apply! still takes no lock (header 22-26, body 121); the lock test still passes.
- The create-time strip (game.rb:8089), bootstrap strip (2584), `carry_pinned_sprite_from` (2391), the single `sprite_choice_problem` guard (2383) and the view's `player_sprite_for` are untouched by the delta.
- swap-scenario-game.rb:53 strip and the apply! call (100) are unchanged apart from the comment.
- `PlayerPreference.sprite_filename` is the identity, so the raw key apply! writes as `spriteSheet` matches what `inject_player_preferences` would write.

## Question 3: do the new tests bite?

- 'keeps another write to the row (R2-m2)' (avatar_swap_test.rb:148): yes. Revert line 138 to `game.update_column(:scenario_data, before)` and `someoneElse` is lost.
- 'never restores a marker the row carried in (R2-m1)' (avatar_swap_test.rb:134): bites if the restore goes back to writing the whole snapshot without the strip. It does not bite if only the strip at avatar_swap.rb:125 is removed, because restore_pin_keys deletes `pinnedSprite` whatever the snapshot holds. The fix log's mutation check reverted both fixes together, so it could not show this. See R3-n1.

## Findings

### R3-n1. The snapshot strip in apply! has no observable effect

- tools/playtest/lib/avatar_swap.rb:124-125. On the success path `sd` overwrites `pinnedSprite` with the pick; on the failure path restore_pin_keys (150) deletes it unconditionally. So line 125 changes nothing, and the R2-m1 test passes with it removed. The comment at swap-scenario-game.rb:53 credits it ("apply! also strips it from its own restore snapshot") when the guarantee comes from restore_pin_keys.
- Fix: drop lines 124-125 and reword swap-scenario-game.rb:53 to "restore_pin_keys never puts a marker back"; or keep them and change the comment at 124 to say restore_pin_keys is what guarantees it. Either way, note in the R2-m1 test name or a comment that it covers restore_pin_keys.

### R3-n2. Stale "scenario author adds it by hand" sentence in avatar_swap.rb header

- tools/playtest/lib/avatar_swap.rb:11-12: "A scenario author adding it by hand only pins that mission's avatar." Creation strips the marker, so this is no longer true. R2-n1 fixed the same sentence in game.rb only.
- Fix: replace with "Creating a game strips any marker the template output carries."

### R3-n3. Residual reload-to-write window and RecordNotFound escape in restore_pin_keys

- tools/playtest/lib/avatar_swap.rb:147-157. Unlocked read-modify-write (a few ms) and a `reload` that can raise something other than `AvatarSwap::Error`. Both need the row to be written or deleted by someone else during a tool run on a game nobody has opened.
- Fix, if wanted: wrap the body in `game.with_lock { ... }` (a row lock, distinct from the avatar file lock; it only orders writers that also lock), or do it in one SQL statement (`scenario_data #- '{player,pinnedSprite}'` plus a `jsonb_set` or `#-` for `spriteSheet`) if the column is jsonb. Rescue `ActiveRecord::RecordNotFound` in apply!'s failure path and still raise `AvatarSwap::Error` with the original reason. Otherwise a one-line comment that apply! runs before any page opens the game is enough.

### R3-n4. `AvatarSwap.injected_sprite` is now dead

- tools/playtest/lib/avatar_swap.rb:95-101. No caller in tools, test or app since apply! stopped verifying the injected `spriteSheet`. It also calls a private method through `send`.
- Fix: remove the method, or use it in apply!'s verify chain if checking the stamped `spriteSheet` is still wanted.

## Whole-change sanity pass

Nothing new at B, M or m. Checked: the controller `case` falls through on nil; the view now always goes through `player_sprite_for`; the pin bypasses `validSprites` only for keys in the catalogue, and apply! picks only offered keys; new_session carries the pin server-side after `save!`; `inject_player_preferences` handles a pinned game with no saved sprite; run-take.sh and lth_game/run.sh hold no lock and keep the legacy restore trap.

The m09 creation test prints a json gem warning about a duplicate `player` key (pinned_sprite_client_paths_test.rb:166, mission.rb:221). This is the payload doing its job. Under json 3.0 the parse will raise and the test's precondition will error loudly, not pass silently, so no action now.

## Test run

Four focused files, worktree tip c2cd69031: `40 runs, 194 assertions, 0 failures, 0 errors, 1 skips` (the skip is the hyphenated-key show test, R2-n2).

R3: 0B/0M/0m
