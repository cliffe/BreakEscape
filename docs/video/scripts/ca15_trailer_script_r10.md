# ca15 trailer script r10 (Shadow IT): play the attacker, then the defender (FINAL)

Owner's direction (27 Nov): "'You drop one as an authorised test' - don't frame these as security audits. This is aimed at a general audience. Instead it's explaining what an attacker does: they play the attacker to understand the threat AND the defender."

This script is complete in itself. It tells one story to a general viewer: staff take shortcuts round IT, here is what each shortcut hands to an attacker, now you play the attacker and see why the trick works, then you play the defender and decide what to do with the same trick. Nothing in the VO, chips, tabs, cards or captions calls the attacker's side a test, an exercise or an audit.

Status: **FINAL** (r10, 27 Nov; the R5 findings are dispositioned in section 14). Script only. No take is recorded and nothing is rendered for it except the close-card probe stills in section 13. Two narrator clips exist (the shared batch clips, M16); the other ten lines are unvoiced. Rules: `docs/video/recipes/ca-trailer-rules.md` as at b071fcc8f (M1 to M18); rule ids are in brackets where a choice rests on one. The edit list will be `tools/video/edits/ca15_trailer_r10.json`, id `ca15_trailer_r10`, with **`"kind": "product"` at edit level** (section 2). `ca15_trailer_r5.json` on disk was built from an older script and must not be rendered as this cut. Length **73.895 s (117 beats)**, 2217 frames at 30 fps. The episode text this script relies on is on this branch only (cf31e6c5d, 8dabd5955, 36378d2a7, voiced at c784c780a, and the kettle line a5ff69226).

House rules in force:

- Narrator VO (Sulafat, the ca15 style) at most 3.0 words a second; every line ends at least 0.3 s before its cut or the next line; no em or en dashes in VO. No narrator over a character line and none while verdict buttons are on screen (M9).
- **Attacker and defender, never an audit.** Banned in VO, chips, tabs, cards and captions: "authorised", "test", "exercise", "audit", "booked", "scope", "pen test", "pentest", "red team", "engagement", "assessment", "simulated" (S2). The game's own text that carries those words is kept out of frame. The attacker's side is told in the attacker's terms: what they leave, why it gets picked up, what happens next.
- **One "The only..." line, the fixed one (S4):** "The only security awareness training where you play the attacker first." Spoken once, at the open, over office footage, from the shared batch clip (M16).
- **"Also inside:" row (S5).** A text-only row on the close card names three topics the episode covers that the cut does not show. No VO.
- **Every voiced line has its words on screen while it is spoken, in all three formats (M5).** Narrator lines over footage and Joanne's and Nilesh's lines get a small burned caption. The narrator lines over cards use the card's own text with `onCard: "hide"` (M5, M13).
- **Retakes hide the speech bubble (M12).** The burned caption is the only copy of a cast line on screen.
- Cards, chips and burned captions at most 28 characters a line. UK English, "Cyber Security" as two words. No "Break Escape" on screen. Close plate "Learn on Hacktivity.co.uk".
- Off screen: scores, tallies ("0 of 6 sorted"), grades, the debrief and an opened inbox message (a worked lure). The trick, why it works and the lesson are shown and said (S7). The one stated lesson is Nilesh's own line in beat 12 (T2); the beat 12 chip applies that same lesson to the stick.
- No in-game terms in VO, cards, chips, tabs or captions. Banned: "pack", "flip", "red-team", "tracker", "session note", "Swap Shop", "Look up", "Carry on", "TL-OPS", "drop" as a noun, "Your call".
- Whole-number output scale on every gameplay shot, no pushins: 16:9 and 1:1 at 1, 2 or 3; 9:16 at 0.5625, 1.125 or 1.6875 (output scale 1, 2, 3; M14). This cut uses nothing at 1.6875. Crop centres on whole source pixels (source 1920 x 1080).
- Every cut on the beat grid (b = 60 / 95 = 0.6316 s). Any cue tied to a card event is timed from the shot's frame-rounded start (section 2), not from beat seconds.
- The term in the title is defined in 12 words or fewer (T1); one stated lesson (T2); two picks, both cases of the same idea, each followed by its cost (T5); the defend half opens on the trick the first half showed (T4).

Ruled points (orchestrating session, 27 Nov). Settled; not owner questions:

1. **S2's count of attacker-voice lines.** Two imperative sentences in one line meet it on ca15, because S3 caps the size of the attacker's seat. The line is v42, "Play the attacker. Leave a stick."
2. **Joanne's cast lines are burned in 16:9, 1:1 and 9:16**, and her speech bubble is hidden in both kettle takes (M12).
3. **The "The only..." line opens the trailer** over held office footage (beat 2); the definition sits on the title card that follows, spoken by v30 (beat 3). The W4 opening line is not used.
4. **Seats.** Beats 1 to 8 use the `full` seat: no frame, no tab, a chip only. The red frame and the `ATTACKER` tab appear on gameplay for the first time at 9a; blue and `DEFENDER` at beat 11. In the edit the staff shots never carry `seat: "attack"`. The red card at beat 4 is red ground only: its tab reads `STAFF` (a per-shot `seat_labels`, section 3), so the word "attacker" is first on screen at 9a.
5. **The beat 4 card reads "Staff take the shortcut"**, red. It names whose shortcut the next four shots show, so the passive VO in beats 5 to 8 has a subject, v41's attacker is plainly a third party, and "Play the attacker." at 43.6 s is the first time the viewer is given a role.
6. **Option cards are not verdict buttons.** The two-option choice cards in beats 5 and 7 are unscored (`consequence-sandbox.js` :15; `mistake.scored` is false), so narration over them is allowed under M9.
7. **Chips.** "Also inside:" `PERSONAL GROUP CHATS`, `FREE APPS`, `APPROVED ALTERNATIVES`. Beat 9b `TO FIND ITS OWNER` (intended cut, ruled point 10) or `SHE'LL PLUG IT IN TO HELP` (fallback). Beat 11 `PLUG IT IN, OR HAND IT IN?`. Beat 12 `HAND IT TO THE SERVICE DESK`.
8. **The edit is `kind: "product"`.** See section 2.
9. **The close is staged** (section 3, Cards): `ca.only` ["Play the attacker,", "then the defender."], timing {0.4, 0.8, 0.8, 0.9, 1.0}, 1:1 `mark_y` 0.14, the role line at lead 0.5 (1.0 if it measures 2.93 s or less) with `onCard: "hide"`, the tagline "Staff take the shortcut · You play both sides", no burned caption on the close.
10. **9b is the PC line.** The intended cut is Joanne at her PC saying "I'll just plug it in and see whose it is.", with the chip `TO FIND ITS OWNER`. The find ("Someone's dropped a memory stick. Whose is this?", chip `SHE'LL PLUG IT IN TO HELP`) is the fallback, used only if a test in section 4 fails.

## 1. The line of thought

Staff take shortcuts round IT, each shortcut hands something to an attacker, and you play that attacker and then the defender to see why it works and what to do about it.

1. **Cause.** Two staff at the kettle: "The file share's crawling again."
2. **The promise.** Over the same office: "The only security awareness training where you play the attacker first." The office the viewer is looking at is the target.
3. **Name and definition, together.** Title card "Shadow IT", with the definition on it and spoken: "the shortcuts staff take that IT doesn't know about."
4. **The response.** Red card "Staff take the shortcut"; "The official way's slow."
5. **Shortcut one, and what it hands over.** Client files go to a personal inbox. An attacker breaks in, and IT never knew the copy existed.
6. **Shortcut two, and what it hands over.** Unknown devices get plugged in, like a visitor's USB stick. Its program copies every folder in reach.
7. **You play the attacker.** "Play the attacker. Leave a stick." The viewer leaves a stick by the kettle: no label, no note. A colleague picks it up and plugs it in at her PC, "to see whose it is", and the chip gives the attacker's reason: to find its owner. (The fallback cut is the find, with the forecast chip: she'll plug it in to help.)
8. **You play the defender.** "Now you defend." "This time, the stick comes to you." The inbox shows a stick that has come to the viewer, and the chip asks the defender's question: plug it in, or hand it in?
9. **The answer.** The chip answers the question in the same verb, `HAND IT TO THE SERVICE DESK`, while Nilesh at that desk gives the wider lesson: "That's shadow IT for you. If the official way's slow, tell us rather than building your own way round."
10. **Close.** "Play the attacker, then the defender." The "Also inside:" row, then the tagline "Staff take the shortcut · You play both sides" and the CTA.

Steps 5 and 6 are the threat, shown with no seat frame and announced by a card that says "Staff". Step 7 is why it works, from the attacker's seat: an attacker does not need to beat a lock, only to leave something a helpful person will pick up. Step 8 turns the same trick round. Step 9 answers both threads on screen: the stick goes to the service desk (chip) and the slow official way is reported to IT (Nilesh), and the tagline then closes the loop with the red card. A listener gets the roles at 3.9 s, 43.7 s, 51.3 s and at the close. A muted viewer gets the stick's answer from the beat 12 chip, on screen for 7.58 s.

The trick and its mirror (T4): the viewer leaves an unlabelled stick where a colleague will find it; the defend half opens on a stick posted to the viewer in a padded envelope with a note. Nilesh says they are the same thing: "A stick in the post is a found stick, whatever the note says. It comes to us, and nobody plugs it in." (ink :61).

The two picks (T5, S6). Both are a quicker way round a slow official one, and each is followed at once by its cost. Card 1: the share has stopped, the files are due Monday, a colleague suggests it and the compose window already offers "Me (personal)" (erb :578). Card 3: a visiting surveyor holds out a stick with the site drawings, "it's quicker than emailing" (erb :612); refusing feels rude.

## 2. Shape

**Edit kind.** The edit carries `"kind": "product"`. A plain CA edit must have a `ca_open` shot first, or second after a gameplay shot of at most 5 s (`lint-edit.mjs`, the CA block); this cut has 10.11 s of office before its title card, and the title card carries a definition, which `CaOpen` cannot. With `kind: "product"` the lint forbids a `ca_open` and applies every other CA rule unchanged. The kind is read nowhere else in the renderer or the audio mix, so it changes nothing on screen or in the sound. The probe in section 13 lints at 0 errors with the key.

Seats: `full` with a chip only (beats 1 to 8), `attack` with the `ATTACKER` tab (9a, 9b), `defend` with the `DEFENDER` tab (11, 12). Purple stripe `#6b4c9a` on the four framed shots. Edit-level `seat_labels` stays unset, so the real tabs read `ATTACKER` and `DEFENDER`; only the red card carries its own per-shot `seat_labels` (section 3).

