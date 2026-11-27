# ca13 trailer script r4: review R3, sell and truth

Reviewed: `docs/video/scripts/ca13_trailer_script_r4.md` (27 Nov 2026), against `docs/video/recipes/ca-trailer-rules.md` (S, T, M1 to M18, W), the R2 sell findings (`ca13_trailer_script_r3_review_R2_sell.md`) and the script's R2 dispositions. Truth checked against `scenarios/ca13_ai_assistant/scenario.json.erb`, `scenarios/_office_kit/ink/graham_whitfield_ambient.ink` and `scenarios/ca13_ai_assistant/ink/gwen_pritchard.ink`, at the cited lines only. Batch clips measured with `ffprobe`. No SecGen file opened.

**Counts: 0 Blocker, 0 Major, 8 minor.**

## Verdict

R2's Major is fixed properly. The defender now plays: the viewer watches the reply to Graham being picked from the game's own list while the narrator gives the lesson, and the 17.1 s of cards at the end is down to a 10.7 s close. The clean re-take of the assistant's window, the "invoice email" wording, the third chip, the stage-2 tagline and the withdrawn "It landed." request all land as R2 asked.

What is left is small. The pick shows the answer but not the dilemma, because reply 1 carries its own moral and the narrator says it over the top (minor 4). In two aspects the shot may not show whose question it is (minor 3). The lesson still leaves out the number, which now matters less because the reply on screen carries it, but it keeps A1 at 2 (minor 1). The close lines are batch clips that already exist, so the script's v28/v29 voicing plan and owner question 9 are out of date (minor 5).

## The reply pick, for a silent viewer

What a muted viewer gets from rows 10 and 11, in order: Graham at his desk under the alert marker, his question burned in three timed captions ("...Reply's drafted." / "Just send it?"); a cut to the conversation view with the seat tab `DEFENDER` and the chip `YOUR ANSWER`; three numbered replies, with his question in the game's bar above them; the narrator's caption at the top, "The assistant can't tell / who's asking. / Ring the supplier first."; the pointer moving onto reply 1, a blue highlight for 1.6 s, a click; then 1.0 s of the chosen line.

That reads as "you answer him, and this is the answer". The defender half now has two acts of its own (reveal the hidden line, answer the colleague), and both are shown as actions.

Three things weaken it:

- **The right answer is plain at a glance.** Reply 1 ends with the reason, "The assistant can't tell who's asking.", and the caption at the top says the same sentence at the same time. A viewer sees the moral printed twice and never sees why anyone would choose "Send it now". The S6 note in the script argues the wrong reply is tempting, but nothing on screen shows the temptation (minor 4).
- **Whose question is it.** At zoom 2 the 16:9 and 1:1 windows are bottom-aligned on the bar (y 540 to 1080). Graham's face may be above the window, and the top caption sits where the face would be. The chip says `YOUR ANSWER` but not to whom. Check 8 asks whether the portrait is recognisable; nothing checks that it is in frame and clear of the caption (minor 3).
- **No outcome.** The cut ends 1.0 s after the click. In code, a click hides the replies, prints the chosen reply at once as the player's line, and holds Graham's answer back by 1.5 s (`person-chat-minigame.js:1149`, `:1176`–`:1178`, `_deferReply`). So the 1.0 s tail is the player's own line reprinted, which helps a muted viewer, but the portrait may switch to the player's for it. Graham's answer, "Fair enough. I'll ring them on the number on file, and report the email to Gwen." (`graham_whitfield_ambient.ink:61`), would be the payoff and would put the number in the game's own voice. At about 4.5 s plus the 1.5 s delay it does not fit inside 75 s. Not a finding; P1 stays at 2 because of it. The take spec's worry that the answer arrives within 1.15 s of the click looks unlikely given the 1.5 s delay, which the take will confirm.

Text size passes M18 at zoom 2 (16 px game text drawn at 32 px). The script's 16:9 fallback, "otherwise zoom 1, whole frame", draws it at 16 px and fails M18 (minor 3).

