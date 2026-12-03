# Eldritch Hacker lodge plan rev 7: review R1 (new loop, fresh and adversarial)

Reviewer: Opus 5.5, read-only. Plan: `missions/EH_LODGE_PLAN.md` at a7f50e486 (1641 lines). Code read in
`/data/be-deduction` on 2026-12-03 at HEAD 277a3c7d3. `deduction_case.rb` carries other sessions' unstaged
edits, so its line numbers here come from `git show HEAD:` (written `dc:` below). The plan's citations into
that file are 10 to 35 lines out of date (m1).

Inputs:
- the owner's answers (`missions/EH_LODGE_OWNER_ANSWERS_2026-12-02.md`);
- SIGNOFF S1 to S20;
- `DOOM_BAR_DESIGN.md` (7f8e0e192) and its review, `reviews/DOOM_R1.md`;
- Q11;
- the closed loop `missions/reviews/EH_LODGE_R1.md`.

**Verdict: revise.** No blocker and six majors. Most owner answers are followed faithfully, and the DL8
recount is right. Three parts do not work as written:
- the tide numbers;
- the gossip ring;
- the keylogger targets.

Two more are under-specified: the influence gate on gossip, and what the case's close does to the tide.

## Claims checked and confirmed

- **DL8, recounted.**
  - **The opening facts.** There are 11:
    - Quayle: tattoo, own_name;
    - Menon: DeepOne;
    - Oduya: DeepOne;
    - Wrona: tattoo, flask, terrace, not_on_forum;
    - Hargreaves: vestry, leaf, own_name.

    Add the 6 closed cells and that makes 17.
  - **What they decide under the engine's own rules** (`social-deduction.js:137-176`: pigeonhole and count
    per clue, and each suspect's cell totals from the skeleton):
    - Wrona is clear: Tidemarked needs `at_vestry`, and he has no hidden `where` cell.
    - Hargreaves is clear: she has no hidden `have` cell.
    - Quayle, Menon and Oduya stay open. One sigil remains against 2 hidden `have` cells elsewhere; one
      `at_vestry` remains against 2 hidden `where` cells.

    That is 2 decided, 0 guilty and 3 open, so DL8 passes.
  - **The single-place table holds** under the same rules: office 4 (Menon open: one sigil against
    Quayle's 1 hidden cell), vestry 3, handbag 3, cloakroom 3.
- **Routes.**
  - Every cell has two or more routes. The one exception is Quayle's sigil (two containers, plus her
    favour), and the plan says so.
  - Every cell has a route without the lockpick. The sigil can be reached through the vestry with a lifted
    print. Menon's keys can be reached through the AV laptop, opened by Oduya's favour or a keylogger capture.
- **The dispenser facts are right:**
  - `dispensers.rb:41-55` (items and magnets), `:65` (5 copies), `:70-71` (`ROLE_FIELDS`), `:190-199`
    (`held?`);
  - `dispensers.js:37` and `:71`;
  - `item-drop.js:492-505` (a dropped copy is not takeable and gets a fresh id each drop).
- **The outcome globals.**
  - `deduction_solved` means "no wrong or missed outcome" (`dc:739`).
  - The close stores `clear/none` for anyone unnamed (`dc:421`), so an unnamed cultist counts as
    `missed_guilty`.
  - The §10.2 manifestation rows are well formed, and exactly one matches any state.
- **EP1 works on the server.**
  - `/verdict` accepts `kind: "ko"` whenever attacks are on, with no knockout check (`dc:651`).
  - A later `onKO` then gets "verdict already given" (`dc:649`), so the plan's "no second verdict" holds.
  - `gameConfirm` makes cancel the safe button and the one Esc picks (`notifications.js:1212-1260`).
- **Other engine claims hold:**
  - `ops_log_terminal` honours `flagCue` (`ops-log-minigame.js:69-71`);
  - `finishGoesOnLine` is drawn by `finishLineOf` (`deduction-model.js:443-448`);
  - `verdict_close` and `confirm_action` are real actions (`apply-actions.js:636`, `:703`).
