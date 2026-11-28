# ca02 trailer script r3: R3 sell-and-truth review

27 Nov 2026. Independent review of `docs/video/scripts/ca02_trailer_script_r3.md` (d687a8d08) against `docs/video/recipes/ca-trailer-rules.md`, the ca02 scenario and ink files, and the CA fun/USP rubric. No earlier ca02 review was read. The script was not edited.

Reviewed on CA0's ruling for owner question 2: every voiced line is captioned (M5), Chidi's cast shots get burned captions, and `t07_chidi_prompt` is retaken with his bubble hidden, as in ca07.

Gate used throughout: the longer of words x 0.57 s and (words x 0.495 s + 0.3 s per internal stop), ending at least 0.30 s before the cut or the next line.

## Verdict

The spine is right: a CV arrives, you send one, one comes back at you, a colleague asks, the narrator answers. The attacker seat is real and every claim about it holds. Four things stop it going to voice as written.

| Severity | Count |
|---|---|
| Blocker | 0 |
| Major | 4 |
| minor | 8 |

Majors in one line each:

1. v22 does not say who takes the step, and the next line makes it sound like sending the email runs the code.
2. v25's "Two clicks open it." is the lure's promise spoken as the narrator's fact, and "two" lands against "one more step".
3. v26's first sentence is five words, not four. It overruns `lesson_a`, and its single caption puts "is the trap" under the genuine CV.
4. The caption ruling is not written through: two voiced lines have no burned caption, and `t07` is still listed as reused.

## Majors

### Major 1. v22 hides who takes the step (T11, rubric O2)

"Attach a CV. One more step runs its hidden code." sits in a run of orders to the attacker: apply, attach, then "one more step". A listener takes the step as the attacker's next move. The next line is "Email it to Fatima, the recruiter.", so the natural reading is that sending it runs the code. The episode's point is the opposite: Office blocks the file, so the attacker needs the recruiter to act (att:900 "it only runs if she switches content on"; att:921 "any lure needs her to take one more step"; att:725 "whatever you send has to get her to take one more step herself"). That is the attacker's reasoning, and it is what makes v26 make sense 30 s later. T11 calls this cause and effect with the middle missing.

The `build` window allows 14 words across v23 and v22 (24.59 to 33.32 s, one 0.3 s gap), so the fix has to stay at 10 words while v23 keeps its 4.

- Replacement v22: "Attach a CV. One step from her runs hidden code."
  - 10 words, 1 internal stop. Rate read 5.70 s, stops read 5.25 s, governs 5.70 s. Start 27.37, end 33.07, cut 33.62, clear 0.55 s. Pass.
  - Caption: "Attach a CV.\nOne step from her\nruns hidden code." (12, 17, 17)
  - "Her" arrives 0.75 s before v5 names Fatima. Check by frame that the To line (Fatima Begum, Recruitment Lead) is inside the `build` window; if it is, the pronoun has its referent on screen.
- If the To line is not in frame, the pronoun-free line: "Attach a CV. Unlocking it runs its hidden code."
  - 9 words, 1 stop. Rate read 5.13 s, stops read 4.76 s, governs 5.13 s. Start 27.37, end 32.50, clear 1.12 s. Pass.
  - Caption: "Attach a CV. Unlocking it\nruns its hidden code." (25, 21)
  - It sets up "Locked for privacy" in v25, but "unlocking" is a looser gloss of "switches content on" than "step" is. Second choice for that reason.
- `lands` chip: `ONE MORE STEP, FROM HER` (23) in place of `ONE MORE STEP` (13), so the phrase the lesson returns to is on screen with its owner.

### Major 2. v25 states the lure's promise as fact (T11), and "two" fights "one" (consistency)

"Locked for privacy, it says. Two clicks open it." The first sentence is attributed. The second is not, so the narrator is telling the viewer that two clicks open the CV. In the episode those clicks are what lets the file run: "This one stays blank until you switch content on ... that switch is the step the file needs before it can run anything" (att:345). Nothing in the episode says the CV then opens; only the attacker's email does (att:318).

It is also where the three phrasings stop agreeing. See "One more step, two clicks, extra step" below.

