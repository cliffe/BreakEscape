# C4 delta review (adversarial) — deduction board plan, C3 fixes

Scope: `git diff f13478a4a HEAD -- deduction/` against C3_DELTA.md findings, checked against engine code.
Reviewer: adversarial delta review, round C4 (2026-12-02). Read-only except this file.

## Findings

Plan line numbers are `DEDUCTION_IMPLEMENTATION_PLAN.md` at HEAD (c791b51d4). Code paths are under `app/`,
`lib/` and `public/break_escape/js/`.

### C4-1 (major). Flag-reward earns run `onEarn`, but neither answer that carries them returns the server's writes

- Plan: §5.14 "Earning a cell" l.2816-2841 (every earn through `earn_cells!`, which from S2 runs `onEarn`;
  "the globals come back in the answer's `serverGlobals`"); P10-S2 row l.5617 tests `onEarn` "on each earn
  path (... a flag reward ...)" and "its global survives a browser sync", but adds server writes only to the
  add and `feed_post` answers.
- Code: a flag reward earns in `process_flag_rewards` (games_controller.rb:4458-4509: `grant_fact` at :4482,
  and `give_item` through `process_item_reward` :4512-4530, `add_inventory_item!(item, fact_source: true)`,
  which stamps). Its two callers are `POST /flags` (`submit_flag`, :2556) and a flag lock's `POST /unlock`
  object answer (:1399). Neither calls `add_server_writes_to_answer!` (only the door answer does, :1354).
  `server_write_record` is per request (game.rb:217-218), so no later sync answer carries the write either. The
  flag station's own fetch (flag-station-minigame.js:844) never calls `applyServerWrites`.
- Effect: an `onEarn` on a cell awarded by a flag (a VM-flag clue, the natural SAFETYNET case) writes its
  global on the server, and the browser does not learn it until a reload. A mapping on that global (HaX's
  call) never fires in play. The S2 test checks only the stored value, so it passes.
- Fix: S2 adds the case-only `add_server_writes_to_answer!` to the `submit_flag` answer and to the `/unlock`
  object answer (the client already applies the latter, api-client.js:129-131), and U1's hunk makes the flag
  station hand a case answer to `stateSync.applyServerWrites` (clientTs at dispatch). Or DL14 forbids
  `onEarn` on a cell whose only server earn is a flag reward. Add both answers to S2's test.

**Outcome (fixed).** P10-S2 owns the server side: the case-only `add_server_writes_to_answer!` on the `submit_flag` answer (games_controller.rb:2586) and the `/unlock` object answer (:1418), beside the add and `feed_post` ones; §5.14 Files, the earn paragraph, the S2 row, §10.3 and the `onEarn` test list name both (non-case answers byte-identical, tested against the base hash). P10-U1 owns the browser: a `flag-station-minigame.js` hunk (after the fetch at :844) hands a case answer carrying server writes to `stateSync.applyServerWrites` with a dispatch `clientTs`; the `/unlock` answer already reaches it (api-client.js:129-131). §10.3 gains the flag-station row; §11.3 has the test.

### C4-2 (minor). The inventory echo is withheld only in the bootstrap; the network routes echo the same stored copies

- Plan: §4.1 l.1022-1024 and T10 l.1623-1626 withhold the bootstrap's `playerInventory` only.
- Code: `client_inventory` (game.rb:1938-1946) is "one filter for every inventory echo" (games_controller.rb:3275-3276):
  the network routes answer `{ inventory: client_inventory }` or `added` items through `item_for_answer`
  (network_access.rb:228, :239-244, used by plant, unplug, join, implant, :270-580). Both copy the stored item,
  which keeps `revealsFacts` (by design, for the stamp). A declared grant's item (C3-12) or a faded cell's item
  then ships its unearned cell id in any case scenario with networks. `process_item_reward` (:4526) also returns
  the station's raw `item` (its nested `contents` unfiltered), though that cell is earned at that moment.
- Fix: withhold inside `Game#client_inventory` and `item_for_answer` (both run `filter_inventory_for_client!`,
  game.rb:814, :1943), which covers the bootstrap echo too; name them in P10-S1's game.rb scope and add one
  network answer to `deduction_room_data_test.rb`.

**Outcome (fixed).** `withhold_case_ties!` runs inside `Game#client_inventory` (game.rb:1938-1946) and `Game#item_for_answer` (:809-817), which covers the bootstrap echo (:509-510 reads it) and the network routes; the flag-reward `give_item` answer's raw item (:4526) is withheld on a copy in a case only. §4.1, §5.14 Files, the S1 row, §10.3 and the room-data test (a `join`/plant answer and the reward's nested contents, non-case unchanged) updated.

