# C3 delta review: round C2 fixes to DEDUCTION_IMPLEMENTATION_PLAN.md

Reviewer: adversarial delta review, round C3 (2026-12-02). Scope: `git diff 1ea99aa7e HEAD` of the plan, checked against C2_ENGINE.md / C2_DESIGN.md outcome lines and the engine code.

## Findings

Plan line numbers are `DEDUCTION_IMPLEMENTATION_PLAN.md` at a0d5d4611. Code paths are under
`app/`, `lib/` and `public/break_escape/js/`.

### Checked and sound (no finding)

- **Pickup earning from the stored copy.** The add stores `canonical_inventory_item` (games_controller.rb:3811-3829),
  which runs only `filter_requires_and_contents_recursive`, so `revealsFacts` survives and
  `stamp_item_facts!` (earned_facts.rb:104-115) reads it. A KO drop is stored from the scenario's own
  held item, not the client hash (game.rb:1160-1162), so a drop that the browser saw with no
  `revealsFacts` still earns on pickup. `find_npc_held_item` matches on id, then name (game.rb:2511-2536),
  not on `revealsFacts`, so the stripped client copy still matches.
- **Where `filtered_room_data` is called.** GET /room (games_controller.rb:620), the door answer (:3311),
  `npc_workaround` (:1326); the cross-room KO injection (game.rb:3085-3112) and `objects_added` (game.rb:3156-3161) run before the
  end of the method, so a call placed last covers them. It returns at once without `social.deduction`, so
  room answers stay byte-identical.
- **`add_server_writes_to_answer!`** (game.rb:256-268) and `applyServerWrites` (state-sync.js:371-400) go
  through `writeGlobal`, so `a_key_sighted` from `onEarn` raises `global_variable_changed` and HaX's mapping
  fires.
- **Ink `npcId`** (§5.3 row l.1902, method list l.2077): matches `grantFact(id, { npcId, source })`
  (social-intel.js:195). Fixed.
- **Split escalation tokens** `e:<n>:v` / `e:<n>:c` are consistent across §4.5 l.1265, §5.5 l.2159,
  record l.2734, verdict l.2803 and Finish l.2847. Fixed.
- **DL32(c)** reads every suspect, with the two-of-three case in §11.5. Fixed.
- **Sync guard** (l.2686-2699) follows `server_credit_global_names` exactly (game.rb:362-377, `has_attribute?`). Fixed.
- **`skippedTasks`.** `skip_task!`'s "Already" branch sits before the guard (game.rb:6003), as cited. Fixed.
- **`closingLine`** is out of Kept (l.983-985), in Removed (l.990-991) and in `deductionReveal`
  (l.1004), and T10 and §6.7 follow. Fixed.
- **DL6 for KO drops** (l.3966, l.3979-3981, DL6 row). Fixed.
- **P10-CB.** `compileTimelineDefinition` (command-board-timeline.js:255-266) refuses a definition with no `text`
  today, and `entryText` already takes a function (:285-287), so the hunk is as small as stated. Fixed.

### C3-1 (major). Container contents leave by four paths. The plan hooks only "the `GET /container` answer"

- Plan: §4.1 "Room and NPC data in a case" l.1016-1017 ("on the `GET /container` answer"), P10-S1 row
  l.5529, T10 l.1626 and §11.9 "Room data" l.6591-6597, which scan GET /room, the door answer and GET /container only.
- Code: `filter_container_contents` (games_controller.rb:3723-3748) builds every container answer:
  GET /container's scenario branch (:702-709), its two scoped branches (:680, :686), the sign-in
  desktop (:3652), and **the object-unlock answer of `POST /unlock`** (:1374-1378), which returns a
  locked container's contents as soon as it opens. That last path is the usual one for a lockpicked drawer or
  briefcase (C's bag drawer, D's briefcase `t_d_briefcase`), and its `contents` keep every `revealsFacts`
  id and every cell grant.
