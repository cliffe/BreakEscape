# ca07 trailer script r4: review R3, sell and truth

27 Nov 2026. Independent review of `docs/video/scripts/ca07_trailer_script_r4.md` (47317df39) against `docs/video/recipes/ca-trailer-rules.md`, the ca07 scenario lines the script cites (`scenarios/ca07_voice_ceo/scenario.json.erb` "att", `scenarios/ca07_voice_ceo_defend/scenario.json.erb` "def", `scenarios/_office_kit/ink/graham_whitfield_ambient.ink` "graham") and the CA fun/USP rubric (`tmp/handover/ac0/CA_FUN_USP_RUBRIC.md`). The script was not edited.

**Count: 0 Blocker, 2 Major, 5 minor.**

Verdict: every spoken and printed line is true of the episode, the scammer's seat is real and told in the scammer's words, the fixed line and the CTA are exact, and nothing frames either half as an audit or a test. All three R2 Majors are properly fixed. What is left is pace. The sentence that defines the threat plays over a still list that the writer says cannot be improved without a new shot, when the shot is already a new take. And the script forecasts about ten seconds of held stills after the voice stops and plans to leave them.

## What passes

| Rule | Result | Evidence |
|---|---|---|
| S1 | Pass | No card carries a claim the narrator does not say. Longest shot without a narrator is the office beat (7.163 s) and Graham speaks through it |
| S2 | Pass | No hit for audit, authoris, booked, test, scope, red team, pen test, exercise, engagement or assessment in VO, cards, chips, seat labels or captions. The only hits are in "Episode text changes requested", which quotes the episode. v4 and v23 are imperatives from the scammer's side |
| S3 | Pass | The learner picks the sender and writes and sends the email (att `:500`–`:556`, `:567` `spoofsFrom`); Tom answers (att `:774`). The script gives the voice cloning to "someone" and gives the learner only the email |
| S4 | Pass | One "The only" line, v28, late, exact: "The only security awareness training where you play the attacker first." The `ca.only` card lines match it |
| S5 | Pass | Three chips of 23, 23 and 21 characters, each sourced and none spoken. "When the call is real" rests on a genuine voicemail, not a live call (def `:105`–`:131`); "call" is fair plain speech for it |
| S6 | Pass | The wrong answer is one a sensible person gives: the screen does show his saved mobile (att `:416`, `:421`). It is now on screen 2.5 s with the cursor resting on it. See minor 1 and minor 3 |
| S7 | Pass | No tally, verdict or debrief in frame; the one readable voicemail line is the tell, not a lure that could be sent |
| T1 | Pass, weak picture | v20 is 11 words and says who does what and what it costs. The footage under it is a still list (Major 1) |
| T2 | Pass | v27 is the one lesson (att `:412`, graham `:32`); Graham's reply is the same lesson as an action |
| T3 | Pass | The three-chip run separates the arrivals. One leftover in minor 3 |
| T4 | Pass | An email in the boss's name (beat 5), then the voicemail and the email that backs it (def `:216` "I've left you a voicemail about it too") |
| T6 | Pass | The hook is the call, and the chip says who is calling |
| T7 | Pass | Graham's question is answered by the pick, his reply and v27 |
| T8 | Pass | No game term in VO, cards or chips |
| T9 | Pass by the letter | Builder 4.213 s against the 6 s guide. No cloned voice is heard, and the script never says one is |
| T10 | Pass | "A voice proves nothing" is what ca07 adds to the shared ring-back defence |
| T11 | Pass | Table below |
| W1–W7 | Pass | UK English; no "Break Escape"; CTA "Learn on Hacktivity.co.uk" exact on the plate and as the last spoken words; v1 shared; no variables; no rule against saying the lesson |

## Truth, cited lines only

Checked at this branch's HEAD. The three scenario files have not changed since the commit the script read them at (284e2624e).

| Line in the script | True? | Checked against |
|---|---|---|
| Hook, Graham: "Ravinder's on the line, from his mobile." | Yes | att `:1072`, exact |
| v20 | Yes | att `:5`, `:406`, `:416` ("built the voice from recordings of him speaking in public") |
| v21 | Yes | att `:500`–`:556` |
| v4 | Yes | att `:5`, `:389`; wording is the owner's (`ca07_VIDEO_LOG.md:5`) |
| v23 and Tom's reply | Yes | att `:550`, `:774`, both exact. `:775` is the refusal a weak email gets; showing the one that works is fair |
| v24 | Yes | att `:390` "Now it lands on you"; def `:84` |
| v25 and the voicemail line | Yes | def `:136`, `:146`, exact; def `:166` names it as the tell; def `:168` "It sounded like him" |
| v26 | Yes | def `:214`, `:216`. The order holds too: voicemail 14:48, email 15:31 |
| Office, Graham | Yes | att `:1079`, exact |
| Pick: both options and the reply | Yes | graham `:87`, `:89`, `:92`, exact |
| v27 | Yes | att `:412`; graham `:32` |
| "Also inside" chips | Yes | att `:406`–`:407`, def `:310`–`:311`, def `:105`–`:131` |
| "the caller's number does show as Ravinder's saved mobile" | Yes | att `:416`, `:421` |
| Graham's reply clip is cached | Yes | `tts_cache/ca07_voice_ceo/b3a015ec…` is on disk. Its length was not re-measured |

