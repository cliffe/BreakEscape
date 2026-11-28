# ca16 plan review, round R1

`erb` = `scenarios/ca16_insider_risk/scenario.json.erb`; `model` = `public/break_escape/js/minigames/episode-runner/episode-model.js`; `script` = `docs/video/scripts/ca16_trailer_script_r2.md`.

## Findings

| id | Sev | Finding | Evidence | Suggested fix |
|---|---|---|---|---|
| B1 | Blocker | The attacker is an outsider holding three staff logins. That is account takeover, not insider risk as the episode and trailer card define it. One login comes "from a reply to the offer", but in the episode a reply brings pressure and sign-in prompts, not a login. The scene ignores those prompts. | plan §3; `erb:5`, `:668`, `:301` | Play the buyer earlier: choose who to approach and what to ask for (a borrowed login, a list sent home, paid access); see which ask lands and whose name is recorded. No held logins. |
| B2 | Blocker | The pick teaches "use the login whose routine hides the export": an evasion tip for staff who can borrow logins. "You were never there" overstates it; logs carry time, device and place, and an off-pattern export stands out. | plan §3 | Keep only the pattern already in the episode: an action is recorded under the login used (`erb:672`). |
| M1 | Major | Guessable and dry: one login has no access, one "has never exported", one exports weekly. No decoy has "the most access", so the claimed trap is absent. One click on eight rows. | plan §3 | Let the player try each option; add a tempting wrong one. |
| M2 | Major | Works against "unusual is not the same as wrong": the claims handler is caught for standing out, and the player picks a colleague to take the blame. | plan §3; `erb:645` | The wrong name on the record should be the lesson, not the reward. |
| M3 | Major | Muddle not cured. The scene feeds nothing: `flipBeat` stays `outside_offer`; form and inbox never mention the export. Beats run Borrowed, rumour, Bought, Carried, so the spine is split and out of order. Unseen names and the second borrower remain. | `erb:456-524` | Order Borrowed, Carried, Bought, rumour; carry the scene's outcome into the flip or debrief. |
| M4 | Major | The define card quotes ink line 57. Line 58 is the "someone's leaving" line the trailer dropped, so the plan protects the wrong sentence. "ink :67" for Niamh's ask is wrong too (bark, `erb:1014`). | `ink/anjali_rao.ink:57-58`; script line 104 | Correct both pointers. |
| M5 | Major | The card heading is the counter "Choice {n} of {total}", on screen in every pick shot, not "if". The `t09` spec scripts five choices and hides "the other four" montage cards; recorded `t03`/`t03b` fallbacks show "of 5". Unstated. | `consequence-sandbox.js:28,109`; script lines 182-202 | State it; amend `t09` or keep five beats. |
| M6 | Major | A `scene` stage before `mistake` changes the `t09` entry ("Start, Make the choices"), renumbers the step strip the script keeps as filmed, and makes welcome line 60 ("Make this week's calls first") false. Recorded `t04`, `t05`, `t07` predate it. The table says "Unchanged". | `step-strip.js:14,57`; script lines 148, 194 | Add rows for entry, strip and line 60. |
| M7 | Major | `log-filter` pick mode is a new minigame: it reads `params.sprite.scenarioData` and is built round one anomaly row, lookups and tabs. | `log-filter-minigame.js:10-27,188` | Build a small new scene. |
| M8 | Major | Card headings are unsupported: beats hold `situation` and `options`; the heading slot is the counter. Unknown stage ids are dropped silently and the validator has no `scene`. | `consequence-sandbox.js:7`; `model:233`; `scripts/validate_social/awareness.rb:739` | List as engine work with tests. |
| M9 | Major | "Authorised exercise" stays in the brief; only `scopeNote` is reworded. | `erb:5`, `:629` | Reword all three, keeping the definition. |
| m1 | Minor | No kit generator exists; Darren's ink is hand-written. | `scenarios/_office_kit/ink/darren_price_ambient.ink:76` | Say "edit and recompile". |
| m2 | Minor | The stage-order "lint" is a comment; none found. | `model:31` | Do not rely on it. |
| m3 | Minor | §8 adds a Niamh line; §6 says her ink is unchanged. Anjali's sign-off has no pointer. | plan §6, §8 | Reconcile. |
| m4 | Minor | Spine words compete with the trailer chips (by accident, careless favour, on purpose); the trailer never shows the new scene. | script line 142 | Reuse the trailer's words. |
| m5 | Minor | Prevention is all existing material. | plan §4 | Tie Niamh's outcome to the scene. |

Recorded: `t01`–`t08` and `b` variants. Not recorded: `t09`, `t09b`, `t04c`, `t04d`, `t05c`, `t05d`. v29 and v30 stay true. Step-strip visibility in the `t04` frames was not viewed.

## Rubric

| | Plan | Mine | Why lower |
|---|---|---|---|
| F1 | 3 | 2 | Opens on a table |
| F2 | 2 | 1 | One guessable pick |
| F3 | 2 | 1 | The pick changes nothing |
| F4 | 2 | 1 | Cast unchanged |
| F5 | 3 | 2 | |
| F6 | 2 | 1 | |
| O1 | 3 | 2 | One step shown |
| O2 | 3 | 2 | Reasoning is evasion |
| O3 | 3 | 2 | Existing material |
| O4 | 3 | 2 | Player frames a colleague |
| A1 | 2 | 1 | B1, B2 |
| A2 | 3 | 1 | B2 |
| P1 | 3 | 2 | Existing beat |
| Total | 34 | 20 | Bar is 26 |

## Judgement

The tidy-ups are sound; the attacker scene is the wrong one.
It casts an outsider, rewards blending in and connects to nothing after it.
The trailer table misses the counter, the entry path, the step strip and cites the wrong ink line.
Engine work is larger than stated: a new scene, a heading field, validator support.
Rewrite §3 and §7 before R2. The plan otherwise covers every required section.
