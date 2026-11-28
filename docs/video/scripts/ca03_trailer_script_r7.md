# ca03 trailer script, round 7 (Help desk resets): the open-book call

Status: script r7, 28 Nov 2026, FINAL. Narrator lines voiced and measured (v14, v15, v16a, v16b, v16r and the reserves v14r, v15r); not captured, not rendered. Length **74.98 s** (hook 4.10 s, then 104 whole beats; 0.02 s in hand). It supersedes `ca03_trailer_script_r6.md`.

Scenario files: `scenarios/ca03_helpdesk_reset/scenario.json.erb` ("scn"), `ink/leila_servicedesk.ink` ("leila"), `ink/darren_price.ink` ("darren"), `scenarios/_office_kit/ink/anjali_rao_ambient.ink`. Cast clips are from `tts_cache/ca03_helpdesk_reset/`; narrator clips from `~/video-takes-local/ca03/vo/Sulafat_v2/trim/` and the batch clips `~/video-takes-local/ca_batch/vo/Sulafat_v2/trim/`. Call-UI facts come from two dry probes of 28 Nov (`tools/video/takes/ca03/probe_call.mjs`, `probe_anjali.mjs`, marks and frames kept). Anything a probe did not cover is marked "confirm in dry run".

## Owner rules in force

The trailer stands alone as a sell for the training, narrator VO about the course throughout. Open on a strong in-game line cut to the 5.0 s cold-open limit; open card with v1. Define the topic in plain words over footage of it (T1). Chapter cards are title only, and the narrator speaks across them. The first half is told in the attacker's terms (S2). No narrator over a cast line (0.2 s clear) and none while verdict buttons are on screen. The game's own subtitle is the caption on a cast line where it prints exactly the heard words; where it prints more, it is masked or cropped and the heard words are burned (CA0 rulings, below). One lesson, said once (T2). End on a living-office moment. Close: the fixed "The only..." line and an "Also inside" row, then "Learn on Hacktivity.co.uk" (S4, S5, W3). CA spoilers are fine except scores, tallies, verdicts and the debrief. The narration never says "kiosk". No "Break Escape" on screen, no real case named, UK English, "Cyber Security" two words. Whole-number output scales only (9:16 at 0.5625, 1.125 or 1.6875). VO gates use measured Sulafat reads (plain lines about 0.41 s a word, lines with a colon about 0.57); the new lines are gated on the clip length each slot allows, with a reserve for each (M4).

## CA0 rulings used

- **Hook and beat grid.** Hook in 3.10, out 7.20 (4.10 s); the beat grid starts at the hook's end, nothing folded into `open`; every cut after the hook is on the grid (table below).
- **Hold takes the spare beat** (5 beats). Greeting and v9 dropped; Gordon's ring-back answer out; the close keeps its lift; lands opens on "YOU: Can you reset my password now?".
- **Bar masks** (as accepted for ca08 and ca17): Anjali's buttons are hidden at source by take CSS; in 16:9 only her bar line 2 is masked and line 1 stays as the caption (it is 30 px at scale 1, accepted); her 9:16 shot crops the bar and her 1:1 shot masks the whole bar, both with the caption burned. The hook's whole bar and its Skip button masked in all three aspects with sentence 1 burned.
- **T7 exception** (exception 4): accepted. v16a and v16b on the lesson card answer the film's question one shot before Anjali's statement.
- **Owner questions 1 and 2** (ring-back answer out; T7 exception): ruled, shown as such under Owner questions.
- **t02b dropped**: the call and research shots crop the 1920 t02 take in both narrow aspects.
- **t04 re-take required**: card 2 held at least 7.0 s, no sweep.
- **Fallback named**: if the hook trim is later refused, office goes to 7 beats on the old grid (see Fallback).

## The thread, in one sentence

A stranger rings IT as you, looks up every answer while the desk waits, dodges the callback and gets a new password, so facts anyone can find online prove nothing and you ring the number on file.

## Shape

Niamh's line about odd reset calls. The title. The topic line over the stranger's call card. Red card: now you're the stranger. The call is the episode's own image (T9): you ring as the locked-out manager, Leila asks for the staff reference, you say "One second...", she waits, you find it on a public events page, the desk says it matches, she offers to ring back, you dodge with the conference you just read about, and she reads the new password out. The flip into the blue card: you take Leila's seat. Two callers claim to be Gordon; the lesson is said over the second card's facts, the staff reference among them. Anjali, in the room and then in chat, as the office goes on. The close.

The hook and the end line are a deliberate bookend: two colleagues, one at each end, noticing the same run of reset calls.

Seats: `full` for hook, open, topic, office and the close; `attack` (tab ATTACKER) from red_card to lands; the flip join runs from lands into blue_card; `defend` (tab DEFENDER) from blue_card to lesson.

Chips are the edit's own labels, not game text: OFFICE (hook, office), SERVICE DESK (topic, list, lesson), THE CALL (hold, accept, dodge, lands), LOOKING IT UP (research).

## Shot table

Take status: **NEW** = new take; **CHANGED** = existing take script with a new entry state or actions; **VALID** = usable as recorded. A beat is 0.6815 s. `music.start` 104.4665 and `beat.offset` 0.011: the grid starts at the hook's end (4.10 s) and every cut after it is 4.10 + n x 0.6815. VS = the cast clip's audio start. In the edit, VS is the clip's audible onset in the take's own audio (silencedetect at -30 dB near the mark); the `voice_start` mark only finds it. Every Leila clip starts 1.0 to 1.2 s after the click that triggers it, and the subtitle bar shows "YOU: <pick>" for about 1 s first, then her line.

**Cast cut points are anchored on the line each shot carries** (voice-start mark), not on clicks: the out-point is fixed against the voice mark and the in-point is worked back from it by the shot's length. Where the take's click-to-voice latency differs from 1.1 s, the click moves in the shot and the lead or menu dwell absorbs it (the hold is the exception: its in-point follows the click or `pages_open`, see the hold bullet). Per-shot tolerances are in "Cast cut anchors".

