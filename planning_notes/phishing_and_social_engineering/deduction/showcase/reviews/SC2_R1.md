# SC2 "Lamplight": review round 1

Reviewer: fresh read-only reviewer, 2026-12-02. Scope: `scenarios/showcase_deduction_verdicts/` (data and ink)
against `cases/SC2_CASE_SHEET.md`, `SHOWCASE_PLAN.md` §0 and §3, and the handovers `SC2-data.md` and `SC2-ink.md`.
Branch head at review: `255ab6768`.

## Proof run

- Validator `--strict-social --no-graph`: **0 errors, 14 warnings, no DL finding** (with DL37 and DL38 now on the
  branch). The warnings are as the handovers say: `grant_facts` / `deduction_tamper` `facts` and `place` unknown to the
  generic schema (`apply-actions.js:213`, `:735-738` read `facts`), the 1500 ms `timedConversation`, the lockpick's
  `puzzle_graph_unlocks`, the rfid lock with no card (expected, DL35), five `||` notes on the rite and seal triggers
  (false alarm: `scenario-triggers.js:113-114` uses `evaluateActionCondition`, which splits on `||`,
  `global-condition.js:111-118`), and `sc2_curator_thanked` missing from `syncedVars` (minor, below).
- Ink: all seven stories recompile with `bin/inklecate` to JSON equal to the committed files. inkcheck 7/7 clean.
  loopcheck clean on `start` and `hub` of the curator, HaX and the four members, plus HaX `lantern` (closed, in the
  Undercroft, 2 seals) and `ring_seen` (ring sighted). dialoguelint through the validator: none. Run on the `ink/`
  folder alone (HaX unmapped, so treated as a person), it flags one `blank-reentry` at `sc2_hax.ink:190`.
- Engine facts:
  - `item_picked_up:notes` carries `itemId` both in the world (`interactions.js:2181-2187`, takeable only) and from a
    container (`container-minigame.js:2585-2590`). Every `where.itemId` names a takeable note (EQ16 holds).
  - `object_interacted` carries `objectName` (`interactions.js:934-938`). The lantern mapping keys on "The lantern".
  - X18 / DL38: every trigger route traces to a room. The coat triggers go to the foyer cupboard, and the sign-in sheet
    is loose in the foyer.
  - DL25 / DL26: the CCTV (`pc`) and the flyer (`notes`, `readable: false`) are unlocked, with no contents and no
    minigame. The PIN cupboard grants only through pickup triggers.
  - The board's `mode` is inside `minigameData` (`scenario.json.erb:714`). HaX's tag escapes the pipe.
- Server facts:
  - `wrongCount` counts only `wrong_guilty` (`deduction_case.rb:377`), so escalation 1 and 2 are reachable by
    accusing or knocking out the two innocents, and only that way. A vouch for a cultist is `missed_guilty` and does
    not step it.
  - Escalation runs at the verdict (`:378`, `:692-703`).
  - The close stores unnamed members as `clear` / `none` (`:418`). Finish collects their lists with every timing
    (`:770-790`). The `!globalVars.deduction_closed` condition is evaluated per action (`:548`;
    `action_condition.rb:117-120` treats `''` as false), so it stops a close-time lift and a close-time cord, as
    sheet §15.5 intends.
- The rite, seal and foe triggers, enumerated over W 0-2, M 0-2 and L true/false (18 states): exactly one rite and one
  seal trigger fire in each state. The values match the sheet's §6 table, and the foes match too.
- `cost: true` on `onMissedGuilty` (`scenario.json.erb:1625`). HaX's cord gate reads it, so DL9 is quiet.
- The §0.4 Finish pattern holds:
  - `onClose` is only `unlock_door sc2_undercroft` (`:1673`).
  - `solvedTask` sits in the "The case" aim. The conclusion aim holds only `sc2_night_over`, which is completed by the
    last seal (`sc2_hax.ink:202`) or by `t_sc2_ko_loss`.
  - The win and loss music entries key on `sc2_won` / `sc2_lost`.
- Tamper (the f30f15c91 fix): the list `[sc2_lecturer_sign, sc2_collector_sign]` holds one clear cell and one guilty
  cell, and neither is an opening fact now that the flyer is in the security office. `tamper()` fades the first
  listed cell that is neither held nor faded (`deduction-runtime.js:987-1004`), so it can hit either. On the usual
  path (CCTV and flyer both read) it shows `emptyText`. Each cell keeps an open route (the flyer, the CCTV), and the
  coats have faded `textVariants`. DL32(e) is quiet.

## Verdict routes

| Route | Where | Confirm | Reachable |
|---|---|---|---|
| accuse (own story) | each member's `accuse_check` → `accuse` | "Not yet." first, gated again | yes |
| trust (vouch) | Dunmore's `vouch_<role>` → `.go` | "Not yet." first, gated again | until escalation 1 (`lose_ally`) |
| act | HaX `ring_seen.seize_check` | "Not yet." first | only for Quist, only while `sc2_ring_choice == ""` (F2) |
| named accuse | HaX `ring_seen.confront_check` | "Not yet." first | as above |
| ko | combat, `anytime` | engine first-punch toast; brief and HaX `start:40` warn | yes (members have no `koImmune`) |
| close | HaX `close_check` / `found_out` | "Not yet…" first | yes; `found_out` at W 2 |
| report, final | not in SC2's `allowed` (plan §1: SC6 and SC1 own them) | — | N/A |

