## 4. Data contract

### 4.1 `social.deduction`

One block per scenario. Keys starting with `_` are notes (as everywhere under `social`). The schema is
closed (`additionalProperties: false`), as the rest of `social` is (`scripts/scenario-schema.json`, the
`social` property). Packet P10-C1 adds the schema pieces:

- `social.deduction` is declared under the closed `social` block, and a root `triggers` array beside it.
- `deduction.clues`, `deduction.solution`, `deduction.stakes.suspects` and `deduction.favours` are maps keyed by
  authored ids, so they carry `x-id-map: true` (no `^_` pattern: a note key there would read as an id).
- `triggers[].where` is free data (`x-free-data: true`).
- Every other closed block gets `patternProperties: { "^_": {} }`, so `_` notes pass, as under the rest of `social`.
- `socialIntelFact` gains the optional `deduction` key (§4.2).
- `test/unit/scenario_schema_test.rb` must pass with all of it.

```jsonc
"deduction": {
  "title": "Night shift",                                    // board heading; required
  "verdictNoun": { "guilty": "Insider", "clear": "Not an insider" },   // required, both non-empty
  //   real Incident Simulations missions: "Refer to HR" / "No further action" (§3.11)
  "suspects": ["ded_b_okoro", "ded_b_lindqvist", "ded_b_haddad", "ded_b_morgan"],
  //   NPC ids from some room's `npcs` (the client registers NPCs only from rooms; a top-level
  //   `phoneNPCs` key is read by the validator alone, so a suspect there would not exist in the game).
  //   Each must also be a social.people entry with a `name`: the board, the notes (titled "Evidence: <name>" by
  //   `evidenceNoteTitle` in `systems/social-intel.js`; the fact's label when the subject has no name) and the
  //   debrief read it there.
  "slots": [
    { "id": "access",    "label": "Server room access", "perSuspect": "exactlyOne" }
  ],                                                         // perSuspect: "exactlyOne" | "oneOrMore"
  "clues": {
    "access_out_of_role": { "slot": "access", "label": "went in outside their role", "marked": false, "count": 2 }
    //  optional "countLine": authored replacement for the default count line (§6.3)
    //  optional "clause": the words the debrief's "Why" lines use for this clue (default: label, §5.1)
  },
  "profiles": [
    { "id": "insider", "label": "Insider", "text": "...", "rule": { "all": [ ... ] } }
    //  optional "parts": { "join": "any" | "all", "items": ["…"] }: the text split for display (§6.4)
  ],
  "solution": { "ded_b_okoro": "insider", "ded_b_lindqvist": null },
  //   guilty suspect -> the id of the FIRST profile (in list order) that matches; clear -> null
  "brief": { "source": "scenario_brief" },                   // or { "source": "ink", "file": "ink/<x>.ink" }
  "verdicts": {
    "allowed": ["report"],                                   // subset of accuse, report, ko, act, trust, final
    "when": "final",                                         // "anytime" | "final"
    "reveal": "end",                                         // "now" | "end"
    "finalCall": { "requiresAll": false, "requireGlobal": null }   // board submit only (§6.6)
  },
  "closeHint": "Every contact has a verdict. Use the exit phone when you're ready to leave.",
  //   shown once when every suspect has a verdict and the case is still open (§3.8); required when
  //   `when` is "anytime"
  "closeRoute": "How this case closes: use the exit phone. Anyone you haven't named stays free.",
  //   optional: shown in the board footer from the start, replaced by closeHint once every suspect
  //   has a verdict (§3.8, §6.4)
  "stakes": {
    "rigidity": "light",                                     // "strict" | "costly" | "light" (DL9)
    "disclosure": "brief",                                   // "brief" | "hidden"
    "briefText": "Anyone you name will be looked into. Anyone you don't is cleared.",
    "twistNote": null,                                       // required when disclosure is "hidden"
    "onRightGuilty":  [],
    "onWrongGuilty":  [],
    "onMissedGuilty": [],
    "onRightClear":   [],
    "suspects": { },                                         // { "<id>": { "onWrongGuilty": [...] , ... } }, run IN ADDITION
    "escalation": [ ],                                       // [ { "wrongCount": 2, "actions": [...] } ], each runs once
    "solvedTask": "b_case_solved",                           // optional: completed at close when every outcome is right, else skipped
    "scoreLine": false,                                      // true adds the score-cost suffix to the stakes line; only
                                                             //   with solvedTask under mission.json scoring "tasks" (DL9)
    "onClose": [ { "type": "complete_task", "taskId": "b_case_closed" } ],
    "retry": 0                                               // 0 (default) or 1: one "Try again" panel on a loss,
                                                             //   only with when "final" and "final" allowed (§5.5, DL9)
  },
  "favours": { },
  //   unlockFact: any cell of that suspect, the clue that opens the ask (§3.4)
  //   { "<suspect>": { "unlockFact": "<fact>", "room": "<errand room>", "item": "<item id fetched>",
  //                    "onBackfire": [ ... ], "debriefLine": "..." } }
  "tamperText": "Someone has been at the evidence.",         // toast on a fade; optional; replaces the default,
                                                             //   which names the cell (§6.3)
  "nudge": true,                                             // default true
  "voice": "plain",                                          // "plain" (default) | "pulp": the engine's string set (§6.3)
  "markedLabel": "marked",                                   // optional; the word beside the marked icon (fixture D: "cult sign")
  "earlyCollapse": { "maxGuilty": 0, "minOpen": 0.5 },       // optional; these are the defaults (DL8)
  "allowEarly": [],                                          // suspect ids exempt from DL8; needs "_why"
  "debrief": {
    "heading": "How the case stood",                         // optional; this is the default
    "closingLine": "...",                                    // optional, plain text
    "notes": [ { "suspect": "<id>", "condition": "globalVars.<g>", "text": "..." } ]   // optional; at most 12; plain text; condition: strict evaluateActionCondition
  }
}
```

Rules on the values:

- `suspects` 1 to 6, unique, each an NPC id in some room's `npcs`, and a `social.people` id with `name`.
- `slots` 1 to 4, unique ids. Clue ids match `^[a-z][a-z0-9_]*$`, `count` an integer ≥ 1, `marked`
  boolean (default false).
