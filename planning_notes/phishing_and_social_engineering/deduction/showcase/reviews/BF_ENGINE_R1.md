# BF engine review, round 1 (BF-E1, BF-E2, BF-L)

Reviewer: fresh, read-only (Opus 5.5). Commits: BF-E1 `e178b79df`, BF-E2 `6c270e266`, BF-L `6b24992ee`, read at
HEAD `8e5cfe952` against `BLIND_FIXES.md` rev 2.2 §4 and §5. Kind of game: the opt-in deduction engine feature
(fun and educational, not hard; a scenario without the new keys is unaffected). Scratch:
`/data/tmp/scratch/ded-bfr1/` (one 156 KB probe copy of SC1's folder; no exports or worktrees).

## Proof run by the reviewer

- Tests (Node 22, `bin/test-js`): `bf-e1-world`, `command-board-phone-body-scroll`, `social-deduction-board-model`,
  `social-deduction-board`, `social-deduction-runtime`, `validator-social-deduction` (91 of 91, 0 skipped),
  `consumables`: 7 files passed, 0 failed.
- Validator, `--strict-social --no-graph --skip-ink`, fixtures A to D, the six showcases and eh_lodge at HEAD. DL42 to
  DL44 lines only:

| Scenario | DL42 | DL43 | DL44 |
|---|---|---|---|
| Fixture A | `a_camera`, `a_reading_desk` (no hint) | - | - |
| Fixture B, C | - | - | - |
| Fixture D | `d_chen_ticket`, `d_devries_ticket`, `d_newspaper`, `d_volkov_ticket`, `d_volkov_bag`, `d_mensah_umbrella`, `d_mensah_ticket` (no hint) | `d_last_stop` | - |
| SC1 board | `sc1_keypad_log` (toast) | `sc1_inspector_here` | - |
| SC2 verdicts | `sc2_cctv`, `sc2_flyer` (toast) | - | - |
| SC3 favours | `sc3_floor_plan` (toast) | - | - |
| SC4 kit, SC5 tamper | - | - | - |
| SC6 channels | `sc6_contract_board`, `sc6_gateway` (toast) | - | `referrals` knot, four `t_sc6_nfa_*` triggers |
| eh_lodge | - | - | - |

  This is exactly the plan's expected list (§4, DL42 to DL44).
- A schema probe: a 156 KB copy of SC1's folder in scratch with `strings.makeCall`, `confirmCall` and
  `clueAlreadyHeld` set. The validator returns `❌ ERROR: SOCIAL: schema: The property '#/social/deduction/strings'
  contains additional properties ["makeCall", "confirmCall", "clueAlreadyHeld"] outside of the schema` (M1).

## 1. Opt-in: is any scenario without the new keys changed?

No. Each change reads its own key and falls through to the old path without it:

- `rooms.js:2941`: the decor cup branch adds `&& window.gameScenario?.ambientConsumables !== false`; undefined keeps
  the pickup. Scenario-object cups (`consumables.js:13-18`, `:156-166`) are untouched, as the plan intends (1.4 names
  decor cups and the decor kettle only).
- `dispensers.js:120-121`: the new return sits in the decor branch only, after the scenario-object branch
  (`:111-118`), so an authored kettle keeps `dispenses` and its sprite/type kind. No shipped scenario sets
  `ambientConsumables` (grep of `scenarios/`).
- `command-board-minigame.js:278` calls `commandBoardLayoutHtml(this.boardConfig.statusOnly === true)`;
  `boardConfig` is always an object (`:57`). With `false` the markup is byte-identical to the old template (the test
  `commandBoardLayoutHtml() === full` pins it). With `true` the null timeline and entry elements are already guarded
  (`:137`, `:150`, `:258`, `:273`, `:296`). `.cb-status-only .cb-body` (CSS `:88-90`) out-ranks every `.cb-body`
  media rule, including the 481-600 px two-column one (`:496-499`). No shipped scenario sets `statusOnly`.
- `apply-actions.js:284-286`, `:396-409`: the pre-scan runs only when the list has a `hint` with `display: "panel"`
  and a message; every other hint takes the old toast path. Only `eh_lodge:382` uses `display` today (the notice
  board, on purpose). No scenario has another `display` value the new enum would reject.
- `interactions.js:1786-1792`: the copy of the generic gate (`:1566-1571`) reads `minigameData.requiresGlobal`.
  sis03's form (`sis03_cyber_insurance/scenario.json.erb:447-460`) and SC6's (`showcase_deduction_channels:768`) do
  not set it, so both open as before. It is the only caller of `startCoverageDecisionFormMinigame`.
- E2 (`deduction-model.js:288`) changes the default `boardIntro`, `clearReasons` and the summary for every deduction
  scenario, eh_lodge included, as the plan decided (1.5, 2.6). No server file changed in any of the three commits.

**Are E1's two source-match tests enough?** For E1-c's `rooms.js` line, yes: `createRoom` has no unit harness and the
line is a single guard; the dispenser half is a behaviour test. For E1-d, no (m2): the source match passes on an
inverted condition or a gate placed after the start call in another form, and a real-module harness already exists
(`test/js/interactions-dropped-locked-pickup.test.mjs:1-40` imports the real `interactions.js` over stubs). Two
cases (global unset: `gameAlert` with the `lockedMessage` and no start; global true: start called) would pin it.

## 2. T10 and the nudge rules: does anything shown before disclosure lean to guilt?

**No T10 breach and no new tell.**

- `pigeonholeUnfound` / `pigeonholeNoRecord` are built only in `byCountLine` (`deduction-model.js:429-441`), called
  only from `buildDebriefModel` (`:579`), which the view calls only for `view === 'debrief'`
  (`deduction-view.js:574-577`), which the runtime shows only once `kase.disclosed` (`deduction-runtime.js:606`,
  `:697`). The place comes from `ctx.intel[fact].deduction.routes` (`deduction-model.js:569-575`), i.e. the
  reveal-merged facts, which the server sends only after close (`deduction_case.rb:158-160`, every cell with
  `all: true`, `:269-279`). Before close, `routes` are not on the client for unearned cells, so the line cannot be
  built early. By then every status is disclosed, so naming the record place for a guilty suspect's cell reveals
  nothing the debrief does not already say. The PM-1 / PM2-1 concern (`reviews/final_R1.md:380`, `:494`, fixed at
  `:517`: the pre-disclosure nudge never names a clue) is about the board's nudge, which E2 does not touch.
- Shown before disclosure: the new `boardIntro` ("Mark everyone, then make the call below.") is the same for every
  suspect and appears only when `canSubmit` (`introLine` at `:288`: non-notes and not closed is exactly `canSubmit`,
  since `notesMode = !closed && !canSubmit`, `:275`). The new `clearReasons` legend and the reasons fieldset
  (`deduction-view.js:314-327`) list only cells the player holds (`state === 'shown'`). `clueAlreadyHeld` says only
  that the clicked object's own grants are held. None of these vary by guilt.
- E2 changed no server file, so the bootstrap before close is unchanged by construction (the plan's T10 proof).

**But the no-record line can be false (m1).** The record test is `['trigger', 'object', 'item'].includes(x.via)` with
a non-empty `place` (`deduction-model.js:573`). The schema's `via` enum is `npc, object, trigger, timer, osint, mail,
favour` (`scenario-schema.json:1744`): `item` never occurs, and `osint` and `mail` routes, which are records the
player reads, fall to "No record showed it: counting was the only way." A scan of the case files finds cells whose
only routes are `osint` (no `place`): SC2 `sc2_archivist_want`, `sc2_collector_want`, `sc2_lecturer_want`,
`sc2_caretaker_want`; SC3 `sc3_manager_handle`, `sc3_developer_handle`, `sc3_bookkeeper_handle`,
`sc3_courier_handle`; fixture A `a_delacroix_want` (npc and osint). If one of these is pigeonholed and unearned, the
debrief tells the player a public profile could not have shown it. That teaches the wrong lesson in a game about
reading public profiles. Fix: count `osint` and `mail` as records; when the record route has no `place`, use a
neutral form ("a record would have shown it directly", or name the channel: "their public profile"); drop `item`.
The plan's `npc`-means-no-record rule fits SC1's Thorne (the inspector's route is "by elimination",
`showcase_deduction_board/scenario.json.erb:825-831`) but not a witness who simply says it; that is a plan-level
judgement and is left as stated, noted here for BF-SC1's check.

## 3. The lints

- **DL42 and the lodge.** Quiet on eh_lodge at HEAD. Its only clue-granting object is the notice board
  (`eh_lodge/scenario.json.erb:380-383`), whose hint has `display: "panel"`, lines added by L4 `4b0dce648` (blame).
  The two other `triggerOnInteract` lists (`:909`, `:2135`, the keyloggers) grant no fact. The lodge's scenario file
  has no unstaged edits.
- **DL42 on fixtures A and D: true positives, not false ones.** Each of the nine objects is non-takeable, has only an
  `observations` line and a bare `grant_fact` (e.g. `test_social_deduction_d:` `d_chen_ticket`, `d_newspaper`,
  `d_volkov_bag`; `test_social_deduction_a:` `a_camera`, `a_reading_desk`). The trigger branch returns before any
  observation shows (`interactions.js:1203-1205`), so today the player sees only the "Noted" toast and never reads
  the ticket, the circled advert or the camera feed. Accept them as known warnings until each fixture's owner adds
  the one-line panel hint (the plan's hand-off); do not narrow the lint. They are warnings, so no run fails
  (`validate_scenario.rb:9150`, `:9814`).
- **DL43.** Right for fixture D (`requireGlobal: "d_last_stop"`, no `notesHow`) and for SC1 today
  (`sc1_inspector_here`); BF-SC1's `notesHow` (1.5) makes SC1 quiet. The board shows `notesHow` exactly when the
  final call waits (`notesMode` when `!canSubmit`, `deduction-model.js:275-276`), so the lint's condition matches the
  engine. The `final_call` test fixture gained a `notesHow` (`final_call/scenario.json:832-834`); only the validator
  test reads that file (grep), so no board test lost its default "The call comes later" case.
- **DL44.** Fires on SC6 only (the `referrals` knot against `t_sc6_nfa_*`), quiet on the others, as §4 predicted.
  The kind test (`w[:call] != menu_call`) and the two-suspect floors match rules 1 to 3.

## 4. Are the tests honest?

- E1-a: the four `applyActions` tests run the real module and would fail on revert (no panel, wrong toast count).
  They cover click 1, click 2, a partly new list, and a plain hint staying a toast.
- E1-b: the layout test exercises `commandBoardLayoutHtml` for both values; the call-site regex fails on revert.
- E1-c: the dispenser half is a behaviour test; the `rooms.js` half is a source match (enough, §1).
- E1-d: source match only; fails on revert but not on a wrong condition (m2).
- E2: each new assertion fails on revert: the closed board's intro (`social-deduction-board-model.test.mjs:878`), the
  renamed labels (`:881-885`, `makeCall` was not overridable), both pigeonhole lines (`:655-663`), the reasoned clause
  (`:724-727`) and the published strings (`social-deduction-runtime.test.mjs:245`, `:249`). E2-c has no test of its
  own, and needs none: its guard `if (held.length)` (`deduction-view.js:327`) is unreachable as false, because
  `popoverFor` already refuses a clear popover with no shown cell (`:151`, `:282`), and the pre-existing
  `social-deduction-board.test.mjs:304` already pins "no held clue, no reasons picker" (n1).
- L: the DL42 to DL44 cases each have a firing and a quiet case and fail on revert; the DL25/DL26 expectations gained
  the DL42 line they now co-fire with.

## Other findings

- **M1 (Major). The renameable labels cannot be used.** E2 adds `makeCall`, `confirmCall` and `clueAlreadyHeld` to
  `OVERRIDABLE_KEYS` (`deduction-strings.js:20-22`), but `#/social/deduction/strings` in the schema still lists only
  the original twelve with `additionalProperties: false` (`scenario-schema.json:1940-1958`). Setting them is a
  validator ❌ (probe above), so BF-SC1's 1.5 data ("Name the poisoner", "Give Dace the names") fails its own
  validator proof. Fix: add the three properties (`{"type": "string", "minLength": 1}`), and fix the description
  ("twelve"). EP1's four fight keys (`:19`) are missing from the schema too (pre-existing, no scenario sets them);
  adding them in the same edit is cheap.
- **m3 (Minor). The panel shows the base `observations`, not the resolved one.** `apply-actions.js:401` reads
  `objectData.observations` directly; the examine path resolves `observationVariants` through `resolveObjectField`
  (`utils/conditional-text.js:107-112`, imported at `interactions.js:16`). A panel object with variants (a tampered
  or faded clue, the tamper showcase's whole point) would show stale text. Fix: resolve it the same way.
- **m4 (Minor). The view keeps the intro after close.** `deduction-view.js:570-571` re-uses the visit's first intro
  whenever the model returns none. After a call closes the case without disclosure, the runtime shows `'board'`
  (`deduction-runtime.js:606`) and the closed board still says "Mark everyone, then make the call below.", which
  E2-a meant to remove. Fix: skip the sticky copy when `this.model.closed`.
- **n1 (Nit).** E2-c's guard is dead under the popover (above); harmless, keep or drop.
- **n2 (Nit).** Stale counts: `social-deduction-board-model.test.mjs:195` comment ("sixteen"), the schema description
  ("twelve"). E2's commit title says "review-form lock", which is E1-d's.
- **n3 (Nit).** `ambientConsumables` is a client gate only; the server's dispenser and decor-cup endpoints do not
  read it, so a hand-made request could still pour a coffee in SC1. Harmless; record it, no fix needed.
- **n4 (Nit).** The plan's E1 proof asked for one live check that a non-deduction mission's hint is still a toast.
  The unit test covers the code path; no live run is recorded in the commit.

## Severity table

| ID | Severity | Packet | file:line | Summary | Owner |
|---|---|---|---|---|---|
| M1 | Major | BF-E2 (schema) | `scenario-schema.json:1940-1958`; `deduction-strings.js:20-22` | `makeCall` / `confirmCall` / `clueAlreadyHeld` are overridable in code but a schema ❌ in data; blocks BF-SC1's 1.5 | E2 fixer |
| m1 | Minor | BF-E2 | `deduction-model.js:573` | `osint` / `mail` routes count as "no record"; `item` is not a `via`; SC2 and SC3 osint-only cells would read "counting was the only way" | E2 fixer |
| m2 | Minor | BF-E1 | `bf-e1-world.test.mjs` E1-d | Source match passes a wrong condition; a behaviour test fits the existing real-`interactions.js` harness | E1 fixer |
| m3 | Minor | BF-E1 | `apply-actions.js:401` | Panel ignores `observationVariants` | E1 fixer |
| m4 | Minor | BF-E2 | `deduction-view.js:570-571` | Sticky intro survives close (closed, undisclosed board) | E2 fixer |
| n1 | Nit | BF-E2 | `deduction-view.js:327` | E2-c guard unreachable under `popoverFor` | - |
| n2 | Nit | BF-E2 | model test `:195`; schema description | Stale counts; commit title | E2 fixer |
| n3 | Nit | BF-E1 | `dispensers.js:120`; server dispensers | Client-only gate | record only |
| n4 | Nit | BF-E1 | - | Live toast check not recorded | orchestrator |

Counts: 0 blockers, 1 major, 4 minors, 4 nits.

## Verdict

Opt-in holds for every shipped mission, T10 holds (the new debrief lines are post-disclosure only), and the three
lints match the plan's expected lists exactly, eh_lodge quiet. One major (M1) must be fixed before BF-SC1, which
relies on the renamed buttons. Not clean: a round 2 (delta) is needed after the fixes.

## Fix outcomes (round 1)

- **M1 fixed.** `scenario-schema.json` `deduction.strings` now lists `makeCall`, `confirmCall`, `clueAlreadyHeld` and EP1's four
  fight keys (and the description no longer says "twelve"). Test: `validator-social-deduction` F15, every `OVERRIDABLE_KEYS`
  row passes the schema (it follows the code's list, so a future key cannot drift again).
- **m1 fixed.** `deduction-model.js` `recordPlace`: `osint` and `mail` count as records; with no `place` the line names the
  kind (`routeOsint` "their public profile", `routeMail` "the message", new rows in `deduction-strings.js`); `item` dropped (not
  a `via`). `npc`, `favour` and `timer` routes still read "No record showed it". Test in `social-deduction-board-model` (four cases).
- **m2 fixed.** E1-d is now a behaviour test over the real `interactions.js` (stubbed imports, as in
  `interactions-dropped-locked-pickup`): global unset gives the `lockedMessage` alert and no start; global true starts; no
  `requiresGlobal` starts.
- **m3 fixed.** `apply-actions.js` panel reads `resolveObjectField(objectData, 'observations')`. Test: variant on and off.
- **m4 fixed.** `deduction-view.js` keeps the sticky intro only while `!model.closed`. Test in `social-deduction-board` (fails on revert).
- **n2 fixed** (model-test comment now "nineteen" with the breakdown). n1, n3, n4 left as recorded.
- **Fixture DL42 hits cleared** (trivial): a `display: "panel"` hint (message = the object's own observation, so the panel shows it once)
  added to `a_camera`, `a_reading_desk` (fixture A) and the seven fixture D objects. DL42 no longer fires on A or D. D keeps its
  DL43 (`d_last_stop`, no `notesHow`), a known warning for that fixture's owner.
- Tests: bf-e1-world, board-model, board, runtime, validator-social-deduction (+eval): 6 files passed, 0 failed.

## Round 2 (delta)

Reviewer: fresh, read-only (Opus 5.5), delta over fix commit `e366dbea8` against the round 1 findings above. Read with
`git show` only (no exports, no worktrees, no scratch copies; `/data` had 1.5 GB free).

**Proof run by the reviewer.** `bin/test-js` (Node 22) on `bf-e1-world`, `social-deduction-board-model`,
`social-deduction-board`, `social-deduction-runtime`, `validator-social-deduction`: 5 files passed, 0 failed. Validator
`--strict-social --no-graph --skip-ink`: fixture A has no DL42 to DL44 line; fixture D has only DL43 (`d_last_stop`),
as recorded.

### 1. M1: schema and `OVERRIDABLE_KEYS`

Closed. `OVERRIDABLE_KEYS` (`deduction-strings.js:16-23`) has 19 keys: the twelve, EP1's `fightConfirm`,
`fightConfirmFight`, `fightConfirmNotYet`, `debriefNamedByFight`, and `makeCall`, `confirmCall`, `clueAlreadyHeld`.
`#/social/deduction/strings` (`scenario-schema.json:1940-1963`) now lists all 19 (the twelve, the four at `:1955-1958`,
the three at `:1959-1961`), with `additionalProperties: false` kept. The new F15 test
(`validator-social-deduction.test.mjs:1170-1181`) imports `OVERRIDABLE_KEYS` itself and sets every row, so it follows
the code's list and fails on revert (the R1 probe's `additional properties` error contains `#/social`, which the test
greps). The new `routeOsint` / `routeMail` rows are not overridable, so they need no schema entry.

### 2. m1 to m4 and n2, by reasoning

- **m1 closed.** `recordPlace` (`deduction-model.js:572-578`) takes the first `trigger`/`object` route with a place, or
  any `osint`/`mail` route; `item` is gone. On revert the four new assertions fail (osint and mail fell to "No record",
  and `item` with a place was a record). See n5 for the wording.
- **m2 closed.** The E1-d test drives the real `interactions.js` over stubs (`bf-e1-world.test.mjs:117-135`); removing
  or inverting the gate makes `started.length` 1 on the first call, so it fails. The harness throws if a stubbed import
  specifier goes missing, so it cannot silently test a stale module.
- **m3 closed.** `apply-actions.js:402` uses `resolveObjectField(objectData, 'observations')`, which reads
  `window.gameState.globalVariables` (`conditional-text.js:107-112`); the import path is right for `systems/`. On
  revert the second half of the new test still shows "A clean tag." and fails. An object with no observations gives
  `null`, which the `typeof` check turns into `''`, as before.
- **m4 closed.** `deduction-view.js:571` adds `!this.model.closed`; `closed` is on the model (`deduction-model.js:299`).
  The author confirmed the test fails on revert.
- **n2 closed.** Model-test comment now says nineteen; schema description no longer counts. (The test title still
  says "A's twelve overridable rows", which is about A's rows and is right.)

### 3. The DL42 fix on fixtures A and D: bridge impact

The panel is `gameDisplay` (`notifications.js:1162-1200`): a full-screen `.game-confirm-overlay` (`position: fixed;
inset: 0`, `notifications.css:266-270`) that stays up until its X is clicked or Esc. While it is up, the test bridge's
`interact` and `moveToNear` return `blocking-ui` (`test-bridge/index.js:872-887`, `detectBlockingUi` hits the overlay
at the canvas centre, `test-bridge/state.js:162-180`), and so does `interactInventory` (`:1945-1946`). The fixture
bridges' `closeAny` helper only loops `while (window.MinigameFramework.currentMinigame)`, so it never closes a panel
opened with no minigame up (`t.minigame.close()` would close it first, `test-bridge/minigames.js:606-620`, but is not
called). Before the fix these objects showed a toast, which blocks nothing.

- **D: no change.** None of `bridge-deduction-d.jsonl`, `-d-end`, `-d-fail` interacts with the seven objects (the
  seven facts come from the conductor and other routes, e.g. `-d-end.jsonl:99`, `:111`). No D step needs an update.
- **A: three steps likely fail (M2 below).**
  - `bridge-deduction-a.jsonl:73-75`: the desk opens the panel; `:74`'s `closeAny` is a no-op; `:75`
    `moveToNear a_camera` (and `:76` `interact`) hit `blocking-ui`.
  - `bridge-deduction-a.jsonl:76-77`: the camera opens a second panel; `:77` calls `__ded.call('HaX')` when no
    minigame is up, which goes through `interactInventory` and is blocked. If HaX's chat opens by itself it works
    (choices go through the minigame API) and `:78`'s `closeAny` closes the panel first. Nudge toasts are counted by
    the `gameAlert` spy at call time, so the modal's toast hold should not change `:77`'s count of five.
  - `bridge-deduction-a-wrong.jsonl:58-60`: the desk panel stays up past `:59`'s `closeAny`, and `:60`'s
    `call('HaX')` is blocked, so W4 fails.
  - `bridge-deduction-a-out.jsonl`: does not touch the two objects; unaffected.
  - Fix: in each H-helper definition (`a.jsonl:3`, `:97`, `:135`; `a-wrong.jsonl:3`, `:84`; `a-out.jsonl:3`, `:38` for
    consistency) make `closeAny` loop while a minigame **or** `.game-display-dialog` is up. `:74` and `:59` then close the
    panel; add a `closeAny` before the call in `:77` if the chat does not open by itself. Not run live here (no server
    in a read-only review); a Haiku run of the three A bridges after the edit is the proof.

### 4. New findings

- **M2 (Major). Fixture A's bridges likely go red** with the new panels (above). `deduction-a` and `deduction-a-wrong`
  are in `tools/playtest/se/run-suite.sh:56`, so the train check would fail at the next milestone. A bridge edit, not
  an engine change; the panel behaviour is what DL42 asked for.
- **n5 (Nit). The debrief's names for osint and mail differ from the board's.** The board's place for an osint or
  mail route is "your research" / "your mail" (`placeResearch`, `placeMail`, `deduction-strings.js:150-151`, used by
  `routePlace`, `deduction-model.js:334-335`); the debrief now says "their public profile" / "the message"
  (`:200-201`). The shipped osint routes are forum posts (`sc2_forum`, `a_lodge_forum`, `sc3_board_public`), which may
  not be the suspect's own profile. Reusing `placeResearch` / `placeMail` ("your research would have shown it
  directly") would be consistent and always true. Post-disclosure only; no T10 effect.
- **n6 (Nit).** The E1-d harness writes a temp folder (`mkdtempSync(join(tmpdir(), 'bf-e1d-'))`) per run and never
  removes it. A few KB each; on this host it lands in `TMPDIR`.

### Severity table (round 2)

| ID | Severity | file:line | Summary | Outcome / owner |
|---|---|---|---|---|
| M1 | Major (R1) | `scenario-schema.json:1940-1963` | All 19 overridable keys in the schema; test follows the code list | Closed |
| m1 | Minor (R1) | `deduction-model.js:572-578` | osint and mail count as records; item dropped | Closed (see n5) |
| m2 | Minor (R1) | `bf-e1-world.test.mjs:117-135` | Behaviour test over real `interactions.js` | Closed |
| m3 | Minor (R1) | `apply-actions.js:402` | Panel resolves `observationVariants` | Closed |
| m4 | Minor (R1) | `deduction-view.js:571` | No sticky intro once closed | Closed |
| n2 | Nit (R1) | model test `:195`; schema description | Stale counts | Closed |
| M2 | Major (new) | `bridge-deduction-a.jsonl:74-77`; `bridge-deduction-a-wrong.jsonl:59-60` | Fixture A panels block the next move/call; `closeAny` ignores display dialogs | Open: fixture A bridge owner |
| n5 | Nit (new) | `deduction-strings.js:200-201` | Debrief route names differ from the board's | Open, optional: E2 fixer |
| n6 | Nit (new) | `bf-e1-world.test.mjs` harness | Temp folder not removed | Open, optional |

Counts: 0 blockers, 1 major (new), 0 minors, 2 nits (new); all six round 1 items checked are closed.

### Verdict (round 2)

The round 1 fixes all went in cleanly and their tests are honest. The loop **does not close yet**: M2 is new and
would turn the train check red. It is a bridge-only fix; after it, a round 3 delta (Sonnet) that checks the bridge
edit and a Haiku run of `deduction-a` and `deduction-a-wrong` showing green should close the loop.

### Round 2 fixes: outcomes

- **M2 closed.** `closeAny` in the fixture A bridge helpers (`bridge-deduction-a.jsonl`, `-a-wrong`, `-a-out`) now also closes an open `.game-display-dialog` by clicking its own `.game-modal-close` X. No bridge unit tests exist for the helper. Live: `deduction-a` 42/42 PASS and `deduction-a-wrong` 26/26 PASS (`run-suite.sh`, port 3071, one at a time). The first `deduction-a` run was 41/42: a stale A0 assertion (line 11) still expected the old `closeRoute` footer ending "Anyone you haven't named stays free." which c81b72161 had dropped from the scenario; the assertion now matches the scenario text.
- **n5 closed.** `routeOsint` / `routeMail` are now "your research" / "your mail" (as `placeResearch` / `placeMail`); the model comment and the board-model test follow.
- **n6 closed.** The E1-d harness removes its temp folder (`rmSync`) right after the module import.

## Round 3 (delta)

Sonnet delta review of 903622549 and e6444518b against the round 2 findings. Read-only apart from this section; `git show` and grep only, no exports.

### Checks

1. **M2 closed.** Every `closeAny` definition in the three A bridges has the display-dialog branch (it clicks the dialog's own `.game-modal-close`, else removes the `.game-confirm-overlay`): `bridge-deduction-a.jsonl` 3 of 3 definitions, `-a-wrong` 2 of 2, `-a-out` 2 of 2 (counts of `closeAny:` against `game-modal-close` match in each file). No panel is left unmapped:
   - `"display": "panel"` hints in scenarios: `test_social_deduction_a` (`:593`, `:604`, covered above), `test_social_deduction_d` (7, `:920` to `:1729`), `showcase_doom_bar` (`:283`, Pump No. 4), `eh_lodge` (`:382`, not a deduction fixture).
   - Fixture D: its bridges (`bridge-deduction-d`, `-d-end`, `-d-fail`) only interact with `d_door1` and never with the ticket, bag, umbrella or newspaper objects, so no panel opens and none is left blocking. They define no `closeAny`. B and C have no panel hints, and no bridge uses `display-dialog`.
   - SC7: `bridge-sc7-*` never interacts with `sc7_pump` (grep finds no reference), so the panel never opens. The pump is primed by the valve, and `bridge-sc7-fall` only asserts the toast. SC1 to SC6 use scenarios without panel hints.
   - Latent risk, not a finding: if a later bridge interacts with D's tickets or with `sc7_pump`, it will need the same `closeAny` branch.
2. **n5 closed.** `deduction-strings.js:200-201` `routeOsint` / `routeMail` read "your research" / "your mail", identical to `placeResearch` / `placeMail` (`:150-151`, used at `deduction-model.js:334-335`). The model comment (`:570`) and the board-model test follow.
3. **n6 closed.** `bf-e1-world.test.mjs:195-198` removes the temp folder in a `finally` after the import, so it is removed even if the import throws. I ran the test (PASS) and the number of `/data/tmp/bf-e1d-*` folders stayed at 5. All five are dated 02:32 to 02:37, before the fix at 02:41, so they are leftovers from earlier runs (clean them with `tools/safe-rm.sh`).
4. **A0 footer assertion matches.** `bridge-deduction-a.jsonl`'s `footerLine` now ends "... or every guest has a verdict.", identical to `closeRoute` at `scenarios/test_social_deduction_a/scenario.json.erb:940` (c81b72161, the last commit to touch that scenario). No bridge still asserts the old "stays free" text.
5. **Live results.** The 42/42 and 26/26 totals are consistent: `bridge-deduction-a.jsonl` has 42 `eval` steps and `-a-wrong` has 26. I did not re-run the live suite (it needs the shared keyless server); this is a consistency check of the author's report, not an independent run. `-a-out` was not reported live; it received the same helper edit, and its other steps are unchanged.

### Severity table (round 3)

| ID | Severity | Where | Finding | Outcome |
|---|---|---|---|---|
| M2 | Major (R2) | the three A bridges' `closeAny` | Panels block the next move or call | Closed; no other bridge opens a panel |
| n5 | Nit (R2) | `deduction-strings.js:200-201` | Debrief route names | Closed |
| n6 | Nit (R2) | `bf-e1-world.test.mjs:185-198` | Temp folder not removed | Closed |
| r3-1 | Nit (new) | `/data/tmp/bf-e1d-*` | Five leftover folders from pre-fix runs | Open, optional: clean with `tools/safe-rm.sh` |
| r3-2 | Nit (new) | `bridge-deduction-a-out.jsonl` | No live result recorded for `-a-out` after the helper change | Open, optional: one run |

Counts: 0 blockers, 0 majors, 0 minors, 2 nits (both optional).

### Verdict (round 3)

**The loop closes.** All round 2 findings are fixed and checked; round 3 finds nothing above nit. Deferred from earlier rounds is unchanged from round 2's list.