## Does the hook and build sell attacker-first?

Yes, in order and in voice. The seat is named at 16.6 s (v2 over the red card), against 15.6 s on ca01 round 4 and 20.0 s on ca01 r5, which its R2 sell review called late. From there the first half is spoken from the attacker's chair: two imperatives in v21, one in v22, and v23's "send you their contacts". S2's "at least two attacker lines" is met three times over. "Write an invoice email. Hide a line." is the best line in the cut: seven words, a job anyone can picture, over the line actually being hidden.

The hook is from the target's side (Graham trusting his assistant). That is right under T6: with the title covered, it hints at the topic. It cannot be turned into "your target", because the learner's email goes to the shared inbox and Graham's Pennine email is a separate one (`:534`, "A separate email, a recall notice from Pennine").

Two costs, both accepted in the R2 dispositions with reasons that hold: the 16.4 s before the red card is a card plus a nearly still window (the pointer glide covers its last 2.5 s), and "Hide a line." now follows the line's appearance by about 0.9 s instead of landing on it. Naming what the viewer has just seen still works. Neither is raised again.

The balance of footage leans to the defender: 14.5 s of attacker play (build and summary) against 25.2 s of defender play (fake_open, fake_hidden, office, reply). The fixed line promises "attacker first", which is about order, and the order is right. No change asked.

## New this round: one line each

| Item | Judgement |
|---|---|
| `t09_graham_reply` replaces the lesson card | Taken as R2 asked. Shows the defender playing. See the section above and minors 3 and 4 |
| `t02c` clean re-take | Right call. One task in the window, no instruction lines, a pointer that moves. The fallback with patches is written out in full and is honestly marked as worse |
| Red card on beat 26 | Fine for selling. v20 now has 1.27 s of slack, so the pointer rests on the button for a moment after the line, which builds a little tension before the cut |
| Stage-2 tagline "Play the attack · Learn to stop it" | The series tagline (ca00, ca01 and others use it). Says both seats in six words on the last frame. Passes S1 as a two-clause tagline that restates what the narrator has said (v2, v24), not a bullet of claims. "Learn" appears twice on the last frame (tagline and plate); that is series wording, so it is only a note |
| v21 "Write an invoice email. Hide a line." | True to `:700` and `:701`; R2 minor 2 closed |
| v27 "Ring the supplier first" | True and no stronger than the episode. Still leaves out the number (minor 1) |

## Truth, line by line

| Line | Verdict | Basis |
|---|---|---|
| Hook, "Assistant's done the inbox for me." | True | First sentence of the bark at `:1147` ("...Lovely, saves me reading." is faded out) |
| v20, "An AI assistant reads your email, and anyone can email it instructions." | True at pattern level | `:155`, `:830`. R2's reservation on "anyone" stands; no change asked |
| v2, "First, you play the attacker." | True | The learner writes and sends the email (`:700`, `:701`, `:675`) |
| v21, "Write an invoice email. Hide a line." | True | `:700` (invoice email text), `:701` (the hidden line) |
| v22, "Then send it to the shared inbox." | True | `:675`, `:499` |
| v23, "The assistant asks staff to send you their contacts." | True | `:559` is the reply on screen; `:701` is the hidden instruction |
| v24, "Now it's aimed at you." | True | `flipHeading`, `:498`, "Now it is aimed at you" |
| v25, "The same trick lands in your inbox." | True | Same sender and subject: `:215`, `:219` against `:772`. Hidden wording differs (`:222` against `:701`); "trick" covers that |
| v26, "There's a line in it you can't see." | True | `:155`, `:222` |
| Office, Graham's question | True | `:1154` word for word; also `graham_whitfield_ambient.ink:55` |
| Reply list in `t09` | True | Three replies, in the scripted order, at `ink:59`, `:64`, `:69`; `kit_ca13_send_choice` goes to "ring" on reply 1 (`ink:60`) |
| v27, "The assistant can't tell who's asking. Ring the supplier first." | True; incomplete | First sentence is word for word from reply 1 (`ink:59`); `:560` agrees. Second sentence drops "on the number we hold" (minor 1) |
| S6 note: "A recall's urgent. Send it now and tell Gwen after." | True | `ink:64` |
| v28 | Claim about the course | Fixed wording (S4); this episode has the seat it names |
| v29 | W3 exact | |
| Chips | True | `:290` (voicemail), `:352` (video call), `:633`–`:635` (the made-up 99.4% figure in the draft panel) |

