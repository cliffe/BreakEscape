# Deduction plan resync 2026-11-26: BOARD

Scope: plan lines 349–368, 509–623, 1859–1873, 1922–1977, 1977–2304, 2698–2745, 4438–4475, 4787–4875; minigames/CATALOGUE.md E1–E17 table (lines 322–345). Reviewer model: Opus 5.5. Base for drift: 074362dee..HEAD (6d67f6c51).

UI rules used: no single checked-in rules doc exists; the rules are the user's picks recorded in `docs/agents/UI_PASS_RESUME.md` (line 112: C-X1, C-X3, C-X8 B; line 128/142: C-X4 `.se-notice`, "x for ✗") and enforced by `test/js/minigame-se-close.test.mjs` and `test/js/minigame-text-crisp-css.test.mjs`. All paths below are under `public/break_escape/` unless they start with `test/` or `docs/`.

## Findings

### BRD-1 [major] Source Sans 3 is no longer allowed on the board
- Plan: §6.3 line 2101–2102: "the GNF pixel font for SE minigame text, Source Sans 3 kept for addresses"; §6.4 line 2210 (Accessibility): "… marked clues as symbol plus word, Source Sans 3."
- Code now: `css/fonts.css:83-89`: C-X8 (user pick 2026-11-14) sets `--se-font-address` to GNF too ("GNF everywhere"); Source Sans 3 is only a fallback for glyphs GNF lacks. `test/js/minigame-se-close.test.mjs:190` pins it ("C-X8 the address font points at GNF, addresses stay at 16px or larger"). The board's own CSS still has a stale header comment (`css/intel-board-minigame.css:3`) but uses `var(--se-font-readable)` (`:30`), which is GNF.
- Effect: H2 would set the deduction CSS in Source Sans, which every UI review now flags as a breach of the pixel-font rule.
- Fix for the plan: §6.3 line 2101–2102 → "`intel-board-deduction.css` uses the board's font tokens: `var(--se-font-readable)` (GNF) for all text and `var(--se-font-address)` (also GNF) for any address, at 16px or larger; no Source Sans." §6.4 line 2210: replace "Source Sans 3" with "GNF through `--se-font-readable`, whole-pixel sizes".

### BRD-2 [major] The ✦ and ✗ glyphs are not in GNF; the board already has pixel icons for marks
- Plan: §6.3 line 2126 `"✦ marked"`; line 2156 outcome words "each with the tick or cross icon"; §6.4 line 2210 "✓/✗ always with words"; §11.4 line 4859 tests for the literal "✦ marked".
- Code now: `fc-query assets/fonts/gnf.ttf` lists U+2713 (✓) but not U+2717 (✗) or U+2726 (✦), so those fall back to Source Sans (non-pixel). UI pass rule "x for ✗" (`docs/agents/UI_PASS_RESUME.md:116`, `:128`; test `minigame-se-close.test.mjs:206`). The board draws marks as pixel icons: `icon(name)` at `js/minigames/intel-board/intel-board-minigame.js:70`, using `assets/icons/mark-tick.png`, `mark-cross.png`, `mark-question.png`, `mark-exclamation.png` (also `star.png`).
- Effect: the "marked" tag and ✗ render in a smooth font; one look per concept is broken (the recon/defender modes use icons for the same marks).
- Fix for the plan: §6.3 "Marked" row → "`icon('<marked icon>')` plus the word "marked" (`deduction.markedLabel` replaces the word); no glyph in the text". Name the icon: reuse `star.png` or add `assets/icons/mark-marked.png` (new pixel art, 16px, ask first). Outcome rows: `icon('mark-tick')` / `icon('mark-cross')` beside the words. §6.4 line 2210: "tick and cross pixel icons, always with words". §11.4 line 4859: test the word "marked" and the icon element, not "✦ marked".

### BRD-3 [major] Close is now the shared pixel × from `buildCloseControl()`
- Plan: §6.1 lines 1998–2004 ("its own Close … the board overrides `requestClose()` and its Close button"); §6.4 line 2185 header "title, the board progress line, Close".
- Code now: commit e509a4091 (C-X1) replaced the board's three hand-rolled text "Close" buttons with `this.buildCloseControl()` (`intel-board-minigame.js:153`, `:186`, `:365`). `js/minigames/framework/social-overlay.js:52-69`: builds `.se-overlay-close` with `&times;`, aria-label "Close", and its click calls `this.requestClose()`. `test/js/minigame-se-close.test.mjs:31`, `:168` fail any hand-rolled text Close in SE scenes.
- Effect: a deduction header built as the plan reads ("Close") would add a text button the tests and the X-closes rule reject.
- Fix for the plan: §6.4 item 1 → "Header: title (`.se-window-title`), progress line, and the shared × from `this.buildCloseControl()`". §6.1 last bullet → "On the retry and debrief views the board overrides `requestClose()` only; the × and Escape both reach it (`social-overlay.js:62`, `:107-128`), so no separate Close-button handler". Keep "Finish" on the debrief as the named action.

