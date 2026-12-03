# Lodge fix plan (rev 1)

Status: PLAN ONLY. Written 3 Dec 2026 on `build/deduction` (HEAD fec02df91 / ee4ac1482). No scenario, ink or code was changed.
Rules: `docs/agents/DEDUCTION_BUILD_BRIEF.md` (never `rm`, port 3043, Node 22, `--no-graph`, the Rails flock, commit before testing,
explicit pathspecs, reports in 15 lines or fewer with no scenario, phishing or attack text). This plan sits between L10 step 0 (the ledger)
and L10 step 1 (the dialogue freeze): every packet below lands **before** the freeze and before any TTS work.

**Goal.** A fun, engaging mission. The player is briefed and hooked in the first minute, is never stranded, feels smart, and sees
their choices matter. Each packet says which of those five it serves.

**Inputs.** `LODGE_FINDINGS_LEDGER.md` (0afe4aa94: 87 open, 1 blocker, 19 majors), `reviews/LODGE_DESIGN_R1.md`, `reviews/LODGE_DIALOGUE_R1.md`,
`EH_LODGE_WALKTHROUGH.md`, `FUN_AUDIT_2026-12-03.md` item 1 (and items 6 and 8), `L7L_LIGHTING_PLAN.md` rev 2, `L10_PLAN.md`,
the follow-up live check in `L7_LIVE_RUN.md` (fec02df91) and the blind run `reviews/LODGE_BLIND_1.md` (ee4ac1482).

## 0. New findings since the ledger

The ledger stops at F-082. These rows continue it; the ledger's owner copies them in when it next updates.

| Id | Sev | Finding | Source |
|---|---|---|---|
| F-083 | Major | **S4 regression.** `t_lodge_stair_wake` (erb:5803) is `once: true`. After a reload the player respawns in the foyer; coming back down the stair, the doormen stay at their posts and never wake, so walking past skips the finale's stages | L7_LIVE_RUN follow-up item 3, question 1 |
| F-084 | **Blocker (provisional)** | The office RFID door (erb:2072-2075, `requires: lodge_office_card`) stayed locked with the spare staff card (erb:391-398, `card_id: lodge_office_card`), from the door and from the tray (game 1581). The key safe route itself works. If it reproduces, the office is unreachable, and with it the roll, the door log, Wrona's online fact, the sea door and the favours chain | L7_LIVE_RUN follow-up item 4, question 4. Static trace below (§2, P0) |
| F-085 | Minor | After the close, the desk line no longer offers the spare-card reason (`secretary_line.ink:33`, `not deduction_closed`), so the key-safe code can't be read late | follow-up question 3. **Decision: intended** (§2, P0) |
| F-086 | Major | The board does the deduction: the list counts name whose clue is still hidden and "(all found)", and the per-card nudge says "You have enough to decide about X" (`"nudge": true`, erb:4113; no `countsView`). The blind player called it "a guided worksheet". It takes away §14's "Clever, not lucky" moment | FUN_AUDIT item 1(a); LODGE_BLIND_1 "Test rig" |
| F-087 | Major | The debrief credited Quayle as **Sworn** (the sigil) when the player named her from the tattoo and the vestry door (**Tidemarked**, which she also meets). The solution holds one profile per cultist (erb:3796, `"ded_l_quayle": "sworn"`), so a right call reads as luck | LODGE_BLIND_1 "Test rig" |
| F-088 | Minor | Bag windows: the owner is away about 6 to 10 s and nothing says how long; the blind player wasted two returns and a raffle card | LODGE_BLIND_1 "Where I got stuck"; joins F-057 (dwell 6 s vs plan 4) |
| F-089 | Minor | A drop in or by a doorway is silently ignored (about 30 s of nothing) | LODGE_BLIND_1 |
| F-090 | Minor | The raffle capture has no beat that says "you just phished them" | LODGE_BLIND_1 |
| F-091 | Major | The solved-case finale is an anticlimax: one dim Dreamer, 30 HP, three punches, no figures, one ring dodged by chance | LODGE_BLIND_1 "Finale"; F-027 |
| F-092 | Minor (design) | Most of the lodge is never needed to win: library, cloakroom, terrace, sea steps, vestry reader and print kit, Siobhan's PC, Menon's bag, the sherry glass, the visitors' book; Quayle and Hargreaves need never be met | LODGE_BLIND_1 "Unreached" |
| F-093 | Major | A debrief dismissed with Enter or Escape still runs close and finish on the server, but the client skips `reveal_hostiles`: the doormen and the Dreamer stay hidden | L7_LIVE_RUN follow-up question 2 |
| F-094 | Nit | Credits read "SCENARIO Test: Seating" in a swap-host game | LODGE_BLIND_1; swap-host artefact, not lodge data. Goes away with the mission row (G-COLLECT) |

**What the blind run confirms.** F-001 kills the tide as well as the brief: `showWhen` and `drift.from` both wait on `eh_briefing_done`
(erb:4536-4538), so the bar sat at 1 ft all game. F-032 (two unnamed door-log rows) cost the player a wrong flag. F-005 is half right:
this player read the notice board first and loved the call ("Smart: the Siobhan call"), but the menu would have handed the line to a
player who had not. Favour temptation **works** ("a good temptation"); keep it. The calls were all right, but the reasoning credited
was not the player's (F-087). The player's six suggestions map to P1 (1), P1 and P9 (2), P10 (3), P7 (4, 5) and Q4 (6).

