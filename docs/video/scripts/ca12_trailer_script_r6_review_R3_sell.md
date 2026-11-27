# ca12 trailer script r6: R3 sell and truth review

Reviewed: `docs/video/scripts/ca12_trailer_script_r6.md` (b526cdd35), 27 Nov 2026, against `docs/video/recipes/ca-trailer-rules.md`, the R2 sell findings (`ca12_trailer_script_r5_review_R2_sell.md`) and the lines the script cites in `scenarios/ca12_visitor_tailgater/`, `scenarios/ca12_visitor_tailgater_defend/` and `scenarios/_office_kit/ink/camila_ospina_ca12.ink`. The script was not edited.

**Counts: 0 Blocker, 1 Major, 7 minor.**

## Verdict

The round-6 script sells the course better than round 5 did. The cold hook is the right picture with the right five words, the first half is told in the intruder's voice from start to finish, and the last third now has a scene in it. All three R2 Majors are closed.

One new problem came in with the studio-door scene: the visitor's reply answers a line the viewer never hears or sees. It is cheap to fix, and it sits on the lesson, so I hold it at Major.

The studio-door scene is true to the scenario in every line I opened. Two things in it are staged or compressed, both disclosed in the script body, and one of them should also be in the owner question.

## Major

### Major 1. "Oh, of course. I'll do that." answers a line that is not in the film

Where: `door_ask`, `door_reply`, `door_walk` (beats 13 to 15, 47.706 to 57.928 s).

What the viewer gets, heard or read as captions, in order:

1. Narrator: "Ask: can I help you find someone?"
2. Camila: "Oh, of course. I'll do that."
3. Narrator: "Then walk them to reception."

What is wrong:

- In the game her line replies to the learner's pick, "Reception's just through there. They'll sign you in." (`camila_ospina_ca12.ink:37`–`:39`). The script keeps the choice list out of all three shots, and `door_reply` has no chip, so the pick is neither heard nor seen.
- Read cold, she is answering the narrator's question, and "Oh, of course. I'll do that." is no answer to "can I help you find someone?". "That" has nothing to point at. A muted viewer has three captions that do not follow from one another, on the beat the script marks as the lesson.
- The instruction that would make sense of her reply ("walk them to reception") arrives after she has agreed to it.
- The beat table says the shot shows "asking works". It shows that pointing her to reception works, which is a different thing from the question the narrator has just told the viewer to ask.

Nothing here is false (T11 holds: the narrator's words are the episode's Monday card, att `:734`, def `:573`). The fault is in the telling: T3 asks that no line turns up without a set-up, and this cast line has none.

Fix, either of:

- **A, the smaller change (recommended for this round).** Give `door_reply` a chip that carries the learner's pick: `YOU POINT HER TO RECEPTION` (26 characters, 5 words, not spoken, no gate). The viewer then reads the pick, then her reply. The `door_walk` chip `BACK TO RECEPTION` (17) stays. No change to beats, VO or the total.
- **B, the stronger one, if the scout of `t24` shows the list is readable.** Show the pick being made. `door_reply` opens on the game's three replies with the pointer going to "Reception's just through there. They'll sign you in." and pressing it, then her reply plays. S6 is met on the script's own argument: she names a real member of staff and says she was told to come up, so "Of course, go on through." is what a polite colleague picks. M9 is met because the shot has no narrator. It needs about 3 more beats, and the 9:16 window at 1.125 is 540 px wide, so the list may not fit there. The beats could come from `choice`; see minor 3.

v26a and v26b are unchanged by either fix: "Ask: can I help you find someone?" 7 words, 1 stop, governs 3.99 s, slack 0.68 s; "Then walk them to reception." 5 words, 0 stops, governs 2.85 s, slack 0.46 s.

Confidence: medium. No take exists, so this is a reading of the script and captions. I hold it at Major because the reply is the only proof in the film that the lesson works.

## Minors

