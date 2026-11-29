# ca17 trailer script r4: delta review R2 (sell/truth and timing)

Script: `docs/video/scripts/ca17_trailer_script_r4.md` (5a86187ac, 74.89 s). Measured VO: `docs/video/ca_final5_vo_manifest.md` and `ca_final5_vo_measured.json` (5a3a1c896). t01 re-take: `docs/video/takes_ca17.md` "Re-take results 28 Nov" (b2d5177ca) and the take files in `~/video-takes-local/ca17/takes/t01_nilesh_talk.*` (check.json, trimmed markers, `silencedetect` at -40/-55/-30 dB and frames extracted from the trimmed take for this review). Checklist: `docs/video/recipes/ca-trailer-rules.md` (S, T, W, M), `course-trailer.md`. Episode: `scenarios/ca17_acceptable_use_defend/scenario.json.erb`, `ink/nilesh_solanki.ink`, `public/break_escape/js/minigames/shared-desk/*`, `css/shared-desk-minigame.css`, `tools/video/remotion/scripts/lint-edit.mjs`. Reviewer: Opus 5.5, 28 Nov 2026. Read-only apart from this file.

**Totals: 1 B, 7 M, 9 m.**

The r3 findings are almost all resolved (table at the end). The new findings come from two places: (1) the rules file's S, T and W sections, which neither r3 review applied (the r3 sell review read the recipe and GUIDELINES; the r3 timing review read M1 to M18 only), and (2) the t01 re-take, whose chat closes at clip +10.15, before r4's format out-point.

## Verified true (r4 changes)

