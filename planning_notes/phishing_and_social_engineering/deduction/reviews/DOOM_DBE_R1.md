# Doom bar DB-E review, round 1 (commit `0841e5763`)

Packet DB-E: "Doom DB-E: schema and lints DB1-DB20". Reviewed read-only against `DOOM_BAR_DESIGN.md` rev 5.1
(§5 D9, §6 DB1 to DB20, the DB-E row of §7), `doom/CONTRACT.md` and `doom/schema_fragment.json`. Files:
`scripts/validate_social/doom.rb` (804 lines), `scripts/validate_social.rb:75`, `scripts/validate_scenario.rb:2635,2652`,
`scripts/generate_dungeon_graph.rb:116-127`, `scripts/scenario-schema.json`, `test/js/validator-doom.test.mjs`,
`test/js/fixtures/doom/story.ink`. Line numbers below are `doom.rb` at `0841e5763` unless another file is named (no
later commit touches these files).

**Verdict: revise.** The packet is well built. The schema landed exactly as frozen, the opt-in holds, the graph
is unchanged for every shipped scenario, and the rev 5.1 changes (DB11 at 8, DB20's independent `rfid`-with-`access`
warning) are correct. Four places disagree with the design or the engine. Three of them can give a wrong result on
an ❌, which fails the run: DB10 and DB15 per suspect, DB16 under the final call, and DB20's split-gate mirror. The
fourth, DB11's unit readout, is one character shorter than the readout the model draws.

## Proof run by the reviewer

- `bin/test-js test/js/validator-doom.test.mjs`: PASS (1 file, 80 s). `bin/rubocop` on `doom.rb` and the graph
  script: no offences.
- Schema: a script compared the fragment with the parent and commit schemas. Every `properties` and `definitions`
  entry, `actionTypeEnumAdd` (`doom_add`, `start_patrol`, `resume_patrol`, appended in order), `actionPropertiesAdd`
  and `actionTypeOnlyAdd` matches the fragment exactly. With the fragment taken out, the rest of the schema is
  identical to the parent.
- Opt-in, in process, over every `scenarios/*/scenario.json.erb` in the tree (245: the 244 tracked plus the
  untracked `probe_doom_hud` of another packet): `ValidateSocial.check` gives the same output with `Doom.check`
  stubbed to `[]` for all 244 tracked scenarios, nothing raises, and `Doom.threshold_rooms` is `[]` for each. The one
  difference is `probe_doom_hud`, which has a `doom` block. Script: `/data/tmp/scratch/ded-DBE/optin.rb`.
- Probes for the findings below: `/data/tmp/scratch/ded-DBE/probe.rb` (outputs quoted in each finding).

## Findings

