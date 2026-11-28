# Hacktivity Cyber Aware: product trailer script (60 s)

Purpose: sell the Cyber Aware course as a whole, in the /cyber-aware landing page hero and the main-page teaser band. Aspects 16:9, 9:16, 1:1. Shorter cuts later.

Audience: an individual who might play a course, and someone who buys training for an organisation's staff.

Spine (USP): games-based learning where the player sees the threat from both sides. The narrator says so at 3 s, over the same invoice email seen from both seats. Then the player is the scammer (a disguise, a target, a cover story, a call, the front desk gives in), sees how much else there is to play, switches seats, and catches the same kinds of trick as staff. The close says it again in the buyer's terms.

## Rules this script keeps

- Narrator VO over footage; points spoken, never bullet slides. Cards for the title, the flip and the end only. Game-style chips label seats, places and topics.
- No narrator over a character line.
- Claims only from the live landing page and Hacktivity's features: about 15 minutes per episode, about an hour per course, nothing to install, staff invited to an organisation, courses chosen for the organisation, a progress page per course, results exported as CSV. See "Claims to verify" at the end.
- No line says "every episode": six of the twenty swap the attack seat for everyday choices. "First, you're the scammer" is about the course's order, not a claim about each episode.
- The attacker's own terms stay ("scammer", "pretext"). Never audit, authorised, test, scope, red team, exercise.
- Never: SCORM, SSO, LMS, figures, rates or percentages (spoken, carded or readable), customer names, compliance, scores or tallies on screen. Standing rule: no claim, picture or number about whether people report what they spot.
- Footage from Cyber Aware episodes only. No take range appears twice.
- Integer pixel scale: 16:9 and 1:1 zoom 1 or 2; 9:16 zoom 0.5625, 1.125 or 1.6875. NPC chats stay at the default, framed off-centre.
- One caption system: small burned captions in all aspects; the game's subtitle bar masked wherever a character speaks.
- Narrator: Sulafat, the CA trailers' voice (`Sulafat_v2`). Pace measured on the voiced cues: 2.3 to 2.7 words a second, about 2.5 on average, plus about 0.3 s per full stop. Estimates below use that.
- UK English in VO, captions and chips ("defence", "organisation").

## Music

PeaceFolk Guitar Motif, in-point 112.50 s, 60 s, gain -5 dB, fade in 0.8, fade out 0.4 (unchanged). Measured hits in the window: 10.47, 15.37, 55.01. The stored analysis (`guitar_motif_75.json`, a different method) also lists onsets near 21.6 and 22.8; the flip moves to 22.8 and needs a measured hit there (spectral-flux check as in MUSIC.md) before lock. If 22.8 is weak, move the flip to the nearest measured onset between 22.5 and 23.2 and slide beats 6 to 9 with it, taking the difference from beat 9.

## Timeline

Every shot gets a frame check before lock. "Checked" in the picture column means the range was checked against the take's markers or take notes; "frame-check" means a still at the in and out points is still needed.