- Arithmetic: every row start/end equals the running sum; total 74.89 s. Hook 4.91, close 5.7.
- Desk: "Dispatch PC" bezel (`play.params.heading`, :967), intro "Your converter is running on the shared dispatch PC..." (:968), Customers_all has no zone (desktop icons) and `send: true`, look line quoted word for word (:1032 to :1039). "Send this one" is the model default (`shared-desk-model.js:28`). Clicking an item replaces the intro with its look line (`_renderLook`), so the intro being "texture" and then gone at 3.0 s is how the game behaves.
- Week: `select()` only sets `this.selected` and re-renders the card (`shared-desk-week-minigame.js:79`); it marks nothing. YOUR WEEK is `DEFAULT_WEEK_TEXT.stripLabel` ("Your week", `shared-desk-week-model.js:39`).
- v11, red card, v12, v13 and the blue card rest on the strings the script cites (:5, :711, :717, :725, :968). Stage order brief, play, flip, defend, debrief (:444).
- Captions: every line in the r4 caption table is at most 28 characters (v11 is exactly 28).
- Music: 69.04 = 66.314 + 2.726; drop at 131.734 lands at edit 62.69 (1.17 s before `room_end`); lift at edit 70.87 (1.68 s into the close); window 69.04 to 143.93. All as stated.
- Clearances with measured clips: v11 23.46 to 25.62 (0.50 s after Nilesh's -40 dB end at 22.96; tail 1.04); v12 26.86 to 30.676 (2.78 s before the mousedown at 33.46); v13 36.86 to 39.932 (tail 1.23). All three pass M3 and M17's 0.8 s tail.
- v13's M3 rate row (3.99 s, 0.01 s slack) no longer governs: the real take is 3.072 s at 2.28 words a second with an exact transcript, so M3's real-take clause applies. Need 0.2 + 3.072 + 0.3 = 3.57 s in 4.5 (slack 0.93); with M17's 0.8 s tail, 4.07 s (slack 0.43).
- t01 re-take sync: check.json gives raw offsets -45/-67 ms, a constant -56 ms correction, and residuals +11/-11 ms, so the take passes the 33 ms gate (see m6 on the takes doc wording).
- Words: UK English throughout; no "Break Escape", "kiosk", "cybersecurity", real case, dash in VO, or filler line of the "and that's the point" kind. No S2 trade word (audit, test, scope, exercise, red team) in VO, cards, chips or tabs.

## Findings

### B1. No "The only..." line, and the closing VO does not end on the CTA (S4, W3)

- **Location:** close (69.19 to 74.89), v10; "Owner rules in force"; "New narrator lines".
- **Problem:** S4 (owner, 27 Nov): every episode trailer carries the fixed line "The only security awareness training where you play the attacker first.", spoken once, late, from the batch clip `~/video-takes-local/ca_batch/vo/Sulafat_v2/trim/only.mp3` (4.752 s, M16). r4 has none. W3: the CTA "Learn on Hacktivity.co.uk" is on the plate and is the last words of the closing VO, exact string. v10 ends "...on Hacktivity.co.uk.", which fails the exact match. A fail on S or W is at least a Major; it is a B here because both are owner rulings for all thirteen trailers, every batch script after the rules (ca07 r10, ca15 r9, ca20 r8) carries them, and fitting them changes about 4 s of a cut with 0.11 s spare, so nothing downstream (edit, lint, render) should start before it is placed. Neither r3 review raised it.
- **Fix (option A, the batch shape, recommended):** close in two stages as ca07 r10 line 66 and ca20 r8 line 34. Stage 1: wordmark, "Acceptable use", the `only` line under the wordmark (`ca.only`, three lines: "The only security awareness" [27] / "training where you play" [23] / "the attacker first." [19]), the "Also inside" row (M1 below); `only` cue at +1.0, `onCard: "hide"`. Stage 2: plate "Learn on Hacktivity.co.uk" with `cta.mp3` (3.048 s) at +0.2. Retire v10 to the reserve. Stage 1 about 6.5 s (1.0 + 4.752 + 0.75 for the chips), stage 2 about 3.6 s (0.2 + 3.048 + 0.35): close about 10.1 s, +4.4 s. Where the time can come from (measured clips): merge `inbox_list` and `inbox_card` into one continuous t05 shot (v7 and v7b over the list, row click at about 4.4 s, v8 over the opened card, card held about 3.1 s: 7.6 s for 10.3 s, -2.7); `room` 4.0 to 3.4 (-0.6, v1b tail 1.06); `bins` 3.0 to 2.4 (-0.6, three bins at 0.8 s dwell); `red_card` 3.4 to 3.2 and `week` 4.5 to 4.3 (-0.4, tails 0.84 and 1.03, m1); format -0.04 (M6). That is -4.34 s: about 74.95 s before any T1 change (M2), so the T1 line also needs time, most simply from dropping `room` and its v1b if the owner accepts (the hook already shows the office and `room_end` shows the staff). Lint and still-probe the close as ca07 r10 did.
- **Fix (option B, owner question):** speak `only` over the red card in place of v11 ("You play the attacker first." says half of it already, and this is the moment it is true in ca17): red card 0.2 + 4.752 + 0.3 = 5.25 s (+1.85); close becomes the tagline card with `cta.mp3` as its VO at +0.2, about 5.0 s (-0.7; the tagline stays as card text, which S4 allows, so the script's "card and spoken close use the same words" rule has to be dropped for ca17). Net +1.15 s, paid by `room` -0.6, `week` -0.2, `red` stays, `bins` -0.3, format -0.04. S4 says "late" and allows the opening as the only other place, so this position needs the owner's yes; put it in the owner questions with A as the default.

### M1. No "Also inside" row (S5)

- **Location:** close card.
- **Problem:** S5: a text-only row of two or three chips on or just before the close, each at most 28 characters, each naming a topic in the scenario files, none repeating the featured lesson, never spoken. r4 has none.
- **Fix:** on close stage 1 (B1 option A) or the close card (option B): "Also inside:" then three chips, sources cited in the script. Candidates checked today: "'Log in as me'" (14; inbox "Watch my inbox?", :282 to :284), "Passwords on sticky notes" (25; Wednesday's call, :513), "What work monitors" (18; :325 and the debrief panel :738 to :739; swap it out if the inbox shot keeps "What we monitor and why", or take m9). Avoid "Pasting into chatbots" and "Work laptop abroad" (the rules table's other two): both are shown as cards in the montage. Nothing in `vo[]` refers to the row; in 9:16 one chip per line.

### M2. The topic is named, not defined (T1)

- **Location:** topic (14.61 to 18.01), v1c "This episode: acceptable use."
- **Problem:** T1 names this exact form as the failure ("'This episode: X' names a title and explains nothing") and lists acceptable use as a term of art that needs a definition of at most 12 words over footage of the thing. The rules table lists ca17's break as T1. Under it is the S11 card (a USB stick from a fair), which is the right footage.
- **Fix:** replace v1c with a voiced definition, for example **"Acceptable use: the rules for work kit and data."** (9 words; captions "Acceptable use: the rules" [25] / "for work kit and data." [22]) or the shorter "Acceptable use: the rules for using work kit." (8 words). It rests on the brief's "against the firm's own rules" (:5) and the cards (kit: USB, laptop, antivirus; data: the chatbot paste). Real Sulafat reads of 8 to 9 words run about 3.0 to 3.6 s, so the shot grows to about 3.8 to 4.2 s (+0.4 to +0.8). New voicing: needs its yes through AC0 with v1c retired to the reserve. Gate both reads in the VO table (M3) and write a reserve.

### M3. No lesson is said, and the header forbids saying one (T2, W7, S7)

- **Location:** "Owner rules in force" ("each says what is being done, never what to check"; "Spoilers are fine except answers, tells, advisory lines and tallies"); "Never on screen or spoken" (Nilesh sentence 4); room_end v9.
- **Problem:** T2: the trailer states its one lesson once, preferably in a line the episode has. ca17's lesson is in the episode three times: Nilesh's sentence 4 "If you're not sure, ask." (ink :36), `habitLine` "When you are not sure whether something is allowed, ask first rather than assume." (:748) and the send-off "When the rules really leave it open, ask first" (:753). r4 says none of them and lists sentence 4 as never heard. W7 fails on the header's "never what to check" and S7 on "except answers, tells, advisory lines": the rules file replaced those (precedence paragraph) on 27 Nov. v9 "Out in the depot, the day goes on." only describes the picture (T8's "no narrator line only names what the panel shows").
- **Fix:** rewrite the header's two sentences to S7's list (no scores, tallies, grades, debrief pages, or a full worked lure) and mark the lesson line. Cheapest placement with no runtime cost: replace v9 over `room_end` with **"Not sure it's allowed? Ask first."** (6 words; captions "Not sure it's allowed?" [22] / "Ask first." [10]; about 2.0 to 2.4 s real, slot from 64.06 to Fatima at 67.69 less 0.2 clearance = 3.43 s). It paraphrases `habitLine` (cite :748). Alternative in the episode's own voice: Nilesh's sentence 4 (clip 10.42 to 11.79), which needs a t01 re-take that keeps the chat open to at least clip 12.1 (see M6) and about +1.9 s on the format shot, so it costs more. Either way, take sentence 4 off the never-heard list if it is used.

### M4. The defend half opens on Monday's antivirus call, not on the converter (T4)

- **Location:** week (36.66 to 41.16), t09.
- **Problem:** T4: the first defend item is the trick the viewer has just watched. With the shield line gone (r3 M1, rightly), Monday's card (Ridgeline Shield "Pause protection", :467) no longer links to anything the desk shot showed. Tuesday's call is the converter itself: "A search result offers a free converter with an Install button." (:487). That is the pairing the red and blue cards set up ("You plant a free converter", then "You sit at the same desk").
- **Fix:** in t09, click Tuesday's strip tile before the hold (`select()` marks nothing, :79), cursor parked off the card and strip again, and say in the shot row that the card on screen is Tuesday's converter call (still texture for reading, but the Install button and the word "converter" are the picture). Re-check the takes doc's spoiler note for t09 (it reasons from Monday's card). Option rows stay hidden.