| Time (s) | Beats | Shot | On screen | Narrator (VO) | Game voice |
|---|---|---|---|---|---|
| 0.00–4.10 | (hook) | **hook**: t01_niamh_hook (VALID), in 3.10, out 7.20 · OFFICE · Niamh's person-chat portrait; the whole bar and the "Skip (SPACE)" button masked in all three aspects from frame 1, sentence 1 burned as the caption: "Helpdesk's had a run of odd" [27] / "reset calls lately." [19] (shot 0.15 to 4.05). 9:16: window x1090–1630, y0–960 at 1.125 on her portrait; the bar strip (y895–960) is under the mask. 1:1: window x820–1900, y0–1080 at 1 (her whole figure, x1090–1645, inside); the mask fill is sampled from x0–340 of the band (24,25,26), checked on one still over her jacket | — | Niamh: "Helpdesk's had a run of odd reset calls lately." (sentence 1; first word at take 3.286, speech ends 7.123, next word 7.303) |
| 4.10–10.23 | 9 | **open**: title card "Help desk resets" / "Quayholt Insurance" | **v1** "Hacktivity Cyber Aware: Security awareness training you can play." (cue 4.30) | — |
| 10.23–15.69 | 8 | **topic**: t04_service_queue (CHANGED), first Gordon card held · SERVICE DESK · 16:9 at scale 3, window x811–1451, y165–525: the "Incoming call" label, the caller line "Gordon McLeish, Claims (calling from a mobile)" and the four claims, which are the stranger's claims that v14 describes; the tabs (y60–95), the tally chip (x up to 778) and the verdict buttons (card 1's start at y618) are out of frame. No topic or lesson window in any aspect shows a button row | **v14** "A stranger rings IT as you to reset your password." (cue 10.43) | — |
| 15.69–19.09 | 5 | **red_card**: attack chapter card, title only: "Now you're the stranger" [23], tab ATTACKER | **v5** "Ring the desk as the locked-out manager." (cue 15.89) | — |
| 19.09–22.50 | 5 | **hold**: t02_call (NEW) · THE CALL · the 400 px call phone at scale 2. In = the earlier of (click − 0.75) and (`pages_open` − 3.41 − 1 frame), out = in + 3.41 (`pages_open` is about VS + 1.53, the clip length). The bar shows Leila's question "And your staff reference?" from frame 1 with the menu already up (it appeared about 0.3 s before the shot opens); the cursor clicks "One second..." at shot 0.75 to 0.91 at the expected gap (up to 1.15 at the pass limits); the bar goes to "YOU: One second..." then "No rush, I'll wait." | — | Leila: "No rush, I'll wait." (`2c5b35eb`, speech 0.00–1.16 from VS; VS at shot 1.65 to 2.05 (1.91 to 1.95 at gap 1.53, L 1.0 to 1.2); speech ends 21.90 to 22.30 (22.10 to 22.20 at gap 1.53)) |
| 22.50–25.91 | 5 | **research**: t02_call · LOOKING IT UP · the research window opens on "Our people" over the dimmed room with "And your staff reference?" pinned across the top. The cursor clicks the "Events" link at about shot 0.8, the Events page shows two speaker lines (Gordon's "(Quayholt, staff ref QH-20719)" and Alasdair Imrie's QH-31204), the cursor rests on Gordon's line from about 2.0 and clicks it at shot 3.35; out = click + 0.06 (the window closes 0.09 s after the click) | **v15** "Look it up while she holds." (cue 22.70) | — |
| 25.91–30.00 | 6 | **accept**: t02_call · THE CALL · out = accept VS + 2.74 (0.13 s after "record."), in = out − 4.09 (the menu is back about 1.4 s after the window closes; that wait is cut by this join). The menu line "2. My staff reference is QH-20719." is clicked at shot 1.35 minus the latency (0.15 to 0.35 s at 1.0 to 1.2 s); the bar shows "YOU: My staff reference is QH-20719." then Leila's answer | — | Leila: "Got it, that reference matches our record." (`294c2ff6`, clip 2.976, speech 0.12–2.61 from VS; VS at about shot 1.35) |
| 30.00–39.54 | 14 | **dodge**: t02_call · THE CALL · out = reply VS + 1.86 (the pause after "of course."), in = out − 9.54 (the 1.46 s gap after her acceptance is cut by this join). Her offer; the menu comes about 1.0 s after her line ends with the three real choices: "1. I'd just rather not.", "2. I'm about to go on stage at the conference, I can't take a call." (wraps to two lines), and the third, "Thanks, I'll ring back later.", clipped behind the "more choices" cue. The cursor rests on the conference reply from 0.15 s after the menu appears and clicks it 1.9 s after the menu appears; the bar shows the pick, then her reply | — | Leila: "Last thing, I'll ring you back on your desk line to check it's you." (`6cd79bcd`, speech 0.12–3.11) then "Oh, the conference, of course." (`80d95430`, clip 0.00–1.70, cut at 1.86; "We'll do it now, then." is read in the bar, not heard) |
| 39.54–48.40 | 13 | **lands**: t02_call · THE CALL · in = payoff VS − 0.80, out = VS + 8.06 (0.21 s after "forty-one," ends at VS + 7.845, 0.34 s before "and"). The click on "1. Can you reset my password now?" falls 0.25 s before the shot opens, so the bar already shows "YOU: Can you reset my password now?" in frame 1; the bar then prints the whole payoff line. The call-debrief panel opens the instant the payoff ends and is never in frame | — | Leila: "All done, I've reset it. Your temporary password is harbour, seven, delta, forty-one," (`4f1138ef`; the password is fictional, CA0 ruling; the rest of her line is read, not heard) |
| 48.40–51.12 | 4 | **blue_card**: flip join from lands (12 to 16 frames, flip done by 0.53), then the defend chapter card, title only: "You take Leila's seat" [21], tab DEFENDER; title on screen 2.2 s | **v11a** "Two callers claim to be Gordon." (cue 48.60) | — |
| 51.12–53.17 | 3 | **list**: t04_service_queue (CHANGED), the list hold · SERVICE DESK · four rows at the top, the first row focused, the pane below empty; "0 of 4 sorted" and "Phish stopped for the team: 0" (x512–778, y130–158) cropped, the window x480–1440, y165–705, starting below y160; nothing opened | **v11b** "Is either real?" (cue 51.32) | — |
| 53.17–59.30 | 9 | **lesson**: t04_service_queue (CHANGED), the second Gordon card held · SERVICE DESK · 16:9 at scale 3 on card 2's claims box, window x811–1451, y258–618: Name Gordon McLeish, Team Claims, Manager Ngozi Okonkwo, Staff reference QH-20719, all at 48 output px (the staff reference row is the largest thing on screen; no inset). Verdict buttons (card 2's start at y643), transcript and counts out of frame, nothing pressed; cut from card 2 + 0.5 s after it settles | **v16a** "One is. Anyone could find these online." (cue 53.37) then **v16b** "Ring the number on file." (0.25 s after v16a) | — |
| 59.30–64.75 | 8 | **office**: t06_anjali_endline (NEW) · OFFICE · Anjali in the room in the world view (player stepping up, Darren muted and bubble-less as in t05), then the chat opens and her line plays. Out = speech onset + 3.29, in = out − 5.452; the world-view lead is what is left (1.62 s at 0.54 bar-to-onset), and the bar is up at shot 1.62. The take CSS hides the Skip button and the choice button, so no button shows in any aspect. 16:9: bar line 1 left as the caption, line 2 masked from the bar's first frame. 9:16 (window x1065–1605, y0–960 on her whole figure): bar cropped and "We've had a few callers" [23] / "pushing for password" [20] / "resets this week." [17] burned. 1:1 (window x800–1880, y0–1080 on her whole figure): the whole bar masked and the same three-line caption burned | — | Anjali: "We've had a few callers pushing for password resets this week." (`3c70d445`, the `ca03_helpdesk_reset/` render, clip 5.136, speech 0.29–3.32; cut inside the 0.57 s gap, at clip 3.58, past the 0.03 s blip at 3.42–3.45; "Worth a second look." is never heard) |
| 64.75–70.89 | 9 | **also**: `ca-close` stage 1: wordmark HACKTIVITY / CYBER AWARE, "Help desk resets", the three `only` lines, "Also inside:" and three chips | **only** (batch clip), cue +1.0 (65.75), `onCard: "hide"` | — |
| 70.89–74.98 | 6 | **close**: `ca-close` stage 2: plate "Learn on Hacktivity.co.uk" | **cta** (batch clip), cue +0.2 (71.09), `onCard: "hide"` | — |