**minor 1. `door_walk` is the shot most likely to miss, and the fallbacks are in the wrong order of expectation.** She starts walking 0.5 s after the pick (att `:1688`–`:1699`), her reply clip is 1.944 s, and the script puts her walk at about 3 tiles. By the script's own figures she may reach the door tile and be hidden (att `:1700`–`:1704`) before the reply has finished. Fallback 2 then puts "Then walk them to reception." over a door with nobody at it, which is the R2 Major 1 problem again in a smaller form. Fix: scout `t24` before the other six takes are recorded, treat fallback 1 (one 8-beat world-view shot, her reply over the start of her walk) as the expected shape, and say so in owner question 3. The wording of v26a and v26b is the same in every fallback, so voicing need not wait.

**minor 2. The learner walking with her is staged, and the owner question does not say so.** In the game the learner points and she goes alone; Lorna's recap is "You sent Camila to Delphine's desk to sign in." (att `ink/lorna_easton.ink:39`). The walk-along is ordinary play and nothing is scripted that the game forbids, and the narrator's line is the Monday card's own words, so I pass it under T11. The script discloses it as its third compression. It belongs in owner question 3 as well; see "Owner questions" below.

**minor 3. The defend half is three different door situations in 18 s.** A tailgater at the desk (`same_trick`), a colleague with no pass (`choice`), an unknown visitor on the studio floor (`door_ask`). The lesson answers only the third. `choice` is now the weakest of the three: silent, in the music's quiet stretch, with an answer ("Check first") that sits beside the lesson as a second, different one (T2, T3). It passed in rounds 4 and 5 because nothing else in the defend half moved; the studio door has taken that job. No change required this round. If Major 1 fix B is taken, the beats come from here: cut `choice` (5 beats) and give 3 to the on-screen pick and 2 to `door_reply`, total unchanged at 109 beats. Note that S6 names "ca12's colleague with no badge" as this episode's hard item, so cutting it is an owner call.

**minor 4. The blue card says "You run the front desk"; 8 s later the learner is on the studio floor.** The script says the `door_ask` chip marks the change of place, but the chip names the person, `A VISITOR YOU DON'T KNOW` (24). Fix: timed chips on `door_ask` (`seat.chips`, M15): `LATER, ON THE STUDIO FLOOR` (26 characters, 5 words) for the first 1.5 s, then `A VISITOR YOU DON'T KNOW`. Not spoken, no gate.

**minor 5. Lorna's "pushy visitor" still has no pushy visitor.** The disposition calls R2 minor 5 "resolved by Major 1". Camila is in frame now, but she is polite and goes at once ("Oh, of course."). The line still works as reassurance and keeps the tone right (O4), so keep it: "Nobody's in trouble for slowing a pushy visitor down." (9 words, 0 stops, 2.84 s of speech, cast line, not gated). Amend the disposition to "kept; the visitor gives it a subject, though not a pushy one".

**minor 6. v28 and v29 are not cited the way M16 asks.** The rule wants the batch paths (`~/video-takes-local/ca_batch/vo/Sulafat_v2/trim/only.mp3` and `cta.mp3`), a ceiling for each clip and the one-beat fallback. The script uses the per-episode ids and gives slack on a forecast. From its own table the ceilings are 6.478 s for the fixed line (63.417 s to 0.3 s before the stage change at 70.195 s) and 3.589 s for the CTA (70.395 s to 0.3 s before 74.284 s). Add the paths, both ceilings and the fallback. The wording is exact in both: "The only security awareness training where you play the attacker first." (11 words, 0 stops, governs 6.27 s) and "Learn on Hacktivity.co.uk." (3 words, 0 stops).

**minor 7. The take must set `kit_quiet`.** Camila's arrival line fires only when `kit_quiet === true` (att `:1674`). The `t24` entry state does not mention it. If the bark does not fire, `door_ask`'s out point (her `line-start` − 0.1 s) has no mark. Add it to the take's checks, with the out falling back to `npc_arrived` + 0.1 s.

## The points asked about

