# Hacktivity Cyber Aware: product trailer script (60 s)

Purpose: sell the Cyber Aware course as a whole, in the /cyber-aware landing page hero and the main-page teaser band. Aspects 16:9, 9:16, 1:1. Shorter cuts later.

Audience: an individual who might play a course, and someone who buys training for an organisation's staff.

Spine (USP): games-based learning where the player sees the threat from both sides. The narrator says so at 3.3 s, over the same invoice scam seen from both seats. Then the player is the scammer (a disguise, a target, a cover story, a call, the front desk gives in), sees how many kinds of play there are, switches seats, and catches the same kinds of trick as staff. The close says it again in the buyer's terms: staff play the attack they're the defence against.

## Rules this script keeps

- Narrator VO over footage; points spoken, never bullet slides. Cards for the title, the flip and the end only. Game-style chips label seats, places and topics on gameplay shots (never on a card).
- No narrator over a character line. Take audio under the narrator is muted (gain -60 dB), never ducked.
- Claims only from the live landing page and Hacktivity's features: about 15 minutes per episode, about an hour per course, nothing to install, staff invited to an organisation, courses chosen for the organisation, a progress page per course, results exported as CSV. See "Claims to verify".
- No line says "every episode": six of the twenty swap the attack seat for everyday choices. "First, you're the scammer" is about the course's order, not a claim about each episode.
- The attacker's own terms stay ("scammer", "pretext"). Never audit, authorised, test, scope, red team, exercise, on screen or spoken. Game text that says otherwise is masked.
- Never: SCORM, SSO, LMS, figures, rates or percentages (spoken, carded or readable), customer names, compliance, scores, counters, tallies or meters that read as one. No claim, picture or number about whether people report what they spot. Every report chip and "n of 6 sorted" line is masked (see "Masks").
- Footage from Cyber Aware episodes only. No take range appears twice.
- The owner's own character (sprite `cliffe_schreuders`: bearded, glasses, brown jacket) never appears in any range. Every range below was checked for it.
- Integer pixel scale: 16:9 zoom 1 or 2; 1:1 zoom 1 or 2; 9:16 zoom 0.5625, 1.125 or 1.6875. NPC chats stay at the default, framed off-centre.
- One caption system: small burned captions in all aspects, at most two lines of at most 28 characters (speaker prefix included). The .srt carries every spoken line in full. The game's subtitle bar is masked wherever a character speaks.
- Narrator: Sulafat, the CA trailers' voice (`Sulafat_v2`). Measured pace on the voiced cues: 2.4 to 2.9 words a second. Estimates below use 2.6, and VO9 has its own branch (see "Lines").
- UK English in VO, captions and chips ("defence", "organisation").

## Music

