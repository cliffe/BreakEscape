# Result tab: wrong ticks apart from the skill rows (12 Dec)

Branch `ca/result-mistick`. Build commits `7d744193e3`, `06fcba7ebe` (on origin/main 6e4e2c4118).
Keyless server :3837 from the worktree (PID 1276805, killed, port free), own game rows 22050, 22055, 22056, 22057 (ca16_insider_risk, BE_SPRITE=female_office_worker_v2), headless Chromium via `drive.mjs` (closed by the script).

## What was wrong
The per-skill rows (`perFactor` in triage-scoring.js) already counted only messages that carry the flag, so Hana's tick never entered "Spotting a request to share a login 0 of 1" (that 0 of 1 is Reuben alone). The Result tab simply never said anything about the wrong tick, so a skimmer could not tell the two apart. Scoring totals are unchanged.

## Change
`wrongTickEntries()` in triage-scoring.js; `inbox-triage-minigame.js` Result step lists, under the skill rows, one line per message with a tick it does not carry: "Ticked on a genuine message: 'Hana Novak, claims (calling from her mobile)' (A request to use someone else's login)." On a phish a tick that is not one of its tells reads "Ticked, but not a tell here: ...". Shared by every inbox-triage episode (the line only appears when such a tick exists).

## Live proof (game 22057)
Reuben: Trust, no ticks. Hana: Verify (ring back), ticked "A request to use someone else's login". Others Report.
`c_result_tab.png`: skill row "Spotting a request to share a login: caught 0 of 1: missed on 'Can I use your login for two minutes? I'm locked out.'" and, apart below the rows, the Hana line above.
Console: 403 x2 (early room enter) and one 422 (see below); no pageerror.

## The 422
It did not come from deal_with_printout: that POST completes 200 in the Rails log (tmp/keyless-3837.log). The 422 is a `POST update_room` `remove_object` for `ca16_client_list` in `training_room`: the server answers "Item ca16_client_list not found in room training_room" (Game#remove_item_from_room! returns false, controller renders 422). The log shows an open_plan remove (200) first, so the second remove looks like the client naming the training room after the list was already gone (inferred from the log, client code not read). Harmless and it reproduced every run (also on the seeded runs with no printout, so it is not the printout). Not fixed (different code).
