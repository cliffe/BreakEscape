# Lodge T1 plan log

Change history for `LODGE_T1_PLAN.md`, kept here so the plan itself stands alone.

## Rev 4 (from rev 3, `de9e1c537c`)

A short fix round; no lock, cell, decision or lever design moved.

- **`restores` on every satisfying affordance** (kettles, flask, urn 60; trays 70, at least 100 minus the lowest `urgentAt`
  served), because the engine default is 0 (`npc-needs.js:4051-4053`). Added to the field list (§14), to §3.2, to a
  recomputed §2 rate table with a worked hand check, to a static check (§16.1 item 11) and to P1.
- **Trigger ordering reworded:** triggers listen from `game_loaded`; T1's NPCs register later because no start, resume or
  respawn room is a T1 room; the static check for that is in §16.1 item 6 (§6.2, §20).
- **A reload mid-trip** leaves `lodge_away_ded_l_treasurer` stale until his next return: accepted, P6 reworded (§6.3, §16.3).
- **The caught bark** is held while the owner's screen is open and plays as the player closes it (§6.1, P2).
- **L1** has an explicit 120 s cooldown; the tea-nudge reset sits in the conversation's entry knot (§7, §16.1 item 10).
- **The ledger** is `readable: true` with `text` and no `readDisplay` (§3.2, §16.1 item 11).
- **The five staff stay out of `social.people`**; W1's note says "names and forum names", matching the screen's text (§6.3).
- **Sync budget** counts the `lodge_out_*` sync requests and the five inks' own globals (§13).
- **Perf gate** adds the p99, the worst frame that contained a needs tick, and an attribution step that reads NPC behaviour
  separately (§16.3 P0).
- **The change list moved out of the plan** (this file); the status line is neutral.
- **PQ rev 5.1 clue-words check** run by hand on T1's texts: no hit (§18); the request that PQ reserve `t_lodge_27` to `_30`
  and the three away-trio ids stands. A suggested Menon line for PQ-T is noted in §18.
- The sim is `sim_t1r4.rb` (note text for W1 changed only); T1 still decides nobody, DL-Q3 15 of 15, DL-Q4R 5 of 5, DL-Q5 5 of 5.

## Rev 3 (from rev 2, `138c611a2b`)

- **Leaving barks are local.** Each carries a distance term (`data.playerDistance <= 448`, about 14 tiles) and an "owner
  still away" term, so it is a bubble in the room, a toast close by, nothing further off, and a bark held behind a
  conversation is dropped if the owner is back by the time it would show.
- **The clerk's two levers are separate.** L1 is its own honest ink choice backed by a global the mapping clears after use; a
  plain conversation sends her nowhere. L2 (the errand) is measured on its own.
- **The kitchen pair meets.** A desk worker starting at the trays lowers the caterer's restock need, so she joins (one way
  only); a new lever, L5 (wait in the kitchen), sends the treasurer to the trays. P1's 10-minute check is shown to pass.
- **Every window shows something.** Each window, and the ops step, grants one neutral note (no `deduction` key) through the
  plain grant path, so the player sees a "Noted" toast. W3 gained its own trigger, `t_lodge_30`.
- **Smaller fixes:** the treasurer's away trio is named and `once: false`; his food trip has a bark; the booking server's "Key
  loans" section is "AV hire sign-outs"; the ledger names D. Oduya and reads "Members' forum costs"; the IT volunteer's name
  is a placeholder in every string; voices (Yasmin keeps her course voice, Ama gets a fresh one); the printout slot reads in
  game; L2's lead time is shortened and measured; the perf gate has a fixed spot, a noise check and a needs-tick timing; the
  sync budget counts trigger fired-keys and the new globals; the archive key's ink gate follows PQ rev 5
  (`lodge_archive_signed`); the sim reads `lib/` and the erb from the pinned commit and shows the notes decide nothing; cites
  re-pinned to fc2be05939.
- Lodge T1 plan rev 4.1: final minors. P0 perf gate adds a p99 stability check (10%), a 1.5x worst-tick-frame threshold and says thresholds apply to the median of three runs; L1's tea choice gets a neutral reply during the 120 s cooldown (`lodge_clerk_tea_cool`, ink-gated, P2 check, 28 keys); L2 lead time corrected to about 2 to 3.5 s; "three staff" in the sync-rate sentence; owner-return barks play when an open screen closes.