PeaceFolk Guitar Motif, in-point 112.50 s, 60 s, gain -5 dB, fade in 0.8, fade out 0.4. Measured onsets this cut uses (spectral flux, strength against the window's 99th percentile): 7.66 (0.75), 10.47 (1.11), 15.39 (0.95), 19.34 (1.23), 21.87 (1.14), 23.45 (1.07, on the 23.47 bar line), 32.93 (0.87), 34.50 (0.89), 36.08 (0.82), 46.18 (0.93), 49.97 (1.22), 52.50 (1.03), 55.01 (1.11), 56.29 (1.33, the strongest in the window). Cuts at 5.6, 17.7, 21.84, 31.11 and 43.4 sit on weak onsets or none; that is fine.

## Timeline

Every range below was frame-checked at its in and out points (and the middle where something changes). Times in the Picture column are take seconds unless they say "trailer".

| # | Time | Beat | Picture | Chip / on-screen text | Sound |
|---|---|---|---|---|---|
| 1 | 0.0-3.0 | Title | `ca_open` with the logo (see "Title card"): the seam draws, the red and blue halves fill on the grid, the seat tabs drop, the card opens on the seam with the Hacktivity Cyber Aware logo in it | Tabs YOU: THE ATTACKER and YOU: THE STAFF. No other text | VO-A at 0.8: "Hacktivity Cyber Aware." Ends about 2.8. No burned caption (the logo says it). Music in |
| 2 | 3.0-7.6 | USP stated | ca01 `t02_attack_run` 30.3-32.9 (the supplier email being written in the builder), cut at 5.6 to ca01 `t04_payments_inbox` 4.5-6.5 (the payments inbox; the clerk opens the bank-change lure at take 5.44, trailer 6.54, and four verdict cards come up) | YOU: THE ATTACKER, then YOU: THE STAFF on the cut. Tag SAME SCAM 6.5-7.6 | VO-B at 3.3: "Games-based learning, where you see the threat from both sides." About 4.1 s, ends about 7.4; "both sides" falls on the staff shot |
| 3 | 7.6-10.5 | Into the attacker's seat | ca12 `t17r_kit_bag` 9.30-12.20, from the re-take (see "Kit bag re-take"): the kit dialog has just closed, the player changes into the hi-vis courier disguise in the lobby and is held about 2 s. No dialog, no toast. Re-check against the re-take | YOU: THE ATTACKER | VO-C at 7.8: "First, you're the scammer." About 1.9 s, ends 9.7; "scammer" lands just after the change of clothes |
| 4 | 10.5-15.4 | Attack seat | ca12 `t04_osint_note` 6.3-8.0 (the target noted), ca12 `t05_pretext_card` 5.8-7.4 (the pretext card filled), ca03 `t02_attack_run` 28.0-29.6 (the call screen). Framing and masks as the CA episode trailers | YOU: THE ATTACKER | VO3 at 11.0 (voiced, 3.38 s): "Pick a target, build the pretext, make the call." Ends 14.38. Hit at 10.47 on the cut |
| 5 | 15.4-17.7 | The front desk gives in | ca12 `t06r_the_call` 17.0-19.3: "You": "Any chance you can buzz me through to the studio?"; Delphine: "Go on then." Out before "Studio's". Speaker name, influence panel, subtitle bar and Skip button masked as in the CA episode trailers' front-desk shot | YOU: THE ATTACKER; place tag FRONT DESK | Take audio (2.25 s, ends 17.65), `dialogue: true`. Hit at 15.39 on the cut |
| 6 | 17.7-23.45 | Variety | Three attacker-side shots (see "Variety beat"): ca05 `t03_page_builder` 7.85-9.49 (a fake sign-in page being built; "Not secure" turns into a padlock at trailer 18.43), ca15 `t11b_drop_v2` 43.00-45.50 (a member of staff walks up to the stick the player dropped, picks it up, and carries it off under the bubble "Someone's dropped a memory stick. Whose is this?"), ca12 `t23_tailgate` 25.57-27.18 (the courier tucked in behind a member of staff at the studio door, then through it). Cuts at 19.34 and 21.84 | No seat chip. Topic tags, 0.3 s after each cut: FAKE SIGN-IN PAGES (18.0), USB STICKS (19.64), TAILGATING (22.14) | VO7 at 18.0: "About fifteen minutes an episode, an hour a course." About 3.6 s, ends about 21.6. Take audio muted on all three (Joanne's voiced line too; the bubble carries it) |
| 7 | 23.45-25.0 | The flip | Blue chapter card on the grid, heading "You run the front desk", 1.55 s, on the 23.45 onset. The `defend` tab reads YOU: THE STAFF from `seat_labels` | No chip (the card takes none) | Music onset, no VO |
| 8 | 25.0-31.11 | Same visitors | ca12 `t13_lorna_flip` 2.67-8.78 (out on the last chat frame; the map is back by 8.80) | YOU: THE STAFF | Lorna (5.64 s, ends 30.62), `dialogue: true`: "You talked your way through that door just now. Here you're the one being asked, same visitors." |
| 9 | 31.11-36.1 | Defend seat | ca15 `t06_inbox_list` 6.31-8.1 (a staff inbox; the USB catalogue email opens at trailer 31.57, four verdict cards), ca06 `t05_work_phone_runB` 14.9-16.5 (a QR notice opens on the work phone), ca12 `t12_tailgater_card` 4.4-6.0 (an unknown visitor at the gate with no badge, four verdict cards). Cuts at 32.9 and 34.5 | YOU: THE STAFF; place tags INBOX (31.25), PHONE (32.9), FRONT DESK (34.5) | VO5 at 31.3 (voiced, 4.63 s): "Then it lands on you. Your inbox, your phone, your front desk." Ends 35.93, clear of Adaeze at 36.35 |
| 10 | 36.1-43.4 | The catch, in a voice | ca01 `t05_adaeze_end` 14.7-22.0 | YOU: THE STAFF | Adaeze (6.78 s, ends 43.13), `dialogue: true`: "Ring the person back on a number you already hold before you change who gets paid, and the wrong account never sees a penny." |
| 11 | 43.4-49.97 | For organisations | ca12 `t01_studio_wide` 7.7-10.5, ca12 `t13_lorna_flip` 0.0-2.0, ca12 `t01_studio_wide` 10.5-12.27. Cuts at 46.2 and 48.2. No organiser screens, no number panel | ORGANISERS 43.7-47.6, then PROGRESS 47.6-49.9 | VO8 at 43.5 (voiced, 6.26 s): "For organisations: invite your staff, choose the courses, follow their progress, and export the results." Ends 49.76 |
| 12 | 49.97-55.0 | USP, on the scam the viewer knows | ca01 `t02_attack_run` 33.0-35.53 (the builder mid-fill: invoice picker, the invoice set, Send enabled), cut at 52.5 to ca01 `t06_payments_verify` 6.7-9.2 (the clerk's open lure, Verify hovered at 7.62 and clicked at 8.60, the reasons sheet rising) | YOU: THE ATTACKER, then YOU: THE STAFF on the cut. No claim chips | VO9 at 50.2: "The only security awareness training where your staff play the attack they're the defence against." Target 5.75 s or under, ends by 55.95 (see "Lines" for the branch). The cut on 52.5 falls on "where your staff", and the Verify click (trailer 54.4) sits under "they're the defence" |
| 13 | 55.0-60.0 | End card | `ca_close`: logo lock-up, "Play the scammer. Then catch the scam.", "Play an episode free · Nothing to install", hacktivity.co.uk/cyber-aware. Opens on the 55.01 hit. Card timing in "End card" | none | VO9's last words run up to 0.95 s onto the card. VO10 at 56.29 (voiced, 2.93 s, ends 59.22), `onCard: "hide"`: "Play the scammer. Then catch the scam." On the strongest onset. Music resolves; fade 59.6-60.0 |

Speech in total: narrator about 34.6 s, in-game about 14.7 s ("You" and Delphine, Lorna, Adaeze), about 49 s of 60. Gaps between speech: 0.5 (VO-A to VO-B), 0.4, 1.3, 1.0, 0.35, 3.4 (variety tail and the flip card), 0.68, 0.42, 0.37, 0.44, 0.34 (VO9 to VO10 at a 5.75 s VO9; 0.3 under the branch).

## Title card

Built as a `ca_open` shot, 3.0 s, on the same grid as the episode opens and the chapter cards: the 8-unit square texture (1-unit lines in `rgba(0,0,0,0.12)` every 8 units) on the seat colours `#8c3b2e` and `#2f5f8a`, a 2-unit `ca-line` seam down the middle (across the middle when stacked in 9:16 and 1:1), the two seat tabs 8 units in, a light `ca-surface` card centred on the seam with a 2-unit ink border, a `ca-line` stripe at its foot, and a 2-unit ink border round the frame. Everything comes from `CaOpen.tsx` as it is, except what goes inside the card.

Numbers in output px at 1080 (u = round(min(w,h)/540) = 2 in all three aspects):

| | 16:9 (1920x1080) | 9:16 (1080x1920) | 1:1 (1080x1080) |
|---|---|---|---|
| Card width (0.58 / 0.86 of width, the CaOpen default) | 1114 | 929 | 929 |
| Card inner width (card minus 24u) | 1066 | 881 | 881 |
| Logo (`brand/hacktivity-cyber-aware-logo-light-nav.svg`, the end card's lock-up; nominal 155.7 x 41.3 px) | 778 x 206 (5x nominal) | 778 x 206 | 778 x 206 |
| Card height: pad 8u x 2 + logo + 10u + stripe 6u | 32 + 206 + 20 + 12 = 270 | 270 | 270 |
| Card left, top | 403, 405 | 76, 825 | 76, 405 |
| Logo left (centred, then snapped to the nearest 16 px grid line), top | 576 (from 571), 440 | 144 (from 151.5), 860 | 144 (from 151.5), 440 |

The logo top is centred in the card's content area (from pad + 3u below the card top to stripe + 2u above its foot). No mark, no title text, no company line, no subline.

Tabs: `seat_labels: { attack: "YOU: THE ATTACKER", defend: "YOU: THE STAFF" }`, the field CaOpen already reads. At the 24 px tab font "YOU: THE ATTACKER" is about 470 px with padding, which fits the 960 px half in 16:9 and the full width when stacked.

Timing, in frames at 30 fps (the CaOpen default): seam 0-12, halves 6-18, tabs 14-22, card 18-24, logo from 20 (0.67 s). VO-A at 0.8 s starts with the logo already up.

## Kit bag re-take

ca12 `t17r_kit_bag` is being re-recorded with a different default sprite under the same file name. In the current file the player is the owner's character from the moment the kit dialog closes (take 9.30) until the costume change (sprite change mark 10.074, first hi-vis frame about 10.0), so the current file cannot be used from 9.30.

- With the re-take: in-point on the first frame after the kit dialog has cleared (9.30 in the current timing), out 2.9 s later (12.20), before the toast-hidden end mark (12.34 now). Check the new default sprite at in, change and out, and that no dialog or toast shows.
- If a render must go ahead before the re-take lands: beat 3 runs 8.3-10.5 on the current file's 10.10-12.30 (hi-vis only, no change of clothes), beat 2's staff shot runs 5.6-8.3 on ca01 `t04_payments_inbox` 4.5-7.2 (the lure card stays still; the Trust hover is at 7.87, outside), and VO-C moves to 8.4 (ends about 10.3, 0.7 s before VO3). Frame-checked: no owner sprite in 10.10-12.30.

## Variety beat

What it shows: after the call, there is more to play than forms and inboxes. A fake sign-in page being built, a dropped USB stick that a member of staff picks up and talks about in a speech bubble, and the disguised courier slipping through a door behind staff. All three are the attacker's side, so the beat stays in the attacker half; the tailgate (a door at the front of the building) leads into "You run the front desk".

| Shot | Time | Take, range | On screen (frame-checked) | Tag | Framing |
|---|---|---|---|---|---|
| 6a | 17.7-19.34 (1.64 s) | ca05 `t03_page_builder` 7.85-9.49 | The builder's live preview: a sign-in page ("Session expired", email, password, "Sign in again") under an address bar. The bar's "Not secure" tag turns into a padlock between take 8.567 and 8.600 (trailer 18.43). The address itself is masked (see "Masks"); the builder's picker column, which repeats the address, is outside every crop. Player sprite not in frame (a wall strip only) | FAKE SIGN-IN PAGES (18.0) | 16:9 zoom 2, cx 0.25, cy 0.40 (source x 0.0-0.5, y 0.15-0.65). 1:1 zoom 2, cx 0.35, cy 0.40 (x 0.21-0.49, the preview edge to edge). 9:16 zoom 1.6875, cx 0.34, cy 0.50 (x 0.17-0.51, full height; the picker column starts at 0.505) |
| 6b | 19.34-21.84 (2.5 s) | ca15 `t11b_drop_v2` 43.00-45.50 | The stick on the floor by the player; the member of staff (Joanne) walks in from the right to it (trailer 19.34-20.0), picks it up at 43.66 (trailer 20.0), the bubble "Someone's dropped a memory stick. Whose is this?" is up from 43.87 (trailer 20.21) to the cut, 1.63 s, and from about 44.9 she carries the stick off in her hand. Whole bubble inside the 16:9 window at every frame (right edge at most x 0.597 at 44.1-44.4; left edge x 0.122 at 45.5). No toast or dev label. Player is `female_office_worker_v2`; no owner sprite | USB STICKS (19.64) | 16:9 zoom 2, cx 0.36, cy 0.42 (x 0.11-0.61, y 0.17-0.67). 1:1 zoom 1, cx 0.36, cy 0.50 (x 0.08-0.64; the bubble travels too far for a 1:1 zoom-2 window). 9:16 zoom 1.125, cx 0.36, cy 0.50 (same x as 16:9, full height) |
| 6c | 21.84-23.45 (1.61 s) | ca12 `t23_tailgate` 25.57-27.18 | The courier stands tucked behind a member of staff at the studio door (25.57-26.4), slips through as the member of staff walks off (26.5), and is in the studio by 27.2. Two NPC banners from 26.5 in the bottom quarter. The red and blue NPC meter is masked while it is in frame (to 26.6) | TAILGATING (22.14) | 16:9 zoom 2 on x 0.25-0.75, y 0.23-0.73 (cx 0.50, cy 0.48), which leaves the banners out. 1:1 zoom 2, cx 0.50, cy 0.48. 9:16 zoom 1.125, cx 0.50, with the banner fill. The camera follows the courier, so the framing holds |

Take audio is muted on all three shots: VO7 runs over them.

## Framing and masks

### Framing per aspect

Every 16:9 zoom-2 shot, with the other two aspects. Panel shots keep the whole panel in 1:1 and 9:16 by dropping to zoom 1 and 0.5625; masks then matter in those aspects even where the 16:9 crop already leaves the area out.

| Shot | 16:9 | 1:1 | 9:16 |
|---|---|---|---|
| Beat 2 attack, beat 12 attack (ca01 `t02_attack_run`) | zoom 2, cx 0.50, cy 0.30 | zoom 1, cx 0.50, cy 0.50 | zoom 0.5625 (whole frame) |
| Beat 2 staff (ca01 `t04_payments_inbox`), beat 12 staff (ca01 `t06_payments_verify`) | zoom 2, cx 0.50, cy 0.40 | zoom 1, cx 0.50, cy 0.50 | zoom 0.5625 |
| Beat 3 (ca12 `t17r_kit_bag`) | zoom 2, cx 0.50, cy 0.58 (the world starts at y 0.355; this drops the black band; no dialog in range) | zoom 2, cx 0.50, cy 0.58 | zoom 1.125, cx 0.50 |
| 6a, 6b, 6c | see "Variety beat" | | |

All other shots keep the framing of the CA episode trailers they come from; NPC chats (beats 5, 8, 10) at the default.

### Masks

Fills in the given colour (default the sampled panel colour, about `#1f2c4a`), as fractions of the 1920x1080 source; they follow the zoom and offset in every aspect. `from` and `to` are seconds into the shot.

| Take, range | What to hide | Rectangle (source fractions) | Fill, times |
|---|---|---|---|
| ca01 `t02_attack_run` 30.3-32.9 and 33.0-35.53 | The "Send as" line, address tail included (it names a red-team role) | x 0.27-0.545, y 0.085-0.115 | Panel colour, whole shot |
| same | The count badge at the top right of the Red flags panel (it moves between y 0.602 and 0.666) | x 0.69-0.735, y 0.595-0.675 | Panel colour, whole shot |
| ca01 `t04_payments_inbox` 4.5-6.5 (or 4.5-7.2), ca01 `t06_payments_verify` 6.7-9.2 | "Phish stopped for the team" chip and the "n of 6 sorted" line | x 0.26-0.48, y 0.09-0.15 | Panel colour, whole shot |
| ca05 `t03_page_builder` 7.85-9.49 | The fake address in the preview's address bar, before the padlock | x 0.273-0.484, y 0.219-0.243 | `#ffffff` (the field's own white, so it reads as an empty bar), from 0 to 0.73 |
| same | The same address after the padlock, which starts further left | x 0.231-0.484, y 0.219-0.243 | `#ffffff`, from 0.73 to the end |
| ca15 `t06_inbox_list` 6.31-8.1 | "0 of 6 sorted" and the empty badge outline | x 0.26-0.48, y 0.09-0.15 | Panel colour, whole shot |
| ca12 `t12_tailgater_card` 4.4-6.0 | "Visitors reported or checked for the team" chip and the progress line | x 0.26-0.48, y 0.09-0.15 | Panel colour, whole shot |
| ca06 `t05_work_phone_runB` 14.9-16.5 | "n of 6 sorted" line | x 0.26-0.34, y 0.09-0.12 | Panel colour, whole shot |
| ca12 `t23_tailgate` 25.57-27.18 | The red and blue NPC meter over the lobby floor (bar x 0.623-0.721, y 0.580-0.607 until take 26.0, then sliding right about 0.235 of the width a second, out of every window by 26.6) | Stepped, y 0.578-0.609: 0-0.43 x 0.617-0.733; 0.43-0.53 x 0.624-0.753; 0.53-0.63 x 0.647-0.777; 0.63-0.73 x 0.671-0.800; 0.73-0.83 x 0.694-0.824; 0.83-0.93 x 0.718-0.847; 0.93-1.03 x 0.741-0.871 | Floor grey `#84837f`, times as listed |
| same | The two NPC banners from take 26.5 | x 0.0-1.0, y 0.73-1.0 | `#14161c` (the subtitle-bar fill), from 0.93 to the end. 16:9 and 1:1 crop it out; 9:16 needs it |
| ca12 `t06r_the_call`, ca12 `t13_lorna_flip` 2.67-8.78, ca01 `t05_adaeze_end` | The game's subtitle bar, speaker name, influence panel and Skip button | as the CA episode trailers | Burned captions replace the bar |

Kept on purpose: the builder's step tabs in 6a ("Pretext, Build, Score, Send, Inspect") are step names with no figure; the in-page words "single sign-on" in 6a are the fake page's own story, not a product claim (see the owner-open list). The red and blue NPC meter in the ca12 lobby stays where it is incidental outside 6c. Score lines on the result cards appear only after Confirm (ca01 `t06_payments_verify` 12.20), outside every range here.

## Lines

Narrator (Sulafat), with start times:
- VO-A, 0.8 (new): "Hacktivity Cyber Aware." Read as a finished statement, falling at the end. Target about 2.0 s.
- VO-B, 3.3 (new): "Games-based learning, where you see the threat from both sides." Target about 4.1 s.
- VO-C, 7.8 (new): "First, you're the scammer." Stress on "scammer". Target about 1.9 s.
- VO3, 11.0 (voiced): "Pick a target, build the pretext, make the call."
- VO7, 18.0 (new): "About fifteen minutes an episode, an hour a course." Target about 3.6 s.
- VO5, 31.3 (voiced): "Then it lands on you. Your inbox, your phone, your front desk."
- VO8, 43.5 (voiced): "For organisations: invite your staff, choose the courses, follow their progress, and export the results."
- VO9, 50.2 (new): "The only security awareness training where your staff play the attack they're the defence against." Style note: steady, about 2.7 words a second, stress on "attack" and "defence". Target 5.75 s or under.
- VO10, 56.29 (voiced): "Play the scammer. Then catch the scam."

In-game (take audio): "You" and Delphine 2.25 s, Lorna 5.64 s, Adaeze 6.78 s. No other take audio is heard.

VO9 branch, decided before voicing, on the measured length of the voiced file:
- 5.75 s or under: as written. VO9 at 50.2, VO10 at 56.29.
- Over 5.75 s, up to 6.2 s: VO9 starts at 50.06 (0.30 s after VO8 ends). VO10 starts 0.3 s after VO9 ends, no later than 56.56 (then ends 59.49, inside the 59.6 fade). End-card text times move with it (see "End card").
- Over 6.2 s: re-voice with the style note "steady, 2.7 words a second" before anything else. The owner's sentence stays as it is.

## Captions

Burned captions, at most two lines of at most 28 characters, speaker prefix included. Where the spoken line is longer, the burned caption is a condensed version and the .srt keeps the full line. Character lines are separate `lines[]` entries with `caption_breaks: true`, switched at the pause nearest each break, set from the take audio.

| Cue | Burned caption | Note |
|---|---|---|
| VO-A | none (`caption: false`) | The logo carries it; the .srt keeps it |
| VO-B | "Games-based learning: see" / "the threat from both sides" | Condensed, keeps the verb (25, 26) |
| VO-C | "First, you're the scammer." | One line |
| VO3 | "Pick a target, build the" / "pretext, make the call." | Full |
| "You" | "You: Any chance you can buzz" / "me through to the studio?" | (28, 25) |
| Delphine | "Delphine: Go on then." | (21) |
| VO7 | "About fifteen minutes an" / "episode, an hour a course." | Full |
| Lorna | "Lorna: You talked your way" / "through that door just now."; then "Here you're the one being" / "asked, same visitors." | Full, two pieces split at the sentence (26, 27; 25, 21) |
| VO5 | "Then it lands on you." / "Inbox, phone, front desk." | Condensed |
| Adaeze | "Adaeze: Ring the person back" / "on a number you already hold"; then "before you change who gets" / "paid, and the wrong account"; then "never sees a penny." | Full, three pieces; the last is up for about the final 1.2 s (28, 28; 26, 27; 19) |
| VO8 | "Invite staff, choose courses" / "see progress, export results" | Condensed; the ORGANISERS chip carries "For organisations" |
| VO9 | From VO9's start to the end of "staff": "The only security awareness" / "training where your staff"; then to VO9's end: "play the attack they're" / "the defence against." | Word for word, as two caption-only cues under the voiced cue, which has `caption: false`. Switch time from the voiced file |
| VO10 | none on screen (`onCard: "hide"`) | The card tagline shows the same words; the .srt keeps the line |

Silent reading: the logo and the two seats at 0 s; the scam being written under ATTACKER, then opened under STAFF with SAME SCAM, while the USP is captioned; the disguise going on under "First, you're the scammer."; target, cover story, call and the desk saying yes under YOU: THE ATTACKER; three topic tags over a fake page, a stick picked up and a door held; "You run the front desk" with YOU: THE STAFF on the card's tab; YOU: THE STAFF to the end of beat 10; ORGANISERS and PROGRESS; the same scam again from both seats under the "only" line; the end card.

## End card

`ca_close`, 5.0 s from 55.0. `ca.timing` in seconds from the card's start (keys never fall; tag at most 5.0):

| Key | VO9 5.75 s or under | VO9 branch (VO10 at 56.56) |
|---|---|---|
| slide_end | 0.8 | 0.8 |
| shrink_end | 1.1 | 1.1 |
| text | 1.3 (tagline 56.3, with VO10) | 1.55 |
| url | 1.9 | 2.15 |
| tag | 2.4 | 2.65 |

The lock-up is in by 56.1. VO9's second caption piece runs over the card's first 0.95 s (to 1.26 s under the branch): check it against the lock-up in all three aspects.

## Fun and USP rubric (what the trailer shows)

F1 the USP in the first 8 s (spoken at 3.3, shown from both seats by 7.6); F3 a choice and its outcome: not in this cut; F4 named, voiced staff (Delphine, Lorna, Adaeze); F5 the length claim; variety of play (a fake sign-in page built, a USB stick picked up with a speech bubble, a tailgate); O1 the attacker's method (disguise, target, pretext, call, a fake page); O2 the weakness is human (the desk gives in, the stick gets picked up, the door held); O3 the named defence with a cue (Adaeze's call-back rule, and Verify pressed under "defence"); O4 empowering tone (Lorna); A1 claims from the landing page and Hacktivity; A2 nothing operational (the fake address is masked).

## Claims to verify

- "The only security awareness training where your staff play the attack they're the defence against." The landing already ships an "only" claim ("The only security awareness training where your staff play the attacker first.", Hacktivity `app/services/cyber_aware_landing.rb`). Nothing in either repo backs it: no competitor survey on file. A trailer travels further than a landing page. The owner confirms the evidence before release; the script keeps the word.
- "About fifteen minutes an episode, an hour a course": the landing hero and FAQ, word for word apart from the dropped second "about". Checked.
- "Play an episode free" and "Nothing to install" (end card): landing FAQ and hero. Checked. The end card relies on there always being a free episode in the rotation; the hero already has a fallback for a time with none, so a change to the rotation should flag this trailer.
- "For organisations: invite your staff, choose the courses, follow their progress, and export the results.": landing organisations section. Checked.
- SAME SCAM: the attacker's email (signed as the supplier contact) and the staff lure (from a look-alike accounts address) are different messages with the same ask on the same invoice. SAME SCAM is true; SAME EMAIL would not be.
- Topic tags: FAKE SIGN-IN PAGES is ca05's display name; TAILGATING is from ca12's "Visitors and tailgating"; USB STICKS is the subject of the ca15 (Shadow IT) attack and sorting, named in its mission description, not an episode title.
- "Games-based learning": the owner's wording; the landing says "Security awareness training you can play". No product claim.

## Owner's brief

| Owner note | What the script does |
|---|---|
| "The first 10 sec or so needs rethinking." | 0-10.5: logo title card (0-3), the USP spoken over the invoice scam from both seats (3-7.6), "First, you're the scammer." over the courier disguise going on (7.6-10.5) |
| "Use the Hacktivity Cyber Aware logo on the title page." | The logo, 778 px wide, in the `ca_open` card |
| "State the USP clearly ... 'Games-based learning, where you see the threat from both sides'" | VO-B, the owner's line as given, at 3.3 s |
| "After make the call, show other kinds of games/minigames/features ... NPCs talk in game with speech bubbles, picking up a usb" | Beat 6 after the desk: a fake sign-in page being built, a member of staff walking up to a dropped USB stick, picking it up and carrying it off under a speech bubble, then the tailgate |
| Use ca01 t06 (payments verify) with the score line and team counter masked, maybe in the variety section | ca01 `t06_payments_verify` 6.7-9.2 is the staff half of the close (Verify pressed under "defence"), team counter masked, score line outside the range. It sits in beat 12, not beat 6: see the owner-open list |
| "'This is a scam. You're writing it.' Weird cadence -- rethink the example to use." | "First, you're the scammer." over the disguise. The invoice email moves to beat 2, shown from both seats |
| "The red a blue title card doesn't seem to use the same grid used on other videos." | The title card is built as `ca_open`, the grid the episode opens and chapter cards use |
| "About fifteen minutes an episode, an hour a course." | VO7 in that wording, over the variety beat |
| USP close re-voiced: "The only security awareness training where your staff plays the attack they are the defense against." | VO9: the owner's sentence with grammar and spelling only ("play", "they're", "defence") |
| "Music fine." | Unchanged |
| The owner's own character never appears in a trailer | Every range checked; the kit bag shot waits for the re-take (see "Kit bag re-take") |

## For the owner to decide

- ca01 `t06_payments_verify`: used once, in beat 12 (Verify pressed, counter masked, no score line), rather than in the variety beat. The variety beat uses three attacker-side shots from episodes not otherwise seen. Say if you want it in beat 6 as well.
- The Brightwell payments panel appears twice, as a deliberate bookend: beat 2 (the lure opened) and beat 12 (Verify pressed).
- "Games-based learning" is first spoken over two web-form panels (the builder and the inbox); the first game-world picture comes at 7.6. The pairing is the USP shown, so it stays; judge it at render.
- "The only": the trailer keeps the word, as the landing does. It needs your evidence before release.
- VO9 runs up to 0.95 s onto the end card (to 1.26 s under the VO9 branch), with its caption over the lock-up for that time.
- The red and blue NPC meter in the ca12 lobby: masked in the tailgate shot, kept wherever else it is incidental. A viewer cannot tell it is not a score.
- 6a shows the fake page's own text, "Your Quayholt single sign-on session has expired", and in 9:16 the builder title "Quayholt single sign-on". The fake address (which contains "sso") is masked. Say if the words "single sign-on" should go too (a mask over the body line would leave the form without its story).
- 6b: Joanne's line is voiced in the game but muted here under VO7; the bubble carries it.
- Beat 3 depends on the kit bag re-take. Without it, the fallback shows the courier already in hi-vis, with no change of clothes.

## New VO lines to voice (Sulafat_v2)

1. VO-A: "Hacktivity Cyber Aware."
2. VO-B: "Games-based learning, where you see the threat from both sides."
3. VO-C: "First, you're the scammer."
4. VO7: "About fifteen minutes an episode, an hour a course."
5. VO9: "The only security awareness training where your staff play the attack they're the defence against." (style note in "Lines"; apply the branch on the measured length)

Already voiced and kept: VO3, VO5, VO8, VO10.

## Build checklist

Renderer and lint changes (in `tools/video/remotion/`):
1. `scripts/lint-edit.mjs`: in the `edit.kind === "product"` branch, allow at most one `ca_open`, and only as the first shot (today it errors on any `ca_open` in a product edit; the existing "first shot" check sits in the non-product branch, so this is new code). Normal CA edits keep "exactly one". Update the comment that says a product edit opens on a title plate.
2. `scripts/lint-edit.mjs`: `ca_open` needs `ca.title` or `ca.logo` (today it needs `ca.title`).
3. `src/components/CaOpen.tsx`: add `ca.logo` (a static path) and `ca.logo_w` (px at 1080, default 778). When `ca.logo` is set, draw the logo in place of the mark, title and company line, with `cardH = pad*2 + logoH + 10u + stripeH` and `logoH = round(logo_w / 3.773)`; scale `logo_w` with the frame as the other sizes do; snap the logo's left edge to the nearest 16 px grid line.
4. `tests/ca-lint.test.mjs`: change the "kind product has no ca_open" test to the new rule (one allowed, first shot only; two refused; a `ca_open` with neither title nor logo refused). Add a layout test for the logo card at 16:9, 9:16 and 1:1 with the px values in "Title card" (logo left 576, 144, 144).
5. End card: `ca.timing` as in "End card"; VO10 cue `onCard: "hide"`.
6. Chapter card (beat 7): one `text[]` line, "You run the front desk", and the `defend` tab from `seat_labels`. No chips on it (lint refuses a tool, tab or seat chip on a chapter card).
7. Audio: every non-dialogue shot `audio.gain_db: -60`; beats 5, 8 and 10 `dialogue: true`.
8. Captions: character lines as separate `lines[]` entries with `caption_breaks: true`, per "Captions". VO9 voiced cue `caption: false` with two caption-only cues under it; confirm the .srt carries VO9 once in full, and if it prints the pieces too, leave the caption-only cues out of the .srt.
9. Masks with `from`, `to` and `color` as in "Masks" (Gameplay masks already take all three).
10. Expected lint warnings, none of them errors: VO8 (104 characters) and VO9 (98) over the 90-character text warning; the two VO9 caption-only cues "not voiced yet (caption only)"; a `defend` chapter card without an `attack` one. Either list them in the edit's notes or exempt `kind: "product"` from the last.
11. Not used in this edit: `CaTitlePlate.tsx`. Its half style sets `background` after the spread `backgroundImage`, so the grid never draws; swap the key order if the plate is used anywhere else.

Takes and ranges (trailer time: take, range):

| Trailer | Take | Range |
|---|---|---|
| 0.0-3.0 | `ca_open` card | |
| 3.0-5.6 | ca01 `t02_attack_run` | 30.3-32.9 |
| 5.6-7.6 | ca01 `t04_payments_inbox` | 4.5-6.5 |
| 7.6-10.5 | ca12 `t17r_kit_bag` (re-take; re-check) | 9.30-12.20 |
| 10.5-15.4 | ca12 `t04_osint_note`, ca12 `t05_pretext_card`, ca03 `t02_attack_run` | 6.3-8.0, 5.8-7.4, 28.0-29.6 |
| 15.4-17.7 | ca12 `t06r_the_call` | 17.0-19.3 |
| 17.7-19.34 | ca05 `t03_page_builder` | 7.85-9.49 |
| 19.34-21.84 | ca15 `t11b_drop_v2` | 43.00-45.50 |
| 21.84-23.45 | ca12 `t23_tailgate` | 25.57-27.18 |
| 23.45-25.0 | blue chapter card | |
| 25.0-31.11 | ca12 `t13_lorna_flip` | 2.67-8.78 |
| 31.11-32.9 | ca15 `t06_inbox_list` | 6.31-8.1 |
| 32.9-34.5 | ca06 `t05_work_phone_runB` | 14.9-16.5 |
| 34.5-36.1 | ca12 `t12_tailgater_card` | 4.4-6.0 |
| 36.1-43.4 | ca01 `t05_adaeze_end` | 14.7-22.0 |
| 43.4-46.2 | ca12 `t01_studio_wide` | 7.7-10.5 |
| 46.2-48.2 | ca12 `t13_lorna_flip` | 0.0-2.0 |
| 48.2-49.97 | ca12 `t01_studio_wide` | 10.5-12.27 |
| 49.97-52.5 | ca01 `t02_attack_run` | 33.0-35.53 |
| 52.5-55.0 | ca01 `t06_payments_verify` | 6.7-9.2 |
| 55.0-60.0 | `ca_close` | |

Fallback without the kit bag re-take: 5.6-8.3 ca01 `t04_payments_inbox` 4.5-7.2, 8.3-10.5 ca12 `t17r_kit_bag` 10.10-12.30, VO-C at 8.4.

After the render: frame-check each masked shot in all three aspects (the fills must follow the zoom and offset), the 6a address mask on both sides of the padlock change, the 6b bubble edges in 16:9, the 6c meter steps and the 9:16 banners, the title card against the px table, the VO9 caption against the end-card lock-up, and beat 3 for the owner's sprite.
