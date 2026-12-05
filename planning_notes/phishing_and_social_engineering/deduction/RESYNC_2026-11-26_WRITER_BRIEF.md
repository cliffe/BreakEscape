# Deduction plan resync, 2026-11-26: writer brief

## The job

`DEDUCTION_IMPLEMENTATION_PLAN.md` was reviewed against the code at `6d67f6c51`. The findings are in the
`RESYNC_2026-11-26_<AREA>.md` files in this folder (ENGINE, RUNTIME, BOARD, VALIDATOR, FIXTURES, PROCESS,
OPTIN, GAPS). The plan has been split into part files under `tmp/deduction_resync/` (repo root). You own
**one part file** and edit only that file. The orchestrator joins the parts afterwards.

Nothing in the plan is built. You are editing a plan, not code.

## Rules

- Edit only your part file, with the Edit tool, one change at a time. Never rewrite the file whole, never
  reorder sections, never renumber existing sections, packets, lints or decisions. No commits. No other
  files. Do not run tests, servers or the validator.
- Read your part file in full first (in two or three reads if it is large), then the findings files
  named in your task. In each findings file read every finding; apply the ones whose "Plan:" line points
  into your part's sections (your task lists the sections), and skip the rest. A finding that touches two
  parts is applied by each owner to their own lines.
- Apply each finding's "Fix for the plan" as given, unless the settled decisions below say otherwise.
  Where a decision below and a finding differ, the decision wins.
- You may open a code file to confirm a path, function name or line number before you write it into the
  plan (read only the lines you need). Do not write a line number you have not seen today; prefer the
  function or heading name.
- **Write the plan as it now stands.** No "changed on 26 November", no finding ids (ENG-3, OPT-5 and so
  on), no struck-through text, no "previously". A reader should see only the current plan. The existing
  text already cites older ids (DR-n, R2E-n); leave those where the sentence is otherwise unchanged, and
  drop them from any sentence you rewrite.
- Keep the plan's voice: plain UK English, short sentences, no filler. Do not use these words: delve,
  intricate, tapestry, pivotal, underscore, landscape, foster, enhance, crucial, robust. No "it's not X,
  it's Y" constructions. "Cyber Security" has a space.
- Leave everything a finding does not touch exactly as it is. Do not tidy, shorten or restyle.
- Tables: keep the column layout; one row per line.
- If a finding cannot be applied (the text it names is not in your part, the fix contradicts a decision
  below, or it needs a design call not settled here), do not guess: list it under "Not applied" in your
  report with one line of reason.
- When your context passes about 150k tokens, finish the edit in hand, then report what is done and what
  is left, and stop.

## Settled decisions (these win over any finding)

**D1. `remove_item`.** The engine already has it: `{ "type": "remove_item", "item": "<type|id|name>" }`
(`systems/apply-actions.js`, the `remove_item` case; row in `scripts/action_key_table.json`; seven shipped
scenarios use it). Phase 10 adds no `remove_item` case and changes nothing in the existing one. Every
`remove_item` in the plan uses the key `item`, never `itemId`. If the plan relied on extra keys (`now`,
`text`), say what the existing case does instead and move any toast or timing need to the caller (the
runtime), not into the shared action.

**D2. Action key table.** Every new action type (`verdict`, `verdict_close`, `grant_facts`,
`deduction_tamper`, `fail_mission`, `reveal_hostiles`, `lose_ally`) gets a row in
`scripts/action_key_table.json` in the same commit as its `case` label
(`test/js/action-key-table.test.mjs` enforces it). The keys `at` and `cost` keep their names (the runtime
reads `at`, and the server strips underscore-prefixed keys as author notes, so `_at` would never reach
the browser). They are legal only inside `social.deduction` action lists. The deduction lints key-check
those lists themselves (the table's keys for the action's type, plus `at` and `cost`). The engine-wide
`check_action_keys` and its always-allowed set are not changed, and the deduction lists are not added to
`ACTION_LIST_KEY_NAMES`. `triggers[].actions` is an ordinary action list: `at` and `cost` are not used
there. DL14 and DL16 read known action types from the table, not from a hand-kept list.