Total **74.98 s** = 4.10 + 104 beats x 0.6815 (70.88). Cumulative cuts: 4.10, 10.23, 15.69, 19.09, 22.50, 25.91, 30.00, 39.54, 48.40, 51.12, 53.17, 59.30, 64.75, 70.89, 74.98. Every cut after the hook is on the grid. Hook 4.10 s (limit 5.0). The call runs 19.09 to 48.40 (29.3 s with the red card behind it): hold 3.41, research 3.41, accept 4.09, dodge 9.54, lands 8.86. Research footage is 3.41 s (T9 guide 6 s). **No lever is left**: every shot is at its floor, so a voiced line over its gate goes to its reserve (M4), never to a longer shot.

### The hook trim

Hook in 3.10 (was 2.99): the frame at 2.99 is already fully up (mean luma 105, the same as at 3.15); Niamh's first word starts at take 3.286, so the lead is 0.19 s and her speech ends at film 4.02. With no fold into `open`, the grid starts at 4.10. `beat.offset` 0.011 and `music.start` 104.4665 (= 104.988 − 0.5215): the post-hold cuts move later by 0.5215 against the old grid, so every music event keeps its place against them. Check: 104.4665 + 0.011 = 104.4775, the old beat phase (105.159) minus one beat.

### Fallback (named, not used)

If the hook is not to be touched (in 2.99, out 7.20, 4.21 s with 0.05 s folded into `open`), `music.start` 104.988 and `beat.offset` 0.171 as before, hold stays 5 beats and **office drops to 7 beats** with a 0.94 s world-view lead (shot = 0.94 + 0.54 bar-to-onset + 3.29 = 4.77 s of 4.77 s). Total 74.45 s. Cuts: 4.21, 10.39, 15.85, 19.25, 22.66, 26.07, 30.16, 39.70, 48.56, 51.28, 53.33, 59.46, 64.23, 70.37, 74.45. It halves the room footage, so the hook trim is preferred.

### Gordon's ring-back answer (`8d332559`): left out (ruled)

Cached in both folders, 7.608 s; speech 0.00–0.93 "Gordon McLeish.", 1.74–4.35 "No, I haven't rung the service desk, I'm at the conference.", 5.39–7.23 the rest. The usable part is 2.6 s of speech, about 5 beats with a lead and a bar, and it needs a defend take that presses Ring back (a verdict on screen). It does not fit the 75 s; ruled out.

## Cast cut anchors (tolerances)

Probe latency, click to Leila's voice: 1.0 to 1.2 s (1.09 to 1.11 on "One second...", 1.09 on the staff answer, 1.00 on the dodge, 1.05 on the reset). The in-points assume 1.1 (the hold's follow the click and `pages_open` instead). Dry run measures each.