### C4-3 (major). DL32(f)'s new name check fires on the clean fixtures A and D

- Plan: DL32(f) l.4207 (the warning "when the item's `name` holds a word of that cell's clue label (split as in
  (a))"); DL32 is "an error in the four fixtures". §11.5 l.6489-6493: "Quiet: clean A (every guest a 'Key')",
  and the type mutation "gives the error and not the warning".
- Facts: A's `brass_key` label is "brass key" (l.4475); Okafor's held item is `name` "Key" (l.4537), as §3.9
  prescribes (l.650: "Key", not "Brass key"). D's Volkov holds a "Key" for his brass cell (l.5233). (a)'s split
  drops slot ids, suspect-id parts, numbers and short words; "key" survives, and "Key" holds it.
- Effect: the warning fires on clean A and clean D (an error there), and the type mutation gives both checks, not
  the error alone. Before C3 the name test was ANDed with the type test, which hid this. P10-C2a cannot make
  §11.5 pass as written, and K-A/K-D would fail their lint.
- Fix: the name check fires only on a clue-label word that is not in the name of every comparable item (the
  same-`type` items the other suspects with a cell in that slot hold), i.e. the name differs from the
  comparable items' names in a clue word ("Brass key" among "Key"s fires; "Key" among "Key"s is quiet).
  Or drop words of the item's own `type`. Restate the §11.5 expectations to match.

**Outcome (fixed).** The warning is checked only when the `type` error passes, and fires on a clue-label word missing from the name of a comparable item (same `type`, held by another suspect with a cell in that slot): "Brass key" among "Key"s fires on `brass`; "Key" among "Key"s is quiet. Clean A and clean D (every passenger with a carry cell holds a "Key", plan §9.4 `d_volkov_carry_1`) are quiet; the type mutation gives the error alone. DL32 row and §11.5 restated.

### C4-4 (major). A released contact closes HaX's code gate in ink, but the sim counts them as out of the way

- Plan: §9.3 l.4898-4906 (gate: `c_keycard_revoked and (c_waiting_<s> or c_out_<s> or ded_c_<s>_wary)` per
  contact); release l.5018-5036 sets `c_waiting_<s>` false and `c_released_<s>` true and the contact stays
  removed; the 500-combination claim l.4983-4990 ("0 strand").
- Sim: `haxGate` (sim/fixtures.js, C block) passes a contact when `!present(m, s)`, and `present` is false for
  every gone contact (fixtures.js:37), released included. The ink gate has no release term.
- Effect: one wrong call (Ahmed KO'd, keycard revoked) plus Baptiste sent to wait and released: nobody is in
  the lounge to open the bedroom, and HaX's gate is false (Baptiste is not waiting, not KO'd, not wary). No bag,
  no office code, so the office and the garage are shut and Novak is undecided. The same with the roles swapped.
  The sim reports 0 because it models the gate as "not present". Pre-existing in shape (the C2 gate had no release
  term either), but C3 rewrote the gate and the claim without catching it.
- Sim check (a scratch copy of `deduction/sim/`, `haxGate` changed to treat a released contact as the ink does,
  `!present && !released`): `node run.js C` reports 40 of 500 combinations leaving an unjudged suspect
  undecidable, every one `ko:ahmed release:baptiste ...` (Novak and/or Baptiste). The committed sim reports 0.
- Fix: add `or c_released_<s>` to each contact's term (or gate on "not in the lounge"), and make the sim's
  `haxGate` read the same three-or-four globals the ink reads rather than `present`, so a divergence shows. Add
  a release case to the `deduction-c-wary` bridge or the C-wrong replay.

**Outcome (fixed).** Ink gate is now `c_keycard_revoked and (c_waiting_<s> or c_out_<s> or c_released_<s> or ded_c_<s>_wary)` per contact (§9.3). `sim/fixtures.js` `haxGate` reads the same four terms from the verdict mode (new `waiting` set; `released`, `ko`, wary), never `present`; `HAX_NO_RELEASE=1` drops the release term. `PATH=/home/deploy/.local/node-v22.11.0-linux-x64/bin:$PATH node run.js C`: 0 of 500 strand; with `HAX_NO_RELEASE=1` 40 (all `ko:ahmed release:baptiste ...`, as found); `HAX_NO_WARY=1` 40; both 120. `sim/extra.js`: the "Ahmed released, Baptiste KO" replay was missing its `released` set (it now passes) and a mirrored "KO Ahmed, Baptiste released" replay is added. New bridge `deduction-c-release` (JOBS and K-C row updated, four bridge files).

### C4-5 (minor). The feed path's fade check is bypassed by the on-read union