| # | Beats | Time (s) | Start frame | Dur | Beat | Seat / chip | Footage |
|---|---|---|---|---|---|---|---|
| 1 | 0-6 | 0.00-3.79 | 0 | 3.79 | hook: two staff at the kettle, Joanne: "The file share's crawling again." | full / `THE OFFICE` | **new take t19** |
| 2 | 6-16 | 3.79-10.11 | 114 | 6.32 | the promise, spoken and captioned over the same office; wide from b14 | full / `THE OFFICE` | **new take t19**, running on |
| 3 | 16-28 | 10.11-17.68 | 303 | 7.58 | title card: Shadow IT and its definition, spoken across the card | card | card |
| 4 | 28-33 | 17.68-20.84 | 531 | 3.16 | red card "Staff take the shortcut", on the music drop (b28) | card | card |
| 5 | 33-41 | 20.84-25.89 | 625 | 5.05 | email: card 1, the personal-email option picked | full / `PERSONAL EMAIL` | **new take t16** |
| 6 | 41-51 | 25.89-32.21 | 777 | 6.32 | email cost: "Six months later", card 1's consequence only | full / `SIX MONTHS LATER` | **new take t16** |
| 7 | 51-61 | 32.21-38.53 | 966 | 6.32 | device: card 3, the visitor's USB stick option picked | full / `A VISITOR'S USB STICK` | **new take t16** |
| 8 | 61-69 | 38.53-43.58 | 1156 | 5.05 | device cost: "Six months later", card 3's consequence only | full / `SIX MONTHS LATER` | **new take t16** |
| 9a | 69-76 | 43.58-48.00 | 1307 | 4.42 | you play the attacker: the viewer leaves an unlabelled stick by the kettle | attack / `NO LABEL, NO NOTE` | **new take t11b** |
| 9b | 76-81 | 48.00-51.16 | 1440 | 3.16 | it works: Joanne at her PC, "I'll just plug it in and see whose it is." (fallback: she picks it up, "Someone's dropped a memory stick. Whose is this?") | attack / `TO FIND ITS OWNER` (fallback `SHE'LL PLUG IT IN TO HELP`) | **new take t11b**, later window (pass 2; fallback pass 1) |
| 10 | 81-85 | 51.16-53.68 | 1535 | 2.53 | blue card "Now you defend" | card | card |
| 11 | 85-93 | 53.68-58.74 | 1611 | 5.05 | you play the defender: the inbox list with the padded-envelope row highlighted, held; no message opened; verbs and counter hidden | defend / `PLUG IT IN, OR HAND IT IN?` | **new take t06b** |
| 12 | 93-105 | 58.74-66.32 | 1762 | 7.58 | Nilesh: "That's shadow IT for you. If the official way's slow, tell us rather than building your own way round." | defend / `HAND IT TO THE SERVICE DESK` | **new take t09c** |
| 13 | 105-117 | 66.32-73.89 | 1989 | 7.58 | staged close: the role line with the "Also inside:" row, then the tagline and the CTA | `ca_close` | card |

Total 117 beats = 73.895 s: 6 + 10 + 12 + 5 + 8 + 10 + 10 + 8 + 7 + 5 + 4 + 8 + 12 + 12. Cut points: b6, b16, b28, b33, b41, b51, b61, b69, b76, b81, b85, b93, b105, b117. At 30 fps the shots start on frames 0, 114, 303, 531, 625, 777, 966, 1156, 1307, 1440, 1535, 1611, 1762, 1989 and the cut ends on frame 2217 (73.900 s). The music drop (b28) is the cut into the red card. Beat 2 is 10 beats and beat 3 is 12 (see below); b28 and everything after it are where r8 had them.

**Why the close has 12 beats.** The close now carries two clips: the role line v44 and the shared CTA clip, which measures 3.048 s (M16). The staged card puts the plate up at the split, and the chips are on screen from 1.0 s to the split. For the chips to have 3.0 s the split is 4.0 s; the CTA then starts at 4.1 s and ends at 7.15 s. An 11-beat close is 6.95 s, so it cannot hold that; nor can it hold the tested 2.8 s split once v44's gate is counted (the CTA would have to start by 3.60 s and v44 would be left a 2.80 s gate against a 3.42 s worst case). The twelfth beat is added at the end and nothing before b105 moves. It is not taken from beat 2 alone: moving a beat out of beat 2 and into beat 3 keeps b28, so the red card stays on the music drop and the music keeps its bar line. The measured fixed line fits 10 beats (M17: 0.2 + 4.752 + 0.8 = 5.75 s against 6.32 s). Beat 3 takes the beat: v30's worst-case read is 6.27 s, which under M17 needs 0.2 + 6.27 + 0.8 = 7.27 s, and 11 beats (6.95 s) leave a 0.58 s tail on that read at lead 0.1, short of M17's 0.8 s, where 12 beats (7.58 s) leave 1.21 s. The 10 and 12 split is the script's shape (the 11 and 11 alternative is under M17 in section 3).

**One more beat is free under the ceiling** (118 beats, 74.526 s). Who may take it, in order:

1. **Beat 12**, if Nilesh's line measures over 7.08 s on t09c (7.18 at lead 0.1).
2. **The close**, if v44 measures over 3.43 s (section 3). It becomes 13 beats.
3. **9b (variant B)**, whenever neither of the above needs it: 9b is b76 to b82 (6 beats, 3.79 s) and every later cut moves one beat. On the fallback find it gives a muted viewer 0.95 s clear after Joanne's line to read the chip, against 0.32 s in the default; on the intended PC line the clip ends 0.83 s before the 5-beat cut and variant B is not needed.

If both 1 and 2 are needed, beat 12 takes the beat and the close uses its reserve v44r. The default cut, and every table in this script, has the 5-beat 9b and no extra beat.

Joins: beats 1 and 2 are one continuous piece of t19, so b6 is a shot boundary and not a visible cut. Seam into and out of every card. Hard cuts elsewhere, including 9a to 9b and the b14 wide. No glitch join.

Balance: the office open 16 beats, 10.1 s; title and red card 17 beats, 10.7 s; email pick and cost 18 beats, 11.4 s; device pick and cost 18 beats, 11.4 s; the attacker's seat 12 beats, 7.58 s (10.3 percent, about its size in the episode: one optional step, S3); the defender's seat (beats 10 to 12) 24 beats, 15.2 s; close 7.58 s.

## 3. Narrator VO

**The gate.** Gate = window - lead - 0.3. An unvoiced line is scripted only if the longer of these two reads is at or under its gate:

- **Stops read** = words x 0.495 s + 0.3 s for each internal stop (full stop, colon, question mark or comma inside the line).
- **Rate read** = words x 0.57 s, the measured rate of two cached clips that contain their own pauses: `~/video-takes-local/ca15/vo/Sulafat_v2/trim/v1.mp3` (9 words, 5.112 s) and `~/video-takes-local/ca15/vo/Sulafat_v2/trim/v11.mp3` (10 words, 5.760 s). The ca16 folder has files of the same names that are different lines; they are not used.

"Hacktivity.co.uk" counts as one word.

| id | Beat | Line | Words | Stops | Window | w/s at gate | Lead | Gate | Stops read | Rate read | Worst | Slack | Ends | Margin to cut |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| only (batch) | 2 | "The only security awareness training where you play the attacker first." | 11 | 0 | 6.32 | 1.86 | 0.1 | 5.92 | measured | measured | **4.752** | 1.16 | 4.85 | 1.47 |
| v30 | 3 | "Shadow IT: the shortcuts staff take that IT doesn't know about." | 11 | 1 | 7.58 | 1.53 | 0.1 | 7.18 | 5.75 | 6.27 | 6.27 | 0.91 | 6.37 | 1.21 |
| v31 | 4 | "The official way's slow." | 4 | 0 | 3.16 | 1.45 | 0.1 | 2.76 | 1.98 | 2.28 | 2.28 | 0.48 | 2.38 | 0.78 |
| v32 | 5 | "Client files go to a personal inbox." | 7 | 0 | 5.05 | 1.54 | 0.2 | 4.55 | 3.47 | 3.99 | 3.99 | 0.56 | 4.19 | 0.86 |
| v41 | 6 | "An attacker breaks in. IT never knew the copy existed." | 10 | 1 | 6.32 | 1.69 | 0.1 | 5.92 | 5.25 | 5.70 | 5.70 | 0.22 | 5.80 | 0.52 |
| v34 | 7 | "Unknown devices get plugged in. Like a visitor's USB stick." | 10 | 1 | 6.32 | 1.72 | 0.2 | 5.82 | 5.25 | 5.70 | 5.70 | 0.12 | 5.90 | 0.42 |
| v35 | 8 | "Its program copies every folder in reach." | 7 | 0 | 5.05 | 1.54 | 0.2 | 4.55 | 3.47 | 3.99 | 3.99 | 0.56 | 4.19 | 0.86 |
| v42 | 9a | "Play the attacker. Leave a stick." | 6 | 1 | 4.42 | 1.49 | 0.1 | 4.02 | 3.27 | 3.42 | 3.42 | 0.60 | 3.52 | 0.90 |
| v43 | 10 | "Now you defend." | 3 | 0 | 2.53 | 1.41 | 0.1 | 2.13 | 1.49 | 1.71 | 1.71 | 0.42 | 1.81 | 0.72 |
| v46 | 11 | "This time, the stick comes to you." | 7 | 1 | 5.05 | 1.50 | 0.1 | 4.65 | 3.77 | 3.99 | 3.99 | 0.66 | 4.09 | 0.96 |
| v44 | 13 | "Play the attacker, then the defender." | 6 | 1 | see below | 1.75 | 0.5 (1.0, gate 2.93, if v44 is 2.93 s or less) | 3.43 | 3.27 | 3.42 | 3.42 | 0.01 | 3.92 | (next line) |
| cta (batch) | 13 | "Learn on Hacktivity.co.uk." | 3 | 0 | see below | 0.98 | 4.1 | 3.18 | measured | measured | **3.048** | 0.13 | 7.15 | 0.43 |

**Frames note (gates are in beat seconds).** The table computes every window in beat seconds (n x 0.63158 s). The edit runs on whole frames at 30 fps, and shot starts round to a frame, so some windows are a little shorter and some a little longer than the table says. Frame-exact figures for the three thinnest lines that sit on a shortened window: **v41**, beat 6 is 189 frames (6.300 s), gate 5.90, slack 5.90 - 5.70 = **0.20** (table 0.22). **v31**, beat 4 is 94 frames (3.133 s), gate 2.733, slack 2.733 - 2.28 = **0.45** (table 0.48). **v46**, beat 11 is 151 frames (5.033 s), gate 4.633, slack 4.633 - 3.99 = **0.64** (table 0.66). The same arithmetic gives beat 2 as 189 frames (6.300 s, only-line slack 1.15, not 1.16) and v35 as 151 frames (slack 0.54). v34 (190 frames, 6.333 s, slack 0.13) and the close (228 frames, 7.600 s; v44 slack 0.03) go the other way. No line is put at risk: the thinnest stay v44, v34 and v41. **Rule: the edit list uses frames.** Every in, out, cue time and shot duration in `ca15_trailer_r10.json` is written from the frame table in section 2 (shot start frames and frame counts), never from beat seconds, and the M17 pass re-checks each gate against its frame window.

