# LODGE_FIX_PLAN rev 1: adversarial review R1

Reviewed: `missions/LODGE_FIX_PLAN.md` rev 1 (a2f52e338). Read against: `LODGE_FINDINGS_LEDGER.md`, `reviews/LODGE_BLIND_1.md`,
`FUN_AUDIT_2026-12-03.md`, `EH_LODGE_PLAN.md` §7, `L9_TTS_PLAN.md` §6 and §7, the README sections the plan cites, and the code at
`build/deduction` HEAD 47e748c5e (five commits after a2f52e338, none touching the lodge files). Read only: no game, no server, no edit
outside this file. Line numbers are at that HEAD.

**Counts:** 1 blocker, 9 major, 16 minor, 2 nits.

**Verdict: revise to rev 2 before wave 1.** Wave 0 can go ahead as planned: P0 (an E0 test, `test/controllers/break_escape/lodge_office_card_test.rb`,
is already in the tree, untracked) and the F-093 trace. The P5 spike should be re-scoped as described in M4. Most of the plan is sound. The engine
claims mostly check out, P2, P6, P9, P10 and P13 are right in substance, and the order (blocker first, lighting last, minors last) is right.
Rev 2 needs to deal with four things that would make the mission less fun if built as written:

1. P8's in-person favours, which let five errands decide the case (B1).
2. P3's "decide about each member" counter (M3).
3. Q5's in-person sigil (M6).
4. The tide, which the plan says it fixes but does not (M1).

## Blocker

### B1. P8: an in-person favour after one topic lets five cloakroom errands decide the case

- **Claim checked.** "Offer the favour in person after one small-talk topic, the same gate for all five ... the online fact stays a clue route"
  (plan :276-277).
- **Code.** A favour grants **every cell of its suspect**. `do_deduction_favour!` selects every cell whose `deduction.suspect` is the giver and
  calls `earn_cells!(cells)` (`app/models/break_escape/deduction_case.rb:477, 497`). `EH_LODGE_PLAN.md:954` says so too: "Doing it grants every
  cell of that suspect". The reason favours are not a shortcut today is the `unlockFact` gate: online and where facts at the end of a long
  chain, mixed across guilty and innocent "so the cloakroom alone does not decide everyone (§5.3)" (`EH_LODGE_PLAN.md:968-969`).