### M5. The attacker half sits against the rules file's stale ca17 lines (S3, S2)

- **Location:** v11, red card, tab ATTACKER, "Exceptions recorded", "Open questions".
- **Problem:** S3 says ca17 has no attacker to play and "has no first-half seat label at all". That was written before the 27 Nov episode change; the episode now has a real attacker seat (the outsider at the dispatch PC who picks and sends one file, :725 and :963 onwards), so the script is true to the episode. But a reviewer working from the rules file fails v11 and the ATTACKER tab, and the script does not record the departure, as ca15's exception is recorded in S3. Separately, S2's last check wants at least two first-half narrator lines in the imperative or first person from the attacker's side; v11 ("You play the attacker first.") is a course statement and v12 is second person with an attacker's question, so the strict count is zero.
- **Fix:** add exception 6, "S3's ca17 line predates the 27 Nov play stage; the attacker claim rests on :725 and the play params", ask CA0 to amend S3 and its check line for ca17 (as ca15's exception reads), and list it in the owner questions. For S2, either ask CA0 to rule that v12's "What can it reach?" counts as the attacker's own voice, or re-voice v12 as an imperative, "Your converter's on the dispatch PC. Find what it can reach." (11 words, about 4.1 s real, still 2.4 s clear of the mousedown). If B1 option B is taken, v11 goes and v12 carries this alone.

### M6. Format out-point is the first frame after the chat closes (t01 re-take)

- **Location:** format (18.01 to 23.26), out = clip 10.17; Exceptions 1; takes doc t01 re-take row.
- **Problem:** the re-take closes the chat at n1_start + 10.15 (`n1_end_cut` 19.314 on the trimmed take, `chat-closed` 19.403). Frames extracted from the trimmed take: the frame at 19.300 is Nilesh's portrait (mean luma 86.6); the frame at 19.333 is the room map (luma 53.1, the depot from above, player sprite visible). r4's out at clip 10.17 is take 19.333, exactly that frame. With an exclusive out the last frame is still the chat, but there is no margin: any one-frame rounding in the edit puts a flash of the room map, with the dry-run player sprite, under the cut into the red card.
- **Fix:** set format out = take 19.300, clip 10.137 (format 5.21 s, total -0.04). "cards" ends at clip 9.875 (-40 dB) or 9.92 (-55 dB) on the take, so the cut is 0.22 to 0.26 s after the words and 0.28 s before "If", and v11 still starts 0.45 s after Nilesh. Or re-take t01 with the close at clip 12.1 or later (as the 28 Nov plan allowed: "close ... or later"), which also gives sentence 4 if M3's cast route is chosen. Frame-check the last three frames of the shot either way.

### M7. The takes doc's re-take cuts contradict the script and are wrong in three places

- **Location:** `docs/video/takes_ca17.md`, "Re-take results 28 Nov", t01 row: "hook in = n1_start - 0.15, out = n1_start + 4.75; format in = n1_start + 4.90, out = n1_start + 9.85".
- **Problem:** measured on the trimmed take (n1_start 9.163): (a) hook in 9.013 puts four black chat-open frames (9.000 to 9.100, luma 0.7; first picture at 9.133) at the head of the cold open; (b) hook out 13.913 is 0.02 s after "because" at -40 dB but inside its -55 dB tail (to 14.021), against r4's 4.92 (take 14.09, the -55 dB gap's middle: 14.021 to 14.166); (c) format out 19.013 is before "cards" ends (19.038 at -40 dB, 19.088 at -55 dB), so it clips the last word. The script's figures (clip 0.01, 4.92, 4.92) are right; whoever edits from the takes doc gets the wrong ones.
- **Fix:** replace the row's "Edit cuts" with the script's numbers expressed on the take: hook 9.173 to 14.09 (4.92 s), format 14.09 to 19.30 (5.21 s, M6). Note the first picture frame (9.133) so nobody moves the in-point earlier.