| # | Time | Beat | Picture | Chip / on-screen text | Sound |
|---|---|---|---|---|---|
| 1 | 0.0-3.0 | Title | `ca-open` grammar (see "Title card on the grid"): the seam draws, the red and blue halves fill on the grid, the seat tabs drop, then the surface card opens on the seam carrying the Hacktivity Cyber Aware logo (`brand/hacktivity-cyber-aware-logo-light-nav.svg`, the lock-up the end card already uses) | Tabs YOU: THE ATTACKER and YOU: THE STAFF. No subline (the USP is spoken next) | VO-A at 0.9: "Hacktivity Cyber Aware." (about 1.3 s, ends 2.2). Music in, quiet |
| 2 | 3.0-7.6 | USP stated | ca01 `t02_attack_run` 30.3-32.6 (the supplier email being written in the builder; checked against the r6 beat 1 range and the R6 review's slot marks, slot2 at 32.23), cut at 5.3 to ca01 `t04_payments_inbox` 4.2-6.5 (the payments clerk's inbox; the lure opened at 5.44, card 5.50; checked against marks) | YOU: THE ATTACKER, then YOU: THE STAFF on the cut. Small tag on the second shot: SAME EMAIL | VO-B at 3.2: "Games-based learning, where you see the threat from both sides." (10 words, about 4.3 s, ends 7.5) |
| 3 | 7.6-10.5 | Into the attacker's seat | ca12 `t17r_kit_bag` 7.6-10.5 (the kit dialog is up from 5.53; "Put it on" clicked at 9.23; the sprite changes to the hi-vis courier at 10.07; toast hidden; per take notes, frame-check at 7.6 and 10.4) | YOU: THE ATTACKER | VO-C at 7.9: "First, you're the scammer." (4 words, about 1.6 s, ends 9.5). The disguise lands on the hit's approach |
| 4 | 10.5-15.4 | Attack seat | ca12 `t04_osint_note` 6.3-8.0 (the target noted), ca12 `t05_pretext_card` 5.8-7.4 (the pretext card filled), ca03 `t02_attack_run` 28.0-29.6 (the call screen; take audio muted). As built in r6 | YOU: THE ATTACKER | VO3 at 11.0 (voiced): "Pick a target, build the pretext, make the call." (ends 14.38). Music hit at 10.5 |
| 5 | 15.4-17.7 | The front desk gives in | ca12 `t06r_the_call` 17.0-19.3 (the cleared r3 take, as in r6: "You": "Any chance you can buzz me through to the studio?" 0.0-1.12; Delphine: "Go on then." 1.22-2.25; out before "Studio's"). Masks as r6 `b2_front_desk` | YOU: THE ATTACKER; place tag FRONT DESK | Take audio. Music hit at 15.4 lands on the cut into the desk |
| 6 | 17.7-22.8 | Variety | Three shots, 1.7 s each, cuts at 19.4 and 21.1 (detail below): ca15 `t07_stick_beat` 5.5-7.2 (Fatima's speech bubble, "Hang on, someone's dropped a memory stick over here.", the stick at her feet), ca12 `t23_tailgate` 20.1-21.8 (the gate opens; the courier the player dressed as follows a member of staff through), ca15 `t05_swap_shop` 8.7-10.4 (the Swap Shop sorting game: a card and four bins, the mouse sweeping the bins; no pick, no score) | No seat chip. Topic tags, one per shot, entering 0.3 s after each cut: USB STICKS, TAILGATING, WORKING AWAY (see "Variety beat") | VO7 at 18.0: "About fifteen minutes an episode, an hour a course." (9 words, about 3.7 s, ends 21.7) |
| 7 | 22.8-25.0 | The flip | Blue chapter card "You run the front desk" 1.1 s (on the grid, as r6), then ca12 `t07_flip` 21.89-23.0 | SWITCH SEATS on the cut; YOU: THE STAFF from the card, held | Music hit (to be measured), no VO |
| 8 | 25.0-31.2 | Same visitors | ca12 `t13_lorna_flip` 2.67-8.66 (as r6) | YOU: THE STAFF | Lorna (5.64 s): "You talked your way through that door just now. Here you're the one being asked, same visitors." |
| 9 | 31.2-36.1 | Defend seat | ca01 `t06_payments_verify` 4.6-6.3 (the inbox list, the lure hovered at 4.63 and opened at 5.38; marks checked, frame-check that no counter shows: the "phish stopped" counter only ticks on Confirm at 12.20), ca06 `t05_work_phone_runB` 14.9-16.5 (a text on the work phone; tap 15.16), ca12 `t12_tailgater_card` 4.4-6.0 (a visitor at the desk). Cuts at 32.9 and 34.5 | YOU: THE STAFF; place tags INBOX (31.3), PHONE (32.9), FRONT DESK (34.5) | VO5 at 31.3 (voiced, 4.63 s): "Then it lands on you. Your inbox, your phone, your front desk." Ends 35.93, clear of Adaeze at 36.35 |
| 10 | 36.1-43.4 | The catch, in a voice | ca01 `t05_adaeze_end` 14.7-22.0 (as r6) | YOU: THE STAFF | Adaeze (6.78 s): "Ring the person back on a number you already hold before you change who gets paid, and the wrong account never sees a penny." |
| 11 | 43.4-49.8 | For organisations | ca12 `t01_studio_wide` 7.7-10.5, ca12 `t13_lorna_flip` 0.0-2.0, ca12 `t01_studio_wide` 10.5-12.1 (as r6, last shot 0.8 s shorter). Cuts at 46.2 and 48.2. No organiser screens, no score or number panel | ORGANISERS 43.7-47.6, then PROGRESS 47.6-49.6 | VO8 at 43.5 (voiced, 6.26 s): "For organisations: invite your staff, choose the courses, follow their progress, and export the results." Ends 49.76 |
| 12 | 49.8-54.6 | USP, on the trick the viewer knows | ca01 `t02_attack_run` 33.0-35.6 (the builder mid-fill, clear of beat 2's 30.3-32.6; slot3 at 35.82), then ca01 `t06_payments_verify` 8.3-10.5 (Verify clicked at 8.60, the "What made you say that?" sheet; first tick at 9.91). Cut at about 52.4 on the pause after "training". Frame-check that no score line is in frame (the "Score for this message" line is under the result card from 12.20, outside this range) | YOU: THE ATTACKER, then YOU: THE STAFF on the cut. No claim chips | VO9 at 49.9 (re-voice): "The only security awareness training where your staff play the attacks they defend against." (14 words, about 5.4 s, ends about 55.3, running 0.7 s into the end card) |
| 13 | 54.6-60.0 | End card | `ca-close` as r6: logo lock-up, "Play the scammer. Then catch the scam.", "Play an episode free · Nothing to install", hacktivity.co.uk/cyber-aware | none | VO10 at 55.6 (voiced, 2.93 s, ends 58.53): "Play the scammer. Then catch the scam." Music resolves |

Speech in total: narrator about 34 s, in-game about 14.8 s (the "You" line, Delphine, Lorna, Adaeze), about 49 s of 60.

### Opening, line options

USP line (beat 2). Picked: A.

| | Line | Words, est. | Note |
|---|---|---|---|
| A | "Games-based learning, where you see the threat from both sides." | 10, about 4.3 s | The owner's wording. Plain, and the cut to the staff seat on "both sides" shows it |
| B | "Security awareness you play from both sides: the scam, then the catch." | 12, about 5.0 s | Echoes the end line, so it spends the close's payoff early |
| C | "A game where you see every scam from both sides." | 10, about 4.0 s | "every scam" overclaims |

Attacker-seat line (replaces "This is a scam. You're writing it."). Picked: A.

| | Line | Words, est. | Note |
|---|---|---|---|
| A | "First, you're the scammer." | 4, about 1.6 s | One beat, natural stress on "scammer", and "First" sets up the flip |
| B | "You start as the scammer." | 5, about 1.8 s | Fine, flatter |
| C | "Your first job: be the scammer." | 6, about 2.2 s | Reads like a task card; longer than the gap allows |

The example changes too. The line now sits on the player putting on a courier disguise from the kit bag (ca12 `t17r_kit_bag`), which a viewer reads at once as "I'm about to trick someone". The supplier email moves to beat 2, where it is shown from both seats.

### Variety beat

What it shows: the course is more than forms and inboxes. People talk in the office in speech bubbles, a USB stick turns up on the floor, a disguised courier slips through a door behind staff, and a sorting game.

| Shot | Take, range | What is on screen (source) | Tag |
|---|---|---|---|
| 6a 17.7-19.4 | ca15 `t07_stick_beat` 5.5-7.2 | Fatima's bubble from 5.36, "Hang on, someone's dropped a memory stick over here.", the stick at her feet in frame by 5.5 (takes_ca15 row and marks; frame-check) | USB STICKS |
| 6b 19.4-21.1 | ca12 `t23_tailgate` 20.1-21.8 | The gate opens at 20.1 and the hi-vis courier follows through; Jun's banner is earlier and Yusuf's banner starts at 26.5, so neither is in range (takes_ca12 row; frame-check for any banner) | TAILGATING |
| 6c 21.1-22.8 | ca15 `t05_swap_shop` 8.7-10.4 | Card 1 and the four bins, mouse sweeping the bins (hover only, no pick, no reason panel, no score; takes_ca15 row) | WORKING AWAY |

Silent takes in beats 6b and 6c; 6a's bark audio at -12 dB under VO7, its bubble left visible (no caption for it: the bubble is the picture).

Owner asks this beat could also hold, with a new take each:
- "Picking up a USB" as an action: no take shows a hand on the stick. ca15 `t11b_drop` has the stick in Joanne's hand as she walks to her PC (about 47.9-48.9 s) and on the floor at 38.7 s, but the player's portrait carries a "playtest" label at 25.9-27.9 s and a toast at 17.95-19.8 s, so only 38.7-49 s is usable. Frame-check it as an alternative to 6a. A purpose-made take would be: ca15, the depot floor, the learner walks to the dropped stick and picks it up, toast hidden, 4 s.
- An office-life walk (an NPC going for coffee): ca13 `t07_graham_coffee` 2.95-5.35 exists, but its notes say the player crowds Gwen in the 16:9 crop; keep it as a fallback only.

Topic tags must be real topic names: check USB STICKS, TAILGATING and WORKING AWAY against the seeded course and episode titles before lock (WORKING AWAY was checked against `core_09` and ca20 in the previous build; the other two are unverified).

### Title card on the grid

The grid the CA videos use: the 8-unit square texture (1-unit lines in `rgba(0,0,0,0.12)` every 8 units; one unit is `min(w,h)/540`, so 16 px cells at 1080) drawn on the seat colours `#8c3b2e` and `#2f5f8a`, as in `CaOpen.tsx` (the episode opens) and `CaChapter.tsx` (the red and blue chapter cards). The `ca-open` layout on that grid: a 2-unit `ca-line` seam down the middle (across the middle when stacked), the two seat tabs 8 units in from the top-left of each half (stacked: attacker tab top, defender tab bottom), a `ca-surface` card centred on the seam with a 2-unit ink border and a 2-unit `ca-line` inset rule 3 units in, card width 0.58 of the frame in 16:9 and 0.86 in 9:16 and 1:1, and a 2-unit ink border round the frame.

Why the previous card looked off: it was the `title_plate` style "card" (`CaTitlePlate.tsx`), which draws the halves with no grid at all. In its half style the spread object sets `backgroundImage` first and the `background` shorthand after it, so the shorthand resets the image and the grid never draws (a frame of the earlier render shows flat halves). It also has no seam line, no tabs, no inset rule, and a card sized to its text up to 0.9 of the frame.

The change: build beat 1 as a `ca-open` shot (3.0 s, the course length) with the logo in the card in place of the small mark and GNF title: the logo at an integer scale, centred, about 0.44 of the frame wide in 16:9 and 0.70 in 9:16 and 1:1, inside the 0.58 / 0.86 card, no company line, a `ca-line` stripe at the card's foot. Tabs read YOU: THE ATTACKER and YOU: THE STAFF so the seat words match every chip that follows. If the `title_plate` card stays in use anywhere, fix its key order (`background` before `backgroundImage`) so it draws the grid.

## Lines

Narrator (Sulafat), with start times:
- VO-A, 0.9 (new): "Hacktivity Cyber Aware." Try first to cut it from the voiced VO2 ("Hacktivity Cyber Aware: Security awareness training you can play."), which has a pause at the colon; voice it only if the cut sounds clipped.
- VO-B, 3.2 (new): "Games-based learning, where you see the threat from both sides."
- VO-C, 7.9 (new): "First, you're the scammer."
- VO3, 11.0 (voiced): "Pick a target, build the pretext, make the call."
- VO7, 18.0 (new): "About fifteen minutes an episode, an hour a course."
- VO5, 31.3 (voiced): "Then it lands on you. Your inbox, your phone, your front desk."
- VO8, 43.5 (voiced): "For organisations: invite your staff, choose the courses, follow their progress, and export the results."
- VO9, 49.9 (new): "The only security awareness training where your staff play the attacks they defend against." Caption in two lines: "The only security awareness training" / "where your staff play the attacks they defend against."
  - Alternative: "The only security awareness training where your staff play the attack, then the defence." (14 words, about 5.4 s; keeps the owner's word "defence" in UK spelling, and the order of the cut.)
- VO10, 55.6 (voiced): "Play the scammer. Then catch the scam."

In-game (take audio): "You" and Delphine 2.25 s, Lorna 5.64 s, Adaeze 6.78 s, Fatima's bark under VO7 at -12 dB.

## Captions and silent watch

- Every spoken line is in the .srt and burned small in all three aspects; the game's subtitle bar masked on beats 5, 8 and 10.
- Silent reading: the logo and the two seats at 0 s; the same email under ATTACKER then STAFF while the USP is captioned; the disguise, target, cover story, call and the desk saying yes under YOU: THE ATTACKER; three topic tags over three kinds of play; SWITCH SEATS; YOU: THE STAFF to the end of beat 10; the invoice again under both seats at the close.

## Fun and USP rubric (what the trailer shows)

F1 the USP in the first 8 s (stated, and shown from both seats); F3 a choice and its outcome (dropped from this cut: the ca20 choice shots made way for the variety beat); F4 named, voiced staff (Delphine, Lorna, Adaeze, Fatima); F5 length claim; variety of play (bubbles, a USB stick, tailgating, a sorting game; not a rubric item of its own); O1 the attacker's method (disguise, target, pretext, call); O2 the weakness is human (the desk gives in); O3 the named defence with a cue (Adaeze's call-back rule); O4 empowering tone (Lorna); A1 claims from the landing page and Hacktivity code; A2 nothing operational.

## Owner items this revision changes

These were left open and change with the new opening:
- Beat 2 (the front desk): Delphine's line moves from 3.0 s to 15.4 s and becomes the payoff of "make the call", on the 15.4 hit. Same take and range.
- Spine: now spoken at 3 s ("from both sides") and shown with the invoice from both seats, then the front desk; it is no longer left to chips alone.
- Title look: the full-frame `ca-open` grammar on the grid with the logo in the card, 0-3 s, replacing the plate over footage at 5.3-10.5. The subline "Security awareness training you can play" leaves the screen.
- Organiser beat: 7.2 s down to 6.4 s, chips retimed, VO8 unchanged.
- Captions: new lines VO-A, VO-B, VO-C, VO7, VO9; VO9 now runs 0.7 s into the end card, VO10 moves to 55.6.
- What to hide: new takes in the cut need masks checked: ca01 `t06_payments_verify` (score line and "phish stopped" counter, both outside the chosen ranges), ca15 `t07_stick_beat` (any amber cue, outside), ca12 `t23_tailgate` (banners), ca12 `t17r_kit_bag` (toast hidden in take).
- Topic chips: move from the length beat (over unrelated shots) to the variety beat, one per matching shot; PHISHING EMAILS and VISITORS AND TAILGATING give way to USB STICKS and TAILGATING.
- Flip: moves from 15.4 to about 22.8 and needs a measured hit there.

## Claims to verify

Not checked in this revision against `scenarios/ca*` or Hacktivity's `app/services/cyber_aware_landing.rb`:
- "About fifteen minutes an episode, an hour a course" (carried from the previous script, which cited the landing copy at 4be873cd).
- "Games-based learning": wording only, no product claim, but check it matches how the landing page names the course.
- That ca15 has a USB-stick topic and ca12 a tailgating topic by those names (both are in the take notes; seeded titles not checked).
- The "only" claim: the owner holds the evidence.

## Round 4 changes

| Item | Change |
|---|---|
| Opening 0-10.5 | Logo title card on the grid (0-3), USP spoken over the invoice from both seats (3-7.6), "First, you're the scammer." over the courier disguise (7.6-10.5) |
| "This is a scam. You're writing it." | Replaced by "First, you're the scammer." and a new example (the disguise) |
| Variety | New beat 6 after the call and the desk: speech bubble and USB stick, tailgating, Swap Shop sorting game |
| Length line | "About fifteen minutes an episode, an hour a course." moves into the variety beat |
| USP close | "...where your staff play the attacks they defend against." |
| Red/blue card | Built as `ca-open` on the shared grid, with the logo |
| Removed | Cold open on the email builder, ca06 text-writing under the title, the ca20 and ca10 length shots |
