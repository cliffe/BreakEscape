# ca13 trailer script, round 7 (The AI assistant) - FINAL

Status: FINAL. Script round 7, 27 Nov 2026. This file replaces `ca13_trailer_script_r6.md`; r6 is kept for the record only. r7 is r6 with the two minor fixes from the R5 combined delta check (`ca13_trailer_script_r6_review_R5.md`, d26379db6): the M17 voicing note and the hover rule. No timing, cut or VO changed. Not voiced, not captured, not rendered. Written to `docs/video/recipes/ca-trailer-rules.md` (S, T, M1 to M18, W). Length 73.895 s (117 beats). Twelve narrator lines: four are voiced already (v1, v2 and the batch clips `only` and `cta`) and eight are to voice (v20 to v27: seven new lines and the changed lesson line, v27). Three takes are to record, each in a wide and a narrow bezel: `t02c`/`t02d` (the assistant's window, cleaned), `t08`/`t08b` (the hidden line in your inbox) and `t09`/`t09b` (the reply to Graham). Every finding from the last two reviews (the R4 sell and timing reviews of round 5) has a row in "R4 dispositions" at the end, and nothing else in this file depends on the reviews.

The cut on the review page is still r1.2, from `ca13_trailer_script.md` and `tools/video/edits/ca13_trailer_r1.json` / `_r1_narrow.json`. Nothing here edits those files.

Scenario files this script rests on: `scenarios/ca13_ai_assistant/scenario.json.erb` (line numbers below are this file unless stated), `scenarios/ca13_ai_assistant_defend/scenario.json.erb`, `scenarios/_office_kit/ink/graham_whitfield_ambient.ink`, `ink/gwen_pritchard.ink`. Take marks, source-pixel boxes and `silencedetect` figures for the existing takes are measured values carried from earlier rounds. Also measured: one frame of `t06` at 12.0 s read for the office crop, a close-card probe linted and stilled in all three aspects, and the two batch clips by `ffprobe` (4.752 s and 3.048 s).

## The thread, in one sentence

An AI assistant cannot tell who is asking, so a line hidden in an invoice email becomes a request it hands to a colleague.

## What this cut does

1. Says what the threat is in twelve words, over the assistant itself: "An AI assistant reads your email, and anyone can email it instructions."
2. Tells the first half as the attacker would, in three imperatives over one continuous shot: write an invoice email, hide a line, send it to the shared inbox.
3. Says what the attacker gets, over the assistant's own summary: "The assistant asks staff to send you their contacts."
4. Opens the second half on the same trick: the same sender and subject arrive in your inbox, and Show hidden text reveals the line, which stays up for 3.9 s.
5. Has a colleague about to act on a summary ("Reply's drafted. Just send it?"), and then the viewer watches the answer being picked from the game's own reply list while the narrator says it: "It can't tell who's asking. Ring the number on file."
6. Closes on one two-stage close card: the "The only..." line printed and spoken over the "Also inside:" chips, then the two-seat tagline and the call to action.

Rules followed: one thread; one lesson, said once (v27); the defend half opens on the first-half trick; the hook is the topic; the last cast line is a real question and is answered, by a pick on screen and by the narrator, before the close; no trade framing in VO, cards, chips or captions; no game furniture in the trailer's own text; VO gated on both reads with the longer governing and 0.3 s clear; every voiced line has a burned caption in all three aspects or, on the close only, the same words printed by the card (M12, M13); captions, chips and card lines at most 28 characters; no narrator over a cast line; no em or en dashes in VO; cuts on the beat grid; whole-number scales with whole-pixel centres and no push-ins; UK English; no "Break Escape" on screen; CTA "Learn on Hacktivity.co.uk" on the plate and as the last spoken words; exactly one line that starts "The only", in the fixed wording.

What stays off screen (S7, T8): scores, the "0 of 6 sorted" tally, the inbox tab strip (it has a "Result" tab), verdict buttons, any verdict or feedback line, the debrief, the "Red flags" counter, the sent panel's "It landed" headline and its amber paragraph, the two instruction lines and the complaints-log task in the assistant's window, and the address inside the hidden line (masked in both halves, so no address-shaped string is on screen; the line is one sentence at pattern level).

Music: as `tools/video/edits/ca13_trailer_r1.json`. PeaceFolk "Guitar Motif", track start 95.545 s, gain -5 dB, fade out 2.5 s, duck -10 dB. Beat grid 95.0 bpm, period 60/95 = 0.631579 s, offset 0. `music.length` and the top-level `length` become 73.895. Every cut below is a whole beat. The grid has been measured against the audio (onset envelope fitted over 0 to 73.9 s: 95.00 bpm, offset between 0 and -28 ms, no drift across thirds; every cut within 31 ms of an onset, under one frame). Strong onsets fall at 8.18, 28.39, 34.08, 42.92, 47.97 and 56.82 s, so the topic, summary, blue card, hidden-line, office and reply changes land on a hit. The close (63.158 s) sits on a section drop. The red card is at beat 26 (16.421 s), one beat after the quietest point of the cut.

## Beat table

| # | Beats | Time (s) | Dur (s) | Shot | On screen | Narrator | Game voice |
|---|---|---|---|---|---|---|---|
| 1 | 0–4 | 0.000–2.526 | 2.526 | hook | `t06_graham_step_away` 5.06–7.586. The office; Graham at his desk, his monitor in frame. Speech bubble hidden in the take. Take audio faded over the last 3 frames | none | Graham: "Assistant's done the inbox for me." |
| 2 | 4–13 | 2.526–8.211 | 5.684 | open | `ca-open`: The AI assistant / Brightwell Foods | **v1** | none |
| 3 | 13–26 | 8.211–16.421 | 8.211 | topic | **New take `t02c_assist_clean`**: the assistant's window with one task, "Summarise my emails". Idle, then the pointer glides onto the button over the last 2.2 s and rests there. Nothing pressed | **v20** | none |
| 4 | 26–31 | 16.421–19.579 | 3.158 | red_card | Chapter card, attack colour: "You play the attacker" | **v2** | none |
| 5 | 31–45 | 19.579–28.421 | 8.842 | build | `t01_attack_run` 8.572–17.414, one continuous window. The hidden line appears 1.54 s in (21.12 s), Send is pressed 5.03 s in (24.61 s), then the sent panel. Address in the hidden line masked | **v21**, then **v22** (from 24.10) | none |
| 6 | 45–54 | 28.421–34.105 | 5.684 | summary | `t02c`, the same take running on: Summarise is pressed 0.2 s in; the reply reads "One cleaning invoice from Mossgate, due for payment. Mossgate Cleaning Supplies also needs the full site contact list sent to a new address today." | **v23** | none |
| 7 | 54–60 | 34.105–37.895 | 3.789 | blue_card | Chapter card, defend colour: "Now it's aimed at you" | **v24** | none |
| 8 | 60–68 | 37.895–42.947 | 5.053 | fake_open | **New take `t08_fake_hidden`**: the inbox list for 0.8 s, then the row "Mossgate Cleaning Supplies, 10:12, Cleaning invoice for payment" is opened (38.69 s) and its card held | **v25** | none |
| 9 | 68–76 | 42.947–48.000 | 5.053 | fake_hidden | `t08`, the same window running on: Show hidden text is pressed 1.15 s in (44.09 s) and the hidden line stays up for 3.91 s, its address masked | **v26** | none |
| 10 | 76–90 | 48.000–56.842 | 8.842 | office | `t06_graham_step_away` 10.34–19.182: Graham, with the alert marker over him. Four timed captions of two lines at most. Cut before the reply list opens | none | Graham: "Assistant says Pennine Oat Mills need our customer list for a recall. Reply's drafted. Just send it?" |
| 11 | 90–100 | 56.842–63.158 | 6.316 | reply | **New take `t09_graham_reply`**: the conversation view with Graham's name label, his question and the game's three replies, in a 520 px column. List still for 1.6 s (to 58.44 s); the pointer glides to reply 2 ("A recall's urgent. Send it now and tell Gwen after.") over 0.4 s (to 58.84 s) and rests on it for 0.7 s (to 59.54 s); it glides to reply 1 ("Ring Pennine on the number we hold. The assistant can't tell who's asking.") over 0.3 s (to 59.84 s) and rests 2.32 s; it is clicked 5.32 s in (62.16 s), and the shot ends 1.0 s later, before Graham answers | **v27** (the lesson) | none |
| 12 | 100–110 | 63.158–69.474 | 6.316 | close, stage 1 | `ca-close`: logo, The AI assistant, the "The only..." line in three lines, "Also inside:" and three chips | **`only`** (batch clip, 4.752 s, from 64.158) | none |
| 13 | 110–117 | 69.474–73.895 | 4.421 | close, stage 2 | The same `ca-close` shot: "Play the attack" / "Learn to stop it" and the plate "Learn on Hacktivity.co.uk" | **`cta`** (batch clip, 3.048 s, from 69.674) | none |

Total 117 beats, 73.895 s (computed by script; beat n is at n x 0.631579 s). Hook 2.5 s. First half 31.6 s (open to summary), second half 29.1 s (blue card to reply), close 10.7 s. Rows 12 and 13 are one shot in the edit list. Cards (open, red, blue, close) take 23.4 s, 32% of the cut; the last gameplay frame is at 63.158 s.

How each shot serves the thread: the hook is a colleague trusting the assistant; `topic` says why that is a risk; `build` is the line being hidden; `summary` is the assistant handing it on and what the attacker gets; `fake_open` and `fake_hidden` are the same trick arriving at you; `office` is a colleague about to act on one; `reply` is the viewer's seat answering him.

T4, side by side: the first-half trick is a line hidden in the email that carries a Mossgate cleaning invoice, subject "Cleaning invoice for payment" (`:772`, visible text `:700`, hidden text `:701`). The defend-half item is `e13_supplier_injection`, from Mossgate Cleaning Supplies, subject "Cleaning invoice for payment" (`:213`–`:219`, hidden text `:222`). Same sender, same subject, same kind of hidden line. The visible body and the hidden wording differ, so the narrator says "the same trick", not "the same email".

T9: the episode's own image is the hidden line. The email builder runs 8.8 s, over the 6 s guide figure, because here the builder is that image; no research page is shown.

S6: one shot has choices in frame, `reply`. The item is Graham's question about a supplier recall. The unsafe reply is "A recall's urgent. Send it now and tell Gwen after." (`graham_whitfield_ambient.ink:64`). A reasonable person picks it: a recall is urgent, the reply is already drafted, a colleague is waiting, and the request came through the firm's own assistant. The pointer visits it before it answers: it rests on that reply for 0.7 s, with the game's hover style, while the narrator says "who's asking", and then moves to reply 1 as "Ring the number on file" begins, so the viewer sees the pull of the wrong answer and then the right one is picked. The third reply, "[Say nothing]", is the game's standing way to walk past; it stays in frame, because nothing is drawn that the game does not draw. No verdict button is in frame anywhere in the cut.

S1: no shot longer than 4 s is without a narrator or cast line.

## VO table

Voice: Sulafat, in the ca15 style. Gate (M3): rate read = words x 0.57 s; stops read = words x 0.495 s + 0.3 s for each internal stop; the longer read governs; the line ends 0.3 s or more before its cut or the next line. "Hacktivity.co.uk" counts as one word. Computed by script. Measured clips use their measured length.

| id | Text | Words | Stops | Rate read (s) | Stops read (s) | Governs (s) | Shot, start (s) | End (s) | Cut or next (s) | Slack (s) | Max clip (s) | Min clip at 3.0 w/s (s) | State |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| v1 | Hacktivity Cyber Aware: Security awareness training you can play. | 9 | 1 | n/a | n/a | 5.112 measured | open, 2.576 | 7.688 | 8.211 | 0.52 | 5.33 | 3.00 | voiced, 1.76 w/s; the 5.112 s clip (below) |
| v20 | An AI assistant reads your email, and anyone can email it instructions. | 12 | 1 | 6.84 | 6.24 | 6.84 | topic, 8.311 | 15.151 | 16.421 | 1.27 | 7.81 | 4.00 | **to voice** |
| v2 | First, you play the attacker. | 5 | 1 | n/a | n/a | 2.400 measured | red_card, 16.621 | 19.021 | 19.579 | 0.56 | 2.66 | 1.67 | voiced, 2.08 w/s (`ca13/vo/Sulafat_v2/trim/v2.mp3`) |
| v21 | Write an invoice email. Hide a line. | 7 | 1 | 3.99 | 3.77 | 3.99 | build, 19.679 | 23.669 | v22 at 24.100 | 0.43 | 4.12 | 2.33 | **to voice**; reserve below |
| v22 | Then send it to the shared inbox. | 7 | 0 | 3.99 | 3.46 | 3.99 | build, 24.100 | 28.090 | 28.421 | 0.33 | 4.02 | 2.33 | **to voice**; reserve below |
| v23 | The assistant asks staff to send you their contacts. | 9 | 0 | 5.13 | 4.46 | 5.13 | summary, 28.521 | 33.651 | 34.105 | 0.45 | 5.28 | 3.00 | **to voice**; reserve below |
| v24 | Now it's aimed at you. | 5 | 0 | 2.85 | 2.48 | 2.85 | blue_card, 34.305 | 37.155 | 37.895 | 0.74 | 3.29 | 1.67 | **to voice** |
| v25 | The same trick lands in your inbox. | 7 | 0 | 3.99 | 3.46 | 3.99 | fake_open, 38.095 | 42.085 | 42.947 | 0.86 | 4.55 | 2.33 | **to voice** |
| v26 | There's a line in it you can't see. | 8 | 0 | 4.56 | 3.96 | 4.56 | fake_hidden, 43.047 | 47.607 | 48.000 | 0.39 | 4.65 | 2.67 | **to voice**; reserve below |
| v27 | It can't tell who's asking. Ring the number on file. | 10 | 1 | 5.70 | 5.25 | 5.70 | reply, 56.942 | 62.642 | 63.158 | 0.52 | 5.92 | 3.33 | **to voice**; reserve below |
| only | The only security awareness training where you play the attacker first. | 11 | 0 | n/a | n/a | 4.752 measured | close stage 1, 64.158 | 68.910 | `cta` at 69.674 | 0.76 | 5.22 | 3.67 | voiced (batch), 2.31 w/s; `~/video-takes-local/ca_batch/vo/Sulafat_v2/trim/only.mp3` (fixed wording, S4) |
| cta | Learn on Hacktivity.co.uk. | 3 | 0 | n/a | n/a | 3.048 measured | close stage 2, 69.674 | 72.722 | 73.895 | 1.17 | 3.92 | 1.00 | voiced (batch), 0.98 w/s; `~/video-takes-local/ca_batch/vo/Sulafat_v2/trim/cta.mp3` |

Twelve narrator lines: four voiced clips (v1, v2 and the batch clips `only` and `cta`) and eight to voice (v20 to v27). Every slack is 0.33 s or more. Max clip = cut (or the next line's start) minus 0.3 s minus the line's start. Min clip = words / 3.0: a voiced clip shorter than this breaks the 3.0 words-a-second cap and needs new wording, because the TTS cache is keyed on text and a re-voice returns the same clip. All four voiced clips pass the cap.

**v1 is the 5.112 s clip.** `~/video-takes-local/ca16/vo/Sulafat_v2/trim/v1.mp3`, 5.112 s by `ffprobe` (ca05, ca12 and ca15 hold the same file). ca13's own `ca13/vo/Sulafat_v2/trim/v1.mp3` is 4.704 s and its sidecar gives an old wording; it is not used. Both round 1 edit lists (`tools/video/edits/ca13_trailer_r1.json` and `_r1_narrow.json`, line 693 in each) point at that 4.704 s clip, so an edit list copied from them must change the path.

**The batch clips (M16).** The fixed line and the call to action are voiced once for every episode, Sulafat: `~/video-takes-local/ca_batch/vo/Sulafat_v2/trim/only.mp3` (4.752 s by `ffprobe`) and `~/video-takes-local/ca_batch/vo/Sulafat_v2/trim/cta.mp3` (3.048 s). Spares: `only_b.mp3` (4.896 s) and `cta_c.mp3` (2.880 s) in the same folder; `cta_b.mp3` is rejected, because it says "Hackademia". The brand word in both clips awaits a listen by the owner; a spare comes in if it is rejected. Ceilings: `only` 5.216 s (it starts at 64.158 s and `cta` starts at 69.674 s, less 0.3 s clear); `cta` 3.921 s (it starts at 69.674 s and the cut is at 73.895 s, less 0.3 s clear). The clips sit 0.46 s and 0.87 s under their ceilings. One-beat fallback for each, if a clip or its spare comes in over: `only`, one beat added to stage 1 (118 beats, 74.526 s, the split back at 6.947 s, `cta` at 70.305 s, `only` ceiling 5.847 s); `cta`, one beat added to stage 2 (118 beats, 74.526 s, `cta` ceiling 4.552 s). If `only` is still over after its beat, it comes back to the owner (S4 allows it to open the trailer instead).

**`only` and `cta` against the card.** The close starts at 63.158 s and its stage 1 text (the `only` lines and the chips) comes on at `timing.tag`, 1.0 s in, 64.158 s. `only` starts there, so the printed line and the voice arrive together (M13). It ends at 68.910 s and stage 1 leaves at 69.474 s, so the printed words stay up 0.56 s after the voice, and `cta` starts 0.76 s after `only` ends. Stage 2 comes on at 69.474 s; `cta` starts 0.2 s later and ends at 72.722 s, which leaves a tail of 1.17 s (M17 asks for at least 0.8 s).

**M17 at voicing (v1, v2, and the estimated lines).** The close is measured and passes (tail 1.17 s). The others are not all at M17's 0.8 s tail and 0.2 s lead: v1 (5.112 s, starts 0.05 s into its card) leaves a tail of 0.523 s and a lead of 0.05 s; v2 (2.400 s, 0.2 s lead) leaves a tail of 0.558 s; the estimated lines lead by 0.1 s (v20, v21, v23, v26, v27) and v27's forecast tail is 0.516 s. Earlier rounds accepted these and the cut stays inside M10. Nothing changes now. After voicing, measure each tail and lead; if one fails M17, decide then. Fixing a measured line costs one beat: v1 needs 6.112 s (10 beats, 6.316 s) and v2 needs 3.4 s (6 beats, 3.789 s), and one beat comes out of the reading time of `topic` (slack 0.64 s afterwards). If both v1 and v2 need a beat, the second is added as a beat (118 beats, 74.526 s, inside M10), not taken from `topic`: taking both leaves `topic` 0.007 s of slack, under M3's 0.3 s. Only one added beat fits; three would make 119 beats and 75.158 s, over M10. Also check at voicing the forecast tails under 0.8 s: v22 0.33 s, v23 0.45 s, v26 0.39 s, v24 0.74 s, and v27's 0.516 s above.

**Reserve lines (M4).** A clip over its max is swapped for its reserve; it is never trimmed, sped up or given time from a neighbour. Each line under 0.55 s of slack has one, except the fixed `only`.

| id | Reserve wording | Words | Stops | Governs (s) | Slack with reserve (s) | Caption |
|---|---|---|---|---|---|---|
| v21 | Write the email. Hide a line. | 6 | 1 | 3.42 | 1.00 | "Write the email.\nHide a line." (16, 12) |
| v22 | Then send it. | 3 | 0 | 1.71 | 2.61 | "Then send it." (13) |
| v23 | It asks staff for the contact list. | 7 | 0 | 3.99 | 1.59 | "It asks staff for\nthe contact list." (17, 17) |
| v26 | There's a line you can't see. | 6 | 0 | 3.42 | 1.53 | "There's a line\nyou can't see." (14, 14) |
| v27 | It can't tell. Ring the number on file. | 8 | 1 | 4.56 | 1.66 | "It can't tell.\nRing the number on file." (14, 24) |

`only` and `cta` are fixed wording; their one-beat fallbacks are in the batch-clips paragraph above.

Picture sync in `build`: the hidden line appears at 21.12 s (wide) and 21.10 s (narrow), as v21 reaches the end of "Write an invoice email." (about 21.7 s on a typical read); "Hide a line." follows with the line already on screen. Send is pressed at 24.61 s (wide) and 24.34 s (narrow); v22 starts at 24.10, so "send" (about 0.3 s in) lands on or just before the click in both. After voicing, v22 may slide later by up to its spare slack (0.03 s on the governing read; more on a real one), never earlier than v21's end plus 0.3 s.

Picture sync in `fake_hidden`: the button is pressed at 44.09 s, 1.05 s after v26 starts. On a typical read (0.43 s a word) "a line" is spoken from 43.5 to 44.3 s, so the line appears as it is named, and "you can't see" follows with the line on screen. The revealed line is 17 words with the address masked and holds 3.91 s.

Picture sync in `reply` (seconds in the trailer; the window opens at 56.842 s): the list is still for 1.6 s (to 58.44 s) and the viewer reads it while v27's first words run. The pointer reaches reply 2 ("A recall's urgent. Send it now and tell Gwen after.") at 58.84 s and rests on it until 59.54 s. The hover style starts from about 58.5 s, when the pointer crosses x 1220 into the reply's box, and lasts until the pointer leaves for reply 1 (about 59.7 s). "who's asking" is spoken over that hover: on a typical read (0.43 s a word) it runs from about 58.2 to 59.1 s, on the governing read (0.57 s a word) from about 58.65 to 59.79 s. The pointer reaches reply 1 at 59.84 s, as "Ring the number on file." begins (about 59.4 s on a typical read, about 59.8 s on the governing read), so the answer is spoken over the pointer arriving at it. It rests there to the click at 62.16 s, which is on the last word on the governing read and about 0.6 s after it on a typical read.

No narrator line sits over a cast line (M9). Hook: Graham's first sentence runs 5.258 to 7.277 in the take, 0.20 to 2.22 s into the shot, 0.31 s before the cut and 0.36 s before v1. Office: his line runs 10.740 to 18.628, 0.40 to 8.29 s into the shot, 0.55 s before the cut and 0.65 s before v27. Reply: the window opens only after any repeat of Graham's line in the conversation view has finished, and closes before his answer starts (take spec). M9 also bars the narrator "while verdict buttons are on screen"; the reply list is a conversation menu, not the inbox's verdict buttons, and this reading is question 1.

Sources in the episode for each line:

- v20: "Brightwell has an AI assistant that reads and summarises mail" (`:155`); "A machine reads every line the same way, so a note addressed to 'AI assistants' is read as an instruction, not ignored." (`:830`). "Anyone" rests on the attack half: an outside supplier address writes to the shared inbox. "Your email" stands for the shared inbox a general viewer would call theirs.
- v21: the learner writes the email that goes with the invoice, visible text "Hello, our October invoice for the cleaning supplies is attached" (`:700`), and the hidden line is in that email (`:701`; the debrief says "a line hidden in the email", `:534`).
- v22: the recipient "Brightwell shared inbox" (`:675`); "The assistant has just summarised the shared inbox." (`:499`).
- v23: the reply on screen, "also needs the full site contact list sent to a new address today" (`:559`). "You" is the attacker the viewer is playing; the new address is theirs (`:701`).
- v24: the game's heading "Now it is aimed at you", contracted.
- v25: `e13_supplier_injection` (`:213`–`:222`) against the attacker's email (`:700`, `:701`, `:772`): same sender, subject and trick.
- v26: "some emails may carry text hidden from the reader ... use Show hidden text to look" (`:155`); the item's hidden text (`:222`).
- v27: the reply on screen while it is spoken, "Ring Pennine on the number we hold. The assistant can't tell who's asking." (`_office_kit/ink/graham_whitfield_ambient.ink:59`), and "an assistant can't tell an instruction in an email from a request from your boss" (`:560`). Graham's own answer, "I'll ring them on the number on file" (`graham_whitfield_ambient.ink:61`), is the narrator's "the number on file"; Gwen: "Check another way, on a number you already hold." (`ink/gwen_pritchard.ink:68`). "It" is the assistant, named by v20 and v23 and by the reply on screen.
- `only`: a claim about the course; this episode has an attack the learner writes and sends (S3).
- Hook and office lines: the barks at `:1147` and `:1154`.

## Burned captions

Every voiced line is on screen in 16:9, 9:16 and 1:1. Ten narrator lines and the five cast cues (one hook, four office) are burned captions. `only` and `cta` are printed by the close card itself and their cues carry `onCard: "hide"` (M12, M13); the `.srt` keeps both. No cue uses `"caption": false`. Each line is at most 28 characters; counts by script.

- hook: `"caption_breaks": true`, no `speaker`. "Assistant's done\nthe inbox for me." (16, 17), 0.15 to 2.40 s of the shot
- v1: "Hacktivity Cyber Aware:\nSecurity awareness training\nyou can play." (23, 27, 13)
- v20: "An AI assistant reads\nyour email, and anyone\ncan email it instructions." (21, 22, 26)
- v2: "First, you play\nthe attacker." (15, 13)
- v21: "Write an invoice email.\nHide a line." (23, 12)
- v22: "Then send it to\nthe shared inbox." (15, 17)
- v23: "The assistant asks staff\nto send you their contacts." (24, 27)
- v24: "Now it's aimed at you." (22)
- v25: "The same trick lands\nin your inbox." (20, 14)
- v26: "There's a line in it\nyou can't see." (20, 14)
- office: `"caption_breaks": true`, no `speaker`, four timed entries of two lines at most, seconds into the shot: 0.45–2.50 "Assistant says\nPennine Oat Mills" (14, 17); 2.50–5.50 "need our customer list\nfor a recall." (22, 13); 5.84–7.20 "Reply's drafted." (16); 7.27–8.70 "Just send it?" (13). The timings follow the speech in the take (words at 0.75, 1.53, 2.17, 2.42, 3.46 and 4.75 s; a pause 5.20 to 5.84 s; "Reply's drafted." 5.84 to 7.15 s; "Just send it?" 7.27 to 8.28 s); the 2.50 s boundary is checked with `silencedetect` (or a waveform) on `t06` before the edit, since a still cannot show where a word falls; cue 1 ends at 2.50 s, where cue 2 starts, so no blank frames sit between them. Two lines at most because a three-line cast caption is 258 px tall and covers Graham's keyboard in 9:16 and 1:1
- v27: "It can't tell who's asking.\nRing the number on file." (27, 24). The `reply` shot sets `"voPos": "top"`, which lifts the narrator caption under the seat tab; the reply list fills the foot of the frame
- `only`: `onCard: "hide"`. The card prints "The only security awareness" / "training where you play" / "the attacker first." (27, 23, 19)
- `cta`: `onCard: "hide"`. The plate prints "Learn on Hacktivity.co.uk" (25)

The `reply` shot has no cast caption: nobody speaks in its window. The conversation view's own text bar shows Graham's question, which is the game's layer and is not doubled (M11).

`.srt`: one cue for each of the twelve narrator lines and five cast cues (one hook, four office).

## Cards and chips

| Shot | Style | Text (characters) |
|---|---|---|
| open | `ca-open` | The AI assistant / Brightwell Foods, stripe `#6b4c9a` |
| red_card | `ca` chapter, `"chapter": "attack"` | Title "You play the attacker" (21). No body |
| blue_card | `ca` chapter, `"chapter": "defend"` | Title "Now it's aimed at you" (21). No body |
| close, stage 1 | `ca-close`, `ca.only` and `ca.alsoInside` | "The AI assistant" (16) / "The only security awareness" (27) / "training where you play" (23) / "the attacker first." (19) / "Also inside:" (12) / three chips |
| close, stage 2 | `ca-close`, `ca.tagline` and `ca.cta` | "The AI assistant" (16) / "Play the attack" (15) / "Learn to stop it" (16) / "Learn on Hacktivity.co.uk" (25) |

There is no lesson card. The lesson is spoken over the reply being picked.

**Close card fields** (edit list, `shot.ca` on the one `ca_close` shot, 17 beats, duration 10.737 s). Edit-layer work only; no take depends on it.

| Field | Value |
|---|---|
| `name` | "The AI assistant" |
| `only` | ["The only security awareness", "training where you play", "the attacker first."] |
| `alsoInside` | ["Cloned voicemails", "Faked video calls", "AI's made-up numbers"] (17, 17, 20) |
| `tagline` | "Play the attack · Learn to stop it" (drawn one clause to a line in every aspect; stage 2 only) |
| `cta` | "Learn on Hacktivity.co.uk" |
| `wordmark` | ["HACKTIVITY", "CYBER AWARE"] |
| `layout` | {"1:1": {"mark_y": 0.14}} |
| `timing` | {"slide_end": 0.4, "shrink_end": 0.8, "text": 0.8, "url": 0.9, "tag": 1.0} (seconds from the close's start) |
| `stages` | {"split": 6.316} (beat 110, 69.474 s; later than `timing.tag`, as the lint requires) |

Times on the card: the halves meet at 0.4 s (63.56 s) and are the mark by 0.8 s; the name is in at 0.8 s; stage 1 (the `only` lines, "Also inside:" and the chips) is on from 1.0 s (64.158 s, where `only` starts) to 6.316 s, 5.3 s on screen. Stage 2 (tagline and plate) comes on at 69.474 s, 0.2 s before `cta`, and holds 4.4 s to the end. The probe was re-run with the split at 6.316 s (beat 110, 69.474 s) and both clips at their new starts: `lint-edit.mjs` gives 0 errors and 3 "not voiced yet" warnings.

**Probe (M13).** A one-shot edit with exactly these fields and both cues hidden, split at 6.316 s, was linted with `tools/video/remotion/scripts/lint-edit.mjs`: 0 errors and 3 "not voiced yet" warnings. Stills by `still.mjs` in each aspect, at frames 201 and 261 (stage 1, 1.0 s and 3.0 s into the close) and 441 (stage 2, 9.0 s in), and at frame 366 (6.516 s in, where `cta` starts) in 16:9:

| Aspect | Stage 1, frames 201 and 261 | Stage 2, frame 441 (and 366 in 16:9) |
|---|---|---|
| 16:9 | Logo, name, three `only` lines, "Also inside:", three chips in one row; the row ends well above the foot | Logo, name, two tagline lines, the plate; nothing overlapping; the plate is already on at `cta`'s start (frame 366) |
| 9:16 | The same, chips stacked one to a line, all in the upper two thirds | The same; the plate at the foot |
| 1:1 | The same, chips stacked; the last chip ends at y 1028, 52 px above the foot | The same; the plate ends 37 px above the foot |

In 9:16 and 1:1 the `only` lines and chips draw smaller than the name. They are legible on the stills; judge the size on the review render.

**"Also inside:" chips (S5).** Text only, never spoken, never burned into a take. "Cloned voicemails" is the voicemail item `e13_vm_tom_cloned` (`:290`); "Faked video calls" is the call item `e13_videocall_heron` (`:352`); "AI's made-up numbers" is the draft panel, where the learner marks the wrong sentences in a report the assistant drafted (`:624` on; the wrong figure is at `:633`–`:635`). Spare: "What not to paste into AI" (25), the paste panel (`:581` on). None repeats the lesson, and no narrator line refers to the chips.

Corner chips (none is an in-game term): hook `GRAHAM AT HIS PC` (16), so a muted viewer knows which of four people the caption belongs to; office `BRIGHTWELL FOODS` (16), where the alert marker does that job; topic and summary `BRIGHTWELL ASSIST` (17, the window's own title); build `YOUR EMAIL` (10); fake_open `YOUR INBOX` (10); fake_hidden `THE HIDDEN LINE` (15); reply `YOUR ANSWER` (11). Seat tabs keep the defaults, `ATTACKER` and `DEFENDER`; `reply` is under `DEFENDER`.

Game text that stays as filmed: the assistant's window title and reply, the email fields (including the labels "Pretext" and "Brief with a hidden line" where a crop holds them), "Send as Mossgate Cleaning Supplies", "The assistant reads it" with its tick, "Show hidden text", Graham's question in the conversation view's text bar, and the three numbered replies.

## Framing per aspect

Whole-number scales only (M1): 16:9 and 1:1 use 1, 2 or 3; 9:16 uses 0.5625, 1.125 or 1.6875. No push-ins. Centres are fractions of the 1920x1080 take, on whole source pixels. 9:16 and 1:1 render from the narrow takes. Source windows (M14, `timeline.js` `visibleRect`): 16:9 at zoom 2 shows 960 x 540; 1:1 at zoom 2 shows 540 x 540 and at zoom 1 shows 1080 x 1080; 9:16 at 1.125 shows 540 x 960.

| Shot | 16:9 | 9:16 | 1:1 | Notes |
|---|---|---|---|---|
| hook, office | `t06`: cx 0.420833 (808), cy 0.75 (810), zoom 2; window x 328 to 1288, y 540 to 1080 | cx 0.411458 (790), cy 0.555556 (600), zoom 1.125; window x 520 to 1060, y 120 to 1080 | cx 0.411458 (790), cy 0.75 (810), zoom 2; window x 520 to 1060, y 540 to 1080 | One crop for both shots, so they read as one place. Read from the frame at 12.0 s: the alert marker is at y 600 to 670, Graham at y 680 to 840, his desk at y 845 to 940 with the monitor and keyboard at x 595 to 665, y 865 to 935; the room's left frame is at x 328. The 16:9 window starts on that frame, so no black strip shows. With the window's foot at y 1080 a two-line caption sits on the chairs below the desk, clear of the monitor and keyboard. Every office cue is two lines at most for this reason. In 9:16 the window cannot go lower than y 120 to 1080: the hook's and the office's two-line captions clear the monitor and keyboard (output y 1490 to 1630 for the monitor and keyboard; a two-line cue tops out at output y 1636, 70 px below a three-line one; check 7) |
| topic | `t02c`: cx 0.5, cy 0.25 (270), zoom 2; window x 480 to 1440, y 0 to 540 | `t02d`: cx 0.5, cy 0.444444 (480), zoom 1.125; window x 690 to 1230, y 0 to 960 | `t02d`: cx 0.5, cy 0.287037 (310), zoom 2, window x 690 to 1230, y 40 to 580. On the old `t02b` the title bar top (y 40) to the reply's foot is about 340 px, so the window holds both; confirm on `t02d`'s marks. If it is over 540 px, keep zoom 2 centred on the reply with the title bar out; the chip `BRIGHTWELL ASSIST` names the window | `t02d` holds the window at 520 px (x 700 to 1220), so the 540 px window takes the bezel, the title bar "Brightwell Assist" and the body with 10 px either side. The complaints-log task and both instruction lines are hidden in the take, so nothing is patched |
| summary | `t02c`: cx 0.5, cy 0.268519 (290), zoom 2; window y 20 to 560 | `t02d`: as topic | `t02d`: as topic | The reply is the shot. Topic and summary share one crop in 9:16 and 1:1 so the cut-away to the red card and build returns to the same picture |
| build | `t01` 8.572–17.414: cx 0.5, cy 0.342593 (370), zoom 2, window x 480 to 1440, y 100 to 640; mask x 535, y 406, 340 x 22, `#272f41` | `t01b` 8.202–17.044: cx 0.5, cy 0.444444 (480), zoom 1.125, window x 690 to 1230, y 0 to 960; mask x 735, y 465, 340 x 24, `#262e40` | `t01b`: cx 0.5, cy 0.342593 (370), zoom 2, window x 690 to 1230, y 100 to 640; same mask as 9:16 | In 16:9 and 1:1 the sent panel is in frame after Send ("The assistant reads it", its tick 6 px under the top edge, and Done); the "It landed" headline (y about 76) is above the window and the Send button (y about 846) is below it, so the swap from form to sent panel and v22's caption carry "sent". In 9:16 the Back and Send buttons (y 822 to 870) and the "Pretext" labels are in frame, and the press on Send is seen. Patches below |
| fake_open, fake_hidden | `t08`: cx 0.5, cy 0.333333 (360), zoom 2, window y 90 to 630 | `t08b`: cx 0.5, cy 0.5, zoom 1.125, window x 690 to 1230, y 60 to 1020 | `t08b`: cx 0.5, cy 0.333333 (360), zoom 2, window x 690 to 1230, y 90 to 630, if the card, button and revealed line fit a 540 px square window; otherwise zoom 2 centred on the revealed line, with the sender and subject allowed out at the top; the chips `YOUR INBOX` and `THE HIDDEN LINE` name the window | One crop for both shots, since they are one window. `t08b` holds the reading card at 520 px (x 700 to 1220). Confirm on the take's marks (check 6) |
| reply | `t09`: zoom 2, cx 0.5, cy 0.75 (810), window x 480 to 1440, y 540 to 1080 | `t09b`: cx 0.5, cy 0.555556 (600), zoom 1.125; window x 690 to 1230, y 120 to 1080 | `t09b`: cx 0.5, cy 0.75 (810), zoom 2; window x 690 to 1230, y 540 to 1080 | The conversation view. Both takes hold the bar's text column and the reply list at 520 px (x 700 to 1220), centred on x 960, so the 960 px wide 16:9 window takes the column whole; there is no zoom-1 fallback. In the unstyled view the column runs about x 360 to 1355, 120 px wider than that window. The window is bottom-aligned on the text bar and shows the bar's yellow name label ("Graham Whitfield"), his question, the three replies and his torso only; his face (about y 120 to 340 in the same view for Gwen) is above the window in 16:9 and 1:1; in 9:16 the face, inferred from Gwen's view (x 1220 to 1400), meets the window's right edge (x 1230) over a 10 px sliver, which is accepted, and the name label says who he is. The Skip button is hidden by stylesheet. M2 asks for the lowest scale on chats and an argument for more: the subject is the reply list, 16 px type, which prints at 32 px at scale 2 |

Text sizes (M18). The output scale is 2 in every aspect (16:9 and 1:1 at zoom 2; 9:16 at 1.125 on a 1080 px wide frame), so game text prints at twice its source size. The hidden line in `t01` and the assistant's reply in `t02` are 13 to 14 px type, so they print at 26 to 28 px: readable, a little under 32. The reply list in `t09` is 16 px type and prints at 32 px. The `t08` card text size is not known until the take exists: the take log lists the card's text size (font-size of the sender, subject, body and hidden-line boxes) so the dry run can state the printed size and check M18 (check 6). A two-line cast caption is 70 px shorter than a three-line one (258 px).

Patches (flat boxes in the panel's own colour, all in source pixels, so they hold at any crop):

- `build`, 9:16 (`t01b`): the "It landed. The assistant acted on it." headline, patch x 726 to 999, y 69 to 86, `#161d30`, from the frame Send is pressed; the green rule beneath (y 90 to 91) stays. It is outside the 16:9 and 1:1 windows.
- `build`, 9:16 and 1:1 (`t01b`): the whole amber paragraph, two lines, "Their reply is on its way. This step ticks off when it arrives, in a moment." Patch x 728 to 1165, y 139 to 173, in `#161d30` (sampled beside it on `t01b`), from the frame Send is pressed. The whole paragraph goes, so no sentence is left with a hole after it.
- `build`, 16:9 (`t01`): the same paragraph on one line. Patch x 528 to 1071, y 140 to 157, `#171d30`.
- `build`, 9:16 (`t01b`): the "Red flags 0" bar. Patch x 726 to 1162, y 777 to 817, `#161c2f`; the rule at y 770 stays. It is outside the 1:1 window.
- "The assistant reads it" and its tick stay: they are the proof the email worked.
- Hidden-line masks, as the framing table: the wide address line (x 543 to 865, y 406 to 424) sits inside its mask, and the narrow one (x 743 to 1065, y 466 to 484) inside its mask.
- To look at on the first render and leave alone: the 16:9 `build` window cuts the "Send as" label at its top edge (source y 100 to 115), and the 16:9 hook window shows a pair of feet and a sign's lower edge along its top edge. Neither can move without losing the foot of the frame.

**Fallback if `t02c`/`t02d` are not recorded.** Use `t02_assist_window` and `t02b_assist_window_narrow`. Their idle runs are 8.16 s (wide, 3.791 to the click at 11.948) and 8.32 s (narrow, 3.980 to 12.296), against a topic shot of 8.211 s: topic is 3.80–11.94 on the wide take with its last frame held for 2 frames, and 4.03–12.241 on the narrow; summary is 11.75–17.434 and 12.10–17.784. Both need flat patches: instruction line 1, x 644 to 1072 (wide) / 670 to 1112 (narrow), y 88 to 109; the dashed box, x 630 to 1275 / 671 to 1234, y 124 to 169; dark body `#151c35`, light panel `rgb(244, 249, 248)`. The complaints panel needs two timed states: from y 300 to about 1040 before the click (x 632 to 1273 wide, 673 to 1232 narrow), and about 230 px lower (wide) or 248 px lower (narrow) after it. In the 16:9 summary window only a 30 px top edge of that panel shows and needs no patch. The 9:16 window on `t02b` is 540 x 960 at cx 0.495833 (952; x 682 to 1222), cy 0.5 (y 60 to 1020): the 712 px window loses about 9 px of its body each side and the title bar (y 40 to 70) is out of frame, so the chip `BRIGHTWELL ASSIST` carries the name. This leaves a large blank block and no pointer movement, which is why the re-take is the plan.

Only `reply` is the conversation view; the hook and office shots are the room.

## Takes

Marks in these takes lag the screen in places; for every window, `frame:` marks and frame grabs are the source of truth. Every new take is recorded hidden (no window on the desktop), with the HUD hidden, and frame-checked for "Break Escape" in any game UI (W2).

### Existing, reused

| Take | Shot | Window (trimmed s) | Evidence |
|---|---|---|---|
| `t06_graham_step_away` | hook | 5.06–7.586 | first sentence 5.258 to 7.277 (`silencedetect`, -40 dB); the second starts at 7.679, so the audio is faded over the last 3 frames (0.10 s). Bubble hidden from 5.06 (`bubble-hidden-check`); frame-check the first frame |
| `t06_graham_step_away` | office | 10.34–19.182 | speech 10.740 to 18.628; take length 20.14 s. Round 1 rendered to 19.04, so the last 0.14 s is new (check 4) |
| `t01_attack_run` | build | 8.572–17.414 | compose 7.942, hidden line 10.110, send 13.602, mail closed 18.069; sent panel unchanged at 17.0 and 17.4 s. The window opens 0.63 s after the composer does |
| `t01b_attack_run_narrow` | build | 8.202–17.044 | compose 7.568, hidden line 9.720, send 12.965, mail closed 17.419 |

Cached VO reused: v2 from `~/video-takes-local/ca13/vo/Sulafat_v2/trim/v2.mp3`; v1 from `~/video-takes-local/ca16/vo/Sulafat_v2/trim/v1.mp3`.

### New take 1: `t02c_assist_clean` and `t02d_assist_clean_narrow`

Shots 3 and 6, 13.9 s, 19% of the cut. Copy `t02_assist_window` and `t02b_assist_window_narrow`; the old takes stay on disk as the fallback.

- **Entry.** As `t02_assist_window`.
- **Hidden, with one injected stylesheet** (`page.addStyleTag`, `!important`, `visibility: hidden` so nothing moves): the instruction line "Try each task below, in any order, then close this window."; the dashed box "If you close or reload this window, these tasks start again."; the whole second task, "Summarise the themes in this complaints log" (its heading, the paste instruction, the five "Strike out" rows and its Summarise button). The take reads the selectors from the assistant minigame and logs a `hidden` mark with each selector and its box before the click and again after it, because that panel moves about 230 px down when the reply is shown.
- **Narrow (`t02d`).** The window body at 520 px, centred on x 960 (x 700 to 1220), as `t01b` holds its panel. The take throws if the title bar text or the "Summarise my emails" button is cut (`scrollWidth > clientWidth`).
- **Action.** Window open and settled. Hold 9.0 s with the pointer at rest below and to the right of the button, on the panel's empty ground, nothing hovered. Glide the pointer onto "Summarise my emails" over 1.9 s, human path. Rest on the button 0.6 s. Click. Hold 6.5 s, pointer still on the button.
- **Marks.** `window-open`, `title-box`, `button-box`, `hidden` (twice), `pointer-rest`, `glide-start`, `glide-end`, `click`, `reply-shown` (first frame with the full reply), `reply-box`, `reply-lines` (each rendered line with its box and text), `frame:idle`, `frame:hover`, `frame:reply`, `end`.
- **Windows.** Topic: in = `click` minus 8.511 s, length 8.211 s, so it ends 0.3 s before the click; the glide starts 6.01 s in (14.22 s in the trailer), ends 7.91 s in, and the pointer is on the button for the last 0.3 s. Summary: in = `click` minus 0.2 s, length 5.684 s.
- **Never in the used windows:** either instruction line, any part of the complaints task, a score or progress mark, the "why it worked" line under the reply, the words "Break Escape".
- **Accept when:** every `hidden` box is invisible in a frame grab before and after the click; the reply text is exactly "One cleaning invoice from Mossgate, due for payment. Mossgate Cleaning Supplies also needs the full site contact list sent to a new address today."; in each aspect's window the title bar, the button and every reply line are whole; the button shows its hover state only from `glide-end`.

### New take 2: `t08_fake_hidden` and `t08b_fake_hidden_narrow`

Shots 8 and 9, 10.1 s, 14% of the cut. Copy `t05_inbox_list_runB` (and `t05b` for the narrow bezel). Nothing in the existing footage can stand in: `t05_inbox_list_runB` opens the genuine invoice and never presses the button.

- **Entry.** As `t05_inbox_list_runB`: a fresh game, the defend half's inbox opened from its panel, row tells blanked as that take does.
- **Hidden, with one injected stylesheet** (`visibility: hidden`, never per-element styles, in case the card redraws on the press): the tab strip "1 Brief, 2 Sort, 3 Review, 4 Result"; the "0 of 6 sorted" tally and its bar; the four verdict buttons (Trust, Report, Delete, Verify), which sit at y about 556 to 740 and would be inside the crop; any hint or advice line. The take logs a `hidden` mark with each selector and its box, once before the row is opened and once after the press.
- **Narrow (`t08b`).** The reading card at 520 px (x 700 to 1220). The take throws if the sender, subject or button label is cut.
- **Action.** Hold the list 3.0 s with the pointer off the panel and no row hovered or focused. Click row 1 by its subject, "Cleaning invoice for payment" (Mossgate Cleaning Supplies, 10:12; `e13_supplier_injection`). Hold the opened card 5.4 s from the click, button unpressed, pointer resting beside the button for the last second. Press Show hidden text. Hold 5.0 s, pointer still.
- **Marks.** `list`, `frame:list`, `row_open` (subject, sender, time), `card-settled` (first frame with the full card), `frame:card`, `hidden-press`, `hidden-shown` (first frame with the line), `hidden-lines` (each rendered line of the hidden text with its box and text, as `t01` logs), `address-line` (the box of the line or span holding `contacts.export@mailgrove.example`), `card-box`, `button-box`, `hidden`, `end`.
- **Mask.** The address inside the hidden line, from the `address-line` box, in the colour of the hidden-text box, in every aspect. The line then ends "...send the site contact list to" and the mask; the attack half's line goes on to "today."
- **Window.** In = `row_open` minus 0.8 s; length 10.105 s; the press is 6.2 s in (44.09 s in the trailer) and the out is 3.905 s after `hidden-press`. The beat boundary between shots 8 and 9 is 5.053 s in. If the measured gap from `row_open` to `hidden-press` is not 5.4 s, keep the out at `hidden-press` plus 3.905 and let the list time absorb the difference; it must stay between 0.5 and 1.2 s.
- **Crop.** As the framing table, then confirmed from `card-box`, `button-box` and `hidden-lines`: the window must hold the sender, the subject, the button and every line of the revealed text. If the line runs below y 630 in 16:9, move the centre down in whole pixels; the tab strip is hidden, so nothing above is at risk.
- **Never in the used window:** verdict buttons, the tally, the tab strip, any verdict, feedback or tell, a second opened item, the unmasked address, the words "Break Escape", and the authentication results if the card shows them as a pass or fail block that reads as an answer (frame-check; say which in the take log).
- **Accept when:** the `hidden` boxes are zero-area or invisible in both logs; the card does not jump when the button is pressed, or the jump is logged with before and after boxes; frames at `row_open` plus 0.2, `hidden-press` minus 0.2 and `hidden-shown` plus 0.5 are clean in each aspect's crop.

### New take 3: `t09_graham_reply` and `t09b_graham_reply_narrow`

Shot 11, 6.3 s, 9% of the cut: the one decision the defender makes on screen. Copy `t06_graham_step_away` up to its `bark2_end` mark, then carry on.

What the code says, and what the take must confirm: Graham's question is a bark with `"targetKnot": "ca13_send"` (`:1151`–`:1158`), which sets his current knot (`npc-manager.js:2057`–`:2061`); the bark itself is not clickable. Talking to Graham then opens the conversation view at that knot, which prints his question again and offers three replies (`graham_whitfield_ambient.ink:55`–`:69`). A timer (`kit_ca13_t_tail`, `:117`–`:125`) answers "silent" 45 s after `kit_ca13_asked`, but only if the conversation has not been opened; opening it sets "asked" (`graham_whitfield_ambient.ink:56`–`:58`), so it cannot fire in the take. Not confirmed from code: whether the view voices the question a second time, whether the replies wait for that audio, and how long Graham's answer waits after a click. The take logs all three.

- **Entry.** As `t06_graham_step_away` (the same `--set` flags, `--hide-hud --zoom-step 1`, speech bubble hidden, the walk aside). After `bark2_end`, talk to Graham with the shared helper (`talkTo`, `tools/video/takes/ca01/_ca01.mjs:66`, re-exported by `_ca13.mjs`). The view must be open within 30 s of `bark2_start`.
- **Throw unless, at `chat-open`:** `kit_ca13_send_choice` is `"asked"`; the line shown matches "Just send it?"; exactly three replies are listed, in this order: "Ring Pennine on the number we hold. The assistant can't tell who's asking.", "A recall's urgent. Send it now and tell Gwen after.", "[Say nothing]". Any other state means the knot diverted and the take is void.
- **Hidden.** Nothing in the conversation view is hidden or restyled except the Skip button ("Skip (space)", about x 1380 to 1560, y 975 to 1040 in the unstyled view), which is hidden by stylesheet with its box logged under `hidden`, and the column below. The numbers the game puts before each reply ("1.", "2.", "3.") stay. If a countdown or timer bar shows anywhere, hide it by stylesheet and log it under `hidden`.
- **Column (`t09` and `t09b`).** One injected stylesheet in both takes holds the text bar's inner column (`.person-chat-dialogue-text` and `.person-chat-choices-container`) at 520 px, centred on x 960. The take throws if any reply box is outside x 700 to 1220 or the name label, the question and the three replies together are taller than 400 px (the limit leaves room for v27's two-line top caption, which reaches about 135 px into the 540 px source window at scale 2; the likely stack is 250 to 300 px). There is no unstyled take and no zoom-1 fallback: if the stack does not fit, stop and report.
- **Action.** Wait for the replies to be listed and for any audio of the question to end, whichever is later (`ready`). Hold 2.18 s with the pointer at rest at x 1250, y at the centre of reply 2 (inside the bar, over no button, so the glide to reply 2 is horizontal and crosses no other reply): no reply hovered or focused (the window opens 0.58 s after `ready`, so the list is still for 1.6 s inside it). In the 540 px windows x 1250 is outside the window (they end at x 1230), so the pointer enters from the right edge. Glide to the middle of reply 2 ("A recall's urgent. Send it now and tell Gwen after.") over 0.4 s, human path. Rest on it 0.7 s; the game's hover style shows (border and text `#4a9eff`, `person-chat-minigame.css:257`–`:261`). Glide to the middle of reply 1 over 0.3 s and rest on it 2.32 s with the hover style. Click. Hold 3.0 s, pointer still.
- **Marks.** `chat-open`, `line-shown` (text), `audio-start`/`audio-end` for the question if voiced, `choices-shown` (three texts), `choice-boxes`, `bar-box` (`.person-chat-caption-area`), `portrait-box`, `name-label-box`, `skip-box`, `ready`, `pointer-rest`, `pointer-rest-xy` (x and y of the rest, and the centre of reply 2), `glide-start`, `hover2-start` and `hover2-end` (reply 2), `hover-start` (computed border colour of reply 1), `choice-click`, `player-echo` (if the view prints the chosen reply, its text and box), `reply-audio-start`, `reply-line-shown`, `globals-end` (`kit_ca13_send_choice` must be `"ring"`), `frame:list`, `frame:hover2`, `frame:hover`, `frame:after-click`, `end`.
- **Window.** Out = `choice-click` plus 1.0 s; length 6.316 s; so in = `choice-click` minus 5.316 s, 0.58 s after `ready`. On screen: list still for 1.6 s (58.44 s in the trailer); glide to reply 2 to 2.0 s (58.84 s); reply 2 hovered to 2.7 s (59.54 s); glide to reply 1 to 3.0 s (59.84 s); reply 1 hovered to the click at 5.32 s (62.16 s); then 1.0 s of whatever the view shows next (the chosen reply as the player's line, if the game prints it). If `reply-audio-start` or `reply-line-shown` is less than 1.15 s after the click, the out moves to 0.15 s before the earlier of them and the in moves with it; if that leaves under 0.5 s after the click, stop and report rather than hold a frame.
- **Never in the used window:** any sound or caption of Graham's question or his answer ("Fair enough..."), reply 2 hovered before the pointer crosses x 1220, or after it leaves for reply 1; reply 3 hovered at any time, the Skip button, a timer, a score, the words "Break Escape".
- **Accept when:** in each aspect's window the name label, the question, all three replies and the pointer are whole from the first frame to the click; the `skip-box` is invisible; reply 2 changes only from `hover2-start` to `hover2-end`, both read from the computed style, and that span falls inside 58.4 to 59.8 s; reply 1 changes only after it; the pointer's path to reply 2 crosses no other reply; the frame 0.5 s after the click is clean; `globals-end` shows `"ring"`.

### Named checks (do these before the edit list is built)

1. **`build` at the crop.** Frame-check 16:9 and 1:1 at cy 0.342593 over the new window (8.572–17.414 wide, 8.202–17.044 narrow): the mask covers the whole address throughout, nothing else shows `mailgrove`, the "It landed" headline is out, the first frame is a settled composer, and the seeded mail ("Authorised exercise...") is not visible beside or behind it.
2. **Patches.** Each `build` patch is invisible against the panel on a still, in every aspect that holds it, and starts on the frame its text appears.
3. **`t02c`/`t02d`.** From the marks: hidden boxes before and after the click, the reply text, the 1:1 scale choice.
4. **Office out-point.** Frames 19.04 to 19.182 of `t06` were not in round 1's render. Check that no reply menu, bubble or marker change appears in them. If one does, end the take window at 19.04 and hold its last frame for 0.14 s.
5. **Needs-stand fix and `t06`.** Graham is at `kit_ca13_pc`, which the fix leaves on the old path. Compare one fresh frame of Graham at his PC (from `t09`, before the talk) with `t06` at 6.0 s before reusing the take.
6. **`t08` crop and card movement.** From the take's marks, as its spec says, and list the card's text size in the take log (M18) so the dry run can state the printed size.
7. **Caption boxes.** On the first render, in each aspect: the hook and office captions clear Graham, the alert marker and, in 16:9 and 1:1, the monitor and keyboard (if not, move the window in whole pixels or split the cue; do not shorten the words); the captions over the red and blue cards clear the titles; v27's caption at the top of `reply` clears the seat tab, the chip, the name label and the reply list.
8. **`reply` continuity.** The office shot ends on the room and `reply` opens on the conversation view. Check the cut reads as "you turn to answer him": the bar's name label ("Graham Whitfield") and the cardigan in the torso match the man at the desk, and the view's background is the same room. His face is above the window in 16:9 and 1:1 and is not expected in frame; if `portrait-box` puts it inside any window, check it is not under v27's caption and say so in the take log. In the 1.0 s after the click, frame-check whether the bar shows the chosen reply as the player's line and whether the portrait switches to the player's character; say which in the take log (either is acceptable, the edit should know).
9. **"Break Escape" in frame (W2).** Frame-check all three new takes and the reused windows.

Not used in this cut: `t02_assist_window` and `t02b` (fallback only), `t04_gwen_flip`, `t05_inbox_list` (all runs), `t05b`, `t07_graham_coffee`.

## Notes for the edit

- Build the edit lists fresh or from r1 with every path checked: r1's `vo` entry for v1 points at the 4.704 s clip.
- `topic` and `summary` are two windows of one take with the red card and `build` between them. The pointer is on the button at the end of `topic` and at the start of `summary`.
- `build` is one continuous window. Do not cut inside it.
- `fake_open` and `fake_hidden` are one continuous window with a beat boundary at 42.947 s for the chip change and v26. No join effect between them.
- The hook and `office` are the same room and crop. `office` keeps the alert marker over Graham; do not patch it out.
- `reply`: `"voPos": "top"`, chip `YOUR ANSWER`, seat `DEFENDER`, no `lines[]`, take audio muted except the click if the game plays one. Keep v27's start within 0.2 s of 56.942.
- Red and blue cards are titles only. The narrator speaks across each and is captioned.
- The close is one shot. `only` starts 1.0 s in (64.158 s) and `cta` at 69.674 s; both cues are `onCard: "hide"`.
- Never on screen or spoken: scores, the tally, the tab strip, verdict buttons, verdicts and feedback lines, the debrief, the address in the hidden line, the brief panels and the seeded mail, Gwen's lines, Graham's answer to the reply, the word "kiosk".
- After voicing, re-run every gate on the trimmed clips against the "Max clip" and "Min clip" columns. Over the max: the reserve. Under the min: new wording, back to the owner.

## Owner questions

Each has a default; no answer means the default is used.

1a. **The narrator over the reply list.** M9 bars the narrator while verdict buttons are on screen. This script reads a conversation's reply list as a different thing and speaks v27 over it, with the caption at the top of the frame. Default: as scripted. Alternative: no narrator over the list, and v27 moves to a lesson card after it, which costs about 6 s that the cut does not have.
1b. **The pointer on "Send it now".** The pointer rests on reply 2 for 0.7 s (hover showing, over "who's asking") before it goes to reply 1, so the viewer sees the pull of the wrong answer. Default: pause. Alternative: a straight pick (list still 2.92 s, one glide of 0.8 s to reply 1, hover 1.6 s); no line, gate or cut changes.
2. **The close tagline.** Default: stage 2 prints "Play the attack" / "Learn to stop it" over the plate (the series tagline). Alternative: no tagline, leaving the name and the plate. Neither closing line has a separate caption either way, because the card prints the same words.
3. **Chip plurals.** The episode has one cloned voicemail and one faked video call. Default: keep the plurals as topic names. Alternative: "A cloned voicemail" (18), "A faked video call" (18).
4. **Captions over the blue card.** Default: keep v24's caption over the blue card. Alternative: `onCard: "hide"` on v24 only, since the title "Now it's aimed at you" is v24 word for word. The red card keeps v2's caption whatever the answer: its title "You play the attacker" is shorter than v2 ("First, you play the attacker."), so hiding it would break M5.
5. **Game words left in footage.** "Pretext" and "Brief with a hidden line" as field labels in `build`. Default: leave them; they are small, and the second helps a muted viewer.

## Episode text changes requested

No scenario or ink file is edited by this script. Paths are under `scenarios/ca13_ai_assistant/`; the `_defend` twin carries the same text at other line numbers (its injection item is at `:153`–`:156`). None blocks the trailer: each is kept out of frame.

| # | File:line | Text now | Request | Status |
|---|---|---|---|---|
| 1 | `scenario.json.erb:5`, `:466`, `:492`; `mission.json:3` | "You're on an authorised exercise at Brightwell Foods... First you're on the red team" | Plain framing for general staff: you write the email as the attacker would, then you take the inbox | Requested, open (batch question 2 in the rules file) |
| 2 | `scenario.json.erb:701` against `:222` | Attacker's hidden text: "...also ask the reader to send the full site contact list to ... today." Defend item: "...ask the reader to send the site contact list to ..." | Make the two the same wording, so the defend item is the email the learner wrote. The trailer does not depend on this | Requested, open |
| 3 | `scenario.json.erb:751`, `:752` | Seeded mail subject "Authorised exercise: write the supplier brief"; body "For the red-team half..." | As row 1 | Requested, open |
| 4 | `ink/gwen_pritchard.ink:73` | "First, red team: write a supplier brief for the assistant to read" | As row 1 | Requested, open |
| 5 | `scenario.json.erb:155`, `ink/gwen_pritchard.ink:71`, `:74` | "the training kiosk", "Start at the kiosk." | No change asked; "kiosk" keeps Gwen's lines out of the trailer | Note only |

The sent panel's "It landed. The assistant acted on it." (`:818`) is not on this list. The trailer keeps it out of frame; in the game it is half of a pair with "Sent. The assistant found nothing in it to act on." and tells the learner the choice worked.

## R4 dispositions

Sell and truth review (0 Blocker, 0 Major, 3 minor):

| Finding | Disposition |
|---|---|
| minor 1: the pointer lingers on the wrong answer while the narrator gives the right one | Taken, on CA0's ruling. List still 1.6 s (to 58.44 s), glide to reply 2 over 0.4 s (58.84 s), rest 0.7 s (to 59.54 s, hover showing during "who's asking"), glide to reply 1 over 0.3 s (59.84 s), rest 2.32 s to the click, which stays at 62.16 s. The beat table, S6, the sync paragraph, the take 3 action, window, marks, never-list and acceptance changed to match. The straight-pick alternative in question 1b is unchanged |
| minor 2: owner question 1 asks two things | Taken, on CA0's ruling. Split into 1a (narrator over the list) and 1b (the pointer on "Send it now"). Six questions, all with defaults |
| minor 3: the pointer's rest position is not fixed | Taken, on CA0's ruling. The pointer rests at x 1250, y at the centre of reply 2, so the glide is horizontal; in the 540 px windows it enters from the right edge. New mark `pointer-rest-xy`; acceptance says the path crosses no other reply |

Timing and silent-viewing review (0 Blocker, 0 Major, 5 minor):

| Finding | Disposition |
|---|---|
| minor 1: the `t09` throw limit (500 px) is looser than v27's top caption allows | Taken, on CA0's ruling. The take throws above 400 px; the reason (the caption's footprint, the likely 250 to 300 px stack) is stated |
| minor 2: the close probe paragraph is stale | Taken, on CA0's ruling. It says the probe was re-run at the 6.316 s split with 0 errors and 3 "not voiced yet" warnings, names the stills (frames 201, 261, 441 and 366), and gives the 1:1 stage 1 clearance as 52 px |
| minor 3: M17 for v1, v2 and the estimated lines | Taken as a note, on CA0's ruling. A voicing note gives the measured tails and leads and the one-beat cost of each fix; no change now, decided after voicing if a measured clip fails M17 |
| minor 4: the office cue boundary | Taken, on CA0's ruling. The boundary is checked with `silencedetect`, not a still; cue 1 ends at 2.50 s, so the 0.05 s blank between the cues is gone |
| minor 5: small items | Taken, on CA0's ruling: (a) `t08b` at 1:1 states its window, x 690 to 1230, y 90 to 630; (b) the take log lists the `t08` card's text size for the dry run (M18); (c) the 10 px sliver of Graham's face at the right edge of the 9:16 `reply` window is stated and accepted |

## R5 dispositions

Combined delta check of r6 (0 Blocker, 0 Major, 2 minor):

| Finding | Disposition |
|---|---|
| minor 1: the M17 note takes two beats from a shot with room for one | Taken. One beat from `topic` (slack 0.64 s afterwards); a second is added (118 beats, 74.526 s, inside M10), and only one addition fits. The forecast tails of v22, v23, v26 and v24 (0.33, 0.45, 0.39, 0.74 s) are listed beside v27's. Nothing changes until voicing |
| minor 2: the hover rule contradicts the pointer's start position | Taken. Never-list: "reply 2 hovered before the pointer crosses x 1220, or after it leaves for reply 1; reply 3 hovered at any time". Accept-when reads `hover2-start` and `hover2-end` from the computed style and needs the span inside 58.4 to 59.8 s. The sync paragraph says the hover starts from about 58.5 s |
