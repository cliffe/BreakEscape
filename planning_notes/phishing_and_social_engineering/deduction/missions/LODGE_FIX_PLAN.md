# Lodge fix plan (rev 3)

Status: PLAN ONLY. Rev 1 was a2f52e338; rev 2 (180d88094) answered `reviews/LODGE_FIX_PLAN_R1.md` round 1 (30f5ce270: 1 blocker, 9 majors, 16
minors, 2 nits); rev 3 answers its "Review round 2" (61c599b0c, 483027bf5: 1 major, 8 minors, 3 nits). Both response tables are in that file. Written 3 Dec 2026 on `build/deduction` at 30f5ce270. No scenario, ink or code was changed.
Rules: `docs/agents/DEDUCTION_BUILD_BRIEF.md` (never `rm`, port 3043, Node 22, `--no-graph`, the Rails flock with `RAILS_ENV=test`, commit
before testing, explicit pathspecs, the index-only patch for shared files, reports in 15 lines or fewer with no scenario, phishing or attack
text). This plan sits between L10 step 0 (the ledger) and L10 step 1 (the dialogue freeze): every packet lands **before** the freeze and
before any TTS work.

**Goal.** A fun, engaging mission, not a worksheet. The player is briefed and hooked in the first minute, is never stranded, feels smart,
and sees their choices matter. Each packet says which of those it serves.

**Rev 2 in one paragraph.** Favours no longer decide anyone: in the lodge a favour pays only its tip, so it can be offered in person
after one chat (B1). The tide shows tenths and drifts at 0.5 a minute, still capped below the first mark (M1). The opening rings on load
with no `voice` block, so it works on keyed and keyless servers and generates no clip until the owner answers L9's voice decisions (M2).
The case aim has no counter (M3). F-002 takes the data-only fix; the server lure judge is a later, owner-chosen packet (M4). Drop
feedback is scenario-scoped and waits for a traced cause (M5). Nothing in an open room decides a cultist (M6). Signposting has a budget
and the over-explaining items are cut (M7). The finale packet sets knockback and the confirm hold before any HP talk (M8). The writer
table covers every file, and F-093 is fixed in wave 0 (M9).

**Rev 3 in one paragraph.** Wave 1 stays at 0 validator errors: D1 moves the four-line `onEarn` change right after E1's DL8 walk (N1). E1's
scope names the real validator sites (N2). Landed lures keep their toasts and gain a data-only line from the phished member (n3). The tide
readout shows tenths on the board too (n5). Tasks 2 and 3 have named completions (n7), the suitcase trigger stays as the bag-tip fallback
(n8), wave 0's two packets have disjoint files (n9), and the P9 hint reads `deduction_missed === 0` (n4).

**Inputs.** `LODGE_FINDINGS_LEDGER.md` (0afe4aa94), `reviews/LODGE_DESIGN_R1.md`, `reviews/LODGE_DIALOGUE_R1.md`, `EH_LODGE_WALKTHROUGH.md`,
`FUN_AUDIT_2026-12-03.md` items 1, 2, 6, 7 and 8, `L7L_LIGHTING_PLAN.md` rev 2, `L9_TTS_PLAN.md` §7, `L10_PLAN.md`, `L7_LIVE_RUN.md`
(fec02df91), `reviews/LODGE_BLIND_1.md` (ee4ac1482), `reviews/LODGE_FIX_PLAN_R1.md` (483027bf5).

## 0. New findings since the ledger

The ledger stops at F-082. These rows continue it; the ledger's owner copies them in when it next updates.

| Id | Sev | Finding | Source |
|---|---|---|---|
| F-083 | Major | **S4 regression.** `t_lodge_stair_wake` (erb:5803) is `once: true`. After a reload the player respawns in the foyer; coming back down the stair, the doormen stay at their posts and never wake, so walking past skips the finale's stages | L7_LIVE_RUN follow-up item 3, question 1 |
| F-084 | **Blocker (provisional)** | The office RFID door (erb:2072-2075, `requires: lodge_office_card`) stayed locked with the spare staff card (erb:393-400, `card_id: lodge_office_card`), from the door and from the tray (game 1581, a swap-host game). The key safe route itself works. If it reproduces on a fresh game, the office is unreachable, and with it the roll, the door log, Wrona's online fact and the sea door | L7_LIVE_RUN follow-up item 4, question 4. Trace in P0 |
| F-085 | Minor | After the close, the desk line no longer offers the spare-card reason (`ded_l_secretary_line.ink:33`, `not deduction_closed`) | follow-up question 3. **Decision: intended** (P0) |
| F-086 | Major | The board does the deduction: the list counts name whose clue is still hidden and "(all found)", and the per-card nudge says "You have enough to decide about X" (`"nudge": true`, erb:4113; no `countsView`). The blind player called it "a guided worksheet" | FUN_AUDIT item 1(a); LODGE_BLIND_1 "Test rig" |
| F-087 | Major | The debrief credited Quayle as **Sworn** (the sigil) when the player named her from the tattoo and the vestry door (**Tidemarked**). The debrief shows the first profile true on the full truth (`deduction_eval.rb:376`, `deduction_case.rb:387`), so a right call reads as luck | LODGE_BLIND_1 "Test rig" |
| F-088 | Minor | Bag windows: the owner is away about 6 to 10 s and nothing hints at it; the blind player wasted two returns and a raffle card | LODGE_BLIND_1; joins F-057 (dwell 6 s vs plan 4) |
| F-089 | Minor | A drop in or by a doorway is silently ignored (about 30 s of nothing). **Cause not traced:** `item-drop.js:313-335` only ranks door strips last; the likelier causes are the use-from-the-other-side rule (`tap-pick.js:478-481`) or the needs scan's room filter (`npc-needs.js:3488`) | LODGE_BLIND_1; R1 M5 |
| F-090 | Minor | The raffle capture has no beat that says "you just phished them" | LODGE_BLIND_1 |
| F-091 | Major | The solved-case finale is an anticlimax: one dim Dreamer, 30 HP, a human masher whiffs (knockback 62 px against a 32 px reach), one ring dodged by luck | LODGE_BLIND_1 "Finale"; F-027; FUN_AUDIT item 7 |
| F-092 | Minor (design) | Most of the lodge is never needed to win: library, cloakroom, terrace, sea steps, vestry reader and print kit, Siobhan's PC, Menon's bag, the sherry glass, the visitors' book; Quayle and Hargreaves need never be met | LODGE_BLIND_1 "Unreached" |
| F-093 | Major | A debrief dismissed with Enter or Escape still runs close and finish on the server, but the client skips its effects (`reveal_hostiles`, and so any `lose_ally`): the doormen and the Dreamer stay hidden | L7_LIVE_RUN follow-up question 2 |
| F-094 | Nit | Credits read "SCENARIO Test: Seating" in a swap-host game | swap-host artefact; goes with the mission row (G-COLLECT) |
| F-095 | **Blocker (design)** | A favour grants **every cell** of its suspect (`do_deduction_favour!`, `deduction_case.rb:477, 497`). Today only the long `unlockFact` chain stops five cloakroom errands deciding the case; any shortening of that chain (rev 1's in-person ask) turns the favours into a fetch list that decides all five | R1 B1 |
| F-096 | Major | The tide never visibly moves without a wrong call: `decimals: 0`, `scale 0.05`, start 23 and 0.25 a minute keep the readout at 1 ft for about 28 unpaused minutes, and drift pauses in every conversation (erb:4535-4539). The bar **was** showing in the blind run (the handler thread sets `eh_briefing_done`, `ded_l_handler.ink:74-75`) | R1 M1 (corrects rev 1's §0 diagnosis) |

**What the blind run confirms.** F-001 is the brief, not the tide: the bar was up, it just never moved (F-096). F-032 (two unnamed
door-log rows) cost the player a wrong flag. F-005 is half right: this player read the notice board first and loved the call, but the menu
would have handed the line to a player who had not. Favour temptation **works** ("a good temptation"); keep it, but not as a shortcut
(F-095). The calls were all right, but the reasoning credited was not the player's (F-087). The six suggestions map to P1 (1), P1 (2,
the tide), P10 (3), P7 (4, 5) and P12 (6).

## 1. Ownership: one writer per file per wave

Every file below has exactly one writer in a wave. A packet that needs an edit in a file it does not own writes the exact text into its
report for that file's owner. Writers re-read the file before each edit, change only their block, and commit per packet (`git reset -q`,
then `git diff --cached --name-only` shows only their paths, then `git commit -m "LF-<n>: ..." -- <paths>`). Compiled `.json` for an ink
goes in the same commit as its `.ink` (`scripts/compile-ink.sh eh_lodge`). The untracked `*.ink.json` (F-082, eleven of them today) are
settled by H1 in wave 1: confirm whether they are generated and ignored, or commit them; never `rm`.

**Shared files** (`scripts/scenario-schema.json`, `README_scenario_design.md`): other sessions edit them, so the writer named here uses
the brief's index-only patch and owns only its own block.

| Wave | `scenario.json.erb` | `ded_l_handler.ink` | five suspect inks (`quayle`, `menon`, `oduya`, `wrona`, `hargreaves`) | `ded_l_secretary_line.ink` | `ded_l_steward`, `ded_l_barman`, `ded_l_secretary` inks | `ded_l_foes.ink` | engine (`app/`, `lib/`, `public/break_escape/js/`), validator (`scripts/validate_social/`), their tests | `scripts/scenario-schema.json` (shared) | `README_scenario_design.md` (shared) | `test/js/lodge-tide-sim.test.mjs` and `EH_LODGE_PLAN.md` |
|---|---|---|---|---|---|---|---|---|---|---|
| **0** (now) | nobody | nobody | nobody | nobody | nobody | nobody | **E0a** Sonnet: P0 trace and fix; owns only `game.rb`, `games_controller.rb` and `test/controllers/break_escape/lodge_office_card_test.rb`. **E0b** Sonnet: F-093 fix in the debrief JS and its JS test only; F-089 trace, read-only. If E0b finds it must touch `games_controller.rb`, E0a commits first | nobody | nobody | nobody |
| **1** | **D1** Sonnet: P1, P2, P3, P9, P11, P12 data; P4 globals only; P5's `onEarn` move (after E1's DL8 walk) | **H1** opus55: P1 call knot, P2 tip, P3 line, P4 pointer, P6, F-028, m3 status line | **S1** opus55: P13, P9 credit lines | **X1** opus48: P4 wording | nobody | nobody | **E1** Sonnet: P8 favour grant switch, P10, DL8 walks, F-049 | **E1** (P8 key) | **E1** (P8 favour lines, index-only) | **D1** (P1 tide numbers) |
| **2** | **D2** Sonnet: P4, P5 (toasts and aside only), P7, P8, Q5 data; P0 follow-ups | **H2** opus55: P8 advice, F-045 | **S2** opus55: P8 in-person asks, P5 lure acknowledgements, Q5 lines, Q3 lines if yes | nobody | **W2** opus55: P7 lever teaching, F-036 to F-046 minors | nobody | **E2** Sonnet: F-089 feedback (opt-in, per E0b) | **E2** (F-089 key, if one) | **E2** (F-089 line, if a key) | **D2** (§5.3, §6.2, §6.3, §7 text) |
| **3** | **D3** Sonnet: P14 lighting (alone) | nobody | nobody | nobody | nobody | nobody | none | nobody | nobody | **D3** (lighting log line) |
| **4** | **D4** Haiku: P15 | **H4** Haiku: P15 | **S4** Haiku: P15 | **X4** Haiku: P15 | **W4** Haiku: P15 | **F4** Haiku: P15 | none | nobody | nobody | **D4** |

