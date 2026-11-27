# ca02 trailer script r4: R4 delta sell-and-truth review

27 Nov 2026. Delta review of `docs/video/scripts/ca02_trailer_script_r4.md` against `ca02_trailer_script_r3.md`, its "R3 dispositions" table, and the findings (findings only) in `ca02_trailer_script_r3_review_R3_sell.md`. Rules: `docs/video/recipes/ca-trailer-rules.md`. The script was not edited. Frames were pulled from `video_out/ca02/takes/t02_attack_run.trimmed.mkv` at 14.9, 29.0, 34.5 and 39.0 s to check the masks and framing claims. The `t10`/`t07r` takes do not exist yet, so their frame claims are not checked.

Gate arithmetic re-run: 113 beats x 0.6592 s = 74.49 s, every cut matches the beat table, every VO start, end and clear figure in the VO table recomputes (v22 0.55, v25 1.17, v26a 0.35, v26b 0.61, v31 0.33). The fixed line, the CTA string and the card text match the brief exactly.

## Verdict

All four R3 Majors are fixed, and fixed with the review's own wording. Of the eight R3 minors, seven are fixed and one (m2) is declined with a reason that does not hold. The `build_a`/`build_b` split reads for a muted viewer. Nothing blocks voicing. The new problems are small, and one of them (the claim that "her" is spoken over the To line) is stated three times in the script and is not what the timing gives.

| Severity | Count |
|---|---|
| Blocker | 0 |
| Major | 0 |
| minor | 8 |

## R3 findings, one by one

| R3 finding | Status | Check |
|---|---|---|
| M1 v22 hides who takes the step | Fixed in the text; the evidence for it is overstated (m1 below) | v22 is the review's replacement: 10 words, governs 5.70 s, clear 0.55 s. Caption is two lines (21, 26). Chip is `ONE MORE STEP, FROM HER` (23) |
| M2 v25 states the lure's promise as fact | Fixed | "Locked for privacy, it says. One more step." 8 words, clear 1.17 s, caption (28, 14). "Two clicks" is gone from VO, captions and chips |
| M3 v26 overruns `lesson_a`, caption labels the real CV a trap, no action | Fixed | v26a and v26b as recommended; 5 and 8 beats, total still 113; reserve kept; "Report it." ends the film's lesson. `real` and `trap` sections are separate takes |
| M4 caption ruling not written through | Fixed | Beat rows 1 and 12 drop the bubble; `t07r` retake with `visibility: hidden`; four caption cues with `caption_breaks: true`, no `speaker`; "Do I?" holds 4.90 to 6.25 s. Windows keyed on the retake's own `audio-start` marks |
| m1 PDF against Word | Fixed | Both genuine CVs recorded, pick made on frames, third chip swap written |
| m2 same paragraph on screen three times | Declined, reason weak (m4 below) | |
| m3 "one sentence" is two | Fixed | "two-sentence paragraph (28 words)" throughout |
| m4 `item` chip clock time | Fixed | `A JOB APPLICATION ARRIVES` (25) |
| m5 "Pretext" readable | Fixed | Masked in `t02` and `t02n`; verified below |
| m6 S6 reasoning | Fixed | The `choice` row now says why it is hard |
| m7 v31 word count | Fixed | Gate 2.70 s from a measured read of the same words; split 6.20; v30 and v31 voiced first |
| m8 citations | Fixed | att:921 and att:520 now agree |

## Masks and the no-audit rule

No frame of `t02` shows a red-team or "authorised" string. The only such strings in the attack take's panel are the "Send as" row, the field label "Pretext" and the "Red flags" block, and the script masks all three.