85 narrator words: 11 + 11 + 4 + 7 + 10 + 10 + 7 + 6 + 3 + 7 + 6 + 3. The fastest line would be 1.75 words a second if it filled its gate. Beats 1, 9b and 12 carry no narration, and no narrator line overlaps a cast line (M9): Joanne's hook clip ends 2.63 s in and the fixed line starts at 3.90 s; v42 ends 0.90 s or more before the cut into 9b.

**The two batch clips (M16).** `~/video-takes-local/ca_batch/vo/Sulafat_v2/trim/only.mp3` is 4.752 s and `cta.mp3` is 3.048 s by ffprobe on 27 Nov. Neither is voiced again for this cut and neither has a per-episode id.

- `only.mp3`: ceiling 5.92 s in beat 2 (6.32 - 0.1 - 0.3). Measured 4.752 s, 1.16 s under. No fallback is needed.
- `cta.mp3`: ceiling 3.18 s (the close's 7.579 s, less its 4.1 s start, less 0.3). Measured 3.048 s, 0.13 s under. If a later re-voice of the batch clip comes in over 3.18 s, the close takes the free beat (13 beats, ceiling 3.81 s).

**The close, timed.** Times are from the close's first frame (1989, 66.300 s):

| Close time | Global | What |
|---|---|---|
| 0.0-0.8 | 66.300-67.100 | the halves slide and shrink |
| 0.5 (1.0) | 66.800 (67.300) | v44 starts ("Play the attacker, then the defender."), cue hidden; at lead 1.0 if v44 measures 2.93 s or less |
| 0.8, 0.9 | 67.100, 67.200 | logo and "Shadow IT"; `url` time (the plate itself waits for stage 2 on a staged close) |
| 1.0 | 67.300 | **stage 1:** the `only` lines "Play the attacker," / "then the defender." with "Also inside:" and three chips |
| 4.0 | 70.300 | **stage 2:** the two-line tagline ("Staff take the shortcut" / "You play both sides") and the plate "Learn on Hacktivity.co.uk" |
| 4.1 | 70.400 | `cta.mp3` starts; ends 7.15 (73.448) |
| 7.6 | 73.900 | end (frame 2217) |

The chips are up for **3.0 s** (frames 2019 to 2109). The plate is on screen 0.1 s before "Learn" is spoken. At the default lead v44 starts 0.5 s before its words appear in the `only` lines; the halves are still closing for the first 0.3 s of that. After voicing, a v44 of 2.93 s or less moves to lead 1.0, which is the moment the `only` lines appear (M17 list above). v44's gate is set by the CTA: the CTA may start as late as 4.23 s and still clear the cut by 0.3 s, so v44 may run to 3.93 s on the close clock, a length of 3.43 s. The CTA starts at the later of 4.1 s and v44's end + 0.3 s. Forecast for v44 is 2.0 to 2.8 s (cached six-word clips with one stop run 1.97 to 2.54 s), so in practice the CTA starts at 4.1 s and v44 ends more than a second before it. The CTA's 0.43 s to the cut meets the 0.3 s rule and is under M17's 0.8 s tail; the plate is a held card, and the M17 pass may still give the close the free beat.

Three unvoiced lines are thin: v44 (0.01 on the rate read), v34 (0.12) and v41 (0.22; 0.20 in frames, see the frames note). v30 has 0.91 now that its title card has 12 beats. They are voiced and measured first (section 11). The rate read overstates plain lines (cached plain clips run 0.33 to 0.43 s a word), so the slack figures are a floor. v42 is forecast at 2.6 to 3.2 s.

**v42 against the picture.** In 9a the learner walks for about 2.3 s, the item menu opens about 2.33 s in and the stick lands at 3.03 s. v42 starts at lead 0.1, so "Leave a stick." is heard as the menu opens and the stick goes down. No word is tied to a frame.

**After voicing (M17).** Measure each clip, compare it with its gate, and only then choose between the line and its reserve. A clip over its gate is replaced by its reserve; a line is never trimmed, sped up or given time from a neighbour (M4). If v43 measures over 2.13 s it is dropped and the blue card carries the words. Then re-time: each voiced shot is cut to the fewest whole beats that give 0.2 s lead, the clip and 0.8 s tail, cards and held text keeping their reading time; freed beats go first to 9b, then to the close. Any change before b28 has to keep the red card on the drop. Four re-time points are settled in advance:

- **Beats 2 and 3 are 10 and 12 beats.** Beat 2 meets M17 as it stands (0.2 + 4.752 + 0.8 = 5.75 s against 6.32 s; 9 beats is 5.68 s and too short). Beat 3 needs 7.27 s on v30's worst read (6.27 s), which 12 beats (7.58 s) hold and 11 beats (6.95 s) do not. **Re-time alternative:** if v30 measures 5.95 s or less, 11 beats suffice for the title card and the shape can return to 11 and 11 (b17 as the cut, frame 322, wide from b15). Beat 2 is then one beat over M17, and the written reason is the b15 wide: the close office holds until 0.82 s after the fixed line ends (8.652 s to 9.467 s, which is M17's tail), then the wide shows the room with people moving for the last two beats (b15 to b17), and with v30 short the extra beat has no other home that keeps b28 on the drop. Either shape keeps b28 and the total.
- **v44's lead.** v44 starts at lead 0.5 and its words reach the screen at 1.0 s, so the first words are heard over the closing halves with no text (M13). If v44 measures **2.93 s or less**, its lead becomes **1.0** (gate at 1.0 is 7.579 - 0.3 - 3.048 - 0.3 - 1.0 = 2.93 s), so speech and words start together. Up to 3.43 s keeps lead 0.5. If it measures more than 2.93 s, keep 0.5 and accept it: a muted viewer loses nothing, as the `only` lines are on screen for the whole line.
- **v44 over its gate.** If v44 measures over 3.43 s, the first fallback is the batch spare `cta_c` (2.880 s, M16), which lifts the gate at lead 0.5 to 3.60 s (3.10 s at lead 1.0). Then v44r. The brand word in `cta_c` awaits a listen by the owner (M16).
- **Frame-rounded starts.** The beat 2 and 3 starts are frames 114 and 303 under the 10 and 12 split, and frames 114 and 322 under the alternative.

Reserves, voiced in the same run:

| For | Reserve | Words | Worst at the same lead | Slack |
|---|---|---|---|---|
| v30 | v30r "Shadow IT: shortcuts staff take that IT doesn't know about." | 10 | 5.70 | 1.48 |
| v41 | v41r "Someone breaks in. IT never knew the copy existed." | 9 | 5.13 | 0.79 |
| v34 | v34r "Devices get plugged in. Like a visitor's USB stick." | 9 | 5.13 | 0.69 |
| v42 | v42r "Now you play the attacker." | 5 | 2.85 | 1.17 |
| v46 | v46r "The stick comes to you." | 5 | 2.85 | 1.80 |
| v44 | v44r "Play both sides." | 3 | 1.71 | 1.72 |

With v30r the title card's body line 1 becomes "Shortcuts staff take" (20). With v42r the seat has no imperative line and the S2 count is not met, so that case goes back to the orchestrating session; its caption is "Now you play the attacker." (26). With v44r the `only` lines become one line, "Play both sides." (16), and the tagline reverts to "Play the attacker · Then the defender", so the roles are still said once on screen and the tagline does not repeat the `only` line.

Ids. No narrator clip exists on disk for any id from v30 up. The ten lines to voice are v30, v31, v32, v34, v35, v41 to v44 and v46. v47 is the alternative wording of v41 in owner question 6. v40 and v45 are not used: the open is the batch clip.

Voicing notes. v30: a short pause after "Shadow IT", then level. v31: level, stress on "slow". v32 plain. v41 and v35: plain, no menace, present tense; v41 a clear break between the sentences and stress on "I.T.". v34: a pause before "Like", stress on "visitor's". v42: an invitation with a grin in it, a brief break between the two sentences, stress on "Play" and "Leave". v43: level, stress on "defend", no pause. v46: a light comma after "This time", stress on "you". v44: a light comma after "attacker", level, no rise at the end.

Truth checks, against the episode on this branch:

- **The fixed line:** true of this episode: the kiosk heading "Try the attacker's side" (erb :652), Nilesh's "Before we go on, try the attacker's side" (ink :86), and the step's place ahead of `defend` (erb :776 to :779). In the episode the learner takes the shortcuts before the stick step, so "first" means before defending; the card "Staff take the shortcut" keeps the cut from implying otherwise. "The only" is the owner's claim for the course.
- **v30:** the brief (erb :657) and Nilesh (ink :68): work on "devices, apps, accounts or services that IT doesn't know about or hasn't approved, usually as a shortcut"; the scope note (erb :560) says "the shortcuts staff take round IT". The definition part is 9 words.
- **Card "Staff take the shortcut" and v31:** `habitLine` (erb :664) and Nilesh's "If the official way's slow" (ink :65), which beat 12 repeats. It answers the hook (erb :1583) and card 1 (erb :578). The people taking the shortcuts in cards 1 and 3 are staff.
- **v32:** card 1, `send_personal`: "Send the client files to your personal email to finish at home" (erb :588).
- **v41:** "Months on, the personal inbox was broken into. The client files were still in its sent items, and IT had never known the copy was there, so nobody could protect it or take it back. The client got a convincing fake invoice built from them." (erb :691). The episode does not name who broke in; someone who breaks into an inbox and builds a fake invoice from it is an attacker in plain speech.
- **v34:** card 3, "Plug the visitor's USB stick into your work laptop" (erb :616); the visitor is a surveyor with his own stick (erb :612). "Unknown device" is the episode's term (ink :87, :48).
- **v35:** "It carried a program that ran on yours and copied the folders it could reach" (erb :699). The line does not say an attacker planted the visitor's stick; nobody did.
- **v42:** ink :86 to :89: "try the attacker's side. One USB stick, no label, no note." and "Leave it next door, somewhere people stop. Then watch who picks it up."
- **Chip `NO LABEL, NO NOTE`:** ink :86, word for word; ink :93 gives the reason. The item menu in the shot reads "Unlabelled USB stick" (a t11b assert).
- **Chip `SHE'LL PLUG IT IN TO HELP`:** Joanne takes the stick to her PC and plugs it in (erb :1599 to :1607), her next bark is "I'll just plug it in and see whose it is." (erb :1614), and Nilesh gives her reason (ink :92, :93, :47).
- **v43:** the inbox step: "decide what to do with each" (erb :665); the stage id is `defend`.
- **v46:** two inbox rows are sticks that came to the learner: "A padded envelope came in for you, marked from the client" (erb :323, body :325 "Inside there's a USB stick and a handwritten note") and the Expo catalogue stick (erb :408). The line does not say an attacker sent either.
- **Chip `PLUG IT IN, OR HAND IT IN?`:** "the kind move is to hand it in rather than plug it in" (erb :433).
- **Chip `HAND IT TO THE SERVICE DESK`:** "don't plug it in, not even to see what's on it or who it's from. Hand it to IT, who can check it safely." (erb :345); "It comes to us, and nobody plugs it in." (ink :61). Nilesh is the IT service desk; the chip is his "tell us" applied to the stick, so the cut still states one lesson.
- **v44:** the two roles in the episode's order.
- **"Also inside:" chips:** `PERSONAL GROUP CHATS` is choice card 2 (erb :595). `FREE APPS` is choice card 4 (erb :629), the row "Edit any PDF free, everyone's using it" (erb :445) and its flag (erb :379). `APPROVED ALTERNATIVES` is "Match each shortcut to the approved way" (erb :764) and Nilesh's software-portal message (erb :529). None is shown or named elsewhere in the cut.

