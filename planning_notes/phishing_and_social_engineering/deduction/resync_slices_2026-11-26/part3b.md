### 5.6 Losing a route: authored gating, no runtime re-lock

**Decision:** no re-lock. A door or object's lock state lives in four client places plus the server
(`doorSprite.doorProperties.locked`, `gameScenario.rooms[id].locked`, `window.rooms[id].locked`,
`gameState.unlockedRooms`, and the server's unlock record), and nothing reverses an unlock today
(`systems/unlock-system.js:667` and onwards only unlock). A lost route is a global the route reads:

- **An ally's help** (fixture A's archive code): Venn's ink gives the code only while `!ded_a_ally_lost`;
  `lose_ally` sets it and she leaves. The cloakroom note still has the code.
- **A clue source** (fixture D): the trigger's `condition` reads `!globalVars.deduction_faded_<f>`, or
  the ink checks the same variable.
- **A source that is moved away** (fixture A's cloakroom coats): a `cost: true` `set_global`
  (`a_lodge_suspicious`) that the coat triggers' `condition` reads.

- **A door route that closes** (any fixture): a gate door (`systems/door-gates.js`; `gate.playerMayPassIf:
  "<global>"` on the door entry) bars the player from a global while it is false, with no engine change and
  without touching the room's lock or `unlockedRooms`. `activeIf` on the gate takes an action condition.
  This is the one authored way to shut a door again; ordinary locks stay as above.

Conditions in the plan's own data (trigger `condition`, debrief note `condition`, the reads above) use the
strict action condition (`evaluateActionCondition`), not `evaluateGlobalCondition`.

DL7 checks that every `closedBy` global is declared and read by the route it names, and counts a gate's
`playerMayPassIf` or `activeIf` as a read of the `closedBy` global (inverted: the player may pass while the
route is not lost); DL9 checks that a `cost: true` global is read by a gate.

### 5.7 Harder fights: pre-placed hidden NPCs

**Decision:** no runtime spawn (`registerNPC` runs only from the lazy loader, `systems/npc-lazy-loader.js`),
and no deferral. An extra foe is an NPC placed in its room with `behavior.initiallyHidden: true` and
`behavior.hostile: { startHostile: true, ...numbers }`.

**What the engine does today.** An NPC with `initiallyHidden` and `hostile.startHostile` turns hostile on
its first reveal, whether or not its room has loaded (`systems/npc-behavior.js`, `_startHostileOnReveal`
and `setNPCVisible`). `setNPCVisible` records the visibility through `npcManager` (`_npcVisibility`,
`systems/npc-manager.js`) before any behaviour exists, and applies it when the NPC registers, so a foe
revealed before its room loads is created visible and hostile with its own combat numbers. Visibility and
hostility are both saved and restored over a reload. Hidden NPCs cannot be punched
(`systems/player-combat.js`, the hidden skip).

**`reveal_hostiles { "npcs": [...] }`** calls `setNPCVisible(id, true)` for each id, then emits
`npc_became_hostile { npcId }` for it (as `#hostile` does, `chat-helpers.js`). It makes no `setNPCHostile`
call, so a foe already configured with `startHostile` is not turned twice. No deferral, no pending list,
no `room` key and no `ded_ph:<npc>` global exist. DL14 checks that each listed NPC has `initiallyHidden:
true` and `hostile.startHostile: true`, and puts no restriction on where the action is used.

The first build wave proves reveal-then-reload live: a foe revealed before its room loads is hostile with
a health bar on entry, and stays so after a reload both before and after the room loads. Spike P10-F1 and
P10-E's test use a bootstrap-shaped scenario (rooms' `npcs` stripped, as the server sends it). No change to
`npc-hostile.js`.

### 5.8 S17 (validator half) — The Ruby port

**Decision:** a Ruby port, `scripts/validate_social/deduction_eval.rb` (`module
ValidateSocial::DeductionEval`, the same function names in snake_case), held in step by the shared
conformance file, rather than shelling out to node. Reasons: the validator's one node call (the dialogue lint,
`run_dialogue_lint` in `scripts/validate_scenario.rb`) is optional and skips when no node is found, and the
deduction checks must never skip, so they run in Ruby; and the evaluator is small (about 180 lines with the pigeonhole step), so a drift between the two would show
at once in the conformance tests that both sides run on the same JSON.

**Test:** `test/js/validator-social-deduction-eval.test.mjs` spawns `ruby -e` (as the other validator
tests do) to run every conformance case through the port and compares with `expect`. CI fails, not skips,
when Ruby is missing (`IMPLEMENTATION_PLAN.md` §2.1), unlike the other `validator-*` tests, which skip.
`bin/rubocop` runs on `deduction_eval.rb` before a hash is sent.