- Fix: call `withhold_case_ties!` inside `filter_container_contents`, on each item copy after the
  recursive filter. `canonical_inventory_item` does not use that method (it calls the game's filter
  directly, :3827), so the stored copy still keeps `revealsFacts`. Add the unlock answer and the sign-in desktop to T10's
  room scan and to `deduction_room_data_test.rb`.

**Outcome (round C3 fixes):** Fixed as suggested. `withhold_case_ties!` runs inside `filter_container_contents` after the recursive filter; its five callers (:680, :686, :702, :1377, :3652) are all the container answers, listed in §4.1. The bootstrap's `playerInventory` echo is withheld too. T10, §11.9 Room data and the P10-S1 row name every path, with non-case goldens for each.

### C3-2 (major). A route claim has no pending entry and no place in the queue, so a reload or a network drop loses the cell for good

- Plan: `ded_pf:<fact>` (§4.5 l.1264) is keyed by a fact id. The route form has none (§4.1 l.1031-1035,
  `claimRoute` l.2067-2068, claim table l.2399). The ordered queue holds a close back only while a
  `ded_pv` or `ded_pf` remains (P10-U1 row l.5532). The offline bullet (§5.5 l.2370-2375) retries
  `ded_pf` entries on `game_loaded`.
- Effect: the actions that now send route claims are the ones that run once: a `once` trigger (its
  `trig_fired:<id>` is already written), a timer, or an object's `triggerOnInteract`. If the claim is lost (tab closed, 5xx,
  offline), nothing sends it again. A's key sighting (`a_camera`) is lost that way unless the monitor is
  used again. A close can also overtake an unanswered route claim.
- Fix: a `ded_pr:<via>:<id>` entry (`true`), written before the request and cleared on any HTTP answer
  except a network failure, a 5xx or the format conflict. It joins the queue rule that holds a close back and the
  `game_loaded` retry. Add it to §4.5's table and to DL13's undeclared-runtime list.

**Outcome (round C3 fixes):** Fixed. `ded_pr:<via>:<id>:<n>` (§4.5), written at enqueue, cleared on any HTTP answer except network failure, 5xx or format conflict; holds a close back; rebuilt on `game_loaded` after `ded_pf`, before `ded_pv`. Added to DL13's list, the offline bullet, U1's row and §11.3.

### C3-3 (major). A route claim earns every cell that declares the source, not the cells the action that ran names

- Plan: §5.14 "Earning a cell" l.2742-2745: with no `fact`, "the server takes every cell whose declared
  `routes` hold `{ via, id }`". §4.1 l.1029-1033 rewrites each cell grant on its own. A source can hold
  several grants, each under its own `condition`, or inside a `confirm_action`'s `onConfirm`, or a
  `grant_facts` that lists some of a source's cells. Each rewritten action still posts the same `{ via, id }`.
- Effect: the first grant to run on a source earns all of that source's cells. A conditioned second clue on
  the same object (a desk that gives one clue before a code and another after) is given early. The answer
  then carries the cell entries, so the board, the nudge and `deduction_decidable_<s>` move ahead of the
  author's gate. DL18 checks that the source grants the fact somewhere, not under which condition.
- Fix: the rewrite numbers each cell grant within its source (`"route": <n>`). The claim sends
  `{ via, id, n }`, and the server earns only the cells that action `n` names in its own stored copy, so
  the action's `condition` keeps its effect.
  Or, more cheaply, a DL error when one source holds cell grants under different conditions or containers,
  plus a §11.9 case.

**Outcome (round C3 fixes):** Fixed with the precise key. The rewrite numbers a source's cell grants (`"route": <n>`, document order, nested `onConfirm` in place) through one P10-B function `DeductionRoutes.cell_grants`, shared by the rewrite, the claim and DL30; the claim sends `{ via, id, n }` and earns only grant n's cells. §11.9 and P10-B's test pin it.