No citation was wrong.

## The writer's own decisions

**Pick at 15 beats (6.320 s), not the 16 R2 proposed.** Sound as far as it goes, and I would still go to 16. The reason given is right: a beat off the plate drops the v29 ceiling to 2.549 s against a 2.40 s plan, which is too thin for a batch clip that has not been voiced. The script did not look for another donor, though, and there is one. The lands beat (14 beats) has the largest gate in the cut, 1.139 s. At 13 beats v23 still clears by 0.718 s and Tom's 13-word reply is on screen 5.478 s. That buys a 16-beat pick with the plate untouched (minor 1). At 15 beats the wrong answer is on screen 2.5 s, which is the fast silent reader's figure for 12 words with a second option competing for the eye. It passes; it has no margin.

**Tag at 1.0 s, not the 1.2 s the timing review gave.** Right. The rule is that spoken text is on the card when the voice starts, v28 starts at 1.0 s, and a tag at 1.2 s would have the narrator 0.2 s ahead of the words. The cost is v28's gate to the split, 0.314 s on the formula, the tightest in the cut. That is acceptable: cached Sulafat clips run near 0.39 s a word, so the real line should end about 2.3 s before the split, and that pause is useful because it is when the chips get read. One change: the script's block (`slide_end 0.45, shrink_end 0.9, text 0.9, url 0.95, tag 1.0`) is not the block CA0 probed in stills (`0.4, 0.8, 0.8, 0.9, 1.0`, rule M13). Same tag time, 0.1 s less settle before it, and no still has been made of this variant (minor 2).

**v29 0.1 s after the plate.** Right. The voice names the plate as it lands, it matches how v1 is placed, and the gate is 0.871 s on a 2.40 s plan. At 0.2 s nothing improves. The pause before it is fine: 0.414 s after v28 on the formula, about 2.4 s on a real clip, with the split itself as the cue.

## Findings

### Major 1. The threat sentence plays over a still list, and the fix the script rules out is free (beat 3; T1, T9)

v20 is the sentence the whole trailer hangs on. Its picture is five rows that do not move for 7.163 s, with nothing to show which row is the copied voice. The script knows: "Known weak point with the sound off… left: fixing it needs a new shot". But `t04c_finance_line_listonly_narrow` is a new take that has not been recorded. Changing what it does costs nothing.

Fix, in the `t04c` spec:

1. At 2.0 s into the window move the cursor onto the row "07700 900771 (not in your contacts)" and rest there with the row's hover state showing. No click, nothing opens. On a real read that is about when v20 reaches "voice".
2. Add a mark `hover-cloned` and a dry-run check that the hover state shows in the capture at both widths. If no cursor is drawn, the row highlight alone must do it, as the `t06` spec already says for the pick.
3. Strike the "Known weak point" note from "Notes for the edit", or reword it to say the hover carries it.

No voiced line, caption or beat count changes. The same row is the one opened in beat 8, so the viewer sees the same number twice, 16 s apart, and the second time it is the voicemail. If the dry run shows no usable hover state, the fallback is Major 2's shorter topic beat; do not draw a highlight in the edit (M15).

### Major 2. About ten seconds of held stills after the voice stops, and no plan to take them back (beats 3, 6, 8, 12)

The script's own forecast: on cached-clip rates the voice ends 2.7 s before the cut on the topic list, 2.6 s on Tom's reply, 2.2 s on the voicemail and 2.7 s on the lesson card. Each is a picture that does not change. That is 10.2 s of a 74.6 s film, on top of 30.3 s of cards (41%). The script then says "The gate stays on the formula" and holds the caption to the cut. That keeps a muted viewer's text up; it does not give anyone a reason to keep watching. (The fifth tail, 2.3 s after v28, is useful: it is the chips' reading time. Leave it.)

The formula is the right gate before voicing. After voicing the measured clips are the facts, and the cut should be re-timed on them in a new revision. M4 stops an over-length clip borrowing time; nothing stops a shot giving back whole beats.

Fix: add this step to "Notes for the edit", after "re-run every gate on the trimmed clips".

- For topic, lands, voicemail and lesson: set the shot to the fewest whole beats that hold 0.2 s lead, the measured clip, and a tail of at least 0.8 s, with a floor where the picture has text to read (lands 12 beats, voicemail 13).
- Spend one or two of the freed beats on the pick. Let the rest come off the length; M10 allows down to 70 s (167 beats, 70.365 s).
- Re-set the cast cue times and `reveal.at` afterwards, as already planned.