- **Failure scenario.** A player chats once with each of the five, picks the cloakroom (Gwen's keys or the lockpick, plan §7), and carries five
  errands. That gives all of every suspect's cells: every card is decided with no deduction at all. The two backfires only make the finale
  harder. "Feels smart" and §14's "Clever, not lucky" are gone, and "Don't do favours for anyone you haven't cleared" turns into "do every
  favour". The blind player's best temptation becomes a fetch list.
- **Second failure.** The server still refuses a favour whose `unlockFact` is not held ("not offered", `deduction_case.rb:487-489, 509-513`;
  all five favours carry one, erb:4023, 4047, 4059, 4078, 4095). If S2 adds the in-person ask and D2 misses "any `favours` data change" (plan
  :283), the hand-over fails with no message: a dead end.
- **Fix.** Keep the `unlockFact` gate, but shorten the chain that reaches it. FUN_AUDIT item 8's complaint was the length of the chain (key safe,
  desk phone, office PC, roll, door log, cloakroom), not the gate itself.
  - Give each suspect's `unlockFact` an in-person route that is a **non-deciding** cell, for example a gossip or where cell that no profile
    needs on its own. Keep the guilty/innocent slot mix.
  - Or make the favour grant only the `unlockFact` cell and its reward, not every cell. That is an engine change for every deduction scenario,
    so it needs an owner decision.
  - Either way, add to P8's proof: DL8 re-run, plus a check that the cloakroom with one chat per suspect does not decide all five (§5.3).
  - Add this as an owner question (it changes §7 and §5.3, not only BE0's routes).

## Major

### M1. P1 does not fix the tide the blind player saw; §0's diagnosis is wrong

- **The plan's claim.** §0: "F-001 kills the tide as well ... so the bar sat at 1 ft all game" (plan :34-35). P1 part 3 moves `showWhen` and
  `drift.from` to the ring and maps blind suggestion 2 to P1 and P9 (plan :38).
- **The bar was showing in the blind run.** Opening the handler thread sets `eh_briefing_done` (`ded_l_handler.ink:74-75`), and the blind
  player opened it ("the handler's phone texts land at the right moments", and the bar showed a "+1" chip on right calls). So the drift was
  running and the bar still read 1 ft.
- **Why it reads 1 ft.** `start` 23, `scale` 0.05, `decimals` 0, `perMinute` 0.25, `until` 35, and drift pauses in conversation, minigame and
  VM (erb:4535-4539). That puts the display at 1 ft until about 25 minutes of *unpaused* time. In a talking game that is most of the run.
- **Failure scenario.** After P1 the bar appears with the ring, and the brief says the tide "creeps on its own" (P1 part 2). The player then
  watches "1 ft" for the whole case, exactly as before. The brief now overpromises, and blind suggestion 2 is still open.
- **Fix.** Make it an owner question (DOOM_BAR D18 made the drift "atmosphere only").
  - Either show tenths (`decimals: 1`, so 1.2, 1.3 ...). The delta chip already shows units as of 663261c17.
  - Or do not promise creep: the brief says only that wrong names bring it in.
  - Change `perMinute` only with the tide sim re-pinned.
  - The §4 next blind run should check "the tide visibly moved without a wrong call".

### M2. P1 and Q1: the no-audio question is already answered; the real risk is on keyed servers, and P1 settles L9 decision 1 without the owner

- **Already answered.** README:2417: "A line with no clip on a server without a key is silent and doesn't hold up the call". Lines show as text
  in the thread. So "check how a voiced call with no cached clip renders" (plan :117-120) has its answer, and Q1's premise ("plays silent with
  no text") does not happen on keyless servers.
- **The keyed-server risk.** On a server with a key, the TTS endpoint generates on a cache miss (`games_controller.rb` about 815-880,
  `tts_service.generate`). Any keyed dev or production game would then generate, cache and later orphan the handler's lines in a *provisional*
  voice whose accent is L9 decision 4 (still open).
- **L9 decision 1.** P1 also chooses option (b) of L9 decision 1 ("turn the handler into a ringing `call` contact", `L9_TTS_PLAN.md:265-270`),
  which L9 marks "an engine/scenario decision for the owner".
- **Validator.** `untilAnswered` where the call knot never reads `call_answer_seconds` is a validator warning (README:2436, ink README:652-654),
  so P1's own proof ("no new phone-call warnings") fails unless H1 writes an answer-delay line. P1's knot spec does not mention one.
- **Fix.**
  - Replace Q1 with: "Approve the handler's opening as a ringing call (L9 decision 1 option b) and pick the handler's accent (L9 decision 4)
    now, so the brief call is voiced once." Until it is answered, D1 lands the ring with no `voice` block if the validator allows it,
    otherwise with the voice block on a keyless-only proof.
  - Add the `call_answer_seconds > 10` and `call_is_callback` lines to H1's spec.
  - P4's desk-line call has the same issue. L9 decision 2 recommends yes there, so say that the plan takes it.

### M3. P3: "Decide about each member (n of 5)" can never be done by correct play, and it pushes the player to vouch

- **Claim checked.** Task 3 is completed "by that member's verdict global" (plan :151-152).
- **Code.** Leaving a member alone writes no verdict global: `store_deduction_verdict!` writes `deduction_verdict_<s>` only when a verdict is
  recorded (`deduction_case.rb:690`). The plan's own handler line is "Anyone you leave alone tonight stands where they stand".
- **Failure scenario.** The blind player made the right calls and left three innocents alone. Their task would read 2 of 5 for the rest of the
  game: the F-008 dead task in a new form. Worse, "(n of 5)" tells every player to act on all five. Vouching an innocent is cheap (-3 tide),
  so the counter pays them to vouch everyone. Vouching a cultist is +27 and puts them in the circle (erb:4544). The objective becomes a
  worksheet that steers people into vouching.
- **Also.** The proof says that after a wrong call "the optional task greys out". Nothing wires that: an optional task is only dimmed. Greying
  it out needs a `skipTask` mapping or `#skip_task` (`objectives-manager.js:1035-1050`), e.g. a `skip_task` at close when `deduction_solved`
  is not true.
- **Fix.**
  - Replace task 3 with one task that completes at the close and has no counter, e.g. "Name the ones you can prove", completed by
    `deduction_closed`. Or drop it: task 4 already marks the close.
  - Wire a skip for the optional score task at close when it is not solved.

### M4. P5: the spike can be answered now; option 1 does not exist; E2 and D2 are scheduled in parallel

- **Option 1 does not exist.**
  - The lodge lures are factor-judged **on the client**: the targets carry `requiredFactors: [pretextRelevant]`, `factorStrings` and
    `replies` and name no kit (erb:4362-4440, 4500-4526). They are judged by `phish-rules.js:528` / `mail-runner.js:126`, and their landing
    is the client's `outcome.setGlobal` (README:3888).
  - The server's `send_phish!` judges something else: whether a **landing-page kit** was built (`capture_proofs.rb:525-560`, "computes
    `landed` from its own seLandingPages store").
  - Nothing server-side reads `requiredFactors` (grep: no hit in `app/`, only a comment in `lib/break_escape/npc_habits/clues.rb:236`).
  - So option 1 ("the server's landing writes a server-owned global") has no landing to hook. Option 2 ("route them through the server judge")
    means porting the factor judge to Ruby, which is M size, not "the smallest link".
- **Order.** E2 builds the link and D2 moves `onEarn` in the same wave, in parallel (§1 row 2). D2 cannot point a found mailbox's `unlockedBy`
  at a server-owned global that does not exist yet. Doing it anyway is either the validator's client-writable warning or an unreachable mailbox.
- **Q2's timing.** Q2 asks the owner to reverse `lodge_pretext_lures` before anyone knows the cost.
- **Fix.**
  - Re-scope the E0 spike: (a) confirm the client judge (one log line from a landing); (b) estimate a server `pretextRelevant` judge for these
    two targets only (subject `requiresTemplate` plus `interests.topics`); (c) name a data-only fallback for F-002. For example, gate Oduya's
    mailbox on a cell that is not free from the opening rooms, such as her roll "where" from the office, so the online fact alone no longer
    reaches `lodge_oduya_have_1` (grants erb:4271-4286). This uses the existing server-written `onEarn` path (server-owned:
    `game.rb:205-212`).
  - Put D2's P5 rows after E2's commit (a wave 2b), or in wave 3 before D3.
  - Ask Q2 with the spike's cost attached.
- **A side note for the payoff beats.** Menon's mailbox message grants `lodge_menon_online` (erb:4250-4265), the fact that opens that same
  mailbox today. After P5 that loop is harmless, but DL8's new onEarn-to-`unlockedBy` walk must not count it as a route to itself.

### M5. P7 (F-089): an engine-wide drop toast breaks the build's invariant, and the cause is not traced

- **Claim checked.** "Engine-wide, opt-in is not needed" (plan :251-252).
- **The rule it breaks.** The deduction build brief requires that a scenario without `social.deduction` or top-level `triggers` is "completely
  unaffected" (§4.10, invariants 1 to 10). A new toast on drops changes every m-series mission.
- **The cause is unknown.** `item-drop.js:313-335` only **ranks** door strips last ("ranked last, not refused"). The "ignored" drop is more
  likely the use-from-the-other-side rule (`tap-pick.js:478-481`) or the needs scan's room filter (`npc-needs.js:3488`), so the owner never
  saw the item.
- **Fix.** E0 traces which check ignored the blind run's drop before anyone builds. The feedback is opt-in, or shows only where the runtime
  or the needs system already applies (as the playtest bootstrap did in 41cb0ef2b), and the plan states the invariant it keeps.

### M6. Q5: the sigil in person in the library makes a guilty member decidable from an opening room

- **Claim checked.** "Make Quayle's sigil sighting and Hargreaves's leaf copy reachable in person there" (plan :408).
- **Code.** Sworn is the sigil alone (erb:3756-3763). `lodge_quayle_have_2` today comes only from her handbag (a bag lever, `t_lodge_09`) and
  the vestry robing chest (erb:3216-3238). The library is not locked.
- **Failure scenario.** One conversation in an open room decides a cultist. DL8 ("0 guilty from the opening rooms") errors, and it is the same
  class of problem as F-002, which P5 exists to fix. The player gets the answer without reasoning.
- **Fix.** Route a non-deciding reason to meet Quayle. For example, a gossip topic that gives her the "where" cell or points at her handbag,
  or her favour's in-person `unlockFact` (see B1). Hargreaves's leaf copy in person is fine: it is half of Scribe and "a sign alone proves
  nothing". Q5's recommendation needs DL8 in its proof.

### M7. P3, P4 and P7 together push the lodge back towards a worksheet

Each signpost on its own is mild. Together they spell out the method, which is what fun audit item 6 and the blind run ("a guided worksheet")
warned against.

- **Door log (F-032).** Naming s6 leaves "the one row with no name" (plan :253-255). The flag then becomes "pick the blank", not a reason.
- **Siobhan's refusal (P4).** She tells the caller the firm's name "is on the board by the door" (plan :171-172). A defender would not, and it
  hands over the prep.
- **The brief grows.** P1 caps it at six lines (plan :105), and P7 adds a seventh in wave 2 ("a bag, a phone, a mailbox ... ask me how",
  plan :246-247).
- **The counter.** M3's "(n of 5)".
- **Wrona's ask.** It alone previews its reward, "the door is his to open" (plan :281). That is a small parity tell (S12, §2.2): only one
  favour ask says what it pays.
- **Fix.** Give rev 2 a signposting budget:
  - One in-world pointer per locked fact, never from the defender.
  - No counters of decisions.
  - No reward previews, or the same form in all five asks.
  - Keep s6 unnamed and give the flag a reason the player can use instead: the sea-steps door has no enrolled member, and its row comes
    after the bell. The `flagCue` text (erb:2294) can say that on a wrong flag. If s6 is named anyway, see m5.
  - The handler's line points at the notice board instead of Siobhan doing it (X1 writes Siobhan's refusal without the pointer).

