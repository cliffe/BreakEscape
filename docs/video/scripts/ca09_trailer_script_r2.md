# ca09 trailer script, round 2 (Passwords): one reused password

Status: script round 2, **revised after review rounds R1 (sell and truth) and R2 (silent viewing and timing)** and the owner's rulings of 29 Nov; see "Changes since R1/R2" at the end. Not voiced (t1, t2, f1, n5 new), one new take pair (t06 / t06b), not rendered. Length **74.875 s** (106 beats after the 5.00 s hook) at the M3 gates; about 72.5 s expected after voicing and the M17 re-time.

Sources: the ca09 digest (scenario `scenarios/ca09_passwords/scenario.json.erb`, "scn"; Nilesh ink `scenarios/ca09_passwords/ink/nilesh_solanki.ink`; defend ink `scenarios/ca09_passwords_defend/ink/nilesh_solanki.ink`, "dink"), takes in `~/video-takes-local/ca09/takes/`, narrator clips `~/video-takes-local/ca09/vo/Sulafat_v2/trim/`, batch clips `~/video-takes-local/ca_batch/vo/Sulafat_v2/trim/`. Music analysis `tools/video/edits/music/quietly_cinematic_75.json`.

**Time pins (29 Nov, R1/R2 revision).** Every in and out point below was pinned on frames decoded in full (`ffmpeg -i <take> -vf trim=…,fps=10`, timestamps burned in) and viewed by eye, and every speech edge by `silencedetect` at -40 dB on the take audio. Take marks lag the picture by up to 1 s, so marks were not used for any point. Pinned: t02 guess list up at 29.9 (old page to 29.8); first guess "did not work" at 36.1 (all "waiting" to 36.0); the reuse row red at 43.5 (panel shifts up about 14 px at the same frame and stays there); flip panel up at 49.6, unchanged to 53.0. t04 hover: row 5 12.0–12.8, row 6 13.2–14.0, row 7 14.4–15.6, **row 8 ("A password on a sti…") 15.8–16.9**, row 6 again at 17.0. t05 Chidi speech 10.66–15.40 and 15.66–16.48 (the 8.05–10.05 burst is earlier audio; the cached clip `86f035a2` has speech 0–4.93 and 5.22–6.04, the same shape); bubble page 2 from 14.6 (page 1 to 14.5). t01 speech ends 17.25 (silence to 19.34).

## Owner rules in force

Narrator VO sells the course throughout; attacker's side first, in the attacker's own words (S2). No bullet slides; chapter cards are titles only. Spoilers are fine except scores, tallies, grades and the debrief (S7): the "N of 8 sorted" count is hidden in the new take and cropped in t04. One lesson, said once (T2). No narrator over a cast line or over verdict buttons (M9): the new take hides the verdict buttons. The game's own subtitle is the caption on cast lines (M11), with two owner exceptions: Nilesh's hook masks the game's dialogue bar and burns in a caption (ruled 29 Nov, as the ca08 hook), and Chidi's paged bubble gets a burned caption (ruled 29 Nov). Whole-number output scales (M1), less zoom on chats (M2). Close in layout C (`ca.only_pos: "top"`, as ca20 r8). UK English; no real cases.

## The thread, in one sentence

Colin's own posts give you guesses, but a password he reused on a breached forum opens his work account; on your own side, a sign-in you didn't start means someone has a password of yours, so use one password per account, kept in a manager.

T4 pair: first-half trick = the reused password opening the work account; defend-half item = the 02:40 sign-in prompt you did not start (`e9_push_unstarted`, scn `:264` to `:285`), which the flip panel shows as the consequence of a reused password (scn `:586` to `:588`), and which f1 now says aloud.

## Music

