# ca12 trailer script r7: R4 delta sell and truth review

Reviewed: `docs/video/scripts/ca12_trailer_script_r7.md` (dc43df6c2), 27 Nov 2026, as a delta on r6 (`ca12_trailer_script_r6.md`) and the R3 sell review (`ca12_trailer_script_r6_review_R3_sell.md`), against `docs/video/recipes/ca-trailer-rules.md` and the lines the script cites in `scenarios/ca12_visitor_tailgater/`, `scenarios/ca12_visitor_tailgater_defend/` and `scenarios/_office_kit/ink/camila_ospina_ca12.ink`. The script was not edited. Gates, beat arithmetic and framing belong to the timing review; I spot-checked the beat times for the three studio-door shots (70, 77, 81 and 85 beats give 47.706, 52.476, 55.202 and 57.928 s) and they hold.

**Counts: 0 Blocker, 0 Major, 4 minor.**

## Verdict

Every R3 sell finding is closed or dispositioned with a reason I accept. The r7 changes introduce no Major. The chip `YOU POINT HER TO RECEPTION` does what R3 Major 1 asked: Camila's "Oh, of course. I'll do that." now answers something the viewer has read. The scene is true to the scenario in every line I opened.

The residue is on the second half of the lesson. After r7 the visitor's departure is heard and named but probably not seen, and `door_walk` then carries a chip that repeats its caption. That is a sell weakness, not a falsehood, so I hold it at minor. All four minors are cheap and none changes the beat table.

## R3 sell findings: closure

| R3 finding | r7 disposition | Closed? |
|---|---|---|
| Major 1, her reply answers a pick the film never shows | Fix A: `door_reply` chip `YOU POINT HER TO RECEPTION` (26 characters, no gate) | Yes. Read in order: v26a, chip, her reply, v26b. The reply now has a set-up (T3). New residue in minor 1 |
| minor 1, `door_walk` most likely to miss, fallbacks in the wrong order | Dry run first; arrival at the door is the main spec; the merged world-view shot is conditional; the card is the last fallback | Yes. The script now says the scene is unscouted, in the body and in owner question 3 |
| minor 2, walk-along staged, owner question silent on it | Removed: the learner arrives at the door after she has gone. Compression note and owner question 3 say she goes alone in the game | Yes for the take and the question. One sentence of the script still says the learner "follows her" (minor 3) |
| minor 3, three door situations in the defend half | No change, reason given (the colleague with no badge is S6's hard item; cutting it is the owner's call) | Accepted. `choice` is still silent and its answer ("Check first") still sits beside the lesson, but the lesson is now the louder of the two |
| minor 4, blue card says front desk, scene is on the studio floor | Timed chips `LATER, ON THE STUDIO FLOOR` (0 to 1.5 s), then `A VISITOR YOU DON'T KNOW` | Yes, with a timing note (minor 4) |
| minor 5, "pushy visitor" has no pushy visitor | Kept; T7 note reworded to say the visitor gives it a subject though she is polite | Yes. The line is still the only no-blame line among 32 cached Lorna clips for the two episodes (owner question 1) |
| minor 6, batch clips not cited as M16 asks | Paths, measured lengths (4.752 s, 3.048 s), ceilings (5.797 s, 3.589 s) and one-beat fallbacks given | Yes. Both clips are marked voiced |
| minor 7, the take must set `kit_quiet` | `t24` sets `kit_quiet=true`, reads it three times, fails if any reading is not `true` | Yes. Matches att `:1674` (bark), `:1508` and `:1532` (send-in), `:2162` (Delphine) |
| Owner question wording, 1, 3 and 4 | Taken: 3.0 limit called a narrator rule; question 3 rewritten; row 4 and row 7 split into questions 4 and 5 | Yes |

## The points asked about

### The studio-door scene and the chip `YOU POINT HER TO RECEPTION`

True to the ink. The learner's pick in the game is "Reception's just through there. They'll sign you in." (`camila_ospina_ca12.ink:37`), "point her to reception" is a fair five-word reading of it, and her reply is verbatim at `:39`. The scene's setting is also true: she is hidden at the door tile on arrival (att `:1688`–`:1704`) and Delphine's bark fires on `kit_ca12_done` with `door_choice === 'reception'` and `kit_quiet === true` (att `:2162`). The chip is not spoken and has no gate. It sells: the film now shows cue (a visitor you don't know), a plain action, and her agreeing.

