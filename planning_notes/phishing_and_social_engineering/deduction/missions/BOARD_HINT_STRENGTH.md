# Board hint strength: the lodge (design proposal, 2026-12-03)

Status: proposal only. No code or scenario change yet. Owner sign-off wanted on §6.

**Problem.** In `LODGE_PERSONA_CAREFUL_1.md` the board "leans toward doing a fair share of the thinking". It
names four aids. The lodge already has `"countsView": "grid"` and `"nudge": false` (`scenario.json.erb:4198-4199`,
502112227), and the careful run was played with them, so the FUN_AUDIT item 1(a) fix did not cover these four:

| Aid | Where it lives | What it gives away |
|---|---|---|
| A1 Profiles as checklists | `deduction.profiles[].text` and repeated in `scenario_brief` | The exact clue labels and the AND, plus the Menon trap ("the handle alone proves nothing") |
| A2 Star "cult sign" | `clues.*.marked: true` (sigil, tattoo, DeepOne) and `markedLabel` | Which clue types matter, before the player reasons it out from the profiles |
| A3 Counts grid | `countsView: "grid"` (pips **and** the names it was found on) | Who has the clue already found, so the "who has the other one" step is a lookup |
| A4 Handler names her | `ded_l_handler.ink:330` "The Drowned Star, and it's Harriet Quayle's." | Confirms the call before the player makes it |

**Keep in mind.** The same report calls the count step "genuine deduction and felt good", and FUN_AUDIT §1 calls
counting "the clearest win in the evidence". So we weaken A3; we do not remove it. Fun, not hard, still rules.

## 1. What to do with each aid

| Aid | Verdict | Change |
|---|---|---|
| A1 | **Rewrite** | Profiles are in-world lore, not checklists: each one maps to exactly one rule, in words a careful player has to translate into card labels (§3). The shared-login warning is cut from the profile; it can be found in play (Quayle's gossip "Ravi lent her the login", the forum's DELPHINE-PHONE). |
| A2 | **Delay** | Hide the star while you play. Show it after the first rung of the hint ladder (§2), and always in the debrief, where it teaches ("these were the circle's signs"). |
| A3 | **Weaken** | Pips only, without the found-on names. You still see "Codex leaf ●○"; you look at your own cards to find out whose it is. The arithmetic stays the player's. |
| A4 | **Rewrite** | The handler talks about the object and the choice, not the verdict (§4). |

**What a stuck player gets instead: a hint ladder.** Each rung unlocks by **time, a wrong call, or a request**,
whichever comes first. Every rung explains *how to look*, never *who*, which follows FUN_AUDIT item 6.

| Rung | Unlocks when | What appears |
|---|---|---|
| 0 | Always | Handler "Where do I start?" (already there). Profiles in lore form. Pips without names. |
| 1 "Read it plainly" | You ask the handler ("Help me read the brief."), **or** 15 game minutes after the briefing, **or** after your first wrong call | The handler gives one plain line per profile (the old checklist sense, spoken, in her voice). The star appears on the board. |
| 2 "Count it" | You ask again after rung 1, **or** 10 more minutes, **or** after a second wrong call | The summary nudge appears ("You could settle <n> more of them now."), which is nameless. The grid gets its found-on names back. |

The board never names who is ready. The handler never names a suspect before a call.

## 2. Per-mission settings and keys

These are per-mission settings. The engine defaults stay as they are now (star shown, grid with names, summary
nudge), so SC1 to SC7, fixtures A to D and their tests do not move. The lodge opts in.

| Key | Status | Lodge value | Meaning |
|---|---|---|---|
| `countsView` | existing; **new enum value** `"pips"` | `"pips"` | Pips only. The found-on names come back when `countsNamesWhen` holds. |
| `countsNamesWhen` | new, optional condition string | `"globalVars.lodge_hint_rung >= 2"` | When the pips view also shows names. Absent means never (with `pips`). |
| `showMarked` | new, boolean or condition string, default `true` | `"globalVars.lodge_hint_rung >= 1"` | View only: the solver, `markedAtLeast` and the debrief still read `marked`. The debrief always shows the star. |
| `nudge` | existing | `"summary"` (was `false`) | Unchanged meaning. |
| `nudgeWhen` | new, optional condition string | `"globalVars.lodge_hint_rung >= 2"` | Shows the nudge only while the condition holds. Absent means always. |
| `markedLabel` | existing | `"cult sign"` (keep) | No change. |
| `timers[]` | existing (`delayMs`, `startOnGlobal`, `setGlobal`, `condition`, as in ca16) | two timers | `lodge_hint_t1`: starts on `eh_briefing_done`, delay 900000 ms, condition `!(globalVars.lodge_hint_rung >= 1)`, sets rung 1. `lodge_hint_t2`: starts on `lodge_hint_r1`, delay 600000 ms, sets rung 2. |
| `stakes.onWrongGuilty` | existing | add a `set_global` effect | Raises `lodge_hint_rung` by one (or sets `lodge_hint_r1`/`r2` flags if the effect cannot add). |