- "Send as": on `t02` the row is at y 107 and shows `Alex Rendell <a.rendell.jobs@mailgrove.example> You can only send as yourself from this address.` The mask x 520–1410, y 96–120 covers it, and the 16:9 `build_a` window (y 104–644) would otherwise show its lower part. On `t02n` the two lines at y 132 and 150 are covered by y 120–162. Good.
- "Pretext": the label is at y 271 on `t02`. The mask y 262–281 covers it.
- "Red flags": on `t02` the block starts at y 722, outside both 16:9 windows (`build_a` ends y 644, `build_b` ends y 716, 6 px clear). On `t02n` the 1:1 `build_b` window (y 266–806) takes it in, and the y 722–812 mask covers it.
- Seeded "Red team lead" email and "Authorised exercise" subject: these live in the analyst mailbox, not in the compose view. They do not appear in any frame checked. The script lists them under "Never on screen". The `t10` take is not recorded, so the same claim for the defend panel stays a frame check on that take.
- The script's own text keeps "authorised exercise" and "red team" out of every voiced line, caption, chip and card. The wording logged under "Episode text changes requested" is for the owner, not the trailer. Nothing frames the attack as an audit.

One gap in the masks is in m3.

## Judgement on the `build_a` / `build_b` split

It reads for a muted viewer, with two soft spots.

- The caption cue is one cue across the cut, so the reader never sees it restart. "Apply for that job." (24.59 s) sits over the form being written; the role fills at about 0.4 s and the manager at about 4.0 s. "Attach a CV. One step from her runs hidden code." then runs from 27.37 to 33.07 s.
- The picture is behind the words by 3 to 4 s. In `build_a` the Attach field still reads "No attachment" until the cut. On 16:9 and 1:1 the field sits at output y 906–992 under the two-line caption (about y 860–1015), so the contradiction is hidden. On 9:16 it is visible, with nothing moving at the cut, and the viewer reads "Attach a CV" and then watches the field fill about 0.5 s into `build_b`. Instruction then action is natural, so this passes.
- "runs hidden code" (about 31.7 to 33.07 s) falls over the attachment going on and the chip `THE ATTACHMENT`. That is the best sync in the shot.
- On 16:9 and 1:1 the cut is a vertical shift of 72 source pixels (144 output) in a form that otherwise does not change. That can read as a scroll or a glitch rather than a cut. The chip swap and the continuous caption help. The 14-beat merged fallback already exists in the script if the frame check at the cut looks wrong (m7).
- `build_b` is 2.64 s. The Attach value ("CV (Word document) (document)", with the doubled suffix) shows from about 0.5 s, so it is on screen for about 2.1 s at zoom 2. Enough.

## minors

**m1. "Her" is not spoken over the To line.** Three places say it is: "What this round changes" 1 ("The recruiter's name is on screen in the To field while it is spoken"), the v22 note in "Where each line rests" ("v5 names her 0.75 s later"), and the dispositions row for M1 ("the To line is on screen for the 6.59 s in which 'from her' is spoken"). At 0.57 s a word, v22 reads: "Attach a CV." 27.37 to about 29.1, a stop, "One step" about 29.4 to 30.5, "from" to 31.1, "her" to 31.7. The cut to `build_b` is at 30.98 s, so "from" straddles it and "her" is spoken over the Attach field, where the To line is out of frame. v5 then names Fatima 2.1 s after "her" ends, not 0.75 s (0.75 s is after v22 ends).

The fix as shipped still works, because Fatima Begum (Recruitment Lead) was on screen for the previous 6 s and "her" has a referent a viewer can find. The script should say that, and not claim the sync.

- Wording fix: say "the To line is on screen from the start of `build_a`; 'her' is spoken as the shot cuts to the attachment, and v5 names Fatima 2.1 s later". Correct the 0.75 s.
- Timing fix if the owner wants the claim true: split `build` 11 and 3 beats (cut at 31.64 s). Then "from her" ends at the cut and "runs hidden code" is spoken wholly over the attachment. `build_a` source runs 26.35 to 33.60 s (role mark 27.67 s, manager 31.31 s, still before the attachment at 33.87 s) and `build_b` 33.59 to 35.57 s. The beat total is unchanged, and the caption rows and the 13 px clearance are unaffected. The cost is a `build_b` of 1.98 s, still enough for the field to fill (0.28 to 0.51 s in).

