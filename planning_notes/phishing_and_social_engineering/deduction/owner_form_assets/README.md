# Owner form assets (for BE0)

- `vega_current_sprite_female_hacker_hood_v2_headshot.png`: `chat_minigame_demo` NPC `vega` uses
  `spriteSheet: female_hacker_hood_v2` (`scenarios/chat_minigame_demo/scenario.json.erb:65`), one of the player
  starter sprites, so she looks like the player.
- `log_flag_cue_fixture_a_archive_log.png`: the flag cue in the status bar ("Select the entry that doesn't fit, then
  press …") on fixture A's Archive badge log (log-filter minigame). sis02_energy, test_ops_logs and the demo_ops logs
  would show exactly this line with the default flipped on (`DEFAULT_FLAG_CUE` in `log-filter-minigame.js` and
  `ops-log-minigame.js`); today they show nothing new.
- `doom_bar_desktop_1366.png`, `doom_bar_phone_390.png`: the doom/tide bar built to the owner's Q7 note (art UI skin like the health bar, a long vertical bar on the right; a strip on phones). Level 45 of 100; a threshold diamond at 40 (passed) and an icon at 80. Readout "2 ft" is the probe's unit.
