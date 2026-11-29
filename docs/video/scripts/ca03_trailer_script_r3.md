# ca03 trailer script, round 3 (Help desk resets): the open-book call

Status: script r3, 28 Nov 2026. Not captured, not voiced (v14, v15, v16a, v16b), not rendered. Length **74.45 s** (103 whole beats after the hook; 0.55 s in hand). It supersedes `ca03_trailer_script_r2.md`.

Scenario files: `scenarios/ca03_helpdesk_reset/scenario.json.erb` ("scn"), `ink/leila_servicedesk.ink` ("leila"), `ink/darren_price.ink` ("darren"), `scenarios/_office_kit/ink/anjali_rao_ambient.ink`. Cast clips are from `tts_cache/ca03_helpdesk_reset/`; narrator clips from `~/video-takes-local/ca03/vo/Sulafat_v2/trim/` and the batch clips `~/video-takes-local/ca_batch/vo/Sulafat_v2/trim/`. Call-UI facts come from a dry probe of the call on 28 Nov (`tools/video/takes/ca03/probe_call.mjs`, marks and frames kept); anything the probe did not cover is marked "confirm in dry run".

## Owner rules in force

The trailer stands alone as a sell for the training, narrator VO about the course throughout. Open on a strong in-game line cut to the 5.0 s cold-open limit; open card with v1. Define the topic in plain words over footage of it (T1). Chapter cards are title only, and the narrator speaks across them. The first half is told in the attacker's terms (S2). No narrator over a cast line (0.2 s clear) and none while verdict buttons are on screen. The game's own subtitle is the caption on cast lines (M11, M12). One lesson, said once (T2). End on a living-office moment. Close: the fixed "The only..." line and an "Also inside" row, then "Learn on Hacktivity.co.uk" (S4, S5, W3). CA spoilers are fine except scores, tallies, verdicts and the debrief. The narration never says "kiosk". No "Break Escape" on screen, no real case named, UK English, "Cyber Security" two words. Whole-number output scales only (9:16 at 0.5625, 1.125 or 1.6875). VO gates use measured Sulafat reads (plain lines about 0.41 s a word, lines with a colon about 0.57); the new lines are gated on the clip length each slot allows, with a reserve for each (M4).

## The thread, in one sentence

A stranger rings IT as you, looks up every answer while the desk waits, dodges the callback and gets a new password, so facts anyone can find online prove nothing and you ring the number on file.

## Shape

Niamh's line about odd reset calls. The title. The topic line over the stranger's call card. Red card: now you're the stranger. The call is the episode's own image (T9): you ring as the locked-out manager, Leila asks for the staff reference, you say "One second...", she waits, you find it on a public events page, the desk says it matches, she offers to ring back, you dodge with the conference you just read about, and she reads the new password out. The flip into the blue card: you take Leila's seat. Two callers claim to be Gordon; the lesson is said over the second card's facts, the staff reference among them. Anjali, in the room and then in chat, as the office goes on. The close.

The hook and the end line are a deliberate bookend: two colleagues, one at each end, noticing the same run of reset calls.

Seats: `full` for hook, open, topic, office and the close; `attack` (tab ATTACKER) from red_card to lands; the flip join runs from lands into blue_card; `defend` (tab DEFENDER) from blue_card to lesson.

Chips are the edit's own labels, not game text: OFFICE (hook, office), SERVICE DESK (topic, list, lesson), THE CALL (hold, accept, dodge, lands), LOOKING IT UP (research).

## Shot table