- A suspect holds at most one cell of any one clue (two copies of a clue are two suspects' cells).
- `profiles` 1 to 4, unique ids, `text` non-empty, `rule` as §4.3.
- `verdicts.allowed` non-empty. `final` in `allowed` requires `when: "final"`. Under `when: "final"` the
  allowed kinds are `final`, `report` and `ko` (`accuse`, `act` and `trust` land only under `anytime`; a final report is one call that names names and then
  closes the case, as in fixture B; a knockout always counts, §3.8). DL12 makes both rules errors. Under
  `when: "final"`, `reveal` must be `end` (nothing is graded before the close, DL9).
- Action lists hold `applyActions` descriptors (§5.4). Each may carry `"at": "verdict" | "close"` and, for
  `set_global`, `"cost": true` to claim it as a resource cost for DL9 (the global must then be read by a
  gate). `applyActions` ignores both keys. The keys keep these names: the runtime reads `at`, and the
  server strips underscore-prefixed keys as author notes, so `_at` would never reach the browser. They are
  legal only inside `social.deduction` action lists. The deduction lints key-check those lists themselves
  (the action key table's keys for the action's type, plus `at` and `cost`); the engine-wide
  `check_action_keys` and `ACTION_LIST_KEY_NAMES` are unchanged, and the deduction lists are not added to
  them. Every action may carry a `condition`, read with the strict `evaluateActionCondition`. No action in
  these lists is `give_item` (DL14, error): the server strips a `give_item`'s item from the bootstrap and
  accepts the grant only on its listed paths, and these lists are not on them. Items are given from ink or
  a `triggerOnInteract`.
- `favours.<s>.room` is the room of the errand, where the item the suspect asks for is (in the room or in a
  container there); DL8 places the favour route there. The errand room should not also hold that
  suspect's evidence, or the favour has no point (DL14 ⚠️).
- `debrief.notes`: each note is shown on that suspect's debrief card when its `condition` (the strict
  `evaluateActionCondition` of `utils/global-condition.js`: `globalVars.x`, `!`, `===`, `!==`, `>=`, `<=`,
  `>`, `<` against a literal, `&&`, `||`, no parentheses; globals only) is true at close; the text is fixed, authored and never
  voiced. The condition is evaluated after the close writes `deduction_outcome_<s>` (§5.5 "Closing"), so a
  note may key on an outcome (`globalVars.deduction_outcome_ded_b_lindqvist === 'wrong_guilty'`).

### 4.2 The `deduction` field on an intel fact

Every cell is one `social.intelFacts` entry. `socialIntelFact` gains one optional key:

```jsonc
"b_okoro_access": {
  "text": "The badge log puts Ngozi Okoro in the server room at 02:10. Nothing on her rota needed it.",
  "label": "Okoro: server room, outside her role",
  "subject": "ded_b_okoro",
  "source": "badge_log_terminal",
  "deduction": {
    "suspect": "ded_b_okoro",
    "clue": "access_out_of_role",
    "routes": [ { "via": "trigger", "id": "t_b_badge_log", "place": "the badge log in the server room" } ]
  }
}
```

- `subject` must equal `deduction.suspect` (DL3), so the note is titled with the suspect's name.
- The fact `text` must read true whichever route grants it (one fact, several routes).
- `routes` lists every way the fact can be granted. `via` is one of `npc` (id = an NPC whose ink has
  `#grant_fact:<fact>`), `object` (id = an object whose `triggerOnInteract` grants it), `trigger` (id = a
  `triggers` entry), `timer` (id = a timer), `osint`, `mail` (trusted, not traced), `favour` (implicit:
  the validator adds it for every cell of a suspect with a favour, placed in the favour's `room`; never
  authored). A cell whose only route is its suspect's favour authors `"routes": []`. Optional `closedBy` names the global that gates this route: `deduction_faded_<fact>` for a
  fade (§3.6), or any other declared bool global, such as a `cost: true` stake that shuts a route after a
  wrong call (fixture A's `a_lodge_suspicious`, §5.6).
  Optional `room` overrides the room the validator infers for DL8.
- `place` on a route: the player-facing name of where it is ("the badge log in the server room"), printed
  by the debrief's "from <place>" (§3.10). The client cannot look object names up (the bootstrap scenario
  strips room contents until a room loads), so the text is authored. **Required** on every `object`,
  `trigger` and `timer` route (DL18), scanned by DL15. An `npc` route without one prints the NPC's
  `social.people` name, so a witness who holds clues must be a `social.people` entry (DL18); a `favour`
  route prints "<name>'s favour"; `osint` and `mail` routes print "your research" and "your mail".
- A fact with a `deduction` field is never awarded by an item's `revealsFacts`, a `flagRewards`
  `grant_fact` or a feed post. The server holds those facts back from the bootstrap until the player earns
  them (`earned_facts.rb`, `withhold_unearned_facts!`, `withhold_feed_facts!`), so the browser would lack
  the cell and the evaluator's truth would be wrong. A cell is granted by `#grant_fact`, a `grant_fact` or
  `grant_facts` action, or a trigger (for a pickup, a trigger on `item_picked_up`). DL30 (error) enforces it.
- Reserved, not in the schema yet: `profilesFrom` (profiles found as evidence) and `profiles[].group`
  (two opposition groups with their own nouns, R1D-22).

### 4.3 The rule language and its three-valued semantics

```
Rule := { "has": <clueId> } | { "not": Rule } | { "all": [Rule, ...] } | { "any": [Rule, ...] }
      | { "markedAtLeast": <int ≥ 1> }
```

Exactly one key per node; `all` and `any` take one or more rules.

Values are `T`, `F` or `U` (unknown). For suspect `s` with held facts `H`:

- `cells(s, y)`: clue facts with suspect `s` in slot `y`. `revealed(s, y)` = those in `H`.
  `hidden(s, y)` = `|cells| − |revealed|`. `others(s, y)` = `Σ hidden(t, y)` over suspects `t ≠ s`.
- `seen(c)`: facts in `H` whose clue is `c` (any suspect). `remaining(c)` = `count(c) − seen(c)`.
- **`has c`**, with `y = slot(c)`:
  - `T` if a revealed cell of `s` holds `c`;
  - `T` if `remaining(c) > others(s, y)`: the unseen copies cannot all fit in other suspects' hidden
    cells of that slot, so one must be `s`'s (the pigeonhole step);
  - `F` if `hidden(s, y) = 0` or `remaining(c) = 0`;
  - `U` otherwise.