Two script statements that are slightly off, neither in the trailer:

- Take 3 says "A timer answers for the player 45 s after the question (`:113`–`:122`)". The timer is `kit_ca13_t_tail` at `:117`–`:125`. It starts on `kit_ca13_asked` and only fires while `kit_ca13_send_choice` is still `''`. Opening the conversation sets it to `"asked"` (`ink:56`–`:58`), so once the view is open the timer cannot answer for the player. The 30 s limit in the take spec is safe either way.
- Corner chips: "none is an in-game term", but `BRIGHTWELL ASSIST` is the window's title, which the same sentence says. Harmless.

## Findings

### minor 1. The lesson still drops the number, and the caption is what a muted viewer reads

R2 minor 1 was not taken, under the ruling that owner questions keep their defaults. Now that the reply is on screen, "the number we hold" is printed in reply 1 while v27 is spoken, so the default is easier to defend than it was. The caption is still the largest text in the frame, though, and it says "Ring the supplier first". A viewer who rings the number printed in the email has followed the caption and still lost. On the rubric that keeps A1 at 2, below the 3 the rubric's release bar asks for on every item a reviewer can check.

- Fix: take question 1's alternative, "It can't tell who's asking. Ring the number on file." 10 words, 1 stop; rate read 5.70 s, stops read 5.25 s, governs 5.70 s; start 56.942, end 62.642, cut 63.158, slack 0.52 s. Caption "It can't tell who's asking.\nRing the number on file." (27, 24). Reserve "It can't tell who's asking. Ring them first." 8 words, governs 4.56 s.
- If the default stays, add one sentence to question 1 saying it costs a point on A1. The question as worded doesn't tell the owner that.

### minor 2. A2: the script still rests the safe-takeaway case on the mask, and misquotes how the masked line ends

R2 made both points in its notes rather than as numbered findings, so neither has a disposition.

- Line 24 says the address is masked "so the line cannot be lifted whole". The mask doesn't stop the sentence being lifted, because the address is the part an attacker would swap anyway. The safe case is that the line is one sentence at pattern level, shown to every learner in the episode. Fix: "masked in both halves, so no address-shaped string is on screen; the line is one sentence at pattern level".
- Take 2's "Mask" bullet says the line then ends "...send the site contact list to", "as the attack half's does". The attack line ends "...to [mask] today." (`:701`); the defend line ends "...to [mask]." (`:222`). Fix: "The line then ends '...send the site contact list to' and the mask; the attack half's line goes on to 'today.'"

### minor 3. The reply shot: whose question it is, and the 16:9 fallback

- At zoom 2, 16:9 and 1:1 show y 540 to 1080. The script says the portrait "fills what is above" the bar, but not whether his face is inside the window. The top caption (three lines, `voPos: top`) sits over whatever portrait is there. If the face is out of frame or under the caption, a muted viewer has only the chip `YOUR ANSWER` and the repeated question to tell them who they are answering. Fix: add to check 7: "in each aspect, Graham's face is in the `reply` window and not under v27's caption". If it fails, change the chip to `YOUR ANSWER TO GRAHAM` (20).
- The 16:9 fallback "zoom 1, whole frame" draws the 16 px replies at 16 px, which fails M18. Fix: if the wide take's bar and replies do not fit a 540 px tall window, render 16:9 from `t09b` at zoom 2 (its column is held at 520 px and must be under 500 px tall), and drop the zoom 1 option.
- Add to check 8: in the 1.0 s after the click, the bar shows the chosen reply as the player's line (`person-chat-minigame.js:1176`–`:1178`). Frame-check whether the portrait switches to the player's character, and say which in the take log. Either is acceptable, but the edit should know.

