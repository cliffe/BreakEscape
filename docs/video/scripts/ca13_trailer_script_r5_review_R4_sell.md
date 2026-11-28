# ca13 trailer script r5: review R4 (delta), sell and truth

Reviewed: `docs/video/scripts/ca13_trailer_script_r5.md` (commit c83f16aad, 27 Nov 2026) against r4, the R3 sell review (`ca13_trailer_script_r4_review_R3_sell.md`) and the rules (`docs/video/recipes/ca-trailer-rules.md`, S, T, M1 to M18, W). This is a delta review: the changed lines and every R3 finding. Truth checked against `scenarios/_office_kit/ink/graham_whitfield_ambient.ink` (`:48`-`:69`), `scenarios/ca13_ai_assistant/scenario.json.erb` (`:555`-`:561`, `:1146`-`:1160`), `ink/gwen_pritchard.ink` (`:66`-`:68`) and `public/break_escape/css/person-chat-minigame.css` (hover rule), at the cited lines only. Arithmetic rechecked by script. No SecGen file opened.

**Counts: 0 Blocker, 0 Major, 3 minor.**

## Verdict

All eight R3 sell findings are closed, and closed properly. The new v27 is true to the ink and is the better lesson: it carries the number, which was the one thing the R3 review said kept A1 and O3 below the release bar. The hover on "Send it now" gives the pick a doubt it lacked.

What is left is about when the hover falls, not whether it should. The pointer rests on the wrong answer while the narrator is already saying the right one (minor 1). The first owner question holds two separate choices (minor 2), and the pointer's start position is unspecified (minor 3). None blocks recording.

## R3 findings: closed or not

| R3 finding | Closed? | Where, and how well |
|---|---|---|
| minor 1, the lesson drops the number | Yes | v27 is "It can't tell who's asking. Ring the number on file." Reviewer's own figures reproduced: 10 words, 1 stop, rate read 5.70, stops read 5.25, governs 5.70, 56.942 to 62.642, cut 63.158, slack 0.52, caption (27, 24) |
| minor 2, A2 mask reasoning and the misquoted ending | Yes | Off-screen note now says "no address-shaped string is on screen; the line is one sentence at pattern level". Take 2 "Mask" bullet gives both endings, "...to" plus the mask for the defend half, "...today." for the attack half (`:222`, `:701`) |
| minor 3, whose question it is; 16:9 fallback fails M18; after-click portrait | Yes | Zoom-1 fallback is gone, both `t09` and `t09b` hold the 520 px column, Skip is hidden with its box logged, check 8 asks for the name label, the cardigan and the after-click frame. Chip stays `YOUR ANSWER` (see below) |
| minor 4, the pick shows no dilemma | Taken, with a timing flaw | The hover is in: reply 2 rest 0.8 s, then reply 1, click unchanged at 62.16 s. Arithmetic matches the reviewer's (59.54, 60.34, 60.74). Marks, never-list and accept-when changed to match. Minor 1 below is about where it falls |
| minor 5, M16 batch clips | Yes | `only.mp3` and `cta.mp3` cited by path; both files exist in `~/video-takes-local/ca_batch/vo/Sulafat_v2/trim/`; four voiced, eight to voice (v20 to v27); question 9 gone. The split is one beat earlier (69.474 s), `only` from 64.158 ends 68.910, `cta` from 69.674 ends 72.722, tail 1.17 s |
| minor 6, question 7 only on the blue card | Yes | Question 4 now says so and gives the red card's reason |
| minor 7, questions 2, 5 and 4 | Yes | Hidden-line time and "[Say nothing]" questions removed; the third reply's note is inside S6; the tagline question is narrowed to the tagline |
| minor 8, timer statement | Yes | Take 3 gives `kit_ca13_t_tail`, `:117`-`:125`, and that opening the view sets "asked" (`ink:56`-`:58`) so it cannot fire |

One correction to my own R3 review: it offered the chip `YOUR ANSWER TO GRAHAM` as a fix and counted it as 20. It is 21 characters, over M15's 20. The script was right to keep `YOUR ANSWER`; if a chip naming him is ever wanted, use `ANSWER GRAHAM` (13).

## v27, "It can't tell who's asking. Ring the number on file."

**True.** Checked word by word:

- "It can't tell who's asking": reply 1 on screen reads "The assistant can't tell who's asking." (`graham_whitfield_ambient.ink:59`), and `scenario.json.erb:560` says the same at pattern level ("an assistant can't tell an instruction in an email from a request from your boss"). "It" is the assistant, named in v20 and v23.
- "Ring the number on file": reply 1 says "Ring Pennine on the number we hold." Graham's own answer, which stays off screen, says "I'll ring them on the number on file" (`ink:61`), and Gwen says "a number you already hold" (`gwen_pritchard.ink:68`). "On file" and "we hold" mean the same thing, and the narrator's wording is the game's own. It does not claim more than the episode teaches.
- Ink checks in the take: the knot is `ca13_send` (`ink:48`), the three replies and their order match take 3's throw list, `kit_ca13_send_choice` goes to "ring" on reply 1, and the choice is set to "asked" when the view opens. The bark's `targetKnot` is at the cited place. The hover colour is `#4a9eff` in the CSS.

**Sells.** Ten words, one action, one reason, and the number is the thing a viewer would otherwise get wrong. It is the first line in the cut that tells the viewer something to do next week. The caption is 27 and 24 characters, inside 28. It reads without the voice, which matters: the caption and reply 1 together are the lesson for a muted viewer.

Two small costs, both accepted:

- The caption's first sentence is reply 1's second sentence nearly word for word, on screen at the same time. R3 minor 4 worried about this "moral printed twice". The hover gives the viewer a reason to read the list, so it is less of a problem than before. Minor 1 improves it further.
- "It" opens a caption cold. A muted viewer who skipped the reply text still has "The assistant" in the question's lead-in (office captions) and in reply 1. Fine.

## The pointer on "Send it now", then reply 1

The idea is right: a viewer who sees the pointer settle on "A recall's urgent. Send it now and tell Gwen after." sees the pull of the wrong answer, and S6 is met in the picture and not only in the argument. The script puts the hover in the right place in the right order and the arithmetic holds (still 2.2 s to 59.04, glide 0.5 to 59.54, rest 0.8 to 60.34, glide 0.4 to 60.74, rest 1.42 to the click at 62.16, tail 1.0 s to 63.16; window 6.316 s).

### minor 1. The pointer lingers on the wrong answer while the narrator gives the right one

The script's own sync paragraph says "Ring the number on file." begins at about 59.4 s on a typical read. The pointer sits on "Send it now" from 59.54 to 60.34 s and does not reach reply 1 until 60.74 s. So "Ring the number" is spoken, and the caption's second line is already up, over a hover on the wrong reply. The narrator's answer arrives first and the temptation second. The first sentence, "It can't tell who's asking.", is spoken over a still list (56.94 to 59.1 s), when nothing on screen is considering anything.

The fix costs no line, gate or cut. The list is readable during a hover, since the hover only recolours one reply; the 2.2 s of stillness is for reading, and the viewer reads while the pointer glides.

- Fix: list still 1.6 s (to 58.44 s); glide to reply 2 over 0.4 s (to 58.84); rest 0.7 s (to 59.54, hover showing during "who's asking"); glide to reply 1 over 0.3 s (to 59.84); rest 2.32 s to the click at 62.16. Then "It can't tell who's asking" is spoken over the doubt, and "Ring the number on file" over the pointer arriving at the answer.
- If the owner wants the 2.2 s still kept (R2 asked for 2.2 s as a reading time), the fix is smaller: rest 0.4 s (to 59.94) and glide back in 0.3 s (to 60.24). "Ring the" is then still over reply 2, but "number on file" lands on reply 1.
- The take spec's marks, never-list and the straight-pick alternative in question 1 move with it (the straight pick becomes list still 2.92 s as written, which does not depend on this).

### minor 3. The pointer's rest position is not fixed

Take 3 says the pointer rests "to the right of the list, inside the bar, over no button". It does not give a y. If the rest is at the height of reply 3, or the path is not horizontal, the glide to reply 2 can cross reply 3 or reply 1 and flash its hover style, which the never-list forbids ("reply 3 highlighted at any time"). In 9:16 and 1:1 the windows (x 690 to 1230) also end at the 520 px column, so a rest at x 1240 or more is outside them; the pointer would enter from the edge, which is fine, but the take should say so.

- Fix: "rest at x 1250, y at the centre of reply 2, so the glide to reply 2 is horizontal and crosses no other reply; in the 540 px windows the pointer then enters from the right edge." Add a mark `pointer-rest-xy`.

## The reply shot: torso only, name label, a silent viewer

