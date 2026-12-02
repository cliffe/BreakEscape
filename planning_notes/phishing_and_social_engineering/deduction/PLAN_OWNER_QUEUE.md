# Plan text to update (for the plan owner; collected during the build)

The plan is the authority, but where the build deliberately changed fixed text, or found the plan stale, it is listed here to fold in one pass.

- §8 *room of a route*: the bare `#give_item` line is stale (a bare tag gives nothing, d8d07e130).
- §8 DL6 row "co-fires: none": its mutation also fires two DL32 errors (C2b part c).
- §8 DL30: the staged DL8 co-fire does not reproduce (C2b part b).
- §8 DL9 row: message text given for only some clauses.
- §9.1 / §4.9 fixture B: R1 deviations F7-F10 and the cabinet code on Tomás (`handovers/P10-K-B-ink.md`); `good/` mirror and `sim/fixtures.js:66` comment describe the old data (KB R2-2).
- §9.2 fixture A: A7's credits line names Okafor (breaks text parity) -> role line; "Velloran Codex", "Cornish coast", Dr Ifeoma Okafor.
- §9.3 fixture C: "SAFENET" typo in the route table; `revoke_card` at the verdict; `c_bedroom_opened`; `t_c_badge` re-keyed on cardId+targetId (E4 landed).
- §9.4 fixture D: R1 deviations (guard's log row "Seat 3B, car 3", brief phrasing, "the only thing Sato brought aboard"; `handovers/P10-K-D-ink.md`); "Saltmarsh Halt", "A. Sato".
- §10.1 P10-W row: no CSS `<link>` in show.html.erb (T6 pins the run-time link).
- §5.1/§4.1: `verdicts.when` is now required (lint decision X1).
- §9.3 fixture C: **design tell in the plan** — "both contacts carry" an influence block made the guilty contact the only one without it (KC R2 N1). Now "all three contacts carry" the same witness block and charged press. General rule worth adding to §7.1: identical *mechanics* per suspect (influence, charges, refusals), not just tone.
- §8 (C2b part d, 48030f35e): freed-code-after-a-wrong-call — test asserts no DL6/DL8 issue, but §8 says such a code counts as given freely: decide which. DL16 "also listening on `door_unlocked_by_npc`" tested as a lone trigger. DL10 carrier variant co-fires DL8 "1 of 4 guilty" — add to §8's co-fire list.
- Lint gaps deferred: DL8 global-writer trigger's object inside a closed container; F15 timer-route test (no small fixture with a timer).
- §9.4 fixture D: R2 route changes for mechanics parity (passenger topics grant nothing; clues on objects in each carriage; new tickets, `d_chen_case`, bag, umbrella; conductor topics 2 guilty + 2 clear; knockout warning before stop 1). Details in `handovers/P10-K-D-ink.md`. Same parity rule as C: identical mechanics per suspect.

- Plan §11.1 whole-fixture check: fixture D is sampled (3000 seeded walks; 200000 with `DEDUCTION_FULL=1`), not exhaustive, because its reachable state space exceeds 2^24 states and the walk's `Set` overflows; A, B and C are still walked in full, and the plan states are checked by name in the "plan state" test.
- §9.2 hand check (P10-K-A round 3): H+C+F and H+F cannot occur in play (Marsh's favour now follows the badge log); the plan's hand-check lines need the same note. Adding badge_log turns Delacroix clear in both, so they stay fact-set states in atoms.js; the byCount/decidedBy state gained code_note and badge_log (claim unchanged).

- Fixture A, KA-R4-1 (decided by the orchestrator, plan owner: accept): amend §9.2 (`DEDUCTION_IMPLEMENTATION_PLAN.md` lines 4654-4657, 4818-4821 and 4845). Both favour asks (Marsh, Delacroix) now come after the archive badge log; Okafor's count route H+C+F is gone (she falls to the camera only); the favour tests HaX's rule only for a player who skips the coats or reads the log first. T0-A bridges cover the coats-skipped (H+A) route so the backfire is still exercised.
- Invariant 9 (milestone R1 F1, F7, R2-2): the shared-file list must name the schema action `item` restriction (F2, 5718d5b0c), `validate_scenario.rb`'s `check_action_keys` (at/cost only under social/deduction, :3364) and `dialoguelint.mjs` (X9 phone/person boundary), and state that Phase 10b hooks E3 and E6 write state without an opt-in key (backward compatible: only for authors using the minigame; reviewed and live-checked) and that 10b landed before P10-R2 (user's 24 h parallel push).
- §9.1 / §11.6: "grant all twelve from the console" cannot work: console `grantFact` does not grant a withheld cell without a claim route (`social-intel.js:210-219`). Bridges play the real routes instead (T0-B bc158c359).
- §9.2 A3/A4 nudge how lines are stale: bridges pin Venn and Ishikawa by card after the coats; Delacroix and Marsh by counts after the badge log; Okafor by card after the desk (T0-A, ec51cae4d).
- Plan §8 DL3/DL30 (SC1 R2): a sanctioned way for a cell to be known only by count/elimination (no route) — today a cell needs a route, so SC1 earns Thorne at_nine from an after-close handler line plus an honest "elimination" place. Consider a `route: {via: "count"}` kind the server grants at disclosure only.