### M8. Q4 and P12: the solved-case climax raises HP before fixing whiffs, and part of it is already built

- **HP before whiffs.** Q4 recommends the dim Dreamer at 45 HP (plan :407). FUN_AUDIT item 7 found that a human masher can whiff: knockback
  is 62 px against a 32 px reach (live run 3: 37 presses, nothing downed). More HP means more whiffs for a human. Since 47e748c5e there is an
  opt-in `combat.punchKnockbackPx` per scenario. Recommend: set it for the lodge first (a G-FINALE number), then add the rings (two or three
  dread rings to step out of) and keep 30 HP unless the next blind run finds it too quick.
- **The hooks exist.** The "robes on the hooks with a name tag" already exist as text: `lodge_hook_a` and `lodge_hook_b` have
  `observationVariants` keyed on `deduction_outcome_<s> === "right_guilty"` that read "A robe hangs unworn ... Whoever owned it is not here"
  (erb:2718-2735). They are visible only when inspected, and live run 3 found that reading hook B woke the Dreamer. What Q4 actually adds is
  a visible state (a sprite variant: is there one, without new art?) and the name. Say so, and keep the hooks clear of the Dreamer's wake.
- **Fairness.** The ring telegraph has to be readable on the first cycle. The blind player escaped "by luck of walking". The proof should
  include a human-like driver who holds a direction and mashes, not a scripted step-in.

### M9. The single-writer table is missing files and gets one dependency wrong

- **`ded_l_foes.ink` has no column.** P11 says "S1 owns `ded_l_foes.ink` in wave 1" (plan :331), and P15 may touch it, but §1 lists only
  handler, five suspects, secretary_line and steward/barman/secretary. The inks are eleven (`scenarios/eh_lodge/ink/`).
- **`scripts/scenario-schema.json` (a shared file) is missing.** It has an owner under plan §10.3 and other sessions edit it. P5's new target
  field (`outcome.serverFact or similar`) and any new lodge key need it, and must use the brief's index-only patch rule.
- **P11 does depend on something.** It says "Depends on: nothing" (plan :334), but its `lose_ally` walk-outs are Finish effects. F-093 (Escape
  dismissal skips the client effects) drops them exactly as it drops `reveal_hostiles`. P11 depends on E1's F-093 fix in the same wave, and its
  Haiku proof must use Finish until E1 lands.
- **P5's E2/D2 order.** See M4.

## Minor

- **m1 P0: one hypothesis is mis-cited, and two rivals are missing.**
  - `game.rb:1257-1270` is `add_item_to_room!` (a room drop with no server source), not the inventory take. A take through
    `POST inventory add` stores the server's canonical copy (`games_controller.rb:1515-1517`), keeping `card_id`, so "stored as client-added"
    applies only if the card went through a room add (dropped and taken again).
  - Rival: `lock_step_take_refused?` (`games_controller.rb:1494`).
  - Rival: a swap-host artefact. Game 1581 came from `swap-scenario-game.rb`, like F-094, so reproduce on a fresh swap game before calling it
    a blocker.
  - Run the new test under the flock with `RAILS_ENV=test`. A shell set to development wipes the dev DB with fixtures.
- **m2 P1: the "once" popup double-briefs.** The popup waits until the opening call is over (`helpers.js:45`, `npc-manager.js:2918-2928`). A
  player who answers gets the spoken brief and then the long written brief at once: two briefs in the first minute, the "test rig" feel. Keep
  `on_resume` unless the text-ping fallback is used, and let the call's last line point at the Notepad.
- **m3 P1: F-022's "notebook" is also in data and the hub.** It appears in `tamperText` and `strings.notesHow` (erb:4112, 4115) and in the hub's
  status line (`ded_l_handler.ink:96`), not only the brief. List them for D1 and H1.