### 5.9 S22 — The board's `deduction` mode

Detailed in §6. Files: new `minigames/intel-board/deduction-model.js` (pure),
`minigames/intel-board/deduction-view.js` (board and debrief), `public/break_escape/css/intel-board-deduction.css`
(beside the board's own `public/break_escape/css/intel-board-minigame.css`); a small
dispatch block in `intel-board-minigame.js` (`SUPPORTED_MODES`, `rebuild`, `_render`, `closeResult`,
`getTestState`; found by name) that loads the deduction files with `import()` when
`mode === 'deduction'` and draws a one-line "Opening the case file…" until they arrive. The starter
passes `allowSubmit` and `view` (`startIntelBoardMinigame` in `systems/minigame-starters.js`; S24, §5.12).

**Stylesheet:** `intel-board-deduction.css` is loaded only by the board's deduction branch, or every one of
its selectors sits under the deduction root class (§4.10 invariant 3), so the other modes see no change.
Look (§6): GNF through `var(--se-font-readable)` (and `--se-font-address` for any address) at 16px or
larger, no Source Sans; the board's pixel icons for marks, not glyphs; the shared pixel × from
`this.buildCloseControl()` and no text Close or Cancel button; confirms through `pushLayer` and the shared
confirm look; suspect cards show NPC headshots through `utils/npc-headshot.js`; 2px solid borders, no
`border-radius`, shadows or gradients. The view renders inside `.ib-root` and adds no frame of its own.

**Back-compat:** the four existing modes keep their code paths, and the board file gains no static
import, so the tests that copy or read it are unaffected and pass unchanged: `social-intel-board`,
`-defender`, `-engagement`, `-indicators`, `social-influence-bar`, `social-reuse-intel-board` (DR-22),
`minigame-se-close`, `minigame-text-crisp-css` (it pins the board's `h('details', { class:
'ib-slot-stuck' })`, so the dispatch edit keeps that element) and `social-lab-board-gap`. Any new
deduction text class added to the crisp-text rule's exact class list needs the fringe measurement that
`minigame-text-crisp-css.test.mjs` asks for.

### 5.10 S16, S23 — Schema and lints

`scripts/scenario-schema.json`: `social` is a closed block (`additionalProperties: false`), so it gains a
`deduction` property (closed, as §4.1); `socialIntelFact.deduction` (closed); a root `triggers` property
(array of closed objects). Declaring them in the schema is the whole job for unknown keys: the unknown-key
warning (`schema_unknown_key_warnings` in `scripts/validate_scenario.rb`) reads the schema, and an
undeclared `social.deduction` would be a fatal `❌ ERROR: SOCIAL: schema:` line. There is no
`known_top_level` list to edit. The per-object `triggerOnInteract[].type` enum (the one ending
`"lighting_dip", "grant_fact"`) gains `grant_facts` (§5.4) and the types of §5.4 that are not in it yet
(`verdict`, `verdict_close`, `deduction_tamper`, `fail_mission`, `reveal_hostiles`, `lose_ally`).
`hint` and `remove_item` are already in the enum and are not added again. `confirm_action.onConfirm` items
are unconstrained objects in the schema and need no change. P10-C1 owns it. The top-level
`triggers[].actions[].type` is an open string in the schema; DL16 owns the check of known types, read from
`scripts/action_key_table.json`.

**Hardening marks.** `test/unit/scenario_schema_test.rb` fails on any open schema location without exactly
one of `x-id-map: true|false` or `x-free-data: true`, and on a map node that carries a `^_`
`patternProperties` entry. So: `deduction.clues`, `.solution`, `.stakes.suspects`, `.favours` and
`.debrief` id maps carry `x-id-map: true` and no `^_` pattern; `triggers[].where` carries `x-free-data:
true`; closed blocks carry `patternProperties: { "^_": {} }` for author notes. That test must pass.

**Action key table (D2).** Each new action type has a row in `scripts/action_key_table.json` in the same
commit as its `case` label (`test/js/action-key-table.test.mjs`). `at` and `cost` are legal only inside
`social.deduction` action lists; the deduction lints key-check those lists themselves (the table's keys for
the type, plus `at` and `cost`). The engine-wide `check_action_keys` and its always-allowed set are not
changed, and the deduction lists are not added to `ACTION_LIST_KEY_NAMES`. DL14 and DL16 read known action
types from `ACTION_KEY_TABLE` (or the JSON file, in in-process tests), not from a hand-kept list.

`scripts/minigame-data-schemas.json`: the `case-file` additions (§4.7), and a new `shredder` entry (S25,
§5.13: `stateWrites.onComplete` a string), also keyed as `shredded_document`, because the shredder opens by
`type: "shredder"` or by `interactionType: "shredded_document"` (`systems/interactions.js`) and the
schema check matches entries by either.
**The schema has moved a lot since 2026-10-22** (68 commits, a restructure that discriminates by scene;
`social` gained `exercises`, the top level `titleScreenName` and `resumeSpawn`; DR-11): P10-C1 re-reads it
just before editing, inserts by key, never by line, and runs `validator-social-schema` and the
exercise-station validator tests afterwards. `scripts/validate_scenario.rb`: the engine ending-warning lint
(`check_mission_ending_check`, which warns when a mission with optional tasks
concludes through a `missionConclusion` aim with no `#ending_check`, no `"endingCheck": true` mapping and
no opt-out) counts `social.deduction` as a warning route, because the debrief's Finish asks (§5.5 step 0,
DR-1). Lints in §8.
Registration in `scripts/validate_social.rb` (the block of `require_relative` lines and `AREAS` appends at
the end of the file): `test/js/validator-social-framework.test.mjs` ("each area has a stub file returning an
empty list") pins `AREAS` to exactly `Mail … Options, Awareness`, which is why `AuthenticatorDevice` was
kept out of it (DR-10). **Decision:** `Deduction` is called as a separate hook, as `AuthenticatorDevice`,
`Exercises` and `DmApp` are, not appended to `AREAS`: `ValidateSocial.check` calls `Deduction.check(ctx)`
beside `Exercises.check` and `DmApp.check`, before the `social` early return, and the hook returns `[]` at
once unless the scenario has `social.deduction` or a deduction-mode board by any route (a placed
`case-file`, a `#trigger_minigame:case-file` tag, an `openMinigame` mapping), so DL20 can fire on a scenario
with no `social` block at all. Each hook returns an empty list at once when its key is absent. Only DL25
and DL26 run on every scenario; both are ⚠️ and the corpus run shows zero hits (§4.10). The pin test stays green unchanged, and P10-C2a adds a case to its own
test that the hook runs. (If a builder prefers `AREAS`, P10-C2a owns
the pin test's expected list too, §10.3.)
`ValidateSocial.check` and its `Context` gain a `scenario_dir:` keyword, passed from `validate_scenario.rb`
(§8 "Where the scenario is"). `Triggers.check(json)` is called before the `return issues unless json['social'].is_a?(Hash)` line,
beside `Exercises.check` and `DmApp.check` (the precedent: both already run there, for scenarios with no
`social` block), because `triggers` can exist without `social`. Both hooks run under
`report.run_check('social', …)` in `validate_scenario.rb`, so their findings are tagged stage `social`.
**Labels (D19):** deduction lints print `❌ ERROR: SOCIAL: deduction: DL<n>: …` (warnings `⚠️ SOCIAL:
deduction: DL<n>: …`, via `Mail.err` and `warn_`); triggers lints print `❌ ERROR: TRIGGERS: …` and
`⚠️ TRIGGERS: …`. **Exit code:** every unlisted `❌` exits 1, with or without `--strict-social` (the flag
changes nothing now), so the plan edits no strict-social block. A trigger **shape** error is a schema error
under `#/triggers`, not `#/social`, so `def self.split_schema_errors` (`validate_social.rb`) leaves it with
the other schema errors, and it fails every validator run. That is acceptable: no shipped scenario has
`triggers`.

**No known-failures entries.** The new lints are gated on the new keys (DL25 and DL26 are ⚠️ only), so the
corpus run shows no new `❌`. No entry is added to `scripts/validator_known_failures.json` for the plan's
own fixtures, which are fixed, never listed; the four `test_social_deduction_*` scenarios exit 0 with no
entry. `bin/rubocop` runs on the new Ruby files (`deduction.rb`, `deduction_eval.rb`, `triggers.rb`) before
a hash is sent. Lints DL1 to DL30 are in §8; DL30 is owned by P10-C2a.

### 5.11 `disableAttacks` and KO

With `"disableAttacks": true` the player cannot punch (`attacksDisabled()` in `systems/player-combat.js`),
so no KO can occur and a `ko` verdict can never happen: DL11 makes `ko` in `allowed` an error there. With
attacks on, punching any visible, non-`koImmune` NPC turns it hostile and can knock it out (the punch
handler in the same file), so a suspect can always be KO'd and
the KO always counts as a verdict (§5.5): DL11 makes it an error when attacks are on and `ko` is not in
`allowed`, so the data states what the runtime will do. A `koImmune` suspect is a warning.

### 5.12 S24 — The board through the launch routes (catalogue E1)

The launch registry (`systems/minigame-registry.js`, §1) opens `case-file` through three routes: a placed
object, the ink tag `#trigger_minigame:case-file|mode=deduction`, and an eventMapping action
`openMinigame: { "type": "case-file", "minigameData": { "mode": "deduction" } }`. **Decision (DR-2,
catalogue §4):** the tag and mapping routes may open the deduction board **for viewing and marking**. A
handler saying "Let me see your board" is natural, and the ink route resumes the chat when the board
closes (`systems/ink-minigame-launch.js` sets `returnTo` on the opened minigame). They never carry the
final call: closing the case from a board stacked on a paused conversation would run the debrief and the
close-time stakes under a chat that then reopens. So:

- **Starter** (`startIntelBoardMinigame` in `systems/minigame-starters.js`, P10-W): `mode` is
  `options.mode || data.mode || 'recon'` (`data` is `minigameData`, which `asObjectLike` fills for the bare
  routes; `||` keeps today's edge, where an empty `mode` opens `recon`); `view` is `options.view`
  (`'board'` by default, or `'retry'`, `'debrief'`); `returnTo` passes through as today. `view` and
  `allowSubmit` are new keys in the params passed to `startMinigame`, and their absence leaves today's call
  unchanged (P10-W test: an existing recon board's params deep-equal before and after). `allowSubmit` is read **only from a placed object**: `!!data.allowSubmit &&
  !!sprite?.objectId` (a placed sprite carries its `objectId`; the wrapper `asObjectLike` builds has none),
  so a tag or mapping that sets it opens a board without the final call.
- **Runtime:** it opens the retry panel or the debrief through `startRegisteredMinigame('case-file', {
  minigameData: { mode: 'deduction' } }, { view })`, loaded with `import()` (§5.5 "The debrief, once").
- **The debrief, once** needs no change: a board opened by any route is a minigame, so the runtime waits
  for it to close, or calls its `showView` when it is the current deduction board.
- **Lints:** DL24 (error) for `allowSubmit` on either route; DL20 extended to `mode=deduction` on either
  route in a scenario with no `social.deduction` (§8).
- **Tests** (P10-W's proof, §10.1): a starter case per route through `startRegisteredMinigame` with a stub
  `MinigameFramework`: a placed object with `allowSubmit: true` passes it; the wrapped `{ minigameData: {
  mode: 'deduction', allowSubmit: true } }` passes `allowSubmit: false`; `options.mode` and `options.view`
  win over `minigameData`; `returnTo` passes through; `null` as the object with `{ mode, view }` opens the
  debrief. Plus `minigame-launch-ink.test.mjs` and the mapping-launch tests unchanged and green, and in
  P10-T0-B one bridge step that opens B's board from Nair's chat with `#trigger_minigame` (or the console
  equivalent), marks a cell, closes, and sees the chat resume.

### 5.13 S25 — Authoring notes and two lints (catalogue E2)

Docs and validator only; no engine change.

- **Authoring notes** (P10-X2, in `README_scenario_design.md` "Deduction cases"): (a) a later print of the
  same owner keys on `fingerprint_collected:<ownerId>` with `where: { objectId, identified: true }`, since
  `fingerprint_identified:<ownerId>` fires once per owner (`systems/biometrics.js`, the identified emit
  after `fingerprint_collected`); (b) every evidence item that a trigger or route names needs an `id`;
  (c) `text_file` reads re-emit on every read, so a trigger on one uses `once`; (d) a backup-recovery
  console used as a recovery route needs `network_isolated: true` set first, or a clean restore reinfects
  after 30 s (`backup-recovery-minigame.js` reads `globals.network_isolated` at restore start).
- **DL25** (⚠️, `triggers.rb`, runs on every scenario with DL26; the corpus run shows zero hits): a `triggerOnInteract` holding `grant_fact` or `grant_facts`
  on an object with `locked: true`. `triggerOnInteract` runs at the top of the interaction handler in
  `systems/interactions.js`, before any lock check, so the clue is granted on the first touch of a locked
  object ("triggerOnInteract on locked '<id>' grants '<f>' before the lock: put the evidence in
  `contents`"). The usual fix is a takeable notes item inside the container with an `item_picked_up`
  trigger.
- **Schema:** `scripts/minigame-data-schemas.json` gains the missing `shredder` entry (P10-C1), also keyed
  `shredded_document` (the shredder opens by `type: "shredder"` or `interactionType: "shredded_document"`,
  `systems/interactions.js`), so a shredded-document object's `stateWrites.onComplete` is checked (DR-11).
- **Tests:** DL25 good and bad cases in `validator-social-triggers.test.mjs` (a locked container with the
  grant on `triggerOnInteract`; the same grant on the notes item's pickup trigger is clean); a schema case
  in `validator-social-schema.test.mjs` with a shredder object whose `stateWrites.onComplete` is a number
  (error) and a string (clean); P10-X2's reviewer checks (a) to (d) against the code.