**The hook, "He badged in. You didn't."** It sells. The first picture is the episode's own image (T9), the line is five words in the intruder's terms, and "You" puts the viewer in the hi-vis before the title says the training can be played. Cover the title and the hook still says doors and getting in without a badge (T6). It is true: the gate lets the player through in the hi-vis with no badge (att `:2130`–`:2132`, `playerMayPassIf`). The first 3.5 s of the hero shot repeats the hook frame for frame; that is stated and meant, and the hero adds the guard's line, so I do not raise it. The reserve, "Follow the badge.", is weaker but honest.

**Attacker first, then defender.** Yes. 28.6 s in the attacker's seat, 24.5 s in the defender's. The first half has four narrator lines from the attacker's side (v21, v22, v23 imperative; v24 second person), against the two S2 asks for. Yusuf's "Delivery? Studio's straight through." is the best seller in the cut: the trick is seen to work on a person, and the reason is on screen.

**The lesson as a scene.** Better than the card in every way but one (Major 1). The lesson is said once, over the action, at a door, which is where "walk them to reception" makes sense. A viewer could repeat it.

**Is the studio-door scene true to ca12?** Yes, for every line I opened:

| Script claim | Source | Finding |
|---|---|---|
| Scene comes after the desk queue, on stepping away | att `:1247`–`:1251` (`episode_step_away`, `kit_defend_done`) | True |
| Visitor sent in 3 s after the screen exchange | att `:1522`–`:1528` (`delayMs` 3000) | True |
| She walks in from the lobby through the door to the step-in tile | att `:1645`–`:1656` (`walkIn`, from lobby, 6.5, 4.5) | True |
| "Hi, I'm Camila, here for Yasmin Chaudhry. She said to come straight up." | ink `:33`; bark att `:1676` | True, verbatim. Fires only with `kit_quiet` (minor 7) |
| Three replies | ink `:37`, `:42`, `:47` | True |
| "Reception's just through there. They'll sign you in." then "Oh, of course. I'll do that." | ink `:37`, `:39` | True, verbatim |
| She walks back to the door 0.5 s after the pick | att `:1688`–`:1699` | True; hidden on arrival (att `:1700`–`:1704`), see minor 1 |
| The learner walks with her | none | Staged in the take; allowed play, disclosed (minor 2) |
| v26a, v26b | att `:734`, def `:573` | True, near verbatim; these are the Monday card's words, not the reply the learner picks in the scene |
| Lorna, "Nobody's in trouble for slowing a pushy visitor down." | att `ink/lorna_easton.ink:49` | True, verbatim |

Camila is one of Jo's testers (att `ink/lorna_easton.ink:41`). The trailer does not say so and should not; with that left out there is no audit or authorised-test framing in the scene.

**No audit or authorised-test framing.** I read every VO line, caption, chip, card and close-card field for the S2 list (audit, authoris, booked, test, scope, red team, pen test, exercise, engagement, assessment) and found none. The kit dialog still shows "the letter" for 3.4 s (R2 minor 6, left open with reason); no S2 word is in frame.

**Fixed line and CTA.** Both exact. One line starts "The only", late, spoken once, also on the card (S4). The plate reads "Learn on Hacktivity.co.uk" (W3).

**"Also inside" chips.** "Fake fire inspectors" (20) rests on att `:431`, `:448`; "A cover story at the desk" (25) on att `:34`, `:705`. Both true, both counted, neither repeats the lesson, no VO refers to them. Both are attacker-side topics. "Unlocked screens" (def `:495`, `:153`) would show a defender-side habit and matches Lorna's recap; worth offering as the third chip, no finding.

**UK English.** No fault found.

## R2 sell findings and their dispositions

