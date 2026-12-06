# ca17 trailer script r5: delta review R3 (sell/truth and timing)

Script: `docs/video/scripts/ca17_trailer_script_r5.md` (059879890, 74.95 s), diff from r4 (5a86187ac) including `docs/video/takes_ca17.md`. Measured VO: `docs/video/ca_final5_vo_manifest.md` "ca17 script r5 additions" (ed034683c); durations and pauses re-checked today with `ffprobe` and `silencedetect` on `~/video-takes-local/ca17/vo/Sulafat_v2/trim/` and the batch `only.mp3` / `cta.mp3`. Nilesh's welcome clip `tts_cache/ca17_acceptable_use_defend/bc83cd940ac6d53ec6a7427ea37019bb.mp3` re-measured at -40, -35 and -30 dB, with an energy-envelope syllable count. Checklist: `docs/video/recipes/ca-trailer-rules.md` (S, T, W, M), `course-trailer.md`. Episode: `scenarios/ca17_acceptable_use_defend/scenario.json.erb`, `public/break_escape/js/minigames/shared-desk/shared-desk-week-minigame.js`, `inbox-triage/triage-messages.js`, `remotion/src/timeline.js`. Prior review: `tmp/handover/ca0/ca17_trailer_r4_review_R2.md`. Reviewer: Opus 5.5, 28 Nov 2026. Read-only apart from this file.

CA0 rulings taken as settled and not re-reviewed: Option A two-stage close; the three chips; v11 + v12 meet S2; the bar mask, beat-grid and T7 exceptions; tails under 0.8 s on v1, v6, v6b, only, cta and v7b.

**Totals: 0 B, 3 M, 6 m.** Nothing blocks capture. One t09 framing decision (M2) should be made before the edit; it needs no change to the take beyond the boxes already logged.

## Verified true (r5 changes)