### BRD-4 [major] The final-call confirm and retry panel should use the shared confirm look and the overlay's layer stack
- Plan: §6.6 lines 2228–2235: a bespoke modal dialog, focus on "Go back", Esc is "Go back"; §5.5 retry panel (referenced at §6.4 line 2206).
- Code now: the rule's exception for confirms (two named buttons, no X) fits the plan's wording. The shared confirm is `gameConfirm(message, confirmLabel, cancelLabel, options)` (`js/systems/notifications.js:1212`; `textContent`, `white-space: pre-wrap`, so a multi-line suspect list works). In-overlay sub-panels register with `pushLayer(close, name)` (`social-overlay.js:98`), which makes Esc close the top layer first; `_onEscape` also yields to any open game modal through `openModalCount()` (`:109`). Nothing in the plan names either.
- Effect: a third confirm look (one look per concept), and Esc handling that duplicates or fights the overlay's own.
- Fix for the plan: §6.6 → "The confirm panel is an in-overlay sub-panel registered with `this.pushLayer(goBack, 'final-confirm')` and styled with the shared confirm classes (`.game-confirm-dialog`, `.game-confirm-btn`), or `gameConfirm(text, 'Confirm the call', 'Go back')` if the builder confirms it can open with focus on the second button; no × on the confirm." Same for the retry panel (`pushLayer(declineRetry, 'retry')`). Add a jsdom case in §11.4: Esc on the confirm runs Go back and leaves the board open.

### BRD-5 [minor] Name the shared SE chrome: frame, title, notice, scrollbar
- Plan: §6.4 lists layout but no shared classes; §5.9 line 1862 adds a new stylesheet.
- Code now: the board root already draws the 9-slice frame (`css/intel-board-minigame.css:22`, `border-image: var(--se-frame-image, …mail-frame.png)`); shared `.se-notice` (2px dashed, square) and `.se-window-title` (16px) live in `css/utilities.css` (pinned by `minigame-se-close.test.mjs:113-119`); scroll areas use `.pixel-scroll` plus a "More below" cue (user rule). `MinigameScene` gained `static framed` (C-X2, `minigame-se-close.test.mjs:55`).
- Effect: risk of a second frame, a new notice look, or a default scrollbar inside the board.
- Fix for the plan: §6.4 add: "The deduction view renders inside `.ib-root` and adds no frame of its own. The board intro line, 'Leaving someone unnamed clears them.' and the stakes line use `.se-notice`; the title uses `.se-window-title`; the scrolling card list carries `.pixel-scroll`. `intel-board-deduction.css`: 2px solid borders only, no `border-radius`, shadows or gradients."

### BRD-6 [major] Suspect cards have no NPC headshot
- Plan: §6.4 item 4 line 2195: card heading is name, role, card progress line.
- Code now: user rule "wherever an NPC identity appears, show their headshot (`assets/characters/<key>_headshot.png`, never a talk-image crop, silhouette fallback)". Shared helper `js/utils/npc-headshot.js` (`npcRecordFor` :232, `headshotSourceFor` :247, `applyHeadshotBox` :177). The existing intel board shows none (no headshot/avatar in `minigames/intel-board/*.js`), so the plan would not pick one up by copying the board.
- Effect: UI review flags each suspect card; the case looks unlike the rest of the SE lab.
- Fix for the plan: §6.4 item 4 → "Card heading: the suspect's headshot (`applyHeadshotBox` from `utils/npc-headshot.js`, source from the suspect's NPC record; silhouette when none), name, role, progress line." The view is loaded by `import()`, so the static import sits in `deduction-view.js`; add `utils/npc-headshot.js` to `social-deduction-board.test.mjs`'s copy list. Whether the recon cards get headshots too is a separate call for the orchestrator.