- **hold.** `pages_open` (PO) is the first frame with the research window on screen. The take marks it from the DOM, polled on `requestAnimationFrame`: `.osint-browser-container .ob-root` attached with `offsetParent` set, and an `h3.ob-page-title` inside it reading "Our people" (the window reopens on the last page visited, `state.at`, and both earlier look-ups are on that page, scn `:771–:790`). The pinned question is `.ob-answer[data-answer-blank="staffId"]`. No sleep before the mark. The edit confirms the frame on the take video. The engine opens the window when the hold clip ends (`_startLookup` after `PhoneCallVoice.speak()`), so the gap from VS to PO is the clip length, about 1.53 s; if the clip's `ended` event is lost, the grace timer opens it at about 3.03 s. **In = the earlier of (click − 0.75) and (PO − 3.41 − 1 frame); out = in + 3.41.** The click is then at shot 0.75, or later when PO caps the out-point: up to 0.91 at gap 1.53 and L 1.0, up to 1.15 at the pass limits (gap 1.39, L 0.9). Leila's line (VS + 0.00 to 1.16) ends at shot 2.81 to 3.21 (3.07 to 3.11 at gap 1.53, L 1.1 to 1.2), and any dead phone between the out-point and PO is removed by the cut into `research`, whose in-point stays at PO. Take spec: click "One second..." 1.5 s after the menu appears, so the menu is up at least 0.3 s before the in-point at either anchor. **Pass:** gap at least 1.39 s (no upper limit) and L (click to VS) 0.9 to 1.3 s. **Fail, re-take:** gap under 1.39 (her line would run into the research window: tail under 0.2 s) or L over 1.3 (tail 1.50 − L under 0.2 s).
- **research.** Out = fact click + 0.06; in = out − 3.41, which falls at pages open to pages open + 0.15 s. Take spec: Events click about pages open + 0.8, rest from + 2.0, fact click at pages open + 3.35 to + 3.50. Tolerance: the fact click not before + 3.35 (the in-point would run into the hold footage) and not after + 3.50.
- **accept.** Out = accept VS + 2.74, in = out − 4.09 = VS − 1.35. The click falls at shot 1.35 − latency: 0.15 to 0.35 at 1.0 to 1.2 s, still in frame. Tolerance: latency up to 1.35 s keeps the click on screen; above that the shot opens after the click, with the bar already on "YOU:" (as lands does), which is accepted. Tail after "record." 0.13 s by construction.
- **dodge.** Out = reply VS + 1.86 (0.16 s clear of both sides of the 1.70 to 2.015 pause), in = out − 9.54. With the menu at offer VS + 4.45, the conference click 1.9 s after it and latency L, in = offer VS − 3.23 + 1.9 + L = offer VS − 1.33 + L; at L = 1.1 that is offer VS − 0.23. Rule: in at most offer VS − 0.20 (preferred) and never later than offer VS − 0.08 (0.20 s before her speech starts at VS + 0.12). That holds to L = 1.13 (preferred) and 1.25 (hard) at 1.9 s dwell; the edit may shorten the dwell to 1.7 s (still at least 1.7 s of menu before the click) for L up to 1.45. A slow latency eats the lead, not the reading time.
- **lands.** Out = payoff VS + 8.06, in = VS − 0.80. The click falls 0.25 s before the shot at 1.05 s latency (VS − 1.05); at any latency from 0.9 to 1.3 the bar shows "YOU: ..." in frame 1 and the lead is unchanged, because both ends hang on VS. No other tolerance needed.
- **office.** Out = Anjali's speech onset + 3.29, in = out − 5.452. World-view lead = 5.452 − 3.29 − bar-to-onset (portrait up to onset) = 2.162 − that. At 0.54 the lead is 1.62 s and the bar is up at shot 1.62. Tolerance: bar-to-onset up to 0.66 keeps a 1.5 s lead; up to 0.96 keeps 1.2 s, accepted; beyond that, re-take with a faster walk-up (office has no beat to give).

## Narrator fit

Cue start = shot start + 0.2, except `only` (+1.0). "Gate" is the longest clip the slot allows: slot − 0.2 lead − 0.3 tail. All lines are measured. Each has a reserve.

| Line | Text | Words / stops | Audible s | Cue start | Gate (clip s) | Next cut or voice | Tail s |
|---|---|---|---|---|---|---|---|
| v1 | Hacktivity Cyber Aware: Security awareness training you can play. | 9 / 1 | 5.112 | 4.30 | 5.63 | 10.23 | 0.82 |
| **v14** NEW | A stranger rings IT as you to reset your password. | 10 / 0 | 4.152 | 10.43 | 4.95 | 15.69 | 1.10 |
| v5 | Ring the desk as the locked-out manager. | 7 / 0 | 2.544 | 15.89 | measured | 19.09 | 0.66 |
| **v15** NEW | Look it up while she holds. | 6 / 0 | 1.656 (ear-check: about 3.6 w/s) | 22.70 | 2.91 | 25.91 | 1.554 |
| v11a | Two callers claim to be Gordon. | 6 / 0 | 2.208 | 48.60 | measured | 51.12 | 0.31 |
| v11b | Is either real? | 3 / 0 | 1.128 | 51.32 | measured | 53.17 | 0.72 |
| **v16a** NEW | One is. Anyone could find these online. | 7 / 1 | 2.976 | 53.37 | with v16b: a + 0.25 + b together at most 5.63 (4.594) | v16b | 0.25 gap |
| **v16b** NEW | Ring the number on file. | 5 / 0 | 1.368 (ear-check: about 3.6 w/s) | after v16a + 0.25 | with v16a | 59.30 | 1.336 (after v16a + 0.25 + v16b) |
| only | The only security awareness training where you play the attacker first. | 11 / 0 | 4.752 | 65.75 | 4.84 | 70.89 | 0.39 |
| cta | Learn on Hacktivity.co.uk. | 3 / 0 | 3.048 | 71.09 | 3.59 | 74.98 | 0.84 |

The voiced v14 (4.152 s) is under its gate with a 1.10 s tail. The gates above are the slots' real limits, not a word-rate read. **Ear-check items:** v15 and v16b read at about 3.6 words per second. If either fails the ear, re-voice the same text slower (v15 2.0 to 2.4 s, gate 2.91; v16b 1.7 to 1.9 s); use v15r only if a re-voice still reads fast. Do not swap to v16r for rate.

**Reserves (M4), each counted.** Measured; used only if the voiced clip is over its gate; never trimmed or sped up.
- v14r "A stranger rings IT as you, wanting a reset." 9 words, 1 stop; 3.984 s, tail 1.27.
- v15r "Look it up. She waits." 5 words, 1 stop; 2.376 s, tail 0.834.
- v16r (replaces v16a + v16b as one clip) "Facts online prove nothing. Ring the number on file." 9 words, 1 stop; 4.200 s, tail 1.730, gate 5.63 (the same slot as v16a + v16b: 59.30 − 53.37 − 0.30). **Not used:** it drops "One is.", which the T7 exception needs. v16a + 0.25 + v16b measure 4.594 s (tail 1.336), inside the gate.