## 1. Ownership: one writer per file per wave

`scenarios/eh_lodge/scenario.json.erb` and **each** ink file have exactly one writer in a wave. A packet that needs an edit in a file it
does not own writes the exact text into its report for that file's owner. Writers re-read the file before each edit, change only their
block, and commit per packet (`git reset -q`, `git diff --cached --name-only` shows only their paths, `git commit -m "LF-<n>: ..." -- <paths>`).
Compiled `.json` for an ink goes in the same commit as its `.ink` (`scripts/compile-ink.sh eh_lodge`; the untracked `*.ink.json`, F-082,
are settled by the ink owner of wave 1: confirm generated and ignored, or commit them; never `rm`).

| Wave | `scenario.json.erb` | `ded_l_handler.ink` | five suspect inks (`quayle`, `menon`, `oduya`, `wrona`, `hargreaves`) | `secretary_line.ink` | `steward`, `barman`, `secretary` inks | engine, validator, tests |
|---|---|---|---|---|---|---|
| **0** (now) | nobody | nobody | nobody | nobody | nobody | **E0** Sonnet: P0 trace, P5 spike, F-093 |
| **1** | **D1** Sonnet: P1, P2, P3, P9, P11 data, P12 | **H1** opus55: P1, P2 line, P3 lines, P6 | **S1** opus55: P13 (parity M1, tips M4), P9 lines | **X1** opus48: P4 wording | nobody | **E1** Sonnet: P10 debrief, F-049 |
| **2** | **D2** Sonnet: P4 data, P5 data, P7 data, P8 data, P0 follow-ups | **H2** opus55: P7 brief line, P8 advice, F-028, F-045 | **S2** opus55: P8 favour gating and in-person ask | nobody | **W2** opus55: P7 lever teaching, F-036 to F-046 minors | **E2** Sonnet: P5 server landing, DL8 onEarn, F-089 |
| **3** | **D3** Sonnet: P14 lighting (alone in the file) | nobody | nobody | nobody | nobody | none |
| **4** | **D4** Haiku: minors sweep (P15) | **H4** Haiku: P15 | **S4** Haiku: P15 | **X4** Haiku: P15 | **W4** Haiku: P15 | then L10 step 1 freeze |

Waves run in order; inside a wave the columns run in parallel. The orchestrator starts wave n+1 only when every wave-n writer has
committed and reported. One live game at a time on 3043; live proofs queue behind each other, never two writers' at once.

## 2. Work packets, in order

Each packet: **findings**, **change**, **files**, **routing**, **proof**, **depends on**, and the goal it serves.

### P0. Office card trace, and the desk line after close (wave 0, start now)