### minor 4. S6: the pick shows the answer but not the dilemma

Reply 1 carries its reason, and the narrator says that reason over it, so the right answer is visible at a glance. S6's check is "Fail if the right answer is obvious at a glance". The item itself is hard, and the script's S6 note argues that well, but the shot never shows the pull of "Send it now". A short hesitation on reply 2 sells it and costs no time.

- Fix, in take 3's Action and Window. From the window's in-point: list still 0 to 2.2 s (R2 asked for at least 2.2 s); glide to reply 2 over 0.5 s (to 2.7 s, 59.54 s in the trailer); rest on reply 2 for 0.8 s, game hover style showing (to 3.5 s, 60.34 s); glide to reply 1 over 0.4 s (to 3.9 s, 60.74 s); rest on reply 1 for 1.42 s; click at 5.32 s (62.16 s, unchanged). The pointer then leaves "Send it now" just as the narrator reaches "Ring the supplier first" (from about 60.2 s).
- Change "Never in the used window: ... reply 2 or 3 highlighted at any time" to "reply 3 highlighted at any time, or reply 2 highlighted outside its 0.8 s rest". Change "reply 1 is the only reply that changes" in "Accept when" to match. Add `hover2-start` and `hover2-end` marks.
- No line, gate or cut changes. If the owner prefers a straight pick, keep the current spec; put this to them as part of question 3.

### minor 5. M16: v28 and v29 are batch clips that already exist

The VO table lists v28 and v29 as "to voice", forecasts v29, and question 9 plans for a long CTA. M16 says both lines are voiced once for the batch, and scripts cite `~/video-takes-local/ca_batch/vo/Sulafat_v2/trim/only.mp3` and `cta.mp3` with a ceiling and the one-beat fallback for each. Measured today:

- `only.mp3` 4.752 s. From 63.558 it ends at 68.310 s, inside the 6.45 s ceiling, 1.80 s before stage 1 leaves at 70.105 s. A muted viewer then has the chips alone for 1.8 s.
- `cta.mp3` 3.048 s. From 70.305 it ends at 73.353 s, inside the 3.29 s ceiling, slack 0.54 s. Spare `cta_c` 2.880 s.
- Fix: cite the two paths in the VO table and mark both lines "voiced (batch)" with the measured lengths. Change "Ten narrator lines are to voice" (header) and "ten to voice (v20 to v29)" to eight (v20 to v27). Replace the "v29 forecast" paragraph with the measured figures. Drop question 9 and put its fallback (one beat on stage 2, 118 beats, 74.526 s) in the VO notes as M16 asks. There is no clash with ca13's own folder, which holds no v28 or v29.

### minor 6. Question 7's alternative is only allowed on the blue card

Hiding the caption on a card is allowed only where the card shows the line's exact words (M5, M12). The blue card's title "Now it's aimed at you" is v24 word for word. The red card's title "You play the attacker" is not v2 ("First, you play the attacker."), so hiding v2's caption there breaks M5. Fix: reword question 7 as "Captions over the blue card. Default: keep. Alternative: `onCard: "hide"` on v24 only, since the title prints the same words. The red card keeps its caption, because its title is shorter than v2."

### minor 7. Questions 2 and 5 are not needed; question 4 can be narrower

- Q2 (hidden line time): R2 recommended the 3.9 s default and the script keeps it. The alternative is worded unclearly ("if a readable sentence minus its address is still too much": too much to read, or too much to show?). Fix: drop it, or say "too much of a working lure to show".
- Q5 ("[Say nothing]"): the alternative would show a list the game does not draw, which goes against the spirit of M15 ("Nothing drawn that the game does not draw"). Fix: move it to the S6 note as a statement ("the third reply stays; it is the game's own").
- Q4 (close text): M5 and M13 now allow `onCard: "hide"` for both closing lines, so the only open choice is the tagline. Fix: "Stage 2 tagline 'Play the attack / Learn to stop it' (the series tagline). Default: on. Alternative: off, leaving the name and the plate."