**D3. Saved state is one small global per thing.** There is no `deduction_state` object. State is:

- `deduction_case`: scalars only (`v`, `wrongCount`, `hinted`, `closed`, `debriefPending`, `retryUsed`,
  `debriefSeen`).
- `ded_v:<suspect>` (the verdict record, written once; `null` clears it, which deletes the global),
  `ded_mark:<suspect>`, `ded_fav:<suspect>`, `ded_nudged:<suspect>`, `ded_kow:<suspect>`.
- `ded_seen:<fact>`, `ded_faded:<fact>`, `ded_saved:<fact>` (booleans).
- `ded_ph:<npc>` (room id, `null` when resolved), `ded_ran:<token>` (boolean).
- The triggers module likewise keeps one boolean per fired trigger, `trig_fired:<triggerId>`, not a list
  in `scenario_triggers_fired`.

Every write goes through `writeGlobal` and syncs as a per-key delta. The client owns this state: the
server decides nothing from it. Size is bounded by authoring (suspects and cell facts); one sync sends
one key of tens of bytes. Wherever the plan reads or writes a field of `deduction_state`, name the new
global. Follow `docs/achitechture/SYNC_DELTAS_PLAN.md` §11 ("How to keep state deltas").

**D4. Server-withheld facts.** The server holds back from the bootstrap any `social.intelFacts` entry
named by an item's `revealsFacts`, a `flagRewards` `grant_fact` or a feed post, until the player earns it
(`app/models/break_escape/earned_facts.rb`, `withhold_unearned_facts!`; `withhold_feed_facts!`). So a
fact with a `deduction` field must not be awarded by any of those three routes; it is granted by
`#grant_fact`, a `grant_fact` action or a trigger (for a pickup, a trigger on `item_picked_up`). New lint
**DL30** (error) enforces this. Grading stays in the browser; there is no server verdict route.

**D5. The answer key.** The runtime never reads `social.deduction.solution`; it computes the truth from
the evaluator with every cell fact held. The validator uses `solution` as a cross-check. New packet
**P10-S** (server): `filtered_scenario_for_bootstrap` removes `social.deduction.solution` with a nil-safe
lookup, with a Rails test that a scenario without `social.deduction` gets a byte-identical bootstrap.
P10-S is built only once the user approves AP-1 (`APPROVAL_LOG.md`); it is required before any real
mission sets a scored `solvedTask`, and the fixtures do not depend on it.

**D6. `triggers` stays.** Event mappings now run `actions[]` (including `grant_fact`), so the plan's old
reason is gone. The reasons now: a mapping exists only while its host NPC is registered; a mapping may
fire again around a reload, which a verdict or tamper must not; a mapping has no ignore list for pickups
restored on load. Authors use a mapping's `actions` for NPC-tied beats and `triggers` for scenario-wide
clue routes. Trigger conditions and debrief note conditions use the strict `evaluateActionCondition`.
The restore-pickup ignore map is built only from `startItemsInInventory`.

**D7. The opt-in contract** is new section **§4.10**, with invariants 1 to 9 and tests **T0 to T9** (text
at the end of `RESYNC_2026-11-26_OPTIN.md`). Other sections point at "§4.10" instead of restating the
rule. Two switches only: `social.deduction` (an object) installs the runtime; a non-empty top-level
`triggers` array installs the triggers module. With a switch absent the installer returns `null` before
any listener, `window` write, DOM node, global write or `import()`.

**D8. How Phase 10 lands.** It runs on its own branch in a hand-made worktree of this repo, never in the
shared tree and never committing on main. Each landing is a hash handed to the integrator (AC0) for a
train; `tools/playtest/train-check.sh` GREEN is the gate; main is merged into the branch after every
landing; `bin/rubocop` runs on touched Ruby before a hash is sent. The brief is a standalone
`docs/agents/DEDUCTION_BUILD_BRIEF.md` (not a block in the SE brief). Mission rows for fixtures are made
with `tools/playtest/ensure-mission-rows.rb --apply <name>` only after the integrator agrees; pre-landing
games use `tools/playtest/swap-scenario-game.rb`; no global `db:seed` in a packet. Deleting means moving
to `tmp/delete/`.