**Words on screen for each voiced line (28 or fewer a line, all three formats):**

- Hook (Joanne): "The file share's\ncrawling again." (16 / 15)
- The fixed line. A: "The only\nsecurity awareness training" (8 / 27). B: "where you play\nthe attacker first." (14 / 19)
- v30: the title card's own text, on screen for the whole line. Cue `onCard: "hide"` **and** `caption` "Shadow IT:\nthe shortcuts staff take\nthat IT doesn't know about." (10 / 24 / 27)
- v31 "The official way's slow." (24)
- v32 "Client files go\nto a personal inbox." (15 / 20)
- v41 A: "An attacker breaks in." (22). B: "IT never knew\nthe copy existed." (13 / 17)
- v34 A: "Unknown devices\nget plugged in." (15 / 15). B: "Like a visitor's USB stick." (27). With v34r, A is "Devices get plugged in." (23)
- v35 "Its program copies\nevery folder in reach." (18 / 22)
- v42 A: "Play the attacker." (18). B: "Leave a stick." (14)
- 9b (Joanne, intended): "I'll just plug it in\nand see whose it is." (20 / 20), for the length of the clip. Fallback: A "Someone's dropped\na memory stick." (17 / 15), B "Whose is this?" (14)
- v43: the blue card's own text, "Now you defend" (14). Cue `onCard: "hide"`
- v46 "This time, the stick\ncomes to you." (20 / 13)
- Nilesh, beat 12: section 4
- v44: the close card's `only` lines, "Play the attacker," (18) and "then the defender." (18), from 1.0 s, then the tagline "Staff take the shortcut" / "You play both sides" from 4.0 s. Cue `onCard: "hide"`, `caption` "Play the attacker,\nthen the defender."
- cta: the plate "Learn on Hacktivity.co.uk" (25), up 0.1 s before the clip. Cue `onCard: "hide"`

**The lint and narrator captions.** The lint applies the 28-character limit to every narrator cue, hidden or not, unless `caption` is `false`. It reads `caption` if the cue has one and `text` otherwise. So every cue whose `text` runs over 28 characters on one line carries a `caption` with `\n` breaks, including the hidden v30 and v44; the `caption` is also what the .srt prints. `CaVo` sets `pre-line` whenever `caption` is present.

**Two cues on one clip.** The fixed line, v41, v34 and v42 each carry an A and a B text. `CaVo` shows one cue at a time and the lint forbids overlapping cues, so each is two cues in `vo[]` (`onlya`, `onlyb`, `v41a`, and so on), with the `file` on the A cue only. For v41, v34 and v42 the split is the clip's own internal silence, read after voicing: v41 after "in.", v34 after "in.", v42 after "attacker.". For the fixed line the clip is measured: its one mid-line gap is at 2.44 to 2.51 s, after "training", so `onlya` runs 3.900 to 6.370 s and `onlyb` 6.370 to 8.652 s (beat 2 starts on frame 114, 3.800 s; lead 0.1). Expected lint warning, accepted: audio more than 0.3 s past its cue on the four A cues. The .srt has two entries for each of the four lines.

**Forced line breaks on cast lines.** A cast-line caption (the hook, 9b, the two Nilesh captions) is a `lines[]` entry on a gameplay shot: write `\n` in `lines[].text` and set `"caption_breaks": true` on that shot. Those shots give each `lines[]` entry no `speaker` key: the lint adds the prefix ("Nilesh: ", 8 characters) to line 1 and that would put Nilesh A at 33.

Caption size: the caption skin's smallest step in every format; record the size per format in the edit list notes.

Cards:

- **Title card (beat 3)**, a plain `card` with `style: "ca"`: `text` "Shadow IT" (9); `body` "The shortcuts staff take" (24) and "that IT doesn't know about" (26). No `tool` field: the card draws its own `CYBER AWARE` tab, and a kicker with the brand name would print the brand twice. The whole card is up from the first frame for 7.58 s and the narrator speaks across it.
- **Red card (beat 4).** "Staff take the shortcut" (23), `chapter: "attack"` for the red ground. The card wraps it as "Staff take / the shortcut" in 1:1 (probe still). `chapter: "attack"` draws a tab at the card's top left, which reads `ATTACKER` by default; under that tab the card would say the opposite of what it says. The card carries its own per-shot `seat_labels`, with no edit-level `seat_labels` (that would rename the real tabs at 9a, 9b, 11 and 12):

```json
{ "id": "red", "type": "card", "style": "ca", "chapter": "attack",
  "text": ["Staff take the shortcut"], "seat_labels": { "attack": "STAFF" } }
```

  `CaChapter` reads `shot.seat_labels?.attack` for the tab. The probe lints at 0 errors and the 1:1 still shows a red tab reading `STAFF` and nothing else changed. `THE OFFICE` is an alternative label that matches the chips.
- **Blue card (beat 10).** "Now you defend" (14), `chapter: "defend"`.
- **Close (beat 13)**, the `ca-close` preset, staged, 12 beats:

```json
"ca": {
  "name": "Shadow IT",
  "tagline": "Staff take the shortcut · You play both sides",
  "only": ["Play the attacker,", "then the defender."],
  "hacktivity": "Hacktivity Cyber Aware",
  "cta": "Learn on Hacktivity.co.uk",
  "wordmark": ["HACKTIVITY", "CYBER AWARE"],
  "alsoInside": ["PERSONAL GROUP CHATS", "FREE APPS", "APPROVED ALTERNATIVES"],
  "layout": { "1:1": { "mark_y": 0.14 } },
  "timing": { "slide_end": 0.4, "shrink_end": 0.8, "text": 0.8, "url": 0.9, "tag": 1.0 },
  "stages": { "split": 4.0 }
}
```

