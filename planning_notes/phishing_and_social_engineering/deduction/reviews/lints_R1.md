# Lint review R1 (P10-C1, P10-C2a, P10-C2b)

Reviewer: fresh read-only reviewer. Reviewed at HEAD 12ca18013. Files read via `git show HEAD:<path>`.

## Findings

Static review of `scripts/validate_social/deduction.rb` (3118 lines at HEAD), `scripts/validate_social/triggers.rb`,
the C1 schema and validator wiring, against §8's DL rows and §4.10. Tests run at HEAD: validator-social-deduction,
-schema and -triggers all pass (1/1 files each). Probes live in the scratch folder `ded-lintR1/`.

### F1 (major) DL14 rejects the verdict action's default `value` and `kind`
`scripts/validate_social/deduction.rb:1056-1073` (`dl14_verdict`). The key table makes `value` and `kind` optional
(`verdict: required [suspect], optional [value, kind]`), the runtime defaults them (`apply-actions.js:693-694`: value
`guilty`, kind `act`, or `trust` for `clear`), and DL12's own delivery check counts `value: nil` as an `act` route
(`deduction.rb:2777`). DL14 instead errors on the short form.
Failing input (probe `ded-lintR1/probes/p1.rb`, trust/ fixture, `act` added to `allowed`): a confirm_action whose
onConfirm is `{ "type": "verdict", "suspect": "ded_b_okoro" }` gives
"verdict action on 'ded_b_okoro' has value '': it must be guilty or clear" and "... has kind '', which is not a verdict
kind". With `value: "clear"` and no kind: "is clear but kind ''" and "has kind ''". The messages also print an empty
string, which tells the author nothing.
Fix: resolve the defaults first (`value = a['value'] || 'guilty'`; `kind = a['kind'] || (value == 'clear' ? 'trust' : 'act')`),
error only on a value present and not in the enum, then run the kind checks on the resolved kind. Add the short form to
the trust/ cases.

### F2 (major) *Free* lines count a knot that only an event mapping opens; DL8 then errors on a fair case
`deduction.rb:1814-1826` (`free_lines`): a knot nothing diverts to is free. Entry knots an NPC's `eventMappings`
(`knot:`) open on a late event, knots reached only by a thread (`<- knot`; `DIVERT` reads `->` only) and the debrief
knots all count as free, so a code or `#give_item` said there is *given freely* (`code_given?` :1967, `freely_given`
:1941, `npc_unlocks?` :1976, `npc_grant_open?` :2001).
Failing input (probe p1.rb, good/): drop Lindqvist's gated `{b_heard_alarm}` choice and open `alarm` from an event
mapping instead (`eventPattern: global_variable_changed:b_heard_alarm, knot: alarm`). The code is exactly as gated as
before, yet: "DL8: the opening rooms make 1 of 4 suspects guilty ..." and "DL8: the opening rooms decide 4 of 4
suspects; the case collapses early" (both errors). This pushes authors away from the event-driven call, which is a
good way to gate a code.
Fix: treat a knot named by any `eventMappings[].knot` (and by a mapping's `startKnot` if used) as reached through a
gate unless the mapping has no condition and its `eventPattern` fires at load; treat `<- knot` as a divert; keep a
knot with no inbound divert free only when it is the story's start (the root's first divert or `start`). Test with
this mutation.

### F3 (major) DL12's close routes read `unlock_door`'s room under the wrong key
`deduction.rb:2824` reads `a['roomId'] || a['room']`; the action's only key is `room_id` (key table
`unlock_door: required [room_id]`; `apply-actions.js:348`; `beyond_close` at :2117 reads `room_id` correctly). So a
device close (`confirm_action` with `verdict_close` and `unlock_door`) never records the room it opens, and
`dl12_ending` (:2907) warns "close route in 'confirm_action' leaves no way to the ending" on a good case whose exit
room holds the ending.
Failing input (probe p2.rb, trust/): an object whose confirm runs `[{verdict_close}, {unlock_door, room_id: b_server}]`;
`close_routes` returns `unlocks=[]` for it. Also the message names the route `'confirm_action'` (`h['id'] || h['type']`,
:2825) because the confirm hash has no id, so the author cannot tell which device it means.
Fix: read `a['room_id']`; carry the owning object's or trigger's id into `where` (walk room objects and triggers rather
than every hash). Add a case: the device close that unlocks the room holding the ending is quiet.

