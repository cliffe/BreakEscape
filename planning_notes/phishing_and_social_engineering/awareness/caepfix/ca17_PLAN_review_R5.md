# ca17 Acceptable use: plan review R5 (final)

Reviewed: `ca17_PLAN.md` at `886970cd8` (the R4 plan). The design added in R4 was read fresh: three things to find out after the first Run, one send among three files, a finish that does not land, the "held, and passed" line state, and the paper note the outsider cannot read. Every fix below is already in the plan, which is now headed R5.

Counts: **0 Blocker, 2 Major, 10 minor.** Both Majors are fixed in the plan and flagged for CA0 at the end.

Short names as in the plan: `EM`, `ER`, `V`, `GEN`, `AW`, `S`; `HK` = the Hacktivity repo's `db/seeds/awareness_event.rb`, read on `main` with `git show` and not edited.

## Verdict

The R4 design holds. The enumeration confirms every number the plan states, the finish that does not land closes the `play` stage the way the shared branch expects, and the mechanic stays distinct from ca08. The two Majors are both outside the mechanic: a third course listing nobody had counted, and one piece of wording that one of the three pairs depends on.

## Major

**M1. ca17 is listed in three seeded courses, and the third is sold as having no attack.** The plan and the fragment (`AW/e17/defend.json:2`) say "both seeded courses". The seed lists it in Handling data and conduct (`HK:231`), the Complete programme (`HK:258`) and Refresher drills, where it is drill 17 of 20 (`HK:69` maps episode 17 to the one shell, `HK:132` has 17 in `DRILL_ORDER`, `HK:269` builds the listings). That course's description reads "Twenty short spot-it drills, one per topic: no attack to run, just spot what arrives and report it", recommended for "sessions under 30 minutes; buyers who prefer the spot-it format" (`HK:266-267`). Under option A one of the twenty opens with the outsider's part and runs 16 minutes beside nineteen that run 8. R4's M5 found the data-conduct wording and missed this one, and option B's only stated advantage was avoiding a validator exception.
Fixed in the plan: section 7's Hacktivity bullet names all three listings and the Refresher lines; section 11 has a new item 2 for what Refresher drills should do, item 1 says B is the only option that leaves that course untouched, and item 9 lists the wording. The plan still recommends A and assumes ca17 stays in Refresher drills with the description reworded. That is an owner call, not a design question.

**M2. One of the three pairs rests on a permission the plan never states.** "Own sign-in with the file on the shared drive" is one of the three pairs that stop both visits, an answer to the second find, and the basis of the "held, and passed" line. Thursday's call was "Save to: Desktop, or the Accounts shared drive", made by a dispatch clerk who on that strip is signed in as themselves. If the clerk can save into that drive and open it, the converter running as the clerk can open it too, and the pair stops nobody. A practitioner would stop here, as R4's reviewer did at the paper note.
Fixed in the plan: Thursday becomes "the customer export Accounts asked for is ready. Leave it on the desktop for her, or put it in the Accounts shared drive", and the prompt says what the drive is: anyone can put a file in, only an Accounts sign-in opens what is there. Section 4 says why the rule needs it, section 10 gives the fallback wording if the practitioner read finds a drop-in drive unlikely ("hand it to Accounts and keep no copy"), and the read's checklist in section 11 item 8 gains the point. The rule data and the enumeration do not change.

## minor

All fixed in the plan.