## Minor

- **m1. VO table, status and budget still carry estimates.** "Not voiced (v11 to v13)", the EST rows and the M3 second-read paragraph predate 5a3a1c896. Replace with the measured rows: v11 2.160 (23.46 to 25.62, tail 1.04), v12 3.816 (26.86 to 30.676, pause 2.52 to 2.93, 2.78 to the mousedown), v13 3.072 (36.86 to 39.932, pause 1.44 to 1.83, tail 1.23), and move v11 and v13 to the "meet 0.8 s" list. Under M17 two shots can shorten: `red_card` 3.4 to 3.2 (tail 0.84) and `week` 4.5 to 4.3 (tail 1.03), 0.4 s that B1 needs.
- **m2. v12's question lands just after the answer, and the caption footprint is unchecked on the desk and week.** "What can it reach?" is spoken 29.79 to 30.68; Customers_all is clicked at 29.66, so the file's line is up 0.13 s before the question starts, and caption cue 2 sits on screen with the 16-word look line. At 0.13 s this reads as one moment, so keep the click at 3.0; set the v12 caption split at the measured pause (cue 1 to clip 2.72, i.e. 29.58; cue 2 from there) rather than an estimate. M18: the r4 caption-footprint section covers only the three cards; add the desk (the look line and Send are must-read) and the week card to the `voPos` and per-aspect stills check once t08 and t09 are measured.
- **m3. t08's frame check contradicts itself, and the button has no pressed state.** The takes doc asks to "assert no `.shd-summary` is in the DOM at the `send-up` mark". The send handler is a `click` listener (`shared-desk-minigame.js:160`) that calls `render()` synchronously, so once `page.mouse.up()` resolves the summary is already in the DOM and the assertion always fails. Assert in-page just before `mouse.up()` that no `.shd-summary` exists, then check on the extracted frames that the last frame inside the out-point shows the look panel. Also, `.shd-actions button` has `:hover` and `:focus-visible` styles but no `:active` (`shared-desk-minigame.css:70` to `:79`, `awareness-skin.css:84` to `:86`), so the 0.2 s hold looks the same as the hover. Either drop "visibly pressed" from the script and takes doc (the hover fill is the visible change), or accept the hold as harmless padding; do not add game CSS for a trailer.
- **m4. The 9:16 inset magnifier is written in zoom units the lint does not use.** Script and takes doc say "inset magnifier at 1.125 (1.6875 if the panel is under 360 px)". `lint-edit.mjs:325` checks `insets[].at[aspect].scale` as output pixels per source pixel, range 1.5 to 4. A 9:16 zoom of 1.125 is a pixel scale of 2 (540 source px across 1080 output px), and 1.6875 is 3. Typed literally, 1.125 fails the lint. Write `scale: 2` (or 3) in the scale table and the takes doc.
- **m5. Format caption cue 3 on the measured take.** The take has -40 dB pauses at clip 7.45 to 7.53 and 7.73 to 7.83, and a short dip at -35 dB around clip 9.02 to 9.09 (the end of "then the week,"); there is no pause of 0.08 s or more between "week," and "then the 'can I?' cards" at -40 dB. With the out at clip 10.137 (M6), cue 3 "then the 'can I?' cards." [24] shows about 9.06 to 10.137, 1.08 s (22 characters a second): at the edge, acceptable for a short line. Set cue 2's end at clip 9.06 by ear, not at "about 9.0".
- **m6. Takes doc A/V wording.** The t01 re-take row says "-45 / -67 (constant-offset-corrected, full frame)". Those are the raw offsets (`offsetStartMs`, `offsetEndMs`); after the -56 ms constant correction the residuals are +11 / -11 ms (`check.json`). Write the residuals, as the 26 Nov table does, so nobody re-records a passing take.
- **m7. Red card tense.** "You plant a free converter" reads as something the learner does in the play stage; in the episode it happened last week ("Last week you put a 'free PDF converter' where a search would find it", :725) and the stage is about taking a file. **"You planted a free converter"** is exactly 28 characters and true (T11).
- **m8. Recorded exceptions are not in the owner questions.** Exception 2 (bar mask against M11, which now says no mask on NPC lines), exception 4 (cuts off the beat grid, an M10 fail), M5's S3 exception and the T7 ending (Fatima's "Depot's heaving today." is not a question about the topic, against the script's older ca12 owner rule "end on a living-office moment") each need a yes from CA0 or the owner. Add one owner question that lists them. For M10, at least place the close (or the B1 stage split) on a bar of the 69.04 grid (bars every 2.726 s, beats every 0.6815 s) when the timing is redone.
- **m9. Sell option: open the converter email in the inbox.** The inbox holds "Convert any file, free, no install" from Formatmoor (:383 to :392, body 19 words, pattern level, nothing a viewer could lift and send). Opening it instead of "What we monitor and why" under v8 "What would you do with this one?" ties the inbox back to the converter (T3 one thread, T4 again), and makes v7b "Some want a rule bent." land on a real example. S7 allows a fake's body that is not a full worked lure. Owner's call: it reverses round 2's "opened inbox card" decision (owner question 7), and if taken, "What work monitors" becomes a free "Also inside" chip (M1).