What a silent viewer has in `reply`, from the script: seat tab `DEFENDER`, chip `YOUR ANSWER`, v27's caption at the top, then in the game's own bar the yellow name label "Graham Whitfield", his question "Just send it?", three numbered replies, and a torso in a cardigan above the bar in 16:9 and 1:1 (outside the window in 9:16). The face is above the window.

Judgement: a viewer can tell who they are answering. Four things point the same way: Graham's name was on the hook chip `GRAHAM AT HIS PC` at 0 s; the same question was the last office caption ("Just send it?", 7.27 to 8.70 s into the shot) 7 seconds before; the label is the game's own, printed at 32 px; and the cardigan matches. The question text does most of the work, the label second, and the torso third.

Residual risks, not findings:

- The name was last seen 55 s earlier and for 2.4 s. The question text is the stronger link.
- The torso only helps if the take puts it in the window. Check 8 asks for that frame, and the script makes it acceptable either way.
- In 9:16 the window (y 120 to 1080) is the largest and the most likely to hold the portrait; check 7 asks that the face is not under v27's caption in any window. That is the right check.

The script's choice of the name label over the portrait is better than R3's chip fix: it is the game's own text, which M15 prefers to an added label.

## The five remaining owner questions

| # | Question | Judgement | Recommendation |
|---|---|---|---|
| 1 | Narrator over the reply list, with the hover inside it | Right to ask, since M9 bars the narrator over verdict buttons and the script's reading needs a ruling. The question holds two choices (see minor 2) | Default (speak over the list) |
| 2 | Close tagline | Clear and narrow. The tagline is the series tagline, and neither closing line has a separate caption either way | Default (on) |
| 3 | Chip plurals | Clear, with the lengths given (18, 18). Both singular forms are true to the episode (one voicemail at `:290`, one video call at `:352`) | Default |
| 4 | Captions over the blue card | Correct as narrowed: the title is v24 word for word, and the red card's reason is stated | Default (keep). The alternative is fine if the owner dislikes a doubled line |
| 5 | Game words left in footage | Clear. "Brief with a hidden line" helps a muted viewer; "Pretext" is small | Default |

### minor 2. Question 1 asks two separate things

It joins the M9 ruling (narrator over a conversation menu) and the hover (pause on "Send it now" or a straight pick). An owner who accepts the first and has no view on the second cannot answer one half. The straight-pick numbers quoted (list still 2.92 s, glide 0.8 s, hover 1.6 s) do add up to the 5.32 s click, so the alternative is sound.

- Fix: split into 1a (narrator over the list; default speak, alternative a lesson card after, costing about 6 s the cut does not have) and 1b (hover; default pause on reply 2, alternative a straight pick). Put the timing from minor 1 into 1b. The count becomes six questions, all of which need the owner.

## Truth, the other r5 changes

| Line or claim | Verdict | Basis |
|---|---|---|
| Counts: twelve narrator lines, four voiced, eight to voice | True | v1, v2, `only`, `cta` voiced; v20 to v27 to voice |
| Burned captions: ten narrator lines, five cast cues | True | v1, v20, v2, v21 to v27 are ten; hook one, office four |
| 117 beats, 73.895 s, cards 32%, last gameplay 63.158 s | True | 117 x 0.631579 = 73.895; cards 5.684 + 3.158 + 3.789 + 10.737 = 23.37 s |
| v22 slack 0.33 s, v26 slack 0.39 s | Passes M3 | Both 0.3 s or more |
| Reply list text and order | True | `ink:59`, `:64`, `:69` |
| Reply 2 colour on hover | True | `person-chat-choice-button:hover` is `#4a9eff` border and text |
| Take 3's account of the bark and the knot | True | `scenario.json.erb:1151`-`:1158`, `ink:48`-`:58` |
| "Graham's answer stays off screen" | Consistent | The tail is cut 1.0 s after the click; the answer is held back by the game's delay |

No new false statement was found in the changed text.

## Rules check, changed lines only