### C3-4 (major). P10-S1's file scope does not cover the code it now owns, and `onEarn` runs through machinery that S2 and S3 build later

- Plan: the P10-S1 row l.5529 gives S1 `withhold_case_ties!` at the end of `filtered_room_data`, the
  container hook, the route claim, "`onEarn` run on every earn path", and `add_server_writes_to_answer!` on
  the inventory add. Its Files column, the §5.14 "Files" list (l.2681-2686) and the file table
  (l.5644-5646) still say: `game.rb` "the bootstrap step only" (but `filtered_room_data` is game.rb:3004);
  `games_controller.rb` "its action and the bootstrap keys" (but the hooks are in the inventory `add`
  action :1500-1508, the flag-reward paths and `filter_container_contents`); `earned_facts.rb` "the union" (but `onEarn`
  must hook `stamp_earned_facts!`, earned_facts.rb:28-41, which both the item stamp and the flag rewards
  call). The feed-post earn is computed on read (`served_feed_fact_ids`, earned_facts.rb:136-152), so it
  has no point where an `onEarn` hook could run, and no packet owns the `feed_post` action.
- Order: `onEarn` runs "through the split" (l.2769-2771). The split and its runner are P10-S2's and
  P10-S3's (rows l.5530-5531). `a_key_sighted` is protected from a browser sync only by the
  `serverDeductionGlobals` memo ("every `set_global` target in a deduction action list", l.2879-2883),
  which is P10-S2's. Built in row order, S1 must either build a runner and memo of its own or ship `onEarn`
  untested.
- Fix: move `onEarn` (all earn paths) and the inventory answer's server writes to P10-S2, and leave S1
  only with the earn points. Widen the three file scopes to name `filtered_room_data`,
  `filter_container_contents`, the `add` action and `stamp_earned_facts!`. For the feed, either the
  `feed_post` action runs `onEarn` when it serves a post that carries a cell (named in the file table), or
  DL14 forbids `onEarn` on a cell whose only server earn is a feed post.

**Outcome (round C3 fixes):** Fixed. S1 keeps the earn points, all through one `earn_cells!` (`stamp_earned_facts!`, `reveal_feed_post!` before its `save!`, the claim); S2 adds `onEarn` inside it and the server writes on the add and `feed_post` answers; U1 owns a small `api-client.js` hunk for the feed answer. §5.14 Files, both rows and §10.3 name `filtered_room_data`, `filter_container_contents`, the add action, `stamp_earned_facts!` and `social_feed.rb`. The onEarn tests move to S2's file.

### C3-5 (major). DL32(f)'s comparable-items error is quiet on the case the rule exists for

- Plan: §3.9 "Comparable items" l.646-650: every suspect who could carry a clue of a slot carries a
  comparable item. DL32(f) l.4140 makes it an error only when the held item's `name` holds a clue word
  **and** another suspect with a cell in that slot holds no item of the same `type`. The §11.5 mutation
  (l.6372-6374) breaks both at once.
- Effect: the actual leak, where only Okafor holds a `key` even if it is named "Key", passes the lint, and A
  and D could regress unseen. The room data already says "the only guest holding a key", so the name was
  never the main part of the tie.
- Fix: two separate checks. Error: a suspect with a cell in that slot holds no item of the same `type`
  (unless the cell is an opening fact). Warning or error: the name holds a clue word. Give §11.5 one
  mutation for each check.

**Outcome (round C3 fixes):** Fixed. DL32(f)'s comparable-items rule is two checks: error on a missing item of the same `type` (unless an opening fact), warning on a clue word in the name; §11.5 has one mutation for each.

### C3-6 (major). C's charged bedroom ask can leave a wrong call with no way forward except a second verdict, and the simulation does not model it

- Plan: §9.3 l.4818-4834. After a wrong call the bedroom opens only through a contact's charged ask, and a
  wary contact can refuse. HaX's office code is gated on both contacts being waiting or KO'd
  (`c_waiting_*` or `c_out_*`). The after-a-wrong-call view (l.4892-4895) and the 125-combination simulation
  (l.4904-4908) vary only none, KO, sent and released. Wariness is not one of the variables.