| Id | Severity | Where | Finding |
|---|---|---|---|
| M1 | major | `doom.rb:507-518` (`outcome_sets`) | DB10 and DB15 read a suspect's own list **instead of** the shared one. The server runs both: `Array(stakes[key]) + Array(stakes.dig('suspects', s, key))` (`deduction_case.rb:719`, `:829`). Probe: shared `onRightGuilty` and `onWrongGuilty` each +5 at `verdict`, and suspect `a` has its own `onWrongGuilty` with only a `set_global`. That gives "❌ DB10: ... onRightGuilty (5) and onWrongGuilty (0) for a" and a DB15 warning, but the server applies 5 on both sides. So DB10 gives a false ❌ here, and the same code can miss a real leak. Fix: concatenate the two lists, as `validate_social/deduction.rb:2815` does |
| M2 | major | `doom.rb:657-661` (`other_close?`) | DB16 must count DL12's `close_routes` minus those inside the thresholds (design §6 DB16), and `close_routes` includes **the final call** when `verdicts.allowed` holds `final` (`validate_social/deduction.rb:3042`). `other_close?` finds only `verdict_close` actions and ink tags. Probe: a case with `when: "final"`, `allowed: ["final"]` and a threshold confirm offering `verdict_close` gives a false "❌ DB16: ... the case has no other close route". Fix: call `ValidateSocial::Deduction.close_routes` and drop the routes whose action sits in `doom.thresholds`, or at least add the `final` case |
| M3 | major | `doom.rb:714-730` (`split_gated?`) | The mirror of `Game#gate_splits?` builds its server-owned set from `import_names` and the deduction names only. `server_owned_global_name?` (`game.rb:204`) also holds worn-costume globals, creditOnPass credit globals, `SERVER_OWNED_GLOBAL_NAMES` and, under design §3.5 (`DOOM_BAR_DESIGN.md:908`) and DB-C's union, **the doom globals themselves**. Probe: a gate into `culvert` with `playerMayPassIf: "doom_threshold_steps"` gives no DB20 issue, but the server would refuse that threshold's unlock. That is the natural way to write such a gate, and it is the form the §5 behaviour list names ("`playerMayPassIf: "doom_threshold_<id>"` on a guard's gate splits it"). Fix: build the set as `check_gated_door_credit` does (`validate_scenario.rb:7659-7662`: worn, imported, credit, runtime names), plus `doom_level`, `doom_threshold_<id>` and the thresholds' top-level `set_global` keys (`server_set_keys`, `:402`) |
| M4 | major | `doom.rb:580-586` (DB11 `unit`) | The validator builds the unit readout as `"#{number}#{unit}"`. The model draws `"${number} ${unit}"`, with a space (`public/break_escape/js/systems/doom-model.js:111`). Probe: `max 10` with `unit: "fathom"` reads "10 fathom" (9 characters) in the model, and DB11 stays quiet. Fix: add the space to match the model. For the contract owners (DB-A, DB-B): CONTRACT §2 (`:50`) says "and `unit`" without saying whether there is a space. The design's own example `"unit": " ft"` (§2.1) comes out as `"2  ft"`, with two spaces, in the model (checked with `readout()`). Settle the space in the contract |
| m1 | minor | `doom.rb:732-750` (`openers`) | Opener (5), flag rewards: `process_door_unlock_reward` reads `target_room` first (`games_controller.rb:4686`), and the scan counts only `room_id`. A flag reward with `target_room` is not counted, so the probe (a `key` room plus a lockpick) gives a false "only opener" DB20 warning. Also, `text?(room['requires'].to_s)` (`:735-736`) counts `requires: []` as an answer ("[]") |
| m2 | minor | `doom.rb:745-748`, `:789-792` | Design DB20: other thresholds' `unlock_door`s count as openers too, "each with its own reach". The code counts any other threshold, reachable or not. Probe: two thresholds, both unreachable, both open `culvert`. DB12 warns twice, and the DB20 ❌ "can never open" does not fire |
| m3 | minor | `doom.rb:444-470` (`db8_client_confirm`, `:455`) | The `concludeRequires` half is dead code. `concludeRequires` is an object `{ tasksCompleted, globals: [..] }` (schema `definitions/objective/properties/concludeRequires`), but the check accepts only a String. Probe: a confirm's `set_global` read by `concludeRequires.globals` gives no warning. The stakes are low (the schema already calls `globals` client-reported), but the design names this case (M5) |
| m4 | minor | `doom.rb:63`, `:362`, `:437`, `:124`, `:258`, `:660` | The text scans also read authors' notes and ink comments. `each_string` does not skip keys starting with `_`, so a `_comment` that mentions `doom_threshold_<gone>` gives a DB7 ❌, and one that explains `doom_ran:` gives a DB8 ❌. The raw-text ink scans for `#doom_add` (the gate and DB3) and `#verdict_close` (DB16) also match `//` comment lines. `eh_lodge` already has `doom_add` in a `_L6_hooks` note and in an ink comment (`scenario.json.erb:2759`, `ded_l_barman.ink:10`). Neither causes a problem today, only because neither has a `#` before it |
| m5 | minor | `test/js/validator-doom.test.mjs` | Gaps found by sample mutation. These mutants survive: DB4's source-id pattern removed (the check the author chose over `propertyNames` has no test); DB4's `a.abs <= max` changed to `a <= max` (no negative case); DB11's `READOUT_MAX` 8 to 9 (no 9-character case; "Ankle deep" is 10); DB16's `other_close?` always false (no quiet case with a second route); DB18's ink half removed; DB20's server-owned-gate clause removed (only the cloner is tested); DB8's ink, `importGlobals` and confirm-warning halves removed; DB3's deduction-list half removed. Add a good and a bad case for each, and the M1 to M4 cases |
| m6 | minor | `doom/DT0_BASELINE.md` "DT7 is a paired run"; `doom/CONTRACT.md:45` vs `:180` | The DT7 evidence is not recorded: no build-log entry, no outputs in `/data/tmp/scratch/ded-DBE/`, and no `ruby -v` or gem version, which DB-A R1 m7 asked for. The reviewer's in-process check above confirms the result in substance (see question 3). Separately, CONTRACT `:45` still says the gem "has no `propertyNames`", which contradicts F1 (`:180`) and the gem itself (see the `propertyNames` section below). That line is DB-A's |
| n1 | nit | `doom.rb:648-650`, `:540` | DB14: `pauseIn: "vm"` (a string, not an array) prints "got " with nothing after it. DB10's ❌ message ends "(warning)", which reads oddly on an error line |