What the viewer still never sees or hears is her introduction. `door_ask` ends 0.1 s before "Hi, I'm Camila, here for Yasmin Chaudhry. She said to come straight up." and `door_reply` opens on her reply, so the reason a polite colleague might wave her through (she names a real person and says she was told to come up) is in neither shot. The script's S6 paragraph still says it is. R3 did not raise this and I do not hold it as a finding: the chip `A VISITOR YOU DON'T KNOW` carries the cue, and the film is 74 s. It is worth one sentence in the S6 paragraph so the owner is not told the film shows something it does not.

### The learner arriving at the door

True as staged, and honest. The learner never walks with her and the script says so in three places. The shot ends with the figure at the door's inner tile without crossing, which is what the game allows.

Two reading problems remain, both in minor 1: she is probably not in the picture, and v26b can sound like a correction of what the scene just showed.

### Muting Delphine by aborting her POST /tts

It costs the sell almost nothing and it costs the truth nothing.

Sell. Delphine's line ("Pop your name in the book and I'll let Yasmin know you're here.", 3.984 s) would have run under v26b, add a fourth voice in a 2.7 s shot, and introduce a character the film never shows. The script's own "never on screen or spoken" list already holds Delphine's voice out. What the line would have added is the sign-in, the payoff of "walk them to reception". That payoff is better carried by a chip (minor 2) than by an unseen voice.

Truth. Nothing the film says or shows is false without it. Her line is a bark that fires after the visitor reaches the door tile; leaving it out removes a consequence, it does not misstate one. The `muted` log entry, the log of every `POST /tts` with its status and the `silencedetect` check on the window are the right guards against a retry slipping through. The engine's TTS path warns and carries on when a request fails (`public/break_escape/js/systems/tts-manager.js`, the `catch` blocks), so an abort does not raise a toast or a fallback voice.

One risk, not a finding: the abort matches the bark's text, so if the episode ever rewords Delphine's line the mute fails silently. The `silencedetect` check catches that on the next take.

### The new v26b, "Walk them to reception."

Wording passes. Four words, 0 stops, 2.28 s governing, 0.35 s slack (above the 0.3 s floor), reserve "Walk them back." given. It is the episode's own advice (att `:734`, def `:573`: "Can I help you find someone? I'll walk you to reception."), plain without the game, and it no longer begins "Then", which R3 minor-read as arriving after she had agreed.

It still arrives after she has agreed, and that is the one residue: see minor 1.

### The chips `LATER, ON THE STUDIO FLOOR` then `A VISITOR YOU DON'T KNOW`

It does the job R3 minor 4 asked for: the blue card says "You run the front desk" and the next scene is not at the desk. Both chips are 26 and 24 characters, under the 28 limit, unspoken. "Later" is true: the scene comes after the desk queue (att `:1247`–`:1251`). The first chip shares 1.5 s of picture with v26a's first words and its caption; that is two text layers at once in the first 1.5 s, which M5 allows but the timing review should check at 9:16. See minor 4 for the one change I would make.

### S2 and wording search

I searched every VO line, caption, chip, card and close-card field in r7 for audit, authoris, booked, test, scope, red team, pen test, exercise, engagement and assessment. No hit. Camila is one of Jo's testers (att `ink/lorna_easton.ink:41`); the trailer does not say so, which is right. UK English: no fault found.

## Minors

**minor 1. Her leaving is heard and named, probably not seen, and v26b can read as a correction.**
Where: `door_reply` and `door_walk` (beats 14 and 15).
By the script's own expectation she is hidden 1.5 to 1.9 s after the pick and the chat closes 1.8 to 2.1 s after it, so at `door_walk`'s in she has probably gone, and `door_reply` is the portrait view, where her walk is not visible. The film then gives: her voice agreeing, a chip, an empty open door and a figure walking to it. R3 scored P1 on "she is seen going back to reception"; in r7 she is heard to agree and nothing shows her go. The script says "Camila still in sight at the in is welcome and not required", which is the honest position, but owner question 3 reads as if the viewer sees her leave.
Second part: the scene shows pointing succeed, and the narrator then says "Walk them to reception." A viewer can take that as "pointing was not enough". The episode's own recap is "You sent Camila to Delphine's desk to sign in." (`lorna_easton.ink:39`), so pointing is the game's accepted answer; the Monday card's walking is the stronger form.
Fix: no beat change. (a) Owner question 3: say she is heard to agree and is not seen leaving, unless the dry run shows otherwise. (b) The `door_walk` chip as in minor 2 gives the outcome. (c) If the dry run shows her visible at the in, keep the take and say so. Do not move the in earlier; the chat is open until her line ends.