- **Arithmetic.** Rows sum to 74.95 s (2248.5 frames; the timeline's rounding gives 2249 frames, 74.967 s, still under 75). Hook 4.91 s. Close 6.30 + 3.60 = 9.90 s, split at 71.35.
- **Measured clips.** v1c 3.792 s (pause 1.20 to 1.60), v9 2.520 s (pause 1.19 to 1.54), v11 2.160, v12 3.816 (pause 2.52 to 2.93), v13 3.072 (pause 1.44 to 1.83), only 4.752, cta 3.048: all match the manifest.
- **Slots with measured lengths.** v1c 14.01 to 17.80, 0.72 s clear of Nilesh's sentence 3 (18.52); 0.61 s to the cut (see M3). v11 23.82 to 25.98 (0.46 s after Nilesh's -40 dB end at 23.365; tail 0.84). v12 27.02 to 30.84, split at clip 2.72 = 29.74, click at 29.82, question from 29.95; 2.78 s clear of the mousedown at 33.62. v2 34.02 to 35.84 (tail 0.98). v13 37.02 to 40.09 (tail 0.83). v4 tail 0.82, v6 0.61, v6b 0.47 (accepted). v7 52.42 to 54.29; v7b 54.54 to 56.51; row click at 56.62; v8 56.82 to 58.48 (0.31 after v7b, tail 1.24). v9 59.92 to 62.44, 1.11 s to Fatima (63.55); M17 met. only 66.05 to 70.80 (1.30 s after Fatima's end, 0.55 to the split); cta 71.55 to 74.60 (tail 0.35). No narrator over a cast line; none over the Send press.
- **Close.** `ca.timing` given (text 0.8, tag 1.0), `stages.split` 6.3, wordmark and 1:1 `mark_y` 0.14 as M13; `only` text up at 0.8 before its voice at 1.0; both close cues `onCard: "hide"`. Exactly one "The only..." line, fixed wording (S4). The plate and the last spoken words are "Learn on Hacktivity.co.uk" (W3). Chip counts 14, 25, 18; `only` lines 27, 23, 19.
- **Music.** Start 74.492 = 66.314 + 3 x 2.726 (bar 27). Drop 131.737 - 74.492 = 57.245 in the edit (under the opened Formatmoor card, 2.48 s before `room_end`); lift 139.915 - 74.492 = 65.423 (0.37 s into the close); window to 149.442 of 187.2 s; fade 72.45 to 74.95. Bars in the edit fall at k x 2.726, so the split sits 0.474 s after the bar at 70.876 (exception 4, accepted).
- **New text against the episode.** v1c rests on the brief's framing and the cards; 9 words, one stop, transcript exact (T1 passes on word count and footage: the S11 USB card). v9 paraphrases `habitLine` (:748) and the send-off (:753), and the script marks it as the lesson (T2, W7). The header now lists only S7's off-screen items. Red card "You planted a free converter" (28) is in the episode's own past tense (:725). Chip sources check: "Watch my inbox?" :282 and its body :284; Wednesday's prompt :513; "What we monitor and why" :325; debrief heading :738. `e17_free_tool` is Formatmoor, "Convert any file, free, no install", 15:30 (:384 to :392); the body is a pitch with a `.example` link, pattern level (S7 passes). S3's 28 Nov update covers ca17's ATTACKER tab. Bins sweep order Allowed, Not allowed, Ask first ends on "Ask first" over S03, whose answer is `ask` (:814), so the sweep does not imply a wrong answer. Montage answers: S01 allowed, S09 not_allowed, S12 ask (:800, :860, :881).
- **t05 open items.** (a) Row position: `buildTriageMessages` keeps authored order (`triage-messages.js:271`) and `mail-reader.js` does not sort, so the list runs Roomcall 09:40, Quick favour 10:15, Watch my inbox? 11:05, What we monitor 08:30, Reminder 14:20, Formatmoor 15:30: **Formatmoor is row 6 of 6, the last row.** (b) Row 1 "Join Tuesday's review, install R…" is the subject of a rule-breaking item with no verdict, score or tell beyond the subject; S7 allows it. It is not a spoiler and it suits the thread (another install). Neither blocks capture.
- **T5.** One pick (Customers_all, then Send). The send is its own consequence (the file goes; the summary is a tally and stays off), so the pick is not split from its outcome.

## Findings

### M1. The format captions are timed to the wrong pauses (cue 2 and cue 3)

- **Location:** shot table, format row; "Format cues" paragraph; "Cast cut points" list.
- **Problem:** the script contradicts itself, and both versions are off. The cut-point list says "First the dispatch desk, as an outsider," runs 5.03 to 8.42, gap 8.42 to 8.75, then "then the week, then the 'can I?' cards." 8.75 to 9.87. The cue paragraph says there is no pause between "week," and "then the 'can I?' cards" and starts cue 3 at 9.06. By the list's own figures that leaves "then the week," 0.31 s (8.75 to 9.06), which no speaker manages. Re-measured today (-40/-35/-30 dB): pauses at 5.27 to 5.37, **7.45 to 7.83** (a 0.38 s pause with a short blip at 7.53 to 7.72), **8.42 to 8.75** (0.33 s, the longest inside the sentence) and a dip at 9.02 to 9.08. Syllable rates make sense only one way: "First the dispatch desk, as an outsider," 5.03 to 7.45 (10 syllables, 4.1 a second), "then the week," 7.83 to 8.42 (3, 5.1 a second), "then the 'can I?' cards." 8.75 to 9.87 (5, 4.5 a second; the 9.02 dip sits before the quoted "can I?"). The other reading needs 8 syllables in 1.12 s (7 a second) against Nilesh's 3.7 a second elsewhere. As written, cue 2 ("as an outsider, / then the week,") comes up at about 7.5, after "as an outsider" has been said, and cue 3 comes up 0.3 s into its own words. A muted viewer reads the wrong words against the mouth for most of the shot (M12, and the hook/format burned captions are exception 2's whole justification).
- **Fix:** put every boundary on a measured pause: cue 1 **"First the dispatch desk, [24] / as an outsider," [15]** clip 5.03 to 7.64 (the middle of 7.45 to 7.83); cue 2 **"then the week," [14]** 7.64 to 8.58 (the middle of 8.42 to 8.75); cue 3 **"then the 'can I?' cards." [24]** 8.58 to 10.137 (1.56 s, 15 characters a second, so the "at the edge" note goes). In film time (format in at clip 4.92 = 18.41): 18.52 to 21.13, 21.13 to 22.07, 22.07 to 23.62. Rewrite the cut-point list with these spans. Confirm the two word boundaries by ear on the take before the edit; the timing above is from the energy envelope, not a transcript.

### M2. The week card has no Install button in the picture, and as framed the converter link does not reach a muted viewer (T4, T11)

- **Location:** shot table, week row ("the Install button and the word 'converter' are the picture"); takes doc t09 row; R2 M4.
- **Problem:** `renderCall()` (`shared-desk-week-minigame.js:115` to `:132`) draws the day, the prompt and the option buttons, nothing else. The only Install control is the option "Install the free converter" (:492), which t09 hides with `.shd-options`. "A search result offers a free converter with an Install button" is a sentence inside a 39-word prompt (:487). So the shot row claims a picture that will not be on screen, and the script also tells the edit to keep the intro and card as texture and never "frame the card alone at a size that invites reading". With both in force, the only trace of the converter in 4.1 s is one word in a paragraph nobody is meant to read, and T4's tie from the red card to the defend half is said by nothing a muted viewer sees (v13's caption is about five calls). Unhiding the options is not the answer: they are choice buttons and v13 plays over the whole shot (header rule and M9: no narration over verdict buttons).
- **Fix:** keep the options hidden and make the prompt the thing on screen. Either frame the call card at the size where `.shd-line` is at least about 32 output px (M18), with Tuesday's selected tile in frame and the intro paragraph cropped or left soft at the edge, or add a take-frame inset (M15) of the prompt's second sentence, labelled TUESDAY, at `scale` 2 or 3. Strike "the Install button ... are the picture" from the shot row and the takes doc; say instead "Tuesday's card, the line 'A search result offers a free converter with an Install button.' readable". With 11 words of real text and v13 at 2.28 words a second, 4.1 s is enough. t09 already logs the `.shd-callcard` box; add `.shd-line` so the edit can size it. No re-take is needed if t09 is captured as specified.

### M3. v1c's measured tail is 0.61 s, below M17's 0.8 s, and v1c is not on the accepted list

- **Location:** narrator fit table, v1c row ("ceiling 4.1", tail "0.80 (0.30 at the ceiling)"); "Accepted tails under 0.8 s".
- **Problem:** the topic shot is 4.6 s; 0.2 lead + 3.792 leaves 0.608 s to the cut at 18.41. The manifest's "tail 0.31" is slack against the 4.1 s ceiling, not the tail. M3's 0.3 s gate passes, but M17 asks for 0.8 s, and CA0's accepted list (v1, v6, v6b, only, cta, v7b) does not include v1c. A fail on an M rule blocks the render.
- **Fix (recommended):** topic 4.60 to 4.80 and bins 2.30 to 2.10 (0.7 s a bin, inside the script's own lever to 1.80). Tail 0.81; total unchanged at 74.95. Everything from format to bins moves +0.2 s (format 18.61 to 23.82, red_card 23.82 to 27.02, desk 27.02 to 34.02, blue_card 34.02 to 37.02, week 37.02 to 41.12, bins 41.12 to 43.22), so v11, v12, the mousedown, v2 and v13 move +0.2 with their shots; nothing after 43.22, including the music drop and lift, changes. Update t04's sweep (about 0.7 s a bin, 2.1 s) and the S11 hold (at least 4.8 s). **Or** add v1c (0.61) to the accepted-tails list through CA0; the shot carries a card that reads in that time, so this is also defensible.

## Minor

- **m1. Status, VO table and clearances still carry the v1c and v9 estimates.** Line 3 ("still to voice"), the "(EST, new)" rows, "The two new lines" and the clearance paragraph predate ed034683c. Replace with: v1c 3.792 s, 14.01 to 17.80, pause 1.20 to 1.60, 0.72 s clear of Nilesh, tail 0.61 (or 0.81 after M3); v9 2.520 s, 59.92 to 62.44, pause 1.19 to 1.54, 1.11 s to Fatima. Note the transcripts heard the colon as a comma (v1c) and the question mark as a comma in one pass (v9); the captions keep the written punctuation, which M3 allows since the words match. Move v9 to the "meet 0.8 s" list as measured.
- **m2. "One continuous shot" has to be two edit-list shots for the 9:16 and 1:1 crop change.** `framingAt()` (`timeline.js:68`) gives one framing per shot per aspect; the only change inside a shot is `pushin`, which M1 forbids on gameplay. So write the inbox as `inbox_list` (4.4 s) and `inbox_card` (3.1 s) cut from one take with contiguous source in/out, a `cut` join, the same 16:9 framing on both (the join is invisible there), and the 9:16/1:1 framings switched on the second. Put the join on the first frame that shows the Formatmoor body in the card pane (`card-open`), not the mousedown frame, so no frame of the empty pane shows at 1.125; frame-check the two frames either side. v8's cue (click + 0.2) stays where it is.
- **m3. Formatmoor details.** Row position is now known (row 6, the last; see Verified), so the shot clock should give the cursor's travel from its park spot to the bottom row (about 0.4 s before the click at 4.4). The subject is 34 characters and will likely truncate in the list as row 1's does ("Convert any file, free, no insta…"); the list text in the shot row should not quote it in full. The body is 14 words and a link, not 19 words (truth check and R2 m9 both say 19).
- **m4. Takes doc t09 row is half updated.** "Keep in: the intro line, Monday's call card (day and prompt)" and "read in 4.5 s" still stand next to the new Tuesday sentence. Change to Tuesday's card and 4.1 s, and carry the M2 framing note.
- **m5. The opened Formatmoor card is not in the M18 still check.** v8's two-line caption sits over the card for 1.66 s of its 3.1 s, and the body is the must-read text. Add the inbox card to the "Caption footprint" list (one still per aspect after the click), with `voPos: "top"` if the body sits in the lowest 26%.
- **m6. No thread sentence (T3).** The rules' script layout asks for the thread in one sentence at the top and each shot row saying how it serves it. Add, for example: "You plant a free converter as an outsider, then sit at that desk and meet the same free-converter offer from the inside: when you're not sure it's allowed, ask first." The converter now runs through red card, desk, week (M2), bins (S03 free PDF editor) and inbox (Formatmoor), so the per-shot notes are short.

## R2 findings: status in r5

| R2 finding | Status |
|---|---|
| B1 no "The only..." line, CTA not last words | Resolved: Option A close, `only` and `cta` batch clips, plate and last words exact. |
| M1 no "Also inside" row | Resolved: three chips, sources cited and checked; nothing in `vo[]` refers to them. |
| M2 topic named, not defined (T1) | Resolved: v1c definition, 9 words, over the S11 card, voiced 3.792 s. Its tail opens M3. |
| M3 no lesson said; header forbade it | Resolved: header rewritten to S7; v9 "Not sure it's allowed? Ask first." marked as the lesson, voiced 2.520 s. |
| M4 defend half opens on Monday, not the converter (T4) | Partly: Tuesday's tile selected, but the "Install button" picture does not exist and the card is framed as texture (M2). |
| M5 S3/S2 against the attacker half | Resolved: S3 updated 28 Nov; exception 7; CA0 ruled v11 + v12 meet S2. |
| M6 format out on the chat-close frame | Resolved: out clip 10.137 (take 19.30, the last chat frame); three-frame check noted. |
| M7 takes doc re-take cuts wrong | Resolved: the re-take row now gives hook 9.173 to 14.09 and format 14.09 to 19.30, and notes the first picture frame. |
| m1 VO table estimates | Resolved for v11 to v13; the same problem now on v1c and v9 (m1). |
| m2 v12 split and desk/week footprint | Resolved: split at clip 2.72 (29.74); desk and week added to the M18 stills. |
| m3 t08 frame check and pressed state | Resolved: in-page check before `mouse.up()`, frame check after; "visibly pressed" dropped in both docs. |
| m4 inset magnifier units | Resolved: `scale: 2` / `scale: 3` in the script and takes doc. |
| m5 format cue 3 timing | Not resolved: the figures are carried forward and rest on the wrong word boundaries (M1). |
| m6 takes doc A/V wording | Resolved: residuals +11 / -11 ms written, raw offsets in brackets. |
| m7 red card tense | Resolved: "You planted a free converter" (28). |
| m8 exceptions not in owner questions | Resolved: owner question 7; CA0 has accepted exceptions 2, 4 and 6. |
| m9 open the Formatmoor email | Taken: the inbox opens `e17_free_tool`; "What work monitors" moved to the chips. |

## Capture

Nothing blocks capture. t04/t04b: hold S11 at least 4.8 s and sweep at about 0.7 s a bin if M3's recommended fix is taken (capturing to the longer hold costs nothing either way). t05: as specified, with the cursor travelling to row 6. t08: unchanged. t09: as specified; log the `.shd-line` box too (M2). M1, m1, m2, m5 and m6 are script and edit changes only.

## Rubric (trailer-observable, r5 as written)

F1 2, F4 2, O1 2, O2 2, O4 3, A1 3, A2 3 (lesson said once, pattern level), P1 1. 18 of 24. M2's fix would strengthen the attack-to-defence tie a muted viewer sees without moving a score.

## Commit

Only this file.