- Replacement v25: "Locked for privacy, it says. One more step."
  - 8 words, 2 internal stops. Rate read 4.56 s, stops read 4.56 s, governs 4.56 s. Start 41.07, end 45.63, cut 46.80, clear 1.17 s. Pass.
  - Caption: "Locked for privacy, it says.\nOne more step." (28, 14). Two lines, not the script's three.
  - The fragment reads as the email's voice, the two clicks are on screen in the email's own sentence, and the viewer has heard what one step does.
- If the owner wants the clicks spoken: "Locked for privacy, it says. Just two clicks."
  - 8 words, 2 stops, governs 4.56 s, clear 1.17 s. Pass. Caption (28, 16). "Just" puts the sentence in the sender's mouth, which fixes the truth point but not the count.

### Major 3. v26 overruns `lesson_a`, and its caption labels the genuine CV a trap (M3, M5, rubric O3)

Three faults in one line.

1. The script says the first sentence ends at 59.17 s on the rate read. That is 4 words x 0.57. "A real CV just opens." is 5 words: 2.85 s, ending at 59.74 s from the scripted start, 0.41 s after the cut at 59.33. Starting at the earliest allowed point (56.79) it still ends at 59.64. "Set the clip's start so the pause sits on the cut" cannot be met on the estimate.
2. v26 is one `vo[]` cue with one three-line caption. From 56.89 s a muted viewer reads "step is the trap." under Tendai Shava's genuine application for 2.4 s. The course page plays muted (M5).
3. The caption breaks "an extra / step" inside a phrase, which M5 names as the fault to avoid.

The lesson also names the cue and leaves out the action. Chidi asks "Do I?" and the answer he gets is a description. The episode's own lines end in the action: "is the one to report" (`ca02_cv_lures_defend/ink/fatima_begum.ink:25`), "ask for a plain copy and report it" (att:520), "He reported it instead" (att:529).

Fix: voice the lesson as two clips and split the shots 5 and 8 beats. The total stays 113 beats.

| Shot | Beats | Time (s) | Dur |
|---|---|---|---|
| lesson_a | 5 | 56.69–59.99 | 3.30 |
| lesson_b | 8 | 59.99–65.26 | 5.27 |

- v26a: "A real CV just opens."
  - 5 words, 0 stops. Rate read 2.85 s, stops read 2.48 s, governs 2.85 s. Start 56.79, end 59.64, cut 59.99, clear 0.35 s. Pass. Max clip 2.90 s.
  - Caption: "A real CV just opens." (21)
- v26b: "An extra step is the trap. Report it."
  - 8 words, 1 stop. Rate read 4.56 s, stops read 4.26 s, governs 4.56 s. Start 60.09, end 64.65, cut 65.26, clear 0.61 s. Pass. Max clip 4.87 s.
  - Caption: "An extra step is the trap.\nReport it." (26, 10)
- Reserve v26b: "An extra step is the trap."
  - 6 words, 0 stops. Rate read 3.42 s, stops read 2.97 s, governs 3.42 s. End 63.51, clear 1.75 s. Pass. Caption (26).
- The script's current second sentence does not fit as its own clip: "One that wants an extra step is the trap." is 9 words, 5.13 s, ends 65.22, clear 0.04 s. Fail.
- Takes: `real` holds 4.0 s and feeds 3.30 s from 0.10 s, which fits. `trap` holds 7.0 s for 5.27 s.

The lesson stays one lesson (T2): a cue and what to do about it. "Report it" is safe advice here because it hangs on a specific cue (rubric A2), and the brief says reporting when unsure is never marked down (att:159).

Considered and not recommended: opening the answer with "No." It needs a 6 and 7 beat split, and then only the 6-word reserve fits `lesson_b`, so it costs "Report it."

### Major 4. The caption ruling is not written through (M5, M6)

As written, `hook` and `chidi_end` carry no burned caption. Under the ruling that is an M5 fail on both voiced cast lines. The script's fallback paragraph has the caption text right; the rest of the file still describes the bubble version.

What has to change:

1. Beat rows 1 and 11 say "his words in the game's speech bubble". Both go.
2. `t07_chidi_prompt` moves from "Existing, reused" to a retake (`t07r`) with the bubble hidden, done as ca07's retake does it. The windows are restated from the retake's own audio marks: `hook` in = first line's audio start minus 0.26 s; `chidi_end` in = second line's audio start minus 0.13 s, out before Fatima's next line. The current figures (6.157–8.466, 11.528–17.066) are the old take's.
3. The framing note "the bubble must be whole in every aspect" goes. With no bubble and no speaker prefix (M6), nothing points at the speaker, so the crop centres on Chidi and no other member of staff is nearer the middle of the frame. This matters most on `hook`: it is the first picture of the film, and Zainab is moving until 5.28 s in the old take.
4. "Do I?" gets its own caption cue and holds to the cut, so the question lands alone.

Replacement lines (burned captions in `lines[].text`, `caption_breaks: true`, no `speaker`):

| Shot | Line | Words | Caption (counts) | Gate |
|---|---|---|---|---|
| hook | "Got a CV in for the driver job." | 8 | "Got a CV in\nfor the driver job." (11, 19) | Cast audio, measured 2.31 s in the old take; in a 3.30 s shot from 0.26 s, clear 0.73 s. Formula read 4.56 s does not apply to a recorded cast line; re-measure in `t07r` |
| chidi_end, cue 1 | "Microsoft's blocked it." | 3 | (23) | One recorded line of 12 words, measured 5.54 s; in a 6.59 s shot from 0.13 s, clear 0.92 s. Re-measure in `t07r` |
| chidi_end, cue 2 | "He's sent steps to get round it." | 7 | "He's sent steps\nto get round it." (15, 16) | as above |
| chidi_end, cue 3 | "Do I?" | 2 | (5) | holds from its word to the cut |

No narrator line overlaps either shot (M9), and these are barks in the room view, so there is no subtitle bar to double (M11).

## minors

