# pinnedSprite R3 fixes

Code commit 163f0a2b2 on ca0/sprite-restore-at-create (from bb6d91e28).

- R3-n1: removed the `before` snapshot strip in AvatarSwap.apply!; comment now credits restore_pin_keys. swap-scenario-game.rb:53 reworded. R2-m1 test renamed "(R2-m1, restore_pin_keys)". Probe: with `player.delete('pinnedSprite')` removed from restore_pin_keys the R2-m1 test fails ("Expected male_nerd_v2 to be nil"); probe reverted before commit.
- R3-n2: header sentence replaced with "Creating a game strips any marker the template output carries."
- R3-n3: restore_pin_keys re-reads and writes inside game.with_lock (with_lock reloads the row). apply! rescues ActiveRecord::RecordNotFound and raises AvatarSwap::Error with the original verify reason plus a note that the row is gone. New test: game deleted during a failed verify.
- R3-n4: AvatarSwap.injected_sprite removed; grep over app lib tools test showed no callers.

Tests: 41 runs, 197 assertions, 0 failures, 0 errors, 1 skips (the R2-n2 skip). Rubocop clean on the three touched files.