- **These answers are reflected where §0.1 says they are:** d1, d2, d12, d15, d19, d22, d23, ap3, q11,
  headshots, go_back and eh_credits.

## Findings

### Major

**M1. The tide arithmetic is wrong, and "three wrong calls reach 100" is false.** (§10.1 "What that gives",
§13.3 to §13.5, §16, L-Q2.)

*The cap.* The committed design caps drift against the **combined** level (`DOOM_BAR_DESIGN.md:404`:
"capped so start + added + drift <= until"). The plan instead reads `until: 35` as a cap on drift alone.
That reading is DOOM_R1 M1's proposed fix (`reviews/DOOM_R1.md:46-52`, `:132-135`), which has not landed.

*What fails, under either cap:*
- **A guesser who names all five as cultists ends at 99**, not 100: 20 + 75 + 4. Drift adds nothing under
  the combined cap, and nothing in the first 4 minutes under the drift-only cap. So `rite` never fires, and
  the finale tier is "rises", not "stands".
- **One wrong call does not reach the robes (70).** One wrong call leaves four right calls (+8), so the
  level is 20 + 25 + 8 + drift: 53 to 68. That reaches `stirs` only.
- **The recovering route (§13.3) does not stay "just under 50".** It reaches 49 + drift, plus the Finish
  additions of M2: about 53 to 68, so `stirs` fires.
- **The drift cap never binds.** At 0.25 a minute, a 30 to 45 minute mission adds only 7 to 11.

*Simulations* (start 20, drift counted from the briefing; DC = the combined cap, as committed; DO = the
drift-only cap, DOOM_R1 M1):

| Run | Calls | DC end | DO end | Plan says |
|---|---|---|---|---|
| Careful, 40 min (§13.4) | 5 right | 35 | 39 | 45, no mark ✓ |
| Careful, 60 min, Kwame pressed | 5 right, plus `word_out` | 35 | **50: crosses `stirs`** | under 50 ✗ (edge) |
| Hasty, 10 min (§13.5) | 2 wrong, 1 right, then close with Oduya and Hargreaves unnamed | 72, **94 after Finish** | 74, **96 after Finish** (at 24 min: **100, `rite` crossed during Finish**) | 72 ✗ (misses Finish's +22, see M2) |
| Guesser, 3 min | 3 wrong, 2 right | **99** | **99** | 100 ✗ |

*Smallest fix.* Raise `wrong_call` to **27**. Then:
- three wrong calls reach 101 with no right call and no drift, under either cap;
- two wrong calls reach 74 or more (`robes`);
- one wrong call reaches 55 or more (`stirs`).

With that:
- correct the text to "one wrong call: the circle stirs; two: the robes; three: the rite";
- set `word_out` to 3, so a careful 60-minute run with Kwame pressed stops at 48;
- say which cap the lodge assumes, and make L6 wait on DOOM_R1 M1's outcome;
- make the L6 simulator assert the four rows above.

**M2. The close itself moves the tide, and the plan does not count it.** (§10.1, §10.2, §13.5.)

*What the engine does at the close:*
- Every unnamed suspect gets a `clear/none` verdict (`dc:421`).
- That verdict's token never ran. So at Finish, `deduction_finish_plan` runs the suspect's **whole**
  outcome list, at every timing (`dc:802-810`; `all_timings` is `!deduction_ran?` of the verdict token).
- All of it runs **before** `onClose` (`dc:532`, `:546`).

*What that means for the lodge:*
- **Each unnamed cultist runs `onMissedGuilty`:** `vouched` +20, and the toast "Whoever you just spoke for
  went straight to the vestry". That line is false here: the player spoke for nobody.
- **Each unnamed innocent runs `onRightClear`:** +2.
- **The tide can cross `rite` during Finish.** A threshold runs its effects when it is crossed (DOOM
  §3.4), so its `confirm_action` ("Go down now? … stands in the circle") would appear after the case has
  already closed.

*Fix.*
- Decide on purpose that an unnamed cultist counts as one who "stands in the circle" (+20). This fits the
  brief, and is recommended.
- Add `condition: "globalVars.deduction_closed !== true"` to the `vouched` hint and to the `rite`
  threshold's `confirm_action`.
- Add these Finish rises to every figure in §10.1 and §13.
- Have the L6 simulator cover a close with unnamed suspects.

**M3. The gossip ring lines up with guilt.** (§5.1 "Gossip", §2.2, L-Q7.)

*The pattern:*
- Three suspects' gossip grants a **marked** clue (a "cult sign"): Hargreaves on Quayle's tattoo, Wrona on
  Menon's DeepOne, Menon on Oduya's DeepOne. All three speakers are innocent.
- The other two grant an **unmarked** clue: Quayle on Hargreaves's leaf, Oduya on Wrona's flask. Both
  speakers are the cultists.

So whether a suspect's gossip names a cult sign matches their guilt 5 times out of 5. The plan's in-world
reason ("the gossip they choose is harmless to the circle") builds that tell into the design. It breaks
§2.2's rule that no structural difference may line up with guilt.

*Fix.*
- Redraw the ring so that both marked/unmarked and the target's guilt mix across the speakers' guilt. One
  ring that does: Quayle → Wrona's tattoo ✦, Wrona → Menon's DeepOne ✦, Menon → Hargreaves's leaf,
  Hargreaves → Oduya's DeepOne ✦, Oduya → Quayle's tattoo ✦.
- Every grant in that ring is still an opening fact, so condition 7 and the 11-fact set do not change.
- Wrona's flask goes back to its two container routes, which is enough.
- Drop the "harmless to the circle" sentence.

**M4. The keylogger targets break condition 8 and the engine's click order.** (§6.4 keylogger row, §6.2,
P3.)