**m1. `lesson_a` shows a PDF against a Word trap.** A viewer who notices the labels (`Tendai_Shava_CV.pdf`, then `CV_JKerr_protected.doc`) can take away "PDF safe, Word risky". The episode goes out of its way to say otherwise (att:383, Darius Petrauskas's genuine Word CV). Record both row 3 (Tendai) and row 5 (Darius, `Darius_Petrauskas_CV.docx`) in the `real` section and pick at the frame check. If Darius is used, the third chip repeats the shot; swap it for "Researching the recruiter" (25), att:583. No VO change: v26a stands at 5 words, 2.85 s.

**m2. The same paragraph is on screen three times.** `item` (5.93 s), `choice` (3.30 s) and `lesson_b` (5.27 s after Major 3) are one framing of one email: 14.5 s of a 74.5 s film. Give `lesson_b` something new: an edit-layer outline on `ask-box` that comes up on "extra step" (about 60.6 s). No line change; chip `THE EXTRA STEP` (14) stays.

**m3. "The one sentence" is two.** Owner question 1(a), the `item` row and `ask-box` call the kept text one sentence, then quote two: "For my privacy the document is protected." and "When it opens, click Enable Editing and then Enable Content at the top of the page, and the CV will appear." Both must be in frame, because v25's "it says" points at the first. Replacement wording for the script: "the attachment label and the two-sentence paragraph that asks for the step (28 words)". `ask-box` covers both sentences.

**m4. `item` chip.** `10:10 · JOB APPLICATION` (23) carries a clock time that means nothing to a viewer. Replacement: `A JOB APPLICATION ARRIVES` (25).

**m5. "Pretext" in the `build` window (W5).** The script logs the field label as a note. It is a trade word, readable at zoom 2 for 9 s, and the fix is the same flat patch the script already uses elsewhere. Patch it in all three aspects; keep row 5 of the episode table for the label change.

**m6. S6 reasoning is thin in the script.** The `choice` row says "a choice a busy recruiter could get wrong" and stops. The rule asks why. Replacement text for the row: "Hard because the email gives a kind reason (privacy), a Word CV is what she expects, and Report against Delete is not obvious either." The viewer has been told the trick by this point, so the shot works as "would you have, cold?", which is honest. T4 needs this item, so it stays.

**m7. v31's word count.** "Learn on Hacktivity.co.uk." is gated as 3 words (1.71 s). Spoken it is "Hacktivity dot co dot U K": nearer eight beats, and likely 2.2 to 2.6 s against a 2.23 s maximum. The script already says to report an overrun. Voice v31 and v30 first, before the six episode lines, so the close is known before anything else is spent. No replacement: W3 fixes the string (3 words as written; formula 1.71 s, not to be trusted for this line).

**m8. Citations.** "att:920" for "any lure needs her to take one more step" is att:921. The T2 header cites att:525 where the VO notes cite att:520; both lines exist and say what is claimed.

## Sell to a general viewer

What works:

- The definition answers "what is this and why should I care" in nine words over a screen of applications. "Built to break into your firm" is the stake.
- Three attacker orders in a row (apply, attach, email) over the builder filling in. This is the course's pitch shown, not described.
- The flip is the same trick with its reason to trust, then a silent 3.3 s on the buttons. That silence is the best beat in the film.
- Chidi's question is a real one about the topic, and the narrator answers it.

What costs it:

- Nothing happens for 16.5 s: a flat line in an office, a 5.9 s brand card, a still inbox. The shape is fixed by W4 and the 5.112 s clip, so this is a batch point, not a ca02 one. With the bubble gone the hook depends on the crop making Chidi the obvious speaker (Major 4).
- The attack half has no payoff picture. `lands` shows the reasoning lines for 4 s and cuts. It is honest, and the reasoning lines ("She opens CVs from applicants she does not know") are worth their time on screen.
- Cards are 21.75 s of 74.49 s. Three of the four are forced.

## Truth, line by line

| Line | Verdict | Rests on |
|---|---|---|
| Chidi: "Got a CV in for the driver job." | True, the game's own bark | att:1144 |
| v1 | Fixed line (W4) | |
| v20 "a job application built to break into your firm" | True | `ink/fatima_begum.ink:45` (foothold, HR machine); att:427 "a way into Tarrowby's network" |
| v2 "First, you play the attacker." | True | att:820-840, att:706 |
| v3 "Their careers page names the job and the manager." | True | att:784 |
| v23 "Apply for that job." | True | att:829, att:636-643 |
| v22 "One more step runs its hidden code." | True as a condition, misleading as heard | Major 1 |
| v5 "Email it to Fatima, the recruiter." | True | att:823-825 |
| v24 "Now you're the recruiter." | Near enough: the learner covers her inbox | att:159 |
| v25 "Locked for privacy, it says." | True | att:318 |
| v25 "Two clicks open it." | Not supported: the episode says the clicks let the file run | Major 2 |
| Chidi: "Microsoft's blocked it. He's sent steps to get round it. Do I?" | True, the game's own bark | att:1151 |
| v26 "A real CV just opens." | True, the episode's words | att:425, att:525 |
| v26 "One that wants an extra step is the trap." | True | defend ink:25, att:520 |
| v30 | True of the course and of this episode | S4 |
| v31 | Fixed line (W3) | |

All 12 caption lines and 3 chips were recounted; every count in the script is right.

## Is the attacker seat honest?

Yes. The learner reads the careers page, picks the vacancy and the manager's name, writes the application, picks the attachment and sends it to a named recruiter. S3's test (an attack the learner builds and sends) is met, and the tabs and v30 are true here.

Three things keep it honest and should stay as they are:

- The "CV" is a label picked from a list of two (att:706, att:711), and the footage shows it being picked as a label. The trailer never claims the learner writes code.
- The learner's own application has no "switch it on" wording; the builder's asks are "confirm you have received my CV" and "No rush at all" (att:659-669). The talk-round sentence exists only in the defend item. The script does not imply the learner wrote it, and should not start to.
- Chidi's CV comes from a second attacker for a different job (att:529). Cut together, a viewer will assume the learner's application reached him. Nothing spoken says so, and the reading does no harm. Left as the script has it.

## "One more step", "Two clicks", "extra step"

As written the viewer hears, in order: "One more step runs its hidden code" (v22), "Two clicks open it" (v25), "He's sent steps to get round it" (Chidi), "One that wants an extra step is the trap" (v26).

"One more" against "extra" is no problem; they are the same phrase to a listener. "Steps" in Chidi's mouth helps. The break is v25: a number changes (one, then two), a noun changes (step, then click), and the clicks are described as opening the file when the first half said a step runs code. A viewer has to work out that the two clicks are the one step.

With Majors 1 to 3 applied it reads: "One step from her runs hidden code", "Locked for privacy, it says. One more step.", "He's sent steps to get round it.", "An extra step is the trap. Report it." One noun, heard four times, with the two clicks on screen as what the step looks like. The chips follow: `ONE MORE STEP, FROM HER`, then `THE EXTRA STEP`.

## How much of the Jordan Kerr email is safe to show (S7)

The body is five lines and 40 words (att:318). S7 keeps one thing of this kind off screen: a full worked lure that could be copied and sent.

- **Safe, and needed:** the attachment label `CV_JKerr_protected.doc` and the two-sentence paragraph (28 words). This is the tell. It is the pattern every awareness page describes, it comes with no file and no method, and v25 and the `choice` shot do not work without it. Option (a), with m3's correction.
- **Safe but not worth the frame:** the subject "Job application". It adds nothing.
- **Keep out:** the whole body in one frame with the sender line, which is option (b). That is a complete message, and the rule draws its line there. The harm is small; the breach is of the rule's letter and of rubric A2's "pattern level".
- **A cost of (a) to accept knowingly:** "Dear Hiring Manager" and "the vacancy" are the item's second tell (att:346) and are harmless to show. Cropping them loses a contrast with "Dear Fatima" in `lesson_a`. The trailer follows one tell, so the loss is acceptable.
- **Option (c)** (no email text) breaks v25 and S6. Not recommended.
- The genuine email in `lesson_a` may show whole, as the script says.
- The learner's own application in `build` is a plain application with no trick wording, so it is not a lure in S7's sense.

In 9:16 the crop cannot remove the greeting and sign-off, so (a) depends on the flat patches from `line-boxes`. Check one 9:16 frame of `item`, `choice` and `lesson_b` for a patch that reads as a redaction bar; it should look like a short email.

## Rules check

| Rule | Result | Note |
|---|---|---|
| S1 | Pass | No shot over 4 s without a voice; cards are titles. The close tagline is unspoken but restates v30 |
| S2 | Pass | No banned word in the trailer's own text; three attacker imperatives. In-take text depends on frame checks |
| S3 | Pass | See the attacker-seat section |
| S4 | Pass | One "The only..." line, late, about the course |
| S5 | Pass | Three chips, 23, 18, 24, each cited and confirmed in the file |
| S6 | Pass | Reasoning to be written in (m6) |
| S7 | Pass at option (a) | See above |
| T1 | Pass | 9 words after the colon, over the inbox |
| T2 | Pass | One lesson; Major 3 adds its action |
| T3 | Pass | |
| T4 | Pass | Same trick both halves |
| T5 | n/a | |
| T6 | Pass | The hook names a CV |
| T7 | Pass | Stronger with "Report it." |
| T8 | Pass | m4 is the one chip to reword |
| T9 | Pass | Research 4.61 s; the builder is the image |
| T10 | n/a | |
| T11 | **Fail** | v22 (Major 1), v25 (Major 2) |
| M3 | **Fail** | v26's first sentence miscounted (Major 3) |
| M5 | **Fail** | Cast lines uncaptioned (Major 4); v26 break inside a phrase (Major 3) |
| M6 | Pass once Major 4 is applied | |
| M9 | Pass | |
| M10 | Pass | 74.49 s, 113 beats, unchanged by the 5 and 8 split |
| M1, M2, M11 | Not checked | Need frames |
| W1, W3, W4, W6, W7 | Pass | |
| W2 | Not checked | Needs frames |
| W5 | Pass in the trailer's text | "Pretext" label in the take (m5) |

## Owner questions

| # | Question | Recommendation |
|---|---|---|
| 1 | How much of the Jordan Kerr email may show? | (a): the attachment label and the two-sentence paragraph, everything else cropped or patched. Not (b), not (c) |
| 2 | Chidi's lines: bubble only, or burned captions? | Ruled by CA0: burned captions, bubble hidden in a retake. Major 4 lists the changes |
| 3 | "One more step" or "one more click" in v22? | Step. "One more click" followed by "two clicks" would contradict itself. Go further: say who takes the step (Major 1) and use the same noun in v25 (Major 2) |
| 4 | "The only..." on the close card as well as spoken? | Yes, with the burned caption hidden over it, as scripted |

Two new questions the fixes raise:

5. **Does the lesson end on "Report it."?** Recommended yes (Major 3). The reserve without it also passes.
6. **Which genuine CV sits under "A real CV just opens."?** Tendai's PDF reads faster; Darius's Word CV is the truer contrast (m1). Recommended: record both, decide on frames.

## Rubric (CA fun and offensive perspective)

Scored on the script as a desk review. A trailer has no player, so F2, F3, F5, F6 and P1 are proxies and marked "not observed"; they should not be read as scores for the episode.

| Item | As written | After fixes | Evidence |
|---|---|---|---|
| F1 Early hook | 2 | 2 | First words at 0.26 s, "Got a CV in for the driver job.": on topic, no stake until v20 at 9.43 s |
| F2 Challenge | 2 (not observed) | 2 | `choice`: 3.30 s of silence on a trap with a kind reason to trust; the viewer has been told the trick |
| F3 Agency | 1 (not observed) | 1 | The builder fills in and three buttons show; no choice is seen to change anything |
| F4 Characters | 2 | 2 | Chidi opens and closes with "Do I?"; Fatima is named in v5 |
| F5 Pace | 2 (not observed) | 2 | 21.75 s of cards; one paragraph on screen for 14.5 s (m2) |
| F6 Tell someone | 2 (not observed) | 2 | The lesson is repeatable in one breath |
| O1 Attacker method shown | 3 | 3 | Careers page, apply, attach, email, each as an order over footage of it being done |
| O2 Attacker reasoning | 2 | 3 | v22 hides that the recruiter must act (Major 1); `lands` shows "She opens CVs from applicants she does not know" |
| O3 Turned into defence | 2 | 3 | v26 gives the cue with no action; "Report it." supplies it (Major 3) |
| O4 Tone | 3 | 3 | Chidi asks before he acts; nobody is the fool; no threat language anywhere |
| A1 Correct | 2 | 3 | "Two clicks open it." stated as fact (Major 2); "A real CV just opens." matches Protected View at att:525 |
| A2 Safe takeaway | 3 | 3 | Option (a): 28 words of one email, a label, no file, no method. Would be 2 at option (b) |
| P1 Practice or outcome | 2 (not observed) | 2 | The trick returns in the viewer's inbox, then on a colleague's screen; no outcome of a choice is shown |
| **Total** | **28 / 39** | **31 / 39** | No zeros. As written A1 is under the "Accuracy at 3" bar; the fixes clear it |

Usefulness rows (for `CA_RUBRIC_USEFULNESS.md`; not written there by this review):

| Episode | Item | Finding | New (would the B/M/m review alone have caught it?) | Change | Before → after |
|---|---|---|---|---|---|
| ca02 trailer r3 | O2 | v22 drops who takes the step, so the attacker's reason for the lure is lost | Partly: T11 catches the misleading line; O2 named why it matters | none (review only); fix in Major 1 | 2 → 3 projected |
| ca02 trailer r3 | O3 | The lesson names a cue and no action | Yes: T2 passes the line as it stands | none; fix in Major 3 | 2 → 3 projected |
| ca02 trailer r3 | A1 | "Two clicks open it." is the lure's claim in the narrator's voice | No: T11 finds it | none; fix in Major 2 | 2 → 3 projected |
| ca02 trailer r3 | A2 | Confirms option (a) for the email; (b) would drop a point | No: S7 covers it | none | 3 → 3 |
| ca02 trailer r3 | F5 | One paragraph held for 14.5 s | No: an ordinary sell note | none; m2 | 2 → 2 |
| ca02 trailer r3 | F2, F3, F6, P1 | Cannot be observed from a script | Guesswork | none | proxies only |

Round note: the rubric alone surfaced one thing, the missing action in the lesson. F2, F3, F5, F6 and P1 were guesswork on a script. For trailer scripts, scoring F1, F4, O1 to O4, A1 and A2 would lose nothing.

## Not checked

- No take, frame, edit list or render was opened: scales, crops, patches, the bubble's position, what the `build` and `lands` windows show, and W2 are unverified.
- Cached clip lengths (v1, v2, v3, v5) are taken from the script.
- Chidi's `ca02_cv` knot and the kit ink were not read; only his two barks in the scenario file.
- The `ca-close` props (commit 6725cb75a) and whether `CaVo` supports what Major 3 and 4 ask of captions were not checked in code.
- Scenario lines outside the ranges the script cites were not read.
- How ca07's retake hides the bubble was not looked up.
