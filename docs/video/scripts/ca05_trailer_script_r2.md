# ca05 trailer script, round 2 (Fake sign-in pages): the copy at the address you chose

Status: script round 2, revised after reviews R1 (sell and truth), R2 (silent viewing and timing) and R3 (delta, B0 M2 m4 n5, all M and m fixed here), 29 Nov 2026. Not voiced (t1, n1, n2, n3, n4, n5), new takes not recorded (t02b_research_narrow, t03b_page_builder_narrow_v3, t05c_pages_sso, t05d_pages_sso_narrow), not rendered. Length **73.50 s** at the M3 gates.

Sources: `scenarios/ca05_signin_pages/scenario.json.erb` ("scn"), `scenarios/ca05_signin_pages/ink/niamh_doherty.ink` ("niamh"), the takes in `~/video-takes-local/ca05/takes/`, narrator clips in `~/video-takes-local/ca05/vo/Sulafat_v2/trim/`, batch clips in `~/video-takes-local/ca_batch/vo/Sulafat_v2/trim/`. Music grid `tools/video/edits/music/quietly_cinematic_75.json`. Layout follows `ca03_trailer_script_r2.md`; the close follows ca20 r8 layout C.

**Timing source.** Take marks lag the picture by up to 1.8 s on this episode, so no time below comes from a mark. Every take time was pinned on 29 Nov from a full decode (`ffmpeg -i <take> -ss <t>`, seek after the input) with frame-to-frame pixel difference, and the change frames were viewed: t03_page_builder_v3 at 6.5, 8.0 and 9.2; t02_attack_run at 44.70, 46.50 and 54.27; t07_darren_prompt at 8.0. Times are the first frame that shows the change. Shots from takes not yet recorded are marked **verify on stills**: the build agent pins their cuts, rectangles and footprints the same way before writing the edit list.

## Owner rules in force

The trailer stands alone as a sell for the training, narrator VO about the course throughout. Open on a strong in-game line cut to the 5.0 s cold-open limit; open card with v1. Define the topic in plain words over footage of it (T1). Chapter cards are title only. The first half is told in the attacker's terms (S2). Cast lines only if cached; no narrator over a cast line (0.2 s clear) and none while verdict buttons are on screen. One lesson, said once (T2). Close: the fixed "The only..." line under the wordmark (layout C) and an "Also inside" row, then "Learn on Hacktivity.co.uk". CA spoilers are fine except scores, tallies, verdicts and the debrief. The narration never says "kiosk". No "Break Escape" on screen, no real case, UK English, "Cyber Security" two words. Whole-number output scales only (9:16 at 0.5625, 1.125 or 1.6875); less zoom on NPC chats.

Owner rulings, 29 Nov (first set): Niamh's line has the game's dialogue bar masked and a burned caption, as on the ca08 hook. The new take t03b_page_builder_narrow_v3 is approved, avatar `female_office_worker_v2`.

Owner rulings, 29 Nov (after R1 and R2):
- The padlock line plays over a frame that shows the Padlock (the opened page); n4 plays over the list with the cursor on the chosen address.
- Build gaps: v4b at 25.33, n2 at 27.61, n2 dropped if it reads over 1.89 s.
- The narrow research take is approved: news column about 480 px, 3x on 16:9, 2x on 9:16 and 1:1, crop y 305–845, `BE_SPRITE=female_office_worker_v2`.
- t05c and t05d keep the address on one line (nowrap), checked on a still.
- The builder's "3 Score" tab is not shown: cropped where the scale allows, hidden by CSS in t03b_page_builder_narrow_v3 otherwise.
- Chips "Approving phone prompts" and "What your company publishes". No "password manager fills" claim. Row 1's body text is framed (R3: the page code draws it, so it will show).

## The thread, in one sentence

You copy Quayholt's sign-in page onto a look-alike address and send the link to Hana; then the same kind of page lands on you, padlock and all, and only the address bar gives it away.

## Shape

Darren about to sign in from an emailed voicemail link. The title. The topic line over the finished copy. Red card: you build it. The company's news gives the reason; you pick the service, the address and the padlock (T9: the builder is this episode's own image); you email the link; Hana replies that she'll sign in. Niamh hands you the other seat. Blue card. Five pages; the cursor rests on the one at the address you just chose (T4); it opens, padlock and all; the real one looks the same; the lesson over the magnified address bar. The close.

Seats: `full` for hook, open, topic; `attack` (tab ATTACKER) from red_card to reply; `full` on niamh; the flip join runs from niamh into blue_card; `defend` (tab DEFENDER) from blue_card to lesson; `full` on the close.

Chips are the edit's own labels: OFFICE (hook), PAGE BUILDER (topic, build), RESEARCH (research), THE EMAIL (send, reply), SIGN-IN PAGES (list, fake, real, lesson).

## Shot table

