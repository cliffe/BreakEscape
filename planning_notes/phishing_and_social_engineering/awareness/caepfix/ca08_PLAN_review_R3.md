# ca08 "After the click": plan review R3

Reviewed: `caepfix/ca08_PLAN.md` (R2 version) against the code, the owner's direction (the learner plays the attacker to understand the threat and the defender; no authorised-exercise, audit or authorised-test framing), CA0 rulings (a) to (e), and the sibling plans for ca03, ca11, ca16 and ca17 for overlap.

Counts: 1 Blocker, 6 Major, 9 minor.

Short names: `EM` = `public/break_escape/js/minigames/episode-runner/episode-model.js`; `ER` = `.../episode-runner/episode-runner-minigame.js`; `FV` = `.../episode-runner/flip-view.js`; `AV` = `scripts/validate_social/awareness.rb`; `SC` = `scenarios/ca08_after_the_click/scenario.json.erb`; `PLAN` = the R2 plan.

## The four open points

**1. Is Hana Novak free to reuse? Yes for story, no for art.**

- She is in two episodes already. In ca05 she is the person the player sends the fake sign-in page to (`scenarios/ca05_signin_pages/scenario.json.erb:405-406`, `:446-453`); on a landed run "she began typing her password", on a missed run she says she did not (`:1001`, `:1005`). In ca16 she is the genuine caller who is locked out (`scenarios/ca16_insider_risk/scenario.json.erb:404-425`, twin `:380-404`).
- Nothing in either fixes a date or an outcome that ca08 would contradict, and ca08's own files never name her (no match for "Novak" in `SC`). Reuben Ofori, the other built claims handler, is not free: he writes to Ayaan in triage row 4 (`SC:330-350`), and making his account the taken one would turn a genuine row into a suspect one.
- Course-level cost: this would be the third episode in which Hana is the one in trouble. See m5.
- She has no headshot and no art of any kind. There is no file for her under `public/break_escape/assets/characters/` (Anjali has the full set, for example `anjali_rao_headshot.png`). The cast entry in ca05 is an address and name forms only. See M3.
- `BRAND_SET.md:212` still lists "Novak" as needing the real-business web check.

**2. The hour arithmetic.** Checked by tracing the plan's own examples by hand and by enumerating every order (442 runs that cannot be extended). Assumptions I had to make because the plan does not state them: a sign lands the minute its action completes; the rule hides only mail that lands after it; an action that completes at or before sign-out counts.

| Plan claim | Result |
|---|---|
| Seven actions cost 70 minutes | Correct (5+5+10+10+10+20+10). |
| A full hour holds six of seven; with the copy in, one ten-minute action goes; without it ten minutes are spare and nothing fits | Correct. 264 of the 442 runs reach six actions; none reaches seven. |
| Spend straight away: two signs at 15:20, over at 15:25 | Correct (read 14:57, reply 15:07, reset 15:17). |
| The contact send played early ends the hour at 15:25; played once she is back, five minutes after it lands | Correct. A send that completes at 15:22 ends it at 15:27. |
| The send only pays as the last move | Correct for full runs: no six-action run has the send anywhere but last. |
| "Put the rule in early" | Softer than stated. One unhidden email sign is free, because the first pip costs nothing: 62 of the 264 six-action runs carry one. The rule has to come before the second email sign, not first. See m1. |
| 5a: telling IT is never worse than password only, which is never worse than carrying on; telling always warns someone the others leave unwarned | False on three counts. See B1. |

**3. Does the practice-step slot carry a second scene? Not today.** `EM:279-311` is the sort drill: it reads `episode.sortDrill` and the runner launches the `sort-drill` scene by name (`ER:1294-1302`). The concern form and privacy panel after it are hard-coded the same way (`ER:1303-1320`). A generic `defend.practice { scene, params, strings }` is new work asked for in `ca11_PLAN.md:89` and `ca17_PLAN.md:85`. It would carry one scene per episode. See M6.

**4. The 30-minute "rung before anything was paid" threshold.** I found no basis for it in the plan or the repo and did not look for outside sources. It is a game constant presented as an outcome. It also sits on an existing email in which Ayaan's account asks the client to pay (`SC:253`), so "before anything was paid" depends on when a client chooses to pay, which no rolling window can know. For the accuracy reviewer. See M4.

## Blocker

**B1. The 5a comparison does not hold, and it is empty in the most common first run.** `PLAN:89-103`.