Counts: blocker 0, major 4, minor 6, nit 1.

## The questions asked

**1. Do the lints match the design? (sample of six, mentally mutated)**
- DB2: matches (range `start+1..max`, unique ids, pattern, ascending, no shared level). A test catches each
  mutant on the bound, the direction and equality.
- DB4: matches, plus a `reason` check that the contract implies. The pattern and negative-bound mutants
  survive (m5).
- DB11: the ❌ halves and the band half match rev 5.1. The unit half is one character short (M4). The exactly-8
  test catches the 8-to-7 mutant; 8 to 9 survives (m5).
- DB16: the unwarned-closer and `cancelLabel` halves match. The second-route half misses the final call (M2), and
  an always-false mutant of it survives.
- DB18: matches (a deduction list against a client list or an ink tag). The ink-half mutant survives.
- DB20: these all match: the credit, the missing room, `onConfirm`, the unreachable only opener, the room not
  locked, the condition, `key` with a lockpick (DB-E took the optional narrowing, as the design allows) and the
  answerless lock types. The split-gate mirror is incomplete (M3), and the opener set misses `target_room` and
  reach (m1, m2).
- Read in full and found to match: DB1, DB3, DB5, DB6, DB7, DB9 (the type list is exactly §2.1's, and `onConfirm`
  adds `verdict_close` and `show_end_screen`), DB12, DB13, DB14, DB17 and DB19. DB8 matches apart from m3 and m4.
  DB10 and DB15 pair the right twins (`onRightGuilty`/`onWrongGuilty`, `onRightClear`/`onMissedGuilty`) but read
  the wrong per-suspect lists (M1).

**2. DB11 and DB20 under rev 5.1.**
- DB11 warns only above 8 characters (`READOUT_MAX = 8`, `:24`; `>` at `:575` and `:585`). That is correct for band
  labels. Unit readouts are off by one (M4).
- DB20's `rfid`-with-`access` warning (`:786-788`) fires whenever a threshold's top-level `unlock_door` targets such
  a room. It runs before the only-opener test (`:789`) and does not depend on it, and the `access` list stays in the
  opener set (`:736`) for DB12's reach. The test proves the independence: it sets `requires: "card_a"`, which alone
  means the threshold is not the room's only opener, and the warning still fires.
- An `rfid` room with no `requires` and no `access` gives no warning (the credit test).
- Both are correct.

**3. Opt-in and DT7.** A scenario without `doom` gets no new output (the in-process check above: 244 of 244
tracked scenarios). The gate (`active?`, `:118-125`) reads only the scenario JSON and the NPC ink sources, and
`threshold_rooms` is `[]` without a `doom` object.

The partial exports (no assets, `tts_cache` or docs) are **valid for a paired diff**, for two reasons:
- Nothing DB-E changed reads those files. `doom.rb` reads the JSON, `scenarios/**/ink` and
  `scripts/action_key_table.json`; the `check_pin_locks` line and the schema read only the JSON; and the validator
  never reads `tts_cache/` or `docs/`.
- Both arms of the diff lack the same files.