| Time (s) | Shot | On screen | How it serves the thread | Narrator (VO) | Game voice |
|---|---|---|---|---|---|
| 0.00–4.40 | hook | **t07_darren_prompt** (valid), in 5.72, out 10.12 · OFFICE · Darren at his desk, his bubble "Voicemail's come through by email. Signing in to hear it." whole and up for the shot (bubble 5.533 to 11.133 in the take) | the topic from inside the office (T6): an emailed link that asks for a sign-in | — | Darren: "Voicemail's come through by email. Signing in to hear it." (speech 0.30–4.10 in the shot; take 6.016–9.822) |
| 4.40–10.40 | open | Title card: Fake sign-in pages / Quayholt Insurance (6.00 s) | — | **v1** "Hacktivity Cyber Aware: Security awareness training you can play." | — |
| 10.40–15.50 | topic | **t03_page_builder_v3**, in 9.10, out 14.20 · PAGE BUILDER · the finished copy: Quayholt logo, "Session expired", email and password fields, padlock, address quayholt-sso.example (padlock in from take 9.000, so the page is complete from the first frame) | T1: what the thing is and what it costs, over the thing | **t1** NEW "A copied sign-in page catches your password." | — |
| 15.50–18.458 | red_card | Attack chapter card, title only: "You build the fake page" (2.958 s), tab ATTACKER; out cut on beat 28 | seat change | **v2** "First, you play the attacker." | — |
| 18.458–22.413 | research | **t02b_research_narrow** (new, approved; verify on stills), 3.955 s from the news page's first frame · RESEARCH · Quayholt's Company news in a 480 px column: "We are upgrading single sign-on this month..." then highlighted and "Noted" (about shot 2.2) | the cover story comes from the company's own news | **v3** "The company's own news gives you a reason." | — |
| 22.413–29.80 | build | **t03_page_builder_v3**, in 3.80, out 11.187 · PAGE BUILDER · the empty builder ("Not secure", "Blocked address"); Quayholt picked at take 5.100 (shot 1.30, trailer 23.71); quayholt-sso.example at 6.800 (shot 3.00, 25.41; the page fills in); "Show a secure padlock" at 9.000 (shot 5.20, 27.61; "Not secure" turns to the padlock). Inset from shot 2.80: the preview's address bar at 2x (source x 404–674, y 228–286), label ADDRESS BAR. The builder's step row is masked at 16:9 (x 398, y 164, w 488, h 37) and hidden by CSS in t03b v3 | the episode's own image (T9): the copy is built from three choices | **v4** "Build the page from ready-made parts." · **v4b** "Choose the address it would live at." · **n2** NEW "Add a padlock." | — |
| 29.80–32.96 | send | **t02_attack_run**, in 43.24, out 46.40 · THE EMAIL · the lower half of the compose form: the pretext's sign-on chip, the ask line, Link "Attach Sign-in page" turning to "Sign-in page — attached (tap to remove)" at take 44.667 (shot 1.43, trailer 31.23), Back and Send; the "Send as" row is above every window. The form is then still until the out point; the result panel first shows at take 46.500, three frames after the out point. At 16:9 and 1:1 the To row is out of frame; the v5 caption names Hana (accepted, R2 m4) | the link goes out | **v5** "Email the link to Hana." | — |
| 32.96–36.915 | reply | **t02_attack_run**, in 53.40, out 57.355 · THE EMAIL · the reader pane only: "Select a message to read it.", then from take 54.233 (shot 0.83) "Re: Action needed: sign in again", from Hana Novak, "Thanks, I'll sign in through that link." The flip panel arrives at take 57.467, after the out point | the attack lands | **n1** NEW "Her password is yours." | — |
| 36.915–41.80 | niamh | **t04_niamh_flip**, in 11.60, out 16.485 · Niamh's person-chat portrait; game bar masked by a band, burned caption (owner ruling). The take's next screen change is at 16.933 | the seat change, said by a colleague | — | Niamh, sentence 2 only: "Now take the other seat and check the pages that land behind links like yours." (`ff87c699`; take speech 11.904–16.107, shot 0.30–4.51) |
| 41.80–45.10 | blue_card | Flip join niamh to blue_card (12 to 16 frames inside the card), then the defend chapter card, title only: "Now it lands on you" (3.30 s), tab DEFENDER | seat change; the game's own flip heading (scn `:404`) | **v8a** "Five pages, each behind a link." | — |
| 45.10–49.70 | list | **t05c_pages_sso** (new; verify on stills), the 4.60 s ending at the open-1 screen change · SIGN-IN PAGES · five rows, quayholt-sso.example at the top; the cursor arrives on row 1 by about shot 1.0 and rests there until the cut; "0 of 5 sorted" and the verdict row hidden by CSS | the same trick, now arriving (T4): the row under the cursor is the address the viewer chose | **n4** NEW "One sits at the address you chose." | — |
| 49.70–53.90 | fake | **t05c**, row 1 ("From an email: 'Your session has expired'") opened at the cut · SIGN-IN PAGES · the page: "Quayholt Single Sign-On", Work email, Password, Sign in; the browser bar with the "Padlock" and "Certificate" buttons and, on its own line, https://quayholt-sso.example/login?return=mail; row 1's body line ("Your session has expired for security reasons. Sign in again to carry on. This is a secure page: look for the padlock in your address bar.") is drawn between the heading and the fields (`triage-kinds.js` `page()`, `.tri-page-text`) and stays in frame. Inset from shot 0.3: the browser bar (Padlock button and address) at 2x, label ADDRESS BAR | the padlock beat over a page that shows the Padlock (S6) | **v8b** "Every one has a padlock." | — |
| 53.90–57.85 | real | **t05c**, row 2 ("From your bookmark: Quayholt sign-in") opened at the cut · the same heading, fields, button and Padlock, address https://sso.quayholt.example/login on one line; the "Try your password manager" button is in frame and never pressed | S6: the hard item; the look proves nothing | **n5** NEW "The real one looks the same." | — |
| 57.85–63.85 | lesson | **t05c**, row 1 reopened at the cut · inset from shot 0.0: the address line at 3x, label ADDRESS BAR; no verdict row, no tally | **the lesson** (T2), over the thing it names | **n3** NEW "Before you type a password, read the address bar." | — |
| 63.85–69.875 | also | `ca-close` stage 1, layout C: wordmark HACKTIVITY / CYBER AWARE, the `only` lines under it, "Fake sign-in pages", "Also inside:" and three chips (6.025 s); out cut on beat 106 | the course claim, and breadth | **only** (batch clip), cue +0.9, `onCard: "hide"` | — |
| 69.875–73.50 | close | `ca-close` stage 2: the mark, the name, plate "Learn on Hacktivity.co.uk" (3.625 s) | the call to action | **cta** (batch clip), cue +0.2, `onCard: "hide"` | — |