- Effect: suppose the one contact left in the lounge is already wary. They refuse the door. HaX's code is
  not offered, because that contact is neither waiting nor KO'd. The bag (and the office code in it) is
  behind the bedroom. The only ways on are to send that contact to wait (an `act` verdict) or knock them
  out (a `ko` verdict), and either may be a second wrong call that the player is forced into. That is not
  fair, for a game meant to be "fun, not hard". DL6 and the simulation report it as passing. The fixture
  claim "a wrong call never strands the office" (l.4829) is false in this state.
- Fix: gate HaX's code on each contact being waiting, KO'd **or wary** (`ded_c_<s>_wary`), or let the
  door ask ignore wariness while keeping its influence cost. Add wariness (wary or not, per contact) to the
  `deduction/sim/` combinations and to the after-a-wrong-call view. The cost as designed (the keycard plus
  15 influence) is felt and is fair once this hole is closed.

**Outcome (round C3 fixes):** Fixed. HaX's gate adds `ded_c_<s>_wary` per contact (both contacts carry the witness block). The sim models wariness (500 combinations, the door ask a charged atom); without the wary term 40 strand, with it 0. The travel log, Novak's bag and the badge clone are all in `c_office`, so the office is needed to decide Ahmed and Novak. New bridge `deduction-c-wary`.

### C3-7 (major). The new client paths have no tests named against their packets

- Plan: §11.3 (l.5863-6123) has no case for P10-E's route form (`grant_fact` / `grant_facts` with
  `route: true` calling `claimRoute`, the no-runtime log-and-skip, `grant_facts` still granting its
  non-cell ids). It has none for P10-U1's `claimRoute` (a post with no `fact`, granting each entry of the
  answer, a refused answer). It has none for the `inventory.js` hunk (the facts-map ids granted; a case's
  answer sent to `applyServerWrites`; a scenario without a case making the same `applyActions` calls as
  before). The last of these is the live-code side of invariant 6. Only the Rails half (§11.9 l.6584-6597) is pinned.
- Fix: three §11.3 bullets, in `social-apply-actions-deduction.test.mjs` (P10-E) and
  `social-deduction-runtime.test.mjs` (P10-U1). The non-case inventory case compares the `applyActions`
  call list against a spy recording taken before the change.

**Outcome (round C3 fixes):** Fixed. §11.3 gains the P10-E route-form bullet, the U1 `claimRoute` bullet and the `inventory.js` bullet, whose non-case half compares the call list with a spy recording saved at U1's base hash (invariant 6, live code).

### C3-8 (minor). The add's "already held" branch reads the client's item, which no longer carries `revealsFacts`

- Code: games_controller.rb:1466-1470 answers `facts` from `stored_item_fact_ids(item.to_unsafe_h)`, the
  client's hash. Plan l.1022-1027 says "earning is unchanged" and cites only :1504-1508.
- Effect: a pickup whose first answer was lost (network error, inventory.js:903-910) is tried again. The
  server already holds the item, takes this branch, and answers no `facts`. The cell is earned on the
  server, but the browser never grants it or writes `se_intel_<cell>` until a reload (and only if the
  bootstrap grants earned cells it lacks).
- Fix: in a case, read the ids from the matching stored inventory copy; P10-S1 owns that line.

**Outcome (round C3 fixes):** Fixed. In a case the already-held branch reads ids from the stored copy (§4.1, P10-S1); §11.9 tests a retried add.

### C3-9 (minor). The rewrite list and the claim table do not match the sources that run shipped actions

