# ca17 Acceptable use: plan review R2

Reviewed: `ca17_PLAN.md` (R1 plan, "One PC, three gaps"), against the owner's brief, the engine, the generator fragments, the ca17 trailer script and the sibling plans (ca03, ca08, ca11, ca16). Every engine reference below was opened for this review.

Counts: **0 Blocker, 6 Major, 9 minor.**

Short names: `EM` = `public/break_escape/js/minigames/episode-runner/episode-model.js`; `ER` = `.../episode-runner/episode-runner-minigame.js`; `SD` = `.../sort-drill/sort-drill-model.js`; `SDV` = `.../sort-drill/sort-drill-minigame.js`; `S` = `scenarios/ca17_acceptable_use_defend/scenario.json.erb`; `AW` = `planning_notes/phishing_and_social_engineering/awareness`.

## Verdict

The plan has the right instinct (one shared PC, ordinary habits, several gaps lining up) and the right engine slot. Its attacker moment is a sorting task in disguise, its "take a card back" hands the player controls that belong to IT, and it rewrites content that the scripted ca17 trailer is built on. The R2 plan keeps the shared PC and the practice slot and changes what the player does with them.

## Major

**M1. The player never does anything an attacker does.** All eight cards are things staff did. The outsider has no action, the player picks three staff habits and presses Run. The brief asks for the attacker or scammer side put into action; rubric O1 asks for "a step an attacker would do" and what it gets them. As written this is choosing which colleagues' slips to combine, which is closer to an audit than to an attack, and an audit is the framing the owner ruled out.
Fix: make the player the outsider with their hands on the PC. They look round the desktop and take what the week left open.

**M2. The prevention is mostly not in a staff member's hands.** "Take one card back" lets a dispatch clerk undo the admin sign-in or switch protection back on. Those are IT's settings. The brief's third item is a prevention the player puts into effect, and O3 wants an action the player could take on Monday.
The cards are also not independent. Switching protection off and installing without a prompt both follow from the admin sign-in, so removing that one card should remove three. The plan treats each as separate, and a practitioner would object (A1).
The promise on screen does not hold either: with two cards per slot, taking one back always leaves another route, so "That run stopped here" is followed every time by "but here is another". The plan leaves the ending open ("lets the player take a second card back").
Fix: the player lives the same week at that desk and makes the calls that are theirs (install or ask, switch off or report, borrow a sign-in or ask for access, where the file goes, lock at lunch). The outsider's lunchtime then replays against those calls with a fixed rule.

**M3. Low challenge, and the same fact four times.** Eight cards, three labelled slots, two obvious duds, and nearly any pick works. A first-timer solves it on the first press, so F2 is 1, not 2. The free PDF converter then appears as a chain card, a Close-calls pair, the existing inbox item `e17_free_tool` (`AW/e17/defend.json`, message 6) and one of Nilesh's three questions. Password sharing appears as a chain card, a Close-calls pair, inbox item `e17_shared_login` and a Nilesh question. By the scored sections the answers have been shown twice.
Fix: one appearance in the attacker half, one in the practice, and leave the scored drill and inbox as they are.

**M4. The plan rewrites what the ca17 trailer films, and does not mention the trailer.** `docs/video/scripts/ca17_trailer_script.md:3` records a script through two review rounds with the narrator voiced on 23 Nov. It depends on:
- Nilesh's present welcome line, cached, used for the hook and the format shot (`:11`, `:16`). The plan gives Nilesh a new two-line welcome.
- Seven named cards from the present 22-card bank (`:14-22`); the take searches for a draw that holds all seven (`tools/video/takes/ca17/t04_sort_cards.mjs:2-4`). The plan replaces the bank with eight new cards.
- The shape "defend only, no attacker" (`:7`).
Fix: keep the welcome line, the bank and `drawCount` 9 untouched. Ask the owner whether the trailer goes ahead as scripted or waits to show the new opening.

**M5. Engine work the plan relies on but does not list.**
- "The launch panel carries the one-page rules, which the player can reopen." The sort drill has three steps and no way back to the intro (`SDV:112-118`, intro built at `SDV:128-158`). Reopening needs a view change and tests. The plan's fairness guard for the scored pairs rests on it.
- Nilesh's hub "opened on `kit_defend_done`". Fatima's reaction already fires on that global with a 1.5 s delay (`S:815-819`), and the kit note says the design relies on the host having no line there (`AW/office_kits/tarrowby_logistics.json:127`). Two voices would start together.
- A validator lint for the new practice block (the scene configs are linted per key, `scripts/validate_social/awareness.rb:80`, `:1927`) and a new reserved state key beside `drill` and `concern` (`EM:74-75`).
Fix: leave the drill alone so no reopen is needed; make Nilesh's question an ink-only re-talk with no mapping; list the lint and the state key.

**M6. Mechanic overlap with ca08.** ca08's takeover clock has the player place attacker action cards, run them, then replay the hour after the defender's choice. ca17's chain builder is cards into slots, a run, and a replay after the defender's change. Across the five plans those two would read as the same toy. ca11 (mark cells on a document), ca16 (timed replies) and ca03 (a call with look-ups) are clear of it.
Fix: no cards and no slots. A desktop the player pokes at, with no clock and no order.

## minor

