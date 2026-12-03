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
