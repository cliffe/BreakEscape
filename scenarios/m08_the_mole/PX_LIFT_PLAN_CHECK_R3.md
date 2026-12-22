# m08 PX lift plan: R3 delta check (plan v4, fea9216808)

Read-only check of R3 majors M1-M4 against `scenario.json.erb` (erb), the m08 ink and m09. Plan line numbers are `PX_LIFT_PLAN.md`.

## M1: the walk needs the audit and a clock: closed (one minor)

- Clock sources match the code: `found_timeline` is set `onPickup` (erb:2902), `found_access_logs_hint` `onRead` (erb:2405), `found_access_logs` by the flag-4 mappings (erb:887-908). Director's gate is `found_timeline or found_access_logs_hint or found_access_logs` (m08_director_netherton.ink:298), the same three as the phone's (m08_phone_agent_0x99.ink:100). Plan :24-25 covers all three plus three `game_loaded` twins. `game_loaded` on an NPC list has precedent (m09 scenario.json.erb:350, 613).
- Every naming needs both. Director: `audit_case` returns before naming without `found_badge_audit` (ink:292-296) or a clock (:298-300); the "two wrong names" naming (ink:389-391) and `audit_right` (:446) sit behind those gates. Phone: ink:100 needs `found_badge_audit` and a clock source; `hax_read_right` (:291) is reached only from there. erb:893 needs `audit_closed`, and `audit_closed` is set only in the Director's audit knot (ink:389, 418, 433). All paths pass.
- The setter has no `||` (plan :31). The not-started test is undefined-safe (plan :19).
- Route table holds. The lobby joins director_office, ops and lab (erb:639-643), and the suite exit sets `done` at naming when all flags are in (plan :83), which is the allowed rare route.
- **minor 1 (skip):** audit and excerpt are both `takeable` and read from inventory (erb:2401-2405, 2459-2464). A player who walks into director_office holding an unread audit, reads it there and names him, with flag 4 and the rest already in, gets no beat. The setter did not fire on entry (audit unknown then), and the suite exit sets `done` at naming (plan :83). Plan row 46 ("already fired: director_office is a setter room") assumes both were known at entry, and row 48 names only the archives and break room. Fix: say so in rows 46 and 48 (the cost is a lost scene, nothing false), or accept it as the same class as the allowed route.

## M2: KO or hostile in the lobby or at the locker: closed

- Exits for `nightshade_ko` and `nightshade_hostile` from `lobby` and `locker` set `done` (plan :79-81). They sit on ATHENA, and mappings are not skipped for KO or hostile owners (npc-manager.js:1994-2045 has no such test).
- Both ATHENA barks are `onceOnly` with `!nightshade_ko && !nightshade_hostile` (plan :75). Beats carry the same guard (plan :68). The default 5000 ms cooldown is per handler (npc-manager.js:1997), so it does not interfere.
- HaX leaves only on `locker`, returns on `done` with `!hax_ko` (plan :99-100). A lobby KO never moved her, so the walkIn is harmless. Pass.

## M3: searched-locker beats record no tip-off: closed for (c1-c4), but see major 1