- m1. "All 32 possible strips" is 32 sets of held calls. The strip has 48 tile states, because Tuesday's portal and service desk options hold the same call. Carry on "after the second Run on a strip that differs from the first" could therefore be reached by stepping Tuesday from one safe option to the other, with no experiment made (32 ordered pairs of strips differ as tiles and not as calls). Changed now means a call has moved between held and slipped; the model compares by held calls.
- m2. The plan did not say whether the first Run can tick a find. It can.
- m3. Finds 2 and 3 tick only at an exact count. A player who stops both with three held, or lets the converter through on four slips, got no sign of being close. Each gains a near line and no tick.
- m4. The rota's look line was "Nobody pays for a rota", shown before the Send button. The wrong answer was labelled before the choice. The look line now says only what the file is; the verdict moved to the summary.
- m5. When the landed global is written was open. ca11's rule is "before it reports a finished result" and "never writes false". If ca17 wrote it on Send and the player then closed the summary with the X, the stage would stay open with the global already true, and a later "Log off with nothing" would read as landed at the flip. The scene now writes it from the summary's one button, in the same step as the finished result, and the X writes nothing anywhere.
- m6. The flip heading. `flip-view.js:214` falls back to "Your message, from the other side" (`:51`) when `strings.flipHeading` is missing, and the e17 fragment has no flip strings. ca17 now carries its own heading and the generator's keep list includes it (the generator deletes every `flip*` string, `GEN:900-901`). ca11's lint checks `flipPlay.landed` and `.missed` and not the heading; the other plans may want the same check.
- m7. Length was a plan fact and not an owner item. It is now section 11 item 3, with the comparison in section 9.
- m8. Section 11 did not read cold: it leaned on "shell", "variant" and section numbers. Rewritten with a background paragraph and, for each item, what is asked, what the plan assumes and the alternative.
- m9. Seed lines the plan had not listed: the comment at `HK:40`, and the tests that pin the listings (`test/lib/awareness_event_seed_test.rb:155` is named "includes E17 spot-it, no full E17"; `:174` asserts twenty drills).
- m10. The lint asked that every option name a real layer and not that every call has both a held and a slipped option. Added, with the find count taken over held calls and not tile states. The on-screen text list in section 8 is brought up to date (five summaries, two near lines, the flip heading), and "Log off with nothing" gains its own summary line.

## The questions asked of this round

**Is each find-out a real choice?**

| Find | Answers (sets of calls) | Out of | A choice? |
|---|---|---|---|
| 1. One slip only; does anyone get in? | 5 | 5 | No. Every one-slip strip gives the same result. It is a demonstration, and it is the one a single flip from an all-held strip reaches. The plan now says so |
| 2. Hold two, slip three, stop both | 3 | 10 | Yes. Seven pairs fail, and the visit lines say why |
| 3. Converter through on the fewest slips | 2 | 10 | Yes. The player has to work out which three, and that the lock is not one of them |

The step closes after one changed Run, which the first find satisfies. The two finds that are puzzles are optional. That was R4's own fix and it is kept; section 10 now states it as an accepted risk and asks a playtest to count how many players try the second and third.

**Does the file choice test the habit the week teaches?** It tests the outsider's judgement of what is worth taking, which is a real decision now that the desktop no longer labels the rota (m4). It does not test a habit. What it does for the week is show the either-or: the customer list needed the file on the desktop and not the sign-in; the bank details needed the sign-in and not the desktop file. Those are the two calls (Wednesday, Thursday) whose pair the week turns on. The two real prizes land identically, so the choice between them changes the summary and nothing else. Acceptable for a two-and-a-half-minute stage; the plan now describes it in those terms.

**The finish that does not land.** Checked against `ca11_PLAN.md:160` and the branch it copies. The guess stage completes only on `isNormal(success, result) && result?.finished === true` (`ER:1271`; `isNormal` at `ER:1778-1780` is a successful close that was not aborted), and `guessLanded` reads a declared global that the scene only ever sets true (`EM:758-761`). ca17's rota and "Log off with nothing" return a finished result with the global untouched, so `play` is marked done, `sent: { kind: 'play' }` is recorded and the flip shows `flipPlay.missed`. The X returns no finished result and the stage stays open. This matches the shared spec. Two gaps, m5 and m6, are fixed.

**Duration.** 12 minutes today, 16 planned. Every full episode in the course is listed at 15 or 16 (`estimated_duration_minutes` in each `mission.json`) and every twin at 8; the other reworked plans come to 12 to 13, 13 to 14, 13.5 and 17. So 16 is ordinary for a full episode. The difficulty is that ca17 has no twin and the one shell also serves Refresher drills (M1). Raised as owner item 3.

**Distinct from ca08.** Confirmed against `ca08_PLAN.md:45-47` and `:90`. ca08: one action at a time, taken for good, a person reacts between moves, a clock that runs out, no slots and no Run. ca17: the outsider's half has no turns, no clock and no person, and one irreversible act (the send); the week is five switches set in any order and a Run of two fixed visits. The finds reuse the strip and the Run and add nothing turn-based. Ruling (d) holds.

**Hacktivity seed wording.** The plan's cited lines are correct on `main`: `HK:81` is `SPOT_IT_BRIEF`, `HK:119` gives ca17 that brief, `HK:38` and `HK:230` are the "no full version" comments, `HK:226-227` is the data-conduct description ending "there is no attacker to play". Additions are in M1 and m9. Nothing in Hacktivity was edited and no Hacktivity test was run.

## The visit rules, re-enumerated

