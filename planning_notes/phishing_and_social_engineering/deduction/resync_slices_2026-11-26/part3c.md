## 6. The board: `deduction` mode

### 6.1 Opening it

- From a `case-file` object with `minigameData: { "mode": "deduction", "allowSubmit": false }`, through
  the **starter registry** (`systems/minigame-registry.js`: an object's type looks up its starter,
  `case-file` → `startIntelBoardMinigame` in `systems/minigame-starters.js`; the old per-type branch in
  `interactions.js` is gone, DR-2). The starter gains the pass-throughs of S24 (§5.12): `allowSubmit` read
  only from a placed object (`!!data.allowSubmit && !!sprite?.objectId`), and `options.mode` /
  `options.view` taking precedence over `minigameData` (the mode is `options.mode || data.mode || 'recon'`,
  and the new params are passed only when given, so a recon case file's starter params are unchanged,
  §4.10 invariant 5). The runtime can then open the board on its debrief
  with no sprite (`startRegisteredMinigame('case-file', { minigameData: { mode: 'deduction' } }, { view:
  'debrief' })`; `asObjectLike` wraps the bare object, and the starter already tolerates a missing sprite
  through `sprite?.`).
- From a conversation or a mapping, **for viewing and marking only** (§5.12): `#trigger_minigame:case-file|mode=deduction`
  in ink (the chat resumes when the board closes) or an eventMapping `openMinigame: { "type": "case-file",
  "minigameData": { "mode": "deduction" } }`. Neither route can carry `allowSubmit` (the starter ignores
  it; DL24 makes it an error), so "Make the call" appears only on a placed `case-file` object.
  `view` is one of `'board'`, `'retry'`, `'debrief'`. With none given and the case still open, the board
  opens on `'board'`; with none given and `debriefPending` true, it picks `'retry'` or `'debrief'` itself
  (§5.5 "Runtime and board"). The board exposes `showView(view)` for the runtime to switch an open board.
- The runtime opens the debrief once, and only when no minigame is open (§5.5 "The debrief, once").
- The deduction branch of the starter is the only place that loads the deduction stylesheet and the
  deduction modules (`deduction-model.js`, `deduction-view.js`, by `import()`); the recon and defender
  modes load neither (§4.10 invariants 2 and 3).
- The overlay follows `03`'s wiring rules unchanged (it is the same scene): `requiresKeyboardInput`,
  the shared pixel × from `this.buildCloseControl()` and Escape, a normal exit, never `minigame_failed`.
  There is no text Close or Cancel button anywhere on the board. On the debrief view, × and Escape act as
  Finish. On the retry panel, × and Escape act as "See the debrief" (`runtime.declineRetry()`, §5.5
  "Retry"). On the retry and debrief views the board overrides `requestClose()` only: the × and Escape both
  reach it (`social-overlay.js`), so there is no separate handler on a close button. It calls the runtime
  instead of `close()`; Finish then calls `close()` itself, so the overlay does not close and reopen.

### 6.2 The model (pure)

New `minigames/intel-board/deduction-model.js` (imports only `systems/social-deduction.js`,
`systems/deduction-strings.js` and, for the debrief notes, `utils/global-condition.js`
(`evaluateActionCondition`, the strict action-condition grammar, pure, no imports)). `buildDeductionModel` and `buildDebriefModel` read `deduction.voice` and
take their strings from `deductionStrings(voice)`:

```js
export function buildDeductionModel(social, globals, { allowSubmit = false } = {})
// -> {
//   title, nouns: { guilty, clear },
//   progress: { found, total },                  // clue facts held, of every cell in the case
//   profiles: [{ id, label, text, parts: { join, items } | null }],
//   counts:   [{ clue, slot, line, count, found, foundOn: [names] }],   // one per clue, grouped by slot, in clues order within it
//   remainingBySlot: [{ slot, hidden, hiddenBy: [{ name, n }], unseen: [{ label, n }] }],
//                                                // from public cells and counts only; a slot with nothing hidden is left out
//   stakes:   { line, briefText },              // §6.3
//   suspects: [{ id, name, role,
//                slots: [{ id, label, cells: [{ fact, state: 'shown'|'hidden'|'destroyed',
//                                              clue, label, marked, recovered, isNew }] }],
//                   // isNew: shown and no `ded_seen:<fact>` global (granted since the board last closed)
//                   // a hidden or destroyed cell has clue, label and marked all null, and the view puts
//                   // no clue or fact id in its DOM (no data-clue, no data-fact): only "<slot label>:
//                   // Hidden" or "Evidence destroyed"; fact ids can name the answer (b_lindqvist_device)
//                found, total, destroyed,               // this suspect's shown, all and destroyed cells
//                mark: 'undecided'|'guilty'|'clear', profile, because: [factIds], locked,
//                verdict: { value, kind } | null,
//                outcome: 'right_guilty'|... | null,   // only when revealed (reveal now, or closed)
//                decidable, nudge, nudgeHow }],         // nudge = decidable && model.nudgeOn && !verdict && !closed; nudgeHow = decidedBy when nudge, else null
//   nudgeOn, closed, canSubmit, submitBlockedBy: [suspect names] | null,
//   footerLine,                                  // closeRoute until every suspect has a verdict, then closeHint; null when closed
//   clearsByDefault,                             // true when `allowed` has neither `trust` nor `final` (no kind records a clear; §6.3)
//   faded: [factIds], recovered: [factIds], favours: [suspectIds]
// }
export function buildDebriefModel(social, globals)
// -> { heading,
//      cards: [{ id, name,
//                truth: { status, profile, profileLabel },
//                verdict: { value, kind } | null,          // kind 'none' shows as "Not named"
//                mark: { mark, profileLabel, because: [labels] } | null,
//                outcome,
//                held: [labels],
//                why: [{ profileLabel, met, clause, labels }],   // every card: the matched clause (guilty) or each profile's
//                                                          // failing clause (clear), with the clue labels behind it; for a
//                                                          // threshold, the marked count and labels
//                notRuledOut: { label, place, closed } | null,   // innocent, "Not named", still undetermined at close
//                alreadyHeld: { labels, clause } | null,   // wrong, or missed and never named, when the held clues already decided it
//                settling: [{ label, place, closed }] | null,   // otherwise, for a wrong or missed call: smallest settling set, each with its route's place;
//                                                          // also for an early right call (ids from verdicts.<s>.settling, stored at the verdict, §4.5)
//                early: bool,                              // a verdict given while undetermined (decidedAtVerdict false), right or wrong
//                notes: [string],                          // debrief.notes whose suspect is this card and whose condition holds
//                otherProfile: { truthLabel, markedLabel } | null,   // right_guilty with marks.<s>.profile set and not truth.profile
//                byCount: [{ label, how }] }],             // how: 'count' | 'pigeonhole' | 'markedForced' (§5.1), picks the §6.3 line
//      favoursBackfired: [{ name, line }], destroyed: [{ label, recovered, afterClose }], saved: [{ label, place }],
//      closingLine, noBlame: 'allRight'|'missed'|'misread'|'notActed'|'early',
//      summary: { right, total, early, reasonedClears,     // early: right calls made before the evidence decided them
//                 rightGuilty, guiltyTotal, wrongGuilty, rightClear } }   // from grade().counts
export function buildRetryModel(social, globals)   // -> { offered: bool } : names nothing (§5.5 Retry)
```