Total **73.50 s**: 4.40 + 6.00 + 5.10 + 2.958 + 3.955 + 7.387 + 3.16 + 3.955 + 4.885 + 3.30 + 4.60 + 4.20 + 3.95 + 6.00 + 6.025 + 3.625. Inside 70 to 75 s with 1.50 s in hand. Hook 4.40 s (limit 5.0). Research 3.955 s; the builder (topic and build, 12.487 s) is the episode's own image (T9).

The build shot keeps its in-point at take 3.80 after the cut moved to the beat (22.413), so the three picks land 0.087 s earlier in trailer time than in the first draft: the address at 25.41, the padlock at 27.61. v4b (25.33) now leads the address pick by 0.08 s and n2 (27.61) starts on the padlock frame.

## Narrator fit

Cue start = shot start + 0.2, except where a line waits for its action (build, reply) and `only` (+0.9). Measured lines use the clip; new lines are gated on M3's longer read.

| Line | Text | Words / stops | Rate read | Stops read | Audible s | Cue start | Cue end | Next cut or voice | Tail s |
|---|---|---|---|---|---|---|---|---|---|
| v1 | Hacktivity Cyber Aware: Security awareness training you can play. | 9 / 1 | 5.13 | 4.76 | 5.112 | 4.60 | 9.71 | 10.40 | 0.69 |
| **t1** NEW | A copied sign-in page catches your password. | 7 / 0 | **3.99** | 3.47 | gate | 10.60 | 14.59 | 15.50 | 0.91 |
| v2 | First, you play the attacker. | 5 / 1 | 2.85 | 2.78 | 2.400 | 15.70 | 18.10 | 18.458 | 0.36 |
| v3 | The company's own news gives you a reason. | 8 / 0 | 4.56 | 3.96 | 2.544 | 18.658 | 21.20 | 22.413 | 1.21 |
| v4 | Build the page from ready-made parts. | 6 / 0 | 3.42 | 2.97 | 2.328 | 22.613 | 24.94 | v4b 25.33 | 0.39 gap |
| v4b | Choose the address it would live at. | 7 / 0 | 3.99 | 3.47 | 1.968 | 25.33 | 27.30 | n2 27.61 | 0.31 gap |
| **n2** NEW | Add a padlock. | 3 / 0 | **1.71** | 1.49 | gate | 27.61 | 29.32 | 29.80 | 0.48 |
| v5 | Email the link to Hana. | 5 / 0 | 2.85 | 2.48 | 2.016 | 30.00 | 32.02 | 32.96 | 0.94 |
| **n1** NEW | Her password is yours. | 4 / 0 | **2.28** | 1.98 | gate | 34.06 | 36.34 | 36.915 (Niamh 37.215) | 0.58 |
| v8a | Five pages, each behind a link. | 6 / 1 | 3.42 | 3.27 | 2.760 | 42.00 | 44.76 | 45.10 | 0.34 |
| **n4** NEW | One sits at the address you chose. | 7 / 0 | **3.99** | 3.47 | gate | 45.30 | 49.29 | 49.70 | 0.41 |
| v8b | Every one has a padlock. | 5 / 0 | 2.85 | 2.48 | 1.728 | 49.90 | 51.63 | 53.90 | 2.27 |
| **n5** NEW | The real one looks the same. | 6 / 0 | **3.42** | 2.97 | gate | 54.10 | 57.52 | 57.85 | 0.33 |
| **n3** NEW (lesson) | Before you type a password, read the address bar. | 9 / 1 | **5.13** | 4.76 | gate | 58.05 | 63.18 | 63.85 | 0.67 |
| only | The only security awareness training where you play the attacker first. | 11 / 0 | 6.27 | 5.45 | 4.752 | 64.75 | 69.50 | 69.875 | 0.37 |
| cta | Learn on Hacktivity.co.uk. | 3 / 0 | 1.71 | 1.48 | 3.048 | 70.075 | 73.12 | 73.50 | 0.38 |

Build gaps: v4 to v4b 0.389 s, v4b to n2 0.312 s, both over the 0.3 s floor. n2 has 29.80 − 0.30 − 27.61 = **1.89 s** of room.

v8b's 2.27 s tail sits on the opened fake page: time to read the page, the Padlock button in the inset and row 1's body line telling the reader to look for the padlock.

Ceilings for the batch clips (M16): `only.mp3` 4.825 s (6.025 − 0.9 − 0.3; the measured 4.752 leaves 0.37 s), `cta.mp3` 3.125 s (3.625 − 0.2 − 0.3). The card's text is up at 0.8, so `only` at +0.9 follows it. Fallback if either is re-voiced longer: move the split later by the overrun and take it from v8b's tail.