Worked on the forecast rates, to show the size (measured clips will differ):

| Shot | Now (beats) | Forecast clip (s) | After (beats, s) | Tail after voice (s) |
|---|---|---|---|---|
| topic | 17 | 4.29 | 13, 5.478 | 0.99 |
| lands | 14 | 3.12 | 12, 5.056 | 1.74 |
| voicemail | 15 | 3.90 | 13, 5.478 | 1.38 |
| lesson | 18 | 4.68 | 14, 5.899 | 1.02 |
| pick | 15 | n/a | 17, 7.163 | n/a |

Twelve beats freed, two spent: 167 beats, 70.365 s. The lesson card's body still gets more than the 2.0 s M8 asks for.

### minor 1. A 16-beat pick is available now, from the lands beat

See the first decision above. Lands 14 to 13 beats, pick 15 to 16.

- Beats: 7 + 14 + 17 + 7 + 10 + 13 + 7 + 15 + 10 + 17 + 16 + 18 + 18 + 8 = 177, 74.579 s. Lesson, "also" and the plate do not move.
- New times: lands 23.174–28.652; blue card 28.652–31.602; voicemail 31.602–37.922; email 37.922–42.135; office 42.135–49.298; pick 49.298–56.040.
- v23 ends 27.934, cut 28.652, gate 0.718 s. Every other VO line keeps its gate, because each moves with its own shot.
- Pick: click at 2.9 s; cursor rests on the wrong answer from 0.5 s to 2.4 s; reply speech 3.212–6.145 s; clear of the cut 0.596 s. Take window: `pick` minus 2.9 s for 6.741 s; in the take, cursor arrives +1.0 s, moves up +2.9 s, clicks +3.4 s.
- Not needed if Major 2's re-time is going to happen anyway; it is the version that can be written into the script before voicing.

### minor 2. Use the probed close timing

Replace `"timing": { "slide_end": 0.45, "shrink_end": 0.9, "text": 0.9, "url": 0.95, "tag": 1.0 }` with probe 2's `{ "slide_end": 0.4, "shrink_end": 0.8, "text": 0.8, "url": 0.9, "tag": 1.0 }`. The tag time, the v28 start and every gate stay the same, and the block inherits a still-checked layout in all three aspects. The two stills per aspect are still due.

### minor 3. "Mine's died, don't try my mobile", then "his own mobile on the screen" (beats 8 to 11)

