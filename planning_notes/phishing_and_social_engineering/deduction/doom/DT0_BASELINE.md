# Doom bar DT0 baseline and DT1 grep (DB-A)

The "before" for DT7 (corpus diff, DB-E) and DT8 (DB-G). Design `DOOM_BAR_DESIGN.md` §5.

## Validator corpus (DT0, the part DT7 repeats)

- **Pin:** `2f8fbf66f`, run from a clean `git archive` export of that commit (scripts, lib, app, config,
  scenarios without `build_evidence/`, `public/break_escape`, bin, `tools/playtest/lib`,
  `test/fixtures/realism_catalog`, `docs/REALISM_CATALOG_INDEX.md`; no audio, video or `.jsonl`), never the
  shared tree, which gained other agents' uncommitted validator edits during the first attempt.
- **Scenarios:** all 244 `scenarios/*/scenario.json.erb` at the pin (243 before `eh_lodge` landed).
- **Commands:** `ruby scripts/validate_scenario.rb <f> --no-graph --skip-ink` (mode `v`) and
  `... --no-graph --strict-social` (mode `vs`), `LANG=C.UTF-8`, ruby 2.7.0, three at a time.
- **Outputs (scratch, not committed):** `/data/tmp/scratch/ded-DBA/dt0/{v,vs}_<scenario>.txt`, exit codes in
  `exit.txt`, one `Result:` line per run in `per_scenario.txt` (its sha1 in `per_scenario.sha1`; totals from `/data/tmp/scratch/ded-DBA/summarise.sh`). Line 1-2 of each output
  name the absolute path; DT7 compares from line 3.

| Mode | Runs | Non-zero exits | Errors (known) | Warnings | Scenarios with errors |
|---|---|---|---|---|---|
| `--no-graph --skip-ink` | 244 | 0 | 20 (20) | 1391 | biometric_breach 5, ceo_exfil 10, crypto1_captain_meow 1, crypto2_rsa_asymmetric 2, crypto3_aes_symmetric 2 |
| `--no-graph --strict-social` | 244 | 0 | 21 (21) | 1463 | the same; ceo_exfil 11 (the ink check adds the known `helper-npc.ink:169` `#give_item:keycard` error) |

The extra ceo_exfil error explains the train corpus's "21 known" against P10-B0's "20" (the train runs with
ink). A first run in the shared tree at `6bbe6f524` gave identical `Result:` lines for all 243 scenarios it
had.

## DT1 grep

`grep -rnI -E 'doom|statsWhen' scenarios/ --exclude-dir=showcase_doom_bar` at `2f8fbf66f`: **0 hits**
(`doom` covers `doom_add`, `#doom_add`, `doom_level`, `doom_threshold_`, `doom_ran:`, `doom_sent:`). The
same over `scenarios/*/build_evidence/`: 0. Case-insensitive, the only hit is base64 image data inside
`scenarios/m03_ghost_in_the_machine/build_evidence/lighting_c2/strike/session-2145.jsonl:11`, not a key.
DB-G repeats DT1 with the showcase excluded.

## Node suite, doom-free Rails files, train check

Not re-run by DB-A (host load 17 to 38 on 16 cores, and the slice 3 landing gate runs the same suites).
DT0 takes them from the slice 3 gate at `8e3684654` (worktree `/data/tmp/scratch/ded-gate-wt`, outputs in
`/data/tmp/scratch/ded-slice3-gate/`: `rails.log`, `js.log`, `train/summary.txt`). Between `8e3684654` and
`2f8fbf66f` only `planning_notes/`, `docs/`, `README_scenario_design.md`, `chat_minigame_demo` and the new
`eh_lodge` changed: no engine, test or script file.

The doom-free Rails files DB-C must keep green and unchanged (DT5, D9's runner extraction):
`test/controllers/break_escape/deduction_{bootstrap,fact,flag_reward,lock,parity,room_data,room_requests,routes}_test.rb`,
`test/controllers/break_escape/server_writes_answer_test.rb`, `test/models/break_escape/deduction_{case,finish,scenario_schema,skeleton}_test.rb`,
`test/models/break_escape/bootstrap_writers_test.rb`, and the sync tests
(`test/controllers/break_escape/sync_*_test.rb`, `test/models/break_escape/sync_ring_test.rb`).

| Part | Result at `8e3684654` |
|---|---|
| Rails (full suite, covers the files above) | _pending: the gate's `rails.log`_ |
| Node suite (`bin/test-js`) | _pending: the gate's `js.log`_ |
| Train check summary | _pending: the gate's `train/summary.txt`_ |

The orchestrator fills these three rows from the gate when it finishes.

## DT7 is a paired run (DB-A review R1 m7)

DT7 must not diff against `2f8fbf66f` itself: scenarios and validator files change before DB-E for reasons that
have nothing to do with doom. Run DT0's commands on clean `git archive` exports of **DB-E's commit and of its
parent** (or of that commit with `scripts/validate_social/doom.rb` and the guarded lines reverted), same
interpreter, same flags, both modes, and diff those two. DT0 above stays the historical record. Record
`ruby -v` and the `json-schema` gem version for both runs, because both change message text. At the pin the
runs used ruby 2.7.0 (the brief's fallback is `RBENV_VERSION=2.7.8`; check which one the validator picks).