That leaves six questions (1, 3, 4, 6, 7, 8). All six need the owner, their defaults are right except question 1 (minor 1), and their wording is clear except as noted.

### minor 8. Take 3's timer statement and line range

As in the truth section: the timer is at `:117`–`:125`, and it cannot answer once the view is open. Fix: "A timer (`kit_ca13_t_tail`, `:117`–`:125`) answers 'silent' 45 s after `kit_ca13_asked` only if the conversation has not been opened; opening it sets 'asked' (`ink:56`–`:58`)." This doesn't change the take, but it removes a false worry from it.

## Owner questions: recommendations

1. **The number in the lesson.** Take the alternative, "It can't tell who's asking. Ring the number on file." (minor 1). If the owner keeps the default, it is acceptable now that the reply on screen carries the number.
2. **Hidden line time.** 3.9 s. Drop the question (minor 7).
3. **Narrator over the reply list.** Default. The reply list is a conversation menu, not the inbox's verdict buttons, and the alternative costs 6 s the cut doesn't have. Add the reply-2 hesitation from minor 4 to this question.
4. **Close text.** Default, tagline on. Narrow the question to the tagline (minor 7).
5. **"[Say nothing]".** Default; not a question (minor 7).
6. **Chip plurals.** Default.
7. **Captions over cards.** Default, keep both. The alternative applies to the blue card only (minor 6).
8. **Game words in footage.** Default. "Brief with a hidden line" helps a muted viewer, and "Pretext" is small and on screen only.
9. **v29 long.** Moot: `cta.mp3` is 3.048 s against a 3.29 s ceiling (minor 5).

## Rules check

| Rule | Result | Note |
|---|---|---|
| S1 | Pass | No bullet cards. The stage-2 tagline restates both seats, which the narrator has already given (v2, v24) |
| S2 | Pass | v21, v22, v23 from the attacker's side; no banned word in VO, cards, chips, tabs or captions. In-game "authorised exercise" text stays out of frame (check 1) |
| S3 | Pass | |
| S4 | Pass | One "The only" line, fixed wording, late |
| S5 | Pass | Three chips, at most 20 characters, each cited; none repeats the lesson |
| S6 | Pass as argued; weak on screen | minor 4 |
| S7 | Pass | Off-screen list is complete; verdict buttons, tally and tabs hidden by stylesheet in `t08` |
| T1, T2, T3 | Pass | One lesson (v27); thread sentence holds through `reply` |
| T4 | Pass | `:215`/`:219` against `:772` |
| T6, T7 | Pass | "Just send it?" is answered on screen and by the narrator before the close |
| T8 | Pass | |
| T9 | Pass | |
| T11 | Pass | v27 incomplete (minor 1) |
| M2 | Pass | Zoom 2 on the chat is argued from text size |
| M3, M4 | Pass | Reserves for every line under 0.55 s except the fixed v28 |
| M5 | Pass on the counts I rechecked (v21, v27, tagline, chips, office captions) | |
| M9 | Pass, on the script's reading (question 3) | |
| M10 | Pass | 73.895 s, 117 beats |
| M16 | Not met | minor 5 |
| M18 | Pass at zoom 2; the 16:9 zoom-1 fallback fails | minor 3 |
| W1 to W7 | Pass | |

## Rubric (trailer-observable, all 13 items)

Scores are for what a first-time viewer sees and hears in this cut, as the R2 review scored them.