**m2. `lands` has no picture of the send, and "Email it" starts after it.** The window starts at 37.30 s, the send is at 0.07 s, and v5 starts at 0.20 s. So "Email it to Fatima, the recruiter." is an instruction heard over the aftermath: three ticked lines of reasoning with the header, the reply line and Done masked. It still reads (the chip says `ONE MORE STEP, FROM HER`, and the third line explains the step), and 21 words of that line cannot be read in 3.86 s, as the script admits. The R3 review's point that the attack half has no payoff picture is not fixed, only made honest.

- Fix: add one line to the `lands` row saying the shot is a deliberate cut to the result with no send picture. Add a frame check that the first two frames (37.30 to 37.37 s) are the builder and not a half-drawn panel.
- If a send picture is wanted: start `lands` at 36.9 s if the builder with the pointer on Send is clean there. That costs a re-cut of the 6-beat shot, so it is the batch's call.

**m3. A green rule is left behind when the header is masked.** In the 39.0 s frame, "It landed. They acted on it." is at y 77 and a green rule runs under it at y 90, x 528–1392. The header mask is y 66–88, so the rule stays. In the 16:9 window that is a lone green line at output y 180, with nothing above it, right under the chip band. Extend the mask to y 66–93 on `t02`, and the matching box on `t02n`. The tick-column mask (x 526–546, y 105–178) is sound: ticks sit at about y 111, 139 and 167.

**m4. The `item`, `choice` and `lesson_b` repetition is still 14.5 s of one paragraph, and the stated reason for declining is wrong.** The disposition says the edit layer "draws masks and insets, no outlines". M15 allows an inset at a whole-number scale, so the objection to outlines does not close the question. Give `lesson_b` a different crop of the email and spend no new tooling: `item` keeps the label plus the whole paragraph at zoom 2 to 3, and `lesson_b` goes in on the second sentence only ("click Enable Editing and then Enable Content ... and the CV will appear") at zoom 3, which is what "An extra step is the trap" points at. The chip `THE EXTRA STEP` stays. The `choice` shot is the only one that needs the buttons.

**m5. The research frame carries the game's own tick marks.** At 14.9 s the careers page shows a green "Noted" tick inside the vacancy box and a separate green line, "Noted: Tarrowby is advertising a Warehouse Operative vacancy, reference WHO-114." Both fall inside the 16:9 window (x 370–1330, y 150–690). They are task feedback, in the same family as the verdict marks the script masks on `lands` and lists under "Never on screen". Decide once. Either mask the green line (y 575–601) and accept the tick, or say in the `research` row that the Noted line stays because it shows the attacker taking notes. The frame also shows "Also hiring: HGV driver (Class 1)", which settles Chidi's "driver job": the careers page carries both vacancies. Row 4 of the episode table can say so and drop "No change asked ... the trailer adds no line to explain".

**m6. The Attach field value reads "CV (Word document) (document)".** The doubled suffix is the game's, and it is the one thing `build_b` shows. Log it as row 6 of "Episode text changes requested" (a label of "CV (Word document)" without the suffix) so the batch has it. No trailer change.

**m7. The 144 px nudge at the `build` cut (16:9 and 1:1).** See the judgement above. Add to "Still to check in the edit": view the cut at speed in 16:9 and 1:1. If it looks like a scroll or glitch, take the merged 14-beat `build_b` framing with the v22 reserve line, which the script already specifies.

**m8. "Now you're the recruiter." (v24) is a step stronger than the episode.** The brief says "You're covering Tarrowby's recruitment inbox while Fatima is in interviews" (att:159), and the card in `ca02_cv_lures_defend` is the same. The first half has already made Fatima "the recruiter" (v5), so the viewer may take the second half as playing Fatima. Low risk, and v24 is a shared card pattern, so leave it unless the batch wants a line. Candidate if it does: "Now you cover the inbox." (5 words, 2.85 s, caption 24).

Carried over, not new: nothing happens for 16.5 s (hook, brand card, still list), and cards are 21.75 s of 74.49 s. Both come from W4, S1 and the 5.112 s v1 clip. They are batch points.