- *Tell and Carry on are the same column in 184 of 442 runs.* The anchor is "the moment her first pip filled" and Carry on is "the hour as it went, including her own call". Whenever both pips fill together (two signs waiting at 15:20, or a colleague at her desk), the first-pip moment is the moment she rang. That includes the run the plan itself names as the typical opener (`PLAN:70`).
- *Password only can be better than Carry on.* Run: read 14:57, copy 15:17, reply 15:27 (first pip), reset 15:37 (second pip, she rings). Carry on: the desk rings the client 15 minutes after the reply, "before anything was paid". Password only at 15:27: no phone was added, so later actions stop, but "sent messages stand ... and nobody is warned" and the payment goes. 126 runs have a first pip and a later call of her own, so the middle step of the ordering is unsafe in all of them.
- *"Telling IT always warns at least one person" is false in the 70 runs where no pip moved.* The anchor is then 14:52, sign-out is 14:57, and the stranger has had time for one five-minute action. Nobody has been sent anything.
- *Password only is quicker than telling.* The desk takes five minutes; the password change drops the session at once. Replies, resets, the added phone and the contact send all complete inside that five minutes in some runs, so on the stranger's raw count telling can come out one worse. (The copy never lands in that window, so harm left standing still favours telling. That is an accident of the 15:20 meeting end sitting off the five-minute grid.)
- *In the best attacker run, password only at 14:52 undoes everything.* No rule and no phone exist yet. The players who played best are shown that a quiet password change works, which is the opposite of lesson point 2 (`PLAN:16`).

The model tests the plan orders (`PLAN:103`, `PLAN:145`) would fail as specified. Fix: make all three columns replays computed from one anchor; anchor at the first pip, or at 15:20 (back from the meeting) when no pip moved; label whichever column Hana actually did; make both responses take effect five minutes after the anchor; guarantee only that telling is never worse than either other column; and give telling one thing the others never have in any run (the desk goes looking for everyone else the page caught, which is also what sets up Ayaan).

## Major

**M1. No `landedGlobal`, and a second flip branch.** Ruling (c) requires `landedGlobal` when `play` precedes `flip`, which it does here (`PLAN:119`). The plan's `play` block has none. It also adds a ca08-only flip branch with its own string, `flipPlayIntro` (`PLAN:143`), next to the shared `strings.flipPlay.landed|missed` path in `ca11_PLAN.md:90`. One more gap in the same place: the guess pattern the shared path copies draws the aftermath only when landed (`ER:993-994`, `FV:331`), and ca08 needs Ayaan's aftermath on every run. Fix: declare a landed global with a real meaning (the hour ran its length without Hana ringing), use the shared `flipPlay` strings, and ask the shared branch to pass the aftermath on both wordings.

**M2. Ruling (e) is not met.** `PLAN:138` reads the launch copy "from the block"; the ruling makes it a shared `STAGE_COPY.play` default (`ER:103-112`) overridden by `strings.stages.play` (`ER:884-885`). `FACILITATOR_KEYS` (`AV:580`) needs `play` and the plan does not list it. The shared branch passes `unsafeBeats` to every scene; the plan should say the scene accepts and ignores it.

**M3. Owner item 4 asks for art that does not exist.** "Hana Novak headshot for the strip, from the awareness cast art" (`PLAN:209`). There is none to take it from. The choice is a new concept and pixel bust for a text-only character, or the stock silhouette (`public/break_escape/js/utils/npc-headshot.js`), and the scene's top half is built around her face. The owner item should say so and give both options.

**M4. The 30-minute threshold.** As point 4 above. Recommended: drop the window. The client's reply, which the stranger can read and Hana cannot once the rule is in, says when they will pay ("first thing tomorrow"). Any call from the desk that afternoon is in time; if nobody is told, it is paid. That is an authored fact about one fictional client, not a claim about how fast money moves, and it removes a number nobody can source. The recall wording still needs the accuracy reviewer.

**M5. The model's rules are not written down.** The plan orders tests "over every order of actions" (`PLAN:145`) but leaves open: when a sign lands; whether the rule hides mail that arrived before it; what happens to an action in progress at sign-out; ties; how a run ends when time is spare and nothing fits; what password-only does to an action in progress; and how the replay shifts after the stranger gets back in. Two builders would write two different models. The rewrite needs one numbered rule list.

**M6. The twin option leans on a slot that is not built.** `PLAN:211`. As point 3 above: `defend.practice` is proposed work in ca11's plan, the scene would need a second mode (respond to an authored hour, no attacker turn), and the twin would be the only place that mode is used. The option should name the dependency and the extra mode.

## Minor

