# ca17 plan review, round R1

Paths: `EM` = `public/break_escape/js/minigames/episode-runner/episode-model.js`, `SD` = `public/break_escape/js/minigames/sort-drill/sort-drill-model.js`, `ERB` = `scenarios/ca17_acceptable_use_defend/scenario.json.erb`, `AW` = `planning_notes/phishing_and_social_engineering/awareness`.

## Findings

| id | Sev | Finding | Evidence | Suggested fix |
|---|---|---|---|---|
| B1 | Blocker | The stage lists name `scene` twice. `stagesFor` keeps each id once and done stages are tracked by id, so the undo scene never runs. | `EM:229-238`, `EM:573-577` | Two ids (`chain`, `undo`), or one scene that runs build then undo with the "you work here" turn inside it. |
| B2 | Blocker | The chain does not compose. Cards sit on different machines (Fatima's USB, Chidi's antivirus, Colin's laptop with Shauna's login) and the sample run line joins them as one laptop. The home-email card needs no way in to the depot. A1 must reach 3. | Plan s3, lines 25-35 | Put every card on one shared depot PC; drop home email from "Reach the file" or give it its own route. |
| M1 | Major | Wrong source of truth. The twin is built from fragments by a generator; the plan edits the erb only, so a regeneration undoes it. The drill lives in `e17/full_only.json`. | `AW/gen_e8_e17_shells.py:596-599, 987`; `AW/e17/defend.json:2-3` | Point changes at the e17 fragments and the generator; add a full-shell path for e17. |
| M2 | Major | A full shell reverses a recorded owner decision ("defend-only by the user's decision", no flip, one shell in both seeded courses). The plan lists it as routine risk. | `AW/e17/defend.json:2` | Make it the first owner question, with course listing, check forms, title art, kit ledger and TTS as costs. |
| M3 | Major | No pair-spacing rule exists: `drawRules` reads only `oneOfEachAnswer` and `newFirst`. A random 8 of 12 also splits pairs, losing the contrast. | `SD:152`, `SD:192-219` | Cards show in authored order (`SD:216`): interleave halves in the file and draw all 12, or add a `pairId` rule. |
| M4 | Major | The intro rules go and nothing replaces them, yet cards score against Tarrowby policy (rubric red flag: knowledge never taught). Yard photo, dated out-of-office and laptop-in-the-UK are cases where organisations differ. | Plan s4.2, s8; `ERB:475` | A policy sheet the player can open; per-card `acceptable` bins on disputed cards (`SD:111-116`). |
| M5 | Major | The ask-first hub has no stage, gate or cost. "Thirty seconds each" has no mechanism, so the player asks all three. It also answers the laptop-abroad card before the drill. | Plan s4.1, s6; `EM:36` | Force a choice (one question before a deadline) and say how it is sequenced. |
| M6 | Major | Thin variety: cards into slots, a card sort, then an inbox, in an episode already counted under sort drill. Slot labels give 2/1/2 answers; "Stay unnoticed" has one. | Plan s3; `SD:139-153` | Cards that plausibly fit two slots, or a different verb. Check whether `mistake` plus the montage flip covers undo before building a scene. |
| M7 | Major | Unsafe or false lines. "Any one would have done" is untrue when the week offers two ways in. Football "fits nowhere" implies streaming is harmless; unofficial streams carry malware. Antivirus off as "stay unnoticed" mixes prevention with detection. | Plan s3 line 36, s4 line 45 | "That run stopped here"; name the official broadcaster; relabel the layer "nothing checked the file". |
| M8 | Major | Blame. Kit staff present in the room are named on cards (Chidi twice) and Fatima's sample line is self-blame. The existing `ca17_react` knot covers a different lure and is replaced unmentioned. | Plan s7; `scenarios/_office_kit/ink/fatima_begum_ambient.ink:101-107`; `AW/office_kits/tarrowby_logistics.json` | Unnamed cards, reactions that name the missing layer; state the new synced global and kit JSON edit. |
| m1 | Minor | `flip` without a write stage has nothing to replay; stage order is linted. | `episode-runner-minigame.js:985-1030`; `EM:31` | Drop `flip`; put the turn in the scene. |
| m2 | Minor | The brief says "authorised exercise", against the framing rule once an attacker turn exists. | `ERB:5`, `ERB:402` | Reword in the new shell. |
| m3 | Minor | Line count omits on-screen run lines per link; `mission.json` still says 12 minutes. | Plan s7 | Count text lines; update duration. |
| m4 | Minor | Fallback `shredded-document` reads lock params and has one answer. | `shredded-document-minigame.js:50-64` | Drop it. |
| m5 | Minor | Photo and out-of-office pairs repeat ca14. | Plan s4.2 | Swap for acceptable-use cases. |

Pointers that hold: `EM:36`, `EM:692-721`, `SD:139-227`, `index.js:198-283`, `ERB:404`, `ERB:448-644`, six inbox items.

## Rubric (reviewer's projection)

| | Plan | Mine | Why lower |
|---|---|---|---|
| F1 | 3 | 2 | Brief and welcome come first |
| F2 | 3 | 2 | Slot labels solve the chain |
| F3 | 3 | 2 | Hub order changes nothing |
| F4 | 2 | 1 | Two reaction lines |
| F5 | 2 | 2 | |
| F6 | 2 | 1 | Four near-identical chains |
| O1 | 3 | 2 | Steps are abstract cards |
| O2 | 3 | 2 | The join between layers is false |
| O3 | 2 | 2 | |
| O4 | 2 | 1 | M8 |
| A1 | 2 | 1 | B2, M7 |
| A2 | 3 | 2 | M7 |
| P1 | 2 | 2 | |
| Total | 32 | 22 | Below the 26 bar |

## Judgement

The lesson and "take one card back" are worth keeping.
The chain as written is inaccurate and too easy, and the stage plan cannot run.
The plan does not stand alone on build: it misses the fragments, the generator and the defend-only decision.
The pairs improve on the present cards once policy is visible and pairs stay whole.
Not ready to build; needs R2.