- **Findings:** F-084 (provisional blocker), F-085.
- **Static trace so far (this plan's author):**
  - The data matches: the spare card's `card_id` equals the office's `requires`, and the key safe has `id: lodge_key_safe`.
  - The client check (`unlock-system.js:105-133`, `evaluateRfidCredential`) passes on `card_id`, so the client should accept it.
  - **The server is not client-trusted here.** The comment at `game.rb:5320-5322` says a lock without an access list is "client-trusted
    as before", but `rfid_lock_passes?` (`game.rb:4514`) goes to `rfid_requires_held?` / `rfid_requires_card` (`:4532-4560`). That needs
    the card in the **server's** `player_state['inventory']` as a keycard that is not `clientAdded` (`held_keycard_ref_ids`, `:4566-4577`).
  - **Leading hypothesis:** the take from the key safe never reached the server inventory as a server-validated item. Either the take
    was refused (`check_container_unlocked`, `games_controller.rb:3757`, needs `lodge_key_safe` in `unlockedObjects`), or the item was
    stored as client-added (`game.rb:1257-1270` strips `card_id` and stamps `clientAdded`). Either way the server refuses the door while
    the tray shows the card.
  - **Rival hypotheses to rule out:** `isCardRevoked('lodge_office_card')` true (no `revoke` in the lodge data, so unlikely); the door
    being judged as a different lock (the foyer-side door object); `needsPrivateTo: [ded_l_secretary]` (erb:2080) is an NPC-needs leash and
    should not touch the lock, but confirm.
- **Change:** E0 reads game 1581's saved `player_state` read-only (inventory entry for the card, `unlockedObjects`) and the server log lines
  `rfid validation result` for that game, then writes a Rails test that reproduces the path (unlock the key safe by PIN, take the card,
  unlock the office by rfid). Fix where the trace lands (engine), plus the stale comment at `game.rb:5320`. If the cause is data, write the
  exact text for D2.
- **F-085 decision: intended.** After the close, nothing in the office is still useful: favours, the roll and the door log only feed the
  case, and the sea door must be known before the close. Siobhan's closed greeting already says "We're wrapping up for the night"
  (`secretary_line.ink:25`). No change; D2 adds one line to the plan's §6.3 saying so.
- **Files:** `app/models/break_escape/game.rb` and/or `app/controllers/break_escape/games_controller.rb` (only if the fix is there);
  `test/models/break_escape/` (new test); nothing under `scenarios/`.
- **Routing:** Sonnet (engine). A live re-check by Haiku after the fix (one game, the office door only).
- **Proof:** the new Rails test red before the fix, green after (pasted counts, under the flock); `bin/rubocop` clean on touched Ruby; the
  Haiku re-check opens the office with the spare card from a fresh game.
- **Depends on:** nothing. **Blocks:** every live proof that crosses the office (P5, P7, P8, and L10 step 8's favour chain).
- **Goal:** never stranded.

### P1. The opening: handler ring, brief and tide (blocker F-001)

- **Findings:** F-001 (blocker), F-021 (the tide promise), F-022 (the "notebook" is a wall board), F-061 (the "turned early" line before
  the brief), and LODGE_BLIND_1's suggestions 1 and 2.
- **Recommended fix (one beat, three parts):**
  1. **The handler rings on load.** A `timedConversation` on `ded_l_handler` (erb:217), `waitForEvent: "game_loaded"`, `delay` about
     1500, `targetKnot: "brief_call"`, `ring: { "untilAnswered": true, "onMissed": "callback" }`, `callLabel` (the handler's line, e.g.
     "Lodge desk, secure"), `skipIfGlobal: "eh_briefing_done"`, `setGlobalOnStart: "eh_briefing_rung"`. Not forced: the player may let it
     ring, but it keeps ringing (`untilAnswered`), so nobody starts unbriefed by accident. The call knot is new: `brief_call`
     (`// lint: call-knot`, ends `#exit_conversation` then `-> DONE`, a `call_is_callback` line), and the text thread's `start` keeps the
     same brief for a player who opens the thread instead (both set `eh_briefing_done`).
  2. **What the brief says (H1, opus55, at most six lines, each one fact):** who the player is and why tonight; that five members are
     under suspicion and the **case board on the foyer wall** holds the profiles and the clues (fixes F-022: "board", never "notebook");
     how to name someone (to their face, or report to the handler); that the board's marks are only notes; **the tide**, worded true to
     the numbers (it creeps on its own, and every wrong name brings it in fast: F-021); and one hook line (the bell at 21:13, the vestry
     door opened). Keep "Don't do favours for anyone you haven't cleared" only if P8's rewording lands; otherwise use P8's text.
  3. **The tide shows from the ring.** `doom.showWhen` and `doom.drift.from` (erb:4536-4538) move from `eh_briefing_done` to
     `eh_briefing_rung`, so the bar appears and starts to creep as the phone rings, not when a thread is opened. A player who declines still
     sees the tide and has a Call back button.
  - Belt and braces: `"show_scenario_brief": "once"` (erb:34) so the written brief pops once and sits in the Notepad (README line 295).
    Recommended **yes**: it costs one popup and covers a declined call.
  - F-061: gate the "turned early" line on `eh_briefing_done`.
- **Voice dependency.** A `ring` implies `voiced`, and a contact with a call needs a `voice` block (README "Voiced phone calls"). The
  handler's voice is on G-VOICE (L9 decision 1). D1 adds a provisional `voice` block with the dialogue review's style string (deep, slow,
  dry, deadpan; no accent fixed) so the validator passes; **D1 must check how a voiced call with no cached clip renders** (the
  `test_phone_calls` fixture) before landing. If it shows the lines as captions, land as planned. If it plays silence with no text, fall
  back to `timedMessages` at delay 0 with `targetKnot: start` (a text ping, no ring) plus `show_scenario_brief: "once"`, and raise it as Q1.
- **Files:** erb (D1: the handler NPC, `show_scenario_brief`, `doom.showWhen`, `doom.drift.from`, `globalVariables` for
  `eh_briefing_rung`); `ded_l_handler.ink` and its `.json` (H1).
- **Routing:** opus55 (H1) writes the call knot and brief; Sonnet (D1) wires the data.
- **Proof:** validator `--no-graph`: 0 errors, no new phone-call warnings; ink compile, `dialoguelint` (no `call-in-text-thread`),
  `inkcheck`, `loopcheck` from `brief_call` and `start`; `bin/test-js test/js/lodge-tide-sim.test.mjs` still green after the `from` change
  (pins START 23); a Haiku live check from a fresh game: the phone rings within 3 s, the bar is visible during the ring, answer plays the
  brief, decline leaves Call back, reload after answering does not ring again.
- **Depends on:** nothing (wave 1). **Goal:** briefed, hooked.

### P2. Board settings (fun audit item 1a)

- **Findings:** F-086; supports §14's count moment (Menon cleared by count).
- **Change:** in `social.deduction` set `"countsView": "grid"` and `"nudge": "summary"` (replacing `"nudge": true`, erb:4113). H1 rewords
  the handler's last tip (`ded_l_handler.ink:120`, "Make a call when the notebook says you can") so no adviser says when to call
  (fun audit item 6): an adviser says how to look, never who is ready. opus55 reviews the summary nudge string in the lodge's voice and
  hands D1 the exact `strings` override if the default does not fit.
- **Files:** erb (D1); `ded_l_handler.ink` (H1).
- **Routing:** Sonnet data; opus55 wording.
- **Proof:** validator; `bin/test-js test/js/lodge-tide-sim.test.mjs` and the lodge DL checks (DL8 still 17 of 17 cells, 0 guilty from the
  opening rooms); a Haiku screenshot of the counts panel showing the grid with no names in "still hidden"; the blind slot (§4) checks the
  "worked it out by count" moment.
- **Depends on:** nothing. **Goal:** feels smart.

### P3. The case aim and its tasks

- **Findings:** F-008, F-033 (silent close gate), part of F-010 (a pointer to the board).
- **Change (D1):** aim `lodge_members_night` (erb:4834-4846) gets real steps, in order:
  1. "Answer your handler" (on `eh_briefing_done`).
  2. "Read the profiles on the case board" (on the board's first open; use the existing board-open event or a `set_global` on the board's
     interact).
  3. "Decide about each member (n of 5)": one counted task if the objectives engine has a counter form; otherwise five tasks, "Decide about
     <name>", each completed by that member's verdict global, all worded alike (parity).
  4. "Tell your handler you're ready to go below" (on `deduction_closed`).
  5. "Get every call right": `"optional": true` (README line 2495), so a mistake leaves no dead task in view. The server's `solvedTask`
     stays on it.
- **F-033 (H1):** show "I'm ready to go below." whenever the case is open, and when no call has been made answer with one line ("Name
  someone first. Anyone you leave alone tonight stands where they stand.") instead of hiding the option. Move "About the sigil." and
  "I'm ready to go below." above "Where do I start?" (F-028, hub order).
- **Files:** erb (D1); `ded_l_handler.ink` (H1).
- **Routing:** Sonnet; opus55 for task titles and the handler line (no titles that give the answer away, README line 3073).
- **Proof:** validator (objective wiring OK, no DL22 surprises); a Haiku run: each task ticks at its moment; after one deliberate wrong
  call the optional task greys out and the aim still completes at the close.
- **Depends on:** P1 (task 1 keys on the brief). **Goal:** never stranded.

### P4. The pretext prep (F-005, with F-013 and F-026)

- **Findings:** F-005 (major), F-013 (call vs text), F-026 (no `maxAttempts`).
- **Change:**
  - **The notice board sets a global.** Add `{"type": "set_global", "key": "lodge_alarm_firm_seen", "value": true}` to the notice board's
    `triggerOnInteract` (erb:414-417) and declare it. The named-firm claim in the desk line is shown only when it is true.
  - **Without it, a generic claim** ("I'm calling from your alarm company.") that Siobhan turns down with a line that teaches: a real
    contractor knows the firm's name, which is on the board by the door (X1 writes it).
  - **Refusals cost something, and end the call.** Each refusal (`refuse_pushy`, `refuse_cold`, the generic claim) ends with
    `#exit_conversation`, sets `lodge_desk_wary`, and makes the desk line unavailable for about 60 s ("Siobhan's line is engaged"; the
    phone's `call.when`/unavailable form or a timed clear). Siobhan's in-person greeting gets one guarded line while `lodge_desk_wary` is
    set. A second refusal keeps the cool-off; it never locks the route (never stranded: the print-dust route on the key safe stays, as F-026's
    decision below keeps it).
  - **No cold ask after the code.** After `give_code`, hide "Just give me the key-safe code." (or she answers "I've just read it to you.").
  - **F-013: a voiced call.** The desk line becomes a call per README "What the validator checks for phone calls": a call knot with
    `// lint: call-knot`, `#exit_conversation` then `-> DONE`, `call_is_callback` handled; the lodge phone dials it. Same voice caveat as P1
    (a provisional `voice` block; Siobhan's accent per the dialogue review, Irish, Dublin).
  - **F-026: keep the print-dust route, add no cap.** The four dusted digits (24 orders) are a fair second approach for a patient player
    and the only fallback if the call goes badly. D2 writes it into plan §6.2. Phones: add `maxAttempts: 3` as the plan says, **only if** a
    wrong PIN cannot strand the player (the phones have other routes: the bag and the mailbox); otherwise leave them uncapped and say so.
  - **Discoverability (Walkthrough 2):** P1's brief and P7's office line already point at the phone; the notice board hint keeps the firm's
    name on its own line (D2 splits the panel text so "ALARM SERVICE" is not buried before Wrona's tattoo).
- **Files:** `secretary_line.ink` and `.json` (X1 in wave 1); erb (D2 in wave 2: the global, the board text split, the call config, the
  cool-off); `secretary.ink` greeting line (W2, text from X1).
- **Routing:** **opus48** for every desk-line line and the refusals (pretext wording, L3s); Sonnet for data; Haiku for the live check.
- **Proof:** compile, `dialoguelint`, `inkcheck`/`loopcheck` from `start` with `lodge_alarm_firm_seen` false and true and with
  `lodge_desk_wary`; DL8 unchanged (the code line stays double-gated; `code_given?` finds no free line); a Haiku run: without the board, the
  named claim is absent and the generic one is refused and hangs up; with the board, the code arrives; after the code the cold ask is gone.
- **Depends on:** P0 for the live part (the code is only worth having if the card works). **Goal:** feels smart, choices matter.

### P5. Oduya's free route, and the lures paying off (one change)

- **Findings:** F-002, F-003, F-090, F-056; Walkthrough 12 (unread lure globals).
- **The change:** **a landed lure grants the mailbox.** The forum lure (Menon's webmaster address) opens Menon's mailbox; the collector
  lure (Oduya's shop address) opens Oduya's. The `onEarn` rows on `lodge_menon_online` and `lodge_oduya_online` (erb:4017-4019) go, for both,
  alike (parity). The online facts stay as clue routes for the board; they stop being keys.
- **Engine first (E0 spike, E2 build).** T520 needs `unlockedBy` to be a **server-owned** global (build log line 399), and today a lure
  landing is a client write (`outcome.setGlobal`, README line 3888, "the client sets the first to true"). E0 answers, read-only: does the
  lodge's lure land through the server judge (`games_controller.rb:2407`, `se_phish_send` / `Game#send_phish!`, which computes `landed`
  itself) or through the data-only client path (`mail-bridge.js`)? Then E2 builds the smallest server-owned link, preferred in this order:
  1. the server's landing writes a server-owned global or grants a fact named in the target (`outcome.serverFact` or similar), and the
     `onEarn` moves to that fact (`lodge_menon_mailbox`, `lodge_oduya_mailbox`);
  2. if the lodge lures are client-judged, route them through the server judge.
  No client-writable `unlockedBy` (the validator warns on one).
- **The payoff beats (data, D2):**
  - When the forum lure lands, a once-only toast from Siobhan: Ravi forwarded her a dodgy renewal email (the defender beat, plan §6.3).
  - The MFA line in the debrief or the credits (plan §6.3, m11).
  - F-090: a one-line capture toast the first time a raffle sign-in lands in the capture log ("<name> signed in at the drum. Your
    capture log has it."), alike for all five.
  - Wording for all three by **opus48** (phishing text).
- **Validator (E2):** teach DL8 to follow `onEarn` to `unlockedBy`, so an opening fact that opens a mailbox is counted (the class that hid
  F-002). Re-run DL8 on the lodge: still 0 guilty from the opening rooms.
- **Owner check:** this reverses the build log's "lures kept as non-mail beats (owner form item `lodge_pretext_lures`, default a)". See Q2.
- **Files:** E2: `app/models/break_escape/game.rb` (or the phish model), `scripts/validate_social/deduction.rb`, tests. D2: erb
  (`onEarn`, the two phish targets' outcomes, the toasts, the debrief or credits line).
- **Routing:** Sonnet (engine and data); opus48 (lure-adjacent wording); Haiku live check.
- **Proof:** Rails test: the mailbox is withheld by `GET /found_mail` before the landing and served after, and a client write of the
  global is ignored; the validator's DL8 on the lodge with the new count pasted; a Haiku run: the online fact alone no longer opens
  Oduya's mailbox; a landed collector lure does; the defender toast shows once.
- **Depends on:** Q2 (owner), E0's spike, P0 for the office-borne roll (the collector lure needs Oduya's address from the roll).
- **Goal:** choices matter (the most teachable route pays off), feels smart.

### P6. The cloner hint

- **Findings:** F-004.
- **Change (H1):** `tool_office_text` (`ded_l_handler.ink:183-185`): cut the clone half ("The office takes a staff card. There's a spare in
  the key safe. The safe wants a code. Siobhan set it. People do tell callers things."). Plan §1's kit list drops the cloner until G17
  lands; D1 writes that one-line plan edit as text for the plan owner.
- **Files:** `ded_l_handler.ink` and `.json`.
- **Routing:** opus55 (it is a handler line in the same pass as P1); a Haiku could do it alone, but one writer per file per wave wins.
- **Proof:** `grep -n -i clone scenarios/eh_lodge/ink/ded_l_handler.ink` returns nothing; compile and `dialoguelint` clean.
- **Depends on:** nothing. **Goal:** never stranded (no promised tool that does not exist).

### P7. Signposting each locked fact, and the bag lever

- **Findings:** F-010 (major), F-088, F-089, F-030, F-031, F-032 (and the blind run's door-log miss), F-034.
- **Change:**
  - **Teach the lever in the first minutes, in the world (W2, opus55).** Gwen's opener says she keeps everyone's lost property and the
    owners come and fetch it themselves, with the room rule said once, and her menu offers every member's item. The player returns one,
    sees the owner get up and walk out, and the exposure-gated `tool_bags` text fires (erb:225-232). Gwen must not single out one
    member: whichever she named would be a tell, so the opener names nobody.
  - **The brief names the three locked places (H2):** "Some of them keep their secrets locked: a bag, a phone, a mailbox. The kit opens
    all three; ask me how." One line, no names.
  - **Say how long the window is (F-088).** Recommended: the handler's bags line says "you'll have about ten seconds", **and** the dwell
    goes to 10 s for every bag owner (same for all five; F-057 records 6 s built vs 4 s planned: 10 s is the fun answer the blind run
    asks for). Owner-visible but within parity: D2 changes the data and notes it in plan conditions 12 and 13 (F-059).
  - **Doorway drops (F-089, E2):** a drop the engine ignores because it is too near a door gets a one-line toast ("Too near the door.
    Step further into the room."). Engine-wide, opt-in is not needed: it is feedback for an existing rule.
  - **Door log (F-032, D2):** give the s6 vestry row (21:21) an identity, the vestry's enrolled member who badged in on time, so only the
    sea-steps row (s7, 21:22) is unnamed. The anomaly is then "the one row with no name", which the player can reason about. The sea-steps
    swipe then pays off: Wrona's favour line (P8) and the sea door.
  - **F-030 (H2):** the devices tip says "people use dates: a birthday, an anniversary, a day that matters to them, day then month".
  - **F-031 (D2):** add one independent route to "Brinesong" that is neither Menon's bag nor a cultist's tip (e.g. the band's name on the
    AV desk's set list in the hall, read in Menon's absence), so the laptop is not hostage to a backfire.
  - **F-034 (D2, opus55 text):** Menon's tip names an object that exists (Kwame's cup does not; re-point to the hall coffee cup).
- **Files:** `ded_l_steward.ink` (W2); `ded_l_handler.ink` (H2); erb (D2: dwell, door log, Brinesong route, tip text); engine drop
  feedback (E2: the drop handler in `public/break_escape/js/`, plus a test).
- **Routing:** opus55 (design, Gwen, handler); Sonnet (data, engine); Haiku (live check).
- **Proof:** DL8 re-run (no new free route decides a guilty member; Menon still clearable by count); a Haiku run from a fresh game: the
  bag tip arrives within the first five minutes without opening the kit menu; a doorway drop shows the toast; the door log flags first time
  on the unnamed row; `bin/test-js` on the drop test.
- **Depends on:** P0 (office), P1 (the brief this line joins). **Goal:** never stranded, feels smart.

### P8. Favour order, and the silent sea-door loss

- **Findings:** F-011 (major), F-054, FUN_AUDIT item 8 (favours slow to reach), F-077 (doc error, the favour is reachable).
- **Change:**
  - **Favours stay open after a vouch.** Every suspect's favour ask and hand-over are gated on `deduction_verdict_<id> == ""`
    (e.g. `ded_l_wrona.ink:52-53`). Change to "not named": open while unnamed **or vouched (`trust`)**, closed once accused or reported.
    The handler's advice is then true as said: clear them first, then help. Same gate in all five (parity). S2 checks the server's favour
    rules (`deduction_case.rb`) accept a favour after `trust`; if not, E2 makes that change with a test.
  - **Offer the favour in person** after one small-talk topic, the same gate for all five (FUN_AUDIT item 8); the online fact stays a clue
    route. This also fixes Menon's and Oduya's favours needing a "where" fact with no conversation route. Tell BE0 (it changes plan §7).
  - **The sea door is never lost silently.** If the player closes without Wrona's favour, `onClose` adds nothing new, but the handler's
    `go_below` (H2) says nothing either; add a one-line `onClose` hint when `eh_sea_door_known` is false and Wrona was vouched or left
    unnamed ("The sea door stays chained. Nobody gave you a way in from the water."), and in Wrona's favour ask one line that says the door
    is his to open.
  - **F-054 (S2):** a one-step confirm before a hand-over ("Give it to her?" / "Not yet" first), alike for all five.
- **Files:** five suspect inks (S2); `ded_l_handler.ink` (H2); erb (D2: the hint, any `favours` data change); engine only if the server
  refuses a favour after `trust` (E2).
- **Routing:** opus55 (design and lines); Sonnet (data, engine); Haiku (live check of the favour chain, after P0).
- **Proof:** `inkcheck`/`loopcheck` per suspect with verdict `""`, `trust`, `accuse`; dialoguelint line counts **equal across the five**;
  a Haiku run: vouch Wrona, then do his favour, then close: the sea door opens; a second run without the favour shows the chained-door
  line; L7_LIVE_RUN follow-up item 4 (sea-door route) re-run.
- **Depends on:** P0. **Goal:** choices matter, never stranded.

### P9. The ending keyed on the missed count, not on solved

- **Findings:** F-006 (major), F-025 (credits silent on good calls).
- **Change (D1):** the three circle lines move from `deduction_solved` to `eh_lodge_missed`: the close hint "The chant is thin and ragged.
  There are gaps in the circle." (erb:3985) when `eh_lodge_missed === 0`; the credit "The circle still had voices to spare." (erb:2805) when
  above 0, and its "too few" twin when 0; the Codex margin "TOO FEW" (erb:2524) on `eh_lodge_missed === 0`. Order matters: `onClose`
  writes `eh_lodge_missed` (erb:4004-4006) **after** the hint rows (erb:3985-3988), so D1 conditions the close hint on `deduction_missed`
  (server-written before `onClose` runs) and keeps `eh_lodge_missed` for the credits and the Codex, which read later. `deduction_solved`
  stays for the Dreamer tier, the score task and its credit.
- **F-025 (S1 lines, D1 data):** one credit line per member for a right vouch, alike for all five; one for `eh_end_a`/`eh_end_b`; one for
  Wrona's sea door and Hargreaves's ward.
- **Files:** erb (D1); the credit lines' text from S1 (opus55).
- **Proof:** `bin/test-js test/js/lodge-tide-sim.test.mjs` (the sim reads the close rows); a scripted Haiku pass of the mixed route (two
  right names, one wrong): the gaps line shows, the credits say "too few".
- **Depends on:** nothing. **Goal:** choices visibly matter.

### P10. The debrief names the player's own reasoning (blind run)

- **Findings:** F-087 (major).
- **Change (E1):** the debrief's profile line for a rightly named cultist lists **every** profile the player's held facts satisfied at the
  time of the call, not only the solution's profile; when the held facts satisfy none on their own (a count-only call), it says which count
  closed it (the existing "Right call, made before the evidence settled it" line). The solution keeps one profile per cultist for grading;
  the debrief reads the profile rules against the held set (both are on the server). Applies to every deduction scenario; a scenario where
  only one profile can match sees no change. Opus55 checks the wording.
- **Files:** `app/models/break_escape/deduction_case.rb` (debrief builder), its test; `public/break_escape/js/` debrief view only if it
  renders a single profile.
- **Routing:** Sonnet (engine); opus55 (wording).
- **Proof:** Rails test: Quayle named holding tattoo and vestry only shows Tidemarked; holding the sigil too shows both; fixtures A to D
  debrief tests unchanged (pasted counts).
- **Depends on:** nothing. **Goal:** feels smart.

### P11. Missed cultists move to the circle

- **Findings:** F-007 (major), the game telling the truth about who is below.
- **Change (D1):** in `onClose`, one `lose_ally` per suspect with `"leave": true`, conditioned on
  `globalVars.deduction_outcome_<id> === 'missed_guilty'`, all five rows the same shape (parity; the innocents' rows never match). They walk
  out of their post towards the vestry (walkNPCOut, `apply-actions.js:841-856`), so the bar stool is empty when the player goes down.
  With `fb_staged`, each circle figure (`ded_l_robed_figure_1/2`) gets a hook line or a hint that names who is missing upstairs, from the
  same outcome globals (S1 writes the lines, one per suspect, alike). The handler's line "Whoever you just spoke for went straight to the
  vestry" (erb:3833) then becomes true.
- **Files:** erb (D1); `ded_l_foes.ink` lines if the figures speak (S1 owns `ded_l_foes.ink` in wave 1).
- **Routing:** Sonnet; opus55 lines.
- **Proof:** validator (stakes and DL14 parity checks); the lodge sim; a Haiku run with one cultist missed: their post is empty after
  Finish, and the figure's line names them.
- **Depends on:** nothing. **Goal:** choices visibly matter.

### P12. The finale: stair re-entry, the Escape debrief, and a solved-case climax

- **Findings:** F-083, F-093, F-091 (with Q4), F-027.
- **Change:**
  - **F-083 (D1):** `t_lodge_stair_wake` (erb:5803) to `once: false`, with its condition extended by "the doormen are still standing"
    (the doormen's KO globals, or a `lodge_doormen_down` global set by the KO mappings) so it fires on every stair entry while the stair is
    held. Check `start_patrol` is idempotent on an NPC already patrolling; if not, guard with a per-entry `lodge_stair_woken` flag cleared on
    room exit.
  - **F-093 (E1):** a debrief dismissed with Enter or Escape must apply the same client effects as Finish (`reveal_hostiles` and the rest);
    the cause is in the debrief's key handler path. Rails and JS tests.
  - **F-091 solved-case climax:** per Q4's answer (recommendation there). Data only (D1), within the owner's "one wave".
- **Proof:** a Haiku run: robes route, go down, reload, come back by the stair: the doormen wake; a dismissal by Escape reveals the
  hostiles; the solved run's fight per Q4.
- **Depends on:** Q4 for the climax half only.
- **Goal:** choices visibly matter, hooked to the end.

### P13. Dialogue parity (M1) and favour tips (M4)

- **Findings:** F-012 (major), F-014 (major), F-052 (two named-line leftovers and the sigil "act" branch), F-037 and F-036 (truth and lean).
- **Change (S1, opus55, all five suspect inks in one pass):**
  - **M1:** give Menon, Wrona and Hargreaves the same two-way `right_guilty` branch of the named greeting as Quayle and Oduya (the
    reviewer's lines are in LODGE_DIALOGUE_R1), so every suspect has the same line and prefix count.
  - **M4:** the same Narrator beat after each favour tip in all five (Hargreaves too): the tip is handed over as a note ("He leans in and
    tells you, low. It goes on your board."). The tip text stays server-side (Oduya's carries the laptop password).
  - F-052: Quayle `:100` and Wrona `:35` reworded; the `lodge_sigil_taken` branch for Quayle (allowed: the sigil is hers alone, d15).
  - F-037 (Gwen, truth rule) and F-036 (Kwame) go to W2 in wave 2, with the other non-suspect minors.
- **Files:** the five suspect inks and `.json` (S1).
- **Proof:** dialoguelint "Totals by rule: none" and **equal** spoken-line counts across the five, pasted; `grep -c 'Name:'` equal per file;
  inkcheck/loopcheck from `start` (fresh, `_met`, `_named` with each outcome) and `caught_bag`.
- **Depends on:** nothing (wave 1); P8 (wave 2) re-checks the counts.
- **Goal:** fair (no leak that sorts the five), choices matter.

### P14. The lighting block

- **Findings:** F-015 (major), F-081.
- **Change (D3, alone in the erb):** paste `L7L_LIGHTING_PLAN.md` rev 2 §4 (the top-level block and eight room blocks) and §6 (the gate dip
  `ms` 4000), then run its §7 render-and-review with the tour script copied to scratch and pointed at **3043** (it hardcodes 3001), and
  write §8's `LIGHTING_LOG.md` record. The five owner choices in §9 go as recommended (they are the plan's defaults).
- **Routing:** Sonnet (`mission-room-lighting`); render review by a fresh opus55 given the screenshots, not the plan.
- **Proof:** validator with no lighting warnings; every room dark and lit, screenshots looked at; the `stirs` dip, the close dip, the
  stage dips and the gate dip seen in a live check; the hall window dims after one and two right calls.
- **Depends on:** waves 1 and 2 committed (so the render shows the final rooms); `df -h /data` above 2 GB.
- **Goal:** hooked (the horror answers you).

### P15. Minors sweep and pre-freeze tidy (wave 4)

- **Findings:** F-023 (vestry sign), F-024 (robe text), F-029 (graph unlocks), F-038 to F-048 (dialogue minors not taken above),
  F-043 (barks in five voices: opus55 wrote them in wave 2 as text), F-044 (semicolons in speech), F-049 (validator false positive, E1),
  F-065, F-066, F-082 (untracked `.ink.json`).
- **Change:** mechanical application of text already written in LODGE_DIALOGUE_R1 and LODGE_DESIGN_R1, or written by wave-2 opus55 into
  reports. No new design.
- **Routing:** Haiku, one per file owner as in §1; anything that needs a judgement goes back to opus55.
- **Proof:** the L10 step 13 static set (validator, dialoguelint, DL and DB checks, compile, inkcheck, loopcheck, door alignment and lanes).
- **Then:** L10 step 1 (freeze) and the rest of L10.

### Not packets here (gated or owner-led)

- **F-009, guessing is cheap:** Q3. If yes, it lands in P8's suspect ink pass (wave 2) and the debrief (P10).
- **F-016 voices, art, finale tuning (G-VOICE, G-ART, G-FINALE):** stay on L10's lanes. P1 and P4 add provisional voice blocks only.
- **F-017 to F-020, F-068 to F-080 (engine and live-proof rows):** L10 steps 8, 9 and 11 own them. P12 takes F-083 and F-093 because they
  were found after the ledger and both skip the finale.
- **F-092, most of the lodge not needed:** Q5.

## 3. Owner questions (through BE0's form)

| Q | Question | Recommendation |
|---|---|---|
| **Q1** | P1: if a voiced call with no audio plays silent, may the opening be a text ping plus the one-time brief popup until G-VOICE lands? | **Yes.** The ring is the better hook, but a silent call is worse than a text. Switch to the ring when the handler's voice is generated |
| **Q2** | P5 reverses `lodge_pretext_lures` default (a), "lures kept as non-mail beats": a landed lure now opens the found mailbox, and the `online` facts stop opening mailboxes | **Yes.** It closes F-002 (Oduya provable from the open rooms) and gives the mission's most teachable route a payoff (plan §5.1, §14 "The phish pays off") |
| **Q3** | F-009: should a wrong call cost something inside the case (the wronged member's gossip topic and favour close; the debrief marks a call "named by guessing" when its deciding clauses were not held)? | **Yes to both, no harsher finale.** It makes guessing visibly worse than reasoning without making the game harder (fun, not hard). Applies alike to all five |
| **Q4** | F-091: the solved case's finale. The owner chose one wave (`lodge_o1_finale` a); the blind player found it "nothing" | **Keep one wave, give it a shape:** the dim Dreamer at 45 HP (from 30) with two or three dread rings to step out of (its ring every 7 s, so about 20 s of fight), and the circle shown **empty where the player named people**: the named cultists' robes hang on the hooks, each with a name tag, so the player sees the gaps they made. Data only (P12), no new art. Revisit after the next blind run |
| **Q5** | F-092: most rooms and several props are not needed to win | **Route one clue each through the library and the terrace, not more.** Make Quayle's sigil sighting and Hargreaves's leaf copy reachable in person there (they already sit in those rooms), so a player has a reason to meet them. Keep the cloakroom, sea steps and vestry reader as optional (the favours and the finale use them). Do not add locks: the case should stay about 25 to 30 minutes |
| **Q6** | P7: bag dwell 10 s for every owner (built 6 s, planned 4 s) | **Yes.** The blind run shows the short window is a chore, not a challenge |

## 4. LODGE_BLIND_1: folded in

Landed at ee4ac1482 during this plan. Its findings are F-083 to F-094's blind rows and the confirmations in §0. The next blind run (L10
step 14) checks, in this order: the brief arrives unasked and the tide is visible and moving; the board's grid makes the count moment the
player's; the debrief names the profile the player used; the bag window is long enough; the door log flags first time; the solved-case
finale has a moment; time to the first call.

## 5. Order at a glance

1. **Wave 0 (now):** P0 trace and fix (E0); P5 spike (E0, read-only); F-093 cause (E0). Owner questions Q1 to Q6 go on BE0's form.
2. **Wave 1:** D1 (P1, P2, P3, P9, P11, P12 data), H1 (P1, P2, P3, P6), S1 (P13, P9 and P11 lines), X1 (P4 wording), E1 (P10, F-093,
   F-049). Blocker first: D1 and H1 commit P1 before anything else.
3. **Wave 2:** D2 (P4, P5, P7, P8 data), H2, S2, W2, E2 (P5 server link, DL8 onEarn, drop toast). Live proofs of P4, P5, P7 and P8
   after P0's fix.
4. **Wave 3:** D3 lighting (P14).
5. **Wave 4:** P15 minors sweep, then L10 step 1 freeze.

Live proofs are Haiku runs on 3043, one game at a time, a fresh game each (`swap-scenario-game.rb`), reported in the allowlist format.
