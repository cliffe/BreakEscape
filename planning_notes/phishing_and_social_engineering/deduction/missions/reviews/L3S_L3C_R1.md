# L3s + L3c review, round 1 (EH lodge)

Reviewer: Opus 4.8 (opus48, CVP), read-only. Date: 2026-12-03.
Commits: **L3s `8e5cfe952`** (secretary pretext line + lure text) and **L3c `15ab060c3`**
(handler lines, lost-property hand-overs, R2 minors). Game kind: SAFETYNET Eldritch Hacker
deduction; pulp cosmic horror; teaches social-engineering awareness; fun and educational, not hard.
Plan: `EH_LODGE_PLAN.md` rev 8.1. Disk note: `/data` at 1.4 GB free; review done with `git show`
and the working tree only, no exports or worktrees.

## Verdict

**PASS. No blockers, no majors.** Four minors, three of them pre-existing or cosmetic. All static
checks clean: 0 validator errors, dialoguelint/inkcheck/loopcheck clean, DL8 unchanged.

## 1. Teaching value of the pretext (`ded_l_secretary_line.ink`) — good

- **A plausible approach works.** Two steps: name the firm (`claim_alarm`, sets `eh_called_alarm`),
  then give the on-site reason (`give_code`, the choice gated on `{ eh_called_alarm }`). Only then
  does Siobhan read the code. Models a realistic two-beat pretext.
- **Weak/pushy approaches get believable, instructive refusals.** `refuse_pushy`: "they can ring me
  on the number on our contract… I'm not reading it back to a voice I can't place." `refuse_cold`:
  "I'll call the firm to check." Both model the right defence — place the caller, call back on a
  known number. Truthful, in-character, not preachy.
- **Re-askable, safe-first.** The Saltgate pretext choice is sticky (`+`), so the attempt can be
  re-made; `give_code` stays available once `eh_called_alarm` holds; a safe "Sorry, wrong number."
  exit is always present.
- **The code is never free text and is gated properly.** `3917` appears only inside `give_code`,
  reached by a choice gated on `eh_called_alarm`, and the code line itself is wrapped in a second
  `{ eh_called_alarm: … }` block. DL8's `code_given?` scans free lines of opening-room NPCs; the
  gating keeps it off a free line, and the validator confirms it (key safe stays closed, 0 errors).
  The PIN matches the fiction: `scenario.json.erb:358 "requires": "3917"`, and the card inside
  (`lodge_office_card`) opens the office (`:1967`). Chain consistent.
- **Fictional only.** "Saltgate Security Systems" is an invented firm, `3917` an invented PIN, the
  call-back procedure is generic good practice, and there is no domain or real brand in the file.

## 2. The lures (`scenario.json.erb` ~3859–3911) — good

