# pinnedSprite R5 fixes

Commit 9f40ec012 (test file only; no app change).

- B1: removed planting_vm_ip, render_m09, M09, SENTINEL and the m09 test. Added with_hostile_template (swaps Mission#generate_scenario_data for one that returns the real scenario plus player.pinnedSprite, restored in ensure) and two tests: POST /games, and new_session. Both assert no marker and nil pinned_sprite.
- Review's "before_create backstop" case NOT added: no strip exists in a before_create callback. The only strips are game.rb generate_scenario_data (the line after mission.generate_scenario_data) and the bootstrap filter. A pre-set scenario_data keeps its marker by design (make_game(pin:) in this file relies on it). new_session is the second real path through the strip, so that test replaces it.
- Bite check: with the strip at game.rb ~8093 commented out, both new tests fail (expected nil, got female_scientist_v2). Probe reverted (git checkout), tree clean.
- m1: the stale comments (header lines 8-9 and the m09 block at 125-127) reworded or removed with the block.
- n1: kept sprite_choice_needed?; callers exist in tools/playtest/lib/avatar_swap.rb:92 and pinned_sprite_show_test.rb:80,83.

Tests: 60 runs, 279 assertions, 0 failures, 0 errors, 1 skip (hyphenated-key guard, as before). Rubocop clean on the touched file.