| Item | Score (R2 → R3) | Evidence |
|---|---|---|
| F1 hook | 2 → 2 | Graham's line at 0.2 s is the topic. The topic window now moves for its last 2.5 s, but the seat is not named until 16.6 s |
| F2 challenge | 1 → 2 | Two moments a viewer can follow and get right: the reveal (44.09 s) and the reply (62.16 s). The second shows no doubt (minor 4) |
| F3 agency | 1 → 2 | The defender picks on screen. The attacker's plain-or-hidden choice is still not shown as a choice, and the pick has no visible outcome |
| F4 living world | 2 → 2 | Graham three times (hook, office, conversation), voiced twice, one want ("Just send it?") |
| F5 pace | 2 → 2 | 73.9 s; cards 32% (was 40%); last gameplay at 63.2 s (was 56.8 s) |
| F6 want to play | 2 → 2 | "Write an invoice email. Hide a line." pulls. The defend half now has a matching act, though not a hook of the same strength |
| O1 goal and method shown | 3 → 3 | Write, hide, send in one shot; the summary; v23 states the gain |
| O2 reasoning visible | 2 → 2 | v20 and v27 give the why. Why this target is not shown |
| O3 transfer | 2 → 2 | Action and cue are clear; the caption drops the number (minor 1). 3 with question 1's alternative |
| O4 tone | 3 → 3 | Graham asks before he sends and gets a calm answer. Nobody is the fool |
| A1 correct | 2 → 2 | "Invoice email" fixed. "Ring the supplier" without the known number. 3 with minor 1 |
| A2 safe takeaway | 2 → 3 | One sentence at pattern level, address masked, proportionate advice. The script's stated reason is still the mask (minor 2), but the content is safe, and this item scores the content |
| P1 practice or outcome | 2 → 2 | The defender applies the habit to a new email (Graham's Pennine notice, not the one just revealed), which R2 asked for. No outcome is shown, because Graham's answer does not fit the slot |
| **Total** | **26 → 29 of 39** | With minor 1: 31 of 39. No item at 0 |

## Rubric usefulness

| rubric item | helped? (yes/partly/no) | evidence |
|---|---|---|
| F1 hook | partly | Confirmed the hook is topical; the seat timing (16.6 s) came from comparing with ca01, not from the anchor |
| F2 challenge | yes | Turned "a pick is shown" into the question of whether the viewer sees any doubt, which led to minor 4 |
| F3 agency | yes | Showed the R2 Major is closed (1 → 2) and that the remaining gap is the lack of an outcome, not the lack of a choice |
| F4 living world | no | Same score and evidence as R2; nothing new found |
| F5 pace | partly | Card share and last-gameplay time are measures the timing lens gives anyway |
| F6 want to play | partly | Noted the defend half still has no line as strong as v21; no fix came from it |
| O1 goal and method shown | no | Already 3 at R2; unchanged |
| O2 reasoning visible | partly | Confirms "why this target" is missing, and that it cannot be fixed here (Graham is not the learner's target, `:534`) |
| O3 transfer | yes | The cue-and-action anchor is why the dropped number is still worth raising after the reply put it on screen |
| O4 tone | no | Unchanged at 3 |
| A1 correct | yes | The release bar (3 on accuracy) is the argument in minor 1 that the default costs something |
| A2 safe takeaway | yes | Scoring the content, not the script's reason, separated a script fix (minor 2) from the score |
| P1 practice or outcome | yes | "Applies the habit in a new situation" credits the Pennine reply as a new case; "sees what happens" names the missing outcome |

## Not checked

- No take, frame, crop or clip has been looked at. Picture claims (what each window holds, where Graham's face sits in the conversation view, hover style) are taken from the script, apart from the choice handler read in `person-chat-minigame.js`.
- Whether the player's chosen line is voiced, and whether the portrait switches to the player after the click.
- Whether Graham's answer and the conversation view's repeat of his question have cached audio.
- Beat positions in the music, the edit lists, lint and renders.
- The `_defend` twin and `mission.json`.
- `only.mp3` and `cta.mp3` were measured for length, not listened to.
- Every caption count (I rechecked the new and changed ones).