- Plan: §5.14 l.2814-2823: every earn goes through `earn_cells!`, with the fade check; `reveal_feed_post!` calls it.
- Code: `earned_fact_ids` already unions `served_feed_fact_ids` on read (earned_facts.rb:20-23, :136-152), and
  `reveal_feed_post!` answers the post's fact entry through `feed_answer` whatever `earn_cells!` decided
  (social_feed.rb:105). A post served after its cell faded is skipped by `earn_cells!` but still counts as earned
  in the bootstrap and arrives in the answer, so `earned` and `earned_fact_ids` disagree.
- Fix: in a case, drop cell ids from `served_feed_fact_ids`' contribution (they come from `earned` instead), and
  have the feed answer omit a cell's entry that `earn_cells!` refused. Or DL7 forbids a feed post as the route
  of a fadable cell. Same question for `stamp_earned_facts!`: say that cell ids are diverted to `earn_cells!`, not
  also pushed onto `earnedFacts` (which `earned_fact_ids` reads with no fade check).

**Outcome (fixed).** `earned` is the only store of a cell: `stamp_earned_facts!` diverts cell ids to `earn_cells!` and not onto `earnedFacts`; in a case `earned_fact_ids` drops cell ids from `served_feed_fact_ids`' contribution; `reveal_feed_post!` leaves out a cell's `fact` entry that `earn_cells!` did not earn. Non-case unchanged. §5.14, Files, S1 row, §10.3 and the cells test updated.

### C4-6 (minor). `flagRewards` sits between the rewrite and DL30's new clause

- Plan: §4.1 l.1044-1066 rewrites cell grants "anywhere in what ships (every action list ...)"; DL30 l.4205
  makes a cell grant "in any shipped action list other than" `triggerOnInteract`, `triggers` or a timer an error,
  yet lists a `flagRewards` `grant_fact` as a server earn.