- **m4 P7: the bag tip arrives during the window.** `tool_bags` fires on the first suitcase interaction (`t_lodge_taught_bags`, erb:5615-5627),
  not on a return. It is a phone text, delayed 1.5 s (erb:225-232), so it arrives while the owner is away and reading it uses up the 6 to 10 s
  window. Teach before the window (on Gwen's opener or the first lost-property pick-up), not at the bag.
- **m5 P7: s6's identity must not be Wrona or any innocent.** Tidemarked is wave tattoo plus `at_vestry` (erb:3780-3792), and Wrona's tattoo is
  on the notice board. A named vestry swipe at 21:21 for him or another innocent invites a Tidemarked misreading: a red herring and a likely
  wrong call. If s6 is named, name Quayle (already at s4) or staff, and say which in the plan.
- **m6 P9: two Below hints can show together.** With no cultist missed but one innocent wrongly named, both "There are gaps in the circle" and
  "Something below is waking" show (erb:3984-3986). That may be intended (thin circle, warned Dreamer), but say so, and have opus55 check the
  pair reads as one beat.
- **m7 P10: the profiles have to be stored at verdict time.** The held set changes after the call. `store_deduction_verdict!` already evaluates
  the held set (`e`, `deduction_case.rb:680`) but stores no profiles. Add the T profiles to the stored verdict, with a fallback for old saves.
  Today's debrief shows `t['matched']`, the first profile that is true on the full truth (`deduction_eval.rb:376`, `deduction_case.rb:387`),
  which is why Quayle read as Sworn.
- **m8 P11: two details need settling.**
  - `walkNPCOut` takes an out-of-view exit (`npc-walk.js:760-786`), not "towards the vestry". Fine, but the plan's wording promises more.
  - Two figures and two possible missed cultists: say which figure takes which name when both are missed, and whether a hostile
    (`startHostile`) "hook line" is reachable. A hint is safer.
- **m9 P12: F-083's cause may affect other triggers.** A `once: true` trigger whose effect lives only in memory does not survive a reload. Check
  the other finale triggers of that kind (`t_lodge_stage_open`, `t_lodge_stage_circle`, the door stages, erb:5822-5862), not only
  `t_lodge_stair_wake`.
- **m10 P4: the cool-off and the guarded line are not specified.**
  - No mechanism is named for the 60 s cool-off: README:2265 says calls have no cooldown. Say which: `call.when` on
    `!globalVars.lodge_desk_wary` plus a timer that clears it.
  - "Siobhan's in-person greeting gets one guarded line" happens in a locked office the player usually cannot reach yet. Check that the line
    can actually be met.
- **m11 P4: X1 (wave 1) writes ink against globals declared only in wave 2.** X1's ink reads `lodge_alarm_firm_seen` and `lodge_desk_wary`,
  which D2 declares in wave 2. Wave 1's validator and inkcheck then fail or warn. Either D1 declares the globals in wave 1, or X1 moves to
  wave 2.
- **m12 F-028 is assigned twice.** P3 gives it to H1 in wave 1 (plan :157-158); the table gives it to H2 in wave 2 (plan :52).
- **m13 P14.** The five lighting owner choices (L7L §9) are taken as defaults without the form: put them on it as "defaults unless you object".
  `/data` has 1.3 GB free today, below the brief's 2 GB line, so P14's render must wait for space.
- **m14 §4: name the next blind run's models.** Sonnet plays and opus55 reviews the logs (FUN_AUDIT item 2, playtest split). Add checks for
  B1 and M1: favours are not a shortcut, and the tide is seen to move.
- **m15 P5: the defender toast's wording and timing.** Siobhan's "Ravi forwarded me a dodgy renewal email" arrives as the player's lure
  lands, so it can read as "you've been caught". opus48 should word it as an aside that shows a defender reporting, not the player failing.
  Fire it once, and not during the composer.
- **m16 P8: the sea-door hint names Wrona.** It keys on Wrona's verdict and "a way in from the water". It shows only after the close, so it
  leaks nothing, but it should say that the sea door was the missed reward, not that Wrona was innocent.

## Nits

- **n1 Line drift in the citations.** `ded_l_handler.ink:120` is now :121. The spare card is erb:393-400, not :391-398. The plan header names
  fec02df91 / ee4ac1482, not its own commit.
- **n2 File name.** `secretary_line.ink` in §1 and P4 is `ded_l_secretary_line.ink`.

## Checks that passed

- **P0's main trace holds.** With no access list the rfid lock is not client-trusted: `rfid_lock_passes?`, then `rfid_requires_held?`, then
  `held_keycard_ref_ids` (`game.rb:4514-4577`). The comment at `game.rb:5320-5321` is stale, as the plan says. The data matches (erb:378-400,
  2072-2080). The F-085 decision "intended" is sound.
- **P1's mechanism works.**
  - `timedConversation` supports `waitForEvent`, `ring`, `callLabel`, `skipIfGlobal` and `setGlobalOnStart` (`npc-manager.js:431-447,
    2821-2871`).
  - `setGlobalOnStart` is applied at the first ring (`npc-manager.js:3070-3081`), so the bar can show during the ring.
  - A ring's offered mark survives a reload (`npc-manager.js:2858-2869`).
  - A decline counts as a miss and leaves Call back (README:2226).
- **P2.** `countsView: "grid"` and `nudge: "summary"` are read by `deduction-model.js:121-124, 254`, and `guessLine` switches off with the
  summary nudge (:275).
- **P8's server check.** The server accepts a favour after any verdict: `do_deduction_favour!` reads no verdict. S2's check will pass, and
  the ink gate is the only guard.
- **P9.** `deduction_missed` is server-written before `onClose`, and the existing figure rows already read it (erb:3990-3991).
- **P11.** `missed_guilty` covers both vouched and left-alone cultists (`deduction_eval.rb:461-467`), so the handler's "Whoever you just spoke
  for" (erb:3833) becomes true.
- **P13.** The approach (the same branch in all five, tips kept server-side) matches LODGE_DIALOGUE_R1.

## Model routing

Mostly right:

- opus55 for the handler, suspects, Gwen, the credits and the design.
- opus48 for the desk line, refusals, lure toasts and the capture toast.
- Sonnet for data, engine and validator.
- Haiku for live checks and the P15 sweep.

Three changes:

1. B1's and M6's redesigns (favour gates, Quayle's route) are design calls: opus55 decides them, Sonnet only wires them.
2. E0 carries three jobs in wave 0 (P0, the P5 spike, F-093). Split the F-093 trace into its own Sonnet run so the office blocker is not held
   up.
3. The text of P8's `onClose` sea-door hint and the F-089 drop feedback should come from opus55 as exact text in a report, not be written by
   the data or engine writers.

## Owner questions

| Q | Needed? | Recommendation sound? |
|---|---|---|
| Q1 | Yes, but asked wrongly | No. Re-ask as L9 decisions 1 (b) and 4 (M2). The keyless case is already answered by README:2417 |
| Q2 | Yes | Ask after the re-scoped spike, with the cost and the data-only fallback (M4) |
| Q3 | Yes | Sound. It interacts with B1: a wronged member's favour closing only matters if favours are not a shortcut |
| Q4 | Yes | Partly. Knockback and rings first, HP last. The hooks exist as text already (M8) |
| Q5 | Yes | No. The sigil in person breaks DL8 (M6) |
| Q6 | Could be a default | Sound (parity kept). It belongs on the form only because F-057 is owner-tagged |
| **New** | Favours: shorten the chain to `unlockFact` or narrow the favour's grant (B1). Changes §7 and §5.3 | |
| **New** | The tide's display or drift (M1). Changes DOOM_BAR D18's "atmosphere only" | |

## Response to R1

Answered in `missions/LODGE_FIX_PLAN.md` rev 2. "Plan" cites rev 2's sections.

| R1 | Response | Where |
|---|---|---|
| B1 | **Accepted, decided.** Narrow the grant: an opt-in `social.deduction.favourGrants: "reward"` (E1, wave 1) makes a lodge favour pay only its reward, never the suspect's cells. Then the `unlockFact`s go (gate is "met"), and each favour is asked in person after one chat, the same in all five. Keeping the chain would leave FUN_AUDIT item 8 unfixed. Shortening it while favours grant cells is B1. Cells only a favour reached get a world route. Proof includes the five-favour shortcut check and DL8 17 of 17. A notice on the form, not a question | P8, F-095, §4 |
| M1 | **Accepted, decided.** §0 diagnosis corrected (F-096: the bar showed, it never moved). `decimals` 1 and `perMinute` 0.5, `until` 35 and `start` 23 kept, so D18 holds and no owner question is needed. Ten sim rows change (named in P1). Crossed lists and tiers are unchanged. The brass board stays in whole feet (test :558 compares at decimals 0) | P1 part 3, §5 |
| M2 | **Accepted.** The ring lands with no `voice` block: the TTS endpoint refuses a voiceless NPC (`games_controller.rb:783-784`), so keyed servers generate nothing. The one validator warning is accepted until L9. Q1 is re-asked as L9 decisions 1 and 4. L9 decision 2's recommendation is taken for the desk line (P4). `call_answer_seconds` and `call_is_callback` lines are in H1's spec, and both are declared | P1 part 1, P4, Q1 |
| M3 | **Accepted.** The counter task is dropped. The tasks are: brief, board, ready to go below (`deduction_closed`), and the optional score task. The skip is already wired at Finish (`deduction_case.rb:874-875, 905-906`), so no new wiring is needed. The proof leaves the innocents alone | P3 |
| M4 | **Accepted, data-only.** The judge port is M, so the spike is dropped. `onEarn` moves from `_online` to `_where` for both mailboxes (server-written, never from an open room). E1 builds DL8's onEarn walk in wave 1, before D2. The self-grant loop is noted. Q2 is reworded to "port the judge later?" with the recommendation not for this release | P5, Q2 |
| M5 | **Accepted.** E0b traces the cause in wave 0. E2's feedback is opt-in by scenario key, or it fixes the scan that missed the item. The proof checks that m01 is unchanged | P7, §1 |
| M6 | **Accepted.** No sigil in person. Quayle gives a no-clue reason to look further (the reading glasses in the robing chest). Hargreaves's leaf copy is kept. DL8 is in the proof. `lodge_unused_rooms` becomes a default | §3 "Gated", §4 |
| M7 | **Accepted.** There is a signposting budget (§2). Cut: the seventh brief line, Siobhan's pointer (the handler's office tip carries it), the counter, s6's name (the controller's panel lists the enrolled readers instead, since `flagCue` is a boolean and takes no text), Wrona's reward preview, the "ten seconds" line, and Siobhan's guarded line | §2, P4, P7, P8 |
| M8 | **Accepted.** The finale packet sets `combat.punchKnockbackPx` 24 and `combat.holdWhileConfirm` true first, then the rings at 30 HP, with HP last. The hooks exist as text. Q4 adds a visible state from existing sprites and the name, with the hooks clear of the wake. The proof uses a human-like driver | P12, Q4 |
| M9 | **Accepted.** The table now has columns for `ded_l_foes.ink` (untouched until wave 4: P11 uses a hint), `scripts/scenario-schema.json` (E1, E2, index-only) and the tide sim with `EH_LODGE_PLAN.md`. F-093 is fixed in wave 0 by E0b, before P11 and P12. If it is too big, it becomes E1's first commit and P11's proof uses Finish | §1, P11, P12 |
| m1 | **Accepted.** The cite is corrected (`add_item_to_room!`). The rivals `lock_step_take_refused?` and swap-host are added, with swap-host checked first. The test runs under the flock with `RAILS_ENV=test` | P0 |
| m2 | **Accepted.** `show_scenario_brief` stays `on_resume`, and the call's last line points at the board | P1 |
| m3 | **Accepted.** `tamperText`, `strings.notesHow` (D1) and the hub status line (H1) are added | P1 |
| m4 | **Accepted.** `tool_bags` moves to the first lost-property pick-up from Gwen | P7 |
| m5 | **Moot.** s6 stays unnamed | P7 |
| m6 | **Answered: intended.** opus55 checks the pair reads as one beat | P9 |
| m7 | **Accepted.** Profiles are stored at verdict time, with a fallback to `t['matched']` for old saves | P10 |
| m8 | **Accepted.** The wording now promises only an empty post. A stage hint names the missed cultists, both if two (no hostile hook line) | P11 |
| m9 | **Accepted.** D1 checks the other `once: true` finale triggers against a reload | P12 |
| m10 | **Accepted.** The cool-off is `call.when` on `!lodge_desk_wary` with `unavailable: no_answer`, cleared on the next room entry. The guarded in-person line is cut | P4 |
| m11 | **Accepted.** D1 declares both globals in its first wave-1 commit. X1's proofs run after it | P4, §1 |
| m12 | **Accepted.** F-028 is H1's, in wave 1 only | P3, §1 |
| m13 | **Accepted.** The lighting choices go on the form as defaults. P14 waits for 2 GB free (1.1 GB today) | P14, §4 |
| m14 | **Accepted.** Sonnet plays and opus55 reviews. The B1 and M1 checks are added | §5 |
| m15 | **Accepted.** The aside is a defender reporting. It fires once, on the next room entry (never in the composer), and opus48 words it | P5 |
| m16 | **Accepted.** The hint names the missed reward, not Wrona's innocence | P8 |
| n1 | **Fixed.** `ded_l_handler.ink:121`, erb:393-400, and the header names rev 1's and R1's commits | header, P2, §0 |
| n2 | **Fixed.** `ded_l_secretary_line.ink` throughout | §1, P4 |
| Routing 1 | **Done.** B1 and M6 are decided in this plan by opus55. Sonnet wires them | P8, §3 |
| Routing 2 | **Done.** E0 is split: E0a (P0) and E0b (F-093, F-089 trace) | §1 |
| Routing 3 | **Done.** The sea-door hint and the drop feedback text come from opus55 as exact text | P7, P8 |