The chip run `A VOICEMAIL`, `THEN AN EMAIL`, `THEN A LIVE CALL` fixed R2's Major 2: the viewer now knows there are two calls. It also strings them into one story. In that story the boss says his phone is dead and, 11 s later, rings from it. A viewer who read beat 8 has a reason to distrust the number that Graham does not have, which makes the wrong answer look less tempting than the script's S6 note claims. In the episode these are separate attempts with different asks (£18,400 for a Leeds site at def `:216`; Ashcarr's bank change at att `:1079`).

Fix: loosen the third chip.

- Replacement chip on beat 10: `LATER, A LIVE CALL` (18 characters, 4 words; reading time 2.28 s against 7.163 s on screen).
- No voiced line changes. Leave it if the owner likes the contradiction as a second tell; it does no harm to the lesson.

### minor 4. The pick chip names the number; the lesson names the voice (owner question 3)

`HIS NUMBER ON THE SCREEN` gives the muted viewer half the trap. The trap is that both things look right, Graham has just said "Sounds just like him", and v27 opens on "A voice proves nothing". A chip that carries both sets up the lesson and puts the title's word on the pick.

- Replacement chip on beat 11: `HIS VOICE. HIS NUMBER.` (22 characters, 4 words; reading time 2.58 s on the stops read, 6.320 s on screen).
- It also frees "Faked caller numbers" for the chip row if the owner prefers it there (question 4).

### minor 5. The step-away entry state leaves the bad ending unseen, and the script could say so

Not a change to the cut. The pick shows the good path only; Graham's "There we are. Paid." (graham `:94`) is the line that would show what the wrong answer costs. Showing it needs about 3 s the cut does not have before Major 2's re-time. If the re-time frees more than it spends, a one-beat-pair flash of the wrong pick is the best use of spare time in this trailer, and it lifts rubric items F3 and P1. Log it in the script's notes as an option for the revision after voicing, so the idea is not lost.

## Owner questions: recommendations

| # | Question | Recommendation |
|---|---|---|
| 1 | Shipped finals | Default. Replace in one step |
| 2 | Seat word | Keep both. "Scammer" is this seat's plain word; "attacker" belongs to the fixed line |
| 3 | Pick chip | In, reworded as minor 4 |
| 4 | First "Also inside" chip | Keep "If you can't reach them" with the current pick chip. With minor 4's chip, either row works |
| 5 | v25 wording | Keep. The chip and the waveform give the subject, and the name ties the voicemail to the hook |
| 6 | A voice you can hear | Default: backlog. Three seconds of "Hi, it's Ravinder" under beat 8 is worth a new revision when the episode can play it |

## Rubric (CA fun and USP)

The brief calls this a 12-item rubric; the file has 13 heuristics (P1 was added on 21 Nov), so all 13 are scored. It is written for a played episode. Scores are for what the trailer as scripted shows and promises. No viewer was observed, so F6 is a judgement from the text.

| Heuristic | Score | Evidence |
|---|---|---|
| F1 Early hook | 3 | Cast line from 0.3 s, "Ravinder's on the line, from his mobile.", with the chip `THE BOSS IS CALLING` |
| F2 Challenge | 2 | One choice with a tempting wrong answer, readable for 2.5 s with the cursor on it. No margin (minor 1) |
| F3 Agency | 2 | Two acts change what a person says: the email gets Tom's "I'll release it now", the pick gets Graham's "I'll hang up and ring them both myself." The other outcome of each is not shown (minor 5) |
| F4 Living world | 2 | Graham speaks three times and Tom answers in his own words. A person is on screen 16.432 s of 74.579 s (22%); none from 8.848 s to 42.556 s |
| F5 Pace | 2 | In range at 74.579 s, but 41% cards and a forecast 10.2 s of held stills after the voice (Major 2); the topic line sits on a list that does not move (Major 1) |
| F6 Tell someone | 2 | "A voice proves nothing" can be repeated, and the "The only" claim is there. Not observed |
| O1 Goal and method shown | 3 | The From line is filled in as the chief executive, the ask is said, and the pay-off is shown: money promised and silence |
| O2 Attacker reasoning | 2 | "Keep it quiet" and "says don't ring him" show the scammer closing off the check. Why finance, and why that afternoon, are left to the episode |
| O3 Turned into defence | 3 | "Ring back on a number you already hold", tied to a cue just seen and acted out by Graham |
| O4 Tone | 3 | No fear language. Tom is not mocked and the viewer then takes his seat. Graham is treated as able |
| A1 Correct | 3 | Ringing out on a saved number beats a faked inbound number (att `:416`); a voice built from public recordings (att `:407`) |
| A2 Safe takeaway | 3 | Pattern level only: email bodies and the ask template hidden in both halves; the advice is proportionate |
| P1 Practice or outcome | 2 | The habit is applied once, on a new call, and its outcome is shown. The bad path is not (minor 5) |
| **Total** | **32 of 39** | No zero; both accuracy items at 3. R2 scored r3 at 30 |

### Rubric usefulness

| rubric item | helped? (yes/partly/no) | evidence |
|---|---|---|
| F1 Early hook | partly | Confirmed R2's hook chip does its job; found nothing new |
| F2 Challenge | yes | The "moment of thinking" test is what made me time the wrong answer's 2.5 s against silent reading and look for a donor beat (minor 1) |
| F3 Agency | yes | "Choices visibly change outcomes" pointed at the unseen "There we are. Paid." (minor 5) |
| F4 Living world | partly | Prompted the person-on-screen count (22%); it led to no finding this round |
| F5 Pace | yes | "No stretch that feels padded" is the source of both Majors: the still list and the forecast tails |
| F6 Tell someone | no | Needs a real viewer's words; a script review can only guess |
| O1 Goal and method | yes | The frame for the S2 and S3 check that the seat is real and its pay-off is on screen |
| O2 Attacker reasoning | partly | Showed which two lines carry the reasoning; nothing to fix |
| O3 Turned into defence | yes | "A cue they could actually see" led to minor 4: the pick's cue is the number while the lesson's word is the voice |
| O4 Tone | partly | Re-checked that Tom's reply does not make him the fool; unchanged since R2 |
| A1 Correct | yes | Drove the cited-line truth table |
| A2 Safe takeaway | partly | Confirmed the hides; the test overlaps S7 and added nothing of its own |
| P1 Practice or outcome | yes | "Both the good and the bad path are shown" is the direct source of minor 5 |

## Not checked

- No take, frame, audio clip or render was opened. Whether a row hover shows in capture (Major 1) is not known; it is a dry-run check.
- Beat and gate arithmetic was re-worked only for the beats I propose to change and for the 14 cut times. The rest is the timing review's ground.
- The forecast clip lengths in Major 2 are the script's own 0.39 s a word, not measurements.
- The close layout, crops, music position and `lint-edit` result were not reviewed.
- The R1 reviews and the R2 timing review were not read; the R2 sell review and the script's dispositions table were.
- Scenario lines the script does not cite were not checked.
