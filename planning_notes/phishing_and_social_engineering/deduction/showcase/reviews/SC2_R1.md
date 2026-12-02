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