| R2 finding | Disposition in r6 | Holds? |
|---|---|---|
| Major 1, last third has no play, lesson on a card | Scene in three shots | Yes; new Major 1 above came with it |
| Major 2, panel contradicts the guard | Panel line hidden in `t21r` | Yes. Frame is the heading plus v24's caption, 12 words |
| Major 3, hook has no stranger | Cold hook from `t23`, v19 | Yes |
| minor 1, thread sentence | "while the door is still open" | Yes |
| minor 2, choice shot never answers | Pointer rests on "Check first" | Yes; see minor 3 on what it now competes with |
| minor 3, close stage 1 heavy | Two chips, 25 words in 6.8 s | Yes |
| minor 4, `THE STAFF DOOR` | `THE BADGE DOOR` | Yes |
| minor 5, "pushy visitor" | "Resolved by Major 1" | Overstated (minor 5 above) |
| minor 6, kit dialog and "the letter" | Not fixed, reason given | Accepted |
| minor 7, compression note | Rewritten | Yes |

## Owner questions: wording

1. **Two cast lines are quick.** The question says "the limit is 3.0" as if a rule were broken. M3's limit is on the narrator; R2 treated cast lines as not gated. Suggested wording: "Two cast lines are fast as recorded in the game (Lorna 3.17 words a second, Camila 4.5). Keep both, each with its caption up for the whole shot (default), or re-voice them slower, which changes the game's audio too?" Recommendation: keep both. If Camila reads as rushed in the review render, give `door_reply` a third beat before touching the audio.
2. **Red card title.** Clear as written. Recommendation unchanged: take "Get in without a badge".
3. **The lesson as a scene.** Under-told. The owner should know three things before saying yes: the scene has not been run on a game yet; the learner walking with her is staged for the camera (in the game she goes alone); and the narrator's question is the episode's Monday card, not the reply the learner picks. Suggested wording: "The lesson is now spoken over the episode's studio-door scene: a visitor walks onto the floor, the learner points her to reception, she goes. In the game she goes alone; the take has the learner walk with her, which matches the lesson's words. The scene is unscouted, so the shape may change (her reply and her walk in one shot). Default: the scene. A text card is the last fallback and comes back to you first." Recommendation: the scene.
4. **Episode text before the takes.** The default (record on current text) is the reverse of the R2 recommendation, and the script does not say so. It also joins two unlike cases. Row 7 (flip line) makes no difference to the frame, because the take hides the line either way. Row 4 (hi-vis dialog) does: the current 45 words, "the letter" among them, are in frame for 3.4 s. Suggested: ask them apart. "Row 4: shorten the hi-vis dialog before `t17r` is filmed (reviewer's pick), or film the current text?" and "Row 7: change the flip line now or later? The trailer hides it in both cases."

Each question should go to the owner with its picture or text beside it: the kit dialog as it is now and as requested (Q4), the flip panel with and without its second line (Q4), the three ink replies (Q3).

## Rules checklist

| Rule | Result |
|---|---|
| S1 | Pass. No lesson card; silent shots 2.045 s and 3.408 s |
| S2 | Pass. No hit on the list; four attacker-side lines |
| S3 | Pass. The learner does the tailgate (att `:1346`–`:1352`) |
| S4 | Pass. Exact wording, once, late |
| S5 | Pass. Two chips, sourced, counted |
| S6 | Pass on `choice`. The studio-door list is off screen, so not tested (Major 1 fix B would test it) |
| S7 | Pass. Tally, badge and verdicts hidden |
| T1 | Pass. 7-word definition over the open door, with the stranger already seen in the hook |
| T2 | Pass on wording; the `choice` answer sits beside it (minor 3) |
| T3 | Miss on the cast reply (Major 1); strain in the defend half (minor 3) |
| T4 | Pass |
| T6 | Pass |
| T7 | Pass. Lorna's line stands alone |
| T8 | Pass. "Badged in" is plain enough with the chip and the picture |
| T9 | Pass |
| T11 | Pass. Every line I opened matches; staging disclosed |
| M9 | Pass as written; `door_ask` depends on the bark firing (minor 7) |
| M10 | Pass, 74.284 s; 0.7 s of headroom |
| M16 | Miss, lint level (minor 6) |
| M1 to M8, M11 to M15, M17, M18 | Not re-derived here; the timing review owns them |
| W1 to W7 | Pass |

