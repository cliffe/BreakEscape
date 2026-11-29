# Deduction plan resync 2026-11-26: orchestrator handoff

**Done (2026-11-26).** All slices were joined into the plan, checks 1 to 12 below were carried out, and the
plan's §14 moved to `PLAN_REVIEW_HISTORY.md` so the plan stands alone. Current state: `RESUME.md`. The
rest of this note is kept as a record.

User's request (26 Nov): review and update `DEDUCTION_IMPLEMENTATION_PLAN.md` against the current code
base, and make sure the feature is a safe opt-in for new scenarios. Plan only; nothing is built. No
commit was asked for; main is a shared tree and side sessions do not commit on main, so the result stays
uncommitted and that is flagged to the user.

## State

- Review done: `RESYNC_2026-11-26_{ENGINE,RUNTIME,BOARD,VALIDATOR,FIXTURES,PROCESS,OPTIN,GAPS}.md`
  (base `074362dee..6d67f6c51`). Reviewer brief: `RESYNC_2026-11-26_BRIEF.md`.
- Decisions D1 to D19: `RESYNC_2026-11-26_WRITER_BRIEF.md` (the authority for the update).
- The plan file itself is **still the 3 Nov original**. The update lives in slices under
  `tmp/deduction_resync/` (git-ignored): `part1.md`, `part2a.md`, `part2b.md`, `part3a.md`, `part3b.md`,
  `part3c.md`, `part4.md`, `part5.md`, `part6a.md`, `part6b.md`, `part6c.md`, `part6d.md`, `part7.md`
  (§14, untouched). `ORIGINAL.md` is the untouched plan; `part2.md`, `part3.md`, `part6.md` and the
  `*_before_split.md` files are stale, do not join them.
- Written: all slices except **part6a (§10)**, whose Sonnet writer is still running (it continues from
  `<scratchpad>/part6_handover.md`).

## Join order

`cat part1.md part2a.md part2b.md part3a.md part3b.md part3c.md part4.md part5.md part6a.md part6b.md
part6c.md part6d.md part7.md > DEDUCTION_IMPLEMENTATION_PLAN.md`, after the checks below.

## Checks and fixes still to do before or at the join

1. part3c: the "Closed route" row (and nearby) renamed the public global `deduction_faded_<fact>` to
   `ded_faded:<fact>`. Public globals (`deduction_closed`, `deduction_verdict_<s>`,
   `deduction_faded_<f>`, `deduction_favour_<s>` …) are what ink, gates and trigger conditions read and
   stay; `ded_*` is the runtime's private record. Put the public name back where a place's `closed`
   global or an ink/gate read is meant.
2. Grep the joined file for leftovers: `deduction_state`, `scenario_triggers_fired`, `pendingHostiles`,
   `deferHostile`, `ded_ph`, `pendingNudges`, `itemId` beside `remove_item`, `Source Sans`, `✦`, `✗`,
   `db:seed` (only "no global db:seed" allowed), `shared tree` commit wording, `§11.0`, finding ids
   (`ENG-`, `RUN-`, `BRD-`, `VAL-`, `FIX-`, `PRC-`, `OPT-`, `GAP-` followed by a digit), "resync" outside
   the header status paragraph, §13.7 heading and §14.
3. Cross-references: every `§4.10`, `§10.1` exit gate, `P10-S`, `DL30`, `T0`–`T9` mention resolves;
   the triggers packet id used in §11.7 ("P10-D") matches §10.1; T2/T3/T4 owners in §4.10 and §11.7
   agree; fixture A's close hint is "Message HaX when you're ready for the sanctum." in both §3.8 and
   §9.2; §13.6's reworded door-log row does not contradict Q11 in §13.1 (Q11 unchanged; `ops-log`
   minigame exists at `public/break_escape/js/minigames/ops-log`).
4. Add to §8 (DL16): a warning when one event grants the same fact from both an event mapping's
   `actions` and a trigger.
5. Add to §12 as a first-wave spike: a favour's item removal on reload depends on the runtime listener
   being armed before restored pickups re-emit `item_picked_up` (they emit before `game_loaded`);
   unproven until the spike passes.
6. Check `ded_ran:<token>` is cleared on retry consistently (§4.5 table vs §5.5).
7. Diff each slice against `ORIGINAL.md`'s matching range to confirm headings and section order are
   intact (`grep -n '^## \|^### '` on the joined file vs the original, plus §4.10, §13.7, §13.8).
8. Append to §14 (part7) one entry "Main resync, 2026-11-26": the eight review files, counts by
   severity, decisions D1–D19 in a line each, what was not re-checked (fixture assets; lockpick/PIN/
   dusting/RFID/timer behaviour; most line-number pointers), and the open items.
9. Update the header's status line if part1 did not (resynced at `6d67f6c51`, ready to build from
   wave 0, nothing built).
10. Rewrite `deduction/RESUME.md` (status, what changed, open with the user, how to start building:
    own branch and worktree, `docs/agents/DEDUCTION_BUILD_BRIEF.md`, hashes to AC0).
11. `APPROVAL_LOG.md` AP-1: recommendation changes from "Defer" to "Approve before any real mission with
    a scored solved task; packet P10-S; costs nothing because the runtime never reads `solution`".
    Status stays Pending.
12. `git status` afterwards: only the plan, RESUME.md, APPROVAL_LOG.md and the new `RESYNC_2026-11-26_*`
    files under `deduction/` should be changed or new.

## Open with the user (also in the plan's §13.8)

- AP-1 (strip the answer key server-side).
- Whether the `ops-log` door log changes the Q11 answer.
- Suspect headshots on the board (adopted from the UI rules).
- "Go back" as a second button on the final-call confirm (kept; "X closes, no Cancel" may forbid it).
- Whether Eldritch Hacker counts as inside the campaign for the `creditsTheme` rule.
- Sign-off page answers still not folded in (old RESUME.md).
- Recommend a confirmation review round of the rewritten plan (opt-in contract and server touchpoints
  on Opus) before building; not run in this pass.

## Gotchas

- Writers over ~65 KB of plan text ran out of context before editing; keep slices under ~35 KB.
- The working directory drifts after `cd` in Bash; use absolute paths.
- Do not open subagent transcript files.