## r3 findings: status in r4

| r3 finding | Status |
|---|---|
| Sell M1 shield line beside Monday's card | Resolved (shield click dropped, kept in reserve). See M4 for what the week card should now show. |
| Sell M2 desk reading time | Resolved: Customers_all line on screen 4.0 s for 16 words, recorded as exception 5. |
| Sell M3 summary frames after Send | Resolved in plan (split click, cut on the mouseup, frame check). The check as written cannot pass (m3). |
| Sell m1 week chip | Resolved (YOUR WEEK, sentence corrected). |
| Sell m2 v12 wording | Resolved ("the dispatch PC"), voiced 3.816 s. |
| Sell m3 magnifier scale | Partly: a scale is given, but in zoom units the lint rejects (m4). |
| Sell m4 inbox_list tail | Resolved (4.8 s, tail 0.51). |
| Timing M1 v1 clearance and tail | Resolved (open 5.7 s, v1 at +0.2: 0.39 s clear, tail 0.39). |
| Timing M2 cast clearances at cuts | Hook/format: recorded exception 1, cut at the -55 dB gap's middle (confirmed on the re-take: 14.021 to 14.166). Format out 10.17: correct against the words, but now on the chat-close frame (M6). room_end 5.33: resolved. |
| Timing M3 v11 gate | Resolved (red card 3.4 s; measured 2.160 s, tail 1.04). |
| Timing M4 inbox_list tail | Resolved. |
| Timing M5 desk plan and reading | Resolved (shield dropped, re-marked). |
| Timing M6 week text | Resolved (texture, stated in the script and takes doc). |
| Timing M7 format caption cue 2 | Resolved (three cues); cue 3 is about 1.08 s on the measured take (m5). |
| Timing M8 caption lengths | Resolved (all at most 28). |
| Timing M9 music | Resolved (Gently Decaying from 69.04; checked). Needs redoing after B1. |
| Timing m1 beat grid | Recorded as exception 4, not resolved; owner sign-off needed (m8). |
| Timing m2 M17 tails | Resolved (accepted-tails list). |
| Timing m3 close text reveal | Handled (reveal at 0.1 with probe and fallback); superseded by B1. |
| Timing m4 flip into the blue card | Resolved (noted, lint to confirm). |
| Timing m5 1:1 close X | Resolved (patch). |
| Timing m6 scale table | Resolved (per-shot table). |
| Timing m7 M18 on cards | Resolved for the three cards; desk and week not covered (m2). |
| Timing m8 M11 mask | Recorded as exception 2; not yet put to the owner (m8). |

## Rubric (trailer-observable, r4 as written)

F1 2 (Nilesh's calm rule line; it hints at the topic, T6 holds). F4 2 (Fatima and Chidi at the machine). O1 2 (converter, shared PC, the file on the desktop, Send; landing implied by the press). O2 2 (Customers_all's line gives the attacker's reasoning: "It's on the desktop, so it opens for anyone signed in here"). O4 3. A1 3 (every claim checked; m7 is wording). A2 2 (no lesson said, M3; 3 with it). P1 1 ("see what held" is said, not shown). 17 of 24; 18 with M3, and the S4/T1/T4 fixes make the sell clearer without moving these scores much.

## Commit

Only this file.
