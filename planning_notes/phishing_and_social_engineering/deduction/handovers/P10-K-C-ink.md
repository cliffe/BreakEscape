# P10-K-C ink: handover

Plan §9.3, §7.1 to §7.5. Starts from `P10-K-C-data.md` (commit `761bf6705`).

## What was built

All four stories in `scenarios/test_social_deduction_c/ink/`, compiled to `.json` beside them. Every knot, gate and tag the data handover lists is kept; only the words changed, plus the one gate below.

- **ded_c_ahmed** (witness): `show_kit` (Narrator grant `c_ahmed_kit_1`, charged), `gossip` (the exact line "Baptiste never left the house that week." grants `c_baptiste_travel`, charged), `door` (`#unlock_door:c_bedroom`, charged, refused while wary at no cost), one shared `wary` knot (Narrator tell plus the same kindness hint every time), `charge` (the tipping charge gives a tell in his voice), `home` (free small talk, his guarded line), `kind_word` (+20 once, his warm line), `wait_comms`, `leave`. Each grant is followed by one more line before the hub (§7.1 timing).
- **ded_c_baptiste** (witness): `show_kit` (not charged), `door` (charged; refused while wary), `crossword` (small talk, guarded), `kind_word` (warm), `wait_comms`, `leave`.
- **ded_c_novak**: `show_kit` (Narrator grant `c_novak_kit_2`, then the untagged "This is all I carry."), the sticky ungated `[Ask to see her badge]` (`#clone_keycard:c_novak_badge` on a Narrator line), `plant` (small talk, odd line), `kind_word` (warm, no influence), `wait_comms` (her line carries `#give_item:keycard:c_novak_badge_card`, then `#set_global` / `#remove_npc` / `#exit_conversation`), `leave`.
- **ded_c_handler** (phone, no prefix): `start` (brief, with the profile text word for word on its own line, no count; explains the comms room and the exit phone; `start > 1` and `deduction_closed` guards), `hub` ("<name>'s in there." per waiting contact), `lock_comms` (warned, "Not yet", "Go on"), `release_ahmed`/`_novak`/`_baptiste` (the §9.3 block word for word), `office_code` (5183, the stub's gate unchanged), `profile` (a reminder), `pull_out` ("Get out" carries `#set_global:c_leaving:true #set_global:c_comms_locked:true #verdict_close #exit_conversation`, beside "Not yet" → "Then I'll be here when you're ready to go."), the hub re-offer "About getting out.", `bye`, `after_close`.
- `wait_comms` in each person story puts the tags above the final Narrator line (the m01 pattern), not as bare trailing tag lines.

## Deviation (please confirm)

- **New global `c_bedroom_opened`** (declared in `scenario.json.erb` `globalVariables`). The door ask sets it beside `#unlock_door`, and both contacts gate the ask on `c_keycard_revoked and not c_bedroom_opened`, so the player is never charged twice for an open door. Routes, DL8 and DL6 are unaffected; the sim's door ask is unchanged in effect (the first ask still opens the door). HaX's gate is unchanged.
- Debrief notes and the release credits lines were already in the data (§9.3 wording, Novak's missed_guilty note worded by K-C data); kept as they are.

## Tone parity

A blind Sonnet reviewer (comments stripped, truth hidden) guessed Ahmed guilty 55 %, Baptiste clear 55 %, Novak clear 60 %: it could not read the truth. Applied: Ahmed's gossip follow-up and his home line made less alibi-like and less secretive. Not applied: Novak's lack of a wary state or "you ask a lot" tell (mechanics, she is not a witness), and adding a second guarded line to Baptiste or Novak (each already has one odd or guarded line and one warm one).

## Proof

- Validator `--strict-social --no-graph --skip-ink`: 1 error, the known X2 schema item (`onWrongGuilty/0/item`); DL12 closeHint and DL32 no longer fire here. 12 warnings, all as the data handover lists. No DL finding: DL8 quiet (routes unchanged), DL6, DL9, DL12, DL31 quiet. Without `--skip-ink`: no ink warnings, dialoguelint clean.
- dialoguelint: 0 findings; lines Ahmed 15, Baptiste 12, HaX 28, Novak 9; max 24 words on the phone, 17 face to face.
- inkcheck: every story at `start` and HaX at `start`/`hub`/`pull_out` over waiting, locked, revoked+wary, pull-out and closed states: 0 failing, 0 runaway.
- loopcheck: each person `hub` (plain, revoked, both wary) and HaX `hub` (three states): no runtime errors over 200 steps × 6.
- Door alignment 4/4 OK.