## Review round 2

Delta review of `missions/LODGE_FIX_PLAN.md` rev 2 (180d88094) against this file's B1 to M9 and the response table above. Read only: no game, no
server, no edit outside this file. Code read at `build/deduction` HEAD 0502159e3 (line numbers at that HEAD). The lodge validator ran clean at
baseline (`--no-graph --skip-ink`: 0 errors, 70 warnings). Engine claims were checked in code; the results are below.

**Counts:** 0 blockers, 1 major, 8 minor (N2, N3, n2, n3, n4, n6, n7, n8), 3 nits (n1, n5, n9).

**Verdict: REVISE to rev 3 (one major, a small ordering fix), then GO.** Every R1 finding is resolved in substance, and the three riskiest changes
(favourGrants, the tide numbers, the M3 skip) check out in code. The one major is an ordering bug in the wave table that makes wave 1's
"validator: 0 errors" proofs fail. Wave 0 can start now; wave 1 should not start until rev 3 settles N1.

### R1 findings: resolved or not

| R1 | Result | Evidence |
|---|---|---|
| **B1** | **Resolved.** Sound, with two spec gaps (N2, N3) | below |
| **M1** | **Resolved.** The arithmetic is right | below |
| **M2** | **Resolved.** Cites need one correction (n1); the Call-button hedge can be closed now | below |
| **M3** | **Resolved** | below |
| **M4** | **Resolved in the data.** Ordering problem with E1 (N1); lures are now decorative (n3) | below |
| **M5** | Resolved (opt-in key, cause traced first) | P7 |
| **M6** | Resolved. No `deduction` cell on any new item; DL8 stays in the proof | §3 "Gated" |
| **M7** | Resolved. Budget is workable and nobody is stranded | below |
| **M8** | **Resolved.** Order is right | below |
| **M9** | Resolved, one small gap (n2) | below |
| m1 to m16, n1, n2 | Resolved as the response table says; m6 and m9 get a wording nit (n4) | |

### B1: `favourGrants: "reward"`

- **The key is sound.** `do_deduction_favour!` earns cells in one place only (`deduction_case.rb:477, 497`: `cells` is every cell of the
  suspect, `earn_cells!(cells)`), and returns them in `facts` (:499). Gating that on the key leaves the rest (item removal :501, `reward` :502,
  `onBackfire` :503) as it is. The tips cannot decide anything: `lodge_gate_tip`, `lodge_menon_print_tip`, `lodge_oduya_laptop_tip`,
  `lodge_wrona_sea_door_tip` and `lodge_hargreaves_ward_tip` (erb:3623-3651) have no `deduction` block, so they are not cells, and the
  `grant_fact` branch only earns a cell (:599-603, `deduction_cell_ids.include?`). So no favour can decide a card.
- **DL8 stays 17 of 17.** I checked all 17 cells (rendered ERB). Every one has at least one non-favour route, so removing the implied favour
  route (`routes_of`, `validate_social/deduction.rb:163`) strands none. No cell is favour-only; E1's "list cells reached only by a favour"
  step should find none (a one-line pass result, not a work item).