*How the plant works.* The plant is a `triggerOnInteract` on the **target object**, gated by `requiresItem`
and `requiresItemCondition` (`interactions.js:1110-1196`; the lab's `staff_pc`,
`lab_physical_pentest/scenario.json.erb:2284-2327`).

*Why the plan's targets fail:*
- That branch always `return`s before the generic lock and contents flow is reached
  (`interactions.js:1957-1971`). DL26 says the same (`triggers.rb:300-308`).
- The AV laptop and Siobhan's PC are both password-locked devices with their clues in `contents`. Put a
  plant trigger on them and their lock and contents can **never be reached**.
- §5.3 condition 8 forbids a `triggerOnInteract` on them anyway.
- The lab never puts both on one object. Its target PC is `locked: false`, and the captured password is
  used at a *different* PC (`:2314-2316`).

So P3 asks the wrong question.

*Fix.*
- Make each plant target its own unlocked object: Menon's AV-desk keyboard or dock, and Siobhan's keyboard.
  Give it:
  - `workstation: true` and `owner`;
  - the `requiresItem` gate;
  - a screen-lock habit (`lockChance` 1), so that `workstation_owner_returned` carries `wasLocked: true`
    (`workstation-state.js:598-614`).
- The laptop and the PC stay plain locked devices. The player types the captured password into their own
  lock.
- Reword P3 as one chain: plant on the dock → the owner leaves and the screen locks → the owner returns and
  the password is captured → the captured password opens the separate locked laptop.
- Menon has no `work` need (§6.1 table), so "his `work` returns" should read "his `npc_returned_post`".

**M5. Nothing raises influence, so the gossip gate never opens.** (§2.2 "Ink beats", §5.1 "Gossip".)

