# ca00 trailer script r2, review R1 (sell and truth)

Reviewed: `docs/video/scripts/ca00_trailer_script_r2.md` (70.63 s, draft of 29 Nov), with the handover `tmp/handover/ca0/script_ca00_HANDOVER.md` and the checklist `docs/video/recipes/ca-trailer-rules.md`.

What I checked against: `scenarios/ca00_first_play/scenario.json.erb` `:1`–`:20` and `:75`–`:150` (cards 1 to 7, the room); `scenarios/ca00_first_play/ink/anjali_rao.ink` `:1`–`:40`; `scenarios/_office_kit/ink/darren_price_ambient.ink:36` (Darren's welcome); for the ca12 shots, `scenarios/ca12_visitor_tailgater/scenario.json.erb` `:5`, `:694`, `:754`, `:947`, `:987`, `:1020`, the `ask_reaction` knot of `scenarios/ca12_visitor_tailgater/ink/delphine_reception.ink` (`:104`–`:115`), and the marker files of ca12 `t06_the_call` and `t06r_the_call`. I ran a room-type grep over every `scenarios/ca*/scenario.json.erb`. Frames viewed (the drafter's scratch): c2, c4n, m_res, m_pre, m_call, m_flip and room. The privacy lines were checked against D267 and D269 as the draft quotes them, and against card 4 (`:100`–`:101`). I opened no SecGen file and no exploit guide.

## Verdict

The thread holds and the trailer is honest about what an induction is. The attacker's side is sold from 10 s, labelled as a later episode, and the privacy lines say no more than D267, D269 and card 4. Three Majors. The door shot uses a ca12 take whose Delphine line has since been changed in the game because it was wrong. n1 fails its gate, and the draft's suggested fix (grow to 6.50 s) still fails. And v6 "Make the call." says phone call over a face-to-face approach, as the general recipe for most episodes. Each fix keeps the length inside 70 to 75 s.

## Blocker

None.

## Major

### M1. The call and door shots use the retired t06 take, whose Delphine line the game no longer says (T11, T9)

The ca00 takes folder symlinks `t06_the_call` (recorded 23 Nov). Its marker reads "Go on then, I'll buzz you through. Studio's up the stairs on your left." (line-start at 15.013). The game was changed after that take: 42548d552 ("Delphine points to the ground-floor side door, not the stairs") and c4fed1a0d. The ink now says **"Go on then. Studio's through the side door on your left."** (`delphine_reception.ink`, `ask_reaction`, result 1). The ca12 R1 sell review raised "buzz you through" and "up the stairs" as a Major. The ca12 retake `t06r_the_call` (26 Nov) carries the current line, and ca12 r4 onwards uses it. As drafted, ca00 would put a line on screen that the episode no longer has, with its caption bar showing it.