### BRD-7 [minor] Line anchors in `intel-board-minigame.js` moved
- Plan: §5.9 line 1864–1865: `closeResult :765`, `getTestState :772`; §4.5 line 875: `_writeState` at `:754-757`.
- Code now: `closeResult` `:764`, `getTestState` `:771`, `_writeState` `:753-756`. `SUPPORTED_MODES :53`, `h() :55`, `rebuild :112`, `_render :139` are unchanged.
- Fix for the plan: update the three numbers.

### BRD-8 [minor] More tests now copy or read `intel-board-minigame.js`
- Plan: §5.9 lines 1869–1871 list six tests; §11.4 line 4864 says "the five tests that copy it".
- Code now: nine tests reference it: the six named plus `test/js/minigame-se-close.test.mjs`, `test/js/minigame-text-crisp-css.test.mjs` (pins `h('details', { class: 'ib-slot-stuck' })` in the board file, `:156`), `test/js/social-lab-board-gap.test.mjs`. The crisp-text rule in `css/minigames-framework.css` keeps an exact class list (`minigame-text-crisp-css.test.mjs` EXPECTED); any new deduction text class added to it needs the fringe measurement that test's comment demands.
- Fix for the plan: §5.9 and §11.4: list the nine, say "pass unchanged", and add "the dispatch edit keeps the `ib-slot-stuck` details element".

### BRD-9 [major] `ops-log` now gives a real door log; E8 and the P3 workaround shrink
- Plan: §3.12 line 553 and P3 (577–581); §7.11 line 2707–2711 ("No relabelled VPN log as a door log … until E8"); §10.4 line 4443–4444 and row P10b-E8 (4466).
- Code now: new scene `ops-log` (`js/minigames/index.js:251`, `js/minigames/ops-log/ops-log-minigame.js`, object type `ops_log_terminal`, plan `docs/achitechture/OPS_LOG_ROWS_PLAN.md`): a `door_controller` source with `badge_swipe` rows, authored `seedRows` (§4.2 there), and an optional `anomaly.rowId` on a seed row with a flag and a done-global (`ops-log-minigame.js:64-70`, `:500-515`). Rows are server-held (`logSources` is withheld from the bootstrap) and a scenario with `logSources` must have a `gameClock`. No per-row grant exists; one flag only. Also `css/vpn-log-viewer-minigame.css` was removed (4629372fe; the stylesheet was unused, log-filter itself is intact).
- Effect: Phase 10b would build E8 column overrides for a door log the engine now has, and the Q11 block on Eldritch Hacker door logs may no longer need E8.
- Fix for the plan: §3.12 "Clue source: logs and records" add "ops-log `door_controller` (EH-I, IS; EH-C for a lodge door; server-held rows, needs `gameClock`)". P3: "ops-log door log (preferred) or log-filter"; keep the non-suspect anomaly rule for the ops-log flag. §7.11 line 2710–2711: "an Eldritch Hacker door log uses ops-log; a relabelled VPN log-filter only in fixtures". §10.4: drop the door-log reason from E8 (keep it only if a visitor or ledger log in log-filter is still wanted; else move E8 to the backlog) and rewrite line 4443–4444. Ask the owner whether Q11 is met by ops-log.

### BRD-10 [minor] Minigame list and count are stale
- Plan: §3.12 line 527: "54 minigames, 34 with a working role".
- Code now: registered since `074362dee`: `authenticator-live`, `code-device`, `helpdesk-request`, `network-view`, `ops-cracker`, `ops-log`, `patch-panel` (`js/minigames/index.js`), registry types `phone_friendface` and `rogue-ap` (`js/systems/minigame-registry.js:34-37`), and `capture-log`. Every minigame the plan names still exists under its type id (checked `minigames/index.js:198-261` and the registry); `dual-auth` is still unregistered.
- Fix for the plan: add ops-log as above; add the rest to "No fit" ("ops-layer access tools: code-device, authenticator-live, helpdesk-request, ops-cracker, capture-log, network-view, patch-panel, rogue-ap") and change the count, or say "54 as of 2026-11-03; ops-layer additions listed under No fit".

### BRD-11 [minor] P10b-E4 wording: five `card_emulated` emits, `cardId` already present
- Plan: §10.4 line 4462: "each `card_emulated` emit gains `targetId`" … "the three `card_emulated` emits"; catalogue E4 cites `rfid-minigame.js:299-303`.
- Code now: five emits (`js/minigames/rfid/rfid-minigame.js:332`, `:420`, `:447`, `:485`, `:502`, one new for a revoked clone), all carrying `cardId` (it was there at base too); no `targetId` anywhere. `card_cloned` is at `:559` and still has only `cardName`, `cardHex`.
- Fix for the plan: "the five `card_emulated` emits gain `targetId`"; anchor `card_cloned` at `:559`.