- m1. `SD:216` is cited for "all eight are drawn". That line is the fill loop, which only runs when `drawCount` is below the pool size (`SD:196`). With eight cards and `drawCount` 8 the guard is false and the whole pool is returned in authored order. Moot once the bank is kept.
- m2. "Authorised exercise" is pointed at `S:5` and `S:402` only. It is also at `S:418` (`strings.brief`), and the text to change lives in `AW/e17/defend.json:193, 199, 218, 219` and `AW/gen_e8_e17_shells.py:605`.
- m3. "`mission.json`: duration 12 becomes 15" is a hand edit to a generated file. The minutes and the "about 12 minutes" description come from the generator's e17 block (after `AW/gen_e8_e17_shells.py:596`), and `durationTargetMin` sits at `S:401`.
- m4. Rewriting Fatima's `ca17_react` (`scenarios/_office_kit/ink/fatima_begum_ambient.ink:101-107`) costs a kit recompile, kit test changes and four new clips for no stated gain. Her lines are about the inbox's meeting-app item (`S:170`), which the plan keeps.
- m5. A USB stick "plugged in to copy a price list" does not by itself run anything on a current PC; a file on it has to be opened. The run line would need to say so. ca15 already has a stick beat with Fatima (`kit_ca15_stick_choice`, same ink file), so the stick is better left to ca15.
- m6. "Stays signed in as the accounts supervisor, whose password the shift shares" is two rules on one card (sharing a sign-in, leaving it open).
- m7. Four pairs in Close calls tell the player the split is four and four after the first two cards.
- m8. The step strip would read "Defend" (`.../episode-runner/step-strip.js:15`) while the player is the outsider. The launch panel copy has to carry the framing; the plan does not say so.
- m9. Rubric projection is generous: 30 claimed, about 26 on this reading (table below), which is the release bar exactly.

## Engine claims checked

| Claim | Result |
|---|---|
| `EM:36-37` stage ids and attack stages | Correct |
| `EM:234` defend-only drops attack stages | Correct (`EM:233-234`) |
| `EM:279-311`, `EM:412-446` drill and concern step code | Correct. The launch order is in `ER:1294-1312`, and the launch copy at `ER:878-880` |
| A defend-only shell can only hold brief, defend, debrief | Confirmed, `scripts/validate_social/awareness.rb:27`. So the practice slot inside defend is the only route for a one-shell episode that needs no new validator order |
| `SD:111-116` second acceptable bin | Correct (`SD:104-116`) |
| `SD:152` no pair rule in `drawRules` | Correct |
| `SD:216` | Wrong line for the claim (m1) |
| `alwaysScoresBin` | Correct (`SD:149`; set to `ask` at `S:451`) |
| `minigames/index.js:198-283` registrations | Correct; `sort-drill` at `:217` |
| Generator `:596-599`, `:987` | Correct. `AW/e17/defend.json:2` records the one-shell decision; `AW/e17/full_only.json` holds the drill (22 cards: 6 allowed, 12 not allowed, 4 ask first) |
| `S:475` intro lists the rules | Correct |
| Step-away beats for the Nilesh moment | Not available: full variant only (`EM:103`) |
| JS test harness copy lists | Correct that a new module needs adding |

## Rubric, R1 plan as written (projected)

| | R1 claim | This review | Why |
|---|---|---|---|
| F1 hook | 3 | 2 | A goal early, but the first act is reading eight cards |
| F2 challenge | 2 | 1 | Solvable on the first press (M3) |
| F3 agency | 2 | 2 | |
| F4 characters | 1 | 1 | |
| F5 pace | 2 | 2 | Three card tasks in a row |
| F6 replay | 2 | 1 | Other chains give the same lines |
| O1 goal and method | 3 | 2 | No attacker step is done or shown (M1) |
| O2 reasoning | 3 | 3 | |
| O3 transfer | 2 | 2 | |
| O4 tone | 3 | 2 | The whole first half is a list of what staff did wrong, even unnamed |
| A1 accuracy | 2 | 2 | Dependent cards (M2), the stick (m5) |
| A2 safe takeaway | 3 | 3 | |
| P1 practice | 2 | 2 | |
| Total | 30 | 25 | Release bar is 26 with no zero |

## Length and cost versus value

Fifteen minutes is fine. The cost is a new minigame, a new defend step, eight new drill cards with reasons, a kit ink change with tests and 14 clips, plus the trailer work M4 implies. The value is a three-minute moment that scores 2 on the heading it exists for (O1). The same engine cost can buy a moment where the player acts as the outsider and then as themselves, with the drill, inbox, kit ink and trailer left alone and fewer clips.

## Cross-plan note for the orchestrator

- Stage name: settled by the batch as `play`, with ca11's block shape. For ca17 that has a consequence the R1 plan did not face: `play` is an attack stage, a defend-only shell drops attack stages (`EM:233-234`) and may only list brief, defend, debrief (`awareness.rb:27`). The R2 plan therefore changes the one shell's variant to full and keeps its ids, and offers an all-in-defend fallback to the owner.
- ca11 and ca17 both need the generic practice step inside defend. It should be built once, by whichever lands first.
- ca15 (shadow IT) and ca19 (malware and updates) were not read for this review. Both may cover unchecked software, which ca17's converter touches.