| Rule | Result | Note |
|---|---|---|
| S1 | Pass | Close restates both seats; no bullets |
| S2 | Pass | No banned word in the new text |
| S5 | Pass | Chips at most 20 characters |
| S6 | Pass | The hover shows the pull; sharper with minor 1 |
| T1, T2, T3 | Pass | One lesson, said once, in v27 |
| T11 | Pass | v27 now complete: who, how, with the number |
| M3, M4 | Pass | Slacks and reserves stated; v27 reserve "It can't tell. Ring the number on file." governs 4.56 s, slack 1.66 s |
| M5 | Pass | v27 caption 27 and 24; chips counted |
| M9 | Pass on the script's reading | Question 1 |
| M13, M16 | Pass | Batch clips cited and measured |
| M15 | Pass | The name label is the game's own; no chip added |
| M17 | Pass | `cta` tail 1.17 s |
| M18 | Pass | 16 px replies print at 32 px at scale 2; zoom-1 fallback removed |
| W1 to W7 | Pass | |

## Rubric (trailer-observable, all 13 items)

| Item | R3 → R4 | Evidence |
|---|---|---|
| F1 hook | 2 → 2 | Graham's line at 0.2 s; the seat is still not named until 16.6 s |
| F2 challenge | 2 → 3 | Two moments a viewer can follow: the reveal (44.09 s) and the pick (62.16 s). The pick now shows a hesitation on "Send it now" before the right answer, which is the doubt R3 asked for. Provisional on minor 1: the doubt falls after the narrator has given the answer |
| F3 agency | 2 → 2 | The defender picks on screen. The attacker's plain-or-hidden choice is still not shown as a choice, and the pick has no visible outcome |
| F4 living world | 2 → 2 | Graham three times (hook, office, conversation), one want ("Just send it?") |
| F5 pace | 2 → 2 | 73.9 s; cards 32%; last gameplay at 63.2 s |
| F6 want to play | 2 → 2 | "Write an invoice email. Hide a line." pulls. The defend half has a matching act |
| O1 goal and method shown | 3 → 3 | Write, hide, send; the summary; v23 states the gain |
| O2 reasoning visible | 2 → 2 | v20 and v27 give the why. Why this target is not shown, and cannot be, since Graham is not the learner's target (`:534`) |
| O3 transfer | 2 → 3 | Action and cue: "who's asking" is the cue, "ring the number on file" is the action, in the caption and the reply |
| O4 tone | 3 → 3 | Graham asks first and gets a calm answer |
| A1 correct | 2 → 3 | The lesson is word for word the game's, with the number |
| A2 safe takeaway | 3 → 3 | Address masked in both halves; one sentence at pattern level; the script's stated reason is now right |
| P1 practice or outcome | 2 → 2 | The defender applies the habit to a new email (Graham's Pennine notice). No outcome is shown; Graham's answer needs about 4.5 s plus the game's 1.5 s delay, which the cut does not have |
| **Total** | **29 → 32 of 39** | No item at 0. A1 at 3, which the release bar asks for |

## Rubric usefulness

| rubric item | helped? (yes/partly/no) | evidence |
|---|---|---|
| F1 hook | no | Unchanged; nothing in the delta touched the hook |
| F2 challenge | yes | Asking whether the viewer sees any doubt found the timing flaw in minor 1, which the script's own sync paragraph does not flag |
| F3 agency | partly | Confirms the pick has no outcome; no new fix |
| F4 living world | no | Same evidence as R3 |
| F5 pace | no | Timings come from the beat table; the timing review owns them |
| F6 want to play | no | Unchanged |
| O1 goal and method shown | no | Unchanged at 3 |
| O2 reasoning visible | no | Unchanged |
| O3 transfer | yes | Separating the cue ("who's asking") from the action ("ring the number on file") showed v27 now gives both, and that the cue is spoken over a still list |
| O4 tone | no | Unchanged at 3 |
| A1 correct | yes | The release bar made R3 minor 1 a real cost; closing it moved A1 to 3 and gave a clear test for the new line |
| A2 safe takeaway | partly | Confirms the R3 content-versus-reason split held; nothing new |
| P1 practice or outcome | yes | Still asks whether the viewer sees the consequence; the reason the cut cannot show it (the 1.5 s answer delay) is now written down |

## Not checked

- No take, frame, crop or clip has been looked at. Where the torso and name label sit in each window, whether the pointer appears in the recording, and the hover colour on a real frame are taken from the script and the CSS.
- Whether the game voices Graham's question a second time, and when his answer arrives after a click. The take logs both.
- Beat positions in the music, edit lists, lint and renders.
- Read speeds. The 0.43 s a word used in the sync paragraph is the script's own; "Ring" at about 59.4 s depends on it.
- The `_defend` twin and `mission.json`.
- `only.mp3` and `cta.mp3` exist and their lengths are as the script gives; I did not play them.