Fix: take both `call` and `door` from `~/video-takes-local/ca12/takes/t06r_the_call.trimmed.mkv` and add the symlink. The t06r marks: `frame:menu-up:2` 14.358, `choose:2` 16.587, `frame:d1-subtitle-up` 18.144, line-start 18.194, line-end 21.486 (the line is 3.29 s, against 4.38 s before). Suggested points, which R2 must frame-check: `call` 15.55–17.85 (2.30 s; the click lands about 1.04 s in, as now; see M3 for why 2.30), `door` 18.00–22.50 (4.50 s; Delphine's audio runs about 0.48–3.78 s in, if the 0.29 s offset between mark and audio holds for this take, which needs checking). Net change +0.30 − 0.50, so the total is 70.43 s. Before render, check on t06r stills that the bar shows the whole line, that the "Door unlocked: Studio" toast is in frame (this is the T9 image), and that no player avatar shows. Update the cast-line row, the clearance notes and the truth check to the new words.

### M2. n1 fails its gate, and the fix the draft suggests still fails (M3, M4)

n1 "The course never asks for your real password or bank details." has 11 words, so its rate read is 6.27 s. It starts at 35.93 and ends at 42.20, against a cut at 41.93. The draft offers "the `real` shot grows to 6.50". That leaves 0.03 s of tail, and M3 needs 0.3 s, so the shot would have to be 6.77 s long. The reserve n1r "Never your real password or bank details." fits, but as the main line it has no verb. A muted viewer can read the caption "Never your real password" as an instruction ("never [share] your real password"). That is a fair habit but not the promise this beat makes. It works only while the card heading "Nothing real is asked for" is in frame. It also does nothing about the "It" problem the draft raises, because it drops the subject altogether.

Fix: **n1 "The course never asks for your real password."** 8 words with 0 stops: rate read 4.56 s, stop read 3.96 s. Cue 35.93, end 40.49, cut 41.93, so the tail is 1.44 s. These are card 3's own words, `:97` ("The course never asks for your real password, bank details or personal information."), with a clear subject. Bank details stay visible on the card in the same shot. Caption: "The course never asks for" [25] / "your real password." [19]. Reserve: keep n1r "Never your real password or bank details." (7 words, rate read 3.99 s, 1.91 s spare), which is acceptable as a fallback because the card heading is above it. If the owner wants bank details spoken, the other route is `real` at 6.80 s (total 71.23 s, or 71.03 s with M1), with no reserve needed. I prefer the shorter line, since it keeps the privacy section from dragging (m4).

### M3. v6 "Make the call." says phone call over a face-to-face approach, as the general step for most episodes (T11, T3)

In ca12 the learner pulls on a courier's hi-vis and talks to Delphine at the reception counter (`scenario.json.erb:5`: "pull on a hi-vis jacket, pick up a parcel, and see how far a friendly courier gets"; `:987`: "talk the front desk into buzzing you through the badge door"). Nobody makes a phone call. The game's stage tab reads "The call", and the pretext panel's header reads "Calling: Delphine Arvanitis", but both are engine-generic labels (`pretext-prep-minigame.js:141`). A viewer can't tell a portrait call from a counter chat, so the false claim is mostly invisible. The larger problem is the run "Most episodes start with you playing the attacker. Research the company and its people. Write the cover story. Make the call." The trailer offers that as the recipe for most episodes, and most attacker seats build an email, a text, a page or a CV, not a call.

Fix: **v6 "Make your approach."** 3 words with 0 stops: rate read 1.71 s, stop read 1.49 s. It's a new line, so the rate read governs. It needs the `call` shot at 2.30 s (cue 21.73, end 23.44, cut 23.83, tail 0.39), which M1 already allows for. It is true of every attacker seat: a visit, a call, an email. It also echoes the "Approach" button that sits in frame on the `pretext` shot just before. Caption: "Make your approach." [19]. Reserve: "Try it on." (3 words, same gate; a British idiom for trying to deceive someone). If the owner would rather keep the voiced v6, the minimum is to accept it as a minor on the strength of the game's own "The call" tab. I would not take that route, because of the generalisation.

## minor

### m1. The chip "Report, and no blame" brings back the promise that v13 and D267 retired (T11)

The orchestrator retired v13 ("never blamed"), and D267 cut the "never used for discipline" line because "no code enforces it". The chip "Report, and no blame" is card 7's own heading (`:112`), so it is in the scenario as S5 asks. On the close card, though, it reads as the same promise in two words, sitting next to the course's name. Fix: **"How to report"** [13] or **"Report when unsure"** [18]. Card 7 body: "Reporting when you are unsure is never wrong" (`:113`). Either still differs from the lesson (card 6).

### m2. The v12 caption fits in two lines, with no need for three

The draft notes that line 1, "One habit: check it yourself," [29], is over the limit, and proposes three lines. Dropping the comma gives **"One habit: check it yourself" [28] / "by a route you trust." [21]**, which is inside M5 and avoids a three-line caption covering the card's habit text (M18).

### m3. D269's privacy-notice pointer lives only on the card: make sure the n2 caption does not cover it

D269 (a) is "your name, email, progress and results" **and** a pointer to the organisation's privacy notice. n2 speaks the first half, word for word with card 4 (`:101`); the second half is only on the card ("see your organisation's privacy notice"). On c4n that sentence is the last line of the text, about 68% of the way down the panel. With the panel filling the frame at 16:9 scale 2, it sits just above a three-line caption's footprint (lowest 26%), so it could be close. In 9:16 at 1.125 the card text is about 18 output px, under M18's 32 px. Fix: get R2 stills of the `record` shot in all three aspects. If the pointer is covered or too small, set `voPos` top for n2. If it is still under 32 px in 9:16, use an M15 inset of that sentence at 2x with the label "PRIVACY NOTICE". As an option, the caption can shrink to two lines with n2r ("Your organiser sees your" [24] / "progress and results." [21]), but that drops name and email, which D269 chose to show.

### m4. Eighteen seconds of text cards in a row (rubric F5)

`real`, `record` and `habit` run back to back from 35.73 to 53.93 s, all on the same kiosk panel. Fix (no new takes): move `room` (v10) to between `record` and `habit`. The order becomes flip, real, record, room, habit, anjali_end. The room shot then breaks the cards, and it leads into Anjali in the same room. v10's gate is unchanged, since the shot length stays the same.

### m5. The hook sells the setting, not the course (rubric F1; owner's call)

Darren's "Welcome aboard. Good to have you on the floor with us." is in-world and on topic for an induction, and it fits the owner's note to open on an in-world line (ca12 Camila). It raises no question, though, and the attacker idea arrives only at 10.0 s (v2), with the first attacker footage at 15.3 s. An alternative, with the cost: cold-open on the t06r door (Delphine "Go on then. Studio's through the side door on your left." with "Door unlocked: Studio" and the chip FROM A LATER EPISODE). That puts the USP in the first second. The middle would then end on `call` with no payoff, and Darren's welcome would be lost. I lean towards keeping Darren for ca00 and asking the owner.

### m6. The flip panel heading "Take the calls" is wrong for a visitor desk (episode text)

On m_flip the heading reads "Take the calls", and the body says "Visitors arrive one at a time" (`:754`). The engine picks its calls copy (`episode-runner-minigame.js:128`) for the reception set, ignoring ca12's own `flipHeading` "Now you're the one on the desk" (`:694`). In ca00 it sits under v3 as the biggest text in frame. This is not a trailer fix. Add it to the "Episode text changes requested" table (ca12: the defend panel heading should be the visitor-desk heading), and re-take `t07_flip` once it lands, if the ca12 trailer has not already done so.

## nits

- **n1. "Pretext card" label (pass, no change).** On m_pre it is a small grey sub-heading above the three cover-story lines. It can't be cropped out without losing the lines (label at y 325, lines from y 355). The narrator says "Write the cover story." over it in the same second, so the trade word comes with its plain gloss, which W5 allows. It gives nothing away (S7: CA spoilers are fine, and three courier lines are a pattern, not a lure that could be copied and sent). In 9:16 at 0.5625 it can't be read anyway.
- **n2. Citation offsets.** The truth check cites heading lines. The texts are card 2 `:93`, card 3 `:97`, card 6 `:109`, card 7 `:113`. Add Darren's source, `_office_kit/ink/darren_price_ambient.ink:36` ("Welcome aboard. Good to have you on the floor with us.", word for word).
- **n3. v10 citation.** "Every episode is set in a working office." is true: every `scenarios/ca*/scenario.json.erb` uses an `room_aw_*` company room (Quayholt, Brightwell, Tarrowby, Merrin & Sallow, Carrholme). Cite that rather than ca00's room at `:143` (it's at `:145`), which can't support "every".
- **n4. v3 "take the other seat".** It's close to T8's banned "the other seat at the kiosk", but without "kiosk" it reads plainly after "playing the attacker". Keep it; it's voiced.
- **n5. v5 "Write the cover story."** The learner picks lines and fills a name rather than writing freely. The game's own stage tab says "Write", so it passes.
- **n6. `only` clip 0.002 s over its ceiling.** The draft's 0.1 s move at the split is the M16 fallback; R2 should confirm it on the beat grid.