Throwaway script, not kept in the repo. Calls: protection left on (P), converter not installed (C), own sign-in (S), file on the shared drive (F), screen locked (L). The converter gets through when P and C are slipped and at least one of S, F is slipped. The caller gets through when L is slipped and at least one of S, F is slipped.

| Claim | Result |
|---|---|
| Sets of calls | 32 (48 tile states with Tuesday's third option) |
| Both stop / converter only / caller only / both in | 17 / 3 / 9 / 3 |
| A single held call that stops both | None |
| A single slip that lets either in | None (5 one-slip sets, nobody in) |
| Smallest held sets that stop both | Three pairs: P+L, C+L, S+F. No other pair of the ten does |
| Fewest slips for the caller | 2: L with S, or L with F |
| Fewest slips for the converter | 3: P and C with S, or with F. In both the caller is stopped |
| Sets where exactly one of S, F is held (the "held, and passed" state) | 16 |
| Find 1 answers | 5 sets (9 tile strips) |
| Find 2 answers | 3 sets (4 tile strips) |
| Find 3 answers | 2 sets (2 tile strips) |
| Each find has at least two answers | Yes |
| Runs needed to tick all three | 3 at least; no strip satisfies two finds |
| Look-round prizes agree with the week's rule | Yes: each prize's "used" list is a set that lets the converter through |

All four R4 claims hold.

## CA0 rulings

| Ruling | R5 plan |
|---|---|
| (a) stage id `play` | Kept |
| (b) per-episode whitelist order | Kept, section 7 item 4 |
| (c) `landedGlobal` required when `play` precedes `flip` | Kept; written only from a real prize's summary button (m5) |
| (d) distinct mechanics | Kept; checked against ca08 above |
| (e) shared `STAGE_COPY.play` with `strings.stages.play`; `unsafeBeats` optional; out of `ATTACK_ARTEFACT_STAGES`; `FACILITATOR_KEYS` gains `play`; `sent: { kind: 'play' }`; `cleanPractice` and a schema entry | All present, section 7 items 1 to 3 |
| Owner: attacker and defender, no "authorised exercise" or audit framing | Kept. The play copy says "You're someone outside Tarrowby" and "Never a test, an exercise or an audit"; the four fragment lines and `GEN:605` are still listed for removal |

## Rubric (projected, out of 3)

Unchanged from R4 at 31 of 39, release bar 26, no zero. F2 stays at 2 on the strength of the file choice and finds 2 and 3; it would be 1 if playtests show most players stop after the first find. A1 stays at 2 pending the practitioner read, which now has M2's point on its list. Projections from a plan; nothing was played.

## Not verified

- Whether a drive that staff can put files into and only Accounts can open is plausible at a firm like this (M2). The practitioner read decides; the plan carries a fallback.
- The time savings quoted for the shorter alternative in owner item 3 (six cards, four inbox items) are estimates from the plan's own split, not measured.
- The 16-minute figure itself. Nothing was played.
- Whether Refresher drills is sold anywhere outside the seed with the "no attack to run" wording (course pages, sales copy, lab sheets). Only the seed and its tests were read.
- Hacktivity views that build copy from course data were not read, and no Hacktivity test was run.
- Carried from R4 and still open: the monitor frame's CSS under a social overlay; the regeneration command and the byte-for-byte generator test; whether the take runner can seed an object-valued global; whether a clerk could pause protection.
- The shared `play` branch, flip and practice slot are specified in `ca11_PLAN.md` and are not in the engine yet. The check was against that spec and the guess branch it copies.

## For CA0

Two Majors, both fixed in the plan.

- **M1 needs an owner decision, not another design round.** It changes the cost of option A in owner item 1 and adds item 2. If the owner picks B, the plan's section 7 item 5 (the validator exception and generator override) falls away and a second shell's costs come in; that would want a short R6 on the B wiring only.
- **M2 is a wording fix with the rule unchanged.** I do not think it needs an R6. It does need to be on the practitioner's list, and it is.

Cross-plan notes:

- The data-conduct description (`HK:226-227`) is still one change for ca11, ca16 and ca17 together. `HK:65` also lists 11 and 16 as `CONSEQUENCE_EPISODES` ("no attacker to play"), which gives them the consequence brief; both gain a `play` stage in this batch, so that list and its comment (`HK:63-64`) belong to the same change.
- Any `play` episode whose fragment has no flip strings needs its own `strings.flipHeading`, or the flip shows "Your message, from the other side" (m6).
- ca11's rule that the scene writes the landed global "before it reports a finished result" leaves room for writing it early and then being closed with the X. ca17 now writes it in the finishing step; the other scenes may want the same.
