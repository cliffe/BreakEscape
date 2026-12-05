# pinnedSprite R4 delta review

Delta: `git diff bb6d91e28..423f00e95` (code commit 163f0a2b2), four files.

## R3 nits

| Nit | Fixed | Evidence |
|---|---|---|
| n1 snapshot strip | Yes | avatar_swap.rb:116 now a comment only. restore_pin_keys (141) deletes `pinnedSprite` unconditionally, so the R2-m1 test (avatar_swap_test.rb:134, renamed to name restore_pin_keys) still covers the guarantee. swap-scenario-game.rb:53 comment now credits restore_pin_keys. |
| n2 header sentence | Yes | avatar_swap.rb:11-12 reads "Creating a game strips any marker the template output carries." |
| n3 lock and RecordNotFound | Yes | See below. |
| n4 dead `injected_sprite` | Yes | Removed; grep over tools, test, app, lib finds no remaining reference. |

## Lock and caller nesting

- `with_lock` (restore_pin_keys, avatar_swap.rb:140) runs only on the failure path, after the verify reads have finished. apply! holds no lock or open transaction of its own, so there is nothing to deadlock against.
- Callers: new-game.rb:543 and swap-scenario-game.rb:100 call apply! at top level. The only other `with_lock` in new-game.rb (504, seed-full-cloner) closes at 519, well before 543. Neither script wraps apply! in a transaction. No run-take.sh exists under tools/playtest in this worktree; the shell paths reach apply! only through these two scripts, so the same holds.
- Under transactional tests `with_lock` joins the test transaction; the new and existing tests pass.
- `lock!` raises if the record has unsaved changes. `game` here is only touched via `update_column`, which does not leave dirty state, so it cannot trip.

## RecordNotFound rescue

`with_lock` reloads with the lock, so a deleted row raises RecordNotFound from there. The rescue (avatar_swap.rb:132-135) builds `reason` before the restore and re-raises `AvatarSwap::Error` with `reason` plus "(and the game row is gone, so nothing to restore)". The original reason is kept, and new-game.rb:544 and swap-scenario-game.rb:101 print it as `AVATAR FAIL`. The rescue wraps only restore_pin_keys, so a RecordNotFound from the verify reads above is unchanged (R3 behaviour, a tool-run-only edge).

## New test

avatar_swap_test.rb:148 stubs `show_redirects?` to delete the row and return true, which forces the failure path with the row gone; it asserts `AvatarSwap::Error` and the "redirect to the configuration screen" reason. It bites: without the rescue the test errors with RecordNotFound, and with the reason dropped the `assert_match` fails.

## Findings

### R4-n1. Test does not assert the "row is gone" suffix
- test/tools/avatar_swap_test.rb:157 asserts only the original reason. Adding `assert_match(/game row is gone/, err.message)` would pin the suffix too.
- Fix: one extra assert_match line. Optional.

No B, M or m findings. No regressions found in the rest of the delta.

## Test run

`41 runs, 197 assertions, 0 failures, 0 errors, 1 skips` (the skip is the hyphenated-key show test, R2-n2). Worktree tip 423f00e95.

R4: 0B/0M/0m