**Clearances around cast lines** (film time). Niamh's speech ends 4.02, v1 starts 4.30 (0.28). v5 ends 18.43; Leila's hold line starts at hold VS 20.74 to 21.14 (2.31 or more). Her hold line ends by 22.30 at any passing take (22.17 at gap 1.53, L 1.1); v15 starts 22.70 (0.40 or more). v15's gate ends 25.61; Leila's answer starts at about 27.26. Her offer and reply are inside `dodge` with no narrator. The payoff speech ends 48.19 (lands in + 0.80 + 7.845), v11a starts 48.60 (0.41). v11b ends 52.45, v16a starts 53.37. v16b ends by 59.00; Anjali's speech onset is at shot 2.16 of `office` (61.46) or later. No narrator line sits over a cast line or over verdict buttons.

**Tails under 0.8 s.** A voiced line swaps to its reserve only if its tail is under 0.3 s. Tails from 0.3 to 0.8 s are accepted and listed: v5 0.66, v11a 0.31, v11b 0.72, `only` 0.39. The hold already has its beat and no freed time can be given anywhere, so re-timing after voicing can only shorten a shot where a tail is long, never lengthen one.

## Captions (each line at most 28 characters; counts in brackets)

Narrator lines get the small CA caption (M5) in every aspect. Cast lines are captioned by the game's own bar only where its text is exactly the heard words (Anjali, 16:9 only); everywhere else the heard words are burned. The `.srt` carries every cast line.

| Cue | Caption |
|---|---|
| Hook (burned, all aspects) | "Helpdesk's had a run of odd" [27] / "reset calls lately." [19] |
| v1 | "Hacktivity Cyber Aware:" [23] / "Security awareness training" [27] / "you can play." [13] |
| v14 | "A stranger rings IT as you" [26] / "to reset your password." [23] |
| v5 | "Ring the desk as" [16] / "the locked-out manager." [23] |
| v15 | "Look it up while she holds." [27] |
| v11a | "Two callers claim" [17] / "to be Gordon." [13] |
| v11b | "Is either real?" [15] |
| v16a | "One is. Anyone could" [20] / "find these online." [18] |
| v16b | "Ring the number on file." [24] |
| v16r (not used) | "Facts online prove nothing." [27] / "Ring the number on file." [24] |
| Anjali, 16:9 | the game's bar line 1, "We've had a few callers pushing for password resets this week." (line 2 masked, buttons hidden at source) |
| Anjali, 9:16 and 1:1 (burned; 9:16 bar cropped, 1:1 bar masked) | "We've had a few callers" [23] / "pushing for password" [20] / "resets this week." [17] |
| only | `onCard: "hide"`; card lines "The only security awareness" [27] / "training where you play" [23] / "the attacker first." [19] |
| cta | `onCard: "hide"`; plate "Learn on Hacktivity.co.uk" [25] |
| Cards | "Now you're the stranger" [23]; "You take Leila's seat" [21]; open "Help desk resets" [16] / "Quayholt Insurance" [18] |
| Also inside | "Also inside:" [12]; chips "Sign-in prompt floods" [21], "Fake supplier support" [21], "Caller ID can be faked" [22] |

`.srt` cast cues: Niamh sentence 1; Leila's hold line, acceptance, offer, "Oh, the conference, of course.", payoff to "forty-one,"; Anjali sentence 1. Each cue carries only the words heard.

**Bar masks** (take frame at 1920 x 1080; measure each on a still in the dry run and sample the fill beside it).
- Hook, all three aspects, from the first frame (the bar is already up at take 2.91, before the in-point): the whole bar band, about x0–1920, y895–1060 (speaker name x360 y928, text x360–1315 at y972 and y1017, "Skip (SPACE)" x1383–1557 y977–1033), filled with the band's own colour (24,25,26) sampled from x0–340, so it reads as an empty bar under the burned caption. The bar is translucent and Niamh's jacket shows through it at x1090–1645; the flat fill makes an opaque strip across her body, accepted as "an empty bar"; check one still. In 9:16 only y895–960 of it is inside the window.
- Anjali, 16:9, on from the bar's first frame (up at shot 1.62): the Skip [SPACE] button (x1383–1557, y977–1033) and the choice button are hidden at source by take CSS, no mask. Line 1 (glyphs x362–1290, y960–988) is exactly the heard sentence and stays. Line 2 "Worth a second look." (x362–657, y1008–1027) is masked with one box over x352–668, y996–1038 (12 px below line 1's descenders, over the plain band left of her body), fill 24,25,26. Primary is the mask. Optional, tried in the dry run: `.person-chat-dialogue-text { max-height: 45px; overflow: hidden }` (line pitch 45 px) clips line 2 at source; if the bar keeps its layout under it, the mask is dropped.
- Anjali, 1:1: her hair reaches x1447 and her glasses x1440 while line 1 starts at x360, so no 1080 window holds both. Window x800–1880, y0–1080 on her whole figure, the whole bar band masked as for the hook, three-line caption burned.
- Anjali, 9:16: window x1065–1605, y0–960; the bar (y895 down) is cropped out, the y895–960 strip carries no text at that x range, and the three-line caption is burned.

Caption footprint (M18): v14 sits over the topic crop (caller line and claims), v15 over the research window (pinned question at the top, speaker lines mid-page), v16a and v16b over the lesson crop's claims. Where a caption falls in the lowest 26% over must-read text at an aspect, set `voPos: "top"` on that shot. Check one still per aspect.

## Also inside (S5)

Text row on `also`, no VO refers to it, stacked one to a line in 9:16 and 1:1; no chip repeats the lesson.
- "Sign-in prompt floods": the attack's prompt stage, scn `:219` to `:296`.
- "Fake supplier support": the Vanteq call in the queue, scn `:469` to `:480` ("Marcus Hale, Vanteq Systems support (mobile)").
- "Caller ID can be faked": the callback's caller-ID note, scn `:352` and the callback `amber` text at `:380`.

## Scale table (output scales, whole numbers only)

The call is a fixed 400 x 700 phone at x760 y20 (probe), centred on black in a 1920 x 1080 take. At 540 x 960 the game does not reflow (same 400 px phone, 70 px margins, 240 px dead below), so **there is no narrow call take**: 9:16 and 1:1 crop the 1920 take. The research window is 1100 x 860 at (410, 110) with a 760 px page column. Source windows are in take pixels.