**D9. The dialoguelint `SPEAKER` fix** is an engine-wide change. It lands as its own hash, after a corpus
run with the fix shows no new dialogue-lint ERROR line. If one appears, the hash waits and the list goes
to the integrator for the Cyber Aware session to fix first.

**D10. Board look.** Pixel fonts only (GNF; no Source Sans); the board's existing pixel icons for marks
(no ✦ or ✗ glyphs); the shared pixel × from `buildCloseControl()` and no text Close or Cancel button;
confirms through `pushLayer` and the shared confirm look; suspect cards show NPC headshots through
`utils/npc-headshot.js`. The `ops-log` minigame now supplies a real door log, so Phase 10b's E8 packet
shrinks as the BOARD finding says; the user's Q11 answer is not changed by this plan (it is listed as an
open question in §13).

**D11. Exit gate for each wave.** Unit tests; the focused test scenario (the fixtures); a live browser
proof on Haiku; the delta-sync size check; the opt-in tests T0 to T9 that the wave owns; train check
GREEN.

**D12. Hidden hostiles need no deferral.** The engine already turns an NPC with `initiallyHidden` and
`hostile.startHostile` hostile on its first reveal, whether or not its room has loaded, and keeps that
over a reload (`systems/npc-behavior.js`, `_startHostileOnReveal`; `systems/npc-manager.js`,
`_npcVisibility`). So `reveal_hostiles` is `setNPCVisible(id, true)` for each id plus its event. The
plan's `deferHostile`, `pendingHostiles`, the `room` key on `reveal_hostiles` and DL14's runtime
restriction for it are removed, and there is **no `ded_ph:<npc>` global** (this corrects D3's list). The
first build wave proves the reveal-then-reload path live. Apply the GAPS findings' matching test changes.

**D13. No wait option on `remove_item`.** It removes at once, as today. Where a GAPS or ENGINE finding
proposes `now`, `wait` or any new key on it, D1 wins: no new key. If a favour's removal must wait for a
minigame to close, the deduction runtime waits and then runs the unchanged action.

**D14. No new static import of `apply-actions.js`.** `window.applyActions` already exists; callers use
it. The module loading rule covers both ways node tests load engine modules today: copying files into a
temp folder with a copy list, and rewriting static imports to `data:` stubs.

**D15. The solved task belongs to the runtime.** `stakes.solvedTask` is completed only by the deduction
runtime. DL14 makes it an error for any ink `#complete_task`, mapping `completeTask`, `taskOnKO` or
`complete_task` action to name it, because a skipped task can still be completed later and that would
undo a lost case's cost.

**D16. No `give_item` in deduction or trigger action lists** (DL14, error). The server strips a
`give_item`'s item from the bootstrap and accepts the grant only on its listed paths; these lists are
not on them. Items are given from ink or a `triggerOnInteract`.

**D17. Packet homes.** The schema additions and their hardening marks belong to P10-C1 (the name P10-S
is the server packet of D5 only). DL30 belongs to P10-C2a. Build-time review findings files go in
`deduction/reviews/<wave>_R<n>.md`. The exit gate is stated once, at the top of §10.1.

**D18. A held nudge** is `ded_nudged:<suspect>` set to `"pending"` while its toast waits and `true` once
shown. There is no separate pending-nudges list.

**D19. Lint labels.** Deduction lints print `❌ ERROR: SOCIAL: deduction: DL<n>: …` (warnings `⚠️` in the
same form); triggers lints print `❌ ERROR: TRIGGERS: …`.

## Report back

At most 15 lines: findings applied (ids), "Not applied" with reasons, any place where two findings or a
finding and a decision conflicted and what you did. No quotes from the plan.