- **Gate.** With `unlockFact` gone the server gate is `npc_encountered?` (`deduction_case.rb:509-514`; `game.rb:7739`, `encounteredNPCs`).
  The "one chat first" is ink-only, as the plan says. The item check (:491-494) and the cloakroom key (Gwen's keys, only while the circle is
  unwarned) remain the real friction, so favours are not free.
- **Gaps in E1's scope (N2, N3 below).**

### M1: the tide

- **Engine.** `driftOf` = `min(floor(perMinute * minutes), until - start)` (`doom-model.js:25-35`); the cap is 12 levels whatever has been added.
  At 0.5 the cap is reached at 24 counted minutes instead of 48.
- **Readout.** JS `toFixed(1)` of `level * 0.05` gives 23 -> 1.2, 25 -> 1.3, 27 -> 1.4, 29 -> 1.5, 31 -> 1.6, 33 -> 1.7, 35 -> 1.8 (run in
  Node 22). So the bar starts at 1.2 and moves a tenth every two levels, which is every four unpaused minutes. In a case with 15 unpaused
  minutes it moves three times (1.2 to 1.5); "about four" in the plan is a little generous. It stalls at 1.8 after about 24 unpaused minutes. Nit.
- **The ten rows.** I recomputed each: Careful 40 min (10 -> 12), Fast 20 (5 -> 10), One mistake among right 45 (11 -> 12), the only call at
  minute 3 (50 -> 51), Owner-facing 40 (10 -> 12), Recovering 30 (7 -> 12), Unnamed cultist 20 (5 -> 10), Two mistakes at once 2 min (0 -> 1),
  Hasty 10 (2 -> 5), A vouch and a wrong call 30 (7 -> 12). All as the plan lists. The 60-minute rows are already at the cap and unchanged.
- **Crossed marks and tiers do not change.** No row without a wrong call can pass 35 (drift is capped at 12 over 23). Every row that crosses
  `stirs` (50) or `robes` (77) crosses it at the call, with the drift only adding to a level that is already over the mark: a wrong call lands
  at 50 + drift at least. No row sits close under a mark that the extra drift would push over: the nearest is "Two mistakes at once", whose 77
  is at the mark already, and "Fast" at 35 (cap) against 50. The `rite` mark (100) is unchanged. I agree with the plan that the L6 sim's
  crossed lists and tiers hold; D1 pastes the counts as the proof.
- **The board test.** :558 compares `feet(level)` with `readout(doom.display, level, 100)`; at `decimals: 0` that is the whole-foot rounding of
  the same level (30 -> "2", since 1.5 rounds up), so comparing at decimals 0 as the plan says is right. :562 becomes `'1.2 ft'`.
  The board says "2 ft" where the HUD says "1.8 ft": a small mismatch a player may notice, nit n5.

### M2: the ring with no voice

- **Server.** `games_controller.rb:783-784` does refuse an NPC with no voice ("No voice configured"). But the client never asks: a voiceless
  contact is not voiced at all, because `phoneLineVoice` returns null at `phone-call-voice.js:122` (`speakerId === contact.id && !contact.voice`)
  before any request. So keyed and keyless servers behave alike: the call screen shows each line as text, no TTS request, no clip, nothing
  orphaned. The plan's conclusion holds, with the more exact cite (n1). `phone-chat-minigame.js:1237-1238` returns on that null, so the call is
  not held up waiting on a clip. The ringer sets `voiced: true` on every ringer call (`phone-ringer-dom.js:459`), which makes no difference
  without a voice.
- **The Call-button question is answered: the button shows for a contact with no voice.** `callButtonFor` (`phone-ringer-dom.js:692-707`) checks
  only the `call` entry and its `when`, never `voice`. `unavailable: "no_answer"` and `when` are supported (`phone-ring-config.js:12, 155-165`).
  So P4's hedge ("if D2 finds the Call button does not show ... the desk line stays a text thread") is not needed; D2 can drop it. The
  validator warning for "ring or call and no voice" (README:2439) is one warning per such contact: two now (handler, Siobhan), both to be
  recorded as accepted until L9. P1's proof says "exactly one new warning"; the desk line adds a second in wave 2 (n6).
- `timedConversation` + `ring` + `skipIfGlobal` + `waitForEvent: game_loaded` are all supported (README:2237, 2177; `npc-manager.js:438`).

### M3: the four tasks and the skip

- **The skip is wired.** `run_deduction_finish_tasks!` sets `skip = id == plan[:solved] && !deduction_case_won?` (`deduction_case.rb:874-875`)
  and calls `skip_task!(id, trusted: true)`; `deduction_finish_body` returns `skippedTasks: [solved]` (:905-906); the client reads it
  (`deduction-runtime.js:950-952` per the plan). `skip_task!` then runs `check_aim_completion` (`game.rb:6074`).
- **The aim still completes.** `check_aim_completion` (`game.rb:7803-7825`) ignores optional tasks when the aim has a required one, and counts
  `skipped` as settled. With `lodge_case_solved` optional and three required tasks, the aim completes when tasks 1 to 3 are done, whether the
  case is won (completed) or lost (skipped). `lodge_members_night` is not a conclusion aim, so the gate ordering at :865-870 does not apply.
  The schema allows `optional` on a task (scenario-schema.json:5258).
- **Unspecified (minor, n7).** The plan does not say how tasks 2 and 3 are completed. Task 3 is simplest as a `complete_task` in `onClose`
  (a server-completed task, listed by `deduction_task_ids_in`), task 2 as a `complete_task` in a trigger on the board's first open. D1 should
  pick and say which; both are routine.

### M4: mailboxes from the `_where` facts