## Sell to a general viewer

What works: one-line definition over seven applications; attacker orders ("Apply", "Attach", "Email") over the builder filling in; the silent 3.3 s on the three buttons; Chidi's "Do I?" with its own caption cue; "A real CV just opens." as a calm premise, then the trap and the action. "Report it." closes the lesson on something the viewer can do. The close says what the course is once, in the fixed words, and shows them.

What costs it: the attack half's payoff is a text screen (m2); the second half spends 14.5 s on one paragraph (m4); the answer to Chidi's question arrives about 9 s after he asks (the cut through `lesson_a`), which holds because "A real CV just opens." sets the contrast before "An extra step is the trap."

## Truth, delta only

| Line | Verdict | Rests on |
|---|---|---|
| v22 "One step from her runs hidden code." | True at pattern level. Attacker's reasoning, no file type or method. "Hidden code" glosses the macro the result line names | att:900, :921, :725, :534 |
| v25 "Locked for privacy, it says. One more step." | True. The first sentence is attributed, the second is the email's own ask | att:318 |
| v26a "A real CV just opens." | True | att:425; genuine Word CV at att:383 needs no step |
| v26b "An extra step is the trap. Report it." | True, no "always" or "never" | att:520, :529, `ca02_cv_lures_defend/ink/fatima_begum.ink:25` |
| Chidi's captions (hook, chidi_end) | The game's own barks, word for word | att:1144, :1151 |
| v30 | The fixed line, exact | W4/S4 |
| v31 and card CTA | "Learn on Hacktivity.co.uk", exact | W3 |

## CA rubric, brief (trailer scored as a promise of the episode; "n/o" = not observable in a 75 s script)

| Item | Score | Evidence |
|---|---|---|
| F1 hook | 2 | Chidi's question in 3.3 s; but 16.5 s before the attacker seat |
| F2 challenge | n/o | |
| F3 choice | 2 | `choice` 3.3 s, "What would you do?", nothing pressed |
| F4 characters | 2 | Chidi speaks and is captioned; Fatima and Jordan Kerr are names on screen |
| F5, F6 pace, replay | n/o | |
| O1 attacker's goal and method shown | 3 | Research, apply, attach, email, in that order on the builder |
| O2 attacker's reasoning visible | 2 | "from her" and the chip give the cause; the three reasons on `lands` are on screen but only part is readable in 3.86 s |
| O3 turning view into defence | 3 | Cue ("an extra step") and action ("Report it.") |
| O4 tone | 3 | No blame; Chidi asks, the narrator answers; recruiter is busy, not foolish |
| A1 accuracy | 2 | "Hidden code" for a macro is plain-word accurate; "Microsoft's blocked it" is the episode's line |
| A2 safe takeaway | 3 | Pattern level; no file type, no method; reporting hangs on a cue |
| P1 practice | n/o | The trailer shows a choice, not a result |

### Rubric usefulness

| rubric item | helped? (yes/partly/no) | evidence |
|---|---|---|
| O2 attacker reasoning | yes | Made R3 M1 and R4 m1 findable: the pronoun in v22 only makes sense as the attacker's reasoning about who must act |
| O3 defence from a cue | yes | Showed that v26b must name the action as well as the cue; "Report it." is the pass |
| A2 safe takeaway | yes | Used to confirm v22 and v26b stay at pattern level and that "Report it." is tied to a cue |
| O1 method shown | partly | Passes on the builder, but it does not catch the missing send picture on `lands` (m2) |
| O4 tone | partly | Confirms nothing blames Chidi or Fatima; does not separate trailer pacing from tone |
| F1 hook | partly | Written for a play session (first 2 minutes); a trailer's hook is its first 3 s, so it only prompts the question |
| F4 characters | no | A trailer shows one bark and two names; the item is built for a session |
| F2, F5, F6, P1 | no | Need a player and a clock; no signal from a script |
| A1 accuracy | partly | Needed the episode text and a check against the frames, not the rubric's description |