| Shot | 16:9 | 9:16 | 1:1 |
|---|---|---|---|
| hook | 1 (portrait, bar masked, caption burned) | 1.125, window x1090–1630, y0–960 on her portrait (10 px of her right edge clipped), bar strip masked, caption burned | 1, window x820–1900, y0–1080, bar masked, caption burned |
| office | 1 (portrait; bar line 2 masked, buttons hidden at source) | 1.125, window x1065–1605, y0–960 on her whole figure, bar cropped, caption burned | 1, window x800–1880, y0–1080, whole bar masked, caption burned |
| topic | 3: 640 x 360 window x811–1451, y165–525 on card 1 (caller line 66 output px, claims 48 px; no buttons, tabs or tally chip) | 1.125 (t04b), framed on its stills; no button row | 2 (t04b), framed on its stills; no button row |
| list | 2: 960 x 540 window x480–1440, y165–705 (the four rows at the top, the first focused, and the empty pane below; starts below the tally at y158) | 1.125 (t04b), starting below y160 | 2 (t04b), starting below y160 |
| lesson | 3: 640 x 360 window x811–1451, y258–618 on card 2's claims box (staff reference row 48 px; card 2's buttons at y643 out) | 1.125 (t04b), framed on its stills; no button row | 2 (t04b), framed on its stills; no button row |
| red_card, blue_card, also, close | card, full frame | card | card |
| hold | 2: 960 x 540 window x480–1440, y80–620 (from the "ON CALL" row y80–114; avatar box y126–196 in the top third, bar y355–437, menu y450–598 inside; ends above the hang-up button at y636) | 1.125: window x690–1230, y0–960 (phone x760–1160, y20–720 inside) | 2: 540 x 540 window x690–1230, y80–620 |
| accept, dodge, lands | 2: 960 x 540 window x480–1440, y197–737 (starts below the avatar box's bottom edge at y196 and drops most of the hidden y204–345 gap; keeps bar y355–437, menu y450–598 and the "more choices" cue y612–641; ends 17 px of black below the phone's bottom at y720; the 4-line payoff bar at y512–627 is inside) | 1.125: window x690–1230, y0–960 | 2: 540 x 540 window x690–1230, y197–737 |
| research | 2: 960 x 540 window x430–1390, y180–720 (x440 is the pinned question's box border; pinned question y187, links y447, speaker lines y553 and y605, page column x456–1216 inside) | 1.125: window x438–978, y110–1070 | 2: 540 x 540 window x438–978, y180–720 |

Text height: the phone's menu is 16 px, so scale 2 gives 32 output px in 16:9 and 1:1; 9:16 at 1.125 (output scale 2) gives 32 px as well. 1.6875 is out (360 px is narrower than the 400 px phone). Leila has an emoji placeholder (a grey avatar with a person glyph), no portrait: the `hold` window keeps the avatar small in the top third, where it reads as a call screen; accept, dodge and lands drop it.

**Research crop in the narrow aspects.** The page column is 760 px wide, wider than 540, so both narrow aspects start at x438, just outside the pinned question's box border (x440) and left of the dashed speaker blocks (x456) so nothing is shaved. Gordon's line runs x471–1049 and "QH-20719)" ends at x899 (16 px font, 32 output px at scale 2), inside x978, so the 1920 take serves every aspect and there is no narrow research take.

**Framing checks (one still per aspect).** "Gordon McLeish" stays inside every crop that shows the name: the topic crop on the caller line, the research crop (x438 start), the lesson crop on the claims box. "QH-20719" stays whole on the lesson card (check the 560 px t04b for a "QH-/20719" wrap). No topic, list or lesson window shows the tally line or a button row. The hook and office portrait crops show the speaker whole enough to read as that person.

## Exceptions recorded

1. **Bar masks** (CA0 ruling; masks were accepted for ca08 and ca17). The hook's bar prints both sentences and a Skip button from its first frame, so in all three aspects the whole bar and the button are masked and sentence 1 is burned. Anjali's bar prints "We've had a few callers pushing for password resets this week." on line 1 and "Worth a second look." on line 2, plus a Skip [SPACE] button, from its first frame. The take CSS hides the Skip and choice buttons; in 16:9 line 2 is masked and line 1, which is exactly the heard sentence, stays as the caption (30 px at scale 1, under the 32 px guide: CA0 accepted); in 9:16 the bar is cropped and in 1:1 masked, the caption burned in both. Niamh's Skip button (t01, recorded) is masked.
2. **Tails under 0.8 s** (list above).
3. **Payoff and reply heard in part.** The bar shows the whole of Leila's payoff and the reply; the cuts stop after "forty-one," and "of course."
4. **T7** (CA0 ruled: accept). The last cast line is Anjali's statement, not a question. What answers the film's question ("Is either real?") is v16a and v16b on the lesson card, one shot before her, and the close follows. Putting v16b after Anjali would need it over her portrait while her lips move on "Worth a second look." under the narrator, and would cost 4 beats; not taken.
5. **Narrator-free stretch.** From v15 (ends about 25.3) to v11a (48.60), about 23 s, the call is carried by Leila's voice and the bar. A narrator over the dodge menu would fight the reading.
6. **Second lift off lands.** See Music.

## Music

Gently Decaying (`PeaceFolk/Gently Decaying.mp3`, analysis `gently_decaying_75.json`): `music.start` 104.4665, `beat.offset` 0.011, `length` 74.98, `gain_db` -5, `fade_out` 2.5. Track events at this start: first lift 35.45 (the dodge menu appears at 34.68, so the lift lands 0.77 s after it and 1.13 s before the conference click at 36.58), second lift 38.17 (Leila's "Oh, the conference, of course."), drop 65.43 (0.32 s before `only` at 65.75), lift 70.88 on the close plate (close cut 70.89, so the lift is exact). The second lift sits 1.37 s ahead of `lands` (39.54); moving it onto `lands` puts the close lift 1.36 s late, so the close wins. Cast and VO duck the music by 10 dB almost throughout; do not spend rounds on the alignment beyond this start.

## New narrator lines to voice (exact text)

- **v14** "A stranger rings IT as you to reset your password."
- **v15** "Look it up while she holds."
- **v16a** "One is. Anyone could find these online."
- **v16b** "Ring the number on file."
- **v16r** "Facts online prove nothing. Ring the number on file." (voiced, not used)

Reserves v14r and v15r are voiced only if a clip is over its gate. Kept as voiced: v1, v5, v11a, v11b and the batch `only` and `cta`. Not used: v9 "Now take the calls." (dropped for time), v1b, v1c, v2, v3, v4, v6 to v8, v10, v12, v13. The lesson is the narrator's v16a and v16b, not Darren's cached e9ae0971 ("A name, a team, a staff reference, anyone can find those online. None of them prove who's calling. A callback on the number we already hold does.") because the line has to run over the card's facts and Darren's runs 12 s.

## Takes

Commit take scripts before running them. Never set `BE_SPRITE`: the player sprite is whatever the game gives. Hide CSS for every call take: `.pretext-tell, .ib-infl-change, .se-chat-header { visibility: hidden !important }`. The t06 take adds `#continue-button, .person-chat-choice-button { visibility: hidden !important }` (as ca12 t14 and ca20 t10). The game's tuning (`showTechniqueNames: live`, `tellDetail: full`) shows those panels by default; the hide is the take CSS alone. It leaves an empty gap at y204–345 in the phone, which the scale-2 windows crop; do not rely on tuning.

| Take | Status | Entry state | Actions and marks | Feeds | Hazards and checks |
|---|---|---|---|---|---|
| t01_niamh_hook | **VALID** | `--set kit_defend_done=true --set kit_attack_done=true` | as recorded | hook | in 3.10, out 7.20 (first word 3.286, 7.123 word end, 7.303 next word). The bar prints both sentences and the Skip button from take 2.91 (masked). 9:16 is a crop of this take (window x1090–1630, y0–960 at 1.125); no t01b |
| t02_call | **NEW** (replaces t02_attack_run) | fresh game via new-game.sh, no flags | Kiosk `Start`, `Prepare the call` (a launch button only), call opens. Clean sequence, no wrong answer: choice 1 "Morning, it's Gordon McLeish, I'm locked out of my account." (the who blank is prefilled); team: "One second..." then `blk_claims_mgr` (Our people), "I'm in Claims."; manager: "One second..." then `blk_claims_head`, "My manager's Ngozi Okonkwo, she'll vouch for me."; staff reference: **click "One second..." 1.5 s after the menu appears** (the bar shows "YOU: One second..." then "No rush, I'll wait."), the research pages open some time after the hold line starts (mark `pages_open`, from the DOM as in the hold bullet, polled on `requestAnimationFrame`, no sleep before the mark), click the `Events` link at pages open + 0.8, hover the staff-reference line from + 2.0, click `blk_conf_bio` at + 3.35 to + 3.50 (Gordon, QH-20719; not `blk_conf_bio_other`), then the menu "My staff reference is QH-20719."; her acceptance; her offer; the dodge menu; **click the conference reply 1.9 s after the menu appears**, the cursor resting on it from 0.15 s after the menu appears; "Can you reset my password now?"; the grant. Marks: greeting_vs, staff_ask_end, hold_menu_up, one_second_click, hold_vs, pages_open, events_click, fact_click (note), research_closed, answer_click, accept_vs, offer_vs, menu_dodge, dodge_click, reply_vs, reset_click, payoff_vs, payoff_41_end | hold, research, accept, dodge, lands | Hide CSS above. Dry run must confirm: click-to-voice latency for each cut-in (probe 1.0 to 1.2 s; the in-points assume 1.1 and the pass range above applies); **pass/fail:** VS-to-`pages_open` gap at least 1.39 s, no upper limit (expected 1.53; about 3.03 if the grace timer opened the window, which is still a pass); L 0.9 to 1.3 s; hold in = the earlier of (click − 0.75) and (`pages_open` − 3.41 − 1 frame); research in = `pages_open`; VS taken from the clip's audible onset in the take's audio (silencedetect near the `hold_vs` mark); the menu is up at least 0.3 s before the hold in-point (hold_menu_up); `silencedetect` on the payoff cut (word end 7.845, next word 8.40) and on the reply cut (1.70 to 2.015); that the dodge menu shows two replies and the "more choices" cue at 400 px; that the player portrait and the "playtest" label are absent from every frame. The debrief panel opens the instant the payoff ends: the payoff cut sits before it. The kiosk brief and scope note are never in frame; the take is cut from the call onwards |
| t02b_call_narrow | **dropped** | — | — | — | The 540 x 960 probe showed no phone layout (same 400 px panel, 240 px dead below), so the 9:16 and 1:1 call shots crop t02 (Scale table) and no second call run is made |
| t02b_research_narrow | **dropped** | — | — | — | "QH-20719)" ends at x899, inside both narrow windows (x438–978), so the 1920 t02 take feeds research in every aspect |
| t04_service_queue | **CHANGED** (re-take required, silent) | `--set 'episode_e3_helpdesk_reset_state={"done":["brief","write","mfa","flip"]}'` (no `osint`; the probe confirmed this seed works) | edit `t04_service_queue.mjs`: list held clean at least 5.5 s from after the intro panels; first Gordon card held at least 7.0 s; **second Gordon card held at least 7.0 s with the sweep removed** (no move to the buttons at about 22.47, nothing pressed, no Esc). Lesson is cut from card 2 + 0.5 s (after it settles) | topic, list, lesson | transcript and verdict hints hidden; buttons out of every crop (card 1's start y618, card 2's y643); "0 of 4 sorted" and the "Phish stopped for the team: 0" tally (x512–778, y130–158) out of every crop, the list window starting below y160. The claims rows sit above the buttons in the 960 px panel (x480–1440). Measure the topic and lesson windows on the re-take's stills |
| t04b_queue_narrow | **CHANGED** | as t04 | as t04 at 560 px, including card 2 held at least 7.0 s with no sweep; the crops exclude the tally and any button row | 9:16, 1:1 queue | staff reference wraps ("QH-/20719") at 560 px: check, or record at 600 px if 1.125 still fits |
| t06_anjali_endline | **NEW** | `--set kit_defend_done=true --set kit_attack_done=true` as t01; `kit_key_caught` unset; the ca03 scenario (`kit_ep` ca03); plays the `tts_cache/ca03_helpdesk_reset/` render of `3c70d445` (5.136 s), the same folder t01 and t05 play (the `_defend/` render is 5.928 s and would lengthen the shot by about 0.9 s) | Start in the room with Anjali in view for 1.5 to 2.0 s, Darren's bark audio muted and his bubble hidden as in t05, walk to Anjali and talk (copy t01_niamh_hook with npc `kit_anjali_rao`); let the chat run past her second sentence; close. Marks: world_view_start, player_sprite, walk_end, portrait_up, vs, speech_start, sentence1_end | office | Out = speech onset + 3.29 (clip 3.58, 0.14 s after sentence 1 ends at 3.44 and 0.34 s before sentence 2 at 3.92, -30 dB probe); in = out − 5.452. Confirm in dry run: portrait-up to onset (the tolerances above), that the bar prints both lines from its first frame (probe: bar 3.91, audio 4.16, line 1 = sentence 1, line 2 = "Worth a second look.", the Skip [SPACE] button at x1383–1557, y977–1033, hidden by the take CSS), Anjali's portrait position for the 9:16 (x1065–1605) and 1:1 (x800–1880) crops (no t06b unless it cannot be framed); line 2's box x362–657, y1008–1027 against the mask x352–668, y996–1038. **World-view framing:** the room not cut off at the top (the probe's frame was), Anjali clear of Darren (they overlapped at x960 y550), the "..." ambient icon over the NPC hidden or out of crop; `BE_SPRITE` is not set. t06 uses t01's flags, not t05's defend state |
| t05_step_away, t02_attack_run, t02b (old), t03_prompts | **retired** from this cut | — | — | — | t05 stays as the fallback source for the world-view lead-in if t06 cannot frame the room. The probe's missing step-away panel frame (no panel in the dry frame) affects no shot in this cut |

## Notes for the edit

- **Never on screen or spoken:** the brief and scope note, technique names and tell lines, any score, "0 of 4 sorted", "Phish stopped for the team: 0", verdict buttons and hints, the queue transcripts, any verdict or "You stopped/You kept" line, the call-debrief panel, Darren's defend-complete lines, Leila's wrong-answer lines, the debrief, the hook's second sentence and Skip button, Anjali's second line, the Skip button on either bar.
- **Cast shots:** `dialogue: true` with `lines[]` (feeds the `.srt`) on hook, hold, accept, dodge, lands and office, with 5 to 10 ms fades at every cast cut. `caption_breaks: true` on cast shots, no speaker prefix.
- **Flip into the blue card:** one flip per trailer, 12 to 16 frames inside the 2.73 s card; v11a at +0.2 starts mid-flip.
- **Close (M13):** explicit `ca.timing`, wordmark `["HACKTIVITY","CYBER AWARE"]`, `ca.only` three lines, three chips, `layout {"1:1": {"mark_y": 0.14}}`; split at 6.13 s (`also` is 9 beats). No tagline. Check the plate is fully up at the cta cue (+0.2); if it animates in over more than 0.2 s, move the cue to +0.4 (tail drops to 0.64). Lint and one still per aspect at each stage.
- **Joins:** `cut` between hold, research, accept, dodge and lands (all cut from one take; the dead waits are removed by the cuts, never sped up).

## Truth check

- v14: the first Gordon card is the impostor (scn `:305` to `:308`, `genuine: false`, callerId "Gordon McLeish, Claims (calling from a mobile)"); the attack's aim is "Get a reset you have no right to" (scn `:28`).
- Red card: the learner rings as Gordon McLeish, who is not them (leila header).
- v5: Gordon is "Claims Manager" (scn `:772`); the call opens "I'm locked out of my account" (leila `open_menu`).
- Hold and research: "No rush, I'll wait." carries the tag `# lookup:staffId|And your staff reference?` (leila `hold_staff`), which opens the research window with the question pinned. The Events page lists "Speaker: Gordon McLeish (Quayholt, staff ref QH-20719) on claims automation." and Alasdair Imrie's QH-31204 (scn `:805` to `:820`). An events page lists him as a speaker; the conference reply is the player's own link back to it.
- Accept: "Got it, that reference matches our record." follows the staff-reference answer (leila `say_staff`).
- Dodge: the offer is "Last thing, I'll ring you back on your desk line to check it's you." (leila `ring_back_offer`); the menu holds "I'd just rather not.", the conference reply and "Thanks, I'll ring back later." (leila `ringback_menu`); "My desk phone's in an empty office this week, I'm away." needs a further research find and is not offered; the reply is "Oh, the conference, of course. We'll do it now, then." (leila `say_stage`), gated on the staff-reference fact.
- Lands: "Can you reset my password now?" shows once a working reason is given; result 1 plays the payoff (leila `say_reset`).
- Blue card: Darren "Then you take Leila's seat." (darren `:55`); the defend seat is the service desk queue (scn `:199`, `:300`).
- v11a, v11b: two calls with that callerId, one `genuine: true` (scn `:390` to `:393`).
- v16a and v16b: one caller is real, so "One is."; both cards claim the same four facts (scn `:309` to `:330`, `:394` to `:415`), found on the public pages (scn `:648` to `:700`, `:765` to `:820`); "Ring the number on file." is Darren's wording (darren `:40`) and the episode's own summary (scn `:548`).
- Office and hook: niamh ambient `:33`; `anjali_rao_ambient.ink:17-20` (the `kit_key_caught` false branch).
- S6: the dodge menu offers "I'd just rather not.", which is how most people would try to duck a callback and which leaves Leila asking for the desk line (leila `say_weak`); neither choice is a blunder at a glance.
- S2 search over the script's own text (VO, cards, chips, tabs, captions): no audit, authoris, booked, test, scope, red team, pen test, exercise, engagement or assessment. The brief's scope note is never in frame. No dashes in VO text.

## Owner questions

1. **Gordon's ring-back answer: ruled.** Left out; it does not fit in 75 s.
2. **T7: ruled.** Exception 4 accepted; v16a and v16b on the lesson card, before Anjali.
3. **Music.** Gently Decaying is also ca17's track. Ruled by CA0: keep it; the review page flags the shared track to the owner.
