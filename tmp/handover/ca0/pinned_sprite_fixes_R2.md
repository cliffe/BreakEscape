# pinnedSprite fixes R2

Branch ca0/sprite-restore-at-create. Code commit 520da6186 (on 6dd3ccb45).

- R2-m1: `AvatarSwap.apply!` strips the marker from the `before` snapshot, so a failed verify never restores one. Test 'a failed verify never restores a marker the row carried in'. The strip at swap-scenario-game.rb:53 stays, with a comment saying it is belt and braces.
- R2-m2: failure path now calls `restore_pin_keys`: fresh read of the row, then only `player.pinnedSprite` (deleted) and `player.spriteSheet` (restored or deleted from the snapshot) change. Test with a concurrent `scenario_data` write that must survive.
- R2-n1: game.rb comment now says creation strips template markers. The reachable-only-by-tests `pinned` branch in `inject_player_preferences` is left as is.
- R2-n3: lock lines removed from tools/video/takes/lth_game/run.sh (nothing else); run-take.sh comment reworded.
- R2-n2: untouched, as instructed.

Mutation check: with both fixes reverted, both new tests fail (18 runs, 2 failures in avatar_swap_test).

Tests (four focused files): 40 runs, 194 assertions, 0 failures, 0 errors, 1 skip. Rubocop on the four touched Ruby files: no offenses.