Every outcome list that runs before the close carries `!deduction_closed`. `onRightGuilty` and `onWrongGuilty` are
empty, so they need none.

## Mechanics parity (the question asked)

- **Dunmore's hall / stair questions do not line up with guilt.** Hall grants Quist (guilty) and Morrow (clear)
  (`sc2_curator.ink:75-76`). Stair grants Calloway (clear) and Penhallow (guilty) (`:84-85`). Each group holds one
  cultist, and the blind reader agreed. No change is needed.
- **The ring scene does line up with guilt.** See F1.
- **Dunmore's lore line also splits the cast exactly on guilt**, which neither handover caught. See F0.

## Blind read (fresh Sonnet reader, truth withheld; given the ink and a player-facing data extract)

- Meta-only scores: Quist 8, Penhallow 6, Morrow 3, Calloway 2.
- Best guess from mechanics alone: **Quist, about 75 %**, then Penhallow, about 55 %.
- The reader named two leaks: the ring scene (Quist only) and the lore line's seniority pairing, "which matches the
  real guilt split".
- On voice there was a mild lean from Penhallow's "..." pause and Quist's dodge. That is within P-g (Morrow shares
  Quist's construction).
- Solving from the evidence: the reader named both cultists correctly, called the case fair, and estimated
  8-10 minutes.
- Tone: "pulp horror with real wit". Best lines: "Fists are just an accusation with extra steps." and "the Society
  does not own an eraser".
- All the irreversible calls are warned with "Not yet" first. The reader was confused by "Watch where it goes." (F2).

## Findings

### Major

**F0 (major, P-c / P-g): the lore line groups the two cultists together.** `sc2_curator.ink:92`: "Mr Quist and
Penhallow are members of long standing. Miss Calloway and Dr Morrow are newer". The pairs are exactly guilty and
clear. The ink handover says the round 1 fix made the pairing "cross the clear/guilty split". It does not, and the
blind reader used it. The line also clashes with Calloway's "Eleven years" (`sc2_archivist.ink:42`).
*Fix:* cross the pairs and keep the joke, for example "Mr Quist and Miss Calloway are members of long standing.
Penhallow and Dr Morrow are newer, by the Society's slow clock." If you do that, change Penhallow's "Twenty-two
years" (`sc2_caretaker.ink:42`) to a line about the boiler, or keep the years and call it "newer to the Society than
to the building".

**F1 (major, P-a / P-e): the ring scene exists only for a cultist.**
- What happens: `onEarn.sc2_collector_sign` (`scenario.json.erb:1680`) opens HaX's `ring_seen`
  (`sc2_hax.ink:92-123`), which names Quist and offers him the `act` and named-accuse channels. No other member gets
  a sighting scene or an `act` route.
- Why it is a tell: Morrow also holds a marked sign that is seen outside the cupboard (the flyer photo), and she gets
  nothing. So "HaX offers to act on this person" tracks guilt. P-e asks that extra choices are split guilty / clear,
  and P-a asks for the same mechanics per suspect. The blind reader's meta guess was 75 % on Quist, driven mainly by
  this.
- *Fix (keeps the scene, and teaches the lesson better):* add a twin sighting for Morrow's flyer photo.
  - Data:
    - `onEarn.sc2_lecturer_sign`: `set_global sc2_photo_sighted true`, with condition
      `!globalVars.deduction_verdict_sc2_lecturer && !globalVars.deduction_closed`.
    - Declare `sc2_photo_sighted` false and `sc2_photo_choice` "".
    - Add a HaX mapping on `global_variable_changed:sc2_photo_sighted` that is the same as the ring mapping (`delayMs`
      600; it queues behind the ring call when both land in the security office).
    - Add `act` to Morrow's reach, which is already allowed case-wide.
  - Ink:
    - Add a `photo_seen` knot with the same shape: "That tattoo on the flyer. Thea Morrow, wrist, lantern. One sign
      isn't a profile. But I can act on what's seen." The same three choices and confirms tag
      `#verdict:act:sc2_lecturer` / `#verdict:accuse:sc2_lecturer`.
    - Add a hub entry "About that tattoo." gated like the ring.
    - Add credits lines keyed on `sc2_photo_choice`, worded with no name (DL32).
  - Result: the two sighting scenes hold one cultist and one innocent, and seizing on Morrow's tattoo is the
    showcase's "one sign is never proof" mistake made playable (a `wrong_guilty` that steps escalation 1).
  - Re-run DL32(d)/(f) and DL36 after the change. Add a bridge job that seizes on the photo and asserts
    `wrong_guilty`.
  - The lighter fallback is to drop `ring_seen` from the critical path and the credits. It does not remove the tell,
    so it is not recommended.

**F2 (major, lesson and fun): the critical path acts on one sign, and "Watch" (the right call) locks out the `act`
route for good.**
- When the ring call fires (critical path step 4, right after the CCTV), Quist holds one sign and no `want` cell. He
  is **not decidable**: HaX's own nudge would say "Don't name Quist on a hunch" (`sc2_hax.ink:77`), and HaX says "One
  sign isn't a profile" (`:97`).
- Sheet §13.0 step 4 still has the player seize the ring there, so the demo models a hunch call that happens to be
  right.
- The careful choice, "Watch where it goes." (`:98-101`), sets `sc2_ring_choice = "watch"`. The hub gate
  `sc2_ring_choice == ""` (`:55`) then removes "About that ring." for good, without saying so. A player who verifies
  first can never use `act`.
- *Fix:*
  - Gate the hub choice on `sc2_ring_choice != "seize" and sc2_ring_choice != "confront"` (or `== "" or == "watch"`),
    so "About that ring." stays offered after Watch.
  - Reword the watch reply as "Watching, then. Come back to me when you're sure, or name him yourself."
  - In §13.0 and job 1, do the forum before the ring: CCTV → Watch → forum → HaX "About that ring." → seize. That is
    +1 interaction, 22 in total, still within 25.
  - Credits still read `seize` / `confront`.
  - Apply the same to the F1 twin.

### Minor

**F3 (minor): the confront reply reads as if the call is still pending.** `sc2_hax.ink:122` "Then go and face him
down. I'll be listening." The verdict is recorded on that line, and Quist's own story never plays a confrontation.
*Fix:* "Done. You told him to his face. He laughed. They always laugh." Or put a `Narrator:` line before HaX's line.

**F4 (minor): `sc2_curator_thanked` is not in `syncedVars`** (validator SOCIAL note; `sc2_curator.ink:12`). *Fix:* add
it to `social.characters.sc2_curator.syncedVars`, or record in the sheet that it is meant to be left out.

**F5 (minor, polish): HaX's "Step back for now." parks at `lantern_choices` with no line** (`sc2_hax.ink:189-191`).
Reopening HaX from the phone shows the choices cold. *Fix:* divert to `-> lantern`, which reprints the rite line, or
add a one-line re-entry.

**F6 (minor, fun): the clean path's boss room is a single click.** On the guttering-and-lifted path the lantern offers
only "Break the last seal." That is the reward, but it is flat for a showcase whose hook is "your calls become the
boss room". *Fix (optional):* give the guttering branch one extra observation beat in HaX's line, for example the
flame turning towards the player as if it knows who starved it. Keep it to one click.

## Play time

There are 21 counted interactions (§13.0), 22 with F2, and the reader estimated 8-10 minutes. That is at the top of
the 5-10 minute guard but inside it. The four forum selections and two vouches are the bulk. Do not add a source.

## Parity P-a to P-l

- **P-a: fails** (F1). **P-c: fails** on the lore line (F0). The hall and stair topics pass.
- **P-b, P-d, P-f, P-h, P-i, P-j, P-k and P-l hold.**
  - Coats: one cupboard and one PIN for all four.
  - Tickets: one shape for all four.
  - Tamper list: mixed.
  - Foes: named by role.
  - Every verdict choice reads `not deduction_closed`.
  - Faded coats: have variants.
  - Warnings: every call is warned.
- **P-e: fails** in spirit (F1: an extra verdict channel for a cultist only).
- **P-g: holds**, with Morrow and Quist sharing a construction.

## Count

| Severity | Count | Ids |
|---|---|---|
| Blocker | 0 | — |
| Major | 3 | F0, F1, F2 |
| Minor | 4 | F3, F4, F5, F6 |

## Round 1 outcomes (2026-12-02)

All seven findings fixed, with the reviewer's fixes as the orchestrator decided.

- **F0 fixed.** `sc2_curator.ink` `ask_society`: Quist and Calloway are long standing, Penhallow and Morrow newer.
  A new line says Penhallow kept the boilers for twenty years before he joined, which squares with his "Twenty-two
  years" and Calloway's "Eleven years". Both pairs now cross the guilt split.
- **F1 fixed.** Morrow's tattoo gets a twin of the ring scene.
  - Data: `onEarn.sc2_lecturer_sign` sets `sc2_photo_sighted`. New globals: `sc2_photo_sighted` false and
    `sc2_photo_choice` "". New HaX mapping on `global_variable_changed:sc2_photo_sighted` → `photo_seen`, with the
    ring mapping's shape and 600 ms delay. Two credits lines key on `sc2_photo_choice`, with no name.
  - Ink: new knots `photo_seen` (stitches `hold_check` and `confront_check`) and `photo_after`, plus the hub choice
    "About that tattoo.". The tags are `#verdict:act:sc2_lecturer` and `#verdict:accuse:sc2_lecturer`.
  - `act` is already case-wide in `verdicts.allowed`. Holding Morrow is the `wrong_guilty` lesson and steps
    escalation 1.
- **F2 fixed.**
  - The ring and tattoo hub gates now read `choice != "seize" and != "confront"`, so both stay offered after "Watch".
  - The watch reply now reads "Come back to me when you're sure, or name him/her yourself."
  - Sheet §13.0 is now 22 steps: CCTV → Watch → forum → "About that ring." → seize.
  - Job 1 now watches both sightings. The new job 2b (`-photo.jsonl`) holds Morrow and asserts `wrong_guilty`.
- **F3 fixed.** Both confront replies now read "Done. You said it to his/her face. He/She didn't say a word back."
- **F4 fixed.** `sc2_curator_thanked` is now in `syncedVars`.
- **F5 fixed.** "Step back for now." → `lantern_return`, which prints a re-entry line and then shows the choices.
- **F6 fixed.** The guttering rite adds a line (the flame leans towards you), and the last seal adds one line before
  the snuff. The win is still one click.
- **Extra, from blind read 1.** The lift line named Morrow or Calloway, so a vouch payoff could only name a clear
  member. It now names no one: "Someone you trusted tonight…". `sc2_vouched_lecturer` has left HaX's ink.

**Proof**
- Validator `--strict-social --no-graph`: 0 errors, 8 warnings, no DL or SOCIAL finding.
- dialoguelint: none through the validator, and none on the `ink/` folder.
- inkcheck: clean on all 7 stories and on HaX `hub`, `photo_seen` and `lantern`.
- loopcheck: clean on HaX `start`, `hub`, `ring_seen`, `photo_seen` and `lantern` (lifted and guttering), and on
  the curator's `start` and `hub`.

**Blind reads (fresh Sonnet, truth withheld)**
- Read 1 scored Quist 6 and Penhallow 6. It named the lift line as the leak, which is now fixed.
- Read 2, after that fix, scored Quist 6, Morrow 6, Penhallow 3, Calloway 2. Its meta guess was "Quist and Morrow,
  about 35 %", which is half wrong. Every mechanical difference it listed pairs one guilty member with one clear one.
- Both readers solved the case correctly and called it fair, with no unwarned call.
- Both estimated 15-25 minutes, above the reviewer's 8-10. The count is still 22 interactions. Worth a live time
  check.

## Round 2 (delta)

Reviewer: fresh read-only reviewer, 2026-12-02. Scope: the fix commit `09c65ca5f` against the round 1 findings, a new
blind read, and the play-time question. Branch head at review: `d41910bb2`.

### Proof run

- Validator `--strict-social --no-graph`: **0 errors, 8 warnings, no DL or SOCIAL finding**, so DL34, DL8 and DL6 hold.
  The warnings are the known set: the 1500 ms `timedConversation`, the lockpick's `puzzle_graph_unlocks`, the rfid lock
  with no card, and five `||` notes on the rite and seal triggers.
- Ink: all seven stories recompile with `bin/inklecate` to JSON equal to the committed files.
- dialoguelint: none, both through the validator and on the scenario folder.
- inkcheck: clean on all seven at `start`, on HaX `hub` (with both sightings) and `photo_seen`, and on the curator's `hub`.
- loopcheck: clean on these:
  - HaX `start` and `hub`, `ring_seen`, `photo_seen`, and `hub` after both "Watch" choices;
  - `lantern` in two states: lifted and guttering with 2 seals, and cord and blazing with 3 seals;
  - `start` and `hub` of the curator and of all four members.

### Statuses

- **F0: fixed.** `sc2_curator.ink:92` pairs Quist (guilty) with Calloway (clear), and Penhallow (guilty) with Morrow
  (clear). Penhallow's line at `:93` squares with his own "Twenty-two years" (`sc2_caretaker.ink:42`): twenty years on the
  boilers, then two as a member. The blind reader still read these as a contradiction (N1).
- **F1: fixed.** `photo_seen` (`sc2_hax.ink:132-166`) mirrors `ring_seen` (`:96-130`) exactly.
  - Shape: the same two opening lines. "Watch" comes first, then act and confront. Each act or confront goes through a
    confirm with "Not yet." first, and both scenes end in a "Go on" knot.
  - Gates: the same, with the verdict `== ""` and `not deduction_closed` on every verdict choice.
  - Tags: `#verdict:act:sc2_lecturer` and `#verdict:accuse:sc2_lecturer`.
  - Hub gate (`:58-59`), HaX mapping (`scenario.json.erb:615-622`, 600 ms) and `onEarn` (`:1710-1717`): the same as the
    ring's.
  - Credits: two lines that name no one.
  - The only textual difference is earned by the evidence. The ring is "only one like it", because the sigil ring has
    count 1 and the lantern tattoo has count 2.
  - Holding Morrow gives `wrong_guilty` (`solution.sc2_lecturer` is null). That makes `wrongCount` 1, which runs
    `lose_ally` plus the mixed tamper (`:1660-1680`). It is the "one sign is never proof" lesson, made playable.
  - The sighting scenes now hold one cultist and one innocent.
- **F2: fixed.**
  - The hub keeps "About that ring." and "About that tattoo." after "Watch" (`:58-59`, gate `!= "seize" and !=
    "confront"`). `ring_seen` re-offers act and confront.
  - The watch reply says so (`:104`, `:140`).
  - Sheet §13.0 now verifies first: CCTV → Watch → forum → HaX → seize. It has 22 steps by its own count, but see S1.
- **F3: fixed** (`:126`, `:162`). **F4: fixed** (`sc2_curator_thanked` is in `syncedVars`).
- **F5: fixed.** "Step back" goes to `lantern_return` (`:226-228`, `:245-247`), and dialoguelint reports no
  `blank-reentry`.
- **F6: fixed** (`:215`, `:239-241`). The win is still one click.
- **Lantern leak: fixed.** `sc2_hax.ink:211`: "Someone you trusted tonight showed you where it was weak." It names no
  one, and `sc2_vouched_lecturer` has left HaX's ink.

### Blind read (fresh Sonnet, truth withheld)

The reader got the ink without comments and the rendered data without `solution`, `debrief`, `creditsOverlay` or the
`_why` notes.

- Meta-only scores: Quist 8, **Morrow 7**, Penhallow 5, Calloway 2. Best meta guess: "Quist + Morrow, about 50 %",
  which is **half wrong**. The meta now points at the hall pair, which is mixed, so mechanics no longer give the answer.
- Asymmetries it listed:
  - The twin sightings, the fadable cells, `onEarn`, the extra `act` channel, the tamper list and the evasive
    `ask_night`: each pairs Quist with Morrow, one guilty and one clear.
  - Penhallow's "..." accuse pause: already judged within P-g in round 1.
  - Dunmore's extra boilers line: it reads as colour, not guilt, but the reader flagged it (N1).
  - Penhallow's forum post: this is evidence, not a tell.
- Solving from the evidence: it named Quist (ring + Codex) and Penhallow (stair + Codex) and called the case fair and
  unique.
- Warnings: it found no unwarned verdict. It noted the Dunmore question charge and that the vouch channel goes after a
  wrong call. Both are the designed SE and stakes mechanics, and the brief and HaX warn of the second.
- **Parity P-a to P-l now hold.**

### Scope (plan §0.5: 5-10 minutes, at most 25 critical-path interactions)

§13.0's "22" counts confirms unevenly:
- Step 13 folds the seize confirm into one step.
- Steps 14-15 leave out the two vouch confirms.
- Steps 16-17 count Penhallow's confirm as its own step.
- The `ring_after` "Go on" is not counted.

Counting every choice, confirm, pickup and keypad entry the same way gives **26**. Opening conversations, leave lines
and the HaX briefing dismissal are not counted. Counting those too gives about 35.

In practice the flyer sits in the security office next to the CCTV, so most players also read it. That opens the tattoo
call, which adds 2 more.

Dialogue read on the path is about 800-900 words. That includes the brief (about 170), HaX's briefing (about 100), the
CCTV, ring, forum, vouch, accusation, close and lantern lines, and the debrief closing line.

The route is short: foyer → security → foyer → reading room → Society office → reading room → foyer → reading room →
Undercroft, about 8 room changes. The estimate for a first-time player who reads everything is **10-13 minutes** on the
critical path. The readers' 15-25 minutes includes optional content: the coats and cupboard, every Dunmore topic, the
members' talk and slotting the board.

### New findings

**S1 (major, scope): the critical path is over the 25-interaction cap when counted consistently (26), and the time is at
or just over 10 minutes.**
*Smallest cut:*
- Vouch for **one** clear member on the critical path, not two. Morrow is the better choice: trusting the tattoo-bearer
  is the "one sign is never proof" and "trust is a call" lesson.
- One right vouch already sets `sc2_lifted`, a boolean, so the lift, the seal and the HaX line are unchanged.
- Calloway, left unnamed, is stored `clear` / `none` at the close, which counts as neither a wrong call nor a miss. Her
  vouch moves to "Optional".
- That saves 2 interactions and about 45 words, giving 24 when counted consistently.

Rewrite §13.0 to count every confirm and "Go on" the same way, and update job 1 to vouch once.
- Keep: both verdict routes on the path (act through HaX, accuse face to face), the vouch (stakes and the lift), the
  rite.
- Leave the escalation to jobs 2 and 2b, where it already lives.
- Do not cut the Watch → forum → act order. It is F2's teaching.

Then time one live run. If it is still over 10 minutes, the next cut is reading, not steps. Trim HaX's 7-line briefing
(`sc2_hax.ink:39-45`, about 100 words, much of it repeating the brief) to 4 lines.

**N1 (minor, polish): "twenty years before he joined" next to "Twenty-two years I've kept this place warm" reads as a
contradiction.** The blind reader flagged it. *Fix (optional):* `sc2_curator.ink:93` "Penhallow kept our boilers for
twenty years before he joined, and two since."

### Count

| Severity | Count | Ids |
|---|---|---|
| Blocker | 0 | — |
| Major | 1 | S1 |
| Minor | 1 | N1 |
| Round 1 still open | 0 | F0-F6 and the lantern leak fixed |

## Round 2 outcomes

- **S1: fixed (sheet only, no game data change).** The critical path now vouches for Morrow only. One right vouch sets
  `sc2_lifted`, and Calloway left unnamed is stored `clear` / `none`, so nothing else moves. Case sheet §13.0 counts every
  choice, confirm, "Go on", pickup and keypad entry once: **24** interactions (was 26 counted the same way). Calloway's
  vouch is optional. Bridge job 1 step 7 vouches Morrow only and asserts `sc2_vouched_archivist` false. The escalation
  stays in jobs 2 and 2b, and Watch, forum, act is unchanged. A live timing run is still to do; if it is over 10 minutes,
  the next cut is HaX's briefing (`sc2_hax.ink:39-45`), not steps.
- **N1: fixed.** `sc2_curator.ink:93` now reads "twenty years before he joined, and two since", which agrees with
  Penhallow's "Twenty-two years". Recompiled with `bin/inklecate`.
- **Proof.** Validator `--strict-social --no-graph`: 0 errors, 8 warnings (the known set). dialoguelint: none. inkcheck
  on the curator at `start` and `hub`: 528 of 528 paths clean. loopcheck on `hub`: no runtime errors.

## Round 3 (delta)

Reviewer: fresh read-only reviewer, 2026-12-02. Scope: the fix commit `a7d41ce63` against S1 and N1, the bridge jobs
in sheet §13.1 against the game, a regression run, and the standing showcase rules. Branch head at review: `a5c02dec3`.

### Proof run

- Validator `--strict-social --no-graph`: **0 errors, 8 warnings, no DL or SOCIAL finding** (the known set: the 1500 ms
  `timedConversation`, the lockpick's `puzzle_graph_unlocks`, the rfid lock with no card, five `||` notes). The new
  X21 / DL40 check (`d10f6f374`, Not-yet-first confirm on every verdict call) is quiet.
- Ink: all seven stories recompile with `bin/inklecate` to JSON equal to the committed files.
- dialoguelint: none, through the validator and on the scenario folder.
- inkcheck: clean on all seven at `start`; on the four members' and the curator's `hub` (curator 528 of 528 paths);
  on HaX `hub` with both sightings, `ring_seen`, `photo_seen`, and `lantern` lifted/guttering/1 seal and
  cord/kindled/2 seals; on `sc2_foes` `acolyte`.

### Statuses

- **S1: fixed.** Recounted from the data and ink with §13.0's rule (every choice, confirm, "Go on", pickup and keypad
  entry once; openings, leave lines and walking not counted): **24**, and every step exists.
  - 1 kind word (`sc2_curator.ink:64`, offered from `start` at `:34`, key at `:118`); 2 security door (key
    `opens_lock: sc2_security_lock`, `scenario.json.erb:580`, door `:866-868`); 3 CCTV (`:882-907`); 4 "Watch where it
    goes." (`sc2_hax.ink:102`; the call opens by itself: `onEarn` `scenario.json.erb:1702-1709` → mapping `:607-613`);
    5 shift notes (`:910-921`); 6 keypad 3107 (`:955-957`); 7 Society PC (`:964`); 8-11 the four `Signed` fields
    (`:1225-1268`); 12 "About that ring." (`sc2_hax.ink:58`); 13 "Have it seized at the door." (`:106`); 14 "Seize it."
    (`:114`); 15 "Go on" (`:130`); 16-17 vouch Morrow and its confirm (`sc2_curator.ink:67`, `:151`); 18-19
    Penhallow's accuse and confirm (`sc2_caretaker.ink:22`, `:38`); 20-21 "I'm going down." / "Go down." (`sc2_hax.ink:60`,
    `:173`); 22 the debrief's Finish; 23 the lantern (mapping `scenario.json.erb:631-638`); 24 "Break the last seal."
    (`sc2_hax.ink:237`, offered because W 0, M 0, lifted gives `sc2_seals` 1 at `scenario.json.erb:455-463`).
  - Decidability holds at each call: Quist ring + Codex (2 marked, Lamplighter); Penhallow stair + Codex (Keeper);
    Morrow on "other books" alone is clear (no stair, at most one marked cell, since no `where` clue is marked,
    `:1539-1580`). Calloway left unnamed is stored `clear` / `none` and graded `right_clear`; her `onRightClear` at the
    close is stopped by `!deduction_closed` (`:1650`), and `sc2_lifted` is already true.