- `eventMappings` grants are rewritten to the route form (l.1031), but `npc-manager.js:2025` runs them with
  `source: 'event_mapping'` and no NPC id. The claim table (l.2392-2401) has no row for that source, so the
  route form posts no usable `{ via, id }`. In the other direction, shipped actions outside the four
  listed places keep their cell ids: `onInteract.actions` (interactions.js:2283), a warning's
  `onProceed`/`onDecline` (:810, :815), the ESD `completionActions` (esd-pushbutton-minigame.js:264-273)
  and a wearable's `onWear`/`onRemove` (wearables.js:253-258). T10's scan (any `grant_fact` naming a cell) would
  fail on them while the rewrite leaves them as they are.
- Fix: rewrite every cell grant anywhere in the payload. Make a cell grant in a source with no claim row
  a DL30 error. `claimRoute` with no `via` logs and does not post.

**Outcome (round C3 fixes):** Fixed. Every cell grant in what ships is rewritten; only `triggerOnInteract`, `triggers` and timers can claim; a cell grant elsewhere is a DL30 error and `claimRoute` logs and posts nothing for options with no row.

### C3-10 (minor). The mapping from options to a claim would live in two packets

- P10-E calls `claimRoute` "with the claim the caller's options give" (row l.5519), while the
  options-to-`{ via, id }` table is P10-U1's `grantFact` (l.2392-2401). E would copy U1's table, and the
  two copies can drift (the C2E-7 mail row is an example).
- Fix: `claimRoute(options)` takes the caller's options and uses U1's single mapping.

**Outcome (round C3 fixes):** Fixed. P10-E calls `claimRoute(options, n)` with the options unread; the mapping stays in U1's one table.

### C3-11 (minor). P10-U1's `inventory.js` scope understates the hunk

- The file table (l.5655) says "the `grantRevealedFacts` hunk and its add-answer call only". But `result`
  is a `const` inside the server branch's `try` (inventory.js:887-901), and `grantRevealedFacts` is called
  from four places (keys :968, notes :989, the general path :1143, and the reward-note branch through
  :989). Passing the `facts` map means moving `result` up to the add function's scope and changing every
  one of those calls. Name that in the scope, so a strict builder does not stop short or overreach.

**Outcome (round C3 fixes):** Fixed. U1's scope names moving `result` to the add function's scope and every call site (:968, :989, :1143).

### C3-12 (minor). Declared-grant items keep unearned `revealsFacts` in the stored inventory and never earn