Stage 1 (1.0 to 4.0 s): logo, "Shadow IT", the two `only` lines, "Also inside:" and the three chips (20, 9, 21), on one row in 16:9 and one to a line in 9:16 and 1:1. Stage 2 (4.0 s to the cut): logo, "Shadow IT", the tagline as "Staff take the shortcut" (23) and "You play both sides" (19), and the plate (25). The tagline does not repeat the `only` lines; it closes the loop with the red card (T7). Checked by still in 1:1, 16:9 and 9:16 at both stages (section 13): nothing overlaps and nothing is clipped. In 16:9 the `only` lines and chips are small (the chip row is the card's smallest step); they are legible on the still and are text the voice is also saying.

Chips on gameplay: `THE OFFICE` (10), `PERSONAL EMAIL` (14), `SIX MONTHS LATER` (16), `A VISITOR'S USB STICK` (21), `NO LABEL, NO NOTE` (17), `TO FIND ITS OWNER` (17), `SHE'LL PLUG IT IN TO HELP` (25, fallback), `PLUG IT IN, OR HAND IT IN?` (26), `HAND IT TO THE SERVICE DESK` (27). All upper case and 28 or under.

**Chip widths, computed.** All three formats have a short side of 1080, so the tab font is 24 px and the chip font 16 px (Press Start 2P, one em a character, `nowrap`). Chip width = characters x 16 + 26 padding + 8 border. On a framed seat the chip starts at 246 px (after an 8-character tab); on `full` at 12 px.

| Chip | Chars | Starts | Width | Right edge of 1080 |
|---|---|---|---|---|
| `HAND IT TO THE SERVICE DESK` | 27 | 246 | 466 | 712 |
| `PLUG IT IN, OR HAND IT IN?` | 26 | 246 | 450 | 696 |
| `SHE'LL PLUG IT IN TO HELP` | 25 | 246 | 434 | 680 |
| `TO FIND ITS OWNER` | 17 | 246 | 306 | 552 |
| `A VISITOR'S USB STICK` (full) | 21 | 12 | 370 | 382 |

## 4. Character lines

| Beat | Speaker | Line | Caption (all three formats) | Source | Audio |
|---|---|---|---|---|---|
| 1 hook | Joanne (kettle chatter) | "The file share's crawling again." | "The file share's\ncrawling again." (16 / 15), for the length of the clip | erb :1583, third line of Joanne's `ca15_kettle` pool (a5ff69226) | cached, `tts_cache/ca15_shadow_it/feba2d607d58151d92fde440a24a6968.mp3`, 1.872 s (speech 0 to 1.63). Laid in at `share_line` (1.0 s into the shot; speech ends 2.63 s in, 1.16 s before b6), take audio muted |
| 9b fallback (the find) | Joanne | "Someone's dropped a memory stick. Whose is this?" | A: "Someone's dropped\na memory stick." (17 / 15). B: "Whose is this?" (14). A to B at 1.90 s into the clip, inside its 0.51 s silence (1.64 to 2.15), so at most two lines are up beside the chip | erb :1596, bark on `npc_picked_up:ca15_red_stick` | cached, `tts_cache/ca15_shadow_it/570745991c46ff0775faec32350e5944.mp3`: 3.144 s, speech 0.00 to 1.64 and 2.15 to 2.785 |
| 9b (intended, if the tests pass) | Joanne at her PC | "I'll just plug it in and see whose it is." | "I'll just plug it in\nand see whose it is." (20 / 20) | erb :1614, bark on `npc_use_started:ca15_ops_pc` | cached, `tts_cache/ca15_shadow_it/67a59ffe83dd45692e5d51c978d05995.mp3`: 2.280 s, speech ends about 1.89 s |
| 12 nilesh | Nilesh | "That's shadow IT for you. If the official way's slow, tell us rather than building your own way round." | A: "That's shadow IT for you." (25). B: "If the official way's slow,\ntell us rather than\nbuilding your own way round." (27 / 19 / 28). A to B at 2.35 s into the clip, inside its measured silence (2.12 to 2.58 s) | ink :65, after the sort is complete | voiced at c784c780a; `tts_cache/ca15_shadow_it/f64426aacb79ea3a3f5a4e43833cd38c.mp3`, 7.368 s, speech 0.176 to 6.943 s. L is 6.94 s, to be confirmed on t09c |

**Beat 9b timing, fallback (the find).** In = `find_line` - 0.05, take audio muted, cached clip laid in at 0.05 s. Speech runs 0.05 to 1.69 and 2.20 to 2.835; the cut is at 3.158, so the line ends 0.32 s before it. The clip file runs 0.04 s past the cut as silence: cut it at the shot's out point. In variant B the cut is at 3.789 and the line ends 0.95 s before it.

**The two 9b endings.** t11b is recorded twice (section 6): once letting Joanne walk to her PC and say the erb :1614 line, once holding her at the kettle after she picks the stick up. **The PC line is the intended cut** (ruled point 10): it shows the plug-in in her own words, so the attacker's reason is heard and not forecast, and it sets up the defend half's question ("plug it in, or hand it in?"). 9b is then the PC window (in = `pc_line` - 0.05; the 2.28 s clip ends 0.83 s before the 5-beat cut), the chip is `TO FIND ITS OWNER` (17), and the caption is the two lines above. It lifts the attacker-method score (section 8) from 2 to 3 and gives up the moment of the find. The fallback is the find ("Whose is this?") with the chip `SHE'LL PLUG IT IN TO HELP`. The choice is made once, on the two recorded windows, by whoever builds the edit with CA0, on these tests, all of which the PC window must pass: (1) Joanne and her PC read at zoom 2 in 16:9 without the stick's travel being missed; (2) the 9a to 9b cut still reads as "the stick I left"; (3) the viewer sees the stick in her hand or on her desk in the first second, or "it" has no referent. If any fails, the find stands.

**Beat 12 timing.** W = 7.58 s (12 beats). In = `line_start` - 0.2. On earlier footage Nilesh's next line starts 0.723 s after this one ends, so:

> out = min(`line_start` + W - 0.2, `line_end` + 0.55), then hold that last frame (mouth closed, eyes open, portrait up, no subtitle of the next line) to the cut.

If the frame at `line_end` + 0.55 is mid-blink on t09c, freeze the `line_end` + 0.4 frame. On the measured clip (L 6.94 s) the window ends first and no freeze fires; the line ends 0.44 s before the cut. The line fits 12 beats up to L = 7.08 s, 7.18 s at lead 0.1. Beyond that, beat 12 takes the free beat (section 2).

## 5. Shot list and framing

Takes live in `~/video-takes-local/ca15/takes/`. New takes run with the standard ca15 flags (`--hide-hud --zoom-step 1`) from this branch. Zoom is given as 16:9 / 9:16 / 1:1; cx and cy are source pixels of the 1920 x 1080 frame.

**Crop geometry** (`visibleRect`, `timeline.js`; an axis wider than the source is centred, the other is clamped inside the source; M14):

| Format | Zoom | Output scale | Source area shown | Centre limits |
|---|---|---|---|---|
| 16:9 | 1 | 1 | 1920 x 1080 | fixed |
| 16:9 | 2 | 2 | 960 x 540 | cx 480 to 1440, cy 270 to 810 |
| 1:1 | 1 | 1 | 1080 x 1080 | cx 540 to 1380 |
| 1:1 | 2 | 2 | 540 x 540 | cx 270 to 1650, cy 270 to 810 |
| 9:16 | 0.5625 | 1 | 1080 wide x the full 1080 height, with 420 px of void above and below | cx 540 to 1380; cy fixed at 540 |
| 9:16 | 1.125 | 2 | 540 wide x 960 tall | cx 270 to 1650, cy 480 to 600 |

In 9:16 the panels (beats 5 to 8 and 11) are at 0.5625: the panel is at native size in the middle of the frame, the chip sits in the void above it and the burned caption in the void below. The kettle shots and Nilesh are at 1.125.

**Crops on the two kettle takes are measured on the take.** NPCs stand with their feet at the floor base of the thing they are using, about 25 px lower than on footage recorded before 27 Nov, so no centre from older footage carries over. With the bubble hidden the crop only has to hold the people: measure the union box of the people in the shot (in 9a, the learner and the stick). If it is at most 508 px wide (540 less 16 px each side), 9:16 is 1.125 and 1:1 is 2, centred on the box, cy inside the limits above. If it is wider, that format drops one step for that shot (9:16 to 0.5625, 1:1 to 1). 16:9 at zoom 2 has 960 px and is not at risk.

**Panel text size and the caption (M18).** The game's panel text is 16 px in the stylesheets (`awareness-skin.css`, `mail-client-minigame.css`), so at output scale 1 it is 16 output px in every format, half of M18's 32 px floor. The text that carries the point in each panel shot is one item: the picked option (5, 7), the consequence's key sentence (6, 8), the highlighted row's subject (11). Each gets a take-frame inset (M15) at scale 2, 32 output px, where it fits:

| Beats | Inset source (rectangle measured on the take) | Label (20 or fewer) |
|---|---|---|
| 5 | the text of the picked option of card 1, from the click | `THE SHORTCUT` (12) |
| 6 | the clause "IT had never known the copy was there" | `SIX MONTHS LATER` (16) |
| 7 | the text of the picked option of card 3, from the click | `THE SHORTCUT` (12) |
| 8 | the clause "copied the folders it could reach" (about 270 px, 540 px at scale 2), not the whole sentence "It carried a program that ran on yours and copied the folders it could reach" (77 characters, about 600 px at 16 px, which would be 1200 px at scale 2) | `SIX MONTHS LATER` (16) |
| 11 | the subject cell of the highlighted envelope row, not the row (the sender and time columns would make it too wide) | `IN YOUR INBOX` (13) |

**The rectangle is the text, not the button.** For beats 5 and 7 the inset source is the text run of the option, not its button box, which is wider. Every inset is at scale 2 (32 output px for 16 px text). A 524 px rectangle is 1048 px at scale 2, inside 1080 px with a 16 px gutter, so a scale-2 inset fits in every aspect if the rectangle is 524 px wide or less.

**Where an inset goes.** The choice-card panel (beats 5 and 7) and the cost panels are 716 x 632 px at output scale 1 in the middle of the frame. **Beat 11's inbox panel is 956 wide** (x 480 to 1436); its height is not given by anything in the script and is **listed for the dry run** (t06b records the panel rectangle with the row rectangle). The band above it is therefore unmeasured: if the panel is taller than 632 px the band is smaller than 224 px, and beat 11's inset falls back to the beat 11 rule below. The side margin is 482 px in 16:9, still too narrow for a 1048 px inset, so the inset goes above the panel in every aspect. In 16:9 its side margins are 602 px, too narrow for a 1048 px inset, so in all three aspects the inset goes in the band above the panel, centred on it, with the caption's footprint below the panel clear. **Chip geometry.** On a `full` seat (beats 5 to 8) the chip runs y 12 to 58 (16 px font, 11 px padding, 4 px borders). On a framed seat (beat 11, `defend`) it is the tab's height, 56 px, from y 10, so y 10 to 66. The inset's label tab sits 36 px above the inset (40 px tall, 4 px inside the box), so an inset at `y` has its tab top at y - 36. At the old `y` 96 the tab top is y 60: 2 px under the `full` chip and 6 px into the framed chip, which overlaps wherever the two share x (the chip spans x 246 to 696; a centred 600 px inset starts at x 660 in 16:9 and x 240 in 1:1 and 9:16). The lint does not catch it (it checks only the tab against the top of the frame and the inset inside the frame). Fix: **`y` 104 in 16:9 and 1:1 for beats 5 to 8 and beat 11**, tab top at y 68: 10 px under the `full` chip (clears the 8 px rule) and 2 px under beat 11's framed chip (clear, short of 8 px; recheck on the still, and if the chip and tab touch on beat 11 drop its inset 8 px lower and keep it to 104 px tall). The lint wants `y` of at least 36 px and the inset wholly inside the frame.

| Aspect | Band above the panel | Inset `at` (centred on x) | Room for the inset |
|---|---|---|---|
| 16:9 | 224 px (panel top at y 224; beat 11 unmeasured, see above) | y 104, tab top y 68, below the chip | up to 112 px tall (ends 8 px above the panel): two lines of 16 px text at scale 2 |
| 1:1 | 224 px | y 104 | as 16:9 |
| 9:16 | 420 px of void above the panel | y 160 (clear of the chip at y 10 to 66) | up to 240 px tall |

These `at` values are starting points, fixed on a still per aspect when the rectangles are measured. Where a rectangle measures over 524 px, that format drops the inset for that shot and the chip and caption carry the beat; that exception is listed for CA0 (section 10) and applies at most to the picked options of beats 5 and 7. t16 and t06b record each rectangle and the computed font size.

Every inset sits above the caption's footprint (the lowest 26 percent of the frame with three lines; these shots have one or two). In 9:16 the panel is in the middle band and the caption in the void below it, so nothing the caption covers is panel text.

| # | Shot | Take and window | Zoom and crop | On-screen text to check |
|---|---|---|---|---|
| 1 | hook | **t19_kettle_hook**: Joanne and Niamh at the kettle, player sprite hidden, speech bubbles hidden, Joanne's line forced (section 6). Mark `share_line`; in = mark - 1.0, out = mark + 2.79. Cached clip at 1.0 s, take audio muted. Stand-in for review renders only: t11_red_drop_run 37.20 to 40.99 | t19: 2 / 1.125 / 2 by the union-box rule | No bubble at all. Both face the kettle |
| 2 | office | **t19_kettle_hook**, running on: mark + 2.79 to mark + 9.11. **Wide tail:** the fixed line ends at 8.652 s, so the shot cuts on b14 (frame 265, 8.842 s) to the same take at zoom 1 for its last two beats (1.26 s): the room with people moving, not a held silent pair. **If the pair walks off** before mark + 7.9: hard cut at b6 to the wide. **If neither holds:** the Brief fallback below | close: as beat 1, no move. Wide: 1 / 0.5625 / 1 from the same take, 9:16 and 1:1 on one cx measured on the take (1080 px of the room, the kettle inside it); check the room's right edge in 16:9 | No bubble, toast, objectives panel or item name anywhere in the frame used |
| 3 | title card | card (section 3). v30 across it, `onCard: "hide"` with its `caption` | none | no kicker; one brand tab |
| 4 | red card | card "Staff take the shortcut", per-shot `seat_labels` {"attack": "STAFF"} | none | tab reads `STAFF`, never `ATTACKER` |
| 5 | email | **t16_shortcuts**: card 1, `send_personal` picked. In = `c1_pick` - 2.6; out + 5.05. The click falls under "to a personal inbox"; the picked option holds 2.45 s | 1 / 0.5625 / 1. 9:16 and 1:1 cx 960, cy 540: crop x 420 to 1500, which holds the 716 x 632 px panel with 182 px each side. Inset as the M18 table | Card 1 says "client files" and "The share has crawled to a halt". "Choice N of 4" header hidden. No verdict tag, mark or colour after the pick |
| 6 | email cost | t16_shortcuts: "Six months later", card 1's consequence only. In = `reveal_email`; out + 6.32 | 1 / 0.5625 / 1, 9:16 and 1:1 crop x 420 to 1500. Use 16:9 zoom 2 (cx 960, cy 540) instead of the inset only if the page measures 540 px tall or less on t16 | Per-choice labels and tags hidden; the item's warn-colour left border set to the neutral panel border. Body must read "IT had never known the copy was there" and not "reused password" (take assert) |
| 7 | device | t16_shortcuts: card 3, `plug_visitor` picked. In = `c3_pick` - 3.9; out + 6.32. Set the final in point from the measured v34 so the click sits 0.3 s after the onset of "Like", no earlier than `c3_pick` - 3.9 | 1 / 0.5625 / 1, crop as beat 5 | The option reads "Plug the visitor's USB stick into your work laptop". Checks as beat 5 |
| 8 | device cost | t16_shortcuts: card 3's consequence only. In = `reveal_stick`; out + 5.05 | as beat 6; both cost shots use the same zoom | Body as erb :699; border and tags as beat 6 |
| 9a | attacker | **t11b_drop**: in = `drop_land` - 3.03, out + 4.42. v42 at lead 0.1. Review renders only, on existing footage: t11_red_drop_run 30.25 to 34.67 | t11b: 2 / 1.125 / 2 centred on the learner and the stick, measured on the take; in 9:16 the crop is 960 tall, so check for the inventory bar at the foot and void at the top, and drop 9:16 to 0.5625 if either shows | Menu header reads "Unlabelled USB stick"; no bubble, click-path line or ring marker; camera settled |
| 9b | PC line (intended) | **t11b_drop**, later window, pass 2: in = `pc_line` - 0.05, out + 3.16. Cached clip at 0.05 s, cut at the out point. Fallback: the find from pass 1 (in = `find_line` - 0.05, out + 3.16; variant B + 3.79; section 4). Review renders only: t11_red_drop_run 42.19 to 45.35 | t11b: 2 / 1.125 / 2 by the union-box rule on Joanne and her PC (the find: on Joanne, valid because the take holds her in place). If the box is wider than the rule allows: 1 / 0.5625 / 1 | No bubble. No toast, objectives panel or item name |
| 10 | blue card | card "Now you defend". v43, `onCard: "hide"` | none | none |
| 11 | inbox | **t06b_inbox_list**: in = `list_shown` + 0.10; out + 5.05. The list held, the padded-envelope row highlighted, no message opened. Fallback, existing: t06 2.87 to 6.66, list only (6 beats; the close takes the other 2; v46 is replaced by v46r). Keep 6.66: the message pane opens at 6.773 | 1 / 0.5625 / 1. 9:16 and 1:1 cx 960: crop x 420 to 1500, which holds the whole panel (x 480 to 1436). Inset as the M18 table | Hidden by the take: verb row, advice text, the "0 of 6 sorted" counter and bar. Fine: the header strip with tabs, the senders, "Select a message to read it." |
| 12 | nilesh | **t09c_nilesh_tell_it**. In = `line_start` - 0.2; out and freeze by the rule in section 4. Stand-in for review renders only: t09b 9.03 to 15.35 | 1 / 1.125 / 1. 9:16 cx 1228, cy 540: crop x 958 to 1498, y 60 to 1020. 1:1 cx 1238: crop x 698 to 1778. Recheck on t09c that the portrait is whole in the 540 px crop and that the chip (right edge 712 of 1080) clears his head | Portrait and burned captions. Masks in all three formats: the subtitle bar (y 850 to 1080), which covers "Skip", and in 16:9 `{x:1860,y:0,w:60,h:60}`. The next line's subtitle, audio and mouth movement must not appear before the cut |
| 13 | close | `ca-close` as section 3; v44 and cta hidden | none | stills at close + 2.5 s and + 5 s per aspect on the real edit |

**The Brief fallback for beats 2 and 3.** Used only if t19 cannot give 9.11 s of usable office, close or wide. Beat 2 becomes the title card without its body lines, with the fixed line and its two captions over it. Beat 3 becomes take t17_brief: the kiosk opened on the Brief, with v30 over it, chip `WHAT IS SHADOW IT?` (18) and the v30 caption shown. In = `brief_shown` + 0.1, out + 7.58. It is second best: 17 s of card and text panel after the hook.

Never on screen: "authorised", "exercise", "audit", "test" or "scope" in any kiosk header, brief, scope note, aim or toast (S2); tallies, scores and the debrief (S7); an opened inbox message; the inbox verbs (M9). Kept off by choice (T8): choice verdict tags, advice text, the Monday card, the habit line as kiosk text, the session note, the old item name "Red-team stick".

## 6. Takes

All on this branch. None of the take scripts exists yet and none of the takes is on disk. Every take carries one shared assert: no visible text inside the shot's window matches `/authoris|exercise|audit|\btest\b|\bscope\b|red.team|pen.?test|booked|engagement|assessment|simulat/i`; on a match the take stops and reports. The episode has that wording in its brief and scope note (erb :5, :560, :657), an aim (erb :55), the stick's description (erb :889) and the kiosk's description (erb :1445, :1449).

**Speech bubbles are hidden in t19 and t11b (M12).** The take hides the world speech-bubble layer for the whole recording, so no bubble is ever drawn; the line's timing mark comes from the game's state, not from the picture. For kettle chatter the mark is the first frame on which `npcNeedsSystem.getState('ca15_joanne_pell').talking` carries the expected text. For the two barks it is the frame the bark fires (the `npc_picked_up:ca15_red_stick` and `npc_use_started:ca15_ops_pc` mappings). `npc-world-bubbles.js` has no hide switch today; the take script hides the bubbles' display objects each frame after `NpcWorldBubbles.update()`, or the capture harness gains a flag for it. Either way the take asserts by frame check that no bubble pixel shows in the windows used.

**The kettle stand point is read at run time.** t19 and t11b ask the game: `npcNeedsSystem.world.approachCell(kettleObject)`, or the pair's live positions once formed. `window.__needsLegacyApproach` is not set. Each take logs the stand point and both NPCs' positions.

**Required (five scripts):**

| Take | Covers | Must show | Marks |
|---|---|---|---|
| t19_kettle_hook | beats 1 and 2 | Entry: a fresh game from the normal start (`training_room`), no globals set; `setup()` walks the learner into `open_plan` off camera. Player sprite hidden, standing 100 to 150 px from Joanne and at least 96 px from Niamh (outside `facePlayerDistance`; inside the 160 px hearing radius with a clear line), measured from the pair's live positions. **Bubbles hidden** as above. **Keep the pair at the kettle:** before either NPC starts to use it, set the kettle object's `affordance.useSeconds` to 40 on the live object (the scenario value is 15, capacity 2, erb :1713 to :1731). **Force the line:** before the pair forms, `window.npcNeedsSystem._bags.set('ca15_joanne_pell|ca15_kettle', { sig: <the live chatterPool's lines joined with "\n">, order: [2], round: 1, last: -1 })`. Retry the seed if Niamh speaks first. **Asserts:** the talking text equals erb :1583, speaker Joanne, heard (`talking.faint` false, `playerHears(...).overheard` true); a frame check at `share_line` + 0.5 that both face the kettle; no other line from 1.0 s before the mark. **From `share_line` + 2.75** set `chattiness` 0 on every NPC in `open_plan`, so the room is silent for the fixed line. Assert no toast or panel in the whole frame from `share_line` - 1.0 to + 10.0. Log both kettle NPCs' positions every 0.5 s over that span and report whether either moved more than 4 px. Hold 11.0 s from `share_line` - 1.0. The `useSeconds` override is read from the code and has not been run: **prototype this take once before filming anything else**, and report if the hold fails | `share_line` |
| t16_shortcuts | beats 5 to 8 | Fresh game. Kiosk, Everyday choices, "Choice N of 4" hidden from the first card. Card 1: hold 2.8 s, pick `send_personal`, hold 4.0 s. Card 2: either, off window. Card 3: hold 4.5 s, pick `plug_visitor`, hold 3.5 s. Card 4: either. "See where they led"; dismiss the step-away panel off camera. Before each reveal set the shown item's `border-left-color` to the neutral panel border. Card 1's consequence only, hold 7.0 s; then card 3's only, hold 6.0 s. Asserts: card 1 contains "client files"; card 3 contains "USB stick"; card 1's consequence contains "never known the copy was there" and not "reused password"; no `\bpack\b`; no verdict tag or colour while a card holds; no `.aw-montage-tag` visible during either reveal. **For M18, record:** the bounding rectangle of each picked option and of the two key sentences, the computed font size of each, and each consequence page's height. Save one 16:9 frame of each | `c1_pick`, `c3_pick`, `reveal_email`, `reveal_stick` |
| t11b_drop | beats 9a and 9b | The t11 opening, then the find, kettle stand point read at run time, **bubbles hidden**. Kettle-pair chatter off from the start (`chattiness` 0 on both). The learner walks in from a spot where the camera has already settled, at least 2.4 s of walking before the menu opens: no camera movement from `drop_land` - 3.8, click-to-move path line and ring marker hidden. Menu header reads "Unlabelled USB stick" (assert). **Pass 2 (the plug-in, the intended 9b):** the run with no hold: she picks the stick up, walks to her PC and the erb :1614 bark fires; assert its text, mark `pc_line`, hold 4.0 s after it, and log her position and the PC's so the crop can be measured; assert the stick is in her hand or on her desk in the first second of the window. **Pass 1 (the find, the fallback):** after Joanne picks the stick up, hold her where she stands and delay her PC use until `find_line` + 4.2, so either 9b length can be cut; assert the bark text equals erb :1596. No toast or objectives panel in any window | `menu_open`, `drop_click`, `drop_land`, `find_line`, `pc_line` |
| t06b_inbox_list | beat 11 | The t06 script and entry state, with the verb row, advice text and counter hidden by CSS before the list appears; list held 6.2 s; no row opened. A list row shows the sender, the time and the subject on one line, cut with an ellipsis when too long. **Row choice: highlight the padded-envelope row** (subject "A padded envelope came in for you, marked from the client", erb :323), the closest mirror of the stick the viewer just left and the case Nilesh's mirror line is about. **Use the Expo row** (erb :408) only if the envelope subject is cut off before "came in for you" in the list. Find the row by its subject text, not its index. Highlight is keyboard focus, not selection: move focus to the row (Tab or arrow keys, or `row.focus()`), then assert `document.activeElement` is that row, the outline is visible in a frame, and the reading pane has not changed. **For M18, record** the row's rectangle and font size. Assert none of the hidden parts shows from `list_shown` to + 6.2, the intro page has gone, the fileshare row's subject contains "Client files for Monday", and no `\bpack\b` in any subject (not the sender column: "Benmoor Packaging") | `list_shown` |
| t09c_nilesh_tell_it | beat 12 | t09b's seeding (sort complete, then talk); the new first line, whole; menu hidden. Assert the line text equals ink :65. Hold at least 8.0 s after `line_start`. Save the frames at `line_end` + 0.4 and + 0.55 in case the freeze fires | `line_start`, `line_end`, `next_line_start` |

**Conditional (recorded only if t19 cannot hold beat 2):** t17_brief, beat 3 of the Brief fallback. A fresh game, so the kiosk opens on the Brief; static, 8.0 s; cursor and any start button hidden. The Brief's first sentence ("You're on an authorised exercise at Tarrowby Logistics, a fictional firm.") is removed from the DOM before the panel shows; no other word changes. Assert "shadow IT" present, no `\bpack\b`, and the shared assert. Mark `brief_shown`.

**Existing footage, and what each is good for:**

| Beat | Existing take and window | Use |
|---|---|---|
| 1 | t11_red_drop_run 37.20 to 40.99 (printer line) | review renders only |
| 9a | t11_red_drop_run 30.25 to 34.67, mask box | review renders only: camera pan, click-path line and ring, old menu header |
| 9b | t11_red_drop_run 42.19 to 45.35, zoom 1 | review renders only unless owner question 3 says otherwise; it shows the bubble |
| 11 | t06_inbox_list 2.87 to 6.66, counter boxed, v46r | a usable fallback: 6 beats, row 1 (the envelope) has the focus outline |
| 12 | t09b 9.03 to 15.35 (old first words) | review renders only |

Beats 5 to 8 have no fallback: every one shows text that changed. Nothing needs TTS before recording.

## 7. Music

PeaceFolk "Guitar Motif" from 37.442 s, 73.895 s (117 beats), grid `guitar_motif_75.json` (95 BPM). The start is a bar line and the track's drop at 55.126 s is b28, the cut into the red card. The cut ends one beat past a bar line, under the 2.5 s fade-out. Mix to -14 LUFS, music ducked under every narrator and cast line (M10).

## 8. Rubric (CA fun and USP, trailer-observable, 0 to 3)

| Item | Score | Evidence |
|---|---|---|
| F1 hook | 2 | An office grumble everyone knows, naming the cause the story then uses, and the promise spoken over the same office: 10.1 s of the game before any card. Held at 2 because the two cards that follow run 10.7 s and nothing is played until 20.84 s |
| F3 agency | 2 | Two picks, each followed by its own, different outcome. The stick is an instruction the viewer follows, not a choice, and does not count here |
| F4 living world | 3 | Kettle chatter, a colleague finding the stick and asking whose it is, Nilesh at the desk |
| O1 attacker method | 3 (2 on the fallback find) | The viewer leaves the stick and a colleague picks it up and plugs it in, in her own words, with the reason on the chip `TO FIND ITS OWNER`. On the fallback find the plug-in is only forecast on a chip |
| O2 attacker reasoning | 3 | "Leave a stick.", then the two chips as the plan: `NO LABEL, NO NOTE`, so `TO FIND ITS OWNER` (fallback `SHE'LL PLUG IT IN TO HELP`) |
| O4 tone | 3 | "Staff", a slow file share as the cause, "tell us"; the kind colleague is the attacker's opening, not the fool |
| P1 practice | 2 | The inbox shows a stick that has come to the viewer, the chip asks "plug it in, or hand it in?" and the next chip answers it |
| A1 accuracy (gate) | pass | Reordered for clarity and declared: each cost follows its pick, and the attacker's seat is shown after the costs. In the game all four costs share one page |
| A2 safe takeaway (gate) | pass | Pattern level only: a blank stick left where people stop, and why a kind person picks it up. Nothing about what goes on a stick, no readable lure, no opened message |

18 of 21 (17 on the fallback find). For information, O3 (turning the view into defence) is 2 with the beat 12 chip.

## 9. Episode text changes

None requested by this script. Already made on this branch and relied on here: erb :691 and :692 (the consequence wording, 36378d2a7), erb :5 and :657 ("Only the inbox is scored.", 36378d2a7), erb :1580 to :1584 (Joanne's third kettle line, a5ff69226, voiced), `mission.json` :3 (04ff15447).

## 10. Open questions

**For the owner (via AC0), each with its default:**

1. **The close line.** Default: v44 "Play the attacker, then the defender.", shown as the close's small lines with the "Also inside:" row for 3.0 s, then the tagline "Staff take the shortcut · You play both sides" over the CTA (it does not repeat the roles). Alternative tagline "Play the attacker · Then the defender", text only; it repeats the `only` lines.
2. **"Unknown devices get plugged in" for the owner's "untrusted devices on business networks".** Default: the episode's words and the chip `A VISITOR'S USB STICK`. Option: chip `AN UNTRUSTED USB STICK` (22).
3. **The 9b footage on t11.** Applies only if t11b cannot be recorded. Default: do not ship it.
4. **Beat 11 never opens a message.** Default: the list held, one row highlighted. An opened message is a readable worked lure on a paused frame.
5. **"Authorised exercise" in the episode files and on the course page** (form item caauth). The trailer's own text has none of it. `mission.json` :3 still opens "On an authorised exercise at Tarrowby Logistics" beside the trailer. Default: no change requested here.
6. **v41 or v47.** Default v41. Alternative v47 "An attacker breaks in. Your client gets a fake invoice." (10 words, gate 5.92, slack 0.22; captions A "An attacker breaks in." (22), B "Your client gets\na fake invoice." (16 / 15)), voiced only on a yes.
7. **The consequence page and zoom 2 in 16:9.** Default: zoom 1 with a scale-2 inset of the key sentence, and leave the episode alone.

For information, already ruled by the orchestrating session on 27 Nov: the fixed "The only..." line opens the trailer (beat 2) and the W4 opening line is not used.

**For CA0 or the integrator, not the owner:**

- **M17 on beats 2 and 3.** The default is 10 and 12 beats, which meets M17 on both and keeps b28 on the drop and the music on its bar line. The 11 and 11 alternative and its written reason are in section 3. Settle at the M17 pass from v30's measured length.
- **M18 in all three aspects.** A scale-2 inset sits above the panel (section 5) and fits if the measured text rectangle is 524 px wide or less. **Dry run:** beat 11's inbox panel is 956 wide but its height is not known, so the band above it is unmeasured; t06b records it. The rectangle is the text, not the button. If the picked options of beats 5 and 7 measure wider, those shots drop the inset in the formats where it does not fit and keep 16 px game text with the chip and caption carrying the beat; that needs a written exception or a different treatment.
- **9b take order.** t11b records both passes; the PC pass (pass 2) is the one the edit needs first.
- **The bubble hide** has no switch in the game or the capture harness yet (section 6).
- **The defend-only twin** (`ca15_shadow_it_defend`) has no "tell us" line, no kettle pool and no stick to leave. If this trailer fronts the twin, beats 1, 2, 9 and 12 show things it does not contain and "Play the attacker" is untrue of it.

## 11. Lines to voice

Narrator, 10 lines, and six reserves. v47 only if the owner picks it. The fixed line and the CTA are the batch clips and are not voiced here.

**Order of work.** First run: v44, v30, v34, v41 with v44r, v30r, v34r, v41r; trim, measure against the gates and settle line or reserve before any take is recorded. Second run: the other six lines and two reserves. Voice with `tools/video/scripts/narrate.rb`, trim with `trim_vo.py` and the `LINES_v2.md` gain pass. Cast: nothing to voice (all four cast clips are cached, including the erb :1614 alternative).

| id | Text |
|---|---|
| v30 | Shadow IT: the shortcuts staff take that IT doesn't know about. |
| v31 | The official way's slow. |
| v32 | Client files go to a personal inbox. |
| v41 | An attacker breaks in. IT never knew the copy existed. |
| v34 | Unknown devices get plugged in. Like a visitor's USB stick. |
| v35 | Its program copies every folder in reach. |
| v42 | Play the attacker. Leave a stick. |
| v43 | Now you defend. |
| v46 | This time, the stick comes to you. |
| v44 | Play the attacker, then the defender. |
| v30r (reserve) | Shadow IT: shortcuts staff take that IT doesn't know about. |
| v41r (reserve) | Someone breaks in. IT never knew the copy existed. |
| v34r (reserve) | Devices get plugged in. Like a visitor's USB stick. |
| v42r (reserve) | Now you play the attacker. |
| v46r (reserve) | The stick comes to you. |
| v44r (reserve) | Play both sides. |
| v47 (question 6 only) | An attacker breaks in. Your client gets a fake invoice. |

## 12. What changed from r9

| Where | r9 | r10 (FINAL) |
|---|---|---|
| Length | 117 beats, 73.895 s | unchanged: 117 beats, 73.895 s, 2217 frames; gates unchanged except as below |
| M18 inset position (beats 5 to 8 and 11) | `y` 96, tab top y 60, 2 px under the `full` chip and 6 px into beat 11's framed chip | `y` 104, tab top y 68; chip geometry stated (y 12 to 58 full, y 10 to 66 framed); inset up to 112 px tall |
| Beat 11 panel | 716 x 632 used for every panel | beat 11's inbox panel is 956 wide; its height is listed for the dry run |
| v44 lead | 0.5, or 0.9 if 2.9 s or less | 0.5, or 1.0 if 2.93 s or less (gate 2.93); `cta_c` gate at lead 1.0 is 3.10 s |
| Frames | gates in beat seconds only | frames note under the gate table (v41 0.20, v31 0.45, v46 0.64) and the rule that the edit list uses frames |
| Chips | `TO FIND ITS OWNER` only in section 4 | in the chip list and the width table (17 characters, right edge 552 of 1080) |
| Close tagline | "Play the attacker · Then the defender" repeating the `only` lines | "Staff take the shortcut · You play both sides"; the old tagline is the alternative and the v44r tagline |
| 9b | "chosen on picture", find as default | the PC line is the intended cut; the find is the fallback; a third test (the stick visible in the first second) |
| Rubric | O1 2, 17 of 21 | O1 3 on the intended cut, 18 of 21 (17 on the fallback) |
| Section 13 | two methods named for the same figures; red-card probe on the r8 split | one method named per figure; red-card probe rebuilt on the 10 and 12 split |
| Section 14 | "Dispositions" | "R5 dispositions", one row per finding, earlier rounds kept below |

## 13. Checks run for this revision

- **Totals by script.** A throwaway script run for r10 recomputes the beat sum (117 beats, 73.8947 s), the 14 cut times and frame-rounded shot starts (0, 114, 303, 531, 625, 777, 966, 1156, 1307, 1440, 1535, 1611, 1762, 1989; end 2217), and the frame windows behind the frames note in section 3. The gate, slack and words-a-second columns of section 3 are the r9 figures, recomputed independently by the R5 reviewer (also by script) and found correct to 0.01 s; r10 changes only the v44 lead (gate 2.93 at lead 1.0), the `cta_c` gate at lead 1.0 (3.10) and the frame-exact slacks. Narrator words 85.
- **Clips probed.** `only.mp3` 4.752 s, `cta.mp3` 3.048 s, ca15 `v11.mp3` 5.760 s, the erb :1614 bark 2.280 s (ffprobe); the fixed line's mid-line gap by silencedetect. Earlier measurements, not repeated.
- **Lint probe, red card and close (r10).** The red-card probe was rebuilt on the 10 and 12 split: shots 14, beat 2 at 6.3158 s and beat 3 at 7.5789 s (73.9 s in all), the red card with its per-shot `seat_labels` {"attack": "STAFF"}, the staged close with the new tagline "Staff take the shortcut · You play both sides", v30 at 10.2 s and v44 at lead 1.0 (67.3 s). `node scripts/lint-edit.mjs` reports **0 errors, 17 warnings** (take not found and unvoiced cues only), with `"kind": "product"`. Probe file: `/tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/ad8eaaeb-1d0e-460b-9802-75c392a3c39c/scratchpad/ca15_r8/probe_r10_red.json`. The r9 reviewer's own probe (two M18 insets added) also lints at 0 errors on this split. No still was rendered for r10.
- **Stills from earlier revisions, looked at.** The close at both stages in 1:1, 16:9 and 9:16 with the old tagline, and the red card in 1:1 with the `STAFF` tab (r9). The new tagline is two lines of 23 and 19 characters (the old pair was 17 and 17), within the 28 limit, and has not been looked at on a still. The 9:16 stills and the 9:16 title card were rendered but not opened.
- **Not run.** No render and no capture. No take exists, so the t19 hold, the bubble hide, the focus move on the inbox list, the envelope row's truncation, every crop, every M18 rectangle and the beat 11 panel height are untested in the game. Ten lines are unvoiced, so their gates are forecasts. The beat 11 inset clearance of 2 px under the chip is arithmetic from the code, not seen.

## 14. R5 dispositions

### R5 combined delta check (of r9): every finding

| Finding | Severity | Disposition | Where |
|---|---|---|---|
| m1: beat 11's inset tab collides with the chip by about 6 px; beats 5 to 8 clear it by 2 px | minor | **Fixed.** `y` 104 in 16:9 and 1:1 for beat 11 and for beats 5 to 8 (10 px clear of the `full` chip); chip geometry stated; 9:16 at 160 is clear. Beat 11 clears its framed chip by 2 px, flagged for the still | section 5 |
| m2: the 716 x 632 panel figure is the choice card; beat 11's inbox panel is 956 wide | minor | **Fixed.** 956 wide stated; its height is listed for the dry run (t06b records it) | sections 5, 10 |
| m3: v44's lead could be 1.0, when its words appear | minor | **Fixed.** Lead 1.0 with a gate of 2.93 s if v44 is 2.93 s or less; up to 3.43 s keeps 0.5 | section 3 |
| m4: windows are shorter in frames than in beat seconds on some shots | minor | **Fixed.** Frames note under the gate table: v41 0.20, v31 0.45, v46 0.64 (frame-exact), plus the rule that the edit list uses frames | section 3 |
| m5: the R4 sell review's findings are not dispositioned | minor | **Fixed.** Rows for sell m2, m3 and m4 below; each applied | below |
| m6: section 13 describes two methods; the red-card probe is on the r8 split | minor | **Fixed.** Section 13 names the run behind each figure; the red-card probe is rebuilt on the 10 and 12 split and lints at 0 errors | section 13 |

### R4 sell review (of r8), the three findings not dispositioned in r9

| Finding | Severity | Disposition | Where |
|---|---|---|---|
| Sell m2: `TO FIND ITS OWNER` is in section 4 only | minor | **Fixed.** In the chip list and the width table (17 characters, starts 246, width 306, right edge 552 of 1080). The review's figure of about 528 was a slip; it fits either way | section 3 |
| Sell m3: the close says the same two roles twice in six seconds | minor | **Fixed**, taking the review's alternative: the tagline is "Staff take the shortcut · You play both sides" (23 and 19 characters). v44 and the CTA are untouched. The old tagline becomes the alternative and the v44r tagline | sections 1, 3, 10 |
| Sell m4: the 9b choice is left to whoever builds the edit | minor | **Fixed.** The PC line is the intended 9b cut and the find is the fallback (ruled point 10); a third test added (the stick visible in the first second). Rubric O1 scores 3 on the intended cut | sections 2, 4, 5, 6, 8 |

### Earlier dispositions

### R4 delta timing review (of r8): every finding

| Finding | Severity | Disposition | Where |
|---|---|---|---|
| M1: the red card shows an `ATTACKER` tab, against the seat rule | Major | **Fixed.** A per-shot `seat_labels` {"attack": "STAFF"} on the red card, no edit-level `seat_labels`. The 'left to the integrator' wording and the section 10 item are removed. The reviewer's probe linted at 0 errors and the 1:1 still shows `STAFF` | ruled point 4, sections 2, 3, 5, 10, 13 |
| m1: the M17 trade on beat 2 is not the only one | minor | **Taken.** v30's worst-case read is 6.27 s, over about 6.0 s, so the split is 10 and 12; the 11 and 11 shape is the re-time alternative | sections 2, 3, 10 |
| m2: v44 is heard before its words are on screen | minor | **Fixed.** Lead 0.9 if v44 measures 2.9 s or less; otherwise 0.5. `cta_c` (2.880 s) is the further fallback | section 3 |
| m3: M18 inset positions outside 16:9 and two over-wide rectangles | minor | **Fixed.** Positions for all three aspects; beat 8 insets the clause, beat 11 the subject cell; the rectangle is the text, not the button | section 5 |
| m4: beat 2's 11 beats against M17 | minor | **Fixed.** Under the default beat 2 is 10 beats and meets M17. The 11 beat alternative carries its written reason, the b15 wide | section 3 |

### R3 findings, as dispositioned in r8

| Finding | Severity | Disposition | Where |
|---|---|---|---|
| Sell M1: the red card points the viewer the wrong way | Major | **Fixed by CA0's ruling.** The card reads "Staff take the shortcut" everywhere it appears. The tab it drew was left to the integrator in r8; see the R4 table for its fix | ruled point 5, sections 1, 2, 3, 10 |
| Sell m1: the fixed line's open position is not in the owner questions | minor | **Fixed.** Information line added | section 10 |
| Sell m2: a listener never hears what to do with the stick | minor | **No change**, per CA0. The chip answers it; one spoken lesson stands | section 1 |
| Sell m3: "Even a USB stick" has its logic backwards | minor | **Fixed.** v34 "Unknown devices get plugged in. Like a visitor's USB stick."; same gate. The reserve was reworded too, so it does not bring "Even" back | sections 3, 11 |
| Sell m4: the plug-in is a chip when the episode has it as a line | minor | **Taken as a second pass.** t11b records the PC bark too; the bark's audio is cached (2.280 s); the choice is made on picture with stated tests | sections 4, 6 |
| Sell m5: ten seconds of card back to back | minor | **No change**, per CA0. Noted in the F1 evidence | section 8 |
| Sell m6: the Expo row is a weaker mirror | minor | **Fixed.** The padded-envelope row is preferred; Expo only if the envelope subject is cut short | sections 2, 6 |
| Sell m7: F3 evidence counts an instruction as agency | minor | **Fixed.** Evidence reworded; score unchanged | section 8 |
| Timing B1: the close does not fit 1:1 and is poor in 16:9 | Blocker | **Fixed.** Staged close as tested, with the split at 4.0 s so the chips have 3.0 s. That, and the 3.048 s batch CTA, need a 12-beat close; the beat is added at the end (117 beats). Re-probed and stills checked in three aspects | sections 2, 3, 13 |
| Timing M1: the v44 caption is hidden behind the closing halves | Major | **Fixed.** No burned caption on the close; v44 at lead 0.5 with `onCard: "hide"`, the `only` lines carry the words | section 3 |
| Timing M2: v30's hidden cue fails the lint | Major | **Fixed.** v30 carries the three-line `caption`; the out-of-date sentence about the lint is replaced with what the lint does now | section 3 |
| Timing M3: the kettle takes keep the bubble under a caption | Major | **Fixed.** Bubbles hidden in t19 and t11b; the removal hook, the bubble-life condition and the bubble's share of the crop box are gone. The hide itself has no switch yet and is listed for the integrator | sections 5, 6, 10 |
| Timing m1: cue times on beat seconds, timeline on frames | minor | **Fixed.** Shot start frames tabled; card-tied cues given from them | sections 2, 3 |
| Timing m2: 9b sound-off load | minor | **Fixed.** Two captions in the default; variant B whenever the free beat is not needed elsewhere | sections 2, 4 |
| Timing m3: the title card says the brand twice | minor | **Fixed.** `tool` dropped | section 3 |
| Timing m4: rules reference is stale | minor | **Fixed.** Rules cited at b071fcc8f; the closed CA0 item on M5 is removed | header, section 10 |
| Timing m5: the staged close shortens the chip row to 1.8 s | minor | **Fixed** with B1: 3.0 s | section 3 |
| Timing m6: Nilesh A to B switch | minor | **Fixed.** 2.35 s | section 4 |
| Timing m7: v11 path | minor | **Fixed.** The ca15 copy (5.760 s) is cited; v11 is now only rate evidence, since the close no longer uses a one-clip worst case | section 3 |

## Sources

NCSC "Shadow IT" guidance (read 26 Nov) for the definition and the cause. Episode text: `scenarios/ca15_shadow_it/scenario.json.erb` and `ink/nilesh_solanki.ink` on this branch, at line numbers carried from the earlier revision; erb :1590 to :1616 (the two barks) was re-opened for this one. Opened for this revision: `lint-edit.mjs` (the close, insets, seats and the VO lane), `still.mjs`, `guitar_motif_75.json`, the font sizes in `awareness-skin.css` and `mail-client-minigame.css`, and the export list of `npc-world-bubbles.js`. Other clip lengths and silence marks are the earlier measurements.