## Rubric scores (trailer script, not a playtest)

Scored on what the script says the film will show. F6 cannot be observed from a script.

| Item | Score | Evidence |
|---|---|---|
| F1 Early hook | 3 | 0 to 3.4 s: a courier walks at a door held open by a badge-holder, "He badged in. You didn't." |
| F2 Challenge pitched right | 2 | `choice` holds a hard item with its answer found by the pointer (def `:453`, `:478`) |
| F3 Agency | 2 | The studio-door pick has an outcome on screen, but the pick itself is unseen (Major 1) |
| F4 Living world | 2 | Three cast lines from three people: Yusuf, Camila, Lorna |
| F5 Pace | 2 | Game footage to 57.9 s; three situations in the defend half's 18 s (minor 3) |
| F6 Replay or tell | not observed | |
| O1 Goal and method shown | 3 | Hi-vis on, wait for a badge, walk in behind, "You're in, among the client plans." |
| O2 Reasoning visible | 3 | The held door and the guard's "Delivery? Studio's straight through."; the contradicting panel line is hidden |
| O3 Turned into defence | 2 | Cue (`A VISITOR YOU DON'T KNOW`) and action (ask, walk to reception) are both named; the proof line is unanchored (Major 1) |
| O4 Tone | 3 | Lorna's no-blame line; nobody is mocked |
| A1 Correct | 2 | All opened lines match; walk-along staged; `kit_quiet` unhandled (minors 2, 7) |
| A2 Safe takeaway | 3 | Pattern level; the advice is help first, then reception |
| P1 Practice or outcome | 2 | She is seen going back to reception because of the pick |

Total 29 of 36 scored (R2: 25). With Major 1 fixed I would expect F3 and O3 to rise by one each.

## Rubric usefulness

| rubric item | helped? (yes/partly/no) | evidence |
|---|---|---|
| F1 Early hook | yes | Gave the test for the new hook: something to wonder about in the first seconds. It passes |
| F2 Challenge | partly | Confirmed `choice` is a hard item; did not show that it now competes with the lesson |
| F3 Agency | yes | Asking "is a choice seen changing anything?" exposed that the pick is off screen, which is Major 1 |
| F4 Living world | partly | A count of cast lines; nothing to act on |
| F5 Pace | partly | Pointed at the crowded defend half (minor 3) |
| F6 Replay or tell | no | Not observable from a script |
| O1 Goal and method | yes | Checked the first half step by step against what the learner does |
| O2 Reasoning visible | yes | Confirmed the R2 Major 2 fix: the reason on screen is now the true one |
| O3 Defence | yes | "Cue plus action" is exactly what the lesson scene has to show; found the unanchored reply |
| O4 Tone | partly | Reason to keep Lorna's line despite minor 5 |
| A1 Correct | yes | Drove the scene-against-scenario table, and minors 2 and 7 |
| A2 Safe takeaway | partly | Passes easily at pattern level; no finding |
| P1 Practice or outcome | yes | Separated "outcome shown" (present) from "habit applied on screen" (missing) |
| Missed heuristic | n/a | Nothing in the rubric asks whether a line of dialogue makes sense without the line before it; Major 1 came from reading the captions in order |

## Not checked

- No take, edit list or render exists; every judgement of picture is from the script's description.
- Scenario lines the script cites that I did not open: att `:1837`–`:1870` (Jun's loop and reader tap), `:2257`–`:2261` (Yusuf's challenge radius), `:1322`–`:1335` beyond `:1330`–`:1335`, `:1417`, `:1970`–`:1974`, def `:312`, `:329`.
- Gates, beat arithmetic, frame numbers, framing and masks: left to the timing review.
- Cached clip lengths and the `tts_cache` hashes.
- Tile size, so the length of Camila's walk in seconds (minor 1 rests on the script's own "about 3 tiles").
