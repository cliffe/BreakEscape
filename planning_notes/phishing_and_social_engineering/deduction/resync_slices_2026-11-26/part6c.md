### 11.4 The board

`social-deduction-board-model.test.mjs` (P10-H1): cells in fact order; `hidden`, `shown`, `destroyed`;
`recovered`; count lines with "found" (default and authored `countLine`); the stakes line for each
rigidity and for `hidden`; `canSubmit` only under §6.6; `submitBlockedBy`; a KO'd suspect locked and
counted as marked; the stakes-line score suffix only when `stakes.scoreLine` is true (absent on fixture
B's data, which has `solvedTask` under `completion` scoring); a hidden or destroyed cell carries no clue,
label or marked flag; `nudge` false for a judged suspect and after close; the debrief model's `why` on
every card (a matched clause for a guilty suspect, the threshold's marked count and labels, each failing
clause for a clear one, the absence clue for a negative clause), `notRuledOut`, `alreadyHeld` (including a
missed guilty decided at close), `settling` with the authored `place` of the first route not destroyed
(and, for an `npc` route, the person's name) and **no raw id anywhere in the model's text**, `byCount` with
its `how` and the matching §6.3 line (count 1, count 2, more than two, pigeonhole, forced marked cells),
`early` and its line, "Not named", marks and reasons, the five no-blame cases in their order ("acted
early" replacing "all right" when a right call was a guess), `summary.reasonedClears` and
`summary.early`; the truth line in the §6.3 form; the retry model names no suspect. The engine
strings of §6.3 contain none of the banned terms (§3.11), and every string the model and view produce is a
§6.3 row or authored data. Also, on the board model:

- `progress` (`found`, `total`) and per suspect `found`, `total`, `destroyed`, with the §6.3 progress
  lines (" <k> evidence destroyed." only when k > 0); `isNew` true for a shown cell with no
  `ded_seen:<fact>` global and false once seen; `recovered` on a faded fact now held, with "<label>
  (recovered)" and its aria text.
- `counts` grouped by slot under "Clues in this case (guilty or not)", with "Found: <names>.", "Found:
  none yet." and " (all found)"; an authored `countLine` replaces only the first part.
- `remainingBySlot` from public cells and counts only ("Still hidden here: 2 clues, both Dr Okafor's. Not
  yet found: brass key, 1 notebook." on A's data), and a slot with nothing hidden left out.
- `footerLine`: `closeRoute` while some suspect has no verdict, then `closeHint`, null when closed;
  `clearsByDefault` true exactly when `allowed` has neither `trust` nor `final`, with "Leaving someone
  unnamed clears them."
- Profiles: `parts` null without authored `parts`; an `any` and an `all` render their §6.3 forms; the
  fixed line above the profiles; with attacks on and `ko` allowed, the knockout line from the start.
- `nudgeHow`: `count` or `card` when `nudge` is true, null when it is false; no how string contains a
  verdict noun, a profile label, "guilty", "clear" or "innocent".
- The final-call panel: "Anyone still Undecided will be cleared." and the stakes line whenever a mark is
  Undecided; "You are guessing on: <names>." or "Every mark rests on the evidence." only with the nudge on.
- A locked mark reads "Verdict given: <noun> (<kind word>)"; a trust verdict reads "Verdict: Not a
  cultist (vouched for)"; an early clear verdict gives the clear early line.
- With the action nouns on B's data (`verdictNoun: { "guilty": "Refer to HR", "clear": "No further
  action" }`): the mark buttons, the mark confirmations ("Marked <name>: Refer to HR (Insider).", "Marked
  <name>: No further action.", "Marked <name>: Undecided."), the verdict line, the truth line ("The
  evidence says: Refer to HR (matched the profile)", B having one profile) and "Your note" read as §6.3
  gives them.
- With `voice: "pulp"` each row of §6.3's Pulp column returns its pulp text; strict with `retry: 1` gives
  the plain line; every other row is byte-identical across voices; `deductionStrings('plain')` has every
  key `deductionStrings('pulp')` has; an unknown voice falls back to plain. Thirteen rows have a pulp form
  (the "Verdict recorded" row included), and the test counts them.

On the debrief model:

- `notes`: a note shows only when its condition holds at close, on its own suspect's card, never on
  another; a condition on `deduction_outcome_<s>` (`globalVars.deduction_outcome_ded_b_lindqvist ===
  'wrong_guilty'`) works, because the close writes outcomes first.
- `otherProfile` on a `right_guilty` card whose marked profile differs from the truth's, with "Right call,
  but they matched <truth>, not <marked>."; null otherwise.
- `settling` and `notRuledOut` entries carry `closed: true` when the place's route had closed by its
  `closedBy` global (A's Ishikawa after a wrong call on Delacroix, through `a_lodge_suspicious`), with
  "That route had closed after a wrong call."; a faded route shows "Evidence destroyed" instead.
- `saved`: "Saved before the stop: <label>, from <place>." for each fact with a true `ded_saved:<fact>`.
- The early right call: "Right call, made before the evidence settled it. <label>, from <place>, would
  have."; the summary row with `rightGuilty`, `guiltyTotal`, `wrongGuilty`, `rightClear`, and the early
  clause only when `early` > 0.
- Threshold `why` lines on A's data: Venn "no marked clues", Ishikawa "1 marked clue (<label>), and no
  room for <n> more".
- Count lines in the colon form for count 1, count 2 and above two; the pigeonhole line; the
  "This would have ruled them out: <label>, from <place>." line.
- The verdict's moment: on A's data (`when: "anytime"`), an early wrong accusation of Delacroix at H, then
  the badge log granted after it; the card's settling line, `alreadyHeld` and `byCount` are those stored in
  `ded_v:<s>` at the verdict, unchanged by the later grants and by a "reload"; a
  kind `none` card uses the ids stored at close.

`social-deduction-board.test.mjs` (jsdom, P10-H2): one card per suspect; every cell's text reads its
state in words; a marked cell shows the word "marked" (or `deduction.markedLabel`) beside a pixel icon element (`icon('<marked icon>')`) and no ✦ or ✗ glyph anywhere in the view's text; the outcome rows carry the tick and cross pixel icons beside their words; mark buttons with `aria-pressed`; the profile picker after a guilty mark,
the reasons picker after a clear mark; "Verdict given" after a verdict; the nudge line only when on and
decidable; outcomes only when revealed; the final call's confirm with "Go back", registered through `pushLayer(goBack, 'final-confirm')` and
styled with the shared confirm classes, with no × on it, and Esc on it runs Go back and leaves the board
open; the retry panel (no names, "Try again" and "See the debrief"), registered through
`pushLayer(declineRetry, 'retry')`; the shared × and Esc on the retry panel call the stub's `declineRetry()`; "View the debrief" absent while a retry is due; `showView(view)` switches between the three views and the board never re-renders itself after `submitFinal()`, `retryCall()` or `declineRetry()` (the stub runtime calls `showView`); a hidden cell's DOM has no `data-clue` or `data-fact` and no clue label; the debrief's cards with their "Why" lines and Finish; the shared × and Esc on the debrief act as Finish. Every string through `textContent`, and authored strings (labels, places, notes, `closingLine`, `briefText`) through `displayDashes()` first. The header carries one close control, the shared pixel × from `buildCloseControl()` (`.se-overlay-close`), and the view has no text "Close" or "Cancel" button anywhere; `minigame-se-close.test.mjs` stays green with the deduction view loaded. The × and Esc on
the board complete with `success: true`; no `minigame_failed`. The branch is loaded with `import()`;
`intel-board-minigame.js` has no new top-level import; the nine tests that reference it
(`grep -rlF intel-board-minigame.js test/js` at build time, among them `minigame-se-close`,
`minigame-text-crisp-css` and `social-lab-board-gap`) pass unchanged, and the dispatch edit keeps the
`ib-slot-stuck` details element. A suspect card heads with the suspect's NPC headshot (`applyHeadshotBox`
from `utils/npc-headshot.js`, the silhouette when the record has none), then name and role; the static
import of `utils/npc-headshot.js` sits in `deduction-view.js`, which is added to
`social-deduction-board.test.mjs`'s copy list. Also: the × calls the stub's `markSeen()` once and the "New" tags render on `isNew` cells; the nudge's how
line under the nudge line; a debrief note renders through `textContent` under the outcome words; the
counts block is a `<details>` closed below 700 px and open above; the board keeps one live region for the
overlay's life, outside the re-rendered subtree, cleared then set per message; every control has stable
`data-suspect` and `data-control`, and after each rebuild focus returns to the same control; the marks and
the profile picker are radio groups (Tab in, arrow keys move, a roving tabindex), the reasons are native
checkboxes in a fieldset; the confirm panel is a modal dialog that opens with focus on "Go back", and Esc
is "Go back"; a locked mark is text ("Verdict given: …"), not a control. `getTestState().board.deduction`
carries every §6.8 key.

Persistence and the opt-in checks the board packets own (§4.10):

- Marks (P10-H2 with the runtime stub): each mark change writes one global, `ded_mark:<suspect>`, through
  `writeGlobal` and no other key; a second mark on another suspect writes only that suspect's key; the
  mark restores from its global after a reload; there is no `deduction_state` global anywhere.
- T6, the stylesheet check (owner P10-H2): `intel-board-deduction.css` is not linked by the layout, or
  every selector in it starts with the deduction root class, so no existing screen's styling changes. The
  same check reads the file for `border-radius`, shadows, gradients and the name "Source Sans", and finds
  none; text uses `var(--se-font-readable)` and addresses `var(--se-font-address)`, both GNF, at whole-pixel
  sizes; scroll areas carry `.pixel-scroll`; the intro, "Leaving someone unnamed clears them." and the
  stakes line use `.se-notice`; any new text class added to the crisp-text rule in
  `css/minigames-framework.css` passes `minigame-text-crisp-css.test.mjs` with its fringe measurement.
- T4, the starter case (owner P10-W): the `case-file` starter reads `options.mode || data.mode ||
  'recon'`, and the `startMinigame` params for an existing recon case-file (including one with `"mode":
  ""`) deep-equal their values before the change; `view` and `allowSubmit` appear only when authored.

### 11.5 Validator (P10-B, P10-C1, P10-C2a, P10-C2b)

- `validator-social-deduction-eval.test.mjs`: every conformance case through the Ruby port.
- `validator-social-deduction.test.mjs`: the clean fixture (copied into a temp `repo_root` with its
  `ink/`, and `scenario_dir:` pointing at it with its `mission.json`) gives **no issue of any kind**;
  each bad case (§8, a one-change mutation of B or its named small fixture) gives output that includes the
  expected message and no message from any DL rule other than the co-firing ones its column lists; DL6's
  KO-drop mutation, whose statuses are in `conformance.json`; DL6's after-a-wrong-call warning; DL8's `allowEarly` with and without `_why`, a door the
  start keycard opens counted as open, a key loose in an opening room against one in a locked container, a
  code given freely against a gated one (and against the same digits held only in a `VAR`, a tag or a
  longer number, none of which count, §8 *a code given freely*), a container whose own code is free (its contents opening)
  against one that needs work (its contents not opening, even a code inside it), and the single-room warning (fires with two closed rooms, never
  with one); DL15's `_allowTerms`, and a banned word that appears only in a tag id, a knot or divert
  name, a `VAR` name or a comment staying quiet (§8 *ink text*); DL9's cost-global-with-no-gate, the `anytime` wrong-call warning, the
  strict-case ending checks (`when`, credits, the two music entries), `retry` needing `final`, `scoreLine`
  under a non-`tasks` scoring mode (the temp folder's `mission.json`), DL9(h)'s three pieces (conclusion
  header, `headerText` on every credits entry, a neutral ticker or `cyber`), and DL9(i)'s `cost: true`
  global under `reveal: "end"` without `at: "verdict"`; DL10's "Not the <noun>" and a counting `title`; DL12's missing "Not yet" and a close route with no way to the ending; DL20 with the block
  missing; DL16 and DL14 type checks inside `confirm_action.onConfirm` (DL16's case: in
  `social_triggers/good/`, a trigger whose `confirm_action`'s `onConfirm` holds the unknown type
  `grant_fact_all`; DL14's: the B mutation below); DL14's
  `reveal_hostiles` NPC checks, the favour-room warning not firing on the favour itself, and an unknown action
  type in a stakes list. DL16 and DL14 take their known types from `scripts/action_key_table.json`, so
  both accept a table type the plan never names (`add_capture`, `remove_item` in its `item` form) and
  reject a type absent from the table; a test reads the table and fails if either lint keeps a type list
  of its own. Each of these extra cases is either a one-change mutation of B, named here with
  its co-fires, or uses a named small fixture of its own (owned by P10-C2b, its derived sets and co-fires
  written in the fixture's `_why`), because B lacks the pieces:
  - DL12 no way to the ending: drop `onClose`'s `complete_task` from B (no co-fires).
  - DL12 tag after the close: Nair's `send` line gains `#set_global:b_heard_alarm:true` after
    `#verdict_close` (the ⚠️ only); B's own `#verdict_close #exit_conversation` stays quiet.
  - DL12 call on the close: Nair gains an `eventMappings` entry `{ "eventPattern":
    "global_variable_changed:deduction_closed", "conversationMode": "phone-chat", "targetKnot": "<her
    report hub knot>", "delayMs": 600 }` (the ⚠️ only; Nair is a phone NPC, §9.1).
  - DL22 credits race: `strict/` with its conclusion screen changed to the success screen and the
    conclusion gate's `globals` naming the global its credits entries key on (DL22's race error; co-fires
    DL9(e), a strict case's ending not in credits; (may) DL9(h)).
  - DL14 `reveal_hostiles`, NPC shape: add `{ "type": "reveal_hostiles", "npcs": ["ded_b_okoro"] }` to
    B's `onWrongGuilty`; Okoro is neither `initiallyHidden` nor `hostile.startHostile`; expected: DL14's
    "not `initiallyHidden`" and "no `hostile.startHostile`" messages (co-fires: DL9(a), the derived
    rigidity becomes `costly`; not DL9(h), which reads the declared `light`).
  - DL14 action key check on a deduction list: the same action with a `room` key; expected: DL14's
    unknown-key message for `room` beside the two messages above (co-fires as above). The same list with
    `at` and `cost` on an action is quiet (D2: the lint allows those two keys, and only in `social.deduction`
    lists); `at` on an action in `triggers[].actions` or in an eventMapping's `actions` is an unknown key.
  - DL14 `remove_item` and `give_item`: a deduction action `{ "type": "remove_item", "item": "<id>" }` (and
    an `item` array) gives no issue; `{ "type": "remove_item", "itemId": "<id>" }` gives the unknown-key
    message for `itemId` and the missing-key message for `item`; a `give_item` in a deduction list and in a
    trigger's `actions` is a DL14 error (the server strips a `give_item`'s item, so these lists are not on its
    paths).
  - DL14 solved task: an ink `#complete_task:<solvedTask>`, a mapping `completeTask`, a `taskOnKO` and a
    `complete_task` action each naming `stakes.solvedTask` is a DL14 error; the same four naming another
    task are quiet; only the runtime completes the solved task.
  - DL30, the routes of a fact (P10-C2a, error): bad cases, each a one-change mutation of B that names a
    cell fact (one with a `deduction` field) in `revealsFacts` on an item, in a `flagRewards` `grant_fact`,
    and in a feed post's facts; each gives DL30's error naming the route. Good case: the same fact granted
    by a `grant_fact` trigger action (for a pickup, a trigger on `item_picked_up`), by `#grant_fact`, or by
    a `grant_fact` action, gives no issue. A fact with no `deduction` field in `revealsFacts` is quiet.
  - DL22 error and warning: as its table row.
  - DL6 after a wrong call, DL6's witness-KO and `#remove_npc` warnings: small fixture `after_wrong/`.
  - DL8's door, key, code and container variants and the single-room warning: small fixture `opening/`
    (a four-room map with one variant per room, each case flipping one). Also on it: a closed container in
    an opening room counted as a closed place of its own (in the two-place count and as "any one of
    them"); a line after a knot-level conditional divert still free, and the same line inside a conditional
    block gated; an `npc` route's grant behind a choice that reads another global not opening.
  - The *after a wrong call* set (in `after_wrong/`): a non-`cost` global from a wrong-guilty list closes a
    route gated on it; a `lose_ally` with `leave: true` drops that NPC's routes; a code whose only gate holds
    after the call counts as given freely, except one from the NPC wrongly accused.
  - DL9's strict-ending pieces, DL9(h), DL9(i), DL9(j) and `scoreLine`: small fixture `strict/` (B's data
    made `strict`, with `fail_mission`, credits, two music entries, a neutral ticker and `tasks` scoring);
    each case removes or changes one piece, so only that piece's message fires.
  - DL14's favour keys, `unlockFact`, `room`, `item`, the notes and key bans, the favour-room ⚠️ and its
    "not firing on the favour itself": small fixture `favour/` (B's data, `disableAttacks: true` kept, since
    with attacks on DL11 would error on every variant while B's `allowed` lacks `ko`; one favour on Haddad,
    `unlockFact: "b_haddad_access"`, which only the badge log in the server room routes, so it is not an
    opening fact and the favour routes add nothing to DL8's opening set: the opening result stays clean B's,
    Okoro and Lindqvist U, 2 of 4 open; with an opening `unlockFact` such as `b_haddad_grievance` both
    variants would raise DL8's error, Lindqvist clearing by count once her device is seen). The `_why`
    says so. Clean variant: favour `room` `b_kitchen` and its item there, which gives
    no issue (no kitchen route reaches a Haddad cell: Tomás and the complaint route Okoro's and Lindqvist's).
    The ⚠️ variant: `room` `b_office` and the item there (the HR summary in the office routes
    `b_haddad_grievance`). Not Lindqvist: every B room holds a route to one of his cells, so no clean
    placement exists for him. Each case changes one key.
  - DL12's `trust` cases: small fixture `trust/` (B's data with `when: "anytime"`, `reveal: "now"`,
    `allowed: ["report", "trust"]`, a `closeHint`, and one `#verdict:trust:ded_b_morgan` in Nair's ink)
    gives no issue. Bad cases on it: `trust` allowed with the tag removed (DL12, no delivery route); `when:
    "final"` together with `reveal: "end"` (so DL9(j)'s `now`-with-`final` error stays quiet; DL12, the
    trust tag and kind under `final`; co-fires DL12's `allowed` error; the `closeHint` rule no longer
    applies); a `verdict` action `{ "suspect": "ded_b_haddad", "value": "clear", "kind": "act" }` in the
    actions of a new trigger `t_trust_bad` on `global_variable_changed:b_badge_log_done` (DL14); DL9(c): `allowed` gains
    `accuse` and Nair's ink a `#verdict:accuse:ded_b_morgan` (DL9(c)'s ⚠️ only: B's `onWrongGuilty` holds
    no play-changing effect, and with `trust` allowed DL12's no-`closeRoute` ⚠️ stays quiet).
  - B mutations, each with its co-fires: `retry: 1` (DL9(f) only); `when: "anytime"` (DL12's missing
    `closeHint` error and DL12's no-`closeRoute` ⚠️ only: DL9(c) needs `accuse`, `act` or `ko` allowed and B
    allows only `report`, so its case is on `trust/` above); `cost: true` on `onWrongGuilty`'s
    `set_global` (DL9(b) error; co-fires DL9(i)'s ⚠️, since `reveal` is `end` and the global has no `"at":
    "verdict"`; DL9(a) stays quiet: with no gate reader the global is not play-changing, so the derived
    rigidity stays `light`); `title: "Find the one who did it"` (DL10 ⚠️
    only); a `confirm_action` in `onClose` holding the unknown type `grant_fact_all` (DL14 unknown type;
    never `grant_facts`, which is known); `allowEarly: ["ded_b_morgan"]` without `_why` (DL8 error) and with
    it (quiet); DL15's `_allowTerms` (the "brass token" label on the `grievance` clue, whose `clause`
    keeps DL23 quiet, with and without `_allowTerms: ["token"]` and its `_why`).
  - In `after_wrong/`: a witness with four clue topics and no kind word (DL6 budget ⚠️); one KO-drop-only
    cell with attacks on (DL6 ⚠️, not the error).
  - DL6 progress topic: B with Tomás's alarm topic as `* [Anything odd last night?]` plus a `{
    ded_b_tomas_wary: … -> topics }` branch placed before its answer and its `#set_global:b_heard_alarm:true`
    (the new ⚠️ only; the alarm still charges through `-> charge`, which the topic flow follows). Clean B,
    whose only wary test on that flow is `charge`'s tell after the global write, stays quiet.
  - DL7(c): the timer mutation of DL7's row, with `deduction_faded_b_okoro_access` declared (bool, false)
    so DL13 and DL7(a) stay quiet, plus a new plain object `b_rack_label` in `b_server` whose
    `triggerOnInteract` grants `b_okoro_access`, listed in that fact's `routes` as an `object` route with
    `closedBy: "deduction_faded_b_okoro_access"` (the ⚠️); DL7(d): a
    `closedBy` route and an open route with the same `via`/`id` (its own case); a non-faded `closedBy`
    (`b_wrong_name`) on an object route: the plain object `b_rack_label` of the DL7(c) case, here granting
    `b_okoro_device` as an extra `object` route with `closedBy: "b_wrong_name"` (the ⚠️; stage M2 moved this
    case off the device list, whose route is now a trigger) and, as a
    second case, on `b_okoro_access`'s `t_b_badge_log` route, whose `condition` does not name it (the
    error). In both, co-fires (may): DL6's after-a-wrong-call ⚠️, since `onWrongGuilty` sets `b_wrong_name`.
  - DL3 duplicate clue: a second `grievance` cell on Okoro, declared (`se_intel_<f>`) and added to
    `t_b_hr_summary`'s `grant_facts` and its `routes`, so DL13 and DL18 stay quiet (co-fires: DL3's count and `exactlyOne`
    messages, every B slot being `exactlyOne`; DL5, DL6, DL8, DL21 skipped).
  - DL8 and DL14 `unlockable`: in `opening/`, a room opened by an opening-room NPC's `#unlock_door`
    counts as open only with that room in the NPC's `unlockable` (without it, the room is closed and both
    the DL8 `unlockable` ⚠️ and DL14's error fire).
  - DL10: a `markedAtLeast` case whose brief never says "marked": a `trust/` variant in which
    `personal_device` is `"marked": true` and a second profile `{ "id": "carrier", "label": "Carrier",
    "text": "Carries at least one flagged item.", "rule": { "markedAtLeast": 1 } }` is added, its text in
    the brief (the ⚠️; the variant changes the truth, so its co-fires are computed by P10-C2b and listed in
    its `_why`); a `debrief.notes` text
    "one of them was lying" (DL10 ⚠️ only); a `closeRoute` "Name the one who did it" on `trust/` (DL10 ⚠️
    only).
  - DL12: a `nudge: false` B whose Nair ink reads `deduction_decidable_ded_b_okoro` in a choice condition,
    the global still declared (the ⚠️; co-fires: none).
  - DL13: B with `deduction_decidable_ded_b_morgan` undeclared (nudge on).
  - DL14 `debrief.notes`, on B's note in `good/`: its condition names `c_released_x`, undeclared; its
    `suspect` is not a suspect (`ded_b_tomas`). Each is DL14 only.
  - DL16: in `opening/`, a trigger on `door_unlocked` for the room its opening-room NPC opens with
    `#unlock_door` (the ⚠️ only); the same trigger also listening on `door_unlocked_by_npc` is quiet.
  - DL22 indirect error, and DL23: as their table rows.
  - The small fixtures' expected statuses (`after_wrong/`, `opening/`, `strict/`, `favour/`, `trust/`) are
    computed by P10-C2b by running `social-deduction.js` over each fixture's held sets and recorded in the
    fixture's `_why`; the reviewer re-runs them.
- Every deduction message prints as `❌ ERROR: SOCIAL: deduction: DL<n>: …` (warnings as `⚠️ SOCIAL:
  deduction: DL<n>: …`) and every triggers message as `❌ ERROR: TRIGGERS: …` (warnings `⚠️ TRIGGERS: …`);
  the tests read the rule with `/: DL(\d+): /`; a listed
  co-fire must appear, except one marked "(may)". A sub-clause or second-message co-fire is matched by its
  message text, not by the number (§8).
- `validator-social-triggers.test.mjs`: DL16 on a scenario with `triggers` and no `social`; the CLI with
  `--no-graph --skip-ink` on the temp copy's `scenario.json.erb` (beside its `mission.json`) exits 1 on a
  `TRIGGERS` error, with and without `--strict-social` (every `❌` that is not in
  `scripts/validator_known_failures.json` exits 1 whatever the flags), and exits 0 when clean, printing a
  `Result: <n> errors` line that matches the run. `triggers` raises no "not recognized" warning, because the
  schema root declares it. DL16's key check uses the table's keys for each action's type and does not allow
  `at` or `cost` on `triggers[].actions`.
- `test/js/action-key-table.test.mjs` stays green at every commit: each new action type (`verdict`,
  `verdict_close`, `grant_facts`, `deduction_tamper`, `fail_mission`, `reveal_hostiles`, `lose_ally`) has a
  row in `scripts/action_key_table.json` in the same commit as its `case` label, and `remove_item` keeps
  its existing row (required key `item`) unchanged (owner P10-E).
- `test/unit/scenario_schema_test.rb` passes with the schema additions of P10-C1: the id maps carry
  `x-id-map`, `triggers[].where` carries `x-free-data`, the closed blocks carry `patternProperties` for
  `^_`, and `social.deduction` and `socialIntelFact.deduction` are declared (so no `❌ ERROR: SOCIAL:
  schema:` line on a scenario that uses them).
- `validator-social-schema.test.mjs` (new cases): the closed shapes and enums (DL19): `verdicts.allowed`
  with `trust` passes; `"voice": "noir"` fails (and `plain`, `pulp` pass); `markedLabel`, `closeRoute`,
  a profile `parts` (`any` and `all`) and a `debrief.notes` entry pass, a note missing `text` and a `parts`
  with `join: "either"` fail; a `triggerOnInteract` `hint` (with `title` and `message`) passes; a
  `triggerOnInteract` `reveal_hostiles` passes; a `triggerOnInteract` `grant_facts` passes; a
  `verdict_close` inside an object's `confirm_action.onConfirm` passes (regression); a fixture-D-shaped
  `shredder` object's `minigameData` gives no "no schema is defined" warning, whether the object is typed
  `shredder` or `interactionType: "shredded_document"`.
- All four fixtures pass `ruby scripts/validate_scenario.rb scenarios/test_social_deduction_<x>/scenario.json.erb
  --strict-social --no-graph --skip-ink` with exit 0 and no entry in `scripts/validator_known_failures.json`
  (the validator takes the `.erb` path; given the folder it looks for `mission.json` one level up and fails).
- Every scenario under `scenarios/`, not only those with a `social` key, gives the same exit code and the
  same `Result:` line, and the same output with `--no-graph --skip-ink` and with `--strict-social`, before
  and after P10-C1, P10-C2a and P10-C2b (T7, §11.7). DL25 and DL26 are the only lints that run without the
  new keys; both are ⚠️ and the corpus run shows zero hits. The method is the R0 method of
  `IMPLEMENTATION_PLAN.md` §2.4: a worktree at the pre-change commit with the branch's `scenarios/` copied
  in, both validators run on that identical content (each on `scenarios/<m>/scenario.json.erb`, never the
  folder, or both runs stop at the same directory error and the comparison proves nothing), outputs
  diffed. The branch has main merged in first, so the comparison is against the same base; comparing across
  time would mix in other sessions' content edits.
- No new `❌` appears on any corpus scenario, and no entry is added to `scripts/validator_known_failures.json`
  (or to `docs/agents/VALIDATOR_DECISIONS.md`) for this build's lints or fixtures; fixtures are fixed, never
  listed. `test/js/validator-known-failures.test.mjs` stays green.
- `bin/rubocop` (`RBENV_VERSION=2.7.8 bin/rubocop <files>`) reports no offence on every new or touched Ruby
  file: `scripts/validate_social/deduction.rb`, `scripts/validate_social/triggers.rb`, the P10-S server
  change and its test.

### 11.6 Bridge checks and playtests

- The ten bridge scripts of §9 (two per fixture, a third for A's forced close, one game each, plus
  `bridge-deduction-b-600` at a 600 px
  viewport), run through `run-suite.sh` on the worktree's own keyless port (`PLAYTEST_PORT`, set per
  worktree by the orchestrator; the script's `PORT="${PLAYTEST_PORT:-3001}"` line comes from P10-B0), each within its 600 s limit (a long script may split into a second `JOBS` entry, which starts a fresh game and sets the state it needs from the console (grants, globals), as the `-wrong` scripts do; the `1b`/`3b` chain is hard-coded in `run-suite.sh` `job()` and is not open to T0 packets); results appended (by the orchestrator, from the T0 reports) to
  `tools/playtest/se/SUITE_RESULTS.md`.
- Games and rows. Before landing, every live proof makes its game with
  `tools/playtest/swap-scenario-game.rb <host> <scenario_dir>` (no Mission row). A fixture's row is made
  once, with `BREAK_ESCAPE_STANDALONE=true bin/rails runner tools/playtest/ensure-mission-rows.rb --apply
  test_social_deduction_<x>` (dry run first), only after the integrator (AC0) agrees; `run-suite.sh` `JOBS`
  entries for a fixture are added only after its row exists, because `new-game.rb` stops when there is none.
  No packet runs a global `db:seed`, and none runs `db:create`, `schema:load`, `migrate` or `reset`. An agent
  drives only games it made itself; it never edits a game row's scenario copy or state.
- Headless physics. Every bridge script for fixtures A, C and D (combat and KO) starts with
  `window.__test.throttleFps(20)`, or the harness's `--throttle-fps 20`, with physics fixed steps on; none
  sets `fixedStep=false`.
- Each fixture's main script covers: Space and `E` inert while the board is open; Tab order through the
  cards; Esc and Close; a reload with marks, verdicts and (D) a faded cell. The narrow layout is
  `bridge-deduction-b-600` plus the jsdom test (the viewport is fixed at launch,
  the viewport setting in `.claude/skills/playtest-scenario/scripts/playtest-session.js`).
- B's main script also opens the board from Nair's chat through `#trigger_minigame:case-file|mode=deduction`
  (S24; the console equivalent if the ink has no such choice), checks that "Make the call" is absent, marks
  a cell, closes, and sees the chat resume with the mark kept (P10-T0-B).
- Bridges drive lockpicking, dusting and the log filter as their existing bridges do (P10-T0-A finds the
  commands in `docs/test-bridge.md` and `tools/playtest/se/`). Where no command exists, the step sets the
  result from the console (`a_badge_log_done`; `fingerprint_identified:ded_a_marsh` emitted with
  `objectId: "a_wine_glass"`; for A's lost lift, `fingerprint_collected:ded_a_marsh` with that `objectId`
  and `identified: false`; the cloakroom unlocked), notes it in the script, and the T packet's playtest
  does that step by hand.
- Nudge assertions carry the how line (B2, A2 to A4, and D's from K-D's record).
- One scripted regression playtest per fixture (the T packets, Haiku 5.5; a stuck or blocked claim is
  re-run on Sonnet before it counts, DR-4), each with a reload and `verify-run.rb`. Scripted runs go on
  Haiku; blind and persona runs go on Sonnet.
  T-A and T-C each play one stop-at-first-guilty order; T-C adds the newcomer persona of §10.1, a
  separate Sonnet agent.
- **Blind playtests** (P10-BL, Sonnet, one agent per fixture and persona) of fixtures A and D, two personas each (careful, hasty): the tester gets
  the brief and the board, never the solution, and reports their verdicts, their reasoning from the
  profile card, where they were unsure, and whether they read the nudge or its how line as saying which
  way. The orchestrator judges each report against `solution` on three questions: was the stake
  understood, was the nudge (and its how line) read as a direction, did the debrief name the lesson. Pass:
  the right verdict on at least four of five suspects in each fixture, and every point of confusion either
  fixed in the fixture or recorded as a lesson for real missions. B and C stay on regression playtests.

### 11.7 Back-compat additions (`IMPLEMENTATION_PLAN.md` §2.3)

| # | Item | Enforced by |
|---|---|---|
| 9 | New `applyActions` cases, triggers and the runtime are no-ops without their keys: a scenario without `social.deduction` or `triggers` installs nothing and adds no listener | T2, T3 and T9 below; `social-scenario-triggers` and `social-deduction-runtime` "not installed" cases; P10-W's load check on m01 |
| 10 | m01 Derek still turns hostile through `#hostile`, and a KO of a hostile NPC in m01 still drops items and emits `npc_ko` exactly as before | `social-tag-processor` (existing) plus R3-m01 in P10-Q0 |
| 11 | Tests that copy `chat-helpers.js` or `intel-board-minigame.js` pass unchanged (no new static import) | P10-G and P10-H2 proofs, each listing every copier found by `grep -rlF '<module path>' test/js` at build time (named ones, such as `social-reuse-intel-board`, are examples only, DR-22) and running each |
| 12 | No shipped ink or scenario uses the new tag names or keys; `remove_item` appears only in its existing `item` form | a grep in the P10-B0, P10-Q0 and P10-Q reports (`#grant_fact`, `#verdict`, `#deduction_`, `"triggers"`, and `remove_item` checked for the `item` key alone) over `scenarios/`, excluding `scenarios/test_social_deduction_*` and `test/` (T1) |
| 13 | `show_end_screen` is unchanged, measured against P10-B0's run at its `HEAD` (the success screen now honours a host shell's `shellReturnUrl` / `shellReturnLabel`) | `social-apply-actions-deduction`; the `test_simple_success` run in P10-B0 and again in P10-Q0 and P10-Q (or `lockpick_gauntlet`; m04 does not use the action, only a comment names it, DR-13) |

**Opt-in tests T0 to T9.** They prove the invariants of §4.10 (not restated here) over the whole corpus,
not only over scenarios that use the new keys.

| Test | Proves | Owner |
|---|---|---|
| T0 Baseline: at the pre-Phase-10 `HEAD`, record the validator output (`--no-graph --skip-ink`, and with `--strict-social`) for every `scenarios/*/scenario.json.erb`, the dialoguelint counts, the full node suite (`bin/test-js`) and Rails suite results, and the train check summary | the "before" for T7 and T8 | P10-B0 |
| T1 Grep over `scenarios/` (json, erb, ink) for every new action type, tag, global prefix, top-level key and `mode: deduction`, excluding the fixtures; empty, and `remove_item` used only in its existing `item` form | invariant 4 | P10-B0, again in P10-Q0 and P10-Q |
| T2 Node boot test: a scenario with no switch through the installers with a recording dispatcher; zero listeners, zero `window` keys added, zero `writeGlobal` calls, zero DOM nodes; the same with a saved game whose globals lack every new name | invariants 1, 7 | P10-U1 (runtime) and P10-D (triggers) |
| T3 Import test: import every new module in a bare context and assert no `window`, DOM or dispatcher change | invariant 2 | P10-U1 and P10-D |
| T4 Shared-function regressions: an existing recon case-file's starter params deep-equal before and after; `inventoryBlockedByForcedMinigame` unchanged with no runtime (`forced-minigame-guard.test.mjs` unchanged and green); the existing `remove_item` tests (`grep -rl remove_item test/js` at build time) green with all seven scenarios' shapes unchanged | invariants 4, 5 | P10-W (starter), P10-U1 (guard), P10-E (`remove_item`) |
| T5 Rails: the bootstrap for `test_simple_success`, m01 and sis01 is byte-identical before and after; a deduction fixture's bootstrap has no `solution`; every cell fact is present | invariant 6 | P10-S |
| T6 CSS check: the deduction stylesheet is not linked by the layout, or every selector starts with the deduction root class | invariant 3 | P10-H2 |
| T7 Corpus diff: T0's validator runs repeated after each wave on the same `scenarios/` content (the R0 method of `IMPLEMENTATION_PLAN.md` §2.4), over every scenario, not only those with `social`; zero changed lines outside the fixtures | invariants 8, 9 | P10-C1, P10-C2a, P10-C2b, P10-Q |
| T8 Full suites and the train check (`tools/playtest/train-check.sh`, with its m01, sis01 and sis02 smoke) green at each landing hash, compared with T0; the dialoguelint fix shows count changes only on non-ASCII speaker lines and no new `ERROR` line | invariant 9 | each landing packet, P10-K-B, P10-Q |
| T9 Gate pin: the two install calls in `core/game.js` are lifted and evaluated: `{}` and `{ social: {} }` install nothing; `{ social: { deduction: {} } }` installs the runtime; `{ triggers: [] }` installs nothing; `{ triggers: [{…}] }` installs triggers | invariant 1 | P10-U1 |

### 11.8 Regression suite and term grep

In P10-Q0 (before the first engine milestone check) and again in P10-Q: the validator corpus run over every
`scenarios/*/scenario.json.erb`, the dialoguelint counts and the full node and Rails suites, each compared
with the T0 baseline of P10-B0 (§11.7, T7 and T8); `tools/playtest/train-check.sh` GREEN at each landing
hash, which is the hash handed to the integrator; the board-touching SE bridge jobs, the case-file board opens in `lab_social_engineering`, `test_social_slice`,
`test_social_docs_proof` and `test_social_board_indicators`, and plain loads of m09 and m10, which have no
case-file board); R0 to R2 of `IMPLEMENTATION_PLAN.md` §2.4 in
full; R3 for m01 (Derek, Kevin, the phone briefing) and m04 (the Vance pair), plus the end screen path on
`test_simple_success` (§11.7 item 13), since Phase
10 touches the tag processor and `applyActions` but no chat loader; the phone reopen check
(`reopencheck.mjs scripts/ink_runtime_check/missions.json`); R4 is not needed (no `state-sync.js`
change). Plus the banned-term grep over the fixtures' player-facing text:
`grep -rniE '\b(tokens?|mystic|fez|quest cards?|elder sign|fade to black)\b'
scenarios/test_social_deduction_*/scenario.json.erb scenarios/test_social_deduction_*/ink/*.ink` returns
nothing. The engine's own strings are checked by P10-H1's test, not by grep (code files would match
`X-CSRF-Token`, which `remove_item` sends as the consume POST in `consumables.js` does); that test runs the banned-term
list and DL10's implied-count patterns over both columns of §6.3, plain and pulp (the pulp no-blame lines
use "them" for the group and name no number).

**dialoguelint and accented names** (P10-K-B, before its proof). This is an engine-wide change: it alters
dialogue-lint output for existing content by design, and dialogue-lint `ERROR` lines count against a green
train. It lands as its own hash, after a corpus run with the fix shows no new dialogue-lint `ERROR` line.
If one appears, the hash waits and the list (file:line, rule) goes to the integrator so the Cyber Aware
session fixes those lines first. It is off K-B's critical path. `scripts/ink_runtime_check/dialoguelint.mjs`'s
`SPEAKER` regex starts `[A-Z][\w.'’()-]*` without the `u` flag, so "Tomás Rivera:" is not read as a
speaker line and the story's lines are skipped. It becomes Unicode-aware with the `u` flag:
`[\p{Lu}][\p{L}\p{M}\p{N}_.'’()-]*` for the first word and `[\p{L}\p{M}\p{N}_.'’()-]+` for the later
words. Each class keeps everything `\w` gave (ASCII letters are `\p{L}`, digits `\p{N}`, and `_`) and
adds only non-ASCII letters and marks, so a shipped line such as "Step 3: …" reads as it does today.
A test checks that "Tomás Rivera: Hola." counts as one line. **Gate:** K-B runs dialoguelint over every
shipped scenario before and after the change and reports the diff; the only lines whose count may change
are lines whose speaker name has a non-ASCII letter, so the diff must show zero changes outside those
lines. Those lines now exist: `ca11_misdirected_data` and `ca11_misdirected_data_defend` have
`Tomasz Wiśniewski:` lines (DR-8), skipped today, so K-B's diff should show their count change. Any new
warning there (a word cap, say) goes on the list for the integrator and is never fixed by Phase 10, which does
not edit Cyber Aware files; `scenarioInfo` reads the `npcType` of the object that holds the `storyPath` (today it takes
the nearest `npcType` within 1,500 characters either side, which can be a neighbouring NPC's). Until the
fix lands, K-B's proof is "dialoguelint reports a non-zero line count for every story". P10-K-B owns the
fix (§10.3) and, after it, runs `test/js/dialoguelint.test.mjs` and
`test/js/dialoguelint-voiced-variable.test.mjs` (both green) and the before/after run above.

