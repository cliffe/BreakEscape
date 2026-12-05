# ca11 Misdirected data: plan review R2

Reviewed: `ca11_PLAN.md` (R1) against the engine, both ca11 scenarios, the sibling plans (ca03, ca08, ca16, ca17) and `CA_FUN_USP_RUBRIC.md`. Every engine pointer below was opened in this worktree on 27 Nov.

Short names: `EM` = `public/break_escape/js/minigames/episode-runner/episode-model.js`; `ER` = `.../episode-runner/episode-runner-minigame.js`; `V` = `scripts/validate_social/awareness.rb`; `S` = `scenarios/ca11_misdirected_data/scenario.json.erb`; `T` = the twin's `scenario.json.erb`.

Counts: 2 Blocker, 7 Major, 8 minor.

## Verdict

The idea is right and should be kept: the same sheet is used twice, once to take from and once to strip before sending, and no sibling plan marks a table. Two things stop it being built as written. The flip cannot run once the `mistake` block is deleted, and the puzzle asks the player to guess which two of seven columns the designer chose. The plan also contradicts an inbox item it says it keeps, and its inbox trains "report everything".

## Engine claims, checked

| Claim in the plan | Found | Status |
|---|---|---|
| `STAGE_IDS`, `ATTACK_STAGES` at `EM:36-37` | `EM:36-37` | Correct |
| Each stage id once, `EM:229-238`; unknown ids dropped at `EM:233`; twin drops attack stages at `EM:234` | `stagesFor` is `EM:226-238`; the two lines are right | Correct, range starts three lines late |
| `childLaunch` at `EM:692-721` | Function starts `EM:698` and runs well past 721 | Loose |
| Sort drill and concern form at `EM:279-311`, `EM:412-446` | Correct, but there is a third defend step, the privacy panel (`EM:506-515`, launched at `ER:1312`). The launch chain a new step joins is `ER:1294-1320` | Incomplete |
| Montage flip reads only mistake beats, `EM:786-805` | `montageProps`, `EM:781-805` | Correct |
| Validator at `V:739` | `V:739` is one line inside `mistake_checks`. The stage list is `V:24`, the allowed orders are `V:39-42` and `V:265-277`, `stepLabels` keys `V:573`, facilitator keys `V:580` | Wrong pointer |
| Step strip needs the id | `STAGE_LABELS` at `step-strip.js:14-17`; an unlabelled id shows its raw id (`step-strip.js:55`) | Correct, no pointer given |
| Register at `minigames/index.js:198-283` | Registrations start at 198; the episode scenes are `index.js:213-226` | Correct |
| No table or sheet minigame exists | None of the 60-odd folders under `minigames/` marks cells in a table | Correct |

Not mentioned in the plan and needed: the schema definition `socialAwarenessEpisode` (`scripts/scenario-schema.json:3073`), the reserved state keys (`EM:74`), and the guess stage's flip (`EM:759`, `ER:989-1000`), which is the working precedent for "an attack scene landed or did not".

## Blockers

**B1. The flip does not run without the `mistake` block.** The plan deletes `mistake` and swaps `flipMontageByChoice` for `flipByPlay` under `strings`. The episode keeps `flip.mode: "montage"` (`S:486-488`), and the validator rejects montage with no mistake block (`V:766`). Drop the mode and the flip takes the other path, which looks for a sent message in state (`ER:988`) and finds none. The stage order `brief, play, flip, defend, debrief` is also not an allowed order (`V:265-277`). The plan needs a third flip path. The guess stage already does this: a landed global, read by `guessLanded` (`EM:759`), picks the landed or did-not-land view (`ER:989-1000`). The plan's "one bounded scalar in episode state" has a second problem: the flip clears what it was fed (`EM:624`), so a sign-off that varies by outcome cannot read it. A global solves both.

**B2. The puzzle is a guess at the designer's answer.** Three cells, three calls, and "nothing tells them which cells Payroll wants". The first refusal gives the payroll number. That leaves two calls to find two columns out of seven (21 pairs), and the only other clue rules out one column. Date of birth and postcode are no more "things only you would know" than start date and next-of-kin phone. Most players will fail three times and be shown the answer, which is the rubric's red flag "the only way to win is to guess the designer's phrasing" and scores F2 at 1. Choosing a row spends calls too. Fix: Payroll asks its questions aloud, one at a time, and a failed call names the question it stopped on; put a discoverable clue in the covering email; let the player jot more cells than there are questions.

## Major

**M1. The set-up contradicts an inbox item the plan keeps.** `e11_wrong_sam_breach` (`S:175-199`) has Sam Whitlow as the manager of Hollinsbrook House, holding an overtime sheet for nine staff with health notes. The plan makes him an outside contractor holding a six-row HR export, and lists that item under "the other four stay". Either the item is rewritten (and counted as writing) or the set-up matches it.