### BRD-12 [minor] Persistence: each mark re-sends the whole `deduction_state`
- Plan: §6.5 lines 2219–2223 (`setMark` updates `deduction_state.marks` and syncs); §4.5 lines 873–875 (under 4 KB).
- Code now: sync is a delta per top-level key (`js/state-sync.js:41-43`, `KEYED_SECTIONS` includes `globalVariables`), so any change to `deduction_state` sends the whole object. `writeGlobal(name, value, { openChat: false })` still exists (`js/systems/global-writer.js:146-151`). No other change to how minigame results are saved affects §6.5.
- Effect: within the delta-sync rule only because the value is bounded; the plan does not say so where the rule wants it said.
- Fix for the plan: §6.5 add one line: "Sync cost: `deduction_state` is one global; the per-key delta sync (`state-sync.js:41-43`) sends it whole on each mark change, at most about 4 KB (§4.5), bounded by the case size and never growing with play time."

### BRD-13 [minor] Authored text should pass through `displayDashes`
- Plan: §6.4 line 2183: "every string through `textContent`".
- Code now: `js/utils/display-dashes.js` turns a writer's " -- " into an en dash at display time; it is used in 59 engine files, including `gameConfirm` (`notifications.js:1235`).
- Fix for the plan: §6.4 → "every string through `textContent`; authored strings (labels, places, notes, `closingLine`, `briefText`) through `displayDashes()` first".

## Confirmed (still true)
- §5.12/§6.1: `case-file` → `startIntelBoardMinigame` in the registry — `js/systems/minigame-registry.js:25`.
- §5.12: `startIntelBoardMinigame` is unchanged since base (reads `data.mode || 'recon'`, passes `returnTo`, no `...options` spread), so S24's edits still apply as written — `js/systems/minigame-starters.js:1227-1245`.
- §5.12: `asObjectLike` wraps a bare object with no top-level `objectId` — `minigame-registry.js:58-66`; placed sprites carry `objectId` — `js/core/rooms.js:386`.
- §5.12: ink route sets `returnTo` on the opened minigame after launch — `js/systems/ink-minigame-launch.js:201-212`; it now waits until the tag's line is shown (`DEFERRED_LAUNCH_TAGS`), which does not affect the plan.
- §5.12: mapping route calls `startRegisteredMinigame(spec.type, { name, minigameData }, …)` — `js/systems/mapping-minigame.js:67` (file unchanged since base).
- §5.9: `SUPPORTED_MODES :53`, `rebuild :112`, `_render :139`, `h() :55` — `intel-board-minigame.js`; the board has no static import added since base beyond what it had (imports at `:46-49`).
- §6.3: no localisation or string-table system has been added; engine strings in one pure module still fits. None of the §6.3 rows are spoken lines (all are on-screen UI), so the spoken-lines rule does not apply.
- §6.3/§6.4: plain-text rendering with `textContent` matches the current rule and the board's own `h()` helper.
- §6.6: two named buttons with no × on a confirm matches the confirm exception of the X-closes rule.
- §10.4: E3, E5, E6, E7, E8, E10, E11, E12 are not built; their anchors still exist (`exercise-station-starter.js:90 recordCompletion`; `unlock-system.js:1861 unlockTarget`, `door_unlocked` at `:1877` and `item_unlocked` at `:1904` have no `method`; `esd-pushbutton-minigame.js:257 applyEsdOutcome`, reads `activatedVar` at `:73-76`, no write; `forensic-data-platform-minigame.js:184` bare-name `showIf`, `_onTabClick :293`; log-filter `LOG_FIELDS :57`, `FILTER_CATEGORIES :77`; `mixer-match-board.js:119 tryLink` (catalogue's `:141` stale), `writeGlobal` imported `:24`; coverage form still hard-codes "Meridian Cyber Insurance" `:79`, `_submitted :59`; nsm local `setGlobal` `:301`, second write `:340`). Every one of those files changed since base (UI passes), so builders re-read the anchors. log-filter lookups now follow the selected row and accept arrays (`log-filter-minigame.js:24`, `:922-925`), which suits E7's per-record `onOpen`.

## Not reached
- §6.7 "Score lines under a host that hides results" (`awarenessSettings().showResult` in `episode-model.js`) not re-checked.
- The engine's ending warning (§6.3 runtime toasts row) not checked; it belongs to the runtime slice.