*The gap:*
- Gossip opens "once influence is at 55, from the shared start of 50".
- Every small-talk topic is "free, none grants", and nothing else in the plan raises influence.
- So as written, no gossip topic can open, and the d16 feature ("speaking to an NPC can reveal clues about
  other NPCs") is unreachable.
- Being caught snooping (−15, down to 35) would also shut that suspect's gossip for good. That is a lasting
  punishment for a fumbled approach, against d21b.

*Fix.*
- Either give +5 for the first small-talk topic, the same for all five, or gate gossip on "has asked one
  small-talk topic and is not wary" instead of on a number.
- Say whether a wary suspect still gossips. Recommended: yes, to match "a wary suspect still shows".

**M6. The raffle card is not the same carry for every member, and its captures are not dependable.** (§6.4
QR row, §2.2 "the same for all", §6.1 play checks.)

*The problems:*
- **Menon.** The drum is in the hall, which is his post room. His raffle carry crosses **no** door and
  leaves his post empty for about 10 s. Everyone else's crosses one door and takes about 28 s.
- **Siobhan.** Her post is the office, so her raffle carry crosses **two** doors.
- **Sharing.** The five shared cards go to whichever member of a pair room is nearest (`_carryCandidate`,
  `npc-needs.js:3477-3495`), including members already captured. Nothing stops the cards running out before
  all five members are captured, so the "five QR routes" are not dependable.
- **No proofs.** The QR captures have no `captureProof`, so the server will not serve the portal password.
  The lab gives one proof per account (`:1888-1892`).

*Fix.*
- Either move the drum to the **foyer**, by Gwen's desk, and measure the band per member: Menon's carry is
  then one door, and the library and bar carries are two doors, as Siobhan's already is.
- Or keep the drum in the hall and list Menon's short raffle window under "allowed differences": it is not
  aligned with guilt, but the plan must say so.
- Add one `captureProof` per member: either `{ "accepted": "lodge_raffle_drum", "by": "<id>" }` or the
  lab's QR form.
- Say that the cards are a bonus route, not a guaranteed one per member.

### Minor

- **m1. Out-of-date `deduction_case.rb` line numbers.**
  - At HEAD:
    - verdicts are at `dc:356-391` (`wrongCount` at `:380`, the globals at `:383-384`);
    - finish is at `:521-556`;
    - `run_deduction_actions!` is at `:558`;
    - escalation is at `:709-722`;
    - disclosure is at `:733-743`;
    - `deduction_finish_ends?` is at `:761-774`.
  - The plan cites `:349`, `:490-521`, `:527-550`, `:652`, `:702-712` and `:725-733`.
  - Fix: re-cite.
- **m2. The vestry panel cannot share the `door_controller` source.**
  - Ops-log rows are stored per source id (`ops_log.rb:371-377`), so two terminals on `door_controller`
    show the same rows.
  - The vestry panel would then also show the office's hall rows: Menon's and Oduya's `where`, visible but
    not granted.
  - Fix: give the panel its own source, `vestry_reader`, with the schema's `where` filter
    (`scenario-schema.json:369` onward). It is still an ops-log, so q11 holds.
- **m3. Gaps in EP1's spec** (§8.1, G20). The packet should say:
  - what happens when one punch would hit two unnamed suspects (the bar pair stand together): one confirm
    per target, or hold the whole swing;
  - how a synchronous punch (`player-combat.js:452-466`) waits on an asynchronous confirm: cancel the
    swing, then land a fresh hit on "Fight";
  - that the fight does not start if `/verdict` refuses or the player is offline;
  - that the hook goes before `setNPCHostile` (`:455`);
  - which runtime call combat uses to ask "an unnamed suspect, with the case open?".
- **m4. EP3 is not sized.**
  - The engine has no area attack today: a hostile has only the four `HOSTILE_STAT_KEYS`
    (`npc-hostile.js:44`).
  - The packet needs:
    - the files it owns (`npc-combat.js`, `npc-hostile.js`);
    - the data keys: radius, wind-up in ms, cooldown, damage, the tell's sprite;
    - how the ward blocks a hit: the hostile's data names the global to read (`eh_player_warded`);
    - the numbers for each tier (waking, risen, stands);
    - a validator rule and tests.
  - The stand-in covers the end-game slice, so this is not urgent.
- **m5. The HUD and the brass board show different depths.**
  - With `scale 0.05, decimals 0`, the HUD shows 2 ft from about level 30, 3 ft from 50 and 4 ft from 70.
  - The board says 1 ft until 40, 2 ft from 40, 3 ft from 60 and 4 ft from 80.
  - Fix: set the board's bands to match the HUD's rounding, or use `display.format: "band"` with the
    board's words.
- **m6. Ink has no way to count "holds 9 cells"** (§8.2).
  - No runtime global counts the cells held, so the handler ink would have to add up 17 `se_intel_*`
    globals.
  - Fix: say so, or drop the 9-cell condition. One call, or the `rite` threshold, is enough to rule out an
    early close.
- **m7. `lose_ally` also fires on `report` and `act`.**
  - The outcome lists cannot tell verdict kinds apart (G11), so reporting a member to the handler also
    loses their show-me and favour.
  - §10.1's row says only "Accusing or fighting".
  - Fix: accept it and say so, or move `lose_ally` into the accuse knot's ink.
- **m8. The `briefText` says "Start a fight with anyone".** Make it "with any member": witnesses are
  `koImmune` and are not suspects.
- **m9. The debrief's wording for a fight.**
  - A `ko` verdict recorded at the first punch may never reach a knockout.
  - The debrief needs its own "named by starting a fight" line (a new strings key), not the knockout
    wording.
- **m10. "A talker can fill every opening cell" is overstated** (§6.4). The two `own_name` cells and
  `not_on_forum` come only from OSINT, records or the QR capture.
- **m11. The solved case never fights** (§10.2, n13).
  - The owner chose d6 (a), "a short fight whose size depends on the calls", and d20 (a), "new art and a new
    area attack".
  - In rev 7 the best player never meets the dread wave, and the ward and lamp rewards do nothing.
  - Suggestion: one short fight. A single telegraphed wave at the dim tier's low HP, then the gate. This is
    an owner question (below).
- **m12. Routing** (§19).
  - **L8.** "Opus picks between alternatives" goes against AGENTS.md: visual picks go to the owner on a
    review page, and images are made one at a time with feedback.
  - **L9.** It needs the owner's yes on the TTS cost (AGENTS.md: audio "only when the user agrees to the
    cost").
  - **L2.** It cannot prove the gossip, show-me and witness routes before L3 writes the ink. Move that proof
    to L3 or L4.
- **m13. Too much to teach in one message.**
  - Carries, lost property, the fridge, the raffle, the keylogger, the capture log, the lockpick, prints,
    the RFID cloner, the key safe and phishing all arrive in one handler message.
  - Fix: have the handler give one tool line per milestone (the first locked bag seen, the first device
    seen), the same for every suspect.
- **m14. Kwame's `word_out` shares a beat with T1.**
  - It is a client-run `doom_add` (§10.1). That is fine, but it fires on his `reports` beat, which T1 also
    uses.
  - Fix: confirm the two lists run once each (Kwame's `eventMapping` with `onceOnly`).

## The probes, and what they miss

- **P1** (a lost-property carry into the hall) is a real unknown, rightly first.
- **P2** (the fridge's `hunger` draw, a second draw after the 12-minute decay, and parking) is also real.
  Note that a parked need is not tempted until `_wakeParkedFor` runs (`npc-needs.js:1046`).
- **P3** asks the wrong question (M4).
- **P4** is real, but the plan never defines the "portal profile" that grants the `online` cell. It needs
  one: either a `page-builder` view on the guest PC, or a grant on the capture itself (L-Q6), and in both
  cases its `captureProof` (M6).
- **Missing probes:**
  - **P5. The doom bar at Finish:** the rises for unnamed suspects, then a threshold crossed during Finish,
    then `onClose` reading `doom_level` (M2).
  - **P6. The EP1 hold** when one punch covers two suspects (m3).
  - **P7. Two interest tags.** A member whose `interests` holds both their own tag and `lodge_raffle` must
    still carry their own item when both are dropped. With equal weights, `npc-needs.js:1888-1892` keeps the
    first tag that scores above the current best, so the order of the keys decides.

## The owner's answers: are they followed?

| Answer | Followed? | Note |
|---|---|---|
| d16 (no clue from opening a door; naming at any time) | Yes | Condition 14, the gossip topics, `when: "anytime"`. But the gossip cannot open as written (M5) |
| d17 (a fight is a naming; the confirm comes first) | Yes, through EP1 | Spec gaps, m3 |
| d21b (several approaches, little punishment) | Mostly | M4 breaks the keylogger route; M5 makes being caught a lasting loss; M6 |
| d15 (the leak is accepted) | Yes | One knot (§8.3) |
| d4 (wrong is worse than right) | In principle | The numbers miss the plan's own claims (M1, M2) |
| d7, through the doom design | Yes, in shape | Depends on DOOM_R1 M1's cap rule (M1); the board and the HUD disagree (m5) |
| d6, d20 | Partly | The solved case has no fight (m11) |
| Q11 | Yes | The vestry panel needs its own source (m2) |
| S12 (truth only), and L-Q7 | Yes, statement by statement | Add an authoring rule: no suspect states a falsehood as fact, and denials are written as evasions. The rule then holds under the stricter reading too ("an NPC who lies never grants") |

## Fun and pacing

- **The main loop (S20) is clear.** The player has 17 face-down cells, and fills them from each NPC's
  phone, PC, feed and mailbox, by talking, and from their bags.
- **Pacing suits a 30 to 45 minute mission.**
  - The opening rooms give 11 of the 17 cells in about 8 minutes.
  - Three open suspects then drive the play with locks and windows.
  - The fast route takes about 20 minutes, a careful run 30 to 40.
- **The tide adds tension only at calls.** Drift adds about half a foot in 45 minutes, which is barely
  visible. That is fine (L-Q1).
- **Risks of frustration:**
  - gossip that never opens (M5);
  - raffle cards used up before every member is captured (M6);
  - the best players never meet the new monster (m11).

## Open questions L-Q1 to L-Q8

| # | Plan's recommendation | Review | Who decides |
|---|---|---|---|
| L-Q1 | Keep the drift | Agree; tie it to DOOM_R1 M1 (M1) | Orchestrator |
| L-Q2 | The numbers as written | **Disagree**: change them as M1 and M2 say | Orchestrator |
| L-Q3 | No penalty for a lucky guess | Agree | Orchestrator |
| L-Q4 | Record a fight as `ko` | Agree, and add the debrief line (m9) | Orchestrator |
| L-Q5 | Siobhan stays in the office | Agree for v1 | Orchestrator |
| L-Q6 | A portal sign-in | Agree, once the profile is specified (P4) | Orchestrator |
| L-Q7 | Cultists' gossip is true | Agree on truth, but redraw the ring (M3) | Orchestrator |
| L-Q8 | Ask for the G19 alias | Agree. It is an engine change, so it goes in the approval log | Owner, through BE0 |
| new | The solved case's finale (m11) | One short wave, then the gate | **Owner** |
| new | Do unnamed cultists count as "vouched" (+20) at Finish? (M2) | Recommend yes | Orchestrator |

## Art asks A1 to A9

The asks are sound, and rightly held for BE0.
- A3 checks the existing atlas first; A2 uses the free VFX workbench; A7 reuses the lab's `qr_card`.
- A4 is most of the cost: eight characters, each with a walk sprite, a talk sheet and a headshot. The owner
  should see that count.
- A1's frames must include EP3's wind-up tell, so A1 depends on m4.
- The owner makes the picks on a review page, not Opus (m12).

## Severity

| Severity | Count | Ids |
|---|---|---|
| Blocker | 0 | — |
| Major | 6 | M1 the tide numbers; M2 the close moves the tide; M3 gossip lines up with guilt; M4 the keylogger on locked devices; M5 the gossip gate cannot open; M6 raffle-carry parity and capture proofs |
| Minor | 14 | m1 to m14 |

## Questions that should really go to the owner (through BE0)

1. **The finale for a solved case** (m11). Should the best play still meet the new monster for one short,
   telegraphed wave before the gate (d6: "a short fight sized by the calls"; d20: new art), or skip the
   fight as rev 7 has it? Recommended: one wave.
2. **Engine approvals.** EP1 (the confirm before the first punch), EP3 (the area attack) and the G19
   food-drop alias. The owner's answers imply all three, but each is engine work, so each goes in the
   approval log with its size.
3. **The cost of art and voice.** The art asks A1 to A9 (A4 alone is eight characters through the full
   pipeline) and the L9 TTS run.

Everything else (L-Q1 to L-Q7, M1 to M6) is design balance that AGENTS.md leaves to the orchestrator to
settle and log.