### F4 (major) DL32(f) ties a suspect to their clue through function words of the clue label
`deduction.rb:1521`: the words of a clue label are every word of three letters or more, so "went", "their", "this",
"for", "own", "work" all count. Probe p3.rb (good/): an object observation "Okoro left her coat on the chair and went
for a coffee." gives "DL32: object 'b_desk_note'.observations names ded_b_okoro with 'went', a word of their clue
'access_out_of_role'". Under `scenarios/test_social_deduction_*` this is an error (`dl32_issue`, :1380), so fixture
authors will fight ordinary room text. The message also prints the suspect id where the author wrote a name.
Fix: drop a stop list (articles, pronouns, common verbs) and words under four letters from label words, or use only the
clue id's words (already split and filtered, :1384) plus label nouns; print the matched name, not the id.

### F5 (blocker) DL12 wants `closeHint` under `verdicts`; the schema, server and runtime keep it at the top of the case
`deduction.rb:2800` (`dl12_when`) reads `verdicts.closeHint` (and :2801 accepts `closeRoute` in either place). The
schema puts `closeHint` and `closeRoute` on `social.deduction` itself (`scripts/scenario-schema.json:1504-1505`), and
`verdicts` is closed to `allowed, finalCall, reveal, when` (additionalProperties false). The server ships the
top-level key (`app/models/break_escape/deduction_case.rb:25` PUBLIC_KEYS) and the runtime reads
`deduction.closeHint` (`public/break_escape/js/systems/deduction-runtime.js:342`); DL10 and DL15 read it at the top too
(:1334, :1193). So an author who writes it where it works gets "DL12: when: \"anytime\" needs a closeHint" (error), and
one who obeys the lint gets a schema error and no hint in play.
Failing input: the shipped fixtures. `ruby scripts/validate_scenario.rb scenarios/test_social_deduction_a/scenario.json.erb
--no-graph` and the same for `_c` both print that error, though each sets a top-level `closeHint` (a:830, c:718). The
test fixture `test/js/fixtures/social_deduction/trust/scenario.json` puts `closeHint` under `verdicts`, which is why the
in-process tests (no schema) pass; that fixture is schema-invalid.
Fix: read `d.ded['closeHint']` and `d.ded['closeRoute']` only; move trust/'s `closeHint` to the top; add a schema run
over trust/ (or a test that the fixtures pass `validate_scenario.rb` with schema) so a lint/schema split cannot recur.