- **No `_where` that opens a mailbox is reachable from an open room.** `lodge_menon_where`: `t_lodge_02` (the door log, `lodge_door_log_done`, in
  `lodge_office`, an RFID room) and `t_lodge_17` (`lodge_item_17`, in the AV laptop in `lodge_hall`, password `Brinesong`, locked).
  `lodge_oduya_where`: `t_lodge_03` (the same door log) and `t_lodge_08` (`lodge_item_08` in Oduya's phone in `lodge_bar`, PIN `0906`, locked).
  Nothing else grants either: no ink tag, item reveal or OSINT (grep of the ERB and inks). The other three `_where` facts have NPC routes
  (barman, steward) and open nothing, so they are untouched.
- **`onEarn` is server-side**, so `acct_lodge_*` stay server-written; moving them is safe. A tamper fade of `lodge_oduya_where` (erb:3960) does
  not undo an account already unlocked. The Menon mailbox message that grants `lodge_menon_online` (erb:4265) is a plain grant after the move.
- **F-031's new Brinesong route (the set list at the AV desk) is fine:** it opens the laptop, a locked container, so Menon's `where` is still
  not reachable from an open room by the validator's reading, and Menon is innocent. Keep it out of any route that is not the laptop.
- **Ordering bug: N1 (major).**
- **Lures are now decorative (n3).** The landing globals `lodge_*_landed` are read by nothing, and now the mailbox does not depend on them
  either. The plan's answer (toast, defender aside, MFA line) is honest but thin for a game about phishing. See the nit.

### M7: the signposting budget

- The five rules hold up. I checked each for stranding:
  - **Desk line.** A refusal ends the call and the cool-off clears on the next room entry, so the player is delayed, not locked out. The print
    dust route stays as the second approach (and the key safe has four digits and no cap). The board is in the foyer, the first room, and the
    handler's office tip names it. A player who never reads that tip can still find a board by the door. Not stranded.
  - **Bag lever.** Moving `tool_bags` from the first suitcase interaction (`t_lodge_taught_bags`, erb:5615-5627) to Gwen's first lost-property
    pick-up is right in substance: Gwen is the foyer steward (not an optional room) and her items are the lever, so nobody reaches a bag window
    without the teaching. One cheap safety: keep the suitcase trigger as the fallback ("whichever first", `once`), so a route that finds a
    suitcase without Gwen still gets the tip. Minor (n8).
  - **Door log.** The panel line listing enrolled readers is a clue from the place. No stranding: the log stays readable.
  - **Window.** Dwell 10 s, no number said. Fine.
- Cuts are real: no counter, no reward preview, no Siobhan pointer. The brief stays at six lines. Good.

### M8: the finale order

- `combat.punchKnockbackPx` (0 to 62) and `combat.holdWhileConfirm` exist and are opt-in: `scenario-schema.json:579-587`; `knockback.js:156-168`
  (`punchKnockbackFor`), `player-combat.js:838`, `npc-attack-guard.js:56-64`. The lodge has no top-level `combat` key today, so there is no
  duplicate-key clash. The order (tuning, then shape, then HP) is right. Resolved.
- The hooks' sprite variant is the one open design point; the plan already allows "observation text only" if no sprite fits. Fine.

### M9: the writer table

- Columns now cover `ded_l_foes.ink` (nobody until wave 4), the shared schema, and the tide sim with `EH_LODGE_PLAN.md`. I walked every packet's
  Files line against the table; each file has one writer per wave, with three small gaps: n2 (README and `lib/`), and E0a and E0b both sit in
  the engine cell in wave 0 (n9). F-093 is a wave-0 fix as asked.

### New findings

**N1. MAJOR. E1's DL8 walk lands in wave 1 and D2's data fix in wave 2, so the lodge fails the validator in between.**
P5 says E1 teaches DL8 to follow `onEarn` to `unlockedBy` "(wave 1, so D2 can use it)", and P5's own proof says that **before** D2's change DL8
reports Oduya decidable from the opening rooms. That is an error, not a warning (`deduction.rb` DL8: `issues << err`). Every wave-1 packet's
proof is "validator `--no-graph`: 0 errors" (P1, P2, P3, P4, P9, P11, P12 and the static checks in the brief), and wave 2 does not start until
wave 1 has committed. So after E1 commits, D1, H1, S1 and X1 cannot get a clean validator, and the train check goes red. The baseline is clean
(0 errors today), so this is caused by the plan's ordering alone. **Fix (pick one):** (a) D1 moves the two `onEarn` rows (a four-line edit)
in wave 1 as its first commit, in-wave order "E1's walk, then D1's move", and D2 keeps only the toasts and aside; or (b) E1 ships the walk
behind a flag the lodge sets in wave 2, or as a warning until D2's commit lands; or (c) E1's wave-1 commit is held until D2's data is ready.
(a) is the least work and removes the interim failure. P5's proof then runs in wave 1.

**N2. Minor. E1's P8 scope lists the wrong places and omits the ones that fail.** The plan says "DeductionRoutes and DL8 stop counting a
`reward` favour". `lib/break_escape/deduction_routes.rb` only infers a favour's room (:195-215); it counts no routes. The real change sites are
`scripts/validate_social/deduction.rb`: the implied favour route in `routes_of` (:163), `route_opens?` (:2238), DL30's `favours.key?` escape
(:964), the `via: favour` routes that fixtures use (`validator-social-deduction.test.mjs:1252`, which should become an error under `reward`),
and DL14's `unlockFact` check (:1179), which is an **error** when `unlockFact` is absent, so D2's data change fails validation unless E1
relaxes it for `reward` in wave 1. Also `lib/` is not in the writer table's engine cell; add it. Name these in E1's brief.

**N3. Minor. Backfire shows the favour giver's guilt to a forging client, and now with one chat.** The plan records this (best effort). One
addition: with the gate at "met", a tampering client no longer needs any chain to ask for a guilty member's favour and read `onBackfire` back.
It is the same exposure the plan already accepts. No change needed beyond the note, but say it in §5.3's text so the owner sees it.

**n1 (nit).** M2's cite should say that the client never asks for a voiceless contact's line (`phone-call-voice.js:122`), and that
`games_controller.rb:783-784` is the backstop. The conclusion is unchanged.

**n2 (minor).** The writer table has no `README_scenario_design.md` column. P8's E1 edits the favour lines there (index-only, like the schema).
Add it to the shared-files paragraph's table (E1 wave 1; E2 if the drop key lands).

**n3 (minor, design).** Landed lures have no mechanical effect. For a phishing game, "I phished him and got only a toast" is the weakest beat in
the lodge. Q2 already offers the engine port; also consider a cheap data-only consequence that decides nothing, e.g. the landing sets a
global that unlocks a non-cell intel fact (a line of what the target saw) on the capture log. Owner's choice; not a gate.

**n4 (minor, wording).** P9 says to key the "gaps in the circle" hint on `deduction_missed`. Read literally ("on the missed count") that
could mean `>= 1`. The intended condition is `deduction_missed === 0` (no cultist missed, so the circle has gaps), the same as the credit's
`eh_lodge_missed === 0` twin. Say so in D1's brief, to avoid inverting the hint.

**n5 (nit).** HUD "1.8 ft" against the board's "2 ft": a player who compares will see the board round. Fine for a gauge; consider "about 2 ft"
on the board. Not needed to build.

**n6 (minor).** P1's proof ("exactly one new phone-call warning") is right for wave 1; Siobhan's call in wave 2 adds a second, same
reason. Say "one per voiceless call contact, recorded as accepted until L9" in P4's proof too.

**n7 (minor).** Say how tasks 2 and 3 complete (N: M3 above).

**n8 (minor).** Keep `t_lodge_taught_bags` as a fallback when `lodge_taught_bags` is still false at the first suitcase interaction.

**n9 (nit).** Wave 0's engine cell holds E0a and E0b. State disjoint files (E0a: `game.rb`, `games_controller.rb` and its test; E0b: the
debrief JS and its test) so the "one writer per file" rule holds; if E0b touches `games_controller.rb`, E0a goes first.

### Is it buildable wave by wave, and still fun?