It reads `social.deduction`, `social.intelFacts`, `social.people`, the `se_intel_*` globals and the
per-thing deduction globals (`deduction_case`, `ded_v:<suspect>`, `ded_mark:<suspect>`, `ded_fav:<suspect>`,
`ded_nudged:<suspect>`, `ded_kow:<suspect>`, `ded_seen:<fact>`, `ded_faded:<fact>`, `ded_saved:<fact>`;
§4.5); it calls the evaluator (§5.1) for `decidable`, the truth, `settlingFacts`,
`brokenClause` (each clear card's `why`), `matchedClause` (each guilty card's `why`, with the counted
marked cells for a threshold). `alreadyHeld.labels`, `settling` and `byCount` come from the ids
`recordVerdict` stored with each verdict (`deciders`, `settling`, `byCount`, §4.5: `heldDeciders`,
`settlingFacts` and `byCount` on the held set at the verdict, or at close for kind `none`; never the truth;
`byCount` scoped to the deciding clause's leaves, §5.1), because the model, pure over the current globals,
cannot rebuild an earlier held set. A route is closed when its `closedBy` global is true at close. A fact's place is
the authored `place` of its first open route, else of its first route, with `closed: true` on that
settling entry (§4.2: an `npc` route without
one prints the NPC's `social.people` name; a favour, "<name>'s favour"); the model never prints a raw id.
`why` comes from the evaluator run with every fact held (the truth), so it explains right calls as well as
wrong ones, worded by §5.1's clause rules: "Courier: no, carries a ward charm"; "Devotee: yes, 3 marked
clues (wants a promotion, sigil ring, burner SIM)", labels in slot order (`deduction/sim/extra.js lines`). `early` is `decidedAtVerdict === false` for any verdict that
is not kind `none`. Cell order within a slot is fact order in
`intelFacts`, so the board is stable between opens. A cell is `destroyed` when its fact is faded and not
held; `recovered` lists faded facts that are now held. A shown cell's `recovered` flag comes from
that `recovered` list (no global holds a recovered list of its own; the `ded_faded:<fact>` globals and
the held set give it): such a cell reads "<label> (recovered)" and says so in its aria text.

### 6.3 Fixed strings (engine-owned)

The rows live in `systems/deduction-strings.js`, which the board model and the runtime both read. That
module is pure, with no imports: `export function deductionStrings(voice)` returns this table as an
object, with the Pulp column applied when `voice === 'pulp'` (`deduction.voice`, §4.1). An empty or
missing Pulp cell means the plain text. Authored fields always win over both.

**Shared board wording (DR-14, decided in M1).** Since 2026-10-22 the intel board's own wording is
overridable through `social.intelBoard.labels` (`ready`, `notReady`, `readyLine`, `progress`,
`toastTitle`, `caseButton`) and `intelBoard.groups`, read by `boardLabels` / `boardGroups` in
`minigames/intel-board/board-model.js`, and the "Ready to approach" toast title comes from
`readyToastTitle()` in `systems/social-intel.js`. A deduction case keeps that wording where it shares it:
the runtime and P10-G call `readyToastTitle()` for the ready toast (never the literal), and a deduction
case's "Ready to approach" text and case-file button follow `intelBoard.labels` when set. The rows below
are only the deduction layer's own strings; none duplicates an `intelBoard.labels` key. H2's
`intel-board-deduction.css` uses the board's font tokens: `var(--se-font-readable)` (GNF) for all text and
`var(--se-font-address)` (also GNF) for any address, at 16px or larger. Pixel fonts only; no other face.
Every string in the table is engine-owned UI text and is rendered with `textContent` (§6.4).

| Key | Text | Pulp (`voice: "pulp"`) |
|---|---|---|
| Profile card heading | "What to look for" |
| Above the profiles | "Any one profile is enough. A profile may fit nobody, or more than one." |
| Profile `parts`, `any` | "<Label> if either is true:" ("<Label> if any of these is true:" above two), then one item per line, joined by a bold "or" |
| Profile `parts`, `all` | a checklist, one item per line, joined by a bold "and" |
| Counts sub-heading | "Clues in this case (guilty or not)" (the count lines below it are grouped by slot) |
| Counts summary (below 700 px) | "Clue counts (<n>)" |
| What is left, per slot (inside the counts block; hidden once nothing in the slot is hidden) | "Still hidden here: <n> clues, <whose>. Not yet found: <clues>." e.g. "Still hidden here: 2 clues, both Dr Okafor's. Not yet found: brass key, 1 notebook." |
| Count line (default) | "<Label>: <n> in this case. Found: <names>." (the suspects it was found on), "Found: none yet." when none is found, and " (all found)" after the names once every copy is found (authored `countLine` replaces the first part, "<Label>: <n> in this case.") |
| Stakes line, `strict` | "Stakes: one wrong or missed call loses the mission." | "Stakes: one wrong or missed call loses the mission. There is no second chance." (with `stakes.retry: 1`, the plain line) |
| Stakes line, `costly` | "Stakes: a wrong call will change what you can do next." | "Stakes: a wrong call will change what you can do next. They notice who is asking." |
| Stakes line, `light` | "Stakes: a wrong call shows in the debrief. It does not change what you can do." (true in every `light` case: no play-changing effect, DL9(a); in B the ending is the same whatever the outcome, and only the debrief and its notes differ) |
| Stakes line suffix when `stakes.scoreLine` is true | " A wrong or missed call also costs part of your score." (the client does not read `mission.json`, so the author states it; DL9 allows `scoreLine` only when `solvedTask` is set and the mission's scoring mode is `tasks`, §3.9) |
| Stakes line, `hidden` | "The stakes are not known." | "The stakes are not known. Choose as if they matter." |
| Cell, hidden | "Hidden" |
| Cell, destroyed | "Evidence destroyed" |
| Cell, recovered | "<label> (recovered)"; aria text "<slot label>: <label>, recovered" |
| Cell, new | "New" (a tag on a cell granted since the board last closed) |
| Board progress (header) | "<n> of <total> clues found" |
| Card progress | "<n> of <m> clues found." plus " <k> evidence destroyed." when k > 0 |
| Batch grant toast (`grant_facts`, a favour) | title "Case file", "Noted: <n> clues from <place>" |
| Marked | `icon('star')` (the board's pixel icon helper, `assets/icons/star.png`) plus the word "marked" (`deduction.markedLabel` replaces the word); no glyph in the text |
| Mark buttons | "Undecided", `<guilty noun>`, `<clear noun>` |
| Profile picker | "Which profile?" |
| Clear reasons | "What rules them out? (optional)" |
| Clearing by default (beside the marks, when no kind in `allowed` records a clear) | "Leaving someone unnamed clears them." |
| Locked mark (text in place of the mark control) | "Verdict given: <noun> (<kind word>)", e.g. "Verdict given: Cultist (knocked out)" |
| Nudge | "You have enough to decide about <name>." |
| Nudge, how (the next line, same in both voices) | `count`: "Check the counts."; `card`: "Check what's on their card." |
| Nudge, marked suspect (after the how line) | "Check your mark against the profiles." |
| Final call panel, a mark still Undecided | "Anyone still Undecided will be cleared." then the stakes line again |
| Final call panel, nudge on | "You are guessing on: <names>." (marked suspects the held clues do not decide) or "Every mark rests on the evidence." |
| First punch on a suspect | "Knocking out a suspect counts as accusing them." |
| Profile card, attacks on and `ko` allowed (from the start) | "Knocking out a suspect counts as accusing them. It can't be undone." |
| First-punch suffix in a strict case | " A wrong one loses the mission." |
| Mark confirmations (live region) | "Marked <name>: <guilty noun> (<profile label>).", "Marked <name>: <clear noun>.", "Marked <name>: Undecided." |
| Reveal-now outcome toasts | "Right call: <name> matched the <profile label> profile." / "Wrong call: <name> matched no profile." / "Missed: <name> matched the <profile label> profile." / "Rightly cleared: <name> matched no profile." / a right call made while undetermined: "Right call, but the evidence hadn't decided it yet." |
| Verdict recorded (`reveal: "end"`) | "Verdict recorded: <name>, <kind word>. You'll see how it stood when the case closes." | "Verdict recorded: <name>, <kind word>. You'll learn whether you were right when the case closes." |
| Board intro (until the first mark) | "Check each suspect against what to look for. Your marks are notes; nothing counts until you act on it." |
| Final call confirm | "This closes the case." | "This closes the case. Once it's done, it stays done." |
| Truth line (debrief) | "The evidence says: <guilty noun> (matched the <profile label> profile)" / "The evidence says: <clear noun> (matched no profile)"; when the case has one profile, "The evidence says: <guilty noun> (matched the profile)" |
| Early call (debrief card) | wrong, guilty: "You named them before the evidence decided it."; wrong, clear: "You cleared them before the evidence decided it."; right: "Right call, made before the evidence settled it. <label>, from <place>, would have." |
| Closed route (after a place with `closed: true` whose global is not a `deduction_faded_` one) | "That route had closed after a wrong call." |
| Destroyed evidence (debrief) | "Evidence destroyed: <label>, from <place>." then "Recovered later." or "Not recovered."; "(after the call)" when it was destroyed after close; for each fact in `state.saved`, "Saved before the stop: <label>, from <place>." |
| Favour, no `debriefLine` | "You helped <name> before checking them." | "You did <name> a favour before you knew what they were." |
| Runtime toast, tamper default (type `warning`) | "Someone has been at the evidence: <name>, <slot label>. It may turn up elsewhere." (the faded fact's suspect and slot) | "Someone has been at the evidence, and a clue is gone: <name>, <slot label>. The case file shows what was lost." |
| Runtime toasts | a stopped Finish "The case file could not be closed yet. Open the case file to try again."; Finish after "Keep going" at the engine's ending warning, or with the ending held (§5.5 step 0) "The case file stays open on the debrief. Finish it when you're ready."; loading "Opening the case file…" |
| Summary | "Named and matched a profile: <right_guilty> of <guilty total>. Named but matched no profile: <wrong_guilty>. Rightly left alone: <right_clear>, <reasoned> with a reason." plus "; <early> named before the evidence decided it" only when `early` > 0 |
| Right call, other profile (debrief card) | "Right call, but they matched <truth profile label>, not <marked profile label>." (a `right_guilty` card whose marked profile differs from the truth's) |
| Final call | "Make the call", "Confirm the call", "Go back", "Mark every suspect first. Still undecided: <names>." |
| Verdict line | "Verdict: <noun> (<kind word>)", kind words: accused, reported, knocked out, acted on, vouched for, final call; kind `none`: "Not named" |
| Outcome words | "Right call", "Wrong call", "Missed: guilty but not named", "Rightly cleared" (a right call with `icon('mark-tick')`, a wrong or missed one with `icon('mark-cross')`, beside the words, no glyph in the text); for kind `none` on an innocent: "Not named (innocent)" |
| Debrief | "How the case stood", "What you held", "Why", "Your note", "You already held what settled it", "The clue that would have settled it", "This would have ruled them out: <label>, from <place>.", "from", "View the debrief", "Finish" |
| Retry panel | "Some of your calls were not right. Try again once, or see the debrief.", "Try again", "See the debrief"; small print "Seeing the debrief ends your chance to try again." | body: "Something in your reckoning is wrong. You can try once more, or see the debrief." |
| Why lines | "<Profile>: yes, <clause>" / "<Profile>: no, <clause>"; threshold "<k> marked clues (<labels>)", "1 marked clue (<label>)", "no marked clues", and when it fails ", and no room for <n−k> more" |
| Count elimination (`how: 'count'`) | count 1: "<Label>: the only one was found on someone else, so <name> could not have it."; count 2: "<Label>: both were found elsewhere, so <name> could not have one."; count above two: "<Label>: all <n> were found elsewhere, so <name> could not have one." |
| Pigeonhole (`how: 'pigeonhole'`) | "<Label>: only <name> had room left for it." |
| Forced marked cells (`how: 'markedForced'`) | "Only <name> had room left for the remaining marked clues." |
| No-blame line, acted early | "Some calls came before the evidence had decided them. Checking the board until a suspect is settled is the habit that avoids a guess." |
| No-blame line, a missed clue | "A missed clue is not a mistake in judgement. The debrief shows where the evidence was." | "A clue you never found is not a failure of judgement. The debrief shows where it was hidden." |
| No-blame line, the rule misread | "The evidence was there. Checking each profile line against it is the habit that catches this." | "The signs were in your hands. Hold each line of the profile against them, one at a time. That habit is what keeps them out." |
| No-blame line, all right | "Every call matched the evidence." | "Every call matched the evidence. Nothing slipped past you." |
| No-blame line, worked out but not named | "You had worked it out. Naming them is the step that turns evidence into a result." | "You saw them for what they were. Naming them is what stops them." |
| Close hint (default) | "Everyone has a verdict. Close the case when you're ready." | "Every suspect has a verdict. Close the case when you're ready." |

The no-blame line is chosen by case, in this order: "rule misread" when any wrong call had
`decidedAtVerdict` true; "worked out but not named" when a missed guilty was never named but was already
decided at close; "acted early" when any verdict (right or wrong, not kind `none`) had `decidedAtVerdict`
false; "a missed clue" when any other call was wrong or missed; else "all right" (which therefore never
shows when a call was a guess). There is no authored override. Every player-facing engine string lives in
this table; a builder adds a row here rather than writing a string elsewhere. The
validator runs DL15 over the authored strings; these engine strings are checked once by the board's own
test (§11.4).

### 6.4 Rendering

New `minigames/intel-board/deduction-view.js`: `renderDeductionBoard(root, model, handlers)` and
`renderDebrief(root, debriefModel, handlers)`, each returning `{ destroy, getState }`, every string
through `textContent` (the `h()` helper pattern, `intel-board-minigame.js:55`); authored strings (labels,
places, notes, `closingLine`, `briefText`) go through `displayDashes()` (`utils/display-dashes.js`) first.
The deduction view renders inside `.ib-root` and adds no frame of its own. The board intro line, "Leaving
someone unnamed clears them." and the stakes line use `.se-notice`; the title uses `.se-window-title`; the
scrolling card list carries `.pixel-scroll`. `intel-board-deduction.css` has 2px solid borders only, no
`border-radius`, shadows or gradients, and every selector sits under the deduction root class (§4.10
invariant 3). Layout, top to bottom:

1. Header: title (`.se-window-title`), the board progress line ("<n> of <total> clues found") and the
   shared pixel × from `this.buildCloseControl()`; no text Close button. Below it the board
   intro line (§6.3) until the player's first mark.
2. Live region (`role="status"`, `aria-live="polite"`) for nudges, mark confirmations, verdict outcomes:
   one node for the overlay's life, outside the re-rendered subtree, cleared then set for each message.
3. Profile card: heading, the fixed line above the profiles, one entry per profile (label as a heading,
   then its `parts` as §6.3 renders them, else its `text`), the counts list under
   its own sub-heading "Clues in this case (guilty or not)", grouped by slot, each slot followed by its
   "Still hidden here" line while it has hidden cells, then the stakes line and `briefText`. Below
   700 px the counts block sits in a `<details>` that starts closed, summary "Clue counts (<n>)"; on wider
   screens it starts open.
4. Suspect cards, one per suspect, in `suspects` order. Card heading: the suspect's headshot (`applyHeadshotBox` from `utils/npc-headshot.js`, source from the
   suspect's NPC record, silhouette when there is none), name, role, the card progress line. The static
   import of `utils/npc-headshot.js` sits in `deduction-view.js`, which is loaded by `import()`; the
   board test's copy list gains the file.
   Then one row per slot: slot label, then its cells (a "New" tag on each `isNew` cell). Closing the board
   calls `runtime.markSeen()`. Under the slots: the mark control (a radio group of three with a roving
   tabindex), the profile picker after a guilty mark (skipped when the case has one profile; a radio
   group too; it repeats the chosen profile's
   `parts` unticked), the optional reasons picker (native checkboxes in a fieldset, the held clue labels
   of that suspect) after a clear mark, the nudge line and its how line, and the verdict and outcome lines when present.
   After a verdict the mark control becomes text: "Verdict given: Cultist (knocked out)" (§6.3).
5. Footer: the authored `closeRoute` while the case is open and some suspect has no verdict, then
   `closeHint`; "Make the call" when `canSubmit`; "View the debrief" once closed, and only when no retry is
   still due (`debriefPending` false, or `retryUsed` true); while one is due the board opens on the retry
   panel instead (§5.5 "Runtime and board").

**Accessibility** (`designs/03_intel_board.md` "Accessibility and small screens"): a list of cards, one
column below about 700 px, nothing dragged, every control reachable by keyboard (buttons by Tab with Enter
and Space; radio groups by Tab, then the arrow keys), 44 px targets, the tick and cross pixel icons (`mark-tick`, `mark-cross`) always with words, marked
clues as the `star` pixel icon plus the word, GNF through `--se-font-readable` at whole-pixel sizes. Each cell is a
list item whose text reads its state in full ("What they carry: brass Tesseract key, marked"). The
runtime's toasts reach screen readers through its own live nodes (§5.5 "Announcements"); with attacks on
and `ko` allowed, the profile card carries the §6.3 knockout line from the start. Every control carries a
stable `data-suspect` and `data-control`, and the view restores focus to the same control after every
rebuild.

### 6.5 Marks and persistence

The board writes nothing itself. Mark changes go through `runtime.setMark(...)` (injected as
`params.runtime` in tests, else `window.deductionRuntime`), which writes the one global `ded_mark:<suspect>` through `writeGlobal` and
syncs it as a per-key delta, so one mark sends one key of tens of bytes. Opening and closing the board
writes `ded_seen:<fact>` booleans the same way, one key per newly seen fact, and nothing when no fact is
new. There is no `deduction_state` object. The board then rebuilds its model. Marks after a verdict (including a KO under `final`) and after
close are refused by the runtime (`setMark` returns `{ ok: false, reason }`) and shown locked. Declining
the retry also goes through the runtime (`runtime.declineRetry()`), never a write of the board's own. The
keys are bounded by authoring (suspects and cell facts) and never grow with play time (§4.5).

### 6.6 The final call

Visible only when the board was opened with `allowSubmit`, `verdicts.when` is `final`, `final` is in
`allowed`, the case is open, and `finalCall.requireGlobal` (if set) is true. "Make the call" checks
`requiresAll` (every suspect marked guilty or clear; a KO'd suspect counts as marked); if not met, the
live region names the undecided. Otherwise a confirm panel lists each suspect with their mark and profile,
says "This closes the case.", adds "Anyone still Undecided will be cleared." and the stakes line again
whenever a mark is Undecided, and, only with the nudge on, "You are guessing on: <names>." or "Every mark
rests on the evidence." (§6.3). The panel is an in-overlay sub-panel registered with
`this.pushLayer(goBack, 'final-confirm')`, so Escape runs "Go back" first and leaves the board open. It uses
the shared confirm look (`.game-confirm-dialog`, `.game-confirm-btn`), or `gameConfirm(text, 'Confirm the
call', 'Go back')` if the builder confirms it can open with focus on the second button, and opens with focus
on "Go back". It has no × and no Close or Cancel button: its two named buttons are "Confirm the call" and
"Go back". Confirm calls
`runtime.submitFinal()`, which checks the same conditions again itself (`final` allowed, case open,
`requireGlobal`, `requiresAll`) and returns `{ ok: false, reason }` without writing when one fails (a
console or bridge call cannot skip them); otherwise `reconcileKOs()`, a `final` verdict for each suspect
without a verdict, from their mark (undecided counts as clear; each verdict is one `ded_v:<suspect>`
write), then `close()`, which sets `closed` and `debriefPending` in `deduction_case` and calls this board's
`showView` with the retry panel or the debrief (§5.5). The retry panel is registered with
`this.pushLayer(declineRetry, 'retry')` and has no Close or Cancel button: its named buttons are "Try
again" and "See the debrief", and its × and Escape act as "See the debrief". The board does not re-render on its own after the
call. A jsdom case in §11.4 presses Escape on the confirm and checks that it runs "Go back" and leaves the
board open.

### 6.7 The debrief view

Inside the same overlay (`view: 'debrief'`). Heading, then one card per suspect with the lines of §3.10:
name; truth ("The evidence says: Insider (matched the profile)", B having one profile, or "The evidence
says: Not an insider (matched no profile)"); the verdict
line; "Your note" with the player's mark, profile and reasons; the outcome words (on a right call whose
marked profile is not the one that matched, "Right call, but they matched <truth profile label>, not
<marked profile label>."); any authored notes; "What you held"; "Why"
with the `why` lines (on every card, right calls included); then, for a wrong or missed call, either "You
already held what settled it: <labels>. <clause>" or "The clue that would have settled it: <label>, from
<place>"; for an innocent not named and not ruled out, "This would have ruled them out: <label>, from
<place>."; for an `early` card, the early-call line of §6.3 ("You named them before the evidence decided
it.", its clear form, or the right-call form); any count line (by `how`,
§6.3). Then: favours done for a guilty suspect (the favour's `debriefLine`, else the §6.3 fallback),
evidence destroyed (the §6.3 lines), the authored `closingLine`, the chosen no-blame line, the summary
(§6.3: "Named and matched a profile: 1 of 1. Named but matched no profile: 1. Rightly left alone: 2, 2 with
a reason; 1 named before the evidence decided it"),
and "Finish". Every line comes from §6.3 or authored data. The opt-in retry is not on the debrief: it is the
panel before it (§5.5 "Retry"), so the debrief never shows the truth to a player who can still change the
call. The panel's "See the debrief" (also what its × and Escape do) records the decline (`retryUsed` in
`deduction_case`) and waits for the sync before the
debrief renders, so a reload after any answer has been shown never offers the retry again. Finish
(or the × or Escape) closes the overlay, then calls `runtime.finishDebrief()` without awaiting it
(§5.5 "Endings"; it writes `debriefPending` and `debriefSeen` in `deduction_case`).

The debrief keeps §6.4's keyboard rules: stable `data-suspect` / `data-control` on its controls and focus
restored after a rebuild.

Pattern taken from `minigames/episode-runner/debrief-view.js` (one card per item, plain text, a no-blame
line); that file is triage-specific and is not reused directly.

**Score lines under a host that hides results** (DR-19, decided in M1). The episode debrief now hides score
figures when the host hides results (`awarenessSettings().showResult === false` in
`minigames/episode-runner/episode-model.js`), not only in facilitated mode. The deduction board follows
the same rule for its one score line, the stakes-line suffix of `stakes.scoreLine` (§6.3): with
`window.breakEscapeConfig`'s host setting hiding results, the suffix is left off the board footer and the
debrief. Verdicts, outcomes and the summary counts stay (they are the lesson, not a score). P10-H1's model
takes the flag as an input; P10-H2 reads it the way the episode runner does.

### 6.8 Test state

`getTestState().board.deduction` is built from the same pure model, which reads the per-thing globals
(`deduction_case`, `ded_v:<suspect>`, `ded_mark:<suspect>`, `ded_seen:<fact>` and the rest, §6.2); there is
no `deduction_state` object to read. A nudge held for a later toast reads as `ded_nudged:<suspect>` equal to
`"pending"` and `true` once shown (§4.5).


```jsonc
{ "view": "board", "title": "...", "closed": false, "canSubmit": false, "submitBlockedBy": null,
  "progress": { "found": 3, "total": 12 }, "footerLine": "...", "clearsByDefault": false,
  "profiles": [ { "id": "insider", "parts": null } ], "counts": { "grievance": { "count": 2, "found": 1 } },
  "remainingBySlot": [ { "slot": "device", "hidden": 2 } ],
  "stakesLine": "...", "briefText": "...",
  "suspects": [ { "id": "ded_b_okoro", "found": 1, "total": 3, "destroyed": 0,
                  "cells": [ { "fact": "b_okoro_access", "state": "shown", "marked": false, "isNew": true, "recovered": false } ],
                  "mark": "guilty", "profile": "insider", "locked": false, "verdict": null, "outcome": null,
                  "decidable": true, "nudge": true, "nudgeHow": "card" } ],   // nudgeHow "count", "card" or null
  "live": "...",
  "debrief": null }
```

On the debrief view, `debrief` holds `{ cards: [{ id, outcome, verdictKind, why, notRuledOut, alreadyHeld,
settling, early, byCount, notes, otherProfile }], saved, noBlame: "allRight"|"missed"|"misread"|"notActed"|"early", summary }`
(`verdictKind` may be `"trust"`; `notRuledOut` and each `settling` entry keep their `closed` flag). On the retry panel,
`view` is `"retry"` and `debrief` is null. `decidable` is in the test
state for bridge checks only; the screen shows it only through the nudge. Bridges find controls by their
`data-suspect` and `data-control` attributes (§6.4), and a locked mark reads "Verdict given: …" as text.