Waves run in order; inside a wave the columns run in parallel, except where a packet names an in-wave order (D1's P1 commit first; X1's
proofs after D1's globals commit; **E1's DL8 walk, then D1's `onEarn` move**, so no commit leaves the lodge failing the validator). The orchestrator starts wave n+1 only when every wave-n writer has committed and reported. One live game
at a time on 3043; live proofs queue, never two at once. `ded_l_foes.ink` stays untouched until wave 4: P11 uses a hint, not a figure line.

## 2. Signposting budget (applies to every packet)

The lodge teaches by the world, not by a checklist. Every packet that adds a hint keeps to this:

1. **One in-world pointer per locked fact**, from an ally, a document or the place itself. Never from the defender being phished.
2. **No counters of decisions** and no task that names how many people to judge.
3. **No reward previews** in favour asks. All five asks have the same form.
4. **No numbers the world would not say.** Nobody announces a window in seconds or a step count.
5. **The brief stays at six lines.** Later teaching lives with the person or object it is about (Gwen and the lost property, the board
   by the door, the door controller's own panel).

Cut from rev 1 under this budget: the seventh brief line ("a bag, a phone, a mailbox ... ask me how"); Siobhan pointing the caller at the
board; the "decide about each member (n of 5)" task; naming the s6 door-log row; Wrona's ask saying "the door is his to open"; the
handler's "about ten seconds" bag line; Siobhan's guarded in-person line.

## 3. Work packets, in order

Each packet: **findings**, **change**, **files**, **routing**, **proof**, **depends on**, and the goal it serves.

### P0. Office card trace, and the desk line after close (wave 0, E0a, start now)

- **Findings:** F-084 (provisional blocker), F-085.
- **Static trace (rev 1, confirmed by R1):** the data matches; the client check (`unlock-system.js:105-133`) passes on `card_id`; the server
  is **not** client-trusted here: `rfid_lock_passes?` (`game.rb:4514`), then `rfid_requires_held?`, then `held_keycard_ref_ids`
  (`:4566-4577`), which needs the card in the server's `player_state['inventory']` as a keycard not stamped `clientAdded`. The comment at
  `game.rb:5320-5321` is stale.
- **Hypotheses, in order:**
  1. **Swap-host artefact.** Game 1581 came from `swap-scenario-game.rb` (like F-094). Reproduce on a **fresh** swap game first; if the
     door opens there, F-084 drops to a note on the swap tool.
  2. **The take never reached the server inventory.** Refused by `check_container_unlocked` (`games_controller.rb:3757`, needs
     `lodge_key_safe` in `unlockedObjects`), or refused by `lock_step_take_refused?` (`games_controller.rb:1494`).
  3. **A room add.** `game.rb:1257-1270` is `add_item_to_room!`: it strips `card_id` and stamps `clientAdded`, so it applies only if the
     card was dropped and taken again. A plain take through `POST inventory add` stores the server's canonical copy
     (`games_controller.rb:1515-1517`) and keeps `card_id`.
  4. Unlikely, rule out: `isCardRevoked` (no `revoke` in the lodge data); the door judged as the foyer-side object;
     `needsPrivateTo: [ded_l_secretary]` (erb:2080) touching the lock.
- **Change:** E0a reads game 1581's saved `player_state` read-only (the card's inventory entry, `unlockedObjects`) and the `rfid validation
  result` log lines, then finishes the reproducing test already in the tree, untracked:
  `test/controllers/break_escape/lodge_office_card_test.rb` (unlock the key safe by PIN, take the card, open the office by rfid). Fix where
  the trace lands (engine), and fix the stale comment at `game.rb:5320`. If the cause is data, write the exact text for D2.
- **F-085 decision: intended.** After the close nothing in the office is still useful. Siobhan's closed greeting already says "We're
  wrapping up for the night" (`ded_l_secretary_line.ink:25`). D2 adds one line to `EH_LODGE_PLAN.md` §6.3 saying so.
- **Files:** `app/models/break_escape/game.rb` and/or `app/controllers/break_escape/games_controller.rb` (only if the fix is there); the
  test above. E0a is the only wave-0 writer of these (E0b's files are the debrief JS and its test; if E0b needs `games_controller.rb`, E0a goes first).
- **Routing:** Sonnet. A Haiku re-check after the fix (one fresh game, the office door only).
- **Proof:** the test red before the fix, green after, pasted counts, run as
  `RAILS_ENV=test flock /home/deploy/BreakEscape/tmp/tests.lock bin/rails test test/controllers/break_escape/lodge_office_card_test.rb`
  (never with a shell set to development); `bin/rubocop` clean on touched Ruby; the Haiku re-check opens the office.
- **Depends on:** nothing. **Blocks:** every live proof that crosses the office (P4, P5, P7, P8, L10 step 8).
- **Goal:** never stranded.

### P1. The opening: handler ring, brief and a tide you can see (F-001, F-096)

- **Findings:** F-001 (blocker), F-096, F-021 (the tide promise), F-022 (the "notebook" is a wall board), F-061 (the "turned early" line
  before the brief), LODGE_BLIND_1 suggestions 1 and 2.
- **Part 1. The handler rings on load, with no voice yet.** A `timedConversation` on `ded_l_handler` (erb:217): `waitForEvent:
  "game_loaded"`, `delay` about 1500, `targetKnot: "brief_call"`, `ring: { "untilAnswered": true, "onMissed": "callback" }`, `callLabel`
  (e.g. "Lodge desk, secure"), `skipIfGlobal: "eh_briefing_done"`. It keeps ringing until answered, so nobody starts unbriefed by
  accident. The text thread's `start` keeps the same brief for a player who opens the thread instead; both set `eh_briefing_done`.
  - **Keyed and keyless servers alike.** D1 adds **no `voice` block** to the handler. The TTS endpoint refuses an NPC with no voice
    (`games_controller.rb:783-784`, "No voice configured"), so the client never even asks: `phoneLineVoice` returns null for a voiceless contact (`phone-call-voice.js:122`), and `phone-chat-minigame.js:1237-1238` returns on
    that null, so the call is not held up. The server refusal (`games_controller.rb:783-784`) is only the backstop. So a keyed server generates
    nothing, caches nothing and orphans nothing; a keyless one has no clip anyway (README:2417). On both, the call screen shows each line as text. The validator gives one warning ("a
    contact with `ring` or `call` and no `voice`", README phone-call warnings): D1 records it in the commit message as accepted until L9.
    No accent is chosen and no clip is made until the owner answers L9 decisions 1 and 4 (§4, Q1).
  - **The knot (H1, opus55):** `brief_call`, with `// lint: call-knot`, ending `#exit_conversation` then `-> DONE`, never diverting to the
    hub. It reads `call_answer_seconds` (a line for an answer after more than 10 s, e.g. "Took your time. Fine.") and `call_is_callback`
    (a line for a callback). D1 declares both globals (`call_answer_seconds` integer 0, `call_is_callback` false). Its last line points at
    the case board, so the Notepad brief is not needed as a second briefing.
- **Part 2. What the brief says (H1, at most six lines, one fact each).** Who the player is and why tonight; that five members are under
  suspicion and the **case board on the foyer wall** holds the profiles and the clues ("board", never "notebook": F-022); how to name
  someone (to their face, or report to the handler); that the board's marks are only notes; **the tide**, true to the numbers ("It's
  coming in slowly on its own. Every wrong name brings it in fast."); and one hook line (the bell at 21:13, the vestry door opened). The
  favour warning is P8's line, not this one.
- **Part 3. A tide you can see (D1).** `doom.showWhen` and `doom.drift.from` stay on `eh_briefing_done` (they were never the bug, R1 M1).
  Two numbers change; the cap does not:
  - `display.decimals` 0 to **1**: the bar reads 1.2 ft at the start (level 23) and moves a tenth every two levels.
  - `drift.perMinute` 0.25 to **0.5**: a tenth every 4 unpaused minutes instead of 8. With 15 unpaused minutes the bar moves three times
    (1.2 to 1.5); it stalls at 1.8 after about 24 unpaused minutes, which is honest to the brief's "slowly on its own".
  - `drift.until` stays **35** (1.8 ft), below the first mark at 50, so DOOM_BAR D18 ("drift is atmosphere only") holds and no owner
    question is needed. `start` stays 23.
  - **Sim rows that change** (`test/js/lodge-tide-sim.test.mjs:136-152`, and the same rows in `EH_LODGE_PLAN.md` §10.1's table, which the
    test reads at :157): drift is `min(floor(0.5 * min), 12)`, so only rows with counted minutes under 60 move. Careful (13.4) 40 min, +10
    to +12; Fast (13.1) 20 min, +5 to +10; One mistake among right calls 45 min, +11 to +12; One mistake, the only call at minute 3, 50 to
    51; The owner-facing claim 40 min, +10 to +12; Recovering (13.3) 30 min, +7 to +12; Unnamed cultist 20 min, +5 to +10; Two mistakes, at
    once 2 min, +0 to +1; Hasty (13.5) 10 min, +2 to +5; A vouch and a wrong call 30 min, +7 to +12. Unchanged: every 60-minute row, every
    row with no minutes, the exhaustive bounds (drift 0 and 60), the "stops at 35" test (:236) and the guesser clamp (:214). On this
    arithmetic every `crossed` list and tier stays the same; D1 confirms with the sim and pastes the counts.
  - **The brass board shows one decimal too** (erb:431-447), so the board and the HUD never disagree (R2 n5: "2 ft" against "1.8 ft"). Its
    pointer and bands are unchanged; only its readout takes `decimals: 1`. The test at :558 compares the board with the readout at
    `decimals: 1`, and :562 becomes `'1.2 ft'`. If D1 finds the board's text cannot take a decimal without a layout change, it keeps whole feet
    and labels the board's figure "about 2 ft", saying so in the commit message. D1 updates `EH_LODGE_PLAN.md` line 1359's "the HUD reads 1 ft
    below 30" sentence to say both show tenths.
- **The written brief.** `show_scenario_brief` stays `"on_resume"` (erb:34): rev 1's `"once"` would pop the long written brief straight
  after the spoken one (the popup waits for the call, `helpers.js:45`, `npc-manager.js:2918-2928`), two briefs in the first minute.
- **F-061:** gate the "turned early" line on `eh_briefing_done`. **F-022 elsewhere (m3):** "notebook" also sits in `tamperText` and
  `strings.notesHow` (erb:4112, 4116; D1 rewords to "board") and in the hub's status line (`ded_l_handler.ink:96`; H1).
- **Files:** erb (D1: the handler's `timedConversation`, the two call globals, `doom.display`, `doom.drift`, the "notebook" strings);
  `test/js/lodge-tide-sim.test.mjs` and `EH_LODGE_PLAN.md` §10.1 (D1, same commit as the doom change); `ded_l_handler.ink` and `.json` (H1).
- **Routing:** opus55 (H1) writes the call knot and brief; Sonnet (D1) wires the data and the sim.
- **Proof:** validator `--no-graph`: 0 errors, exactly one new phone-call warning (the missing voice; the rule gives one per voiceless call
  contact, recorded as accepted until L9), none for `untilAnswered`; ink
  compile, `dialoguelint` (no `call-in-text-thread`), `inkcheck` and `loopcheck` from `brief_call` and `start`; `bin/test-js
  test/js/lodge-tide-sim.test.mjs` green with the changed rows; a Haiku live check from a fresh game: the phone rings within 3 s, the call
  shows its lines as text and is not held up, decline leaves Call back, a reload after answering does not ring again, and after 8 minutes
  of walking (no conversation) the bar has moved at least one tenth.
- **Depends on:** nothing (wave 1; D1 and H1 commit P1 before anything else). **Goal:** briefed, hooked.

### P2. Board settings (fun audit item 1a)

- **Findings:** F-086; supports §14's count moment (Menon cleared by count).
- **Change:** in `social.deduction` set `"countsView": "grid"` and `"nudge": "summary"` (replacing `"nudge": true`, erb:4113). H1 rewords the
  handler's last tip (`ded_l_handler.ink:121`, "Make a call when the notebook says you can") so no adviser says when to call: an adviser says
  how to look, never who is ready. opus55 checks the summary nudge string in the lodge's voice and hands D1 the exact `strings` override if
  the default does not fit.
- **Files:** erb (D1); `ded_l_handler.ink` (H1).
- **Routing:** Sonnet data; opus55 wording.
- **Proof:** validator; the tide sim and the lodge DL checks (DL8 still 17 of 17 cells, 0 guilty from the opening rooms); a Haiku screenshot
  of the counts panel showing the grid with no names in "still hidden".
- **Depends on:** nothing. **Goal:** feels smart.

### P3. The case aim, with no counter

- **Findings:** F-008, F-033 (silent close gate), part of F-010 (a pointer to the board).
- **Change (D1):** aim `lodge_members_night` (erb:4834-4846) gets four tasks, in order. None counts people, and each completes whatever
  the player decides about the innocents:
  1. "Answer your handler" (on `eh_briefing_done`).
  2. "Read the profiles on the case board": completed by a `complete_task` action in a top-level trigger on the board's first open (the
     existing board-open event; D1 names the event from the README's trigger table, else a `set_global` on the board's interact and a task
     keyed on it).
  3. "Tell your handler you're ready to go below": completed by a `complete_task` in `onClose` (server-completed, so it is listed with the
     other `deduction_task_ids_in` tasks), not by a global. Leaving three innocents alone completes it as surely as
     vouching them.
  4. "Get every call right": `"optional": true` (README line 2495). The server's `solvedTask` stays on it. **The skip is already wired:**
     at Finish the server skips the solved task when the case is not won (`deduction_case.rb:874-875`) and tells the client
     (`skippedTasks`, `:905-906`; client `deduction-runtime.js:950-952`), so it shows struck through, not open. No new wiring.
- **F-033 (H1):** show "I'm ready to go below." whenever the case is open; with no call made, answer with one line ("Name someone first.
  Anyone you leave alone tonight stands where they stand.") instead of hiding the option. **F-028 (H1, wave 1 only):** move "About the
  sigil." and "I'm ready to go below." above "Where do I start?".
- **Files:** erb (D1); `ded_l_handler.ink` (H1).
- **Routing:** Sonnet; opus55 for the task titles and the handler line (no title gives an answer away, README line 3073).
- **Proof:** validator (objective wiring, no DL22 surprises); a Haiku run that names the two cultists and leaves the three innocents alone:
  tasks 1 to 3 tick, the aim completes at the close; a second run with one wrong call: task 4 shows skipped after Finish.
- **Depends on:** P1 (task 1 keys on the brief). **Goal:** never stranded, not a worksheet.

### P4. The pretext prep (F-005, with F-013 and F-026)

- **Findings:** F-005 (major), F-013 (call vs text), F-026 (no `maxAttempts`).
- **Change:**
  - **The notice board sets a global.** Add `{"type": "set_global", "key": "lodge_alarm_firm_seen", "value": true}` to the notice board's
    `triggerOnInteract` (erb:414-417). The named-firm claim in the desk line shows only when it is true. **D1 declares
    `lodge_alarm_firm_seen` and `lodge_desk_wary` in wave 1** (globals only, in its first commit) so X1's ink validates in the same wave;
    D2 wires the rest in wave 2.
  - **Without it, a generic claim** ("I'm calling from your alarm company.") that Siobhan turns down as a defender would: she asks which
    firm and who their account manager is, and declines. **She never says where the name is** (budget rule 1). The pointer lives with the
    handler instead: H1 adds one line to the office tip (`tool_office_text`, `ded_l_handler.ink:183-185`), e.g. "Contractors leave their
    names on everything. Start with the board by the door."
  - **Refusals cost something, and end the call.** Each refusal (`refuse_pushy`, `refuse_cold`, the generic claim) ends with
    `#exit_conversation` and sets `lodge_desk_wary`. Mechanism (calls have no cooldown, README:2265): the desk line's `call` entry gets
    `"when": "!globalVars.lodge_desk_wary"` with `"unavailable": "no_answer"`, and one top-level trigger clears `lodge_desk_wary` on the
    player's next room entry (D2 confirms the room-entry event name in the README's trigger table). In the world: "the line's engaged; try
    later", and walking away is the later. No guarded in-person line (cut: the office is usually locked when it would matter). A refusal
    never locks the route; the print-dust route on the key safe stays.
  - **No cold ask after the code.** After `give_code`, hide "Just give me the key-safe code." (or she answers "I've just read it to you.").
  - **F-013: a call.** The desk line becomes a call per README "What the validator checks for phone calls": a call knot with `// lint:
    call-knot`, `#exit_conversation` then `-> DONE`, `call_is_callback` handled. As in P1, **no `voice` block** until L9: the plan takes L9
    decision 2's recommendation (yes, voice it in Siobhan's person voice) for the L9 run, not now. The Call button does show for a contact with
    no voice (`callButtonFor`, `phone-ringer-dom.js:692-707`, checks only the `call` entry and its `when`; `unavailable: "no_answer"` and `when`
    are supported, `phone-ring-config.js:12, 155-165`), so there is no fallback to a text thread.
  - **F-026: keep the print-dust route, add no cap on the key safe.** The four dusted digits (24 orders) are a fair second approach and the
    fallback if the call goes badly. D2 writes it into `EH_LODGE_PLAN.md` §6.2. Phones: `maxAttempts: 3` **only if** a wrong PIN cannot
    strand the player (each phone's facts have another route: D2 lists them in the commit message); otherwise uncapped, said in §6.2.
  - **Discoverability:** D2 splits the notice board's text so the firm's name sits on its own line, not buried before Wrona's tattoo.
- **Files:** `ded_l_secretary_line.ink` and `.json` (X1, wave 1); `ded_l_handler.ink` (H1, the pointer line); erb (D1 globals in wave 1;
  D2 the board global, text split, call config, `call.when`, clear trigger in wave 2).
- **Routing:** **opus48** for every desk-line line and the refusals (pretext wording); opus55 for the handler pointer; Sonnet for data;
  Haiku for the live check.
- **Proof:** compile, `dialoguelint`, `inkcheck`/`loopcheck` from `start` with `lodge_alarm_firm_seen` false and true and with
  `lodge_desk_wary`, run after D1's globals commit; DL8 unchanged (the code line stays double-gated); validator warnings: one "ring or call and no voice" per voiceless call contact (two after this
packet, the handler and Siobhan), recorded as accepted until L9; a Haiku run: without the board, the
  named claim is absent, the generic one is refused and the call ends; the desk line does not answer until the player changes room; with
  the board, the code arrives; after the code the cold ask is gone.
- **Depends on:** P0 for the live part. **Goal:** feels smart, choices matter.

### P5. Oduya's free route closed, and the lures paying off (data only)

- **Findings:** F-002, F-003, F-090, F-056; Walkthrough 12 (unread lure globals).
- **Why not the server landing.** The lodge lures are judged **on the client** (`phish-rules.js:528`, `mail-runner.js:126`; their targets
  carry `requiredFactors`, `factorStrings` and `replies`, erb:4362-4440, 4500-4526) and land through the client's `outcome.setGlobal`
  (README:3888). The server's `send_phish!` judges something else, a built landing-page kit (`capture_proofs.rb:525-560`), and nothing
  server-side reads `requiredFactors`. Rev 1's option 1 has no landing to hook; option 2 is a port of the factor judge to Ruby, size M.
  That is not small, so rev 2 takes the **data-only fix** and drops the E0 spike. The port is Q2 (§4), for later.
- **The change (D1, wave 1, right after E1's DL8 walk commits; both mailboxes alike):** move the two `onEarn` rows (erb:4017-4019) from the `online` facts to the `where` facts:
  `lodge_menon_where` sets `acct_lodge_menon`, `lodge_oduya_where` sets `acct_lodge_oduya`. The `where` facts come from the door log in the
  office (`t_lodge_02`, `t_lodge_03`) or a locked device (Menon's AV laptop recording, `t_lodge_17`; Oduya's phone selfie, `t_lodge_08`),
  never from an open room. `onEarn` runs on the server's own grant, so `acct_lodge_*` stay server-written (`game.rb:205-212`) and T520
  holds. The `online` facts stay as clue routes for the board and open nothing. Menon's mailbox message granting `lodge_menon_online`
  (erb:4265) is then a plain grant, not a loop.
- **The payoff beats (D2 data, text by opus48; S2 for the suspects' lines):** the lures stay client-judged and decide nothing, so the payoff
  is a beat, not a gate:
  - Siobhan's defender aside when the forum lure lands: worded as a defender reporting ("Ravi forwarded me a dodgy renewal email. I've
    flagged it."), never as "you've been caught". Fires once, on the player's next room entry after the landing (so never inside the
    composer).
  - The MFA line in the debrief or the credits (plan §6.3).
  - **A data-only consequence that decides nothing (R2 n3).** Each lure's landing global (`lodge_*_landed`, which nothing reads today) gates
    one line from the phished member the next time the player talks to them, acknowledging it in their own voice (a defender: "Someone sent me
    a dodgy renewal. I didn't click."; a victim: a worried aside). Alike for every member who has a lure; no cell, no fact, no mailbox, no
    verdict reads it. D2 confirms the global names; S2 writes the lines in wave 2. The server landing that would make a lure open its
    mailbox is Q2, for later.
  - F-090: a one-line capture toast the first time a raffle sign-in lands in the capture log ("<name> signed in at the drum. Your capture
    log has it."), alike for all five.
- **Validator (E1, wave 1):** teach DL8 to follow `onEarn` to `unlockedBy`, so an opening fact that opens a mailbox counts as reaching that
  mailbox's grants (the class that hid F-002). A fact granted by the mailbox it opens is not a route to itself. **Ordering (R2 N1):** the walk
  makes DL8 an error on the lodge's current data (Oduya decidable from the opening rooms), so **D1 moves the two `onEarn` rows (a four-line
  edit) in wave 1, in the commit straight after E1's walk**, and every wave's validator stays at 0 errors. E1 proves the walk fails the
  pre-move data from an export of the pre-move erb (`git show <rev>:...` into scratch), never by swapping the shared file.
- **Files:** E1: `scripts/validate_social/deduction.rb` and its test. D1: erb (`onEarn`). D2: erb (the toasts, the debrief or credits line,
  the lure globals' readers); S2: the suspects' acknowledgement lines.
- **Routing:** Sonnet (validator, data); opus48 (lure-adjacent wording); Haiku live check.
- **Proof:** E1's walk on the pre-move data (an export) reports Oduya decidable from the opening rooms (it finds F-002); after D1's move, DL8
  on the lodge reports 0 guilty from the opening rooms and the validator 0 errors, pasted (wave 1); a Haiku run (wave 2): the online fact alone no longer opens Oduya's mailbox; the door log does; the
  defender aside shows once, outside the composer.
- **Depends on:** E1's DL8 walk (wave 1, then D1's move); P0 for the office-borne door log. **Goal:** fair (no free cultist), choices matter.

### P6. The cloner hint

- **Findings:** F-004.
- **Change (H1):** `tool_office_text` (`ded_l_handler.ink:183-185`): cut the clone half, keeping "The office takes a staff card. There's a
  spare in the key safe. The safe wants a code. Siobhan set it. People do tell callers things." plus P4's board pointer. `EH_LODGE_PLAN.md`
  §1's kit list drops the cloner until G17 lands (D1, as the wave-1 writer of that file).
- **Files:** `ded_l_handler.ink` and `.json` (H1); `EH_LODGE_PLAN.md` (D1).
- **Proof:** `grep -n -i clone scenarios/eh_lodge/ink/ded_l_handler.ink` returns nothing; compile and `dialoguelint` clean.
- **Depends on:** nothing. **Goal:** never stranded (no promised tool that does not exist).

### P7. Signposting each locked fact, in the world

- **Findings:** F-010 (major), F-088, F-089, F-030, F-031, F-032, F-034.
- **Change:**
  - **Teach the bag lever before any window (W2, opus55).** Gwen's opener says she keeps everyone's lost property and the owners come and
    fetch it themselves, with the room rule said once; her menu offers every member's item, and she names nobody (a named one would be a
    tell). The `tool_bags` handler text moves from the first suitcase interaction (`t_lodge_taught_bags`, erb:5615-5627, which lands mid-
    window) to the first lost-property pick-up from Gwen (D2), so it is read before the player stands at a bag. **Keep the suitcase trigger
    as the fallback** (`once`, firing only while `lodge_taught_bags` is still false), so a route that finds a suitcase without meeting Gwen
    still gets the tip, whichever comes first.
  - **The window (F-088), without a number.** Dwell 10 s for every bag owner (built 6 s; same for all five). No line says how long. The
    owner's leaving line already tells the player they have gone to fetch something; W2 checks every owner's leaving line reads as "back in
    a moment", alike. Recorded in `EH_LODGE_PLAN.md` conditions 12 and 13 (F-059) by D2.
  - **Doorway drops (F-089).** E0b traces which check ignored the blind run's drop (`tap-pick.js:478-481`, `npc-needs.js:3488`, or
    `item-drop.js:313-335`) and names it in its report. Then E2: if it is a rule the player broke, feedback that shows **only in scenarios
    that opt in** (a schema key such as `itemDrop.explainRefusals`, absent means unchanged, invariant §4.10 kept); if it is the needs scan
    missing an item the owner should see, the fix is in that scan's room filter, opt-in the same way, or in lodge data. The text comes from
    opus55 as exact text in E2's brief.
  - **Door log (F-032, D2).** Rows s6 (vestry, 21:21) and s7 (sea steps, 21:22) both stay unnamed. The controller's panel gains one line of
    world detail the player can reason from: the readers and who is enrolled ("Hall, terrace, vestry: members' cards. Sea steps: no cards
    enrolled."), in the `door_controller` source's title or the terminal's `observations` (D2 checks which one the log view shows). A swipe
    on a reader nobody is enrolled on, after the bell, is the row that does not fit. No naming of s6, so no Tidemarked misreading (R1 m5).
  - **F-030 (H2):** the devices tip says "people use dates: a birthday, an anniversary, a day that matters to them, day then month".
  - **F-031 (D2):** one route to "Brinesong" that is neither Menon's bag nor a cultist's tip: the band's name on a sheet read in Menon's absence.
    Built as the office booking sheet ("the lodge's own band, Brinesong (R. Menon's, so no fee)", erb, lodge_office), not a set list at the AV desk
    in the hall as first written (W2-m6: the build was the better choice).
  - **F-034 (D2, opus55 text):** Menon's tip names an object that exists (re-point from Kwame's cup to the hall coffee cup).
- **Files:** `ded_l_steward.ink` and the bag owners' leaving lines (W2, S2 for the suspects' own); `ded_l_handler.ink` (H2, F-030 only);
  erb (D2: dwell, `t_lodge_taught_bags`, door controller line, Brinesong route, tip text); engine and schema (E2, only after E0b's trace).
- **Routing:** opus55 (design, Gwen, text); Sonnet (data, engine); Haiku (live check).
- **Proof:** DL8 re-run (no new free route decides a guilty member; Menon still clearable by count); a Haiku run from a fresh game: the bag
  tip arrives before the first bag window without opening the kit menu; the door log flags first time on s7; the doorway drop behaves per
  E0b's trace (feedback in the lodge, nothing new in `m01_first_contact`); `bin/test-js` on E2's test.
- **Depends on:** P0 (office), E0b (the drop trace). **Goal:** never stranded, feels smart.

### P8. Favours: a temptation that pays a tip, not the answer (B1)

- **Findings:** F-095 (B1), F-011 (major), F-054, FUN_AUDIT item 8 (favours slow to reach), F-077.
- **Decision: narrow what a favour grants (lodge only), then make favours easy to find.** Keeping the `unlockFact` chain would keep the
  favours safe but slow, which is exactly FUN_AUDIT item 8's complaint; shortening it while a favour still grants every cell is B1. The
  fix that serves both: in the lodge a favour pays **only its own reward** (the tip and its global), never the suspect's cells. Then a
  favour is what the handler says it is, a tool you earn by helping someone, and helping a cultist still costs the finale (the backfire).
  It can be offered as soon as you have chatted, because it no longer settles anyone.
  - **Engine (E1, wave 1, opt-in):** a `social.deduction.favourGrants` key, `"cells"` (absent: today's behaviour) or `"reward"`. With
    `"reward"`, `do_deduction_favour!` earns no cells (`deduction_case.rb:477, 497`) and returns no facts; the reward, `item` removal and
    `onBackfire` run as now. Schema entry (index-only patch), README line, validator: the validator stops counting a `"reward"` favour as a route to its
  suspect's cells. **E1's brief names the real sites** (R2 N2), all in `scripts/validate_social/deduction.rb`: the implied favour route in
  `routes_of` (:163), `route_opens?` (:2238), DL30's `favours.key?` escape (:964), and DL14's `unlockFact` check (:1179), which is an error
  when `unlockFact` is absent and so must be relaxed for `favourGrants: "reward"` with no `unlockFact` (else D2's data change fails). A
  fixture's `via: favour` route (`validator-social-deduction.test.mjs:1252`) becomes an error under `"reward"`. `lib/break_escape/
  deduction_routes.rb` only infers a favour's room (:195-215) and counts no routes; E1 touches it only if the room inference needs it. A
  scenario without the key is unchanged (Rails test on fixture A's favour).
  - **Data (D2):** `"favourGrants": "reward"`; drop `unlockFact` from all five favours, so the server's gate is "met"
    (`deduction_favour_offered?`, `deduction_case.rb:509-514`). That also ends R1's second failure (an ink ask the server refuses as "not
    offered") and Menon's and Oduya's `where` gates with no conversation route.
  - **Cells that only a favour reached:** R2 checked all 17 cells: each has a non-favour route, so none is favour-only. E1's DL8 pass states
  that in one line of its result ("0 favour-only cells"); it is not a work item. Were one to appear, D2 gives it a world route of the same
  weight; DL8 stays 17 of 17.
- **In person (S2, opus55):** each suspect offers the favour after one small-talk topic, the same gate and the same form in all five:
  what they want fetched and why, **no reward preview** (budget rule 3, R1 M7). Favours stay open after a vouch: the ask and hand-over gate
  moves from `deduction_verdict_<id> == ""` (e.g. `ded_l_wrona.ink:52-53`) to "not accused or reported" (open while unnamed or `trust`),
  alike in all five. The server reads no verdict (R1 checks passed), so the ink is the only gate. F-054: one confirm before a hand-over
  ("Give it to her?" / "Not yet"), alike for all five.
- **The handler's advice (H2):** "Don't do favours for anyone you haven't cleared" becomes true and worth hearing: helping is how you get
  tools, and helping the wrong one helps the circle.
- **The sea door is never lost silently (D2, text by opus55):** a one-line `onClose` hint when `eh_sea_door_known` is false and Wrona was
  vouched or left unnamed, saying the sea door was the reward missed, not who was innocent (R1 m16), e.g. "The sea door stays chained.
  Someone upstairs could have shown you the way in from the water."
- **Security note.** With "met" as the gate, a forged favour request still needs the item held (`deduction_case.rb:491-494`, "item not held"), and its
  `onBackfire` response can tell a tampering client a suspect is guilty, as it can today after the chain, but now a tampering client needs no
  chain at all, only one met chat (R2 N3). Same exposure, recorded, best effort, not fixed here; D2 states it in `EH_LODGE_PLAN.md` §5.3 so the
  owner sees it.
- **Files:** E1: `app/models/break_escape/deduction_case.rb`, `scripts/validate_social/deduction.rb` (the sites above), `scripts/scenario-schema.json` (index-only),
  `README_scenario_design.md` favour lines (index-only), tests. D2: erb (`favourGrants`, the five `unlockFact`s, any re-routed cell, the
  sea-door hint); `EH_LODGE_PLAN.md` §5.3 and §7. S2: five suspect inks. H2: `ded_l_handler.ink`.
- **Routing:** opus55 decides (this plan) and writes the lines; Sonnet wires the engine and data; Haiku live check.
- **Proof:** Rails test: with `"reward"` a favour earns no cells and still runs reward and backfire; without the key, fixture A unchanged;
  DL8 on the lodge 17 of 17 and 0 guilty from the opening rooms; **the shortcut check:** a scripted run that meets all five, takes one
  topic each, and does all five favours holds no decided card (no cell earned by the favours, the five tips held); `inkcheck`/`loopcheck`
  per suspect with verdict `""`, `trust`, `accuse`; dialoguelint line counts equal across the five; a Haiku run: vouch Wrona, do his
  favour, close: the sea door opens; a run without it shows the chained-door line.
- **Depends on:** E1's engine key (wave 1); P0 for the cloakroom-and-office live run. **Goal:** feels smart, choices matter.

### P9. The ending keyed on the missed count, not on solved

- **Findings:** F-006 (major), F-025 (credits silent on good calls).
- **Change (D1):** the circle lines move from `deduction_solved` to the missed count: the close hint "The chant is thin and ragged. There
  are gaps in the circle." (erb:3985) on **`deduction_missed === 0`** (no cultist missed; not `>= 1`, which would invert it; server-written before
  `onClose` runs); the credit "The circle still had voices
  to spare." (erb:2805) and its "too few" twin, and the Codex margin "TOO FEW" (erb:2524), on `eh_lodge_missed === 0` (the same condition; written by `onClose` at
  erb:4004-4006, after the hint rows, and read later). `deduction_solved` stays for the Dreamer tier, the score task and its credit.
- **Two hints together (R1 m6): intended.** With no cultist missed but one innocent wrongly named, "There are gaps in the circle" and
  "Something below is waking" both show: a thin circle, and a warned Dreamer. opus55 checks they read as one beat in that order and gives
  D1 a joined wording if they do not.
- **F-025 (S1 lines, D1 data):** one credit line per member for a right vouch, alike for all five; one for `eh_end_a`/`eh_end_b`; one for
  Wrona's sea door and Hargreaves's ward.
- **Files:** erb (D1); credit text from S1 (opus55).
- **Proof:** the tide sim (it reads the close rows); a scripted Haiku pass of the mixed route (two right names, one wrong): the gaps line
  shows, the credits say "too few".
- **Depends on:** nothing. **Goal:** choices visibly matter.

### P10. The debrief names the player's own reasoning

- **Findings:** F-087 (major).
- **Change (E1):** at verdict time `store_deduction_verdict!` (`deduction_case.rb:677-690`) already evaluates the held set; it also stores
  the profiles that held set satisfies for a rightly named cultist. The debrief lists those, not the first profile true on the full truth.
  When none is satisfied (a count-only call), it says which count closed it (the existing "Right call, made before the evidence settled
  it" line). **Old saves** (a stored verdict with no profiles) fall back to today's `t['matched']`. The solution keeps one profile per
  cultist for grading. Every deduction scenario gets this; one where only one profile can match sees no change. opus55 checks the wording.
- **Files:** `app/models/break_escape/deduction_case.rb`, its test; the debrief view in `public/break_escape/js/` only if it renders a
  single profile.
- **Routing:** Sonnet; opus55 wording.
- **Proof:** Rails test: Quayle named holding tattoo and vestry shows Tidemarked only; holding the sigil too shows both; a verdict stored
  before the change shows today's line; fixtures A to D debrief tests unchanged (pasted counts).
- **Depends on:** nothing. **Goal:** feels smart.

### P11. Missed cultists move to the circle

- **Findings:** F-007 (major).
- **Change (D1):** in `onClose`, one `lose_ally` per suspect with `"leave": true`, conditioned on `globalVars.deduction_outcome_<id> ===
  'missed_guilty'`, all five rows the same shape (parity; the innocents' rows never match; `missed_guilty` covers vouched and left-alone
  cultists, `deduction_eval.rb:461-467`). `walkNPCOut` takes an out-of-view exit (`npc-walk.js:760-786`); the plan promises only that the
  post is empty when the player goes down, not a walk to the vestry.
- **Who is below (a hint, not a figure line):** with `fb_staged`, one stage hint at the circle per missed cultist names them ("Prof.
  Quayle's voice is in the chant."), one row per suspect, alike; two missed show two lines, Quayle's first by suspect order. The figures
  (`ded_l_robed_figure_1/2`) start hostile, so a spoken hook line may never be reached; a hint always is. `ded_l_foes.ink` is not touched.
  S1 writes the five lines in wave 1 as text for D1.
- **F-093 first.** These are client effects of Finish, and F-093 drops them on an Escape dismissal. E0b fixes F-093 in wave 0, so wave 1
  sits on it. If E0b's trace finds the fix larger than a packet, it becomes E1's first commit, and P11's live proof dismisses with Finish
  until E1 lands.
- **Files:** erb (D1).
- **Routing:** Sonnet; opus55 lines.
- **Proof:** validator (stakes and DL14 parity); the lodge sim; a Haiku run with one cultist missed: their post is empty after the
  debrief is dismissed **by Escape**, and the hint names them.
- **Depends on:** F-093's fix (E0b). **Goal:** choices visibly matter.

### P12. The finale: stair re-entry, the Escape debrief, and a solved-case climax

- **Findings:** F-083, F-093, F-091, F-027.
- **F-093 (E0b, wave 0):** a debrief dismissed with Enter or Escape applies the same client effects as Finish (`reveal_hostiles`,
  `lose_ally` and the rest); the cause is in the debrief's key-handler path. JS test, plus a Rails test if the server side is touched.
- **F-083 (D1):** `t_lodge_stair_wake` (erb:5803) to `once: false`, its condition extended by "the doormen are still standing" (their KO
  globals, or a `lodge_doormen_down` set by the KO mappings), so it fires on every stair entry while the stair is held. Check `start_patrol`
  is idempotent on a patrolling NPC; if not, guard with a per-entry `lodge_stair_woken` cleared on room exit. **R1 m9:** D1 also checks the
  other `once: true` finale triggers whose effect lives only in client memory (`t_lodge_stage_open`, `t_lodge_stage_circle`, the door
  stages, erb:5822-5862) against a reload, and gives each the same treatment where it is lost.
- **The finale packet (D1), in this order (M8):**
  1. **Combat tuning first.** A top-level `"combat": { "punchKnockbackPx": 24, "holdWhileConfirm": true }` in the lodge (both opt-in,
     schema `scripts/scenario-schema.json:583-584`; 47e748c5e and e9193f417). Knockback 24 keeps the Dreamer in the 32 px reach for a
     follow-up punch (FUN_AUDIT item 7's whiffs); the hold stops a hostile landing a hit behind the rite's confirm.
  2. **Then shape**, per Q4's answer (recommended: dread rings at 30 HP, no HP change).
  3. **HP last**, and only if the next blind run finds the fight too quick.
- **The robes on the hooks exist** as text: `lodge_hook_a` and `lodge_hook_b` have `observationVariants` on `deduction_outcome_<s> ===
  "right_guilty"` (erb:2718-2735). What Q4 adds is a visible state (a sprite variant from the existing set, no new art; if none fits, the
  observation text only) and the named member in the text. The hooks move clear of the Dreamer's wake radius (reading hook B woke it in
  live run 3).
- **Proof:** a Haiku run: robes route, go down, reload, back by the stair: the doormen wake; a dismissal by Escape reveals the hostiles;
  the solved run's fight with a **human-like driver** (hold a direction, mash punch, no scripted step-in): the Dreamer goes down without a
  whiff streak, the first ring is readable before it lands, and reading a hook does not wake it.
- **Depends on:** E0b (F-093); Q4 for the shape only. **Goal:** choices visibly matter, hooked to the end.

### P13. Dialogue parity (M1) and favour tips (M4)

- **Findings:** F-012 (major), F-014 (major), F-052, F-037 and F-036.
- **Change (S1, opus55, all five suspect inks in one pass):**
  - **M1:** give Menon, Wrona and Hargreaves the same two-way `right_guilty` branch of the named greeting as Quayle and Oduya (lines in
    LODGE_DIALOGUE_R1), so every suspect has the same line and prefix count.
  - **M4:** the same Narrator beat after each favour tip in all five (Hargreaves too): the tip is handed over as a note ("He leans in and
    tells you, low. It goes on your board."). The tip text stays server-side.
  - F-052: Quayle `:100` and Wrona `:35` reworded; the `lodge_sigil_taken` branch for Quayle (allowed: the sigil is hers alone, d15).
  - F-037 (Gwen) and F-036 (Kwame) go to W2 in wave 2.
- **Files:** the five suspect inks and `.json` (S1).
- **Proof:** dialoguelint "Totals by rule: none" and **equal** spoken-line counts across the five, pasted; `grep -c 'Name:'` equal per file;
  inkcheck/loopcheck from `start` (fresh, `_met`, `_named` with each outcome) and `caught_bag`.
- **Depends on:** nothing (wave 1); S2 (wave 2) re-checks the counts after P8. **Goal:** fair, choices matter.

### P14. The lighting block

- **Findings:** F-015 (major), F-081.
- **Change (D3, alone in the erb):** paste `L7L_LIGHTING_PLAN.md` rev 2 §4 (the top-level block and eight room blocks) and §6 (the gate dip
  `ms` 4000), then its §7 render-and-review with the tour script copied to scratch and pointed at **3043** (it hardcodes 3001), and write
  §8's `LIGHTING_LOG.md` record. The five §9 choices go on BE0's form as defaults (§4 below), not questions.
- **Routing:** Sonnet (`mission-room-lighting`); the render reviewed by a fresh opus55 given the screenshots, not the plan.
- **Proof:** validator with no lighting warnings; every room dark and lit, screenshots looked at; the `stirs`, close, stage and gate dips
  seen live; the hall window dims after one and two right calls.
- **Depends on:** waves 1 and 2 committed; **`df -h /data` above 2 GB** (1.1 GB free at 30f5ce270: the render waits for space; the
  orchestrator frees it through `tools/safe-rm.sh` or the repo cleanup scripts, never `rm`).
- **Goal:** hooked (the horror answers you).

### P15. Minors sweep and pre-freeze tidy (wave 4)

- **Findings:** F-023, F-024, F-029, F-038 to F-048 not taken above, F-043 (barks in five voices, written by opus55 in wave 2 as text),
  F-044, F-049 (E1), F-065, F-066.
- **Change:** mechanical application of text already written in LODGE_DIALOGUE_R1, LODGE_DESIGN_R1 or the wave-2 opus55 reports. No new
  design.
- **Routing:** Haiku, one per file owner as in §1; anything needing judgement goes back to opus55.
- **Proof:** the L10 step 13 static set (validator, dialoguelint, DL and DB checks, compile, inkcheck, loopcheck, door alignment and lanes).
- **Then:** L10 step 1 (freeze) and the rest of L10.

### Gated or owner-led, not packets here

- **F-009, guessing is cheap:** Q3. If yes, it lands in S2's pass (wave 2) and the debrief (E1's P10 already stores the held profiles,
  which "named by guessing" reads).
- **F-016 voices, art, finale tuning (G-VOICE, G-ART, G-FINALE):** stay on L10's lanes. P1 and P4 add no voice blocks.
- **F-017 to F-020, F-068 to F-080:** L10 steps 8, 9 and 11 own them. P12 takes F-083 and F-093 because both skip the finale.
- **F-092, most of the lodge not needed:** decided in §4 (defaults); D2 and S2 build it in wave 2:
  - **Library:** Quayle, met there, gives a reason to look further, not a clue: a small-talk line about the reading glasses she left in
    the robing chest. No cell, so nothing in an open room decides her (R1 M6). Her sigil stays where it is (handbag, robing chest).
  - **Terrace:** Hargreaves's leaf copy reachable in person (half of Scribe; she is innocent and a sign alone proves nothing).
  - Cloakroom, sea steps and vestry reader stay optional (favours and the finale use them). No new locks: the case stays about 25 to 30
    minutes. Proof: DL8, 0 guilty from the opening rooms.

## 4. Owner questions (through BE0's form)

Only four need an answer. Each has a recommendation; a wave that needs the answer waits only for its own part.

| Q | Form item | Question | Recommendation |
|---|---|---|---|
| **Q1** | **replaces `lodge_opening_text`** | L9 decisions 1 and 4, asked now. (1) The handler now opens the night with a ringing call (P1), shown as text with no voice. For the voice run: (a) voice the whole text thread, (b) voice the ringing call only (brief and close), the hub stays text, or (c) leave him unvoiced. (4) His accent: standard American or British RP. | **(b), and British RP.** The ring is already the opening, so (b) voices exactly what the player hears as a call; RP fits the game. The plan also takes L9 decision 2's recommendation (voice the desk-line call in Siobhan's voice) unless you object |
| **Q2** | **`lodge_lures_mailbox`, reworded** | F-002 is closed with data (P5): the mailboxes open from the door log, not from the lures. Should a later engine packet port the lure judge to the server (size M) so a landed lure opens the matching mailbox, the "phish pays off" beat of plan §14? | **Not for this release.** The payoff toasts and the phished member's acknowledging line (P5) give the lure a beat now; put the port on the ideas backlog and revisit after the next blind run |
| **Q3** | `lodge_wrong_call_cost`, unchanged in substance | F-009: should a wrong call cost something inside the case (the wronged member's gossip topic and favour close; the debrief marks a call "named by guessing" when its deciding clauses were not held)? | **Yes to both, no harsher finale.** Guessing becomes visibly worse than reasoning without making the game harder. Now that favours pay tools (P8), losing one is a real cost. Alike for all five |
| **Q4** | **`lodge_solved_finale`, changed** | F-091: after knockback 24 and the confirm hold (P12, decided), give the solved case's one wave a shape? | **Yes: two or three dread rings to step out of, Dreamer kept at 30 HP,** and the named cultists' robes on the hooks shown with their names. HP rises only if the next blind run finds the fight too quick |

**Defaults on the form (no answer needed unless the owner objects):**

| Form item | Status | Default |
|---|---|---|
| `lodge_unused_rooms` | **withdrawn as a question** | §3 "Gated": a reason to meet Quayle in the library (no clue), Hargreaves's leaf copy on the terrace, no new locks. The sigil in person is dropped (it decided a cultist from an open room, R1 M6) |
| `lodge_bag_window` | **changed to a default** | Dwell 10 s for all five owners; no line says how long (the handler's "ten seconds" is cut) |
| new: `lodge_favour_grants` | notice | Favours in the lodge pay only their tip, never the suspect's cells; asked in person after one chat (P8, B1). Changes `EH_LODGE_PLAN.md` §5.3 and §7 |
| new: `lodge_tide_readout` | notice | The bar shows tenths and drifts at 0.5 a minute, cap 35 unchanged (D18 kept; P1) |
| new: `lodge_lighting_defaults` | notice | L7L §9's five choices as that plan recommends (P14) |

## 5. The next blind run (L10 step 14)

**Sonnet plays, opus55 reviews the logs** (FUN_AUDIT item 2, the playtest split). It checks, in this order: the brief arrives unasked;
**the tide visibly moves without a wrong call**; the board's grid makes the count moment the player's; **favours are tempting but not a
shortcut** (doing them all decides nobody); the debrief names the profile the player used; the bag window is long enough without being
told; the door log flags first time; the solved-case finale has a moment and the punches land; time to the first call.

## 6. Order at a glance

1. **Wave 0 (now):** E0a: P0 trace and fix. E0b: F-093 trace and fix; F-089 trace (read-only). Q1 to Q4 and the defaults go on BE0's
   form.
2. **Wave 1:** D1 (P1 first, with the P4 globals; then P2, P3, P9, P11, P12 including the combat block; P5's `onEarn` move straight after E1's DL8 walk), H1 (P1, P2, P3, P4 pointer, P6,
   F-028), S1 (P13, P9 and P11 lines), X1 (P4 wording, proofs after D1's first commit), E1 (P8 favour grant key and its validator sites, P10, DL8 walks first, F-049).
3. **Wave 2:** D2 (P4, P5 toasts, P7, P8, F-092 data), H2, S2 (with the P5 acknowledgement lines), W2, E2 (F-089 per E0b). Live proofs of P4, P5, P7 and P8 after P0's fix.
4. **Wave 3:** D3 lighting (P14), once `/data` has 2 GB free.
5. **Wave 4:** P15 minors sweep, then the L10 step 1 freeze.

Live proofs are Haiku runs on 3043, one game at a time, a fresh game each (`swap-scenario-game.rb`), reported in the allowlist format.

### Wave 1 live proofs (Haiku, port 3100, written by D1)

Port **3100**, not 3043 (D1's wave-1 instruction). One fresh game each (`swap-scenario-game.rb`), one at a time, `PLAYTEST_PORT=3100` on
`tools/playtest/start-keyless-server.sh`, `new-game.rb` and `run-suite.sh`. Landed at D1's commits (order: 73f0a6d33 P1/P4, 7ef689093 P5
`onEarn`, 91b666797 P2/P3, 9645623a2 P9, 02c6e0a06 P11, b941f1b31 P12 and the combat block).

1. **P1.** Fresh game: the phone rings within 3 s with "Lodge desk, secure"; answering shows the call as text and is not held up; decline
   leaves Call back; a reload after answering does not ring again. After 8 unpaused minutes of walking the bar has moved at least one tenth
   (starts 1.2 ft). The brass board reads the same figure as the bar at the start and after a wrong call.
2. **P2.** Open the board: the counts panel is the grid, with no names under "still hidden"; the summary nudge is one nameless line.
3. **P3.** Name the two cultists, leave the three innocents alone, close: tasks 1 to 3 tick, the aim completes. Second run with one wrong call:
   "Get every call right" shows skipped after Finish.
4. **P5.** (after E1's walk) The online fact alone no longer opens Oduya's or Menon's mailbox; the door log (office) does.
5. **P9.** Two right names and one wrong: the "gaps in the circle" hint shows only with no cultist missed; credits read "too few" only
   when none was missed; a right vouch credits the member.
6. **P11.** One cultist vouched (missed): after the debrief, dismissed by Escape, their post is empty and the circle stage hint names them.
7. **P12.** Robes route, go down, reload, come back by the stair: the doormen wake. Dismiss the debrief by Escape: the hostiles appear.
   Solved-case fight with a human-like driver (hold a direction, mash punch): the Dreamer goes down without a whiff streak, and a hostile does
   not land a hit while the rite's confirm is open.

### Wave 1 live proof

Run on port 3100 (keyless), HEAD 189a3d95272007c178a6d68181509c273c70c6bc, one fresh game per proof from `swap-scenario-game.rb test_social_deduction_d scenarios/eh_lodge`. Headless harness (`playtest-session.js`). Evidence in `/data/tmp/scratch/lodge-w1-live/`. Not run: P3 aim, P5, P9, P11, P12 (the finale and the ending); see the end of this section.

- **P1 opening: PASS, with two gaps.** Game 1620. The handler call was ringing on load ("Lodge desk, secure"), and answering showed the brief call as text ("HANDLER: As far as the lodge knows, you're a hopeful new member...", choices "Who opened it?" / "Go on."). Screenshot `opening-call.png`. Tide bar read "Tide: 1.2 ft" at start. Over about 8.5 unpaused minutes of foyer walking (`tide-walk.log`, 358 moves) it moved 1.2, 1.3, 1.4 ft, in tenths. The brass board read "Undercroft, 1.4 ft. Slack water.", the same figure as the bar. A reload after answering raised no ring and kept 1.4 ft. Gaps: the "within 3 s" ring time was not measured (bootstrap waited about 20 s and the ring was still up), and decline-leads-to-Call-back was not run.
- **P2 board: PASS for the grid and the absent names; summary line partly seen.** Game 1622. The Case board shows "0 of 17 clues found" and the clue-count pip grid (for example "In the Great Hall ○○"). No "still hidden" wording anywhere on the board. Screenshot `board.png`. I did not find a separate nameless nudge line, so that part is unverified. Reading the board completed `lodge_read_profiles`, which is one of the board's tasks.
- **P3 cultists: not run.** Naming the two cultists needs the full clue hunt for the right answers, which this run did not do.
- **Desk-line call (no notice board): PASS for "firm not offered".** Game 1622. The lodge phone lists "Siobhan's desk line"; opening it offers only "(Put the phone down.)". No firm name is offered. The generic ask was not offered at all, so "refused" was not seen directly.
- **P5, P9, P11 (ending), P12 (finale): not run.** No missed cultist walk, no circle screenshot, no doorman or combat check.

Verifier (`verify-run.rb`, run through `bin/rails runner`): game 1620 "progress recorded", 1 task completed (`lodge_answer_handler`), globals `eh_briefing_done`, `lodge_vestry_print`; game 1622 "progress recorded", 2 tasks completed (`lodge_read_profiles`, `lodge_answer_handler`), globals include `trig_fired:t_lodge_board_read`. Both report 0 rooms beyond the first, 0 objects unlocked, 0 flags submitted.

### Wave 2 live proofs (Haiku, port 3100, written by D2)

Port **3100**. One fresh game each (`swap-scenario-game.rb`), one at a time, `PLAYTEST_PORT=3100`. D2 commits, in order: d8eea79b8 P4,
1c08f826d P5, dd50f1ec3 P7, 502112227 review fixes, 66d81ba65 P8, e075b006a F-089. Run after S2's and X1's ink lands.

1. **P4.** Fresh game, go straight to the lodge phone and Call Siobhan's desk line without visiting the notice board: the generic claim
   is refused and the call ends. Call again at once: the line rings out. Walk into another room and back: the call connects again.
   Read the notice board (the Saltgate line is on its own line), call: the named claim works and the code arrives. Call after the code: the
   cold ask is gone.
2. **P5.** Drop a member's raffle card in their room, let them scan it at the drum: the toast "<name> signed in at the drum. Your capture
   log has it." shows once, alike for all five. Land the forum lure: Siobhan's aside shows on the next room entry, not in the composer.
   Close the case after the forum lure landed: the credits carry the MFA line.
3. **P7.** Meet Gwen, take the first lost-property item: the handler's bag message arrives before any bag is touched. Touch a bag first
   instead: the suitcase trigger still sends it, once. Watch each owner's carry (dwell 10 s at the accepts object). Open the door
   controller: the readers line shows. Brinesong is on the booking sheet in the office; Menon's tip names the hall coffee cup.
4. **Review fixes.** Name two cultists, leave three alone: no "You stood up for ..." credit. Vouch one innocent: that one credit shows. The
   board shows no summary nudge line.
5. **P8.** Meet one member, take one topic: the favour is offered without any `unlockFact`. Do all five favours: the tips arrive, no
   cell is earned (board shows no decided card). Vouch Wrona, do his favour, close: the sea door opens. Skip it and close: "The sea door
   stays chained" shows.
6. **F-089.** Drop an owner's lever item on the doorway between their room and the next (Menon: hall and foyer; Quayle and Hargreaves:
   library and hall; Oduya and Wrona: bar and hall): the owner sets off for it within about 3 s.

Known: `lodge-tide-sim` test 62 reads `ded_l_secretary_line.ink` and fails while X1/S2's uncommitted edit of it is in the tree; it passed
(66/66) at d8eea79b8, 1c08f826d and dd50f1ec3.

### Wave 2 live proof

HEAD **67f49a36b** (branch build/deduction). Keyless server on **:3100**, started and stopped by this run (no other server touched). One fresh game per proof from `swap-scenario-game.rb test_social_deduction_d scenarios/eh_lodge`. Evidence in `/data/tmp/scratch/lodge-w2-live/` (session logs `p4b-session.jsonl`, `p5-session.jsonl`, `p7a-session.jsonl`, `p7b-session.jsonl`, `p8-session.jsonl`; verifier output `verify-<game>.txt`). Desk-line and notice-board screenshots: `p4b-desk-call-generic.png`, `p4b-desk-generic-refused.png`, `p4b-notice-board.png`, `p4b-desk-named-claim.png`, `p4b-desk-code-read.png`, `p4b-call-after-code.png`. Also `p5-foyer-aside.png`. Verifier: every game "progress recorded".

1. **P4: PASS (game 1647).** Generic alarm claim before the board is refused and the call ends; a second call at once rings out ("No answer"); after a walk into the hall and back it connects. After the board read ("ALARM SERVICE: Saltgate Security Systems"), "This is Saltgate Security, your alarm engineer" then "My engineer's at the panel; he needs the spare card" reads the code (3917). After the code the cold ask is gone (options: the alarm firm line and "(Hang up.)"). Note: the head-office option refuses, and so does the cold ask after naming the firm (game 1645, exploratory; its log is `p4-session.jsonl`).
2. **P5: PARTIAL (game 1650).** The forum lure landed: "Forum hosting renewal" to R. Menon with the plan blank filled from the guest-mailbox highlight; the reply reads "It landed", `lodge_lure_forum_landed` true. Toast "Ravi Menon signed in at the drum. Your capture log has it." shows once (one event in the log); the other four members were not run. Siobhan's aside: no toast in the composer, none in the hall, and it shows on re-entering the foyer (once). **Not run:** closing the case and the credits MFA line.
3. **P7: PARTIAL.** Gwen's Menon adaptor (game 1651): the handler's "Bags, then. Old luggage locks keep older secrets." call arrives before any bag is touched. PASS. Touching Menon's laptop bag first (game 1652): the bag message arrives once (count 1 after a second touch too). PASS. Menon drop test (game 1653): the adaptor dropped in the foyer; `npc_left_post:ded_l_menon` 0.9 s later. PASS for Menon only. **Not run:** Quayle and Hargreaves (library and hall), Oduya and Wrona (bar and hall), carry dwell timing, the door controller readers line and the Brinesong booking sheet (the office door is RFID-locked and was not opened).
4. **Review fixes (named cultists, no "stood up for" credit; vouch credit; no summary nudge): NOT RUN.**
5. **P8 shortcut check: PARTIAL (game 1653).** All five favours were offered after one small-talk question (Menon, Oduya, Wrona, Hargreaves, Quayle), with no unlockFact needed. After the offers no verdict global was set and only `se_intel_lodge_wrona_have_1` (small talk) was granted. **Not completed:** the five items are in the cloakroom behind `lodge_cloak_lock` (a pin lock). The `lock` command did not drive the lockpick minigame ("lock-never-became-actionable"; tension has to be applied first). So the tips, the sea door and the "no decided card after the favours" check on returned items are unproved.
6. **F-089 (doorway drops): PARTIAL.** Menon's lever item dropped in the foyer: the owner set off for the AV cupboard within 0.9 s (PASS). The other five owners were not run. The drop landed at (52, 76), so it was not on the exact doorway tile.

Blockers found: none in the steps run. Gap for the next proof: the cloakroom pin lock (step 5) needs a lockpick route the harness can drive, or the favour items need another route.

#### Wave 2 live proof, part 3: the pin lock and items 1 to 6 (port 3107, game 1655)

Keyless server on **:3107**, started and stopped by this run (PID 278021, stopped; no other server touched). Game 1655, fresh from `swap-scenario-game.rb test_social_deduction_d scenarios/eh_lodge`. Headless Chromium through `playtest-session.js` (`window.__test` bridge). Evidence in `/data/tmp/scratch/lodge-live3/`: session logs `session-1655.jsonl` (first attempt, the harness stopped answering on an unknown command I sent), `session-1655b.jsonl` (restart, same game), `session-1655c.jsonl` (final); screenshots `01-notice-board.png`, `02-desk-code.png`, `03-booking-sheet.png`, `04-door-log.png`, `05-cloakroom-items.png`, `06-handler-bags.png`, `08-after-close.png`, `09-sea-door.png`, `10-sea-steps.png`; verifier `verify-1655.txt` (`verify-run.rb --tasks 1655`). The harness restart kept the game's progress (inventory and globals checked after it).

1. **Cloakroom pin lock: PASS (assisted).** Starts with the Lockpick (Gwen's keys not taken). `await __test.pickLock('door:lodge_foyer->lodge_cloakroom')` returned `{ok:true, assisted:true, kind:'door', event:'door_unlocked', unlocked:{lockType:'key', method:'lockpick'}, closed:true}`. The five favour items were then taken from the cloakroom (cane, cable, umbrella, tin, notebook).

2. **Five favour hand-backs: PASS (all five).** Each owner: one small-talk question, then "Anything I can do?" / "Need a hand?", then "I've brought your X", then "Give it to her/him" (the confirm). Tips and globals, from the drain and the verifier:
   - Menon, cable: tip `se_intel_lodge_menon_print_tip`, `deduction_favour_ded_l_menon` true. Innocent, so no backfire.
   - Quayle, cane: tip `se_intel_lodge_gate_tip` and `eh_gate_known`; **backfire recorded** `eh_end_a` true.
   - Oduya, umbrella: tip `se_intel_lodge_oduya_laptop_tip`; **backfire recorded** `eh_end_b` true.
   - Wrona, tobacco tin: tip `se_intel_lodge_wrona_sea_door_tip`, `eh_sea_door_known` true.
   - Hargreaves, notebook: tip `se_intel_lodge_hargreaves_ward_tip`, `eh_player_warded` true.
   The backfire flags are only on the two cultist favours (Quayle, Oduya), which match their `onBackfire` entries in the scenario. Verifier lists all five `deduction_favour_*` globals.

3. **Sea door: PASS.** Before the case was closed the sea door (`door:lodge_terrace->lodge_sea_steps`) was RFID-locked (requires `lodge_sea_seal`; the attempt logged `door_unlock_failed`, as expected). The favour set `eh_sea_door_known`. The door unlocks on case close (`onClose` `unlock_door` with that condition). After the close: `locked:false` on the door, and the player walked through into `lodge_sea_steps` (verifier: sea steps and undercroft unlocked). Not run: the "Skip it and close: the sea door stays chained" branch.

4. **Credits MFA line: NOT RUN.** The line is in the `credits` list of the `lodge_ending` music cue, with condition `globalVars.lodge_desk_code_given === true`. The condition's global is true in this game (the desk line gave code 3917; verifier `lodge_desk_code_given` set). The cue itself only fires when the tide gate closes (`lodge_ending`). The gate needs the Dreamer KO'd in combat (`lodge_dreamer_down`, `globalVarOnKO`), and that fight was not part of this run. The case close did happen: the handler flow (name Quayle, "Report her", "I'm ready to go below", "Go below") set `deduction_closed`, and the "How the case stood" debrief showed. I did not use `debugKO` on the Dreamer, because it is not an assist this brief allows.

5. **Other four bag owners: bag lessons and doorway checks: PASS, with a caveat on the drop tiles.**
   - Bag lessons: Wrona's duffel touched, so the Handler's "Bags, then. Old luggage locks keep older secrets." arrived once (`lodge_taught_bags` set; phone count 1 in the thread). Then Oduya's briefcase, Quayle's handbag and Hargreaves's tote were touched. Each owner reacted in person, and the lesson count was still 1 after all four (checked after the last touch).
   - Doorway checks (each owner's lever item dropped; owner windup, then left post, then picked up, all within the ~4 s drain window): Wrona's tide table dropped at (339,-207) on the bar side, picked up by Wrona. Oduya's first-edition catalogue dropped at (336,-210) on the bar side, picked up by Oduya. Hargreaves's book dropped in the library, picked up by Hargreaves. Quayle's notes dropped at (41,-218) by the library door on the hall side, picked up by Quayle.
   - Caveat: the drops are not on the exact gap tiles (bar-hall gap (336,-176), library-hall gap (16,-176)). The pathfinder would not reach those gap tiles from either side in this run, so the drops sit 31 to 64 px off the gap. The owner response is shown; the exact tile is not. A stray drop of Quayle's notes in the bar (before the library drop) produced no movement, as expected, since she is in the library.

6. **Door-log readers line and booking sheet: PASS.** The key-safe PIN 3917 (from the desk-line call) opened the safe, and the spare staff card opened the office RFID door. The booking sheet (`lodge_booking_sheet`) reads: "Members' Night, the Anchor, Friday. Entertainment: the lodge's own band, Brinesong (R. Menon's, so no fee). Hall set up by 19:00." (`03-booking-sheet.png`). The door controller (`lodge_door_log`) showed its instruction line: "Hall, terrace, vestry: members' cards. Sea steps: no cards enrolled." (`04-door-log.png`). Nothing was flagged or submitted (`flags submitted 0`).

Blockers and notes: no code-level failures seen. Item 4 is the only NOT RUN, and it needs the Dreamer fight (or a live finale run) to reach the credits. `scenarios/eh_lodge/scenario.json.erb` was being edited by another agent during this run (the MFA credit line moved from about line 2872 to 2906, same text and condition).

## Board hint offer live check

Run at HEAD 7630533c5 (includes c7b5648ae and 7630533c5), keyless server on :3109 (PID 445509, stopped), `swap-scenario-game.rb test_seating eh_lodge`, headless Chromium through `tools/playtest/session-start.sh`. Games: 1658 (A: items 1, 2, 4, 6, 7, 8), 1659 (C: item 5), 1660 (B: items 3, 7c). Logs and screenshots: `/data/tmp/scratch/lodge-hint-live/`.

| # | Check | Result | Evidence |
|---|---|---|---|
| 1 | No stars at start; bridge cells marked=false | PASS (start only) | Game 1658 `mg getState` before any clue: every cell `marked:false`. Stars gating is broken once a clue is found, see item 4. |
| 2 | Wrong name gives offer once, after "word's got round", hub shows "Read me the profiles plainly." | PASS | Named Tomasz Wrona (innocent). Thread: "Word's got round..." then "If the profiles read like scripture, ask me. I'll read them plainly." (once). Hub then lists "Read me the profiles plainly." |
| 3 | Vouch for a cultist brings the offer (fresh game) | PASS | Game 1660: Quayle, "You look as if..." then "I'll speak up" then "Vouch for her". `deduction_missed`=1, `lodge_hint_offered`=true, offer text in thread once. Note: the offer arrived while the handler's opening call was still unanswered. |
| 4 | Plain reading: stars shown, choice removed; after reload stars shown, choice gone, no second offer | PARTIAL: reload/choice/once PASS; stars gating FAIL | "Read me..." gave the three plain rules and "I've starred the circle's signs", choice removed. Reload: choice absent, offer text count 1. FAIL: stars were already visible before the plain reading. Screenshot `02b-board-cards-before-plain-reading.png` shows "cult sign" star on Wrona's wave tattoo with `lodge_hint_taken` false. Cause: `showMarked` is missing from `PUBLIC_KEYS` in `app/models/break_escape/deduction_case.rb`, so the client gets `showMarked` undefined and `starOn` is always true (`deduction-model.js:130`). Not fixed. |
| 5 | Timer path, fresh game, offer once | PASS | Game 1659, no speed-up: real 20-minute wait from the observed `eh_briefing_done` (observed 14:19:36 UTC, so the timer was due by 14:39:36). Thread at 14:39:42: offer once, hub choice present, `lodge_hint_offered`=true, no wrong call. |
| 6 | Closed board shows stars | PASS | Game 1658 after "Go below": `closed`=true, screenshot `04-board-closed-stars.png` shows the star. (Closed boards always show stars by design, so this does not test the gating bug.) |
| 7 | Respawn at undercroft stair after KO in the finale | PASS | Game 1658: KO by the Dreamer (real ring hits, HP 100 to 0) in `lodge_undercroft` after `lodge_gone_below`. Respawn to `lodge_undercroft` at (368,-416), which is tile (1.5,3) from the room origin (320,-512), next to the vestry door. |
| 7a | Handler still on phone and thread works after respawn | PASS | Thread open after respawn, "Signing off." choice present, sign-off replays. Offer was already taken, so nothing pending. |
| 7b | No second staging trigger after respawn | PASS (short window, about 3 min) | No duplicate items (inventory identical before and after), no new toasts, no repeated doormen or messages. `trig_fired:t_lodge_dread_dip` and `t_lodge_dread_line` set around the KO, not seen after. Observed: the Notes minigame auto-opened after respawn (notepad pickup re-run), worth a look. |
| 7c | KO before `lodge_gone_below`, respawn at normal start | PASS | Game 1660: KO via `window.playerHealth.damage(500)` (harness shortcut, not a combat hit) in `lodge_library` before going below. Respawn to `lodge_foyer` at the start position (160,192). |
| 8 | Screenshots and readability | DONE | `01-board-start.png`, `02b-board-cards-before-plain-reading.png` (star before plain reading, reads wrong), `03-board-after-reload-plain-taken.png`, `04-board-closed-stars.png`, `07-handler-plain-reading-thread.png`. Readability: the plain reading says "I've starred the circle's signs on your board" when the stars were already there (follows from the gating bug). The sign-off line replays when the thread is reopened. |

Not fixed, as asked. The failing gate is item 4's star gating (`PUBLIC_KEYS` missing `showMarked`).

## Reckless fix live proof (L)

Packet L of `LODGE_RECKLESS_FIX_PLAN.md` (R1 L row). Run at HEAD 97f0ea971 (includes 2992d0a56). Keyless server on **:3110** (PID 566329, started and stopped by this run; no other server touched). `swap-scenario-game.rb test_seating eh_lodge`, headless Chromium through `tools/playtest/session-start.sh` (`window.__test`). Two games: **1661** (reckless replay, finale, board hint, rite) and **1662** (fresh, the careful regression). Evidence in `/data/tmp/scratch/lodge-live-L/`: session logs `session-1661.jsonl`, `session-1661b.jsonl`, `session-1662.jsonl`; server log `server-3110.log`; debrief dumps `debrief-1661.json`, `debrief-1662.json`; screenshots `01`-`13` (board before and after the plain reading: `06`, `08`; rite prompt: `05`; KO card: `10`; Dreamer approach: `13`). Disk stayed at 2.8 GB free on /data.

Harness notes: the browser page crashed once in 1661 (after a hand-written `window.__test.minigame.close()` eval); the session was restarted and the game resumed with its progress. Board close works with `{"cmd":"mg","action":"close"}`.

### Results

| # | Check | Result | Evidence |
|---|---|---|---|
| A1 | Hint fix: no cult-sign star before the plain reading | PASS | Game 1661, board open after one notice-board clue (1 of 17). The found cell `Wrona: a wave tattoo` has no star icon and no "cult sign" text (DOM, `06-board-before-plain-reading.png`). Only one signed clue was held, so this is a real but narrow test. |
| A2 | Stars appear after the plain reading | PASS | Handler hub offered "Read me the profiles plainly." after the Wrona call; after choosing it the same cell reads `Wrona: a wave tattoo, cult sign` with `star.png` (`08-board-after-plain-reading.png`). |
| B1 | Vouch Oduya: confirm says final | PASS | "Vouching is your call on Delphine, and it's final. You can't name her later. If she's one of the circle, she walks into it, and the tide comes in hard." |
| B1 | Vouch Oduya: named beat in the chat | PASS | "Delphine Oduya is one of the circle, and you've just vouched for her. The tide comes in hard.", then "There's no getting every call right now. The rest still count." |
| B1 | Vouch Oduya: no late outcome toast | PASS | `toasts` empty after the chat and again after it closed (three reads). |
| B1 | "Get every call right" shows lost | PASS | Objectives panel: "Get every call right / LOST". |
| B2 | Name Wrona wrongly: one beat, few toasts | PASS, with a note | Beat: "Tomasz Wrona was never one of them. The circle has heard someone's asking, and the tide comes in hard. He won't help you again." Toasts: 3 (mark "The circle stirs", mark "Robes on the stairs", tamper "Case file"), down from about seven. R1 asked for at most two on screen; the tamper toast makes it three. |
| B3 | Vouch Quayle: rite prompt | PASS (everyone-judged variant) | At doom 100 the prompt read "The water's in the undercroft. Every member has a verdict. Nothing up here can change now." with "Go below" / "One moment" (`05-rite-prompt-one-moment.png`). |
| B3 | Rite prompt: "Name someone first" variant | NOT RUN | Needs the tide at 100 with an unjudged suspect. Every suspect was judged before the tide reached 100 (the only other +3 source is the barman report, see E5). |
| B3 | No forced close | PASS | After "One moment", `deduction_closed` stayed false for about two minutes (checked at 15:01:22 and again after the handler call). |
| C1 | Arrival lines name the missed cultists; no innocent robed | PASS | "Prof. Harriet Quayle steps out of the circle in a robe. You spoke for them upstairs." read verbatim. The Oduya line fired in the same batch, but its text was not captured (the toast buffer was read and cleared). Only `ded_l_robed_figure_1` and `_2` exist; the three innocents have no robe rows (their conditions need `missed_guilty`). |
| C1 | Figure names on the world label | FAIL vs the live-check text | The label reads "Robed figure" and the KO card reads "Knocked out by Robed figure." R1 cut `displayName`, so this is the cut, not a regression, but live check 2's "KO card names a robed member" cannot pass. |
| C2 | Dreamer's ring (radius 2) fits the undercroft corner | NOT RUN | The robed figures at the stair foot blocked the route to the Dreamer (544,-300) and KO'd the player twice on the way. The player retreated and did not reach the ring. `13-dreamer-approach.png` shows the room but no ring. |
| C3 | Health regenerates out of combat on the stair | PASS upstairs; FAIL at the stair foot | Upstairs in the vestry: 36 to 64 in about 15 s (about 2 HP/s), and 76 to 80 then stopped at the 80% cap. At the undercroft stair foot, a robed figure 30 px away took the player from 92 to 0 twice; no regen there. |
| C4 | KO and respawn land at the stair | PASS | KO by the figure, "Respawn", landed at `lodge_undercroft` (362,-415), the stair foot, `10-ko-card.png`, `11`, `12`. |
| C4 | No Mission Brief popup after respawn | PASS | No dialogue or blocking UI after bootstrap. |
| C4 | Respawn is safe | FAIL | Respawn put the player back in the figure's reach; KO'd again within about 40 s. See E3. |
| C | Doormen land no hit in the first 1.5 s | NOT RUN | `openingGraceMs` was cut in R1. |
| C | "Members' Night" shows a dash when a task is lost | NOT RUN | `markGaps` was cut in R1. The aim showed ◆ (open) with no dash. |
| C | "At 5.0 ft" the rite prompt appears | PASS | HUD read 5.0 ft when the prompt fired. |
| D1 | Right clear gives the "clean" beat | PASS | "Ravi Menon is not one of the circle. The water draws back a little." Same shape for Wrona and Hargreaves (game 1662). Wording differs from the plan's "is clean". |
| D2 | Right guilty gives the "one of the circle" beat | PASS | Game 1662, accuse Oduya: "Delphine Oduya is one of the circle. One fewer voice at the rite. She won't help you again." Toasts: none. |
| D3 | Debrief names the sigil as Quayle's settling clue after a wrong vouch | PASS | Game 1662 (and 1661): "The clue that would have settled it / Quayle: the Drowned Star sigil, from Quayle's handbag, by the library armchair." |
| D | Careful run had evidence | NOT an evidence run | Game 1662 made the right calls by outcome only. It picked up no clues, so "right calls" here are not evidence-based. |

Summary: A PASS (2 of 2). B: 7 PASS (B2 with a note), 1 NOT RUN (B3 "Name someone first"). C: 2 PASS, 1 FAIL (KO card does not name the robed member, cut key), 1 NOT RUN (ring), regen PASS upstairs and FAIL at the stair foot, respawn location PASS but unsafe. D PASS (3 of 3, but no evidence was gathered).

### E. Reads badly or feels unfair

1. **The stair foot is not safe.** The plan says the stair is "out of their reach" (3c). In 1661 a robed figure stood 30 px from the foot and took the player from 92 to 0 twice. Respawn lands on the same spot, so the second KO came within about 40 s. A player who retreats and respawns is hit again straight away.
2. **Respawn reloads to the title screen** each time (`bootstrap` needed). The player sees the title, then "Continue".
3. **The barman is a second tide source.** Three pushes (-20, -40 "refuses", -60 "reports") give +3 to the tide and a tamper. At -40 he refuses, but the chat can be reopened and pushed a third time. A player who never names anyone can still reach the rite this way, and the prompt then reads "Every member has a verdict", though nothing was judged by then. Consider whether the report should be a clue, not a tide rise.
4. **Oduya's debrief line** reads "The evidence says: Cultist (you named them by the count, before a profile was met)". For a no-evidence accusation that is accurate but odd wording.
5. **Quayle's debrief**: under "What you held" nothing is listed, and the Sworn profile line sits under "Why". A player who held nothing may read it as holding the sigil.
6. **The KO card** says "Knocked out by Robed figure", not the person. The plan had wanted the name.
7. **Wrona's wrong call still gives three toasts** (two mark warnings and the tamper), which is less than seven but more than the plan's two.

Not fixed, as asked. No code or scenario file changed. Open: the ring check (C2), the "Name someone first" variant (B3), and the stair-foot safety (E1) need a follow-up run.

## Stair safety fix

Fixes for E1 and C3/C4 above, plus the "Name someone first" prompt (B3). Commit 817083f47. Server on :3110 (PID 636977, stopped by PID). Evidence in `/data/tmp/scratch/lodge-stair-safe/` (session logs, `01`-`06` screenshots).

### Change (data only, no engine change)

1. **Respawn moved to the vestry.** `combat.respawnCheckpoint` is now `lodge_vestry` (8.0, 2.5), beside the stair door, instead of `lodge_undercroft` (1.5, 3). Every hostile is leashed to the undercroft (tested already by "undercroft leash"), so none can reach the vestry. The doormen's deferred patrol ends at (2.4, 3.4) and (2.2, 4.4), which is on top of the old checkpoint; that is the stair-foot fight and is unchanged. Leash and aggro keys were left alone, so the finale stays as hard as before.
2. **Hint text.** The "The stair" hint now says "They do not follow you up the stair: step back into the vestry to catch your breath." The old line promised the stair foot was out of reach, which it was not.
3. **Rite prompt bug (found while running B3).** The two rite confirms tested `deduction_verdict_* === ''` / `!== ''`. The server evaluates them on its own globals, where a suspect with no verdict has no key at all, so `=== ''` was false and `!== ''` was true: with nobody judged the player got "Every member has a verdict. Nothing up here can change now." Both conditions now use truthiness (`!globalVars.x`, `globalVars.x`), which holds for a missing key and for `''`.
4. Tests: `test/js/lodge-tide-sim.test.mjs` (checkpoint room and leash, rite conditions with absent, partial and full verdicts, stair hint text). Validator 0 errors.

### Live results (games 1664, 1665; wrong-call state set through the server's player_state and the client's own `writeGlobal`/`reveal_hostiles`, not by playing the case through)

| Check | Result | Evidence |
|---|---|---|
| Stair foot in the undercroft is still unsafe | confirmed | Doormen about 30 px away: 100 to 0 in about 50 s (about 2 HP/s), no regen. |
| Standing in the vestry is safe, HP regenerates | PASS | 58 to 68 to 78 to 80 (the 80% cap) in 15 s, no damage; `01-vestry-safe.png`. |
| KO then Respawn does not lead to an immediate re-KO | PASS | KO in the undercroft at 0 HP, Respawn put the player in `lodge_vestry` at (256, 80), 100 HP, still 100 HP and in place after 40 s. Before the fix the same spot re-KO'd in about 40 s. `02-ko.png`, `03-respawn-vestry.png`. The respawn only uses the checkpoint when `lodge_gone_below` is saved server-side; with a client-only global the game fell back to the start room (test-rig artefact, noted so nobody repeats it). |
| Dreamer's radius-2 ring in the corner | PARTIAL | The Dreamer (risen tier) stands at about 2.8 tiles from the east wall and 2.3 from the south wall, so a radius-2 ring (64 px) fits (`04-dreamer-ring.png`). It woke at 96 px and walked to the player; I did not catch the ring's wind-up in a screenshot (`05-dreamer-ring2.png` shows the awake Dreamer, "The dark presses in"). Doormen were hitting the player meanwhile (HP 100 to 76). |
| Rite prompt "Name someone first" | PASS after the fix | Before: "Every member has a verdict" with nobody judged (bug above). After (game 1665, tide pushed from 97 to 100 with `word_out`, no verdicts): "The water's in the undercroft, and the rite has begun... Anyone of the circle you haven't named will be standing in it." with buttons "Go below" and "Name someone first"; choosing the latter left `deduction_closed` false and closed the dialog. `06-rite-name-first.png`. |

Open: the KO card still says "You wake at the start", which is now loosely wrong after a finale KO (the player wakes in the vestry); the text lives in the engine's game-over screen, not changed here. The ring wind-up screenshot still wants one clean capture.

> Note (9 Dec 2026): `lodge_board` is now `lodge_casebook`, a carried start item (see the casebook plan); it is no longer a foyer wall object.