- **Wave 0:** yes, now.
- **Wave 1:** yes after N1 (and N2 so E1's brief is complete). With N1 fixed, D1, H1, S1 and X1 each have a clean validator and a disjoint
  file set. The in-wave orders (D1's P1 commit first; X1 after D1's globals) are stated and workable.
- **Wave 2:** yes. D2 depends on E1's key and on P0's fix for the live proofs. E2 waits for E0b's trace, as written.
- **Waves 3 and 4:** unchanged from rev 1; the 2 GB free-space condition is stated.
- **Fun.** Better than rev 1 on every count the player feels: a call that rings at the start, a bar that visibly moves, a favour that is a
  tool and a temptation rather than a shortcut (and the cost of helping a cultist still lands at the finale), a count moment the player makes
  themselves, no counter task, and a finale that gets knockback and the confirm hold before any extra HP. The remaining fun risk is n3 (the
  phishing lures pay off only with toasts), and a bar that stalls at 1.8 ft after about 24 unpaused minutes (the brief says "slowly on its
  own", so the stall is honest). Neither is a gate.

### Verdict

**REVISE to rev 3: 0 blockers, 1 major (N1), minors that touch the build (N2, n4, n7), the rest small.** Rev 3 needs N1's ordering fix and the
E1 scope in N2; the others can go in as one-line edits. No other R1 finding needs rework. Once N1 is fixed, **GO** for waves 0 to 2 without
another full review round; a quick delta check of the N1 and N2 edits is enough.

## Response to R2

Answered in `LODGE_FIX_PLAN.md` rev 3.

| Finding | Response | Where |
|---|---|---|
| N1 (major) | Taken, option (a): D1 moves the two `onEarn` rows in wave 1, in the commit straight after E1's DL8 walk; D2 keeps only the toasts and aside. E1 proves the walk on an export of the pre-move erb | P5, §1 table and in-wave order, §6 |
| N2 | Taken: E1's scope is `routes_of` (:163), `route_opens?` (:2238), DL30 (:964), DL14 (:1179, relaxed for `reward` with no `unlockFact`) and the `via: favour` fixture; `lib/` and `README_scenario_design.md` added to the writer table | P8, §1 table |
| N3 | Taken: stated in P8's security note and §5.3 text (D2) | P8 |
| n1 | Taken: cite is `phone-call-voice.js:122`, server refusal is the backstop | P1 |
| n2 | Taken: README column in the writer table (E1 wave 1, E2 if a key) | §1 |
| n3 | Taken: toasts plus a data-only line from the phished member, deciding nothing; Q2 noted for the engine route | P5, Q2 |
| n4 | Taken: hint and credit read `deduction_missed === 0` / `eh_lodge_missed === 0` | P9 |
| n5 | Taken: the board shows one decimal too (fallback "about 2 ft" if the layout cannot) | P1 |
| n6 | Taken: one warning per voiceless call contact, accepted until L9, in P1 and P4 proofs | P1, P4 |
| n7 | Taken: task 2 by `complete_task` in a board-open trigger, task 3 by `complete_task` in `onClose` | P3 |
| n8 | Taken: suitcase trigger stays as the fallback | P7 |
| n9 | Taken: E0a owns `game.rb`, `games_controller.rb` and its test; E0b the debrief JS and its test; E0a first if they clash | §1, P0 |
| Tide wording, Call-button hedge, favour-only cells | Folded in: three moves (1.2 to 1.5) in 15 unpaused minutes and a stall at 1.8; hedge dropped; "0 favour-only cells" is a result line | P1, P4, P8 |

## Review round 3 (check)

Delta check of `LODGE_FIX_PLAN.md` rev 3 (2825ea4a0) against "Review round 2" and "Response to R2". Read only: no game, no server, no edit outside
this file. Code read at `build/deduction` HEAD 2825ea4a0. I did not run the validator on a moved-rows export: `/data` has 1.1 GB free, under the
brief's 2 GB floor for exports, so the interim-state claim below is argued from the plan's own text and the code, not run.

**Verdict: GO for waves 0 to 2, with one ordering fix to make before wave 1 starts (F1 below, a two-line wording change). Wave 0 can start now.**

### N1: not fully resolved (F1)

Rev 3 takes option (a) but keeps the order "E1's DL8 walk, then D1's `onEarn` move" (P5 :272, :293-295; §1 in-wave order). That order still leaves
a window with a red lodge. P5's own proof says the walk makes DL8 an error on the pre-move data (Oduya decidable from the opening rooms), and E1
"proves the walk fails the pre-move data". So the moment E1's walk commit lands, `--no-graph` on the lodge reports an error until D1's commit
lands. "Straight after" cannot be guaranteed anyway: E1 and D1 are parallel agents in one wave, and H1, S1 and X1 run their "0 errors" proofs
meanwhile. The §1 claim "so no commit leaves the lodge failing the validator" is therefore false as written.

**F1 (fix).** Reverse it: **D1's `onEarn` move commits first, E1's walk second.** Before the walk, DL8 ignores `onEarn` (that is why F-002 hid), so
the four-line move cannot raise a DL8 error; after it, the walk lands on data that already passes, and every commit is at 0 errors. E1 still
proves the walk against the pre-move export (finds F-002) and then against the moved tree (0 guilty from the opening rooms). Edit three places:
P5 :272 ("right after E1's DL8 walk commits"), P5 :293-295, and §1's in-wave order sentence (and the Response to R2 N1 row). D1 should run
the validator `--no-graph --skip-ink` after the move to confirm 0 errors with the old DL8 (the one thing I could not run); if some other check
objects to the moved rows, the fallback is one combined commit of both, by one writer.

### N2: sites are right

At HEAD the cited lines match: `routes_of` implied favour route (`validate_social/deduction.rb:163`), `route_opens?` favour branch (:2238),
DL30's `favours.key?` escape (:964), DL14's `unlockFact` check (:1179, errors on a missing fact since `d.cells[nil]` is nil, so the relaxation
for `reward` is needed), and the fixture `via: 'favour'` route (`validator-social-deduction.test.mjs:1252`, test X8). `deduction_routes.rb`
:195-215 only infers a favour's room, as the plan now says. `lib/` and the README column are in the §1 table. No issue.

### Minors and nits: all folded in

N3 (P8 security note, D2 states it in §5.3), n1 (cite `phone-call-voice.js:122`, backstop named), n2 (README column, E1 wave 1, E2 if a key), n3
(landing-global-gated line from the phished member, decides nothing, Q2 noted), n4 (`deduction_missed === 0` and `eh_lodge_missed === 0`, with "not
`>= 1`"), n5 (board `decimals: 1`, "about 2 ft" fallback), n6 (one warning per voiceless call contact, accepted until L9, P1 and P4 proofs), n7
(task 2 `complete_task` on board first open, task 3 in `onClose`), n8 (suitcase trigger kept as `once` fallback while `lodge_taught_bags` is
false), n9 (E0a and E0b disjoint, E0a first on a clash), tide wording (three moves, 1.2 to 1.5, stall at 1.8), Call-button hedge dropped,
"0 favour-only cells" as a result line. All present and consistent with each other.

### Nothing new broken

Checked: P8's data change (D2, wave 2) needs E1's `reward` key and DL14 relaxation, both wave 1, so D2 validates clean. The `onEarn` rows
(erb:4017-4019) are the four lines the plan says. Wave tables still give one writer per file per wave. The only defect found is F1.