Four pretexts, each fitting its target's interest: forum-hosting renewal (host), a Members' Night
prize draw (raffle), a private collector asking about `{stock}` (dealer), tide tables ready to
collect (pilot/occult). Two asks capture credentials in-world ("sign in on the host's page with your
forum login", "reply on the dealers' board… with your usual login"). All clearly fictional, no real
brand or domain. The `part`/`slots`/`urgency` schema and the credential-capture ask style match
shipped SE missions (`lab_social_engineering`: "Please sign in to the portal to view it";
`ca02_cv_lures`, `ca04`, `ca06`, `ca14`). Consistent.

## 3. The handler lines — good

New lines are deadpan (d12), truth-only and short. The wrong-report line ("That wrong name has done
the rounds. Expect them to be tidier from here.", 13 words) states a consequence without naming a
culprit — no answer leaked. The seven `sendTimedMessage` tool intros are in the same dry voice
("A door that asks for part of you is rarely good news."). dialoguelint: handler max 24 words, timed
texts max 19 — under the 25-word rule.

## 4. L3c mechanics

- **`npc_returned_post` really carries `data.playerNearby`: CONFIRMED.** Emitted at
  `public/break_escape/js/systems/npc-needs.js:1618` and `:3921` as
  `npc_returned_post:${id}` with `{ npcId: id, ...this._playerProximity(id) }`; `_playerProximity`
  returns `{ playerNearby, playerDistance }` (`:4234–4237`). The eventMapping `condition:
  "data.playerNearby === true"` is resolved by `safeEvaluateCondition`
  (`public/break_escape/js/systems/npc-manager.js:25`, `resolveLHS` `:59–60`), called from the
  mapping gate at `:1605`. The five wary mappings (Menon/Oduya/Wrona/Quayle/Hargreaves) are wired
  correctly; a returning NPC only goes wary if the player is actually near their post.
- **`_met` re-entry restores state correctly.** On reload the story restarts at `start`;
  `{ x_met: -> hub }` then routes to `hub`, whose greeting branches on persisted VARs:
  `*_named` (+ the `right_guilty` outcome variant), `deduction_verdict == "trust"`, `*_wary`, else a
  varied greeting. Every branch keys off a scenario/ink VAR that the save persists — the same
  persistence the `_met` guard itself depends on — so named, wary and favour/trust states all come
  back. The guards compile and loopcheck clean.
- **Show-me once-only is still fine for DL8.** The five show-me choices changed `+`→`*` so a refusal
  while wary/named no longer lets the player re-ask forever. DL8 reasons over scenario-level grants
  and gates, not ink choice markers, and L3c changes no facts, triggers, routes, locks or codes
  (only bark/observation/debrief text and the event pattern). The opening set is therefore identical
  to L2's proven state. Re-run confirms it: **11 opening facts; of 5 counted suspects, 2 decided,
  0 guilty, 3 open** (minOpen = ceil(0.5×5) = 3, met; maxGuilty = 0, met) — no DL8 error.

## 5. House rules / static checks

- `inklecate -c` on all ten changed ink files: **OK** (all compile).
- `validate_scenario.rb … --strict-social --no-graph`: **0 errors (0 known), 73 warnings.**
- `dialoguelint scenarios/eh_lodge/`: **Totals by rule: none.**
- `inkcheck` (start) on all ten: **✅** (hubs report paths=0, i.e. loop back, as intended).
- `loopcheck` (start): **✅** on all (hubs loop indefinitely, no runtime errors over 200×6).
- Truth-only, no spoilers, re-askable: held (see §1, §3). "Not yet"-style safe decline always
  offered (see m2).

## Findings

| ID | Sev | File:line | Finding | Suggested action |
|----|-----|-----------|---------|------------------|
| m1 | minor | `ded_l_secretary_line.ink:57` (`refuse_pushy`) | New defensive line "they can ring me on the number on our contract" trips the validator's phone-call heuristic (warning #108: "contact has no call entry and no ring"). False positive — it is Siobhan telling the *caller* to call head office back, not a player call affordance. 0 errors overall. | Leave as-is (good teaching line) or reword to avoid "ring…number"; no known-failures entry needed (it is a warning, not ❌). |
| m2 | minor | `ded_l_secretary_line.ink` `hub` | The safe decline ("Sorry, wrong number.") is listed **last** among the hub choices, not first; the house convention favours offering the safe/decline option first. It is always available and re-askable, so this is ordering only. | Optionally move the decline choice to the top of `hub`. |
| m3 | minor | `ded_l_secretary_line.ink` `give_code` | After the case closes (`deduction_closed`), the pretext still yields the code — the `give_code` choice is not gated on `not deduction_closed`. Harmless (case over), but mildly odd. | Optionally gate `give_code` on `not deduction_closed`, or accept. |
| m4 | minor (pre-existing) | `ded_l_*.ink` VAR lines (warnings #109–118) | Ten "VAR assigned in ink and also a scenario global" warnings on the `se_intel_lodge_*` gossip-ring flags. Intentional cross-NPC design, not introduced by these commits, but the validator asks for a "// Synced scenario global" comment on each. | One-line comment per VAR would silence ten warnings; out of this slice's scope. |

## Notes

- The ward-charm → "lucky charm, a keepsake" rewrite is a genuine improvement: the old line implied a
  game affordance ("turns the first cold wave") that does not exist; the new text is honest.
- The shared working tree had unrelated doom-bar modifications (another agent); none touch
  `eh_lodge`, so the eh_lodge checks above are against the committed L3s/L3c state.