## Checks that pass

| Check | Result | Evidence |
|---|---|---|
| v2 | true | card 2 `:93`: "In most episodes you play the attacker and build the attack from a company's public details" |
| v4 | true | m_res: Merrin & Sallow site and the Friendface post (`ca12 :947`), pinned |
| v5 | true | m_pre: aim (`ca12 :987`), the found detail, three lines (`ca12 :1020` and the ink choices), recipient |
| v3, T4 | true, pass | card 2 `:93` "Then comes a scored defend half"; flip body `ca12 :754` "Visitors arrive ... one or two will try to talk their way past a check", the same trick as the door |
| n1 (after M2) | true | card 3 `:97` |
| n2 | true | card 4 `:101`, "can see your name, email, progress and results", and D269 (a) word for word |
| D267 | pass | no discipline or "never blamed" promise in VO or captions (the chip in m1 is the one edge) |
| v12, T2 | true, pass | card 6 `:109` "stop and check it yourself through a route you already trust"; one lesson, said once |
| Anjali, T7 | true, pass | `anjali_rao.ink:25`, word for word; it closes the loop (you're set; report what feels wrong) and needs no answer |
| S2 | pass | v4, v5 and v6 are attacker imperatives; the trailer's own text has no audit, authoris, booked, test, scope, red team, pen test, exercise, engagement or assessment. ca00's scope note (`:78`) and the ca12 brief (`ca12 :5`, "red team", "booked test") are in no shot (c2, c4n, m_res, m_pre, m_call, m_flip checked) |
| S3 | pass | ca00 has no attacker seat; the attacker shots are chipped FROM A LATER EPISODE (owner ruling 29 Nov) |
| S4 | pass | one "The only..." line, late, about the course |
| S5 | pass (wording in m1) | two chips, both in the scenario (`:104`, `:112`), neither the lesson |
| S7 | pass | no score, tally or debrief page; the "Debrief" stage tab on m_flip is a label; the influence meter is a game gauge, not a score; m_sort is dropped |
| Banned words | pass | no "Break Escape", "red team", "authorised exercise" or "and that's the point" in VO, captions, chips, cards or frames checked |
| Real cases | pass | none named; Merrin & Sallow and Quayholt are fictional |
| UK English, W1 | pass | "organiser", "organisation"; no -ize, "color" or "cybersecurity" |
| W3, W4 | pass | v1 is the batch opener; the CTA string matches |

## CA rubric (0 to 3, scored on what the trailer shows a viewer)

ca00 is not gated on F3 and O1 (D264); they are scored for the record.

| Item | Score | Evidence |
|---|---|---|
| A1 correct | 2 (3 once M1 and M3 are applied) | the stale Delphine line; "Make the call" over a counter conversation; every card line matches its source |
| A2 safe takeaway | 3 | the cover story stays at pattern level (three courier lines, no lure that could be sent); the habit is proportionate ("a route you trust"); privacy claims are no stronger than card 4 |
| F1 hook | 2 | in-world and warm (Darren, 0–4 s), but no question raised; attacker idea at 10.0 s (m5) |
| F2 challenge | n/a | not visible in a trailer |
| F3 agency | 2 | option 2 clicked at the call, then the door opens and the toast shows; one pick, with its consequence straight after |
| F4 world | 2 | Darren and Anjali in person-chat, Delphine's portrait, the training room with three staff; the middle is browser and kiosk panels |
| F5 pace | 2 | 15 to 32 s cuts every 2 to 5 s; then 18 s of kiosk cards (m4) |
| F6 want to play | 2 | the attack run (research, story, approach, door) is the draw; the second half reads as an induction |
| O1 attacker goal and method | 3 | aim on screen ("talk the front desk into buzzing you through the badge door"), three steps said and shown, and the door opens |
| O2 attacker reasoning | 2 | why it worked is on screen in the found detail ("parcels for her pile up at reception") but never said |
| O3 transfer | 2 | the habit is stated clearly, but over a card, and is not tied to a cue from the attack just shown |
| O4 tone | 3 | no fear framing; "report anything that doesn't sit right"; privacy said plainly with no blame |
| P1 see it play out | 1 | the flip shows that a defend half follows; no use of the habit or its outcome is shown |

Total 26 of 36 on the 12 items scored (F2 not scored), with no zero. Accuracy averages 2.5, fun 2.0 and USP 2.5. The USP comes through well for an episode with no attacker seat of its own. Fun is the weak side because the second half is cards.

Rubric usefulness: F5 led to m4, F1 to m5, and A1 to M3.

## Not checked

Beat-grid placement, framing stills, the close-card layout and the measured lengths of new lines (R2). I did not view t06r frames, the c3, c5, c6 or c7 card frames, or the t05 Anjali frames, and did not listen to any clip.

## Counts

B 0 · M 3 · m 6 · n 6
