# m04 office life: live proof 9 (R4 m4, the changed bark on screen)

Closes BUILD_REVIEW_R4 m4: nothing live had shown the bark after the 022235857 rewording.

- Keyless server :3623 from the minors worktree, fresh game 17517 (`new-game.rb m04_critical_failure`), headless, 20 fps, `tools/playtest/m04-ol-bark-proof.mjs`.
- Set `crew_warned` true and emitted `global_variable_changed:crew_warned` through the game's own event dispatcher, so the scenario's Joanne mapping (`scenario.json.erb:1727`) ran as in play.
- Result: PASS. Joanne's bubble reads "That's the alarm. Coats on, out we go." (38 characters, unclipped). npcManager history holds the same text with `isBark` true and the mapping's event pattern. Ibrahim answers in his own bubble. Screenshot `screenshots/live9_alarm_bark.png`.
- Not covered here: the two normal talk lines (the Ibrahim opener now reads "Hello. I'm waiting on the office desktops to image..."). They are ink text, unchanged by this proof, and the KO and Restart runs in HANDOVER items 1 and 2 already schedule them.