**M2. Free choice of victim, fixed name in the inbox.** The player picks any usable row, then the Payroll notice says "Bank details changed for Yusuf Demir". Four runs in five the name is wrong. Yusuf is also standing in the room, so "nobody on the desk asked for it" is odd: the obvious move is to ask him.

**M3. The inbox trains "report everything" and has no fake left.** After the changes, five of six items are Report and one is routine. The rubric's A2 names "report everything" as a bad habit. The look-alike payroll mail was the only fake, and the strings still promise fakes (`S:495`, `S:499`, `T:411-412`, plus the triage set copy at `S:104-147`). The set needs two routine items with a pull, and the strings need rewording.

**M4. "Authorised exercise" survives in places the plan does not list.** The plan lists `S:399` and `S:493`. Also present: `S:5`, `T:5`, `T:396`, `T:411`, and `scenarios/ca11_misdirected_data/mission.json:3`. This is the owner's hard rule, so the plan should say "every occurrence" and name them.

**M5. Engine scope is understated.** Missing from section 6: the schema (`scripts/scenario-schema.json:3073`), the validator's stage list, orders, label and facilitator keys (`V:24`, `V:265-277`, `V:573`, `V:580`), whether a `play` episode may carry an `attack` block (`V:150-155`), the third defend step already in the chain (`ER:1312`), and a state record for the practice step so a reopen skips it (pattern at `ER:1300`, keys at `EM:74`). "Four engine items" is nearer seven touch points.

**M6. The shared stage has two names across the batch.** This plan and ca16 call it `play`. ca08 calls it `scene` and says ca11, ca16 and ca17 ask for the same one. ca17 only needs it in its option B. "Three are shared; the cost belongs to the first episode built" is not true until one name, one block shape and one build order are agreed.

**M7. Overlap with ca03 and the guess episodes.** ca03's attacker moment is passing a phone identity check with looked-up facts. This one is the same fantasy with a private file. The three-tries-with-feedback shape is also what the password guesser does. The verbs differ enough (mark cells on a sheet, no live call scene, no browser) if the plan commits to that: the call should be a reply strip inside the sheet view, not the phone scene, and the sender mode should carry equal weight.

## minor

- m1. No "Needs the owner's yes" section. The trailer question and the practitioner read are buried in Risks.
- m2. "Tomasz, after the attacker scene (1)" has no delivery path stated. The player is in the kiosk; the only way out mid-episode is the step-away (`S:490`, `S:530`).
- m3. "Sign-off by outcome (2 x 2)" does not say how ink learns whether the colleague's message was reported. `outcome.messageGlobals` exists (`scripts/validate_social/triage.rb:251-256`) and should be named.
- m4. "Both endings on one timeline" on the review card needs no engine work: items already carry `ifTrusted` and `reportReply` (`S:197-198`). Say so.
- m5. "6 inbox items' worth of review text for the two new items" does not parse.
- m6. P1 is projected at 2 with "outcome is text". By the rubric's anchors a sort with text feedback is 1; it reaches 2 only if Tomasz's spoken sign-off changes with the choice.
- m7. No projected score for the twin, which the rubric scores separately.
- m8. The plan uses "data protection lead"; the kept strings use "DPO" (`S:496-498`). Pick one and gloss it once.

## Rubric, R1 plan as written (out of 3)

| | Plan's claim | This review | Evidence |
|---|---|---|---|
| F1 hook | 3 | 3 | Goal and a stranger's file in the first minute |
| F2 challenge | 2 | 1 | B2: 21 pairs, two tries |
| F3 agency | 2 | 2 | Lands or not; one inbox call changes the sign-off |
| F4 characters | 1 | 1 | Tomasz only |
| F5 pace | 2 | 2 | About 15 minutes if the puzzle does not stall |
| F6 replay | 2 | 2 | Not testable from a plan |
| O1 goal and method | 3 | 3 | The player does it |
| O2 reasoning | 3 | 2 | Why those two columns is arbitrary (B2) |
| O3 transfer | 3 | 3 | Strike columns, read the address, report the same day |
| O4 tone | 3 | 2 | Good, but the exercise wording survives (M4) |
| A1 accuracy | 2 | 1 | M1, M2 |
| A2 safe takeaway | 2 | 1 | M3 |
| P1 practice | 2 | 1 | m6 |
| Total | 30 | 24 | Below the 26 release bar |

## Cost against value

The sheet minigame is the only large new piece and it is used on both sides and in both variants, which is good value. The `play` stage and the defend practice slot are wanted by other episodes, so they are worth building once. Modelling the flip on the guess stage, and using fields the triage already has for the two endings, removes the plan's own `flipByPlay` item. With B1, B2 and M1 to M3 fixed the episode projects at about 30 of 39.