Take status: **NEW** = new take; **CHANGED** = existing take script with new entry state or actions; **VALID** = usable as recorded. Beats are 0.6815 s; `music.start` 104.988 and `beat.offset` 0.171 put a beat at 4.26 + n x 0.6815. Every shot after the hook is a whole number of beats; the hook's 0.05 s under its grid beat is folded into `open`. VS = the cast clip's audio start (the probe's `voice_start`). Every Leila clip starts 1.0 to 1.2 s after the click that triggers it (probe), and the subtitle bar shows "YOU: <pick>" for about 1 s first, then her line.

| Time (s) | Beats | Shot | On screen | Narrator (VO) | Game voice |
|---|---|---|---|---|---|
| 0.00–4.21 | (hook) | **hook**: t01_niamh_hook (VALID), in 2.99, out 7.20 · OFFICE · Niamh's person-chat portrait; the game's bar left as printed in 16:9 and 1:1 (no mask); in 9:16 the bar is cropped out and the caption "Helpdesk's had a run of odd" [27] / "reset calls lately." [19] is burned | — | Niamh: "Helpdesk's had a run of odd reset calls lately." (sentence 1; speech ends 7.123 in the take, next word 7.303) |
| 4.21–10.39 | 9 (+0.05) | **open**: title card "Help desk resets" / "Quayholt Insurance" | **v1** "Hacktivity Cyber Aware: Security awareness training you can play." (cue 4.41) | — |
| 10.39–15.85 | 8 | **topic**: t04_service_queue (CHANGED), first Gordon card held · SERVICE DESK · cropped to the "Incoming call" label and the caller line "Gordon McLeish, Claims (calling from a mobile)"; the four claims, the transcript and the verdict buttons are below the crop | **v14** "A stranger rings IT as you to reset your password." (cue 10.59) | — |
| 15.85–19.25 | 5 | **red_card**: attack chapter card, title only: "Now you're the stranger" [23], tab ATTACKER | **v5** "Ring the desk as the locked-out manager." (cue 16.05) | — |
| 19.25–21.98 | 4 | **hold**: t02_call (NEW) · THE CALL · the 400 px call phone at scale 2. In = hold VS − 1.3, out = pages-open mark (VS + about 1.43). The bar shows Leila's silent question "And your staff reference?" with the menu; the cursor clicks "One second..." at shot 0.2; the bar goes to "YOU: One second..." then "No rush, I'll wait." | — | Leila: "No rush, I'll wait." (`2c5b35eb`, speech 0.00–1.16 from VS; VS at shot 1.30) |
| 21.98–25.39 | 5 | **research**: t02_call · LOOKING IT UP · the research window opens on "Our people" over the dimmed room with "And your staff reference?" pinned across the top. The cursor clicks the "Events" link at about shot 0.8, the Events page shows two speaker lines (Gordon's "(Quayholt, staff ref QH-20719)" and Alasdair Imrie's QH-31204), the cursor rests on Gordon's line from about 2.0 and clicks it at shot 3.35; out = click + 0.06 (the window closes 0.09 s after the click) | **v15** "Look it up while she holds." (cue 22.18) | — |
| 25.39–29.48 | 6 | **accept**: t02_call · THE CALL · in = answer click − 0.25 (the menu is back about 1.4 s after the window closes; that wait is cut by this join). The menu line "2. My staff reference is QH-20719." is clicked at shot 0.25; the bar shows "YOU: My staff reference is QH-20719." then Leila's answer; out = shot 4.09 | — | Leila: "Got it, that reference matches our record." (`294c2ff6`, clip 2.976, speech 0.12–2.61 from VS; VS at about shot 1.35) |
| 29.48–39.02 | 14 | **dodge**: t02_call · THE CALL · in = offer VS − 0.30 (the 1.46 s gap after her acceptance is cut by this join). Her offer; the menu comes about 1.0 s after her line ends (shot 4.75) with the three real choices: "1. I'd just rather not.", "2. I'm about to go on stage at the conference, I can't take a call." (wraps to two lines), and the third, "Thanks, I'll ring back later.", clipped behind the "more choices" cue. The cursor rests on the conference reply from about 4.9 and clicks it at shot 6.58 (1.8 s of menu first); the bar shows the pick, then her reply; out = reply VS + 1.86 (the pause after "of course.") | — | Leila: "Last thing, I'll ring you back on your desk line to check it's you." (`6cd79bcd`, speech 0.12–3.11) then "Oh, the conference, of course." (`80d95430`, clip 0.00–1.70, cut at 1.86; "We'll do it now, then." is read in the bar, not heard) |
| 39.02–47.88 | 13 | **lands**: t02_call · THE CALL · in = payoff VS − 0.80, out = VS + 8.06 (0.21 s after "forty-one," ends at VS + 7.845, 0.34 s before "and"). The click on "1. Can you reset my password now?" falls 0.25 s before the shot opens, so the bar already shows "YOU: Can you reset my password now?" in frame 1; the bar then prints the whole payoff line. The call-debrief panel opens the instant the payoff ends and is never in frame | — | Leila: "All done, I've reset it. Your temporary password is harbour, seven, delta, forty-one," (`4f1138ef`; the password is fictional, CA0 ruling; the rest of her line is read, not heard) |
| 47.88–50.60 | 4 | **blue_card**: flip join from lands (12 to 16 frames, flip done by 0.53), then the defend chapter card, title only: "You take Leila's seat" [21], tab DEFENDER; title on screen 2.2 s | **v11a** "Two callers claim to be Gordon." (cue 48.08) | — |
| 50.60–52.65 | 3 | **list**: t04_service_queue (CHANGED), the list hold · SERVICE DESK · four rows, the two "Gordon McLeish" rows centred; "0 of 4 sorted" cropped; nothing opened | **v11b** "Is either real?" (cue 50.80) | — |
| 52.65–58.78 | 9 | **lesson**: t04_service_queue (CHANGED), the second Gordon card held · SERVICE DESK · framed on Name Gordon McLeish, Team Claims, Manager Ngozi Okonkwo, Staff reference QH-20719. "Staff reference QH-20719" is the readable row, at 32 output px or more (a take-frame inset at scale 2, labelled STAFF REFERENCE, if the 16:9 framing leaves it smaller); verdict buttons, transcript and count out of frame, nothing pressed | **v16a** "One is. Anyone could find these online." (cue 52.85) then **v16b** "Ring the number on file." (0.25 s after v16a) | — |
| 58.78–64.23 | 8 | **office**: t06_anjali_endline (NEW) · OFFICE · see Takes: 1.5 s of Anjali at the spare PC in the world view (player stepping up, Darren muted and bubble-less as in t05), then the chat opens and her line plays; the bar left as printed in 16:9 and 1:1; in 9:16 the bar is cropped and "We've had a few callers" [23] / "pushing for password" [20] / "resets this week." [17] is burned | — | Anjali: "We've had a few callers pushing for password resets this week." (`3c70d445`, the `ca03_helpdesk_reset/` render, clip 5.136, speech 0.29–3.32; cut inside the 0.57 s gap, at clip 3.58, past the 0.03 s blip at 3.42–3.45; "Worth a second look." is never heard) |
| 64.23–70.37 | 9 | **also**: `ca-close` stage 1: wordmark HACKTIVITY / CYBER AWARE, "Help desk resets", the three `only` lines, "Also inside:" and three chips | **only** (batch clip), cue +1.0, `onCard: "hide"` | — |
| 70.37–74.45 | 6 | **close**: `ca-close` stage 2: plate "Learn on Hacktivity.co.uk" | **cta** (batch clip), cue +0.2, `onCard: "hide"` | — |

Total **74.45 s** = 4.21 + 6.18 + 94 beats x 0.6815 (64.06) at the card and shot lengths above. Cumulative cuts: 10.39, 15.85, 19.25, 21.98, 25.39, 29.48, 39.02, 47.88, 50.60, 52.65, 58.78, 64.23, 70.37, 74.45. Hook 4.21 s (limit 5.0). The call runs 19.25 to 47.88 (28.6 s with the red card behind it): hold 2.73, research 3.41, accept 4.09, dodge 9.54, lands 8.86. Research footage is 3.41 s (T9 guide 6 s).

### What had to give to fit 75 s

Every ruling applied literally comes to about 79 s. The cut that makes it fit: the greeting shot (`call_open`) is dropped, so the first call frame is `hold`; v9 "Now take the calls." is dropped (the card says "You take Leila's seat" and v11a speaks across it, which also saves the old 6-beat list shot); Gordon's ring-back answer is left out (below). Levers to give time back, in order: `hold` to 5 beats restores a 0.9 s menu dwell before its click; `accept` to 7 beats if the answer's click-to-voice lag is over 1.15 s; `dodge` falls to 13 beats if `office` needs a ninth beat. Any one of them costs 0.68 s, so only one fits under 75.

### Gordon's ring-back answer (`8d332559`): left out

Cached in both folders, 7.608 s; speech 0.00–0.93 "Gordon McLeish.", 1.74–4.35 "No, I haven't rung the service desk, I'm at the conference.", 5.39–7.23 the rest. The usable part is 2.6 s of speech, about 5 beats with a lead and a bar, and it needs a defend take that presses Ring back (a verdict on screen). The cut is at 74.45 s with 0.55 s in hand, so it does not fit; leaving it out.

## Narrator fit

Cue start = shot start + 0.2, except `only` (+1.0). "Gate" is the longest clip the slot allows: slot − 0.2 lead − 0.3 tail (0.8 tail where the clip is measured). New lines are gated on that clip length, not on the 0.57 s a word read (which would need 6 beats more), and are estimated from measured Sulafat reads (ca12 v22, six words, 2.088 s; ca13 v27, ten words, 3.98 s; plain 10 to 11 word lines run 3.98 to 5.95 s). Each has a reserve. Latencies and clip lengths are dry-run items.

| Line | Text | Words / stops | Audible s | Cue start | Gate (clip s) | Next cut or voice | Tail s |
|---|---|---|---|---|---|---|---|
| v1 | Hacktivity Cyber Aware: Security awareness training you can play. | 9 / 1 | 5.112 | 4.41 | 5.78 | 10.39 | 0.87 |
| **v14** NEW | A stranger rings IT as you to reset your password. | 10 / 0 | est. 4.0 to 5.0 | 10.59 | 4.95 | 15.85 | 0.26 to 1.26 |
| v5 | Ring the desk as the locked-out manager. | 7 / 0 | 2.544 | 16.05 | measured | 19.25 | 0.66 |
| **v15** NEW | Look it up while she holds. | 6 / 0 | est. 2.1 to 2.6 | 22.18 | 2.91 | 25.39 | 0.6 to 1.1 |
| v11a | Two callers claim to be Gordon. | 6 / 0 | 2.208 | 48.08 | measured | 50.60 | 0.31 |
| v11b | Is either real? | 3 / 0 | 1.128 | 50.80 | measured | 52.65 | 0.72 |
| **v16a** NEW | One is. Anyone could find these online. | 7 / 1 | est. 2.7 to 3.4 | 52.85 | 3.4 (with v16b: a + b together at most 5.38) | v16b | 0.25 gap |
| **v16b** NEW | Ring the number on file. | 5 / 0 | est. 1.8 to 2.3 | after v16a + 0.25 | with v16a | 58.78 | 0.5 to 1.0 |
| only | The only security awareness training where you play the attacker first. | 11 / 0 | 4.752 | 65.23 | 5.10 | 70.37 | 0.38 |
| cta | Learn on Hacktivity.co.uk. | 3 / 0 | 3.048 | 70.57 | 3.55 | 74.45 | 0.83 |

v14 at the top of its range (5.0 s) leaves 0.26 s: if the voiced clip is over 4.95 s, swap in the reserve. The M3 rate read (0.57 s a word) misses its gate on v14, v15 and v16a + b; the gates above are the slots' real limits, and the reserves cover a slow read.

**Reserves (M4), each counted.** Used only if the voiced clip is over its gate; never trimmed or sped up.
- v14r "A stranger rings IT as you, wanting a reset." 9 words, 1 stop; est. 3.6 to 4.4.
- v15r "Look it up. She waits." 5 words, 1 stop; est. 1.6 to 2.0.
- v16r (replaces v16a + v16b as one clip) "Facts online prove nothing. Ring the number on file." 9 words, 1 stop; est. 4.0 to 4.6, gate 5.38.

**Clearances around cast lines** (film time). Niamh's speech ends 4.13, v1 starts 4.41 (0.28). v5 ends 18.59; Leila's hold line starts 20.55 (1.96). Her hold line ends 21.71, v15 starts 22.18 (0.47). v15 ends by 25.09; Leila's answer starts 26.74 (1.65). Her offer and reply are inside `dodge` with no narrator. The payoff speech ends 47.67, v11a starts 48.08 (0.41). v11b ends 51.93, v16a starts 52.85. v16b ends by 58.48; Anjali starts in the next shot. No narrator line sits over a cast line or over verdict buttons.

**Accepted tails under 0.8 s (M17):** v5 0.66, v11a 0.31, `only` 0.38 (all at or above 0.3). Tails on v14, v15 and v16b are set by the voiced clips; re-time after voicing, giving freed time first to `hold` (5 beats), then `dodge`.

## Captions (each line at most 28 characters; counts in brackets)

Narrator lines get the small CA caption (M5) in every aspect. Cast lines are captioned by the game's own bar (M11, M12); the `.srt` carries them.

| Cue | Caption |
|---|---|
| v1 | "Hacktivity Cyber Aware:" [23] / "Security awareness training" [27] / "you can play." [13] |
| v14 | "A stranger rings IT as you" [26] / "to reset your password." [23] |
| v5 | "Ring the desk as" [16] / "the locked-out manager." [23] |
| v15 | "Look it up while she holds." [27] |
| v11a | "Two callers claim" [17] / "to be Gordon." [13] |
| v11b | "Is either real?" [15] |
| v16a | "One is. Anyone could find" [25] / "these online." [13] |
| v16b | "Ring the number on file." [24] |
| only | `onCard: "hide"`; card lines "The only security awareness" [27] / "training where you play" [23] / "the attacker first." [19] |
| cta | `onCard: "hide"`; plate "Learn on Hacktivity.co.uk" [25] |
| Cards | "Now you're the stranger" [23]; "You take Leila's seat" [21]; open "Help desk resets" [16] / "Quayholt Insurance" [18] |
| Also inside | "Also inside:" [12]; chips "Sign-in prompt floods" [21], "Fake supplier support" [21], "Caller ID can be faked" [22] |
| 9:16 burned (cast bar cropped) | hook and office captions as in the shot table |

`.srt` cast cues: Niamh sentence 1; Leila's hold line, acceptance, offer, "Oh, the conference, of course.", payoff to "forty-one,"; Anjali sentence 1. Each cue carries only the words heard.

Caption footprint (M18): v14 sits over the crop's caller line, v15 over the research window (pinned question at the top, speaker lines mid-page), v16a and v16b over the card's facts. Where a caption falls in the lowest 26% over must-read text at an aspect, set `voPos: "top"` on that shot. Check one still per aspect.

## Also inside (S5)

Text row on `also`, no VO refers to it, stacked one to a line in 9:16 and 1:1; no chip repeats the lesson.
- "Sign-in prompt floods": the attack's prompt stage, scn `:219` to `:296`.
- "Fake supplier support": the Vanteq call in the queue, scn `:469` to `:480` ("Marcus Hale, Vanteq Systems support (mobile)").
- "Caller ID can be faked": the callback's caller-ID note, scn `:352` and the callback `amber` text at `:380`.

## Scale table (output scales, whole numbers only)

The call is a fixed 400 x 700 phone at x760 y20 (probe), centred on black in a 1920 x 1080 take, so it is framed by window, not shown whole. The research window is 1100 x 860 at (410, 110) with a 760 px page column. Source windows below are in take pixels.

| Shot | 16:9 | 9:16 | 1:1 |
|---|---|---|---|
| hook, office | 1 (portrait and bar) | 1.125 on t01b / t06b (540 x 960 viewport), bar cropped, caption burned | 1 |
| topic, list, lesson | 2 on the card or list pane | 1.125 (t04b) | 2 (t04b) |
| red_card, blue_card, also, close | card, full frame | card | card |
| hold, accept, dodge, lands | 2: a 960 x 540 window, x480–1440, y100–640 (header y126–196, bar y355–437, menu y450–598, "more choices" cue y612 all inside) | 1.125 (t02b, 540 x 960 viewport, phone layout) | 2 (t02b, 540 x 540 window on the bar and menu) |
| research | 2: a 960 x 540 window at x440–1400, y180–720 (pinned question y187, links y447, speaker lines y553 and y605, page column x456–1216 all inside) | 1.125 (t02b) | 2 (t02b) |

Text height: the phone's menu is 16 px, so scale 2 gives 32 output px in 16:9 and 1:1. In 9:16 at 1.125 (output scale 2) it is 32 px as well. Leila has an emoji placeholder (a grey avatar with a person glyph), no portrait: frame the call windows below the header's avatar where they allow (the dodge, accept and lands windows start at y340 and drop it), and in `hold` keep the avatar small and in the top third at scale 2, where it reads as a call screen rather than missing art. Confirm in dry run: whether the phone keeps its 400 px layout at a 540 x 960 viewport, and that the research window narrows to 540 px (if not, crop the page column and say so).

## Exceptions recorded

1. **Hook bar** (all of 16:9 and 1:1 leave the game's bar as printed, even if it prints sentence 2 unheard); 9:16 burns the caption and crops the bar. Same for the Anjali shot.
2. **Tails under 0.8 s** (list above).
3. **Payoff and reply heard in part.** The bar shows the whole of Leila's payoff and the reply; the cuts stop after "forty-one," and "of course."
4. **T7.** The last cast line is Anjali's statement, not a question. What answers the film's question ("Is either real?") is v16a and v16b on the lesson card, one shot before her, and the close follows. A colleague's statement then the principle would need v16b over her portrait, where her lips would move on "Worth a second look." under the narrator; not taken. For CA0: accept, or move v16b to a silent portrait tail (costs 4 beats).
5. **Narrator-free stretch.** From v15 to v11a (about 23 s) the call is carried by Leila's voice and the bar. A narrator over the dodge menu would fight the reading.
6. **Second lift off lands.** See Music.

## Music

Gently Decaying (`PeaceFolk/Gently Decaying.mp3`, analysis `gently_decaying_75.json`): `music.start` 104.988, `beat.offset` 0.171, `length` 74.45, `gain_db` -5, `fade_out` 2.5. Track events at this start: first lift 34.93 (the dodge menu appearing at 34.2, with the conference reply being clicked at 36.0), second lift 37.65 (Leila's "Oh, the conference, of course."), drop 64.91 (before `only` at 65.23), lift 70.36 on the close plate. The close lift is exact. The second lift sits 1.37 s ahead of `lands` (39.02); moving it onto `lands` (start 103.62) puts the close lift 1.36 s late, so the close wins. Cast and VO duck the music by 10 dB almost throughout; do not spend rounds on the alignment beyond this start.

## New narrator lines to voice (exact text)

- **v14** "A stranger rings IT as you to reset your password." (replaces the r2 wording)
- **v15** "Look it up while she holds."
- **v16a** "One is. Anyone could find these online."
- **v16b** "Ring the number on file."

Reserves v14r, v15r and v16r are voiced only if a clip is over its gate. Kept as voiced: v1, v5, v11a, v11b and the batch `only` and `cta`. Not used: v9 "Now take the calls." (dropped for time), v1b, v1c, v2, v3, v4, v6 to v8, v10, v12, v13. The lesson is the narrator's v16a and v16b, not Darren's cached e9ae0971 ("A name, a team, a staff reference, anyone can find those online. None of them prove who's calling. A callback on the number we already hold does.") because the line has to run over the card's facts and Darren's runs 12 s.

## Takes

Commit take scripts before running them. `BE_SPRITE=female_office_worker_v2` on every take that shows the room. Hide CSS for every call take: `.pretext-tell, .ib-infl-change, .se-chat-header { visibility: hidden !important }`. The game's tuning (`showTechniqueNames: live`, `tellDetail: full`) shows those panels by default; the hide is the take CSS alone. It leaves an empty gap at y204–345 in the phone, which the scale-2 windows crop; do not rely on tuning.

| Take | Status | Entry state | Actions and marks | Feeds | Hazards and checks |
|---|---|---|---|---|---|
| t01_niamh_hook | **VALID** | `--set kit_defend_done=true --set kit_attack_done=true` | as recorded | hook | out 7.20 (7.123 word end, 7.303 next word); confirm in dry run: whether the bar prints sentence 2; 9:16 version at 540 x 960 (t01b) |
| t02_call | **NEW** (replaces t02_attack_run) | fresh game via new-game.sh, no flags | Kiosk `Start`, `Prepare the call` (a launch button only), call opens. Clean sequence, no wrong answer: choice 1 "Morning, it's Gordon McLeish, I'm locked out of my account." (the who blank is prefilled); team: "One second..." then `blk_claims_mgr` (Our people), "I'm in Claims."; manager: "One second..." then `blk_claims_head`, "My manager's Ngozi Okonkwo, she'll vouch for me."; staff reference: "One second..." (the bar shows "YOU: One second..." then "No rush, I'll wait."), pages open about 1.4 s after the hold line starts, click the `Events` link, hover the staff-reference line, click `blk_conf_bio` (Gordon, QH-20719; not `blk_conf_bio_other`), then the menu "My staff reference is QH-20719."; her acceptance; her offer; the dodge menu; the conference reply; "Can you reset my password now?"; the grant. Menu dwell before each cut-in click: staff hold click 0.2 s after the shot opens, answer click 0.25, dodge click 1.8 s after the menu appears with the cursor resting on the conference reply from 0.15 s after it appears, reset click as the probe. Marks: greeting_vs, staff_ask_end, one_second_click, hold_vs, pages_open, events_click, fact_click (note), research_closed, answer_click, accept_vs, offer_vs, menu_dodge, dodge_click, reply_vs, reset_click, payoff_vs, payoff_41_end | hold, research, accept, dodge, lands | Hide CSS above. Dry run must confirm: click-to-voice latency for each cut-in (probe: 1.0 to 1.2 s; the in-points above assume 1.1), that the pages open at hold VS + 1.4 to 1.5 and the cut between `hold` and `research` is on that frame, `silencedetect` on the payoff cut (word end 7.845, next word 8.40) and on the reply cut (1.70 to 2.015), that the dodge menu shows two replies and the "more choices" cue at 400 px, that the player portrait and the "playtest" label are absent from every frame. The debrief panel opens the instant the payoff ends: the payoff cut sits before it. The kiosk brief and scope note are never in frame; the take is cut from the call onwards |
| t02b_call_narrow | **NEW** | as t02 | as t02, recorded at a 540 x 960 viewport (phone layout) | 9:16 and 1:1 of the call and research | Confirm in dry run that the phone keeps its layout and the research window narrows to 540 px; the longest dodge reply (64 characters) wraps inside it; the bar and menu share the 540 x 540 window of the 1:1 |
| t04_service_queue | **CHANGED** (re-take, silent) | `--set 'episode_e3_helpdesk_reset_state={"done":["brief","write","mfa","flip"]}'` (no `osint`); confirm in dry run | list held clean at least 5.5 s from after the intro panels; first Gordon card held at least 7.0 s; second Gordon card held at least 7.0 s; no sweep, nothing pressed, no Esc | topic, list, lesson | transcript and verdict hints hidden; buttons out of crop; "0 of 4 sorted" hidden. The 23 Nov take windows (list 6.2–10.8, card 1 11.47–17.67, card 2 18.45–23.65) cover every use at these lengths if no re-take is done: topic needs 5.45 s, list 2.04 s, lesson 6.13 s |
| t04b_queue_narrow | **CHANGED** | as t04 | as t04 at 560 px | 9:16, 1:1 queue | staff reference wraps ("QH-/20719") at 560 px: check, or record at 600 px if 1.125 still fits |
| t06_anjali_endline | **NEW** | `--set kit_defend_done=true --set kit_attack_done=true` as t01; `kit_key_caught` unset; the ca03 scenario (`kit_ep` ca03); plays the `tts_cache/ca03_helpdesk_reset/` render of `3c70d445` (5.136 s), the same folder t01 and t05 play (the `_defend/` render is 5.928 s and would lengthen the shot by about 0.9 s) | Start in the room with Anjali at the spare PC in world view for 1.5 to 2.0 s, Darren's bark audio muted and his bubble hidden as in t05, walk to Anjali and talk (copy t01_niamh_hook with npc `kit_anjali_rao`); let the chat run past her second sentence; close. Marks: world_view_start, player_sprite, walk_end, portrait_up, vs, speech_start, sentence1_end | office | In = portrait_up − 1.5; out = speech onset + 3.29 (inside the gap, past the blip). Confirm in dry run: portrait-up to speech onset (t01 had 0.66 s; the shot is 8 beats only if it is 0.70 s or less, else lever above), whether the bar prints both sentences, Anjali bubble and bar legibility, and a 540 x 960 version (t06b) |
| t05_step_away, t02_attack_run, t02b (old), t03_prompts | **retired** from this cut | — | — | — | t05 stays as the fallback source for the world-view lead-in if t06 cannot frame the room |

## Notes for the edit

- **Never on screen or spoken:** the brief and scope note, technique names and tell lines, any score, "0 of 4 sorted", verdict buttons and hints, the queue transcripts, any verdict or "You stopped/You kept" line, the call-debrief panel, Darren's defend-complete lines, Leila's wrong-answer lines, the debrief.
- **Cast shots:** `dialogue: true` with `lines[]` (feeds the `.srt`) on hook, hold, accept, dodge, lands and office, with 5 to 10 ms fades at every cast cut. `caption_breaks: true` on cast shots, no speaker prefix.
- **Flip into the blue card:** one flip per trailer, 12 to 16 frames inside the 2.73 s card; v11a at +0.2 starts mid-flip.
- **Close (M13):** explicit `ca.timing`, wordmark `["HACKTIVITY","CYBER AWARE"]`, `ca.only` three lines, three chips, `layout {"1:1": {"mark_y": 0.14}}`; split at 6.13 s (`also` is 9 beats). No tagline. Check the plate is fully up at the cta cue (+0.2); if it animates in over more than 0.2 s, move the cue to +0.4 (tail drops to 0.63). Lint and one still per aspect at each stage.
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

1. **Gordon's ring-back answer** (proof the lesson works) does not fit in 75 s; accept leaving it out, or give up the Anjali world-view lead (2 beats) and the `accept` shot's tail?
2. **T7.** Accept exception 4, or pay 4 beats to put v16b after Anjali?
3. **Music.** Gently Decaying is also ca17's track. Keep, or choose another PeaceFolk track at the edit.