These validator checks depend on assets:
- object types from `public/break_escape/assets/objects/*.png` (`validate_scenario.rb:84-91`; without the folder
  the loader returns nil and `check_common_issues` skips the type check, `:3843`);
- room-map geometry from `assets/rooms/*.json` (`:3023-3024`, `:6866-6867`, `:6902`, each skipped when the file
  is missing);
- NPC headshots in `assets/characters` (`:786`, `:810`, `:4776-4779`);
- sprite talk and viseme sheets (`:5595-5643`);
- background paths (`:5705`, a check on the path string only).

Without assets those lines change, so a partial export can prove "no diff" but its totals cannot be compared with
DT0's (DT0's export included `public/break_escape`). Any future export must keep the `.ink` sources: without them,
DB3's ink half and DL12 have nothing to read.

The schema change does alter doom-free validation in one place: `start_patrol` and `resume_patrol` join the
action enum everywhere, not only in thresholds. The engine handles both in any action list
(`apply-actions.js:576-579`), and no tracked scenario has a schema error on either (DB-A R1), so DT7 is
unaffected. Record the run (m6).

**4. The graph.** The change in `generate_dungeon_graph.rb:116-127` sits inside `if scenario['doom'].is_a?(Hash)`.
It adds nodes and edges only within that block and touches nothing else in the file. No tracked scenario has a
`doom` block (`git grep` at HEAD finds only a `_L6_hooks` note in `eh_lodge` and an ink comment). So every
shipped `dungeon_graph.*` is unchanged, including when `lock_key_diff.rb:102` or other tools run the generator.
For a doom scenario, the generator draws one `action` node per threshold, with an edge to the room's existing
`door_<room>` node. It does so only for a locked room, which is the only kind that has a door node (`:108`).
`add_node` is idempotent, so a threshold with two `unlock_door`s still draws one node.

**5. Would the tests fail if a rule were removed?** Every DB id has at least one bad case, and removing any rule's
whole method fails its test. Removing part of a rule goes unnoticed in the places listed in m5.

**A validator check rather than schema `propertyNames` for source ids.** The gem does enforce `propertyNames`:
under json-schema 6.2.0 and ruby 2.7.8, `{"propertyNames":{"pattern":"^[a-z]+$"}}` rejects `"Bad-Key"`. The
schema already uses it (`scenario-schema.json:299`, `:321`, `:446`). The author's choice is still right for this
packet, for four reasons:
- §7 says DB-E lands the frozen fragment **unchanged**. The fragment has no `propertyNames`, so adding one would
  be a contract change for DB-A.
- The DB4 check gives a readable error with a rule id.
- It runs in the same ❌ path, so it fails the run just as a schema error would.
- A schema rule on top of it would print the error twice.

The cost is that tools that read only the schema (editors) do not see the rule. If DB-A adds `propertyNames` to
the fragment in a later revision, either keep DB4's check and accept the duplicate line, or drop DB4's. Either
way the check needs a test (m5), and the reason given at CONTRACT `:45` should be corrected (m6).

## Recommended order for the fixer