**minor 2. The `door_walk` chip repeats the caption.**
The chip `BACK TO RECEPTION` (17) sits under the caption "Walk them to reception." (23) for the same 2.7 s: the same word twice, which a muted viewer reads as filler. The v26b reserve ("Walk them back.") leans on the chip to supply "reception" (script, reserve note), so the chip does have a use if the reserve is taken, but in the main spec it adds nothing.
Fix: change the chip to something the shot does not already say and the film does not otherwise show, `SHE GOES TO RECEPTION` (21 characters, 4 words, unspoken, no gate). It is true to the game (att `:1688`–`:1699`, and Lorna's "to Delphine's desk to sign in") and it supplies the outcome minor 1 says is missing. If the v26b reserve is ever used, "Walk them back." still reads next to it.

**minor 3. The thread sentence still says the learner follows her.**
The "lesson" paragraph at the top says "the learner points her to reception, she goes, and the learner follows her to the door she left by." The compression note and owner question 3 say the learner does not walk with her and the figure goes to the door after she has gone. "Follows her" reads as an escort, which is the R3 minor 2 problem in the one place that was not edited.
Fix: "and the learner walks to the door she left by." The beat table's wording for `door_walk` is already right.

**minor 4. Key the second timed chip to the visitor, not a fixed 1.5 s.**
`A VISITOR YOU DON'T KNOW` should appear when she does. The take logs `visitor-visible`, and the script already accepts that the shot may open on the door before she appears (she may be in the crop for under 3 s of 4.771 s). With a fixed 1.5 s, the cue chip can come up before or well after her.
Fix: `seat.chips` timing in the edit list from the take's `visitor-visible` mark, with `LATER, ON THE STUDIO FLOOR` running to it, and a floor of 1.0 s so the place chip is readable. Check the two layers (chip and caption) at 9:16 in the first 1.5 s.

## Truth against the scenario and ink

| Script claim | Source | Finding |
|---|---|---|
| Camila arrives and says "Hi, I'm Camila, here for Yasmin Chaudhry. She said to come straight up." | att `:1674`–`:1677`; ink `:33` | True, verbatim. Fires only with `kit_quiet` (att `:1674`); the take reads it three times |
| Three replies | ink `:37`, `:42`, `:47` | True |
| The pick "Reception's just through there. They'll sign you in." and her reply "Oh, of course. I'll do that." | ink `:37`–`:39` | True, verbatim |
| She walks back 0.5 s after the pick at 90 px/s to the door tile and is hidden | att `:1688`–`:1704` | True |
| Delphine's bark fires on `kit_ca12_done` | att `:2162`–`:2164` | True; text verbatim |
| The door opens for Jun, Delphine and Camila within 64 px and holds 2.5 s | att `:2125`–`:2132` | True |
| The learner's walk to the door | none | Staged by ordinary play; disclosed |
| v26a, v26b | att `:734`, def `:573` | True, near verbatim (the Monday card) |
| Yusuf: "Delivery? Studio's straight through." | att `:2325`–`:2329` | True; fires only when the desk exchange did not end in `got_it` |
| Following in sets `ca12_tailgated` | att `:1346`–`:1352` | Condition holds: `room_entered:training_room`, hi-vis worn, outcome not `got_it` |
| Jo's reserve "Nobody checked." | att `:1922` | True |
| Camila is one of Jo's testers | `lorna_easton.ink:41` | True; not said in the film |

## Rubric scores (trailer script, not a playtest)

Scored on what the script says the film will show. F6 cannot be observed from a script. R3 total was 29 of 36.

| Item | Score | Evidence |
|---|---|---|
| F1 Early hook | 3 | 0 to 3.4 s: a courier walks at a held door, "He badged in. You didn't." |
| F2 Challenge pitched right | 2 | `choice` holds a hard item; the pointer finds "Check first" (def `:453`, `:478`) |
| F3 Agency | 2 | The pick is named by a chip and its outcome is heard; the pick itself is off screen |
| F4 Living world | 2 | Three cast lines from three people: Yusuf, Camila, Lorna |
| F5 Pace | 2 | Game footage to 57.9 s; three door situations in the defend half's 18 s (R3 minor 3, accepted) |
| F6 Replay or tell | not observed | |
| O1 Goal and method shown | 3 | Hi-vis on, wait for a badge, walk in behind him, "You're in, among the client plans." |
| O2 Reasoning visible | 3 | The held door and the guard's "Delivery? Studio's straight through."; the contradicting panel line is hidden |
| O3 Turned into defence | 3 | Cue (`A VISITOR YOU DON'T KNOW`), action (ask, walk to reception), and the reply is now anchored by the chip. Was 2 |
| O4 Tone | 3 | Lorna's no-blame line; the visitor is polite; nobody is mocked |
| A1 Correct | 3 | Every line I opened matches; staging disclosed. Minor 3 is script wording, not what the film shows |
| A2 Safe takeaway | 3 | Pattern level; advice is help first, then reception |
| P1 Practice or outcome | 2 | The outcome is heard and named (minor 1), not seen |

Total 31 of 36 scored (R3: 29). Minors 1 and 2 together could take P1 to 3 only if the dry run shows her visible; otherwise the chip lifts it in the reader's mind but not in the picture.

## Rubric usefulness

| Date | Review | Episode | Item | Finding | New? | Change | Score before to after |
|---|---|---|---|---|---|---|---|
| 27 Nov | R4 sell, ca12 r7 | ca12 | F1 Early hook | Hook unchanged and still passes; no finding | No | none | 3 to 3 |
| 27 Nov | R4 sell, ca12 r7 | ca12 | F2 Challenge | Confirmed `choice` is still the hard item beside the lesson; nothing to act on | No | none | 2 to 2 |
| 27 Nov | R4 sell, ca12 r7 | ca12 | F3 Agency | Asked whether a choice is seen changing anything: the pick is named, not seen; fits the chip fix | Partly (the R3 Major 1 was found the same way) | none | 2 to 2 |
| 27 Nov | R4 sell, ca12 r7 | ca12 | F4 Living world | A count of cast lines; nothing to act on | No | none | 2 to 2 |
| 27 Nov | R4 sell, ca12 r7 | ca12 | F5 Pace | Pointed again at the crowded defend half; accepted last round | No | none | 2 to 2 |
| 27 Nov | R4 sell, ca12 r7 | ca12 | F6 Replay or tell | Not observable from a script | No | none | not observed |
| 27 Nov | R4 sell, ca12 r7 | ca12 | O1 Goal and method | Re-checked the first half step by step; no change since R3 | No | none | 3 to 3 |
| 27 Nov | R4 sell, ca12 r7 | ca12 | O2 Reasoning visible | No change since R3 | No | none | 3 to 3 |
| 27 Nov | R4 sell, ca12 r7 | ca12 | O3 Defence | "Cue plus action, anchored" tested the chip fix and passes; also showed the lesson says "ask, walk" while the scene shows "point" | Yes: the old review would have passed the chip without asking what the viewer is shown doing | none | 2 to 3 |
| 27 Nov | R4 sell, ca12 r7 | ca12 | O4 Tone | Kept Lorna's line despite its missing pushy visitor | No | none | 3 to 3 |
| 27 Nov | R4 sell, ca12 r7 | ca12 | A1 Correct | Drove the scene-against-scenario table; found the thread-sentence residue (minor 3) | Partly (a B/M/m truth check would find it too) | none | 2 to 3 |
| 27 Nov | R4 sell, ca12 r7 | ca12 | A2 Safe takeaway | Passes at pattern level; no finding | No | none | 3 to 3 |
| 27 Nov | R4 sell, ca12 r7 | ca12 | P1 Practice or outcome | Separated "outcome heard" from "outcome seen": the leaving visitor is no longer seen in r7 (minors 1 and 2) | Yes: the old review would have counted the reply as the outcome | none | 2 to 2 |
| 27 Nov | R4 sell, ca12 r7 | ca12 | Missed heuristic | Nothing in the rubric asks whether a narrator's instruction contradicts what the shot before it showed succeeding (minor 1, "Walk them" after pointing worked) | n/a | none | n/a |

## Not checked

- No take, edit list or render exists; every judgement of picture is from the script's description.
- Gates, slack figures, frame numbers, framing and masks: left to the timing review. I checked only the studio-door beat times.
- Scenario lines the script cites that I did not open: att `:1837`–`:1870` (Jun's loop and the reader tap), `:2257`–`:2261` (Yusuf's challenge radius), `:1417`, `:1970`–`:1974`, def `:453`, `:478`, `:487`, `:312`, `:329`.
- `door-gates.js` behaviour for a hidden NPC standing on the door tile (whether a hidden `openFor` NPC keeps the door open); the script's dry run logs `door_gate_closed` and settles it.
- Cached clip lengths and the `tts_cache` hashes.
- Whether the game's `POST /tts` request is made once at the bark or earlier by a preload; the script logs every request, so the take shows it.