- games_controller.rb:1500-1502: a declared grant (a timer's `give_item`, a `triggerOnInteract` reward) is
  added with `fact_source: false`, so no stamp runs. Its stored copy keeps `revealsFacts`, and that
  inventory ships in the bootstrap for reload recovery (games_controller.rb ~464). DL30 (l.4138) counts
  "an item's `revealsFacts`" as a server earn without excluding declared grants.
- Fix: DL30 does not count a declared grant's `revealsFacts` as an earn route. `withhold_case_ties!` also
  runs over the bootstrap's inventory echo.

**Outcome (round C3 fixes):** Fixed. DL30 does not count a declared grant's `revealsFacts`; the bootstrap's `playerInventory` echo is withheld (stored copy unchanged); §11.5 and §11.9 cases.

### C3-13 (minor). The `onEarn` indirection in A removes the tie from the mapping, but HaX's ink keeps it

- §7.8 l.3651-3658 and §9.2 l.4617-4624 move HaX's hook off `se_intel_a_okafor_carry_1` because it "would
  name whose clue is the unique one". HaX's hub choice in the same fixture still reads
  `se_intel_a_okafor_carry_1` with the text "[About Okafor's key]" (l.4625-4627), and his served ink says
  "Okafor has it" (C2-D4). Ink is accepted as served whole (§13.8), so this is consistent with the stated
  limits. But the change buys nothing for A until HaX's hub keys on `a_key_sighted` with neutral text.
- Fix: key the hub on `a_key_sighted` with the text "[About the key]", or say in §9.2 that A's tie stays in ink by choice.

**Outcome (round C3 fixes):** Fixed. HaX's hub keys on `a_key_sighted` with "[About the key]" (§7.8, §9.2); §9.2 states that the `key_seen` knot still names Okafor and ships with the ink by choice.

### C3-14 (minor). "The `ko` verdict is recorded before the drop is picked up" is not guaranteed

- l.4623-4624. The `ko` verdict goes through the runtime's ordered queue, which waits behind any
  `ded_pv`/`ded_pf`. The pickup is a direct `fetch` (inventory.js:872). If the verdict is still queued, the
  pickup's `onEarn` sees `deduction_verdict_ded_a_okafor === ''` and HaX phones to offer a confrontation
  with an NPC who is already knocked out.
- Fix: add a server-side test to the `onEarn` condition, for example also requiring that the owner is not
  KO'd (`npc_defeated?`, which the drop path already records, game.rb:1124-1132), or let a KO drop's pickup
  skip `onEarn`.

**Outcome (round C3 fixes):** Fixed server-side. `earn_cells!` skips `onEarn` (recording `g:<cell>`) when the cell's suspect is `npc_defeated?`; §9.2 and an S2 test.

### C3-15 (minor). A status row reading `se_intel_<cell>` ties a label to a cell, and DL27 covers only timeline text

- D's guard log says "Every status-row condition reads only `se_intel_*`, `deduction_faded_*` and
  `d_stop_*`" (l.5221-5222). That allows a `statusRows[].states[]` entry on `se_intel_<cell>` whose
  `label` ships in the room data. The DL27 extension (l.4135) and the withholding rule (l.1043-1047) cover
  only text-form timeline entries.
- Fix: extend DL27's text-form error to status-row states on a cell's `se_intel_`, or reword D's sentence
  to `deduction_faded_*` and `d_stop_*` only, which is what its rows actually read.

**Outcome (round C3 fixes):** Fixed both ways. DL27 errors on a status-row state reading a cell's `se_intel_`, withholding drops it, and D's sentence names only `deduction_faded_*` and `d_stop_*`.

### Also checked, no finding

- Lint numbering and ownership: DL32 runs (a) to (f) in one row (l.4140), and all of it is P10-C2a's
  (l.5537), as are DL27's text-form error, DL14's `onEarn` rule and DL33's `globalVarOnKO`. DL6's KO-drop
  change is P10-C2b's. No number is reused. §11.5 has a case for each new clause.
- Globals with two writers: `a_key_sighted` is written only by the server (`onEarn`), and HaX only reads
  it. `a_key_dropped`, `a_key_choice`, `c_waiting_*` and `c_out_*` are client-only. Retry's `""` write to
  `deduction_verdict_<s>` is the server's. There is no clash, once C3-4 puts the memo before `onEarn`.
- A route claim and a pickup of the same cell: the server's `earned` set and the `g:<cell>` token stop a
  second `onEarn`. On the client both grants only flip a value, so a double grant is harmless (DL26 warns
  on the authoring).
- Fixtures A and D: every guest or passenger with a carry cell holds a plain "Key", none of which opens
  anything (l.4470-4475, l.5146). The credits are worded by role. D's log uses the fact form only. Both
  still decide fairly; C needs C3-6.

## Verdict

**Not ready. One more fix round is needed, with a small delta check after it.** No blocker. The C2 fixes
are sound as written, against the code: pickup earning, the KO-drop copy, the `npcId`, the tokens, the
sync guard, `skippedTasks`, `closingLine`, DL6 and P10-CB. The new withholding has one real hole: the
`POST /unlock` contents (C3-1). The route form has three gaps: it is not persisted (C3-2), it earns too
much (C3-3), and its sources are incomplete (C3-9). P10-S1 has grown past its file scope and ahead of the
split and memo that `onEarn` needs (C3-4). C's new cost is fair only once the wary refusal no longer
strands the player (C3-6).

Counts: **0 blockers, 7 majors (C3-1 to C3-7), 8 minors (C3-8 to C3-15).**