- (c1-c4) set only `ns_move: 'done'` (plan :71). No other mapping in the plan writes `nightshade_tipped_off` for them. Pass.
- **MAJOR 1: beat (a) writes the tip-off at the beat, so the debrief line and the erb:265 credit go false on the commonest route** (plan :69, :82; erb:265; m08_closing_debrief.ink:227-229). (a) sets `nightshade_tipped_off: true, tipoff_source:'archive'` when he starts for the locker. A player with audit and clock walks through the lobby (beat (a): `locker`, tipped off) and goes straight north to the Director. He names Nightshade, and `mole_identified` with `ns_move === 'locker'` sets `done` (plan :82). The tidy cannot run: both latches keep `mole_identified !== true` (erb:766, plan :84-86). So `nightshade_tidied` is false, the locker is full and the player holds everything. The debrief still says "he knew we were coming before we came. Whatever he had time to clear, we will never see now" (debrief:227-229, the plan's else line), and the credit shows "NIGHTSHADE: Tipped off before he was named" (erb:265). Neither is true: nothing was cleared and the player did nothing. A KO at the locker (chat mapping 800 ms after entry) leaves the same state.
  - Fix: beat (a) sets only `ns_move: 'locker'`. The tip-off is written where something actually happens: the tidy at the locker sets `{nightshade_tidied, nightshade_tipped_off, tipoff_source:'archive', ns_move:'done'}` (the confrontation's archive line, plan :128, then stays true); outcomes A and B record their own cost (they already do, via `clearout_outcome`), and the debrief block (plan :131-135) and a credit key on `clearout_outcome` as well as `nightshade_tipped_off`, not nested under it. (b) is the same: with an earlier tip-off the old else line only reads true when something was cleared, so give it the same guard or accept the pre-existing wording.

## M4: choice B and m09: closed (one minor)

- B sets only `clearout_outcome: 'let'` and no `nightshade_tidied` (plan :113, :116). Latches that set `tidied`: the early one needs `ns_move` outside `lobby/locker/done`, the locker one needs `ns_move === 'locker' && clearout_met !== true`. After the chat, `ns_move` is `done` (plan :93-94), so neither fires. Export list (erb:3133-3140) carries `nightshade_tidied` and not `clearout_outcome`.
- Every m09 reader is true for A, B, both tidies, searched and clean:
  - m09_briefing.ink:57-61 and :69-73: tidied false gives "go-bag held a one-way ticket to Helena". Under B it held it until he moved it to his coat. True.
  - m09_sorensen_door.ink:59 and m09_sorensen_hatch.ink:127: tidied false gives "the Social Fabric letters", no m08 claim.
  - m09_phone_agent0x99.ink:374-379 and m09 erb:349, 612-621, 869-870: all keyed on `m08_nightshade_tidied`, false for A and B.
  - m09_closing_debrief.ink:271-287: "derek_file and not tidied" and the `Nightshade's copy` lines. No claim about the locker.
- "Cleared unseen" is only said when the tidy latch fired, and that needs `clearout_met !== true` and no chat. A player who stands in the lobby beat and follows him opens the chat on entry (plan :92).
- **minor 2 (race):** the locker tidy runs 15 s after a seven-room entry, and the chat opens 800 ms after break-room entry, setting `clearout_met` only then (plan :86, :92). A player who enters the break room 14.2-15 s into the window sees him at the locker, then the tidy fires first, sets `tidied`, and he walks out. m09 would say "cleared before we reached it" after the player saw him. Narrow, but cheap to close: also fail the tidy when the player is in `break_room`, or set `clearout_met` by a zero-delay mapping on entry.

## The planner's two calls

- (a) The 15 s wait: reasonable. Read closely, the timer starts only on the player's next entry into one of the seven rooms, so a player who follows him lobby, lab, break room never starts it and always meets him. The 15 s matters only for a player who has gone to ops or the Director. Proof item 11 should also cover the 14-15 s edge (minor 2). Wording in "Calls taken" could say "follows him directly, or returns within 15 s".
- (b) `clearout_outcome` not exported: nothing is lost that m09 reads. No m09 line depends on A or B. What m09 lacks is an echo (A: ENTROPY warned; B: the papers left with him), which is flavour, not a contradiction. Fine to leave. If a later pass wants an echo, it needs an m09 edit and the m09 owner.

## Severity

| Severity | Items |
|---|---|
| Blocker | none |
| Major | 1: beat (a) tips him off at the beat; naming straight after gives a false debrief line and credit |
| Minor | 1 skip route (audit read in the Director's office); 2 tidy race at 14.2-15 s |

## Verdict

**Revise.** M1, M2 and M4 are closed against the code. M3 is closed for the searched-locker beats, but the tip-off that (a) writes at the beat makes the debrief line and the erb:265 credit false when the player names him before the clear-out happens (major 1). The fix is small (move the tip-off write to the point where something is cleared, and key the debrief and credit on the outcome).