- **`markedAtLeast n`**: `k` = revealed cells of `s` whose clue is marked. For each slot `y`, let
  `M(y)` = `Σ remaining(c)` over marked clues `c` in `y`; `extra(y) = min(hidden(s, y), M(y))` and
  `forced(y) = min(hidden(s, y), max(0, M(y) − others(s, y)))`. `T` if `k + Σ forced(y) ≥ n`; `F` if
  `k + Σ extra(y) < n`; else `U`.
- **`not`**: `T↔F`, `U` stays `U`.
- **`all`**: `F` if any child is `F`; else `T` if every child is `T`; else `U`.
- **`any`**: `T` if any child is `T`; else `F` if every child is `F`; else `U`.
- **Suspect status**: `guilty` if any profile is `T`; `clear` if every profile is `F`; else `undetermined`.

This covers the inferences a player can make from the board: a revealed cell; a slot fully revealed; a
count used up; and too few hidden cells elsewhere for the copies still unseen. It is sound: it never gives
`T` or `F` when the full set of clues says otherwise. It is not complete: it does not chain one inference
into another (a forced clue in one cell narrowing another clue's places), and it does not reason from a
number of guilty suspects, which is why briefs must not state one (§3.1). The validator and the nudge use
these same rules, so DL8's "still open" is judged by what the board lets a player work out. With every
fact held there are no hidden cells, so every rule is `T` or `F` and the truth is always defined. The
evaluator does not use the one-cell-per-clue rule of §4.1 (it would still be sound if a suspect held two
copies), so it can stay U where the rule alone would decide; the property test of §11.1 compares it with
an oracle that allows duplicates, as the prototype does.

Worked lines (fixture B, §4.9): Okoro with only her grievance revealed has `has access_out_of_role` = U
(her access cell hidden, two unseen, three other hidden access cells), so the insider rule is U. Haddad
with `no_grievance` revealed has `has grievance` = F (her only grievance cell is not it), so she is clear.
Once both `grievance` clues are seen on Okoro and Lindqvist, `remaining(grievance)` = 0 and Morgan is clear
with her own grievance cell still hidden (count elimination). Pigeonhole case for the conformance file:
two `archive_pass` clues, one seen on Chen, and Sato's is the only pass cell still hidden: `remaining = 1 >
others = 0`, so Sato `has archive_pass` = T.

### 4.4 Globals

| Global | Type, default | Written by | Read by |
|---|---|---|---|
| `se_intel_<fact>` | bool, false | `grantFact` (existing) | ink, board, evaluator |
| `deduction_case` and the `ded_*:<id>` globals | scalars and small records, absent by default | runtime | runtime, board (not ink); listed in §4.5, not declared |
| `deduction_closed` | bool, false | runtime on close | ink, tasks, credits |
| `deduction_verdict_<suspect>` | string, `""` | runtime: `"guilty"` or `"clear"` | ink (the suspect's own lines, the unique-item choice) |
| `deduction_outcome_<suspect>` | string, `""` | runtime at reveal: `right_guilty`, `wrong_guilty`, `missed_guilty`, `right_clear` | ink (the handler's reaction), credits |
| `deduction_faded_<fact>` | bool, false | `deduction_tamper` | the gated route (trigger condition, ink) |
| `deduction_favour_<suspect>` | bool, false | runtime when a favour is done | ink |
| `deduction_decidable_<suspect>` | bool, false | runtime, with the nudge, only when `nudge` is on | ink (a fixed warning before a guess, §7.4) |
| `mission_failed` | string, `""` | `fail_mission` (the reason); a global, never an ink tag | credits and closing-card `condition`s, ink |
| `trig_fired:<triggerId>` | bool, absent until fired | the triggers module | the triggers module |

Every row except the `deduction_case` row and the `trig_fired` row must be declared in `globalVariables` and not imported (DL13).
An undeclared name is not synced to ink (`isGlobalVariable`, `systems/npc-conversation-state.js`).
These public globals are what ink, gates and credits read, and they stay as they are. They are separate
from the runtime's private saved state in §4.5 (`deduction_case`, `ded_*:<id>`, `trig_fired:<id>`), which
ink never reads and which is not declared in `globalVariables`: the server accepts any global that is not
server-owned, and `writeGlobal` needs no declaration. DL13 covers the ink-facing rows only. Design 12's
`deduction_mark_<suspect>` globals are dropped: marks are board notes that ink never reads, so they live
in `ded_mark:<suspect>` only. (A mission that wants the handler to react to the player's working theory
can add opt-in mark globals later.) The `ded_` and `trig_fired:` prefixes are unused today (grep,
2026-11-26).

### 4.5 Saved state: one small global per thing

There is no `deduction_state` object. The runtime keeps one small global per thing, so a change syncs as
one key. Ids only, no free text. These are the runtime's private state, separate from the public
globals of §4.4, and they are **not declared in `globalVariables`**: ink never reads them, and the server
accepts any global that is not server-owned.

| Global | Value | Written when | Cleared when |
|---|---|---|---|
| `deduction_case` | scalars only: `v` (1), `wrongCount` (wrong_guilty verdicts so far, for escalation), `hinted` (closeHint shown), `closed`, `debriefPending` (closed, debrief not yet finished: close-time actions still to run), `retryUsed`, `debriefSeen` | a scalar changes (the first verdict, a wrong call, the hint, `close()`, the debrief ending, a retry) | never |
| `ded_v:<suspect>` | the verdict record: `value`, `kind`, `outcome`, `revealed`, `decidedAtVerdict`, `atMs`, `deciders`, `settling`, `byCount` | at the verdict, once; once more when `revealed` flips | a retry writes `null`, which deletes the global (only `final` verdicts) |
| `ded_mark:<suspect>` | the board mark: `{ mark: "guilty", profile }` or `{ mark: "clear", because: [fact ids] }` | the player marks a suspect | the player clears the mark |
| `ded_fav:<suspect>` | `true`, favour done | the favour completes | never |
| `ded_nudged:<suspect>` | `"pending"` while the nudge toast waits for a chat to close, then `true` once shown | the suspect becomes decidable (`"pending"` if a chat is open; `true` when the toast shows) | never |
| `ded_kow:<suspect>` | `true`, first-punch warning shown | the first punch on that suspect | never |
| `ded_seen:<fact>` | `true`, fact shown on the board when it last closed (`runtime.markSeen()`) | the board closes | never |
| `ded_faded:<fact>` | `true`, fact faded | `deduction_tamper` fades it | never |
| `ded_saved:<fact>` | `true`, fact of a tamper list already held when it ran (for the debrief) | `deduction_tamper` runs | never |
| `ded_ran:<token>` | `true`; tokens are `v:<suspect>` (verdict-time actions), `e:<n>` (escalation step), `c:<suspect>` (close-time actions), `t:<task>` (solved task) and `close` (onClose) | the actions for that token start | a retry re-arms its own tokens by clearing them |
| `trig_fired:<triggerId>` | `true` | the trigger fires (§5.2) | never |

`atMs` is game time (`systems/game-clock.js`). `decidedAtVerdict` is whether the held facts already
decided that suspect when the verdict was given (for the debrief, §3.10). **What the debrief needs from
the verdict's moment is stored at that moment**, ids only, because grants are flip-only booleans with no
order (`se_intel_<id>`) and the model cannot rebuild an earlier held set: `recordVerdict` (including
`close()`'s kind `none` verdicts, which go through it with `fromClose`, §5.5) writes `decidedAtVerdict`,
`deciders` (`heldDeciders`, when the suspect was decided), `settling` (`settlingFacts`, when it was not)
and `byCount` (`[{ clue, how }]`), each computed on the held set of that moment, into `ded_v:<suspect>`.
A retry's cleared `final` verdicts drop them with the verdict.

A held nudge is not recomputed on load: `ded_nudged:<suspect>` is `"pending"` while its toast waits and
`true` once shown, and a game saved with a pending toast shows it after the load. Each write is
`writeGlobal(name, value, { openChat: false })` then `window.stateSync?.sync?.()`, as the board writes
`se_board_state` (`minigames/intel-board/intel-board-minigame.js`, the board state write).

**Sync deltas** (`docs/achitechture/SYNC_DELTAS_PLAN.md` §11). Owner: the client; the server decides
nothing from this state (grading happens in the browser and there is no server verdict route). Bound:
the number of suspects (at most 6) and of declared cell facts, plus the escalation steps, all fixed by
authoring; nothing grows with play time. One sync sends one key of tens of bytes (the largest value is
one verdict record, a few hundred bytes), never the whole case. Writes are idempotent: the first verdict
stands and the booleans are safe to repeat. The delta size is asserted in the runtime unit test and
checked in the live proof (§10.1).

### 4.6 The scenario `triggers` block (top level; installs only with a non-empty array, §4.10)

```jsonc
"triggers": [
  { "id": "t_b_badge_log",
    "on": "global_variable_changed:b_badge_log_done",        // any event name; a trailing * matches a prefix
    "where": { "value": true },                              // optional: equality on payload fields
    "condition": "!globalVars.deduction_faded_d_sato_pass",  // optional: globals only, strict evaluateActionCondition
    "once": true,                                            // default true; fired state saved as the boolean trig_fired:<id>
    "actions": [ { "type": "grant_fact", "fact": "b_okoro_access" } ] }
]
```

Payload checks go in `where` (free data in the schema); `condition` reads globals only, with the strict
`evaluateActionCondition` of `utils/global-condition.js` (`globalVars.x`, `!`, `===`, `!==`, `>=`, `<=`,
`>`, `<` against a literal, `&&`, `||`, no parentheses). `actions` is an ordinary action list (§5.4):
`at` and `cost` are not used in it, and it holds no `give_item` (DL14). A door an NPC's
ink opens (`#unlock_door`) emits `door_unlocked_by_npc`, not `door_unlocked`, so a trigger on a door that
either the player or an NPC may open listens for both.

### 4.7 Case-file pointer

`scripts/minigame-data-schemas.json`, the `case-file` entry: `modes` (`[recon, defender, scope, plan]`)
gains `deduction`; `optional` gains `allowSubmit` (boolean). A `shredder` entry is added (§5.13), with a
second key `shredded_document` carrying the same fields, because the engine opens the minigame for either
name. A
`deduction` board in a scenario with no `social.deduction` is a lint error (DL20).

### 4.8 Additions to the SE contract and docs

Made by packets P10-X1 and P10-X2 (§10), not by this plan.

- **`00` §11 member list:** `"deduction": { ... } // 12, deduction/DEDUCTION_IMPLEMENTATION_PLAN.md §4`,
  a note that clue facts carry `deduction`, and the pointers-table row `case-file` `{ mode: "deduction",
  allowSubmit? }`.
- **`00` §12 rows S16 to S25** (one line each, pointing here): S16 `social.deduction` schema and the
  fact field; S17 evaluator, grader, Ruby port and conformance fixtures; S18 scenario `triggers`; S19 ink
  tags; S20 new `applyActions` cases; S21 deduction runtime; S22 board `deduction` mode and debrief; S23
  deduction lints DL1 to DL30 (defined in this plan's §8; they are lint ids, not design-12 work items);
  S24 the board through the launch routes (§5.12); S25 deduction authoring notes, DL25 and the `shredder`
  schema entry (§5.13); Phase 10b, the optional minigame packets E3 to E12 (§10.4).
  The back-compat sentence at the end of `00` §12 gains: "see §4.10 of the deduction plan for
  what stays dormant without `social.deduction` or `triggers`".
- **`00` §13 settled values:** suspects 1–6 (fixtures 3–5); the evaluator rules of §4.3 (sound, with the
  pigeonhole step, not complete); no stated number of guilty in a brief; the first verdict on a suspect
  stands; a KO always counts; verdict kind `trust` (clear); no verdict at close means `clear` ("Not named"); the case closes only
  through a warned route; nudge on by default; marks are notes; early-collapse defaults; the banned
  player-facing terms (§3.11).
- **`00` §14 additions table:** `triggers` (engine-wide, opt-in), `mission_failed`, the `#grant_fact`
  tag, `lose_ally` (usable without `social`); `reveal_hostiles` (for a foe placed `initiallyHidden` with
  `hostile.startHostile`, DL14).
- **`README_ink_best_practices.md`:** a section on `#grant_fact`, `#verdict:<kind>[:<s>]` (incl.
  `trust`), `#verdict_close` and `#deduction_favour`.
- **SE `README.md`:** a Documents row for design 12 and this plan; Engine-work rows S16–S25.
- **`IMPLEMENTATION_PLAN.md`:** a §1 phase-table row for Phase 10 (alongside, §1 of this plan), §2.3
  back-compat rows 9–13 (§11.7 here), and a §4 pointer to §10 here.
- **`designs/12_deduction_board.md`:** the pointer at its top is already in place; P10-X1 adds "lint ids
  DL1–DL30 are defined in the implementation plan's §8".
- **`README_scenario_design.md`:** a "Deduction cases" section (§7 condensed, the lints, the fixtures as
  examples, the word "cell" defined, and the advice to split at least one slot across per-person sources
  so negative evidence has to be sought out).

### 4.9 A complete small case

Fixture B's `social` block in full (rooms, NPC records, ink and triggers are in §9.1). Checked by hand
against every lint in §8: see the note after the block.

```jsonc
// every object, trigger and timer route below also carries "place" (listed after the block); DL18 fails without it
"social": {
  "people": [
    { "id": "ded_b_okoro",     "name": "Ngozi Okoro",    "role": "Night operator" },
    { "id": "ded_b_lindqvist", "name": "Erik Lindqvist", "role": "Facilities engineer" },
    { "id": "ded_b_haddad",    "name": "Samira Haddad",  "role": "Service desk analyst" },
    { "id": "ded_b_morgan",    "name": "Gwen Morgan",    "role": "Shift supervisor" },
    { "id": "ded_b_tomas",     "name": "Tomás Rivera",   "role": "Cleaner, night shift" },
    { "id": "ded_b_security_manager", "name": "Priya Nair", "role": "Security manager" }
  ],
  "characters": {
    "ded_b_tomas": {
      "influence": { "global": "ded_b_tomas_influence", "min": -100, "max": 100, "start": 0 },
      "thresholds": [
        { "id": "wary",    "at": -20, "effects": [ { "type": "setGlobal", "global": "ded_b_tomas_wary", "value": true, "clearOnRearm": true } ] },
        { "id": "refuses", "at": -40, "effects": [ { "type": "endConversation" } ] },
        { "id": "reports", "at": -60, "effects": [ { "type": "setGlobal", "global": "ded_b_tomas_reported", "value": true } ] }
      ],
      "channels": { "person": "ded_b_tomas" },
      "syncedVars": ["ded_b_tomas_wary", "ded_b_tomas_reported", "ded_b_tomas_questions", "ded_b_tomas_kind_given"]
      //   every id-prefixed declared global his story declares as a VAR (the characters lint warns otherwise)
    }
  },
  "intelFacts": {
    "b_okoro_access":       { "text": "The badge log puts Ngozi Okoro in the server room at 02:10. Nothing on her rota needed it.", "label": "Okoro: server room, outside her role", "subject": "ded_b_okoro", "source": "badge_log_terminal",
                              "deduction": { "suspect": "ded_b_okoro", "clue": "access_out_of_role", "routes": [ { "via": "trigger", "id": "t_b_badge_log" } ] } },
    "b_lindqvist_access":   { "text": "The badge log puts Erik Lindqvist in the server room at 23:40, though cooling checks are a day job.", "label": "Lindqvist: server room, outside his role", "subject": "ded_b_lindqvist", "source": "badge_log_terminal",
                              "deduction": { "suspect": "ded_b_lindqvist", "clue": "access_out_of_role", "routes": [ { "via": "trigger", "id": "t_b_badge_log" } ] } },
    "b_haddad_access":      { "text": "Samira Haddad badged into the server room once, for a ticket she logged.", "label": "Haddad: server room, for her own ticket", "subject": "ded_b_haddad", "source": "badge_log_terminal",
                              "deduction": { "suspect": "ded_b_haddad", "clue": "access_in_role", "routes": [ { "via": "trigger", "id": "t_b_badge_log" } ] } },
    "b_morgan_access":      { "text": "Gwen Morgan's server room visits match her supervisor checks.", "label": "Morgan: server room, her own checks", "subject": "ded_b_morgan", "source": "badge_log_terminal",
                              "deduction": { "suspect": "ded_b_morgan", "clue": "access_in_role", "routes": [ { "via": "trigger", "id": "t_b_badge_log" } ] } },
    "b_okoro_device":       { "text": "A phone of Okoro's has been on the staff network during her shifts.", "label": "Okoro: personal phone on the staff network", "subject": "ded_b_okoro", "source": "b_device_list",
                              "deduction": { "suspect": "ded_b_okoro", "clue": "personal_device", "routes": [ { "via": "trigger", "id": "t_b_device_list" }, { "via": "npc", "id": "ded_b_tomas" } ] } },
    "b_lindqvist_device":   { "text": "No device of Lindqvist's appears on the staff network.", "label": "Lindqvist: no personal device", "subject": "ded_b_lindqvist", "source": "b_device_list",
                              "deduction": { "suspect": "ded_b_lindqvist", "clue": "no_personal_device", "routes": [ { "via": "trigger", "id": "t_b_device_list" } ] } },
    "b_haddad_device":      { "text": "Haddad's own laptop took a lease on the staff network.", "label": "Haddad: personal laptop on the staff network", "subject": "ded_b_haddad", "source": "b_device_list",
                              "deduction": { "suspect": "ded_b_haddad", "clue": "personal_device", "routes": [ { "via": "trigger", "id": "t_b_device_list" } ] } },
    "b_morgan_device":      { "text": "No device of Morgan's appears on the staff network.", "label": "Morgan: no personal device", "subject": "ded_b_morgan", "source": "b_device_list",
                              "deduction": { "suspect": "ded_b_morgan", "clue": "no_personal_device", "routes": [ { "via": "trigger", "id": "t_b_device_list" } ] } },
    "b_okoro_grievance":    { "text": "Okoro lost a shift-pattern appeal three weeks ago.", "label": "Okoro: lost an appeal this month", "subject": "ded_b_okoro", "source": "hr_cabinet",
                              "deduction": { "suspect": "ded_b_okoro", "clue": "grievance", "routes": [ { "via": "npc", "id": "ded_b_tomas" }, { "via": "trigger", "id": "t_b_hr_summary" } ] } },
    "b_lindqvist_grievance":{ "text": "Lindqvist filed a complaint about overtime pay last week.", "label": "Lindqvist: overtime complaint", "subject": "ded_b_lindqvist", "source": "hr_cabinet",
                              "deduction": { "suspect": "ded_b_lindqvist", "clue": "grievance", "routes": [ { "via": "npc", "id": "ded_b_tomas" }, { "via": "trigger", "id": "t_b_hr_summary" }, { "via": "trigger", "id": "t_b_complaint_copy" } ] } },
    "b_haddad_grievance":   { "text": "HR has nothing on file for Haddad.", "label": "Haddad: no grievance", "subject": "ded_b_haddad", "source": "hr_cabinet",
                              "deduction": { "suspect": "ded_b_haddad", "clue": "no_grievance", "routes": [ { "via": "trigger", "id": "t_b_hr_summary" } ] } },
    "b_morgan_grievance":   { "text": "HR has nothing on file for Morgan.", "label": "Morgan: no grievance", "subject": "ded_b_morgan", "source": "hr_cabinet",
                              "deduction": { "suspect": "ded_b_morgan", "clue": "no_grievance", "routes": [ { "via": "trigger", "id": "t_b_hr_summary" } ] } }
  },
  "deduction": {
    "title": "Night shift",
    "verdictNoun": { "guilty": "Insider", "clear": "Not an insider" },
    "suspects": ["ded_b_okoro", "ded_b_lindqvist", "ded_b_haddad", "ded_b_morgan"],
    "slots": [
      { "id": "access",    "label": "Server room access",     "perSuspect": "exactlyOne" },
      { "id": "device",    "label": "Devices on the network", "perSuspect": "exactlyOne" },
      { "id": "grievance", "label": "Recent grievance",       "perSuspect": "exactlyOne" }
    ],
    "clues": {
      "access_out_of_role": { "slot": "access",    "label": "went in outside their role", "count": 2,
                              "clause": "went into the server room outside their role" },
      "access_in_role":     { "slot": "access",    "label": "went in for their own work", "count": 2 },
      "personal_device":    { "slot": "device",    "label": "personal device",            "count": 2 },
      "no_personal_device": { "slot": "device",    "label": "no personal device",         "count": 2 },
      "grievance":          { "slot": "grievance", "label": "grievance this month",       "count": 2,
                              "clause": "raised a grievance in the last month" },
      "no_grievance":       { "slot": "grievance", "label": "no grievance",               "count": 2 }
    },
    "profiles": [
      { "id": "insider", "label": "Insider",
        "text": "Went into the server room outside their role, had a personal device on the staff network, and raised a grievance in the last month.",
        "rule": { "all": [ { "has": "access_out_of_role" }, { "has": "personal_device" }, { "has": "grievance" } ] } }
    ],
    "solution": { "ded_b_okoro": "insider", "ded_b_lindqvist": null, "ded_b_haddad": null, "ded_b_morgan": null },
    "brief": { "source": "scenario_brief" },
    "verdicts": { "allowed": ["report"], "when": "final", "reveal": "end" },
    "stakes": {
      "rigidity": "light",
      "disclosure": "brief",
      "briefText": "Anyone you name will be looked into. Anyone you don't is cleared.",
      "onRightGuilty":  [ { "type": "set_global", "key": "b_insider_named", "value": true } ],
      "onWrongGuilty":  [ { "type": "set_global", "key": "b_wrong_name", "value": true } ],
      "onMissedGuilty": [],
      "onRightClear":   [],
      "solvedTask": "b_case_solved",
      "onClose":        [ { "type": "complete_task", "taskId": "b_case_closed" } ]
    },
    "nudge": true,
    "debrief": {
      "closingLine": "The access log, the network and the HR file each cleared someone. Okoro fitted all three.",
      "notes": [ { "suspect": "ded_b_lindqvist",
                   "condition": "globalVars.deduction_outcome_ded_b_lindqvist === 'wrong_guilty'",
                   "text": "The grievance alone does not make the profile. Raising it was their right." } ]
    }
  }
}
```

The scenario brief (`scenario_brief`) contains the profile text and `briefText` verbatim and does not say
how many are guilty. Declared globals: every `se_intel_b_*` (false),
`deduction_closed` (false), `deduction_verdict_*` and `deduction_outcome_*` for the four suspects (`""`),
`b_badge_log_done`, `b_device_list_reviewed` and `b_device_list_marked` (false; the device list terminal's `reviewedVar` and `confirmedVar`, stage M2), `b_heard_alarm` (false; Tomás's alarm topic sets it and Lindqvist's ink reads it, so
it must be declared to sync between the two stories, `isGlobalVariable`), `b_insider_named`, `b_wrong_name`,
`ded_b_tomas_influence` (0), `ded_b_tomas_latched`
and the other `06` character globals the existing lints require, `ded_b_tomas_wary`,
`ded_b_tomas_reported` (false), `ded_b_tomas_questions` (0) and `ded_b_tomas_kind_given` (false) (§7.2's
sample), `deduction_decidable_*` for the four suspects (false; the nudge is on, §4.4, DL13), `b_briefed`
(false; Nair's first call is a `timedConversation`, §7.8). The runtime's own state globals (§4.5:
`deduction_case`, `ded_*:<id>`, `trig_fired:<id>`) are not declared. No tamper and
no favour, so no `deduction_faded_*` or `deduction_favour_*`. Objectives: one aim "Night shift" with `missionConclusion: true`,
`conclusionScreen: { "type": "success", ... }` (a training episode, `README_scenario_design.md` "The ending convention", the training-episode list),
tasks `b_case_solved` "Get every call right" and `b_case_closed` "Send the shift report" (titles are
player-facing from the start and must not imply a number of guilty; DL10 scans them). `mission.json` sets
`"scoring": "completion"`, as the awareness missions do (§3.9), so a wrong name does not change the score and
nothing in B says it does. Route places (§4.2; each of these route entries carries its `place`, left out of
the block above for width): `t_b_badge_log` "the badge log in the server room",
`t_b_hr_summary` "the HR summary in the cabinet", `t_b_complaint_copy` "Lindqvist's copy of his complaint",
`t_b_device_list` "the network device list in the server room" (the terminal is titled "Network device
list", §7.9); Tomás's routes print his name. The profile text names each clue its rule reads (DL23): the
`personal_device` label, and the `clause` of `access_out_of_role` and of `grievance`, which the debrief's
"Why" lines also use ("Insider: yes, went into the server room outside their role; personal device; raised
a grievance in the last month").

Hand check against §8. The clean fixture produces **no errors and no warnings**.

- DL1: six people; the four suspects are NPCs in room `npcs` (§9.1).
- DL2–DL3: two of each clue, one cell per suspect per slot, subjects match.
- DL4: one `all` of three `has`. DL5: truth Okoro guilty (all three), Lindqvist clear (no device), Haddad
  clear (in-role access, no grievance), Morgan clear (none).
- DL6: no tamper; every cell has a route that needs no KO; Tomás holds three clue topics and the alarm; he
  answers three before turning wary, four with the kind word (Q1 free, Q2 and Q3 answered before their
  costs; the alarm is a charged progress topic, so asked before the last clue topic it uses one of the
  three), with the kind word as recovery.
- DL7: no fadable fact.
- DL30: no cell fact is named by an item's `revealsFacts`, a flag reward or a feed post; every cell is
  granted by a trigger or by Tomás's `#grant_fact`.
- DL8: the HR cabinet's PIN is given freely in Nair's opening call (an ungated line of an opening-room
  NPC), so the cabinet is open from the start and its HR summary's grievance facts are opening facts. The
  server door is a PIN pad whose code only Lindqvist gives, on a choice gated on `b_heard_alarm` (set by
  Tomás's "anything odd" topic), so it is closed (§8). No key or card lies loose. Opening rooms are
  `b_office` and `b_kitchen`. Opening facts: the four grievance cells (Tomás, HR summary) and Okoro's
  device (Tomás). Haddad and Morgan clear; Okoro U (access hidden; 2
  out-of-role unseen against 3 other hidden access cells); Lindqvist U (device hidden; 1 unseen personal
  device against 2 other hidden device cells). No one guilty, 2 of 4 open: passes. B has one closed room,
  so the single-room warning does not apply (§8). (`t_b_complaint_copy` is Lindqvist's gift; his ink has the
  `#give_item`, so its room is `b_kitchen`; it adds nothing new, since Tomás grants the same fact.)
  **Every order:** the server room needs Tomás's alarm topic and then Lindqvist, so Tomás matters for
  progress, not only for clues. Before it, no subset of the opening facts decides Okoro or Lindqvist (each
  needs a server-room cell: Okoro her access, Lindqvist his device); Haddad and Morgan clear as soon as both
  grievance copies are seen (by Tomás and the gift, or by the HR summary). After it, everyone is decided.
  The alarm topic is a progress topic, not a clue topic: it is a `+ {not b_heard_alarm}` choice with no
  wary branch, so it always answers and sets `b_heard_alarm`, even when Tomás is wary (order unhappy,
  gadgets, pay, then the alarm: wary after pay, and the alarm still opens Lindqvist's choice; §9.1).
- DL9: no action changes play and scoring is `completion`, so `light` is right and no score is claimed;
  `when` is `final`, so the wrong-call warning does not apply.
- DL10: profile text and `briefText` in the brief; no guilty number, no "the insider", no "Not the
  insider" in the brief, `briefText`, `verdictNoun`, `title` or `closingLine`, nor in `mission.json`'s
  `display_name` ("Test: social deduction B, night shift", §9) or `description` (for example "A night-shift case for the security team. Not a mission.") or Nair's ink ("Name anyone the evidence supports."),
  nor in the aim and task titles ("Night shift", "Get every call right", "Send the shift report").
- DL11: no `ko`, attacks off. DL12: `report` comes from Nair's ink, each name its own choice, and the
  "That's everyone" step has a "Not yet" sibling; Tomás has a `reports` threshold.
- DL13: as listed. DL14–DL22: nothing to trip (every route room is inferred, so no "room unknown" warning;
  each slot has one cell per suspect, so DL21 is quiet; no conclusion gate, so DL22 is quiet; the
  Lindqvist note names a suspect and a declared global, so DL14 is quiet). DL23: the profile text contains
  "personal device" and both clauses, so it is quiet (`deduction/sim/mutations.js`). DL24 to DL29 (stage
  M2 rechecked them after swapping the printout for the device list terminal): no `allowSubmit` on a
  launch route; no grant on a locked object, a container or a minigame object (the HR summary is a notes
  item inside the cabinet's `contents`; the badge log terminal is a plain object; the device list grants
  through `t_b_device_list`, not `triggerOnInteract`); no command board; no dusting; no verdict trigger or
  `authVar`. All quiet. DL18: `t_b_device_list` has its `place`, and its `grant_facts` lists the four
  device facts that name it. DL8: the trigger route's room is `b_server`, inferred from the terminal's
  `reviewedVar` (§8 derived sets), the room the printout was in, so the opening and closed-room checks are
  unchanged.

### 4.10 The opt-in contract

**The gate.** Phase 10 has two switches, both read from the game's stored scenario: `social.deduction`
(an object) installs the deduction runtime, and a non-empty top-level `triggers` array installs the
triggers module. With a switch absent, its installer returns `null` before any listener, `window` write,
DOM node, global write or `import()`. A deduction-mode case file is legal only with `social.deduction`
(DL20). Everything else Phase 10 adds is either dormant (a new action type, ink tag or schema key that
does nothing until a scenario names it) or one of the engine-wide changes listed under invariant 9. A
scenario with neither switch and none of the new names behaves exactly as before on the client, on the
server, in the validator and in every test suite. Because game rows keep their own copy of the scenario, a
game created before a scenario opts in never gains the feature.

**Invariants.** Each is checked by the test named after it.

1. With no switch, `core/game.js` `create()` registers no new dispatcher listener, sets no new `window`
   property (`window.deductionRuntime` and `window.scenarioTriggers` stay `undefined`), adds no DOM
   node, writes no global and starts no `import()`. (T2, T3)
2. The new modules do nothing at import time beyond defining exports: no `window` writes, no listeners,
   no DOM, no CSS. (T3)
3. The deduction CSS is loaded only by the board's deduction branch, or every selector in it sits under
   the deduction root class, so no existing screen's styling changes. (T6)
4. Every new action type and ink tag is a new `case` label with a name no shipped scenario or ink uses,
   and each new action type gets its row in `scripts/action_key_table.json` in the same commit; no
   existing case changes behaviour. The favour item removal uses the existing `remove_item`
   (`{ "type": "remove_item", "item": "<id>" }`) unchanged, with no new option. (T1, T4)
5. Shared functions keep their behaviour when the new inputs are absent: the case-file starter
   (`options.mode || data.mode || 'recon'`, new params only when given),
   `inventoryBlockedByForcedMinigame` (the new check reads a flag that is `undefined` without the
   runtime), `readyToastTitle` (reused, unchanged). (T4)
6. The server needs no allow-list entry; it serves the new keys as authored, except that
   `filtered_scenario_for_bootstrap` removes `social.deduction.solution` with a nil-safe lookup (packet
   P10-S, which waits on AP-1). A scenario without `social.deduction` gets a byte-identical bootstrap
   payload. (T5)
7. Saved state: nothing is written to player state without a switch. With one, the runtime treats a
   missing `deduction_case`, a missing `ded_*:<id>` or `trig_fired:<id>` global, or a missing new public
   global as its declared default, so a game saved before its first verdict loads cleanly. No new state
   section is added; every write goes through `writeGlobal` and syncs as a per-key delta (§4.5). (T2, T3)
8. Validator: for every scenario without the new keys, `validate_scenario.rb` output is identical before
   and after, line for line, with and without `--strict-social`. The new hooks return `[]` at once when
   their key is absent. (T7)
9. Engine-wide changes are only these, each with its own proof: the dialoguelint `SPEAKER` fix (lands as
   its own hash after a corpus run shows no new `ERROR` line; if one appears, the hash waits and the list
   goes to the integrator for the Cyber Aware session to fix first), the `case-file` schema additions and
   the `shredder` schema entry (no shipped object fails them), and DL25/DL26 over every scenario's objects
   (no shipped scenario triggers them). The deduction lints' own key check of `social.deduction` action
   lists leaves `check_action_keys` and `ACTION_LIST_KEY_NAMES` unchanged. Any change not on this list
   that alters behaviour for a scenario without the switches is a defect. (T7, T8)

**Pattern for new modules.** Copy `watchReadinessGlobals` (`systems/social-intel.js`): read the config
first and return `null` before touching the dispatcher, `window`, the DOM or the globals. Install from
`core/game.js` with one call whose gate expression a test can lift and evaluate, as
`test/js/social-game-gating.test.mjs` does. Do not copy `initLighting`'s `window.lightingSystem = null`
when off.

**Answer key.** The runtime never reads `social.deduction.solution`; it computes the truth from the
evaluator with every cell fact held. The validator uses `solution` as a cross-check. A fact that is a
cell must not be awarded by an item's `revealsFacts`, a `flagRewards` `grant_fact` or a feed post: the
server withholds such facts from the bootstrap until earned, and the evaluator would lose the cell (DL30,
error). Grading stays in the browser; there is no server verdict route. Packet P10-S strips `solution`
from the bootstrap. It is built only once the user approves AP-1 (`APPROVAL_LOG.md`), and it is required
before any real mission sets a scored `solvedTask`. The fixtures do not depend on it.

**Tests that prove it.**

| Test | Proves | Owner |
|---|---|---|
| T0 Baseline: at the pre-Phase-10 `HEAD`, record the validator output (`--no-graph --skip-ink`, and with `--strict-social`) for every `scenarios/*/scenario.json.erb`, the dialoguelint counts, the full node suite (`bin/test-js`) and Rails suite results, and the train check summary | the "before" for T7 and T8 | P10-B0 |
| T1 Grep over `scenarios/` (json, erb, ink) for every new action type, tag, global prefix, top-level key and `mode: deduction`, excluding the fixtures; empty. `remove_item` is used only in its existing form (key `item`) | invariant 4 | P10-B0, again in P10-Q0 and P10-Q |
| T2 Node boot test: a scenario with no switch through the installers with a recording dispatcher; zero listeners, zero `window` keys added, zero `writeGlobal` calls, zero DOM nodes; the same with a saved game whose globals lack every new name | invariants 1, 7 | P10-U1 and the triggers packet |
| T3 Import test: import every new module in a bare context and assert no `window`, DOM or dispatcher change | invariant 2 | P10-U1 |
| T4 Shared-function regressions: an existing recon case-file's starter params deep-equal before and after; `inventoryBlockedByForcedMinigame` unchanged with no runtime (`forced-minigame-guard.test.mjs` unchanged and green); the existing `remove_item` tests pass and every scenario that uses it (found by grep at build time) keeps its shape | invariants 4, 5 | P10-W, P10-U1, P10-E |
| T5 Rails: the bootstrap for `test_simple_success`, m01 and sis01 is byte-identical before and after; a deduction fixture's bootstrap has no `solution` | invariant 6 | P10-S |
| T6 CSS check: the deduction stylesheet is not linked by the layout, or every selector starts with the deduction root class | invariant 3 | P10-H2 |
| T7 Corpus diff: T0's validator runs repeated after each wave on the same `scenarios/` content (the R0 method of `IMPLEMENTATION_PLAN.md` §2.4), over every scenario, not only those with `social`; zero changed lines outside the fixtures | invariants 8, 9 | P10-C1, P10-C2a, P10-C2b, P10-Q |
| T8 Full suites and the train check (`tools/playtest/train-check.sh`, with its m01, sis01 and sis02 smoke) green at each landing hash, compared with T0; the dialoguelint fix shows count changes only on non-ASCII speaker lines and no new `ERROR` line | invariant 9 | each landing packet, P10-K-B, P10-Q |
| T9 Gate pin: the two install calls in `core/game.js` are lifted and evaluated: `{}` and `{ social: {} }` install nothing; `{ social: { deduction: {} } }` installs the runtime; `{ triggers: [] }` installs nothing; `{ triggers: [{…}] }` installs triggers | invariant 1 | P10-U1 |

A separate check, owned by P10-U1 because it needs no server change: in the browser, every cell fact is
present in `intelFacts` (the evaluator's truth relies on it, DL30).

