# ca11 plan review, round R1

`S` = `scenarios/ca11_misdirected_data/scenario.json.erb`, `M` = `public/break_escape/js/minigames/episode-runner/episode-model.js`, `R` = `episode-runner-minigame.js` beside it.

## Findings

| id | Sev | Finding | Evidence | Suggested fix |
|---|---|---|---|---|
| B1 | Blocker | A stage id cannot appear twice. `stagesFor` keeps each id once and `state.done` is a list of ids, so the second `scene` is dropped. | `M:229-238`, `M:573-578` | Two ids, or run the sender half as a pre-triage child of `defend` like the drill and concern form (`M:297`, `M:431`, `R:1294-1312`). |
| B2 | Blocker | The montage flip is built only from `mistake` beats, keyed by beat and option id. Delete the `mistake` block and it has no beats. "Montages keyed on whether the call landed" does not exist. | `M:786-805`, `S:507-524` | Cost a third engine item (flip source for scene outcomes), or use the non-montage flip (`M:845`) and say what sets `landed`. |
| B3 | Blocker | A step-away beat stores a boolean and a `Via` (lookup, carry, resumed). It cannot carry a three-way ink answer to the debrief. `stepAway: true` fires after `defend`; the plan puts Yusuf before the inbox. | `M:72-81`, `M:613-615`, `R:798-801` | A `stepAways` beat after the sender stage with a `doneGlobal`; ink sets a global; specify how the debrief reads it. Engine work, uncosted. |
| M1 | Major | The attacker puzzle is a matching task: the side page names the three fields and the player clicks the same three headings. | Plan §3 | Hide the rule. Let Payroll's refusals reveal it over the tries; make the row choice matter. |
| M2 | Major | The Yusuf choice is still obvious. "Wait and see" is a throwaway; "tell Tomasz now" is the episode's own habit line. | Plan §4.2, `S:501` | Make all three a form of reporting that differ in what or to whom, or give Yusuf a real pull ("Sam says it's deleted"). |
| M3 | Major | The story contradicts itself. The player sees "Payroll changed Yusuf's bank details", then the good ending says Payroll "refused". The sheet is "last month's" and also sent "Monday 09:10". The follow-up arrives by email at the desk though the attack was a call to Payroll. Three near-identical Sams. | Plan §3, §4 | One timeline: changed Monday, reversed before Friday if reported. Cut one Sam. |
| M4 | Major | Practitioner objections. An overtime sheet would not carry date of birth, next of kin and bank digits. A public page giving the phone identity check is implausible. Payroll changing bank details on three knowledge answers is the real control failure and goes unremarked. Mail clients show no "last mailed" date, so that cue does not transfer. | Plan §3, §4.1 | An HR export attached in error; the check on an intranet page inside the leak; Tomasz says Payroll now rings back on the number on file; cues are domain and external tag. |
| M5 | Major | Yusuf is miscast. His shared ink says "I keep an eye on security here" and he is the expert in ca11 today. The file serves many scenarios and the ca11 trailer takes. The existing printout beat is not mentioned. | `scenarios/_office_kit/ink/yusuf_demir_ambient.ink:9,28-33`; `S:706-760`, `S:811-824`; `tools/video/takes/ca11/` | Another desk colleague, or state the re-cast and the fate of the printout beat and takes. |
| M6 | Major | The twin cannot run this. `defendOnly` drops attack stages and has no step-away beats; the sender feedback replays a call twin players never saw. | `M:234`, `M:94` | Keep the stage out of `ATTACK_STAGES`; write standalone twin feedback. |
| m1 | Minor | No kit generator found. `_office_kit` is hand-written ink plus compiled JSON, guarded by tests. | `scenarios/_office_kit/ink/`; `test/js/social-awareness-office-kit.test.mjs` | "Hand edit, recompile, update kit tests." |
| m2 | Minor | "No audit or test wording", yet `scopeNote` and `strings.brief` say "Authorised exercise" and are not in the change list; nor are `flipHeading` and `conceptPanel`. | `S:399`, `S:493-494`, `S:503-505` | List every string that changes. |
| m3 | Minor | Taker mode is close to chip picking (concern form) and sender mode to toggles (privacy panel). The new minigame is justified only by the sheet view and the replay. | `concern-form-model.js:139-170` | Say so, and keep the replay. |
| m4 | Minor | Three prevention actions plus a six-item sort will overrun 14 minutes. No spoken lines are counted for the twin. | Plan §4, §7 | Drop an action or cut the inbox to four; recount lines. |

## Rubric (0 to 3)

| | Plan | Mine | Why lower |
|---|---|---|---|
| F1 | 3 | 2 | Brief comes first |
| F2 | 2 | 1 | Matching task plus a sort |
| F3 | 2 | 2 | |
| F4 | 2 | 2 | If M5 is settled |
| F5 | 3 | 2 | 14 minutes is under the band and unlikely |
| F6 | 2 | 1 | Nothing to retry once the rule is read |
| O1 | 3 | 2 | One attacker step, not two |
| O2 | 3 | 2 | "Why this target" is absent |
| O3 | 3 | 2 | One cue does not exist in real mail |
| O4 | 3 | 2 | Sender carries all the blame |
| A1 | 2 | 1 | M3, M4 |
| A2 | 3 | 2 | Shows a working identity-check recipe |
| P1 | 3 | 2 | The Yusuf choice is prompted |
| Total | 34 | 23 | Below the 26 bar |

## Judgement

Sitting in the wrong recipient's chair to find what the sheet is worth is a good idea and fits the brief.
The engine section is wrong in three places, each needing uncosted work.
Both player decisions can still be read at a glance, which is the complaint the rework exists to fix.
The story needs one timeline and a named fix for Payroll's process.
Not ready to build; rewrite §3, §4, §6 and §9.