- Code: a station's `flagRewards` ships on the client copy (flag-station-minigame.js:68-71; the descriptors
  share the action format, apply-actions.js:158), so a cell id there ties a station (often a suspect's machine)
  to a cell before the flag.
- Fix: name `flagRewards` explicitly: its cell `grant_fact`s are stripped or rewritten in what ships (the server
  processes its stored copy, and the client applies the answer's results, api-client.js:133-140), and DL30's
  new clause exempts it.

**Outcome (fixed).** §4.1 names `flagRewards`: in what ships its cell `grant_fact` is removed and a `grant_facts` loses its cell ids (the client reads its copy only for the launch marker, flag-station-minigame.js:508; the server runs the stored copy). DL30's shipped-list clause exempts it. Room-data test bullet added.

### C4-7 (minor). U1's `api-client.js` hunk has no test, and the invariant 6 spy skips one inventory path

- Plan: U1 row l.5619 and §10.3 l.5744 add the `feedPost` server-writes call; §11.3's new bullets (l.6091-6105)
  cover `claimRoute` and `inventory.js` only. The non-case spy (l.6100-6105) records "a key, a note and a general
  item", while the case half names four paths (the reward-note branch, inventory.js:989, as well).
- Code: `feedPost` (api-client.js:183-185) is the path `social-feed.js:366` uses. The `/unlock` pattern it copies
  takes `clientTs` at dispatch (api-client.js:107), which calls `stateSync.nextClientTs()` and bumps
  `lastClientTs` (state-sync.js:817-820) on every call; harmless, but a non-case call then differs.
- Fix: one §11.3 bullet in `social-deduction-runtime.test.mjs`: a case `feedPost` answer with `serverGlobals`
  reaches the stubbed `applyServerWrites` once with its dispatch `clientTs`, and a non-case answer makes no call
  (and, if wanted, `nextClientTs` is taken only when the runtime is installed). Add the reward-note branch to the
  spy recording.

**Outcome (fixed).** §11.3 gains a bullet for the `api-client.js` and `flag-station-minigame.js` hunks (case answer reaches `applyServerWrites` once with its dispatch `clientTs`; no runtime, no call and no `nextClientTs`); the non-case spy recording adds the reward note. The `clientTs` is taken only while the runtime is installed (§5.14, U1 row).

### C4-8 (minor). `ded_pr:<via>:<id>:<n>` is rebuilt by parsing the key

- Plan: §4.5 l.1294 (value `true`, "the key holds the whole claim"); §5.5 l.2163-2166 rebuild on `game_loaded`.
- Nothing stops an object, trigger or timer id from holding `:` (ids are free strings), and then the key splits
  wrongly and the retry claims the wrong source. `ded_pf:<fact>` keeps its claim in the value.
- Fix: store `{ via, id, n }` as the value (as `ded_pf` does) and read it from there, or split on the first and
  last `:` only.

**Outcome (fixed).** `ded_pr:<via>:<id>:<n>` stores `{ via, id, n }`; the `game_loaded` rebuild reads every entry from its value, never its key (§4.5, §5.5); `grantFact`'s `timer:`/`trigger:` source splits on the first `:`; §11.3 adds a colon-id case.

### Checked and sound (no finding)

- **Container withholding (C3-1).** `filter_container_contents` (games_controller.rb:3723-3757) has exactly the
  five callers the plan names (:680, :686, :702, :1377, :3652). Placing the call after the recursive filter and
  before the held-item `reject` is safe: `ItemIdentity.same_item?` (lib/break_escape/item_identity.rb) matches on
  type, id, `opens_lock` and name, never `revealsFacts`. `canonical_inventory_item` still bypasses it. The bootstrap
  echo is :509-510 as cited. Other item paths: KO drops and NPC gifts reach the browser only through room data
  (covered); `dispense` builds its own items; the network echoes and the flag-reward item are C4-2.
- **Numbering (C3-3).** `scenario_data` is snapshotted at game creation (item_identity.rb:12-14 comment), and
  `new_session` makes a new game with fresh globals, so `cell_grants` over the stored scenario is stable across
  reloads and scenario edits, and the rewrite and the claim read the same source. `confirm_action` passes the
  caller's options to `onConfirm` (apply-actions.js:596), so a nested grant claims with its source. The three
  claimable callers pass the options the claim table expects (interactions.js:1172, :1193, :1204;
  scenario-timer-dispatcher.js:282, :336).
- **`ded_pr` (C3-2).** Consistent in §4.5, the queue rule (l.2158-2166), the offline bullet (l.2407-2411), DL13,
  the U1 row, §10's state list and §11.3 (order pf, pr, pv, pc; a close waits; refusal clears). Only C4-8.
- **S1/S2 split (C3-4).** §5.14 Files (l.2720-2750), the S1/S2 rows and §10.3 (l.5730-5745) agree on every file
  and owner; S2 depends on S1, S3 on S2; U1 uses S1's stub only. `feed_post`, `inventory`, `unlock` and
  `submit_flag` are all on `with_game_lock` (games_controller.rb:116-118). `reveal_feed_post!`'s `save!`
  (social_feed.rb:99) follows the post selection, so the earn can sit before it. The flag-reward stamp is :4482 as
  cited.
- **U1 `api-client.js` (C3-4).** Conditioned on the answer carrying server writes, which a non-case `feed_post`
  answer never does once S2 gates the call on a case, so non-case behaviour is unchanged (apart from C4-7's
  timestamp note).
- **DL32(f) split (C3-5).** Two checks, as asked; the error half is right. The name half is C4-3.
- **C's wary gate (C3-6): fair, not an exploit.** It needs a wrong call first (`c_keycard_revoked`). Pressing the
  last contact into wariness costs at least the influence the honest 15-point ask costs, turns that contact's
  remaining clue topics vague, and still loses Baptiste's field kit in the bedroom. It saves nothing over the
  ask, and refusing a wary player the code would force a second verdict. The committed sim confirms 0 strands
  with the term and 40 without (HAX_NO_WARY=1), as stated; the release hole is C4-4.
- **C3-8, C3-12 to C3-15.** The already-held branch is :1466-1474 (cited :1466-1470); `npc_defeated?` exists
  (game.rb:2179) and the drop path records the KO first (game.rb:1124-1135). HaX's hub, DL27's status-row rule and
  D's sentence are fixed as stated.
- **§11.3 / §11.5 / §11.9 packets.** The P10-E route-form bullet is in E's file, the `claimRoute` and `inventory.js`
  bullets in U1's, `onEarn` in S2's `deduction_case_test.rb`, the route-claim numbering in S1's
  `deduction_fact_test.rb` and B's `deduction_route_rooms_test.rb`; DL numbers unchanged, no reuse; new JOBS entry
  `deduction-c-wary` names the right fixture.

## Verdict

**Not ready; one more small fix round, then a quick delta check.** No blocker. The C3 fixes are in place and
mostly sound against the code. Three majors: flag-reward earns run `onEarn` but neither answer returns the
writes (C4-1); the split DL32(f) name check fires on the clean fixtures it is meant to pass (C4-3); and a
released contact closes HaX's gate in ink while the sim counts it open, so C still strands 40 of 500 (C4-4).

Counts: **0 blockers, 3 majors (C4-1, C4-3, C4-4), 5 minors (C4-2, C4-5, C4-6, C4-7, C4-8).**