F4 addendum: the shipped fixture C already trips it. `validate_scenario.rb scenarios/test_social_deduction_c/...`
prints, as errors, "music.events[0].credits[9].text names ded_c_ahmed with 'the', a word of their clue 'quarry_trip'"
(the label's "the"), the same for credits[10] and `c_ahmed_locker`'s observations. Raised to major: it errors on
fair text in the very fixtures it guards. (C's `kit`/`field` hits on its kit-list names may be real ties; leave those.)
F1 addendum: fixture C trips F1 too: "DL14: verdict action on 'ded_c_ahmed' has value '': it must be guilty or clear"
(and novak, baptiste).

### F6 (minor) DL10's verbatim check is case-sensitive, so a "Label: text" brief line fails
`deduction.rb:1313`. Fixture A's brief writes "Keyholder: carries the brass Society key. There is only one." and its
profile text is "Carries the brass Society key. ..."; the run on `scenarios/test_social_deduction_a` gives
"DL10: profile 'keyholder' text is not in the brief" (error) for all three profiles. The plan says "verbatim
(whitespace-normalised)", so this is the letter of the rule, but the natural way to lay out a brief is
"<Label>: <text>" with the text lower-cased after the colon. The message also does not say which part (text or which
`parts` item) is missing or where to put it.
Fix: compare with the first letter case-folded (or `norm` both sides, as DL9(d) does at :2620); name the missing
string in the message ("profile 'keyholder' text \"Carries the brass...\" is not in scenario_brief").

### F7 (major) *Gate readers* miss a one-line ink conditional and every aim `unlockCondition`
`deduction.rb:2287-2302`. (1) Ink: only choice conditions and the heads of multi-line `{ ... }` blocks are read
(`parse_ink` pushes a head only when a line opens more braces than it closes, :1751-1752), so the common one-line gate
`{ b_nair_cold: -> leave }` (or an inline `{x: A|B}`) reads nothing. (2) Aims: `texts << h['unlockCondition']` then
`texts.grep(String)` drops it, because an aim's `unlockCondition` is a Hash (`{ globalVariable: ... }`, as DL22 reads it
at :777); the comment above claims aim unlockConditions are read.
Failing inputs (good/, a `cost: true` set_global of declared `b_nair_cold` in onWrongGuilty, rigidity `costly`):
probe p4.rb with Tomás's `topics` knot opening on `{ b_nair_cold: -> leave }` gives "DL9: stakes.rigidity is 'costly'
but no list holds a play-changing effect, which is 'light'" and "DL9: cost global 'b_nair_cold' is read by no gate"
(both errors); the same three lines written as a multi-line block are quiet. Probe p5.rb with the global read only by a
new aim's `unlockCondition: { globalVariable: b_nair_cold }` gives the same two errors. The same gap makes DL9(a)
miss a gate on `deduction_wrong_calls` in an aim, and feeds DL6's *progress topic* test (:2345).
Fix: in `parse_ink`, record every `{ <cond>: ...}` head on a line, closed or not (scan `/\{\s*([^{}:|]+):/`), as a
gate for that line; in `gate_readers`, read `unlockCondition` as a Hash (`globalVariable`, and any condition string it
holds) and as a string. Add both mutations to the DL9 test.

### F8 (major, verify in the browser) DL16 lets a `door_unlocked` trigger keyed on the wrong room through
`scripts/validate_social/triggers.rb:177-187`. A player's door unlock emits `{ roomId: doorProps.roomId,
connectedRoom: doorProps.connectedRoom }` (`unlock-system.js:1879-1885`), where `roomId` is the room the door sprite
stands in (`doors.js:518-520`) and `connectedRoom` the room behind it; §8's *room of a route* and
`DeductionRoutes.room_of` (`lib/break_escape/deduction_routes.rb:235`) read `connectedRoom`. A trigger written
`where: { roomId: "<locked room>" }` then likely never fires when the player opens the door from outside, and a clue
route on it is dead; DL16 is quiet, and `door_warnings` even prefers `roomId` (:180). The C1 fixture
`test/js/fixtures/social_triggers/good/scenario.json.erb:14` (`t_door`, `where: { roomId: "lab" }`) models that form as
good. Fix: warn on `on: door_unlocked` with `where.roomId` and no `connectedRoom` ("door_unlocked gives roomId as the
room the door stands in; match connectedRoom: '<r>'"); read `connectedRoom` first in `door_warnings`; change the fixture.

### F9 (minor) a crash on a malformed `stakes` drops every social lint
`deduction.rb:98-101` (`hash_at` -> `ded.dig`): `stakes` as a string, number or array raises TypeError at
`hash_at('stakes', 'suspects')` (fuzz probe `fuzz.rb`, 115 paths x 9 values: these are the only crashes). In the CLI,
`run_check` (`scripts/validator_report.rb:67-72`) turns it into "ValidateSocial could not run: TypeError ..." and
every other social and deduction message is lost. Fix: walk `keys` one at a time in `hash_at`, returning {} as soon as a
step is not a Hash.

### F10 (minor) *after a wrong call* treats every wrong-call `set_global` as setting true
`deduction.rb:2271-2273` adds the key whatever its `value`, and `gate_fails?` (:2236) then fails a `{not x}` gate. A
wrong call that resets a flag (`value: false`) gives a false DL6 "after one wrong call" warning. Fix: put a key in
`set` only when its value is `true` (or truthy), and keep a separate set of keys made false.

### F11 (minor) DL7(c) checks that a closedBy gate names the global, not that it closes
`deduction.rb:1666` and :1671: a trigger condition `globalVars.deduction_faded_x` (fires only after the fade) or an ink
print `{deduction_faded_x}` passes. Fix: for a trigger, require a `!globalVars.<g>` or `=== false` term; for ink, a
`{not <g>` / `{!<g>` choice condition or block head (parse_ink already has them).

### F12 (minor) DL16's loop warning misses a `set_global` inside `confirm_action.onConfirm`
`triggers.rb:158-166` reads the top-level actions only, though the type check recurses (:133). Fix: walk
`onConfirm` as `granted_facts` does.

### F13 (minor) DL9(h)'s victory words are case-sensitive
`deduction.rb:2525` `/COMPLETE|SUCCESS/` passes "Mission complete" and the ticker check (:2721) passes "Well played";
headers are styled in capitals on screen. Fix: add `/i`.

### F14 (minor) *opening rooms* never opens a nested locked container
`deduction.rb:1917-1919` (`each_container`) yields only a room's top-level objects, so a locked box inside an open
cupboard never joins `open_ids` even when its key is loose: its facts drop out of the opening facts and DL8 can miss an
early collapse (the safe direction, but DL32(e)/(f) then also see those cells as unearned at the start). Fix: walk
`contents` of open containers as `loose` does.

### F15 (major) test gaps that let F1, F3, F5 and F7 through
`test/js/validator-social-deduction.test.mjs`: (1) no case runs a fixture through the schema, so trust/ carries a
schema-invalid `verdicts.closeHint` (F5); add one `validate_scenario.rb` run (schema on) over each small fixture, or
over the four `scenarios/test_social_deduction_*` once they land, asserting no DL error. (2) No fixture authors
`favours`, `escalation`, per-suspect `stakes.suspects`, a `timer` route, or an `act`/`accuse` verdict action, so the
favour pass of `facts_at`/`reach_sets`, DL32(d) and DL14's verdict checks run only on mutations, and the short verdict
form (F1) and the device close (F3) are never tried. (3) No case for a one-line ink gate or an aim `unlockCondition`
as a gate reader (F7), nor for an event-mapping entry knot (F2). (4) Invariant 8 has no in-file case: add one run of
`ValidateSocial.check` on a scenario with a top-level `triggers: []` and no `social`, asserting `[]`, and one with
`social: {}` asserting the pre-Phase-10 output (the corpus diff covers shipped scenarios, not these edges).
Not a finding: the C1/C2a/C2b build-log corpus diffs (0 changes over 230 scenarios) and my reading of the hooks support
invariant 6/8: `Deduction.check` returns at :41 with no board and no block, `Triggers.check` adds nothing without a
`triggers` key unless an object's `triggerOnInteract` grants a fact (none shipped), and `server_owned_names` returns
`[[], []]` without the block. One cost: `boards` reads every NPC's ink files on every scenario (:232-252) to look for a
launch tag.

## Fixture status seen in passing (not lint bugs)
`scenarios/test_social_deduction_a`: DL32 errors for `ded_a_handler`'s eventMappings reading `se_intel_a_*` (plan
asks for `onEarn`); `_c`: DL9(k) warnings for `at: "verdict"` actions without `_why`. Both look like fixture work in
progress, not lint faults. `_b` prints no deduction line.

## Counts

| Severity | Count | Findings |
|---|---|---|
| blocker | 1 | F5 |
| major | 7 | F1, F2, F3, F4, F7, F8, F15 |
| minor | 7 | F6, F9, F10, F11, F12, F13, F14 |
| total | 15 | |

## Round 1 outcomes (lint fixer, P10-C2b)

Commits on `build/deduction`: 961545e9c (fixes), the test commit after it, and the records commit. Each finding has a
test in `test/js/validator-social-deduction.test.mjs` (lines 975 to 1225) or `validator-social-triggers.test.mjs`
(254 to 272) that fails on the pre-fix code (checked against `git archive 961545e9c^ scripts lib` in a scratch copy:
16 of the 17 deduction cases and both trigger cases fail there; the invariant-8 case is coverage only and passes both).

| # | Outcome | Where |
|---|---|---|
| F1 | Fixed: value and kind default as apply-actions.js does (guilty; trust for clear, else act); only a present bad value errors, printed with inspect | `deduction.rb:1079` (dl14_verdict); test 975 |
| F2 | Fixed: entry knots are the root, `start`, the NPC's `currentKnot` and a knot an unconditioned `game_loaded` mapping opens; any other knot nothing diverts to is gated; `<- knot` counts as a divert | `deduction.rb:1864` (entry_knots), `:1885` (free_lines, now takes the NPC); test 990 (the reviewer's mutation is quiet; the same knot on `game_loaded` still collapses) |
| F3 | Fixed: reads `room_id`; `where` names the owning object or trigger (each_hash_owned) | `deduction.rb:2891` (close_routes); test 1006 |
| F4 | Fixed: label words are content words of four letters or more less `TIE_STOPWORDS`; clue-id words drop the stop list too; the message prints the name the text used | `deduction.rb:24`, `:1568` (label_words), DL32 hooks; test 1018; the existing DL32 case now expects "names Okoro" |
| F5 | Fixed: DL12 reads `closeHint` and `closeRoute` on `social.deduction` only; trust/ fixture moved its closeHint to the top (schema-valid); the two DL9 test mutations moved too | `deduction.rb:2882`; `test/js/fixtures/social_deduction/trust/scenario.json:786`; tests 1030 and 1140 (schema run over all five small fixtures) |
| F6 | Fixed: the first letter may change case; the message names the profile key (`text` or `parts.items[i]`), the text and where the brief lives | `deduction.rb:1341` and brief_where; test 1039; DL10 case updated |
| F7 | Fixed: parse_ink records every `{ cond:` head on a line (`inline`), read by gate_readers; an aim's Hash unlockCondition gives its `globalVariable` | `deduction.rb:1800`, `:2374`; test 1049 (both of the reviewer's probes; an unread cost global still errors) |
| F8 | Fixed (settled from the code, engine payload unchanged): `unlockTarget` emits `door_unlocked` with `roomId: doorProps.roomId, connectedRoom: doorProps.connectedRoom` (`unlock-system.js:1879-1885`); `doors.js:518-526` sets `roomId` to the room the sprite is built in and takes the lock from `connectedRoom`'s data, so the locked room is `connectedRoom`. `door_unlocked_by_npc` gives the opened room as `roomId` (`unlock-system.js:1139`). DL16 now warns on `door_unlocked` with `where.roomId` and no `connectedRoom` ("match connectedRoom: '<the locked room>'") and reads `connectedRoom` first for the NPC-opener warning; the C1 fixture's `t_door` now keys on `connectedRoom` | `triggers.rb:187`; `test/js/fixtures/social_triggers/good/scenario.json.erb:14`; test triggers 254. Not checked in a browser |
| F9 | Fixed: hash_at walks one key at a time and returns {} at the first non-Hash | `deduction.rb:108`; test 1073 |
| F10 | Fixed: only a truthy set_global joins the after-wrong set | `deduction.rb:2352`; test 1080 |
| F11 | Fixed: a trigger or timer condition must hold `!globalVars.g`, `g === false` or `g !== true`; ink must test `{not g`, `{!g` or `g == false`. The old message text is kept as the prefix | `deduction.rb:1708`; test 1096 |
| F12 | Fixed: the loop warning walks `confirm_action.onConfirm` at any depth | `triggers.rb:169` (loop_actions); test triggers 263 |
| F13 | Fixed: case-insensitive, with a word boundary so "incomplete" is not a victory word | `deduction.rb:2606`, `:2802`; test 1112 |
| F14 | Fixed: each_container descends into an open container's contents (a locked one once it is open) | `deduction.rb:1988`; test 1119 |
| F15 | Fixed: schema run over every small fixture (1140); favours, escalation and per-suspect stakes on trust/ (1178); short verdict form (975); device close (1006); one-line gate and aim gate (1049); event-mapping entry knot (990); invariant 8 edges (1166: `triggers: []` with no social gives [], `social: {}` adds nothing); the four shipped fixtures through the CLI with `--strict-social` (1210). A `timer` route case is deferred: no small fixture carries a timer route and building one is fixture work |

The two "fixture status" notes: `_a`'s DL32 hook errors and `_c`'s DL9(k) warnings no longer appear on the current
fixtures (fixture work since the review). After these fixes `validate_scenario.rb --strict-social` prints no DL line
on any of `scenarios/test_social_deduction_{a,b,c,d}`.

## Round 2 (fresh read-only reviewer)

Reviewed at HEAD 9592872af. Fixes read from 961545e9c (code), a90bda9ab (tests), 5c69f2f8b and 777932dcc (records);
X6 from 357db20bc. Probes and logs in the scratch folder `ded-lintR2/`.

**Proof.** `bin/test-js` (Node 22): validator-social-deduction, -schema, -triggers, -osint,
validator-schema-known-keys, validator-access-social: 6 of 6 files pass (deduction 74/74, triggers 15/15 under
`node --test`). Rails `test/unit/scenario_schema_test.rb schema_walk_test.rb author_notes_test.rb` (the shared schema
resolver the server walks): 36 runs, 0 failures. `validate_scenario.rb --strict-social --no-graph`: `test_social_deduction_a`
0 errors/4 warnings, `_b` 0/1, `_c` 0/6, `_d` 0/1; shipped `ca05_signin_pages` 0/7, `ca11_misdirected_data` 0/1.

**Invariant 6 (shared code).** Corpus diff: `validate_scenario.rb <s> --no-graph` over all 236
`scenarios/*/scenario.json.erb`, with `scripts`+`lib` at 961545e9c^ against HEAD (the only other script change in that
range is K-C's two log-filter keys in `minigame-data-schemas.json` and the X9 dialoguelint fix, which the validator does
not run here), on the same scenario files. Output changes on 3 files only: `test_social_deduction_a`, `_c`, `_d` (the
deduction lint fixes, and `_d`'s three unknown-field warnings on `commandBoard`/`reason` gone). The 233 other scenarios,
including every shipped mission, print byte-identical output. Checked the loosenings one by one:
- `validate_scenario.rb:3364`: `at`/`cost` are added to the allowed keys only for a list whose path starts
  `social/deduction/`; elsewhere `check_action_keys` still flags them per action type.
- `scenario-schema.json:1208-1222` (action): no duplicate key (the file parses with a duplicate-key hook); the action
  stays `additionalProperties: true`, so the new keys only silence `check_unknown_fields`, and the per-type key table in
  `check_action_keys` still catches `npc`/`global`/`reason`/`leave`/`npcs` on a type that does not read them. `item`'s
  `anyOf` is flattened by `ScenarioSchema` (lib `scenario_schema.rb:130`, `:214`), so a give_item's item object is still
  walked for unknown keys and owner/capture walks still see it.
- item `commandBoard` (`:6092`): free data; no shipped scenario outside the fixtures uses it.
- `osint.rb:339` (`deduction_routed?`): returns false without `social.deduction`; a favoured suspect's other cells it
  skips are still held by DL18 (`deduction.rb:3072`, "has no route").
No shipped scenario's output changes; none needs naming.

**F8 emit sites.** `door_unlocked` is emitted in two places: `unlock-system.js:1879-1885` (`roomId: doorProps.roomId`,
`connectedRoom: doorProps.connectedRoom`; `doors.js:518-521` sets `roomId` to the room the sprite is built in and reads
the lock from `connectedRoom`'s data or the door definition matched on `connectedRoom`, `doors.js:~495-499`) and
`apply-actions.js:366` (`roomId` and `connectedRoom` both `action.room_id`). `connectedRoom` is the opened room on both,
and `objectives-manager.js:344-346` already reads it. Triggers match `where` by strict per-key equality
(`scenario-triggers.js:23-29`). `door_unlocked_by_npc` is separate and DL16 does not warn on it. The server's
`DeductionRoutes.room_of` (`deduction_routes.rb:235`) reads `connectedRoom` first. The warning is right; still not seen
in a browser.

**X1.** Schema `verdicts.required: ["when"]` (`scenario-schema.json:1504`) and DL1 (`deduction.rb:365-366`) are in.
The runtime (`deduction-runtime.js:130`) and server (`deduction_case.rb:344`) now agree on every schema-valid case. A
case with no `verdicts` at all passes both, but allows no verdict kind, so there is nothing for them to disagree on.

### Status of each finding

| # | R2 status | Note |
|---|---|---|
| F1 | Fixed, tested | test 975; fixture C's empty-value lines are gone |
| F2 | Fixed, tested | test 990, with the reviewer's mutation |
| F3 | Fixed, tested | test 1006 |
| F4 | Fixed, tested | test 1018; no DL32 line on C's credits |
| F5 | Fixed, tested | test 1030 + schema run 1140; A and C print no DL12 line |
| F6 | Fixed, tested | test 1039; A prints no DL10 line |
| F7 | Fixed, tested | test 1049 (both probes) |
| F8 | Fixed, tested (triggers 254) | emit sites checked above; browser check still owed |
| F9 | Fixed, tested | test 1073 |
| F10 | Fixed, tested | test 1080 |
| F11 | Fixed, tested | test 1096 |
| F12 | Fixed, tested | triggers 263 |
| F13 | Fixed, tested | test 1112 |
| F14 | Fixed, tested | test 1119 |
| F15 | Fixed except the `timer` route case; the deferral holds | no small fixture has a timer route, so it is fixture work |
| X1 | Fixed; DL1 tested, the schema half has no test (N2) | |
| X2 | Fixed, tested (1140) | |
| X3 | Fixed with F5 | |
| X4 | Fixed with F4 (1018) | |
| X5 | Fixed, tested (1140); scoped as above | |
| X6 | Landed separately (357db20bc, `validate_cracking.rb:265-269`, unit test); no R2-4 line on A or B | |
| X7 | Fixed, tested (1140); `_d` lost its 3 unknown-field warnings | |
| X8 | Fixed, tested (1193, including the invariant-6 case) | |
| X9 | Landed separately (3f3ce9202); its corpus note is in the build log | not reviewed here |

### New findings

**N1 (minor) DL16's NPC-opener warning ignores an opener that sets the trigger's global itself.**
`scripts/validate_social/triggers.rb:196-198`. `test_social_deduction_c` prints "trigger 't_c_bedroom_open' listens
for door_unlocked on 'c_bedroom', which NPC 'ded_c_ahmed' opens: also listen for door_unlocked_by_npc". But both
openers' ink lines (`ink/ded_c_ahmed.ink:82`, `ink/ded_c_baptiste.ink:66`) also carry `#set_global:c_bedroom_opened:true`,
the only action of that trigger (`scenario.json.erb:201-202`), so nothing is lost. (The R1 outcomes' "no DL line on any
of a–d" is no longer true for C because of this line; the same warning came from the old code.) Fix: when building
`openers`, record the globals the same ink line sets, and stay quiet when every trigger action is a `set_global` of one
of them. Test on C's shape.

**N2 (minor) X1's schema half has no test.** `test/js/validator-social-deduction.test.mjs:1133` checks only the DL1
line. Fix: in the same case, run `validate_json` on the mutated fixture and expect a `#/social/deduction/verdicts`
required-property error for `when`.

**N3 (minor, latent) the action definition's new keys are known on every action to `check_unknown_fields`.**
`scripts/scenario-schema.json:1216-1222`. The action definition is one type-agnostic property list, so `at`, `cost`,
`npc`, `global`, `leave`, `npcs` and `reason` no longer give "unknown field" anywhere. `check_action_keys` still flags
them by type on lists named in `ACTION_LIST_KEY_NAMES` (`validate_scenario.rb:3313`), but not on action lists outside
those names. No shipped scenario changes today (corpus diff above). Fix (optional): in `check_unknown_fields`, report
`at`/`cost` on an action whose pointer is not under `social/deduction`; or leave as is and add a line to the schema
description that these keys belong to deduction lists.

### Counts (Round 2)

| Severity | Open from R1 | New | Findings |
|---|---|---|---|
| blocker | 0 | 0 | |
| major | 0 | 0 | |
| minor | 0 | 3 | N1, N2, N3 |
| total | 0 | 3 | F15's timer case deferred (fixture work); F8's browser check owed |

### P10-C2b outcomes (N1-N3)

- N1 fixed: `triggers.rb` `build_openers` now records, per opener NPC, the `#set_global` names on the same ink line as `#unlock_door:<room>`; `door_warnings` stays quiet for an opener when every trigger action is a `set_global` of one of them (`sets_only?`). Tests: validator-social-triggers 'N1' (quiet; different global warns; extra non-set_global action warns).
- N2 fixed: DED_CASES in `validator-social-schema.test.mjs` has 'N2: verdicts without when' (error names `when` under `/verdicts`).
- N3 left, by design: the action definition is one flat, type-agnostic property list that `check_unknown_fields` reads through `declared_property_keys`; restricting keys by action type would need `if/then` per type in the schema, which that reader does not follow, so the schema cannot do it simply. `check_action_keys` (`validate_scenario.rb`, `ACTION_KEY_TABLE`) already restricts them by type on every list in `ACTION_LIST_KEY_NAMES` (`at`/`cost` only under `social/deduction/`); only action lists outside those names are unchecked, and no shipped scenario has one.
- Invariant 6: `validate_scenario.rb` on ca05_signin_pages(+_defend) and ca11_misdirected_data(+_defend), HEAD scripts vs these changes, outputs identical.
