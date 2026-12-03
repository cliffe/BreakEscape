# SC5 "Access Review": ink handover

The ink is written over the data agent's stubs in `scenarios/showcase_deduction_kit/ink/` (six stories, each compiled
to `.json` beside it with `bin/inklecate`). Every knot, tag and gate of case sheet §11 and `SC5-data.md` is kept. No
grants, verdict or favour tags anywhere; the suspects carry only `#exit_conversation`.

## Proof

- `bin/inklecate`: all six compile.
- Validator `--strict-social --no-graph`: **0 errors, 3 warnings**, all data (20 s `timedConversation`, lockpick
  `puzzle_graph_unlocks`, `||` in `t_sc5_wifi_part`). **No DL finding, no dialogue lint finding.**
- dialoguelint: "Totals by rule: none". The HaX `call-in-text-thread` advisory in `signoff` is gone: HaX now messages
  Brightwater's IT security and reports their reply (HaX is a text thread, not a call knot).
- inkcheck: clean on all six. loopcheck: clean on `start` and `hub` in all six.
- Word caps: longest line 19 words face to face (Tully), 18 on the phone (HaX); suspects max 17.

## Changes beyond the stubs

1. **Tully's `door_log`** no longer says "Ask her if you like" (the cleaner is a hidden NPC with no story, so it was a
   dead end). He says she mops the clean room Thursday nights and has gone home, then tells the player to flag
   whatever looks odd on the terminal. The `{ sc5_stores_by_clone: }` block is unchanged in shape.
2. **Tully's `site_manager`** gains a `Narrator:` line (he makes the call) before the tagged line; the `~` and the
   `#set_global:sc5_client_signoff:true` line stay on the same beat.
3. **HaX's `hub`** gains one line under `{ sc5_cleanup_go and not deduction_closed: }` pointing at the clean room's
   asset tracker log (the recovery route). Not suspect-specific; grants nothing.
4. **HaX's `signoff`** adds a third line: that is one sign-off, and Sam Tully can reach the site manager for the other.
5. **HaX's `first_call`** says forcing any lock is out of scope (keys, codes and the badge only). The brief's "unless
   logged" is left out of the call because the game has no way to log a forced entry; the triggers flag every pick.
6. Every story's `start` is two lines (stubs had one); the four suspects stay line-for-line identical in shape.

## Blind read (two rounds; fresh Sonnet readers, not told the solution)

- **Round 1.** Best guess one guilty suspect at 25 % (chance); three tied at 5/10. Tells named: the two "late hours"
  second evening lines (one guilty, one clear suspect). No mechanical difference.
- Fix: both second evening lines became the same neutral "Nothing to report." construction with a domestic detail.
- **Round 2.** Best guess an **innocent** suspect at 30 %; scores 5, 4, 3, 4. "No difference" in mechanics. Remaining
  tell is the sheet-mandated question back from an innocent (allowed: it makes an innocent look suspicious).

## For the data owner

- Hidden NPC `sc5_cleaner` uses `spriteSheet: "female_hacker_hood_v2"`, a player starter sprite
  (README_scenario_design.md "Keep a starter sprite free of NPCs"). It is hidden, but the avatar tooling may still
  count it; suggest another sheet.
- Case sheet §11.0 caps lines at 24 words; all lines meet it.

## Left

- No TTS (later pass). No live playtest of the ink (bridge jobs, sheet §13).