- **N1: fixed.** `sc2_curator.ink:93` "twenty years before he joined, and two since" agrees with `sc2_caretaker.ink:42`.

### Bridge jobs (§13.1) against the game

Every global and id the jobs name exists: all `sc2_*` globals are declared (`scenario.json.erb:207-268`), with
`deduction_faded_sc2_lecturer_sign` / `_collector_sign`, `mission_failed`, the four `deduction_outcome_*`; the tasks
`sc2_case_solved` and `sc2_night_over`; `t_sc2_ko_loss` / `t_sc2_ko_up` (`once: false`); the credits lines
(`:116-153`); the headers "THE LANTERN GUTTERS" / "THE LANTERN BURNS" / "CASE CLOSED"; `endingCheck: false`
(`mission.json`); `firstPunchAttacksOn` (`deduction-strings.js:85`); the four tickets' `revealsFacts` (`:768-853`).
The tamper order in job 2b (Morrow's sign held, so Quist's ring cell fades) and the seal and rite values in jobs 1, 2,
3 and 3b match the triggers. One job assertion no longer holds (T1). Choice texts in the jobs are shortened ("Seize
it.", "Say it.", "Break the last seal."); the bridge should match on a prefix.

### New findings

**T1 (minor, bridge): job 1 step 9 asserts the `closeHint` toast, which no longer fires on job 1.** The toast needs a
verdict on every suspect (`deduction-runtime.js:372-377`), and since S1 Calloway stays unnamed. The board footer shows
`closeRoute` instead (`deduction-model.js:239`). The brief still says "HaX wants every member judged before the rite"
(sheet `:471`), which the demo path now leaves undone, harmlessly.
*Fix:* job 1 step 9 asserts the `closeRoute` footer line, not the toast; move the `closeHint` assertion to job 3 step 3
(all four have verdicts there).

**T2 (minor, lesson and fun): the counted path no longer meets the "one sign" evidence.** The flyer (Morrow's tattoo)
and the coats (Penhallow's tattoo) are both optional, so on the 24 the vouch for Morrow is an easy call on "other
books" alone, not "the scary choice" of plan §3's aha, and the debrief `closingLine` (`scenario.json.erb:1728`,
"Morrow's tattoo came from the same studio as Penhallow's") names evidence the player never saw. In practice the flyer
sits beside the CCTV and most players read it: flyer + "Watch where she goes." makes the realistic path 26.
*Fix (smallest):* put the flyer and its Watch on §13.0, and drop the one-choice "Go on" knots: end the act/confront
lines with `#exit_conversation` and `-> hub` (as `hub_wait` does, `sc2_hax.ink:64-65`) in place of `-> ring_after` /
`-> photo_after` (`:117`, `:127`, `:153`, `:163`). That gives 24 + 2 - 1 = **25**, with the lesson on the path. If the
"Go on" must stay, record in §15 that the expected path is 26 with the flyer and keep the flyer optional.

**T3 (minor, spoiler): `mission.json` "seize a ring" points at the ring.** The card lists the ring seizure as a thing
the player will do, and the ring has one owner, who is guilty. Since F1 both sightings can be acted on.
*Fix:* "… vouch through the curator, have HaX act on a sign you've seen, or knock someone out, …" (sheet §10 too).

**T4 (minor, doc drift).** Text that no longer matches the game or the sheet's own §13.0:
- Sheet §15 item 9 says "Critical path 21" (§1 and §13.0 say 24).
- Plan §0.5 (`SHOWCASE_PLAN.md:207`) says "SC2 20", and plan §3 (`:605-608`) counts vouches for Morrow and Calloway.
  Record the one-vouch path as a §15 difference from the plan.
- Sheet §11.3 `ring_seen` row (`SC2_CASE_SHEET.md:593`) has the act and confront choices tag the verdict directly;
  the ink goes through `seize_check` / `confront_check` with "Not yet." first (`sc2_hax.ink:109-127`), as the
  `photo_seen` row says.
- `sc2_curator.ink:5` comment says HaX's lantern line reads `sc2_vouched_<role>`; it has not since R1.
*Fix:* update the four texts (comment-only for the ink; no recompile needed for a `//` line, but recompile anyway).

### Standing rules

- **Mechanics parity:** unchanged since round 2 (the only game change is a lore line); the sightings, hall/stair
  topics, coats and tickets still pair one guilty with one clear member.
- **Not yet first:** every verdict-making choice (four vouches, four accusations, both sightings' act and confront,
  the close and the forced close) goes through a confirm whose first choice is "Not yet"; the KO has the engine's
  first-punch toast. DL40 agrees.
- **Truth-only grants:** every `#grant_fact`, CCTV, flyer, sign-in, coat and ticket grant is a fixed `intelFacts`
  entry whose clue matches the solution (`scenario.json.erb:1276-1505`); Dunmore's neutral lines grant nothing.
- **Spoilers in `mission.json`:** T3 only.
- **Fun:** the path is tight and every beat is a decision or evidence; T2 is the one place the demo is flatter than
  the design.

### Count

| Severity | Count | Ids |
|---|---|---|
| Blocker | 0 | — |
| Major | 0 | — |
| Minor | 4 | T1, T2, T3, T4 |
| Round 2 still open | 0 | S1 and N1 fixed |

No blocker or major: the loop can close after this round (AGENTS.md: round 2 or later with none). The minors can be
fixed without another review round; T2's ink change wants a recompile, inkcheck on HaX `ring_seen` / `photo_seen` and
dialoguelint.

## Round 3 outcomes

Fixed 2026-12-02 on `build/deduction`.

- **T1:** sheet §13.1 job 1 step 9 now asserts the `closeRoute` footer (Calloway stays unnamed, so no `closeHint`
  toast); the toast assertion moved to job 3 step 3, where all four have verdicts.
- **T2:** the flyer and its "Watch where she goes." are on the critical path; the one-choice "Go on" knots
  (`ring_after`, `photo_after`) are gone, the act and confront lines end with `#exit_conversation` and `-> hub`
  (`sc2_hax.ink`). Count: 24 - 1 + 2 = **25** (still within 25). The debrief `closingLine`
  (`scenario.json.erb`) no longer names Penhallow's tattoo, which only the optional coats show; it now says
  Morrow's lantern tattoo was real and only the profile's combination told her apart.
- **T3:** `mission.json` description (and sheet §10) says "have HaX act on a sign you've seen" in place of "seize a ring".
- **T4:** counts now 25 in sheet §1, §13.0, §15 item 9 and plan §0.5 (the one-vouch path recorded as a §15 difference
  from the plan); the `ring_seen` row goes through `seize_check` / `confront_check`; the `ring_after` and
  `photo_after` rows are gone; the `sc2_curator.ink:5` comment is corrected.
- Proof: validator `--strict-social --no-graph` 0 errors (8 warnings, unchanged set); dialoguelint none; inkcheck clean on
  `sc2_hax` at `start`, `hub` (both sightings), `ring_seen`, `photo_seen`; `sc2_hax` recompiled with `bin/inklecate`
  (`sc2_curator.json` unchanged, comment only).

### Bridge jobs (plan row 185)

Six jobs in `tools/playtest/showcase/bridge-sc2-*.jsonl`, wired in `run-suite.sh` JOBS (sheet §13.1 names updated):
`sc2-verdicts` 26/26, `sc2-wrong` 22/22, `sc2-photo` 23/23, `sc2-kindled` 39/39, `sc2-novouch` 19/19, `sc2-ko` 17/17, all PASS
through `run-suite.sh` on port 3051. Assisted steps, each noted in the job: the security-door lockpick (`completeLockpick`, job 2),
`debugKO` on the foes before the lantern (jobs 2b, 3) and on Quist (job 4), the player's knockout by `window.playerHealth.damage`
when the foes have not landed it in 40-60 s (jobs 2, 3), and `npc_attacked` emitted if no real punch lands (job 4).
Timing: job 1 plays the 25-step path plus bridge-only beats (members' talk, sign-in sheet, coats) in 283 s of game time at 20 fps
(run under heavy machine load); well under 10 minutes, so HaX's briefing is not trimmed.

## Door-lane fix: the undercroft's map (3 Dec 2026)

`scripts/check_door_lanes.py` flagged `sc2_undercroft` on `room_m09_restricted`: its south door to `sc2_reading_room` had 0 px of free lane (DOOR_LANE_REPORT.md). The room is now `room_m09_cage`, the same 10x10 size and the same m09 stacks kit (shelf bays, crates), clear on N, S, E and W in `check_door_lanes.py --maps`; only the south door is used. `scenario.json.erb`: the room `type`, and `sc2_role_acolyte_1` moved from (2, 7) to (3, 7) because its old tile overlapped a small crate on the cage map (map rectangle 56,236 16x14; no collision rectangle was hit). The other acolyte (7, 8), the lamplighter (6, 5) and the lantern (5, 3) sit clear of the cage map's collision rectangles and prop graphics. Proof: `check_door_alignment.py` all doors OK, `check_door_lanes.py` 8 doors clear, 0 blocked, validator `--strict-social --no-graph --skip-ink` 0 errors. Not looked at in a render: the lantern against the cage map's shelf bays (a screenshot is worth a look).

Bridges that may need a re-run: those that enter the undercroft or touch the foes (`bridge-sc2-verdicts`, `-wrong`, `-photo`, `-kindled`, `-novouch`, `-ko`; each names `sc2_undercroft`). Most likely to notice: `sc2-ko` and `sc2-kindled` (foe reach and the lantern distance on the new floor) and `sc2-verdicts`/`sc2-wrong` (the south approach). Each on a fresh game from `swap-scenario-game.rb`.

## Bridge re-run (cage map)

Re-run at HEAD `cbd7ba6d1b63caadde14419611a9499e9ccabb77` on a fresh keyless server (:3090, no GEMINI key), through `run-suite.sh` with `ONLY=<job>`, one job at a time, same method as `/data/tmp/scratch/ded-sc2r/drive.sh`. Disk before the run: 1058 MB free on `/` and 3320 MB on `/data`.

Six jobs, pass counts (four from the earlier run, two from this re-run):

- `sc2-wrong` 22/22 PASS (earlier run): `/data/tmp/scratch/ded-sc2r/sc2-wrong.log`, `.check`
- `sc2-photo` 23/23 PASS (earlier run): `/data/tmp/scratch/ded-sc2r/sc2-photo.log`, `.check`
- `sc2-novouch` 19/19 PASS (earlier run): `/data/tmp/scratch/ded-sc2r/sc2-novouch.log`, `.check`
- `sc2-ko` 18/18 PASS (earlier run): `/data/tmp/scratch/ded-sc2r/sc2-ko.log`, `.check`
- `sc2-verdicts` 26/26 PASS (re-run, game 1499): `/data/tmp/scratch/ded-sc2r2/sc2-verdicts.log`, `.check`. The earlier run failed 2/26 because the page never loaded; the re-run loaded and passed every assertion.
- `sc2-kindled` 39/39 PASS (re-run, game 1500): `/data/tmp/scratch/ded-sc2r2/sc2-kindled.log`, `.check`. The earlier run failed at seq 55 when the browser closed after a reload (22 of 38 assertions evaluated against 39 expected).

Both earlier failures were environmental (the page and browser session, not the cage map): the same jobs pass cleanly on a fresh run. Driver: `/data/tmp/scratch/ded-sc2r2/drive2.sh`, log `/data/tmp/scratch/ded-sc2r2/drive.log`, table `/data/tmp/scratch/ded-sc2r2/table.md`.