1. M3 and M1 first: they decide whether a real scenario's door or verdict works.
2. Then M2, and M4 once the contract settles the space (the model's behaviour is the safer default).
3. Then m1 to m5, with their tests.
4. Record the DT7 run (m6).

## Outcomes (fixer round, "Doom DB-E R1 fixes")

Files: `scripts/validate_social/doom.rb`, `test/js/validator-doom.test.mjs` (73 to 93 tests, plus two ink fixtures
`test/js/fixtures/doom/story_assign.ink` and `story_comment.ink`), `doom/CONTRACT.md`.

| Id | Outcome |
|---|---|
| M1 | Fixed. `outcome_sets` gives a suspect the shared list plus its own (the server runs both); the shared scope is unchanged. Tests: a false DB10 error, a missed DB10 leak, a false DB15 warning |
| M2 | Fixed. `other_close?` counts the final call (`verdicts.allowed` holds `final`). Tests: final call quiet, outside `verdict_close` quiet (the existing two-route error cases still fire) |
| M3 | Fixed. `split_gated?` uses `server_owned`: imports, worn globals, creditOnPass credit globals, `se_captures`, `doom_level`, `doom_threshold_<id>` and the thresholds' `set_global` keys, plus the deduction names. Tests: gate on `doom_threshold_steps`, `doom_level`, a threshold key (errors) and a client-writable global (quiet) |
| M4 | Fixed. DB11 counts value, space, unit (`"10 fathom"` is 9). The model JS (`doom-model.js` readout) and Ruby (`DoomModel.readout`) already rendered the space and agree; a test renders both and checks `10 fathom`. CONTRACT section 2 now says: value, one space, unit (author `unit: "ft"`, not `" ft"`) |
| m1 | Fixed. `target_room` on an `unlock_door` counts (it wins over `room_id`); `requires: []` is no answer. Test |
| m2 | Fixed. Another threshold's `unlock_door` is an opener only when that threshold is reachable. Test |
| m3 | Fixed. DB8's client-confirm warning reads `concludeRequires.globals`. Test |
| m4 | Fixed. `each_string` skips `_` note keys; ink scans drop `//` lines and `/* */` blocks (`strip_ink_comments`). Test with `_note` keys and a comment-only ink file |
| m5 | Tests added: DB4 id pattern and `-max` bound, DB11 9 characters, DB16 second route, DB18 ink half, DB8 ink half and `importGlobals`, DB3 deduction-list half. (DB4 `a.abs` and DB11 8 to 9 mutants now fail; the `abs` case is -101 and -100.) |
| m6 | CONTRACT line 45 corrected (the gem does enforce `propertyNames`; the fragment has none, so DB4 checks the ids). DT7 run record below |
| n1 | Fixed. DB14 `pauseIn: "vm"` prints `got "vm"`; DB10's message ends "which makes this a warning" |

Proof: `bin/test-js test/js/validator-doom.test.mjs` passes 93 of 93 (the original 73 unchanged). With the old
`doom.rb` loaded over the new one (scratch copy, `git show 0841e5763:` form, `-r` hook), 13 of the 20 new tests fail:
M1 (3), M2 (1), M3 (3), M4 (1), m1, m2, m3, m4 and n1; the other seven m5 tests are coverage for mutants and pass on
both. `bin/rubocop scripts/validate_social/doom.rb`: no offences.

**DT7 run record (m6).** Tool versions for every run above: `ruby 2.7.0p0 (2019-12-25 revision 647ee6f091)
[x86_64-linux-gnu]` at `/usr/bin/ruby` (`RBENV_VERSION=2.7.8` set in the shell but the rbenv shim is not the `ruby` on
the PATH here), `json-schema 6.2.0`, node v22.11.0. Corpus sample (scratch `/data/tmp/scratch/ded-DBE-r1/`, no
exports): 30 shipped scenarios (every 12th `scenarios/*/scenario.json.erb` plus `eh_lodge` and the deduction
scenarios) run through `ValidateSocial.check` in process with the old and the new `doom.rb`: the outputs are
identical, and no scenario without `doom` gives a `DOOM:` line (0 in total). The sample list also held 19 directory
names from a loose `ls` that did not parse (the same `ENOENT` in both arms); they add nothing. Files:
`corpus_old.json`, `corpus_new.json`, `sample.txt`, `corpus.rb`, `hook.rb`.

## Round 2 (delta, fix commit `212c5c4cb`)

Read-only delta review of `scripts/validate_social/doom.rb`, `test/js/validator-doom.test.mjs` and `doom/CONTRACT.md`
at `212c5c4cb` (no later commit touches them). Line numbers are `doom.rb` at that commit. Scratch:
`/data/tmp/scratch/ded-DBE-r2/` (old `doom.rb` from `git show 0841e5763:`, no exports). The shared tree held other
sessions' uncommitted edits to `validate_social/deduction.rb` and `validate_scenario.rb` during the runs; both arms
saw the same tree.

**Verdict: the loop closes.** M1 to M4, m1 to m6 and n1 are fixed. Two minors and three nits remain; none
changes whether a run passes, so they can go in a later tidy-up.

### Proof

- `bin/test-js test/js/validator-doom.test.mjs`: 93 of 93 pass. With the old `doom.rb` loaded over the new
  one (`RUBYOPT=-r hook.rb`): 80 pass, **13 fail**, exactly the author's list: tests 74 to 76 (M1), 77 (M2),
  79 to 81 (M3), 83 (M4), 85 (m1), 86 (m2), 87 (m3), 88 (m4), 89 (n1). The 7 that pass on both arms are 78, 82, 84
  (the quiet and guard cases for M2, M3, M4) and 90 to 93 (m5). The author's note calls all seven "m5 tests"
  (r2-n1).
- `bin/rubocop scripts/validate_social/doom.rb`: no offences.
- Opt-in, five scenarios rendered with `render_erb_to_json` and run through `ValidateSocial.check` with the old
  and the new `doom.rb` (`optin.rb`): `m01_first_contact` 0 issues, `m05_insider_trading` 0, `eh_lodge` 7,
  `showcase_deduction_board` 3, `test_gate_tailgate` 0. The outputs are byte-identical across the arms, there are 0
  `DOOM:` lines, and `threshold_rooms` is empty for each. `eh_lodge`'s `doom_add` note and ink comment still stay
  quiet, now for a second reason too (m4). One caveat on the author's corpus: 19 of its 49 entries were `ENOENT`
  or ERB failures (including `m01_first_contact` and `lab_exploitation`, because its ERB fallback parses raw
  text). This run covers `m01_first_contact` properly.

### The fixes, checked

| Id | Check |
|---|---|
| M1 | `outcome_sets` (`:514-525`) concatenates shared and own, in the server's order (`deduction_case.rb:719`, `:829`). This holds both for a suspect with only a shared list and for one with only its own list. Tests 74 to 76 pin it (all fail on the old code) |
| M2 | `other_close?` (`:666-671`) counts `verdicts.allowed` holding `final`, as `close_routes` does (`validate_social/deduction.rb:3045`; the server reads the same array, `deduction_case.rb:662`). Test 77 pins it. Test 78 keeps a `verdict_close` inside the thresholds from counting |
| M3 | `server_owned` (`:726-737`) matches `Game#server_owned_global_name?` (`game.rb:205-211`): worn, imported, creditOnPass credit and `se_captures`. The doom names (`doom_level`, `doom_threshold_<id>`, threshold `set_global` keys) equal `Doom.doom_global_names_in` (`app/models/break_escape/doom.rb:84-94`), and the deduction names are added at `:746`. Probe: a creditOnPass `setGlobal` gate gives the ❌. Tests 79 to 81 pin the doom names (r2-m2 covers the rest) |
| M4 | DB11 (`:592-593`): value, a space, then the unit, with no space when the unit is empty. Both models already render this: `doom-model.js:111` (`d.unit ? ' ' + d.unit : ''`) and `doom_model.rb:121-124` (`d['unit'].to_s.empty?`). Probe readouts from the Ruby model: `10 fathom` (9), `100 ft` (6), `25.00 m` (7), and an empty unit giving the bare number. Test 83 pins the count (and that 8 stays quiet), and test 84 renders both models. CONTRACT §2 now settles the space |
| m1 | `target_room` wins over `room_id`, and `requires: []` is no answer (`:762-769`). Test 85 |
| m2 | An unreachable threshold is not an opener (`:774-780`). Test 86 |
| m3 | `concludeRequires.globals` is read (`:463-464`). Test 87 |
| m4 | `_` keys are skipped (`:65`). `strip_ink_comments` (`:97-99`) is applied in `ink_texts`, so the gate, DB3, DB8, DB16, DB18 and the `unlock_door` tag scan all ignore comments. Test 88 |
| m5 | Tests 90 to 93, plus 78 and the M tests. The R1 mutants now die: DB4 pattern, `abs`, DB11 8 to 9, DB16 always-false, DB18 ink half, DB8 halves, DB3 deduction half |
| m6 | CONTRACT `:45` is corrected and the DT7 record is written (but see r2-n3) |
| n1 | Fixed (`:548`, `:659`) |

### The Ruby note

**It does not matter for this packet.** There is no rbenv on this machine (`~/.rbenv` is absent and `rbenv` is not
on the PATH), so `.ruby-version` (2.7.8) and `RBENV_VERSION` are read by nothing. Every run here, including the
JS tests that spawn `ruby` from the PATH, uses `/usr/bin/ruby` 2.7.0p0 with the system gems (json-schema 6.2.0).
2.7.0 and 2.7.8 are patch releases of the same language. `doom.rb` uses nothing newer than 2.7 (`filter_map`,
`to_h` with a block), and rubocop checks against its configured target, not the interpreter.
`ValidateSocial.check` does not use json-schema at all. BE0's trains, on their own Ruby, see the same pure-data
output. Only a different json-schema version there could change schema lines, and DB-E's schema change already
matches the fragment exactly.

### New findings

| Id | Severity | Where | Finding |
|---|---|---|---|
| r2-m1 | minor | `doom.rb:536-556` (DB10/DB15 over `outcome_sets`) | The concatenation is right, but a leak in the **shared** list is now reported once per scope. Probe: shared +5/+20 at `verdict`, and suspects `a` and `b` each with an own list holding only a `set_global`. That gives three identical ❌ lines, "for shared", "for a" and "for b". The suspect lines blame a suspect whose own list did not cause the leak. Pass or fail is unchanged. Fix: skip a suspect scope when its own lists add no `doom_add` to that twin pair (its totals then equal the shared ones) |
| r2-m2 | minor | `test/js/validator-doom.test.mjs` (M3 tests) | Only the doom names in `server_owned` are tested. A mutant that drops the creditOnPass loop, the worn-globals line or `se_captures` survives. The probe shows the credit half works. Add one gate case each for a creditOnPass `setGlobal` name and a worn global |
| r2-n1 | nit | Outcomes "Proof" paragraph above | The 7 tests that pass on both arms are 3 guard tests for M2, M3 and M4 (78, 82, 84) plus 4 m5 tests (90 to 93), not "seven m5 tests". The 13 failing tests are listed correctly |
| r2-n2 | nit | `doom.rb:539`, `:669` | A malformed `social.deduction` (an array) raises a `TypeError` from `Hash#dig`. The first one is R1 code, and the fix's `other_close?` adds a second of the same shape. The schema rejects such a scenario first, and `report.run_check('social', …)` (`validate_scenario.rb:9693`) contains the raise, so this costs only the social lines for a broken file. Optional: guard with `is_a?(Hash)` as `outcome_sets` does |
| r2-n3 | nit | DT7 record above; R1 "`propertyNames`" paragraph; `DEDUCTION_BUILD_BRIEF.md` "Ruby" bullet | The DT7 record states the interpreter correctly (2.7.0p0). R1's own paragraph says "ruby 2.7.8", which was the same `/usr/bin/ruby` 2.7.0p0. The brief's `RBENV_VERSION=2.7.8` advice has no effect on this machine. For the brief's owner: say that `/usr/bin/ruby` 2.7.0p0 is what runs |

Counts: blocker 0, major 0, minor 2, nit 3. **The loop closes.** r2-m1 and r2-m2 can go in DB-E's next touch or a
tidy-up packet; they do not block landing.

### Round 2 minors: outcomes (Doom minors commit)

- **r2-m1 fixed.** `doom.rb` reads `social.deduction.verdicts` through `verdicts_cfg`, which returns `{}` for any non-object (db10_15, `other_close?`); a malformed case reports its own errors and never raises. Tests: five `social.deduction` shapes and a string `social`. Against the old `doom.rb` (scratch copy): 5 fail.
- **r2-m2 fixed (tests).** One DB20 gate case each for a creditOnPass `setGlobal` name, a worn-costume global and `se_captures`. Each mutant (loop, worn line, `se_captures` removed from `server_owned`) fails its test.
- **r2-m3 fixed.** A suspect scope whose DB10/DB15 inputs equal the shared list's is skipped, so a shared-list leak is one error, worded "the shared outcome list". A suspect's own leak is still reported by name. Test: two suspects with own lists, one error. Old `doom.rb`: fails.