- m1. "Put the rule in early ... the first discovery" (`PLAN:71`): word it as "before the second email sign". The first pip is free, and players will find that.
- m2. `sent: { kind: 'play' }` (`PLAN:138`) is dropped by `cleanSent` unless it gains a `play` case (`EM:243-266`). Not cited.
- m3. "The last run's action ids in order, pip times, report time, first response" (`PLAN:144`) is more than the scene needs once it closes. 5a happens inside the scene. Keep two globals and nothing in episode state; ca11 does the same (`ca11_PLAN.md:90`).
- m4. The framing sweep names the scenario files but not the planning fragments the twin is generated from: `awareness/e8/attack.json:204-210`, `awareness/e8/defend.json:292`, `:306`, `:335-336`. Regenerating from them unedited would put the phrases back.
- m5. Hana is the target in ca05, locked out in ca16 and compromised here. No story clash, but a learner taking the course in order meets one named colleague in trouble three times. Two mitigations cost nothing: the same page catches Ayaan too, and in most runs Hana is the person who ends it. Offer the owner a new claims handler as the alternative.
- m6. `BRAND_SET.md:212`: the "Novak" real-business check is still open.
- m7. The fixed line under the comparison ("if she had rung at 14:52", `PLAN:101`) repeats the Tell column whenever the anchor is already 14:52.
- m8. After a Tell replay the flip shows Ayaan's stranger active until 15:40 (`SC:359`). Say on the flip why: the desk can only sign out accounts it knows about.
- m9. With ten minutes spare and nothing that fits (`PLAN:73`) the run has to end by itself. Not stated.

## Engine and file claims re-opened

Correct as cited: `EM:36-37`, `EM:73-74`, `EM:84-123` and `EM:109`, `EM:234`, `EM:698`, `ER:103-112`, `ER:848`, `ER:869`, `ER:992-1000`, `ER:1026`, `ER:1222`, `ER:1271`, `FV:62`, `FV:242-246`, `FV:331`, `AV:24`, `AV:39`, `AV:44`, `AV:71`, `AV:151-156`, `AV:262-277`, `SC:423-432`, `SC:456-483`, `SC:522`, `SC:524-544`, `SC:724-730`, `SC:932-933`, `SC:1011-1017`, `SC:1236`, `SC:1240`, `mission.json:3`, twin `:5`, `:369`, `:386`, ca15 `:776-797`.

Not re-opened: `SC:25-66`, `SC:68-91`, `SC:118-121`, `SC:501`, `password-guesser-minigame.js:226-233`, `gen_e8_e17_shells.py`.

## Rubric (R2 plan as written)

Plan-stage scores. Evidence is the plan text and the enumeration, not play.

| | Plan | Mine | Evidence |
|---|---|---|---|
| F1 hook | 3 | 3 | First move inside two minutes (`PLAN:41-43`). |
| F2 challenge | 2 | 2 | Two things to find. After the rule is in, Hana can only react to the send, so the middle of a good run has no tension. |
| F3 agency | 3 | 2 | Hauls differ, but in 184 of 442 runs two of the three 5a responses replay identically (B1). |
| F4 world | 2 | 2 | Hana reacts move by move; Anjali acts on the report. |
| F5 pace | 2 | 2 | 12 to 13 minutes against the rubric's 15 to 20. |
| F6 replay | 2 | 2 | "Go again" after a lost hour; unproven. |
| O1 method shown | 3 | 3 | Player does read, hide, spend, burn. |
| O2 reasoning | 3 | 3 | Hiding buys the hour; the loud move goes last and the player learns why by losing to it. |
| O3 transfer | 3 | 2 | Best play is shown a password change that works (B1); the opener run gets an empty comparison. |
| O4 tone | 3 | 3 | Hana has a reason on screen for every pause. Course-level note in m5. |
| A1 correct | 2 | 2 | Nothing shown wrong; the threshold (M4) and the 5a outcomes are unchecked. Below the bar until signed. |
| A2 safe | 3 | 3 | Action names and outcomes only. |
| P1 practice | 3 | 2 | Rehearsal and a different inbox are there; the outcome half is the broken comparison. |

Total 31 of 39 against the plan's 34. Over the 26 bar; A1 below 3 fails the accuracy condition until a practitioner signs.

Usefulness rows for the rubric log (the log is outside this worktree, so they are recorded here):

| Date | Run / review | Episode | Item | Finding | New? | Change | Score |
|---|---|---|---|---|---|---|---|
| 27 Nov | caepfix R3 plan review | ca08 | O3 | Best attacker play is shown a quiet password change undoing everything | Yes: found by asking what the best player takes away, not by B/M/m | R3 plan, 5a anchor and columns | 2 → 3 (est.) |
| 27 Nov | caepfix R3 plan review | ca08 | F3 | Two of three responses identical in 184 of 442 runs | Partly: also B1 | R3 plan, three replays from one anchor | 2 → 3 (est.) |
| 27 Nov | caepfix R3 plan review | ca08 | A1 | 30-minute payment window has no source | No: ordinary accuracy finding | R3 plan, client's own line replaces it | 2 → 2 |

## Length, buildability, cost

Length is unchanged and fine. The scene is still the largest single cost and still serves one episode. The fixes above change rules inside the model and wording on the 5a screen; they add no UI. The shared work shrinks slightly, because ca08 stops asking for its own flip branch.
