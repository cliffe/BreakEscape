# m10 office-life delta plan: review R2

Delta review of the R1 fixes (`74f878f09d` to `66602c7989`). Line numbers are for `DELTA_PLAN.md` at `66602c7989` unless another file is named.

**Counts: Blocker 0, Major 1, minor 2.**

All seven R1 findings are fixed as written, apart from one expectation in the M1 fix that the validator contradicts (Major 1 below).

## Major

### M1. The "no new validator warning" expectation is wrong, and the obvious remedy undoes R1 M1 (DELTA_PLAN.md:108, :195; DELTA_HANDOVER.md:15, :51)

The plan now says the validator warning count is the base 77 exactly, "any new warning is a fault". R1 asked for that, and it is wrong. `scripts/validate_scenario.rb` CHECK 5 (`:2674-2699`) warns when a pattern has two or more handlers on one holder, at least one is `onceOnly`, and the once handler can pass at the same time as any other handler on that pattern. The other handler does not need to be onceOnly (`:2685-2689`; `once_list` is only the trigger, `overlapping` takes every handler in the group).

On HaX the existing `npc_attacked:darren_price` (`scenario.json.erb:2059`) and `npc_attacked:sofia_marchetti` (`:2060`) setters are onceOnly with no condition. The new setters are on the same patterns with `globalVars.fp_darren_struck !== true`. The brute force assigns the global false, both handlers pass, so both patterns warn. Expect 79 (base 77 plus two), the count the original plan predicted. The validator cannot separate the two by disjoint data fields (`:2630-2634` only compares `data.<field> === 'literal'`), and no `mutuallyExclusiveGlobals` entry fits.

Effect: the build review's gate at :195 fails as written. A builder told that any new warning is a fault can only clear it by making the setters onceOnly again (which is R1 M1 back) or by adding a `mutuallyExclusiveGlobals` entry that is false (the two never conflict in the game, but the set would be a lie about `fp_*_struck`). Both are worse than the warning.

Fix:
- :108: replace with "The existing onceOnly setters (`:2059`, `:2060`) share a pattern with the new non-once setters, so CHECK 5 warns once per pattern (two warnings). Intended: the two setters write different globals and are meant to fire together."
- :195: "Warning count: the base's 77 plus exactly these two (`npc_attacked:darren_price`, `npc_attacked:sofia_marchetti`). Any other new warning is a fault." The clearers add none (no onceOnly handler on `npc_hostile_state_changed` in HaX's list, and the two clearers are disjoint on `data.npcId`).
- DELTA_HANDOVER.md:15 and :51: same correction.
- Add to the node test (10.1) an assert that the setters stay non-once, so nobody "fixes" the warning.

## minor

### m1. L1(d) does not check the credits after a Restart (DELTA_PLAN.md:214, 4.2 at :127)

4.2 states what shows after a Restart: only the upset clause for Sofia, the plain clause for Darren. The live run checks the struck global, the upset global and the second hit, but never reads the credits clause. That is the user-visible point of M1. Fix: add to L1(d) "run to the credits (or read `closing-sequence` clause selection) after the Restart with no second hit: Darren shows the plain clause, Sofia the upset clause, neither shows the struck clause; after a second hit the struck clause shows".

### m2. The m07 and m09 precedents are not on this base (DELTA_PLAN.md:102, DELTA_HANDOVER.md:15)

`elena_struck`, `noor_struck` and `old_coyote_struck` have no hit in `scenarios/` in this worktree (m07's `npc_attacked` rows at `m07_architects_gambit/scenario.json.erb:1499-1500` and m08's `:1270-1271` set only the upset global). The shape lives on the unmerged `feat/m07-office-delta` and `feat/m09-office-delta` branches. The shape itself is sound: the engine supports it (checked below) and m10's own hall-guard clearers (`scenario.json.erb:1817-1821`, in HaX's list) use the same `npc_hostile_state_changed` plus `data.reset === true` form. Fix: cite those m10 rows as the in-tree precedent and say the m07/m09 ones are on their branches.

## R1 fixes, checked

- **M1 setters and clearers.** Event and data shape confirmed: `resetHostilesForRespawn` emits `NPC_HOSTILE_CHANGED { npcId, isHostile: false, reset: true }` only for a hostile, not-KO NPC that ends calm (`npc-hostile.js:262-298`), before the NPC is saved. The condition evaluator (`npc-manager.js:25-130`) handles `data.npcId === '...'`, `data.isHostile === false`, `data.reset === true`, `globalVars.x !== true` and `&&` chains (no `||`, none used). `cooldown: 0` is honoured (`:1760`, `??` semantics). The text rows' `value === true` ignores the clearers' `false`. onceOnly counts only after the condition passes (`:1951-1958`). A KO'd NPC is never reset, so a KO keeps its struck global and the credits' KO clause wins first. The clearers match their own `npcId` only, so they do not touch the hall guards' clearers, and handler keys are per index, so no cooldown sharing.
- **Order.** Setters, text rows, clearers, all after `ko_power_passed` (`:2090`). Append-only holds. The clearer rows are single-line, so the test's line filter (`m10-ko-checkpoint.test.mjs:15-19`) still sees them, and the ERB comment line does not match it.
- **M2.** The rewrite as described is sound: `findIndex` on `room_entered:power_room` plus `ko_power_passed`, keep the onceOnly, `setGlobal` and single-occurrence asserts (the new rows never contain `ko_power_passed`), plus an append-order assert against `fp_darren_struck` and its siblings. The new node test's "last six, in 4.1 order" assert does not clash with it. The 10.1 grep list now includes `ko_power_passed`.
- **m1 to m5.** Kettle boil and duck named (3.1), L6(d) added; credits compared as parsed JSON on all three keys; the CONTRACT.md exception noted and slice E carries the line; the `darren_price` grep scoped to m10; the three engine facts recorded with citations.

## New calls

- **`fp_staff_upset` not cleared on a Restart: accept.** The kettle stays off and the upset lines stay, so the world remembers the fight while the credits do not charge it. Darren and Sofia hold nothing and open nothing, so the extra "not now" talk blocks no step, and the main path has no dead end. One thing to expect in the live run: after a Restart that follows a hit, Darren is calm and talkable but gives the upset line once per talk and the kettle never returns. That is a small loss of ambient life in exchange for continuity; no change needed.
- **Text rows keep onceOnly plus `fp_struck_said`: accept.** One HaX text per mission however often the global flips; a jammed HaX leaves the row unspent but nothing re-emits the change (the `!== true` guard), so a jammed first hit never texts. The plan already accepts that.
- **Credits order KO, struck, upset, plain: accept.** Matches first-match selection (`closing-sequence.js:72`). Darren has no upset clause, so after a Restart he shows plain and Sofia shows upset, as 4.2 says.

## Aims

Warned ending and credits, VM flags, locks and flags: untouched (credits text only). Synced `player_state`: no growth; the struck globals flip one key each way. New eventMappings: all six go last. No answers given away; no new dead end.