**Reserve lines (M4), each counted and gated.** Used only if the voiced clip is over its gate; never trimmed or sped up.
- t1r "Copied sign-in pages catch passwords." 5 words: rate 2.85; fits 4.90 with 1.75 to spare.
- n1r "Her password's yours." 3 words: rate 1.71.
- n4r "One is at your address." 5 words: rate 2.85.
- n5r "The real one matches." 4 words: rate 2.28.
- n3r "Read the address bar before you sign in." 8 words: rate 4.56; fits 5.80.
- n2 has no reserve: if it reads over 1.89 s, drop it and let the padlock change carry the beat.

**Clearances around cast lines.** Darren ends 4.10, v1 starts 4.60 (0.50). n1 ends 36.34 at the gate, Niamh starts 37.215 (0.88). Niamh ends 41.42, v8a starts 42.00 (0.58). No narrator line sits over a cast line or over verdict buttons (hidden in t05c and t05d; not in frame anywhere else).

**M17 re-time after voicing.** Each new-line shot is cut to lead 0.2 + clip + at least 0.8 tail, rounded to whole beats. Freed time goes first to the fake-page hold and the lesson hold; otherwise the cut shortens, staying at or above 70 s. The list shot keeps at least 1.0 s of cursor-at-rest before n4's words "the address".

## Beat table (M10)

Grid from `quietly_cinematic_75.json`: 91.02 bpm, beat 0.6592 s, track beat offset 0.155. Window start 27.183 is track beat 41 (27.182), so trailer beat k sits at k × 0.6592 (−0.001); trailer 0 is a downbeat (bar = 4 beats). Cuts snap where a beat lies within 0.1 s; five do. The rest are led by voice or take, by design.