Track PeaceFolk "Quietly Cinematic" (`quietly_cinematic_75.json`), `music.start` **1.088** (edit 0.00 = track 1.088), `length` 74.875, `gain_db` -5, `fade_in` 0, `fade_out` 2.5 (from 72.375), duck -10 dB (attack 0.12, release 0.3). Grid: `beat` {bpm 91.02, period 0.6592, offset **0.3856**}, so 5.00 = offset + 7 beats and every cut below is on it. At this start the open card (5.00) sits on a bar downbeat (track 6.088 = 0.814 + 2 bars); track events land at edit 18.18 (lift, inside `red_card`), **20.82 (lift, exactly the `research` cut)**, 57.74 to 60.37 (the quiet bar: the end of Chidi's line and the start of v10) and 63.01 (lift, two beats before the close at 64.33). The last bar is not on the grid, as ca20 r8. Run the edit lint's beat check after building the list.

## Shot table

| Time (s) | Beats | Shot | On screen | Serves the thread | Narrator | Game voice |
|---|---|---|---|---|---|---|
| 0.00–5.00 | (5.0 s) | hook | **t01_nilesh_hook** in 12.10, out 17.10, `audio.post` 0.3 (L-cut; must be in the edit list, it carries the end of "over." to take 17.25). Nilesh's portrait; the game's dialogue bar **masked** (source y 892–1062, full width, colour sampled from the bar's own background, not the letterbox) and the caption burned in | the topic in the host's words (T6) | — | Nilesh: "Most passwords aren't cracked. They're guessed, reused or handed over." (speech 0.19–5.15 in the shot; "Welcome to the Tarrowby exercise." ends at take 11.75, before the in point) |
| 5.00–10.93 | 9 | open | `ca-open` "Passwords" / "Tarrowby Logistics", stripe `#3b5b8c` (the brand accent, scn `:475`) | — | **v1** | — |
| 10.93–16.87 | 9 | topic | **t02_attack_run** in 30.07, out 36.00: the guess list with every row "waiting"; framed on "The same password somewhere else" and its row "The password from RiverReach Angling, tried on the work account: waiting". Ends 0.1 s before the first "did not work" (36.1) | T1 over the thing itself: the reuse row, set up here and paid off in `lands` | **t1** NEW | — |
| 16.87–20.82 | 6 | red_card | Attack card, title only: "Get into Colin's" / "work account."; tab ATTACKER | seat change | **t2** NEW (`onCard: "hide"`) | — |
| 20.82–24.78 | 6 | research | **t02** in 17.03, out 20.99: Colin's Friendface posts; the team and dog posts are noted | where the guesses come from | **v3** | — |
| 24.78–30.71 | 9 | build | **t02** in 36.10, out 42.03: the three guesses (Pennington1994, Bramble!, Tarrowby1994) turn to "did not work" (first at 36.1) | guessing from posts, tried | **v4** | — |
| 30.71–36.64 | 9 | lands | **t02** in 42.03, out 47.96: the reuse row turns red, "opens the account / One breach of a small site opened the work account." (take 43.5 = shot 1.47 = edit 32.18). **Inset** from shot 1.57 to the end: the red row at 3x, chip "REUSED PASSWORD" (see Insets) | the attack lands | **v5**, **v6** | — |
| 36.64–39.94 | 5 | flip | **t02** in 49.70, out 53.00 (panel up from 49.6; take ends 53.03), **no mask**: "Now it's your phone." and the panel's 02:40 sign-in card ("Unknown location, outside the UK", "A sign-in prompt you did not start, at 02:40") | bridge: the same password, now used on you | **f1** NEW | — |
| 39.94–42.57 | 4 | blue_card | Flip join into the defend card, title only: "Lock your own account down"; tab DEFENDER | seat change | — | — |
| 42.57–45.87 | 5 | list | **t06_push_unstarted** (NEW): the inbox list, two "Tarrowby Sign-in" rows (08:12, 02:40) and "Tarrowby IT Service De…"; the focus ring and the pointer's hover sit on the **02:40** row for the whole shot; count and verdicts hidden by the take. In = the first frame with both the ring and the hover on 02:40 (pinned from frames after the take), out = in + 3.30, before the click | the prompts arrive; v9's "this" is the hovered 02:40 row | **v9** | — |
| 45.87–52.46 | 10 | card | **t06**: the 02:40 card ("Are you trying to sign in?", Time 02:40, Location "Unknown location, outside the UK", Device "Windows PC"); the verdict row is hidden by the take, its space is empty. In = card fully drawn + 0.1 (pinned from frames), out = in + 6.59 | T4: the trick from the first half, arriving | **n5** NEW | — |
| 52.46–59.71 | 11 | chidi | **t05_chidi_note** in 10.12, out 17.37 (10.12, not 10.10: page 1 first shows at 10.10, so a floored frame would flash the previous bubble): Chidi at his desk; his bubble pages (page 1 to take 14.5, page 2 from 14.6); **burned caption** in two cues that match the bubble's pages (see Captions) | the question the lesson answers (T7) | — | Chidi: "Right, sorted. New one's on a sticky note on my screen so I don't forget it. Owt I should flag?" (`86f035a2`; heard at shot 0.54–6.36 = edit 53.00–58.82) |
| 59.71–64.33 | 7 | rows | **t04_defend_list** in 11.90, out 16.51: the hover passes rows 5 to 8 ("A password for the…", "A security question…", "How to sign in to this…", "A password on a sti…"), ending on row 8 (15.8 on, 0.71 s in shot, 0.49 s before the jump at 17.0); count cropped; reader shows "Select a message to read it." | **the lesson** (T2), answering Chidi | **v10** | — |
| 64.33–74.875 | 16 | close | `ca-close`, layout C, staged: stage 1 to 6.33 s, stage 2 after | course claim, breadth, CTA | **only** (+1.0), **cta** (+6.63) | — |

Total **74.875 s** (5.00 + 69.875 on the grid: 106 beats). Inside 70 to 75 s with 0.125 s in hand; the re-time after voicing (M17) frees about 2.4 s (t1, t2, f1 and n5 are gated on the long read). Friendface (research page) footage 3.96 s (T9 limit 6 s). The guess list (topic, build, lands, 17.8 s) is this episode's own image (T9).

## Narrator fit

Cue = shot start + 0.2, except v1 (5.40, after the hook's L-cut tail), v6 (0.31 s after v5), f1 (+0.10: the panel is up from the in point), `only` (+1.0) and `cta` (+0.3 after the plate at the split). Measured clips from the digest (re-probed in R2); new lines gated on M3's longer read; each line ends at least 0.3 s before its cut or the next line.

| Line | Text | Words / stops | Rate | Stops | Audible | Cue | End | Next cut or voice | Tail |
|---|---|---|---|---|---|---|---|---|---|
| v1 | Hacktivity Cyber Aware: Security awareness training you can play. | 9 / 1 | 5.13 | 4.76 | 5.112 | 5.40 | 10.51 | 10.93 | 0.42 |
| **t1** NEW | A password reused elsewhere is a free way in. | 9 / 0 | **5.13** | 4.46 | est. 3.6 | 11.13 | 16.26 (gate) | 16.87 | 0.60 at gate |
| **t2** NEW | Get into Colin's work account. | 5 / 0 | **2.85** | 2.48 | est. 2.0 | 17.07 | 19.92 (gate) | 20.82 | 0.90 at gate |
| v3 | His own posts hand you the guesses. | 7 / 0 | 3.99 | 3.47 | 2.712 | 21.02 | 23.73 | 24.78 | 1.05 |
| v4 | Turn his team, his dog and the company's founding year into guesses. | 12 / 1 | 6.84 | 6.24 | 4.848 | 24.98 | 29.83 | 30.71 | 0.88 |
| v5 | His angling forum was breached. | 5 / 0 | 2.85 | 2.48 | 1.992 | 30.91 | 32.90 | v6 33.21 | 0.31 |
| v6 | The same password opens his work account. | 7 / 0 | 3.99 | 3.47 | 2.376 | 33.21 | 35.59 | 36.64 | 1.05 |
| **f1** NEW | Now it's your reused password. | 5 / 0 | **2.85** | 2.48 | est. 2.0 | 36.74 | 39.59 (gate) | 39.94 | 0.35 at gate |
| v9 | Did you start this sign-in? | 5 / 0 | 2.85 | 2.48 | 1.560 | 42.77 | 44.33 | 45.87 | 1.54 |
| **n5** NEW | A prompt you didn't start means someone has your password. | 10 / 0 | **5.70** | 4.95 | est. 4.2 | 46.07 | 51.77 (gate) | 52.46 (Chidi 53.00) | 0.69 at gate |
| v10 | One password per account, kept in a manager. | 7 / 1 | 3.99 | 3.77 | 3.576 | 59.91 | 63.49 | 64.33 | 0.84 |
| only | The only security awareness training where you play the attacker first. | 11 / 0 | 6.27 | 5.45 | 4.752 | 65.33 | 70.08 | split 70.66 | 0.58 |
| cta | Learn on Hacktivity.co.uk. | 3 / 0 | 1.71 | 1.48 | 3.048 | 70.96 | 74.01 | 74.875 | 0.87 |

M16 ceilings: `only` 5.03 s (6.33 − 1.0 − 0.3), `cta` 3.61 s (4.22 − 0.3 − 0.3); both clips fit. Fallback: one beat moves between stage 1 and stage 2, stage 1 keeps at least 5.0 s of chip reading.

Clearances: Nilesh's last word ends at take 17.25 (shot 5.15); the L-cut carries the audio to 5.30, then silence. v1 at 5.40 starts 0.25 s after the last word. v6 ends 35.59; f1 starts 36.74. f1 gate end 39.59; v9 at 42.77. n5 gate end 51.77; Chidi heard from 53.00 (1.23). Chidi ends 58.82; v10 at 59.91 (1.09). No narrator over verdict buttons: none are in frame anywhere (t06 hides them; no other shot shows them).

**Reserve lines (M4).** Voiced only if the clip is over its gate.
- t1r "Reuse one password and one breach opens the rest." 9 words, 0 stops: rate 5.13; same fit as t1. (scn `:375`)
- t2r "Get in as Colin." 4 words: rate 2.28; fits 3.96.
- f1r "Now it's yours." 3 words, 0 stops: rate 1.71; fits 3.30 with 1.2 s to spare. Caption "Now it's yours." [15].
- n5r "Didn't start it? Someone has your password." 7 words, 1 stop: rate 3.99, stops 3.77; fits 6.59.

## Captions (each line at most 28 characters)

| Cue | Caption |
|---|---|
| hook (burned, bar masked) | cue 1 (shot 0.19–2.27) "Most passwords" [14] / "aren't cracked." [15]; cue 2 (2.51–5.00) "They're guessed, reused" [23] / "or handed over." [15]. Edges from silencedetect: sentence 2 at take 12.29–14.34, sentence 3 at 14.58–17.25 |
| v1 | "Hacktivity Cyber Aware:" [23] / "Security awareness training" [27] / "you can play." [13] |
| t1 | "A password reused elsewhere" [27] / "is a free way in." [17] |
| t2 | `onCard: "hide"`: the red card shows the same words |
| v3 | "His own posts hand you" [22] / "the guesses." [12] |
| v4 | "Turn his team, his dog" [22] / "and the company's founding" [26] / "year into guesses." [18] |
| v5 | "His angling forum" [17] / "was breached." [13] |
| v6 | "The same password opens" [23] / "his work account." [17] |
| f1 | "Now it's your" [13] / "reused password." [16] |
| v9 | "Did you start this sign-in?" [27] |
| n5 | "A prompt you didn't start" [25] / "means someone has" [17] / "your password." [14] |
| Chidi (burned, all aspects) | cue 1 (edit 53.00–56.94, shot 0.54–4.48, bubble page 1): "Right, sorted. New one's" [24] / "on a sticky note on my" [22]; cue 2 (56.94–59.41, shot 4.48–6.95, bubble page 2): "screen so I don't forget it." [28] / "Owt I should flag?" [18]. CA caption style, lower third; no narrator caption in the shot |
| v10 | "One password per account," [26] / "kept in a manager." [18] |
| only, cta | `onCard: "hide"`; card lines "The only security awareness" [27] / "training where you play" [23] / "the attacker first." [19]; plate "Learn on Hacktivity.co.uk" [25] |
| Cards | open "Passwords" [9] / "Tarrowby Logistics" [18]; red "Get into Colin's" [16] / "work account." [13]; blue "Lock your own account down" [26] |
| Inset chip | "REUSED PASSWORD" [15] |
| Also inside | "Also inside:" [12]; "Passkeys beat passwords" [23]; "Fake IT messages" [16]; "Three random words" [18] |

`.srt` cast cues: Nilesh (hook, as the burned caption), Chidi (as the two burned cues).

## Insets (M15)

| Shot | Aspect | Source | Scale | Placement | Time | Chip |
|---|---|---|---|---|---|---|
| lands | 16:9 | t02 frame, x 668–1252, y 690–785 (the red reuse row after the 14 px shift; pinned on take 43.7) | 3 (1752 × 285, row text about 42 px) | top-centre, output y about 60–345, above the caption footprint; over the notice boxes, not over the struck-through guesses (output y 444–704) | shot 1.57 to the end (edit 32.28–36.64) | "REUSED PASSWORD" |
| lands | 9:16, 1:1 | t02b frame, the red reuse row (pin the rectangle on a still of t02b after its own red frame) | 2 (about 28 px text) | top of frame, above the caption footprint | as 16:9, from t02b's red frame + 0.1 | "REUSED PASSWORD" |

## Also inside (S5)

Text row on the close, stage 1; no VO refers to it; one to a line in 9:16 and 1:1.
- "Passkeys beat passwords": scn `:419` to `:421` (passkey option), `:604` (sign-in ladder).
- "Fake IT messages": scn `:288` to `:293` (from "Tarrowby IT Service Desk"), `:571` to `:574` (flip text).
- "Three random words": scn `:323` to `:349` (`e9_passphrase`), `:346` "Length and unpredictability beat complexity rules."
Not used: "Sticky notes on screens" (Chidi's beat already shows it), "Sign-in number requests" (overlaps Fake IT messages).

## Close card (layout C, as ca20 r8 "Close card")

```json
"ca": {
  "name": "Passwords",
  "cta": "Learn on Hacktivity.co.uk",
  "wordmark": ["HACKTIVITY", "CYBER AWARE"],
  "layout": { "1:1": { "mark_y": 0.14 } },
  "only": ["The only security awareness", "training where you play", "the attacker first."],
  "only_pos": "top",
  "alsoInside": ["Passkeys beat passwords", "Fake IT messages", "Three random words"],
  "timing": { "slide_end": 0.4, "shrink_end": 0.8, "text": 0.8, "url": 0.9, "tag": 1.0 },
  "stages": { "split": 6.33 }
}
```
No `ca.tagline` (the old "Play the attack · Learn to stop it" is replaced by the `only` line). Stage 1 top to bottom: mark, the `only` lines, "Passwords", "Also inside:", chips. Stage 2: mark, name (same position), plate. Pass test as ca20 r8: mark-to-`only` gap 24 px smaller than `only`-to-name gap (≥48 px); name type ≥1.25× the `only` size; ≥16 px between any pair; 1:1 `mark_y` 0.14; the name does not move at the split; CA0 judges the stage 2 space. Six stills (3 aspects × 2 stages) on the real edit list. Layout C code exists (a9d4087df, 782b46782; gate cleared 28 Nov per CA_RESUME).

## Scale table (whole numbers only)

| Shot | 16:9 | 9:16 | 1:1 |
|---|---|---|---|
| hook | 1 (portrait and masked bar; the close "x" at x 1876–1902, y 18–42 stays in frame: accepted) | 1.125 (540 × 960 window, cx about 1320 on Nilesh; mask and caption inside) | 1 (window x 780–1860) |
| topic, build | 2, window x 480–1440, **y 262–802** (guess rows 470–600 and the reuse row 705–772 in; the buttons and the "N to go" counter, from y 802, out; the notice boxes at the top edge are acceptable). Row text 28 px: **accepted by the owner at 2x (29 Nov)** | 1.125 on t02b (16 px text; the captions carry the words) | 2 on t02b (row content x 720–1200 fits a 540 window); 28 px, accepted as 16:9 |
| lands | 2, window x 480–1440, **y 248–788** (the panel sits 14 px higher from take 43.5), plus the inset | 1.125 on t02b, plus the inset | 2 on t02b, plus the inset |
| research | 2 on the posts column (post text about 24 px: accepted, the captions carry it and the shot is the 3.96 s of T9 footage) | 1.125 (t02b) | 2 (t02b) |
| flip | 2 (window x 480–1440, y 160–700: heading y 215, push card y 387–565, its caption line y 587, 32 px; the tab strip at y 153 is above the window) | 1.125 (t02b) | 2 (t02b) |
| list | t06 at 2, window x 500–1460, y 130–670 | **t06 (wide) at 1.6875** (a real 3x of the source: the 360 × 640 window fills 1080 × 1920), window x 480–840, y 130–770 (the panel frame at x 483, the list column x 515–815; the reader's text starts at x 843, so the window stops short of it: from x 505 to 865 it cut "Select a message…" to a sliver "Sel"; row text about 15 px source, so about 45 output px, over M18's 32) | t06 at 2, window x 505–1045, y 130–670 |
| card | **t06 at 3**, window x 712–1352, y 130–490 (card x 838–1226, y 145–345, about 48 px text; the tab strip, y < 90, is outside) | **t06b at 1.125** (a real 2x), window x 700–1240, y 22–982 (the narrow panel is x 683–1237, y 22–918 and the card x 950–1205, y 150–430, so the card sits in the top third, above the caption footprint, and the list column x 712–930 shows whole; from x 820 to 1360 the window cut the list and showed a 240 px black strip right of the panel; card rows about 14 px source, so about 28 output px, the title about 48) | **t06b at 2**, window x 700–1240, y 150–690 |
| chidi | 2, window x 100–1060, **y 270–810** (Nilesh's head at y 283 in; bubble y 460–545; Chidi and Fatima y 570–730; the player x 930–990 in) (M2) | 1.125 | 2 |
| rows | **t04 at 2**, window x 500–1460, y 130–670 (the tally at y 105–122 is out) | **t04 (wide) at 1.6875** (a real 3x), window x 480–840, y 130–770 (rows about 45 output px, as `list`) | **t04 at 2**, window x 505–1045, y 130–670 |
| cards, close | full frame | full frame | full frame |

Zoom numbers on the 9:16 and 1:1 rows are relative to the full frame fitted to 1080 wide (0.5625), so the real multiple of the source is zoom ÷ 0.5625: 1.125 is 2x, 1.6875 is 3x. Output text size is source size × that multiple. Confirm every t06/t06b window on a still of the real take before the edit list is built: the card's position in t06b is taken from t04b's layout (measured on its 08:12 card, R4) and may differ by a few pixels. The 9:16 card rows (about 28 px) are accepted as the 28 px guess list is; add the M15 inset of the card rectangle at 2x, chip "02:40 SIGN-IN" [13], only if the real t06b still shows the Time or Location rows under about 24 px.

## Takes

| Take | Status | Entry state | Actions | Feeds | Hazards |
|---|---|---|---|---|---|
| t01_nilesh_hook | valid | as recorded (`player-sprite` female_office_worker_v2 logged) | — | hook | bar masked; "Welcome to the Tarrowby exercise." is before the in point |
| t02_attack_run / t02b | valid | as recorded (no `player-sprite` mark: the panel hides the player; `lint-edit.mjs` reads the marks only to catch `cliffe_schreuders`, so a take with no mark passes and no re-take is needed) | — | topic, research, build, lands, flip | never show the brief or scope note ("authorised exercise", "red team", scn `:5`, `:481`, `:584`) |
| t04_defend_list | valid | as recorded (no sprite mark, as t02) | — | rows | "0 of 8 sorted" cropped by the window; its card (the 08:12 genuine prompt `e9_push_own`) is **not** used |
| t04b_defend_list_narrow | not used in this cut | — | — | — | truncates the row text ("A passwo…") |
| **t06_push_unstarted** | **NEW** | `BE_SPRITE=female_office_worker_v2 tools/video/takes/run-take.sh ca09 t06_push_unstarted "--set episode_e9_passwords_state={\"done\":[\"brief\",\"osint\",\"guess\",\"flip\"]} --set guess_e9_landed=true" "--hide-hud --zoom-step 1"` (the defend entry, as t04). Setup as t04 (`makeSetup(false)`), `DEFEND_HIDE_CSS`, then add `.triage-client .tri-verdicts, .triage-client .tri-actions, .triage-client .tri-progress { visibility: hidden !important; }` (visibility, so nothing reflows; `.tri-actions` also hides the verdict bar's empty box and border) | 1. `Open the inbox`, `Start`; list up; hold 3.0 s with the pointer parked off the panel. 2. Hover the Question rows 4 to 8 as t04 does (about 4.5 s), no card open (spare; rows cut from t04). 3. Move to the row matched by **/02:40/** (`mouseClick` target `.mail-row` with `/02:40/`, never `/Sign-in prompt/`, which matches 08:12) and dwell **4.0 s** without clicking. Before the pointer arrives, give the 02:40 row keyboard focus (`.focus({ focusVisible: true })`, no click; the rows are `<button>`s, so no `tabIndex` is needed) so the gold focus ring leaves the 08:12 row; throw unless `document.activeElement` is that row and its computed `outline-style` is not `none` (the 3 px `:focus-visible` ring, `inbox-triage-minigame.css:331`), and log the mark `focus-0240`. 4. Click that row; hold the card **8.5 s** with the pointer parked on the 02:40 row itself (so no other row lights inside the 16:9 card window) and assert that it is there. Nothing else pressed; no Esc; drop t04's 8 s hold and the verb hovers. | `checkSprite(page, mark)` at setup: writes the `player-sprite` mark and throws unless the key is `female_office_worker_v2`. Marks: hide-applied, list-up, rows_hover_start, rows_hover_end, hover-0240, click-0240, card-open, hold-end. Asserts (computed style, not the house `visible()` helper, which counts `visibility: hidden` elements as visible because they keep an `offsetParent`): after list-up, require at least one `.tri-progress` and throw unless every one has `getComputedStyle(el).visibility === "hidden"`; detect the card with t04's `waitVisible`; before `card-open`, throw unless the card text has "02:40", "outside the UK" and "Windows PC"; after `card-open`, require at least one `.tri-verdict` and throw unless every one, and `.tri-actions`, computes to hidden | list, card (16:9; also 9:16 and 1:1 list) | the hidden rows leave empty space under the card (intended); the 02:40 hover must be visible in frames (R2 saw no cursor in t04, only a lighter row) |
| **t06b_push_unstarted_narrow** | **NEW** | as t06, narrow panel (`makeSetup(true)`), same CSS, sprite check and asserts | as t06 | card (9:16, 1:1) | card text wraps ("you@tarrowby.exa / mple" at 560 px): acceptable, not the point of the shot |
| t05_chidi_note | valid | as recorded (`player-sprite` logged) | — | chidi | bubble pages at take 14.6; both pages inside the shot |
| t03_nilesh_flip | retired from this cut | — | — | — | — |

Commit the take scripts before running them. In and out points for `list` and `card` are pinned from t06's frames after the take, not from its marks.

## Notes for the edit

- **Never on screen or spoken:** "N of 8 sorted", the brief and scope note, the verdict buttons, any result or debrief page, the "Welcome to the Tarrowby exercise" bar.
- Hook mask colour: sample the bar's own background; the bar is semi-transparent, so the flat mask cuts Nilesh's belt and hands at y 892 (accepted). Caption in the CA style, lower third, inside the masked band.
- Flip join from `flip` into `blue_card`, 12 to 16 frames inside the card. f1 ends 0.35 s before the cut at the gate.
- Chidi caption: burned, two cues on the bubble's page turn; the bubble stays (it is the game's own).

## Truth check

- Hook: Nilesh ink `:52` (sentences 2 and 3).
- t1: scn `:616` ("a password reused somewhere else is a work account for free") and ink `:37` ("a reused one is a free way in").
- Red card and t2: target Colin (scn `:503`); the reuse lands on "work" (scn `:534`).
- v3: Colin's posts (scn `:657`, `:699`, post ids `post_mather_team`, `post_mather_pet`, `post_mather_forum`).
- v4: pattern slots team/pet/year (scn `:510` to `:528`); founding year 1994 (scn `:737`).
- v5, v6: reuse step "RiverReach Angling", landsOn "work", note "One breach of a small site opened the work account." (scn `:530` to `:536`).
- f1: scn `:586` ("You watched a reused password open a colleague's account. Here is the other end: your own phone") and `:588` ("Someone has a password of yours, from a breach of a site you forgot you used").
- Flip: scn `:586` to `:588`; aftermath item `fa_push_flood` 02:40 (scn `:553` onward).
- v9: the card heading "Are you trying to sign in?" (scn `:269`).
- n5: scn `:280` ("A sign-in prompt at 02:40 … means someone has your password") and `:588` (flipDefenderLine).
- v10, the lesson: Nilesh ink `:45` ("Use a different password for every account and keep them in a manager"); scn `:595`, `:600`.
- Chidi: scn `:1104` to `:1125` (the sticky-note exchange).
- S2 search over the script's own text: no audit, authoris, booked, test, scope, red team, pen test, exercise, engagement, assessment in VO, captions, cards or chips. Attacker imperatives: t2 and the red card, v4.
- S6: no choice buttons in frame anywhere; the list and card show the situation only.

## Owner questions

None open. Ruled 29 Nov: the t06/t06b CSS hide with asserts (take staging), the wide take for 9:16 list and rows, the burned caption on Chidi's paged bubble, 28 px guess-list text at 2x with the "REUSED PASSWORD" inset, the red card retitle, and f1 as the fourth new line.

## New narrator lines to voice (exact text)

- **t1** "A password reused elsewhere is a free way in."
- **t2** "Get into Colin's work account."
- **f1** "Now it's your reused password."
- **n5** "A prompt you didn't start means someone has your password."

Reserves t1r, t2r, f1r, n5r only if needed. Kept as voiced: v1, v3, v4, v5, v6, v9, v10, batch `only` and `cta`. Retired (voiced, unused): v1b, v1c, v2 (the `only` line now says "attacker first"), v8 (T8 filler list), v11 (old tagline CTA).

## Changes since R1/R2

| Finding | Change |
|---|---|
| R2 B1, R1 M1 (card shot cannot hide the buttons or the tally by crop) | Owner ruling: t06/t06b hide `.tri-verdicts` and `.tri-progress` with `visibility: hidden` plus asserts. Card windows are R1's (16:9 t06 3x; 9:16 t06b 1.125; 1:1 t06b 2x) |
| R1 M2 (9:16 list and rows show the tally) | `list` now from t06 (count hidden), 9:16 on the wide take at 1.6875. `rows` stays on t04, wide, all aspects |
| R2 M2 (t04b infeasible and truncates rows) | Owner ruling: the wide take for 9:16 (t06 for `list`, t04 for `rows`) at 1.6875; t04b dropped |
| R1 m3 (v9's "this" ambiguous) | t06 dwells 4.0 s on the 02:40 row before the click; `list` is cut from that dwell |
| R1 m4 (row index) | t06 matches the row by /02:40/, asserts "02:40", "outside the UK", "Windows PC", parks and checks the pointer |
| R2 m4 (sprite markers) | t06/t06b call `checkSprite` with `BE_SPRITE=female_office_worker_v2`. Checked `lint-edit.mjs` (`ownerSpriteUntil`): a take with no marker passes, so t02, t02b and t04 need no re-takes |
| R2 M1 (topic overlaps build) | `topic` 9 beats, t02 30.07–36.00 (pinned: first "did not work" at 36.1); t1 shortened to "A password reused elsewhere is a free way in." (9 words); the freed beat goes to `flip` (5 beats, 49.70–53.00, pinned) |
| R2 M3 (rows never reach row 8) | `rows` t04 11.90–16.51; pinned row 8 hover at 15.8–16.9, so it holds for the last 0.71 s; shot text corrected to rows 5 to 8 |
| R2 M4 (music start) | Music block added: start 1.088, offset 0.3856, gain -5, duck -10, fade 2.5; track events listed |
| R2 M5 (Chidi's paged bubble, timings) | Owner ruling: burned caption, two cues on the page turn (pinned at take 14.6). In 10.12, out 17.37; speech pinned at 10.66–16.48 (edit 53.00–58.82) |
| R2 m1 (v1 against the hook tail) | v1 cue 5.40 (tail 0.42) |
| R2 m2 (`audio.post`) | Stated in the hook row: `audio.post` 0.3 must be in the edit list |
| R2 m3 (hook mask) | Mask colour from the bar's background; the cut through Nilesh's hands and the close "x" accepted and noted |
| R2 m5 (guess-list text 28 px) | Owner ruling: accepted at 2x; "REUSED PASSWORD" inset of the red row on `lands` (16:9 3x; 9:16 and 1:1 2x of t02b) |
| R2 m6 (buttons and counter in frame) | Windows y 262–802 (topic, build) and 248–788 (lands) |
| R2 m7 (research text) | Accepted, noted in the scale table |
| R2 m8 (Chidi window cuts Nilesh) | y 270–810, checked on a frame of t05 at 13.0 |
| R2 m9 (focus ring on 08:12) | `list` from t06 with the ring and the hover on 02:40; the take focuses the row and asserts it (R3 M1) |
| R3 B1 (asserts would always throw) | Asserts use computed `visibility`, run after the elements exist, and require at least one element |
| R3 M1 (ring may stay on 08:12) | The take focuses the 02:40 row before the pointer arrives and throws unless it holds focus with its outline drawn |
| R3 m1 (empty verdict box) | `.tri-actions` hidden as well |
| R3 m2 (pointer hover in the card window) | Pointer parked on the 02:40 row during the card hold |
| R3 m3 (Chidi first frame) | Chidi in 10.12, out 17.37 |
| R3 timing drift | t1 tail 0.60 |
| R4 B/M/m (see `ca09_trailer_script_r2_review_R4.md`) | R3 fixes confirmed. Residuals ruled: 9:16 list text is 45 px (the 25 px was a zoom-unit slip), 9:16 card rows 28 px accepted. M1: 9:16 and 1:1 card windows x 700–1240, y 22–982 and y 150–690. m1: 9:16 list and rows windows x 480–840. m2: t06 take uses a real `focus()` on the `<button>` row plus a `:focus-visible` fallback. m3: stale R2 M5 row corrected |
| R1 m1 (red card untrue, doubles t2) | Owner ruling: red card "Get into Colin's" / "work account.", t2 `onCard: "hide"` |
| R1 m2 (silent seat change) | Owner ruling: new line f1 "Now it's your reused password." over `flip` (reserve f1r "Now it's yours."); fourth new TTS line |
| R1 m5 (n5 citation) | n5 cites scn `:280` and `:588`; dink `:25` dropped |
| v5/v6 gap 0.25 s (under M3's 0.3 s; not raised) | v6 cue 33.21 (gap 0.31) |
| R2 hook-tail cue | v1 at 5.40, as m1 |