Condition strings use the grammar the stakes rows already use (`globalVars.x >= n`, `&&`, `||`). The ladder needs no
new runtime: it only needs the board view to read two conditions (`showMarked`, `countsNamesWhen`) and `nudgeWhen`.
If a numeric rung cannot be written from timers, use two booleans, `lodge_hint_r1` and `lodge_hint_r2`, and test
`globalVars.lodge_hint_r1 === true`. Schema: add the three keys and the `"pips"` enum value at
`scripts/scenario-schema.json:1977-1979`. The validator should warn if a condition names an unset global.

## 3. Profile rewrites (lodge)

The rule data (`rule`) does not change; only `text` changes. Each rewrite must still have **one** fair reading. The
test: three fresh readers (Haiku) each turn the text into card labels; all three must reach the rule.

**Sworn**
- Before: "Anyone who carries the Drowned Star sigil is sworn to the circle."
- After: "The sworn keep the Drowned Star about them. None of them would go down to the water without it."

**Scribe**
- Before: "Anyone who posts as DeepOne and holds a leaf of the Codex, or a copy of one. The DeepOne login has been shared, so the handle alone proves nothing."
- After: "The scribe writes for the circle as the Deep One, and keeps the Codex close: a torn leaf, or a copy made by hand. Words can be lent. The Codex is not."

**Tidemarked**
- Before: "Anyone with the wave tattoo who was at the vestry door when the tide bell rang at 21:13 and it was opened."
- After: "The tide marks its own on the skin. When the bell rang at 21:13, one who bears the wave stood at the vestry door to let the water in."

`scenario_brief` (line 58) repeats the three old profiles and adds "A clue shown as a cult sign ... is a mark the
circle leaves". Replace both with the three new texts. Change the cult-sign sentence to: "Some things here are signs
the circle leaves. A sign alone proves nothing: hold each person up against the whole profile."

Handler rung-1 lines, which keep the plain sense for anyone who asks:
- "Sworn: anyone with the sigil on them. That one is the whole test."
- "Scribe: the DeepOne handle *and* a Codex leaf or a copy. Either one on its own proves nothing."
- "Tidemarked: the wave tattoo *and* standing at the vestry door at 21:13. Both."

**Fix this first (it is a blocker):** the debrief tells Quayle's caller "they matched Sworn, not Tidemarked", but
she fits both (wave tattoo plus the vestry badge at 21:13). Vaguer profiles will lead more players to pick
Tidemarked. Any profile she fits must be graded right, or Tidemarked must be accepted for her.

## 4. Handler line (`ded_l_handler.ink`, knot `sigil`)

- Before: "The Drowned Star, and it's Harriet Quayle's. What do you want to do?"
- After: "A Drowned Star, in a members' lodge. Whoever carries one has made their choice. Check it against the board, then tell me what you want done."
- `sigil_choice`: "Leave it and watch." stays. "Confront her now." becomes "Confront whoever carries it." The watch reply
  "She still needs naming" becomes "Whoever carries it still needs naming before you go below."
- The confirms keep the name ("Name Harriet Quayle to her face? It can't be taken back."): a call this costly must
  say who it hits. Naming her at the moment of commitment is fine; naming her before it is not.
- Add hub choice `[Help me read the brief.]`, offered while `lodge_hint_rung < 2`. It sets the next rung and speaks
  that rung's lines. Recompile, run dialoguelint, and repin the handler's bridge assertions.

## 5. Risks for weaker players, and how to keep it finishable

- **More wrong calls.** Each wrong call is +27 tide. Mitigation: the first wrong call unlocks rung 1 at once, and
  the tide fall for a right vouch still stands. Budget: a weak player who makes one wrong call and then uses the
  ladder must still finish below the rite threshold. Check this in the sim (`sim/`) before shipping.
- **Lore read as riddles.** Mitigation: the three-reader fairness test in §3, plus the rung-1 handler lines that
  anyone can ask for at any time. Asking costs nothing. Do not charge tide for hints: that would punish the players
  who need them.
- **Pips without names feel like busywork.** Mitigation: card cells already carry the clue label, so finding the
  holder takes one look along the row. If blind play shows players giving up here, ship rung 2 sooner (5 minutes).
- **The careful player loses the star's teaching.** Mitigation: the debrief shows the stars and `clearReasons`
  ("Which clues clear them?") stays.
- **The ladder leaks by timing** ("hints arrived, so I must be missing something"). This is acceptable: it says
  how to look, not who.
- **Rollback is data-only.** Delete the lodge keys and the board is back to today's.

Success test (blind, after the build): careful persona 5/5 with rung 0 or 1 only, and reports "I worked it out".
Hasty persona finishes the finale with at most one wrong call. Time to first call about 15 to 25 minutes. Report in
the BC3 format next to `LODGE_PERSONA_CAREFUL_1.md`.

## 6. For the owner

1. Approve the three keys (`showMarked`, `countsNamesWhen`, `nudgeWhen`) and the `"pips"` value as engine
   additions with today's behaviour as the default. Size: S to M, Sonnet, with an opus55 review.
2. Approve the lore profile wording (§3) and the handler change (§4). Note that A4 removes a line d15=b
   currently relies on. d15 accepted the *file* leak; this changes only what the handler says aloud.
3. Ladder timings: 15 and then 10 game minutes (proposed). Tune them after the first blind run.