| Cut | Shot in | Nearest beat (k) | Beat time | Offset s | Snapped |
|---|---|---|---|---|---|
| 0.00 | hook | 0 (bar) | 0.000 | 0.00 | — |
| 4.40 | open | 7 | 4.614 | −0.21 | no (hook limit 5.0, Darren ends 4.10) |
| 10.40 | topic | 16 (bar) | 10.546 | −0.15 | no (v1 tail) |
| 15.50 | red_card | 24 (bar) | 15.820 | −0.32 | no |
| **18.458** | research | 28 (bar) | 18.457 | 0.00 | yes, from 18.50 |
| **22.413** | build | 34 | 22.412 | 0.00 | yes, from 22.50 |
| 29.80 | send | 45 | 29.663 | +0.14 | no (n2 room) |
| **32.96** | reply | 50 | 32.959 | 0.00 | yes, from 32.95 |
| **36.915** | niamh | 56 (bar) | 36.914 | 0.00 | yes, from 36.95; the track's lift (track 64.10) falls at 36.917, on this cut |
| 41.80 | blue_card | 63 | 41.529 | +0.27 | no (Niamh's line) |
| 45.10 | list | 68 (bar) | 44.825 | +0.28 | no (v8a tail) |
| 49.70 | fake | 75 | 49.439 | +0.26 | no (n4 gate) |
| 53.90 | real | 82 | 54.054 | −0.15 | no |
| 57.85 | lesson | 88 (bar) | 58.009 | −0.16 | no |
| 63.85 | also | 97 | 63.942 | −0.09 | no: `only` would lose 0.09 s of tail |
| **69.875** | close | 106 | 69.874 | 0.00 | yes, from 69.90 |
| 73.50 | end | 112 (bar) | 73.830 | −0.33 | no (music fades from 71.0) |

Sections: the track's drop at 58.826 falls at trailer 31.64 (the send) and its lift at 64.10 at 36.92 (the cut into Niamh). The window ends at track 100.683, before the drop at 101.016.

## Captions (each line at most 28 characters; counts in brackets)

| Cue | Caption |
|---|---|
| v1 | "Hacktivity Cyber Aware:" [23] / "Security awareness training" [27] / "you can play." [13] |
| t1 | "A copied sign-in page" [21] / "catches your password." [22] |
| v2 | "First, you play" [15] / "the attacker." [13] |
| v3 | "The company's own news" [22] / "gives you a reason." [19] |
| v4 | "Build the page from" [19] / "ready-made parts." [17] |
| v4b | "Choose the address" [18] / "it would live at." [17] |
| n2 | "Add a padlock." [14] |
| v5 | "Email the link to Hana." [23] |
| n1 | "Her password is yours." [22] |
| Niamh (burned, bar masked) | cue 1 "Now take the other seat" [23] / "and check the pages" [19]; cue 2 "that land behind links" [22] / "like yours." [11]. Cue edge at the onset of "that", from the take's own audio |
| v8a | "Five pages," [11] / "each behind a link." [19] |
| n4 (list) | "One sits at the address" [23] / "you chose." [10] |
| v8b (fake) | "Every one has a padlock." [24] |
| n5 | "The real one looks the same." [28] |
| n3 | "Before you type a password," [27] / "read the address bar." [21] |
| only | `onCard: "hide"`; card lines "The only security awareness" [27] / "training where you play" [23] / "the attacker first." [19] |
| cta | `onCard: "hide"`; plate "Learn on Hacktivity.co.uk" [25] |
| Card titles | "You build the fake page" [23]; "Now it lands on you" [19]; open "Fake sign-in pages" [18] / "Quayholt Insurance" [18] |
| Insets | "ADDRESS BAR" [11] (build, fake and lesson) |
| Also inside | "Also inside:" [12]; chips "Approving phone prompts" [23], "Hover before you click" [22], "What your company publishes" [27] |

`.srt` cast cues: Darren's hook line; Niamh sentence 2. Each cue carries only the words heard.

Caption footprint (M18): on topic, build, fake, real and lesson the must-read content is the page's address bar, which sits in the upper third of every framing below; the caption stays at the bottom. On the list, n4's caption sits under the rows. On the fake page, the 2x inset must clear row 1's body line (if it renders) and the caption: placed on a t05c still. On reply, the reply line sits mid-frame at 3x; check one still per aspect.

## Also inside (S5)

Text row on `also`, no VO refers to it, stacked one to a line in 9:16 and 1:1.
- "Approving phone prompts": conceptPanel "It had passed Darren's password to the real sign-in, and the prompt on his phone was asking him to let that sign-in through" (scn `:421` to `:423`); Darren's bark "Password's in, and now my phone wants me to approve it. Fine to say yes?" (scn `:1312`). Cut from the footage under T3.
- "Hover before you click": concept card "Check where a link goes" (scn `:884` to `:886`).
- "What your company publishes": the reduce notes on Quayholt's public site, "Naming the sign-on system and its address on the public site tells an attacker exactly what page to clone..." (scn `:479`), "Publishing the address staff already trust..." (`:500`), "A public change notice hands the attacker a ready-made reason..." (`:514`).

## Close card (layout C, as ca20 r8)

```json
"ca": {
  "name": "Fake sign-in pages",
  "cta": "Learn on Hacktivity.co.uk",
  "wordmark": ["HACKTIVITY", "CYBER AWARE"],
  "layout": { "1:1": { "mark_y": 0.08 } },
  "only": ["The only security awareness", "training where you play", "the attacker first."],
  "only_pos": "top",
  "alsoInside": ["Approving phone prompts", "Hover before you click", "What your company publishes"],
  "timing": { "slide_end": 0.4, "shrink_end": 0.8, "text": 0.8, "url": 0.9, "tag": 1.0 },
  "stages": { "split": 6.025 }
}
```

No `ca.tagline` (the r1 "Play the attack · Learn to stop it" is retired). Stage 1 top to bottom: mark, `only` lines, name, "Also inside:", chips. The name keeps its place at the split. Layout C is coded on this branch (`tools/video/remotion/src/closeLayout.js`, `CaClose.tsx`); run its pass test from ca20 r8 "Close card" on this edit list: lint, then one still per aspect at each stage (six). `mark_y` is 0.08, not ca20's 0.14: this name is short (name type 80 px at 1:1), so at 0.14 the block only fits at 24 px and the lint warns under 32. R3 ran `closeLayoutC` with the test's font estimates: 1:1 at 0.08 gives 32 px, block bottom 997 of 1040, least clearance 16; 16:9 and 9:16 give 56 px. "What your company publishes" (27 characters) is the longest chip yet; it is one line in all three (about 630 px at 56 px, 350 px at 32 px, against 1728 and 972 available; the 16:9 row of three is 1718 of 1728 px, so a slightly wider real font drops the row to 48 px, which is fine). Still look at the 1:1 stage-1 still.

## Scale table (output scales, whole numbers only; source rectangles at 1920 x 1080)

The takes carry 20 px black letterbox bars (y 0–20 and 1060–1080): no window below reaches into them except the scale-1 builder shots, which are the whole frame.

| Shot | 16:9 | 9:16 | 1:1 |
|---|---|---|---|
| hook | 2, window x 250–1210, y 285–825 (bubble x 372–803, y 450–537; Darren x 548–628, y 557–730; the desk monitor whole) | 1.125, window x 330–870, y 90–1050 | 2, window x 330–870, y 380–920 |
| open, red_card, blue_card, also, close | card | card | card |
| topic | 2, window x 194–1154, y 200–740 (the preview x 404–944, y 225–662; the step row, y 168–197, is out) | 1.125 on the preview (t03b_page_builder_narrow_v3; step row hidden by CSS; verify on stills) | 2, window x 404–944, y 200–740 (t03_page_builder_v3; step row out) |
| research | 3 (t02b_research_narrow), a 640 x 360 window inside y 305–845 on the news column (verify on stills) | 1.125 (t02b), window 540 x 960 of the whole narrow browser panel (title bar to bottom edge, about y 90–1050; the 305–845 band is the 16:9 and 1:1 crop, a 960 window cannot sit inside it). Its top edge falls in the title bar and the tabs and address row stay in; the news text sits mid-window and the empty page area carries the caption (verify on stills) | 2 (t02b), window 540 x 540 at y 305–845 (verify on stills) |
| build | 1, whole builder (t03_page_builder_v3). Mask over the step row: x 398, y 164, w 488, h 37 (source px), colour #171d30 (the row's background, sampled at x 950, y 182; the tabs end at y 197 and x 881; R3 checked the row is flat colour within 3 RGB levels, so no seam shows). Inset: source x 404–674, y 228–286 at 2x (540 x 116), placed at output x 404–944, y 720–836, over the empty preview-pane area under the copy (the pane is x 404–944; the padlock slot and the 20-character address end at x 623) | 1.125 on the address chooser and padlock chip (t03b v3; step row hidden by CSS; verify on stills) | 1 (t03b v3; step row hidden); inset 2x (verify on stills) |
| send | 2, window x 486–1446, y 522–1062 (sign-on chip, Ask, Link, Back and Send; the pretext drop-down ends at y 521) | 1.125, window x 500–1040, y 116–1076 (To row in; "Send as" glyphs end at y 114, checked at take 44.70) | 2, window x 500–1040, y 522–1062 |
| reply | 3, window x 826–1466, y 170–530 (reader only; checked at take 54.27) | 1.6875, window x 836–1196, y 170–810 | 3, window x 836–1196, y 170–530 |
| niamh | 1 (M2), band over the bar | 1.125 | 1 |
| list, fake, real | 2, window about x 500–1460, y 110–650 (list and page together; t05c; verify on stills) | 1.125 (t05d; verify on stills) | 2 (t05d; verify on stills) |
| fake inset | browser bar (Padlock, Certificate, address line) at 2x, label ADDRESS BAR, placed clear of the body line and the caption (verify on stills) | 2x | 2x |
| lesson | as list; inset of the address line at 3x (about 420 x 24 source, 1260 x 72 out; verify on stills). If row 1's four-line body pushes the page down so the 1260 inset and the caption cannot both clear it, drop the inset to 2x (840 x 48) | 1.125 (t05d); inset 2x | 2 (t05d); inset 2x |

The reply and send windows keep out the attacker mailbox's own text: the header "Red-team analyst <analyst@...>" (x about 519–810, y about 84), the "Send as" row (y 100–114), and the seeded list row "Red team lead / Authorised exercise: Quayholt..." (x about 516–816, y about 243–290). Any reply window that crosses x 816 to the left fails S2. Check one still per aspect.

## Takes

| Take | Status | Entry state | Actions and marks | Feeds | Hides and hazards |
|---|---|---|---|---|---|
| t07_darren_prompt | **valid** (23 Nov) | as recorded | none | hook | bubble whole for the shot (5.533 to 11.133) |
| t03_page_builder_v3 | **valid** (29 Nov, new padlock and logo CSS) | fresh game, no flags; `BE_SPRITE=female_office_worker_v2 tools/video/takes/run-take.sh ca05_signin_pages t03_page_builder "" "--hide-hud --zoom-step 1"` | screen changes (full decode): 2.100 builder, 5.100 service, 6.800 address, 9.000 padlock; frame at 14.20 checked (builder open, padlock up) | topic, build | Score never pressed; the "N giveaways" counter hidden. The step row is in the recorded frame: cropped on topic, masked on build at 16:9 |
| **t02b_research_narrow** | **new, approved** (owner, 29 Nov) | fresh game, no flags. `setup()` off camera: kiosk, Start, Open the browser, note blk_staff, Signing in, note blk_sso and blk_itdesk (as t03's setup, stopping before Company news). `BE_SPRITE=female_office_worker_v2 tools/video/takes/run-take.sh ca05_signin_pages t02b_research_narrow "" "--hide-hud --zoom-step 1"` | narrow browser CSS (panel about 520 px, the news column about 480 px; find the browser's frame selector in the live DOM, as t03b did for the builder); hold the open browser 1.0 s; click Company news; hold 1.6 s on the loaded news page; click blk_news (highlight and "Noted" at about 2.2 s after the page loads); hold at least 2.5 s. Marks news-open, note-news, hold-end, end. Cuts from screen changes: in at the news page's first frame, out 3.955 s later | research, all three aspects | hide nothing extra (the research page has no S2 text: R1, R2). Check that the "Noted" state lands inside the shot and that no text line is sliced at the y 305 and 845 edges (16:9 and 1:1 crops); the 9:16 window takes the whole panel |
| **t03b_page_builder_narrow_v3** | **new, approved** (owner, 29 Nov) | same as t03: fresh game, no flags; `BE_SPRITE=female_office_worker_v2 tools/video/takes/run-take.sh ca05_signin_pages t03b_page_builder_narrow "" "--hide-hud --zoom-step 1"`, recorded after the 29 Nov padlock and logo CSS (a38a9ff88), saved as `t03b_page_builder_narrow_v3` | add `.lpb-steps { visibility: hidden !important; }` to the take's CSS (hides "3 Score" with the rest of the step row; layout unchanged). As t03: builder open, Quayholt, quayholt-sso.example, "Show a secure padlock", hold at least 5.2 s after the padlock shows; set cuts from screen changes, not marks | topic and build in 9:16 and 1:1 | panel 560 px wide; the address chooser and padlock chip inside 540 px; Score never pressed; step row hidden |
| t02_attack_run | **valid** (23 Nov) | as recorded | send 43.24–46.40 (attach 44.667; result panel 46.500, cut); reply 53.40–57.355 (opens 54.233; flip panel 57.467, cut) | send, reply | S2 crops above; the result panel ("It landed...", ticks) is never in the cut. Research no longer comes from this take |
| t04_niamh_flip | **valid** (23 Nov re-capture) | as recorded | in 11.60, out 16.485 (next change 16.933) | niamh | bar masked (the bar prints both sentences; only sentence 2 is heard) |
| **t05c_pages_sso** | **new** | as t05: `BE_SPRITE=female_office_worker_v2 tools/video/takes/run-take.sh ca05_signin_pages t05c_pages_sso "--set episode_e5_signin_pages_state={\"done\":[\"brief\",\"osint\",\"build\",\"write\",\"flip\"]} --set phish_sso_staff_attempts=1" "--hide-hud --zoom-step 1"`, a new script on `t05_pages_list.mjs`'s body that finds rows by text | list drawn, held at least 1.0 s; cursor to row 1 ("Your session has expired"), resting there at least 3.6 s before the click; open it, cursor still for 4.4 s, hold 5.5 s in all; open row 2 ("From your bookmark"), hold 4.5 s; reopen row 1, hold 7.0 s. Marks list, hover1, open1, open2, reopen1, end; cuts from screen changes. Never press a verdict or "Try your password manager", no Esc | list, fake, real, lesson (16:9) | CSS: the team tally badge (as t05); the "0 of 5 sorted" tally; the verdict row (Trust, Report, Delete) and its hints. Do **not** apply t05's `HIDE_CARD_TEXT`: row 1's body line is wanted. Address on one line: `.tri-browser-bar { flex-wrap: wrap }` and the `.tri-address` nowrap rule from `t05b_pages_list_narrow`'s NARROW CSS (own line, 17 px), checked on a still of rows 1 and 2. If it will not fit at 17 px, drop the font to 15 px; never let it wrap. Rows found by text, never by position |
| **t05d_pages_sso_narrow** | **new** | as t05c, with the t05 NARROW CSS (560 px) | as t05c | the same shots in 9:16 and 1:1 | as t05c: tally and verdicts hidden, card text shown, address on one line (nowrap, 17 px) checked on a still |
| t02_attack_run research window, t03_page_builder, t03b_page_builder_narrow (23 Nov), t05_pages_list default and listonly, t05b | **retired** for this cut | — | — | — | text too small for M18 (t02 research); old builder CSS; t05 opens the wrong row |

`BE_SPRITE=female_office_worker_v2` on every take. Commit take scripts before running them.

## Notes for the edit

- **Never on screen or spoken:** the brief and scope note ("authorised exercise", "red team"), the attacker mailbox's "Red-team analyst" header and seeded "Red team lead" email, the builder's Score step and its tab, the result panel with ticks, the "0 of 5 sorted" tally, the verdict buttons, any verdict or debrief line.
- **Flip into the blue card**: one flip per trailer, 12 to 16 frames inside the 3.30 s card; v8a at +0.2 starts mid-flip.
- **Music:** Quietly Cinematic (`PeaceFolk/Quietly Cinematic.mp3`, grid `quietly_cinematic_75.json`, 91.02 bpm, beat 0.6592 s), start 27.183 (the best 28-bar window), `length` 73.50, `gain_db` −5, `fade_out` 2.5. Beat table above.
- **Insets (M15):** rectangles of the take's own frame, integer scale, label ADDRESS BAR. The build inset is measured above; the fake and lesson insets are measured on t05c and t05d stills before the edit list.
- **Masks:** the niamh bar band, and the build shot's step-row mask at 16:9 (`masks` on the shot, `aspects: ["16:9"]`).

## Truth check

- Hook: Darren's ambient bark, cached (`165856df`, 4.70 s), in the t07 take.
- t1: conceptPanel "the password you captured on the lookalike page is the member of staff's real account" (scn `:419`, heading `:418`).
- Red card and v2: the attack seat sends one email to Hana (scn attack block, maxMessages 1); the builder is the attacker's tool (landing-page builder, Pretext, Build, Score, Send, Inspect).
- v3: the news line "We are upgrading single sign-on this month..." (frame-checked in t02); reduceNote "A public change notice hands the attacker a ready-made reason..." (scn `:514`); "What Hana is expecting" in the builder repeats it.
- v4, v4b, n2: only service, address and padlock are editable in the awareness profile; the take picks Quayholt, quayholt-sso.example and "Show a secure padlock" (frame-checked at take 9.20).
- v5, n1: the compose form sends to Hana Novak (Claims handler) (frame-checked at take 44.70); her reply "Thanks, I'll sign in through that link." (frame-checked at take 54.27); n1 rests on "the password you captured" (scn `:419`).
- Niamh: niamh `:52`.
- Blue card: flipHeading "Now it lands on you" (scn `:404`).
- v8a: defendIntro "Five pages are open, each from a link." (scn `:415`).
- n4 (list): row 1's url is https://quayholt-sso.example/login?return=mail (scn `:186`), the address the take picked. n4 claims only the address: the defend page ("Quayholt Single Sign-On", Work email, "Sign in") is not the page built in the first half ("Session expired", Q logo, "Sign in again"), and nothing on screen says it is.
- v8b (fake): every page has `"padlock": true` (scn `:187`, `:222`, `:253`, `:286`, `:321`); the opened page draws it as the "Padlock" button in the browser bar.
- n5: rows 1 and 2 share the heading "Quayholt Single Sign-On", the fields Work email and Password, the button "Sign in", the Padlock and the certificate issuer "Open Certs Ltd" (scn `:188` to `:198`, `:223` to `:233`). They differ in the address and in the body line (row 1 the long "session has expired" text, row 2 "Sign in with your Quayholt account."). "Looks the same" holds for the page's look; confirm on the t05c still that nothing else differs at a glance.
- n3 (the lesson): mondayCard "before you type a password, read the address bar" (scn `:412`); Niamh "Read the address bar before you type a password." (cached `262d6aff`).
- S6: row 1 has the company's heading, a padlock, a real certificate issued to its own address, and a body line that tells the reader to look for the padlock (scn `:184`; drawn as `.tri-page-text`, `triage-kinds.js` `page()`). A careful person who checks for the padlock signs in. The body line adds about four lines to the page: on the t05c still check that the 16:9 window (y 110–650) still holds the Sign in button and the "Try your password manager" button, and slide it down if not.
- S2 search over the script's own text (VO, cards, chips, tabs, captions, insets): no audit, authoris, booked, test, scope, red team, pen test, exercise, engagement or assessment. The in-game hazards are listed under "Notes for the edit" and kept out by the crops.
- Domains: every address in frame ends in `.example` (quayholt-sso.example, quayholt.example, sso.quayholt.example). No real-looking domain shows.

## New narrator lines to voice (exact text)

- **t1** "A copied sign-in page catches your password."
- **n2** "Add a padlock."
- **n1** "Her password is yours."
- **n4** "One sits at the address you chose."
- **n5** "The real one looks the same."
- **n3** "Before you type a password, read the address bar."

Six new lines. Reserves t1r, n1r, n4r, n5r, n3r (five) are voiced only if needed. Kept as voiced: v1, v2, v3, v4, v4b, v5, v8a, v8b, and the batch `only` and `cta`. Retired (voiced, unused): v1b, v1c ("This episode:"), v10, v10b ("Then a colleague asks."), v11 (replaced by `only` and `cta`).

## Owner questions

1. **No living-office end.** Settled: the cut ends on the lesson, then the close.
2. **The real-page beat (n5).** Settled: kept.

## Episode text changes requested

| Where | Text | Why |
|---|---|---|
| scn `:640` to `:641`, seeded mailbox email | From "Red team lead", subject "Authorised exercise: Quayholt Insurance" | S2 trade words in the attacker's mailbox, beside the reply every trailer wants to show; crops work today |
| attacker mail client header | "Red-team analyst <analyst@...>" | the same |

## Changes since R1/R2

| Finding | Change |
|---|---|
| R1 M1, R2 M2 (padlock line) | Owner ruling: R1's order. n4 over the list (45.30, cursor resting on row 1 by shot 1.0); v8b over the opened fake page (49.90), with a 2x inset of the browser bar showing the Padlock button. List 45.10–49.70, fake 49.70–53.90. t05c spec: cursor rests on row 1 at least 3.6 s before the click, then 4.4 s still on the open page |
| R2 M1 (build gaps) | v4b 25.33, n2 27.61, n2 drop threshold 1.89 s. With the build in-point kept at 3.80 after the beat snap, n2 starts on the padlock frame |
| R2 M3 (research text size), R1 n5 | New take t02b_research_narrow (owner-approved): 3x on 16:9, 2x on 9:16 and 1:1, crop y 305–845; entry state and actions in Takes |
| R2 M4, R1 m2 (address wraps) | t05c and t05d keep the address on its own line, nowrap at 17 px (15 px floor), checked on a still of rows 1 and 2 |
| R1 n6, R2 m6 ("3 Score" tab) | Topic windows start at y 200 (tab row out). Build at 16:9 is scale 1, so the step row is masked; t03b v3 hides it with CSS (`.lpb-steps`) |
| R1 m1 (fills claim) | Dropped from the real shot and the n5 truth line; "Try your password manager" is in frame, never pressed |
| R1 m3 (row 1 body) | t05c and t05d no longer hide `.tri-page-text`; the body line is framed if the still shows it, else dropped from S6 |
| R1 m4, m5 (chips) | "Approving phone prompts", "What your company publishes", citations `:479`, `:500`, `:514`; `:514` added to v3 |
| R2 m1 (`only` tail) | cue +0.9 (64.75), tail 0.37 |
| R2 m2, m3 (send) | in 43.24, out 46.40; attach at take 44.667 (shot 1.43); result panel 46.500, three frames after the out point |
| R2 m4 (send recipient) | accepted: the v5 caption names Hana; noted in the shot row |
| R2 m5 (letterbox) | send windows y 522–1062 (16:9, 1:1) and y 116–1076 (9:16); scale-table note on the bars |
| R2 m7 (beat grid) | beat table added; five cuts snapped (18.458, 22.413, 32.96, 36.915, 69.875); the shots either side re-timed; close split 6.025 |
| R2 m8 (rectangles) | hook windows in all three aspects; build inset source x 404–704, y 228–286, output x 372–972, y 720–836 |
| R1 n1 | t1 and n1 cite `:419` |
| R1 n7 | n4's truth line says the defend page is not the built page; n4 claims only the address |
| Timing source (owner) | all take times re-pinned from full decodes and viewed frames; unrecorded takes marked "verify on stills" |
| R3 M1 (9:16 research reading) | The 540 x 960 window cannot sit in the 540 px band; the 9:16 window is the whole narrow panel (about y 90–1050), the band is the 16:9 and 1:1 crop |
| R3 M2 (1:1 close size) | `mark_y` 0.14 to 0.08: the short name makes the block fit at 24 px (lint warns); 0.08 gives 32 px |
| R3 m1 (build inset) | source x 404–674 (540 out) so it sits inside the preview pane; the 600 px version overhung the dialog frame and divider |
| R3 m2 (row 1 body) | code-checked: the body line renders; "if it renders" conditionals removed; window-bottom check added |
| R3 m3 (lesson inset) | 2x fallback if the 3x inset and caption cannot both clear the page |
| R3 m4 (mask) | rectangle given as x 398, y 164, w 488, h 37; mask kept over a re-recorded take (row is flat colour) |
| R1 n2, n3, n4; R2 n1 to n7 | no change (n4's 9:16 send margin is now the y 116 edge, checked on a still) |
