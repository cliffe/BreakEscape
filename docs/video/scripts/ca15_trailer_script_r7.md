# ca15 trailer script r7 (Shadow IT): play the attacker, then the defender

Owner's direction (27 Nov): "'You drop one as an authorised test' - don't frame these as security audits. This is aimed at a general audience. Instead it's explaining what an attacker does: they play the attacker to understand the threat AND the defender."

This script is complete in itself. It tells one story to a general viewer: staff take shortcuts round IT, here is what each shortcut hands to an attacker, now you play the attacker and see why the trick works, then you play the defender and decide what to do with the same trick. Nothing in the VO, chips, tabs, cards or captions calls the attacker's side a test, an exercise or an audit.

Status: script only, 27 Nov. Nothing is voiced, recorded or rendered for it. Rules: `docs/video/recipes/ca-trailer-rules.md` as at 111bf338c; rule ids are in brackets where a choice rests on one. The edit list will be `tools/video/edits/ca15_trailer_r7.json`, id `ca15_trailer_r7`, with **`"kind": "product"` at edit level** (section 2). `ca15_trailer_r5.json` on disk was built from an older script and must not be rendered as this cut. Length 73.263 s (116 beats, 29 bars). The episode text this script relies on is on this branch only (cf31e6c5d, 8dabd5955, 36378d2a7, voiced at c784c780a, and the kettle line a5ff69226).

House rules in force:

- Narrator VO (Sulafat, the ca15 style) at most 3.0 words a second; every line ends at least 0.3 s before its cut or the next line; no em or en dashes in VO. No narrator over a character line and none while verdict buttons are on screen (M9).
- **Attacker and defender, never an audit.** Banned in VO, chips, tabs, cards and captions: "authorised", "test", "exercise", "audit", "booked", "scope", "pen test", "pentest", "red team", "engagement", "assessment", "simulated" (S2). The game's own text that carries those words is kept out of frame. The attacker's side is told in the attacker's terms: what they leave, why it gets picked up, what happens next.
- **One "The only..." line, the fixed one (S4):** "The only security awareness training where you play the attacker first." Spoken once, at the open, over office footage.
- **"Also inside:" row (S5).** A text-only row on the close card names three topics the episode covers that the cut does not show. No VO.
- **Every voiced line has its words on screen while it is spoken, in all three formats (M5).** Narrator lines over footage and Joanne's and Nilesh's lines get a small burned caption. The three narrator lines over cards are covered as section 3 sets out: two by the card's own text, the close by a caption until the card's tagline arrives.
- Cards, chips and burned captions at most 28 characters a line. UK English, "Cyber Security" as two words. No "Break Escape" on screen. Close plate "Learn on Hacktivity.co.uk".
- Off screen: scores, tallies ("0 of 6 sorted"), grades, the debrief and an opened inbox message (a worked lure). The trick, why it works and the lesson are shown and said (S7). The one stated lesson is Nilesh's own line in beat 12 (T2); the beat 12 chip applies that same lesson to the stick.
- No in-game terms in VO, cards, chips, tabs or captions. Banned: "pack", "flip", "red-team", "tracker", "session note", "Swap Shop", "Look up", "Carry on", "TL-OPS", "drop" as a noun, "Your call".
- Whole-number output scale on every gameplay shot, no pushins: 16:9 and 1:1 at 1, 2 or 3; 9:16 at 0.5625, 1.125 or 1.6875 (output scale 1, 2, 3). This cut uses nothing at 1.6875. Crop centres on whole source pixels (source 1920 x 1080).
- Every cut on the beat grid (b = 60 / 95 = 0.6316 s).
- The term in the title is defined in 12 words or fewer (T1); one stated lesson (T2); two picks, both cases of the same idea, each followed by its cost (T5); the defend half opens on the trick the first half showed (T4).

Ruled points (orchestrating session, 27 Nov). Settled; not owner questions:

1. **S2's count of attacker-voice lines.** Two imperative sentences in one line meet it on ca15, because S3 caps the size of the attacker's seat. The line is v42, "Play the attacker. Leave a stick."
2. **Joanne's cast lines are burned in 16:9, 1:1 and 9:16.** Her speech bubble does not stand in for a caption.
3. **The "The only..." line opens the trailer** over held office footage (beat 2); the definition sits on the title card that follows, spoken by v30 (beat 3). The cached W4 opening line (v1) is used only as v40's reserve.
4. **Seats.** Beats 1 to 8 use the `full` seat: no frame, no tab, a chip only. The red frame and the `ATTACKER` tab appear for the first time at 9a; blue and `DEFENDER` at beat 11. No new seat type is asked for. The staff half stays distinct from the attacker's because it is the only stretch of gameplay with no coloured frame at all, v41 names the attacker as a third party ("An attacker breaks in"), and red is seen on gameplay only after "Play the attacker." is spoken. In the edit the staff shots must never carry `seat: "attack"`.
5. **Option cards are not verdict buttons.** The two-option choice cards in beats 5 and 7 are unscored (`consequence-sandbox.js` :15; `mistake.scored` is false), so narration over them is allowed under M9.
6. **Chips.** "Also inside:" `PERSONAL GROUP CHATS`, `FREE APPS`, `APPROVED ALTERNATIVES`. Beat 9b `SHE'LL PLUG IT IN TO HELP`. Beat 11 `PLUG IT IN, OR HAND IT IN?`. Beat 12 `HAND IT TO THE SERVICE DESK`.
7. **The edit is `kind: "product"`.** See section 2.
8. **The close:** `ca.timing` given in full, tagline "Play the attacker · Then the defender", unstaged, chips in `ca.alsoInside` (section 3, Cards).

## 1. The line of thought

Staff take shortcuts round IT, each shortcut hands something to an attacker, and you play that attacker and then the defender to see why it works and what to do about it.

1. **Cause.** Two staff at the kettle: "The file share's crawling again."
2. **The promise.** Over the same office: "The only security awareness training where you play the attacker first." The office the viewer is looking at is the target.
3. **Name and definition, together.** Title card "Shadow IT", with the definition on it and spoken: "the shortcuts staff take that IT doesn't know about."
4. **The response.** Red card "Take the shortcut"; "The official way's slow."
5. **Shortcut one, and what it hands over.** Client files go to a personal inbox. An attacker breaks in, and IT never knew the copy existed.
6. **Shortcut two, and what it hands over.** Unknown devices plugged into work laptops, even a USB stick (the visiting surveyor's own). Its program copies every folder in reach.
7. **You play the attacker.** "Play the attacker. Leave a stick." The viewer leaves a stick by the kettle: no label, no note. A colleague finds it and asks whose it is, and the chip gives the attacker's forecast: she'll plug it in to help.
8. **You play the defender.** "Now you defend." "This time, the stick comes to you." The inbox shows a stick that has come to the viewer, and the chip asks the defender's question: plug it in, or hand it in?
9. **The answer.** The chip answers the question in the same verb, `HAND IT TO THE SERVICE DESK`, while Nilesh at that desk gives the wider lesson: "That's shadow IT for you. If the official way's slow, tell us rather than building your own way round."
10. **Close.** "Play the attacker, then the defender." The "Also inside:" row, and the CTA.

Steps 5 and 6 are the threat, shown with no seat frame so nobody takes them for the attacker's moves. Step 7 is why it works, from the attacker's seat: an attacker does not need to beat a lock, only to leave something a helpful person will pick up. Step 8 turns the same trick round. Step 9 now answers both threads on screen: the stick goes to the service desk (chip) and the slow official way is reported to IT (Nilesh). A viewer who only hears the cut gets the roles four times: at 3.9 s, 43.7 s, 51.3 s and at the close. A viewer who only reads it gets the stick's answer from the beat 12 chip, which is on screen for 7.58 s.

The trick and its mirror (T4): the viewer leaves an unlabelled stick where a colleague will find it; the defend half opens on a stick posted to the viewer. Nilesh says they are the same thing: "A stick in the post is a found stick, whatever the note says. It comes to us, and nobody plugs it in." (ink :61).

The two picks (T5, S6). Both are a quicker way round a slow official one, and each is followed at once by its cost. Card 1: the share has stopped, the files are due Monday, a colleague suggests it and the compose window already offers "Me (personal)" (erb :578). Card 3: a visiting surveyor holds out a stick with the site drawings, "it's quicker than emailing" (erb :612); refusing feels rude.

## 2. Shape

**Edit kind.** The edit carries `"kind": "product"`. A plain CA edit must have a `ca_open` shot first, or second after a gameplay shot of at most 5 s (`lint-edit.mjs` :367 to :371); this cut has 10.74 s of office before its title card, and the title card carries a definition, which `CaOpen` cannot. With `kind: "product"` the lint forbids a `ca_open` and applies every other CA rule unchanged (:369; the `ca_close` count and last-shot rule, seats, chips, VO, captions and the 28-character checks sit outside that branch). The kind is read nowhere else: a search of `tools/video/remotion/src`, `remotion/scripts` and `tools/video/scripts` finds `edit.kind` only at lint :365 and :369 (`Teaser.tsx`, `stills.mjs` and `EndLogos.tsx` read `shot.kind`, a different field; the word "product" in `mix-audio.mjs`, `Teaser.tsx`, `CaVo.tsx` and `CaSeats.tsx` is in comments or means a multiplication). So it changes nothing on screen or in the audio. Proof: a probe edit with this script's shot order, seats, zooms, close card and v44 cues lints at 0 errors with `kind: "product"` and fails with "a CA edit needs exactly one ca_open shot" when the key is removed (section 13).

Seats: `full` with a chip only (beats 1 to 8), `attack` with the `ATTACKER` tab (9a, 9b), `defend` with the `DEFENDER` tab (11, 12). Purple stripe `#6b4c9a` on the four framed shots (the stripe is drawn only on a framed seat). `seat_labels` stays at its defaults.

| # | Beats | Time (s) | Dur | Beat | Seat / chip | Footage |
|---|---|---|---|---|---|---|
| 1 | 0-6 | 0.00-3.79 | 3.79 | hook: two staff at the kettle, Joanne: "The file share's crawling again." | full / `THE OFFICE` | **new take t19** |
| 2 | 6-17 | 3.79-10.74 | 6.95 | the promise, spoken and captioned over the same office | full / `THE OFFICE` | **new take t19**, running on |
| 3 | 17-28 | 10.74-17.68 | 6.95 | title card: Shadow IT and its definition, spoken across the card | card | card |
| 4 | 28-33 | 17.68-20.84 | 3.16 | red card "Take the shortcut", on the music drop (b28) | card | exists |
| 5 | 33-41 | 20.84-25.89 | 5.05 | email: card 1, the personal-email option picked | full / `PERSONAL EMAIL` | **new take t16** |
| 6 | 41-51 | 25.89-32.21 | 6.32 | email cost: "Six months later", card 1's consequence only | full / `SIX MONTHS LATER` | **new take t16** |
| 7 | 51-61 | 32.21-38.53 | 6.32 | device: card 3, the visitor's USB stick option picked | full / `A VISITOR'S USB STICK` | **new take t16** |
| 8 | 61-69 | 38.53-43.58 | 5.05 | device cost: "Six months later", card 3's consequence only | full / `SIX MONTHS LATER` | **new take t16** |
| 9a | 69-76 | 43.58-48.00 | 4.42 | you play the attacker: the viewer leaves an unlabelled stick by the kettle | attack / `NO LABEL, NO NOTE` | **new take t11b** |
| 9b | 76-81 | 48.00-51.16 | 3.16 | it works: Joanne picks it up, "Someone's dropped a memory stick. Whose is this?" | attack / `SHE'LL PLUG IT IN TO HELP` | **new take t11b**, later window |
| 10 | 81-85 | 51.16-53.68 | 2.53 | blue card "Now you defend" | card | card |
| 11 | 85-93 | 53.68-58.74 | 5.05 | you play the defender: the inbox list with a posted-stick row highlighted, held; no message opened; verbs and counter hidden | defend / `PLUG IT IN, OR HAND IT IN?` | **new take t06b** |
| 12 | 93-105 | 58.74-66.32 | 7.58 | Nilesh: "That's shadow IT for you. If the official way's slow, tell us rather than building your own way round." | defend / `HAND IT TO THE SERVICE DESK` | **new take t09c** |
| 13 | 105-116 | 66.32-73.26 | 6.95 | close, with the brand logo and the "Also inside:" row | `ca_close` | card |

Total 116 beats = 73.263 s: 6 + 11 + 11 + 5 + 8 + 10 + 10 + 8 + 7 + 5 + 4 + 8 + 12 + 11. Cut points: b6, b17, b28, b33, b41, b51, b61, b69, b76, b81, b85, b93, b105, b116 (3.79, 10.74, 17.68, 20.84, 25.89, 32.21, 38.53, 43.58, 48.00, 51.16, 53.68, 58.74, 66.32, 73.26 s). Every cut is on a whole beat and the end is on a bar. The music drop (b28, 17.684 s) is the cut into the red card.

**The close's spare beat, and who may take it.** The close can give up one beat (10 beats, 6.32 s; v44's gate becomes 5.92 against the cached v11's 5.76, slack 0.16). That beat is reserved for beat 12 first: if Nilesh's line measures over 7.08 s on t09c (7.18 at lead 0.1), beat 12 takes it and nothing else changes. Only if t09c leaves the reserve unused may 9b take it, and then only if all three hold: Nilesh's measured L is 7.08 s or under at lead 0.2; v44 measures 5.92 s or under; and t11b's found-stick bubble is whole on screen to `find_bubble` + 3.8. That is **variant B**: 9b is b76 to b82 (6 beats, 3.79 s), the blue card b82 to b86, beat 11 b86 to b94, beat 12 b94 to b106, the close b106 to b116. Sum 6 + 11 + 11 + 5 + 8 + 10 + 10 + 8 + 7 + 6 + 4 + 8 + 12 + 10 = 116; cuts at b6, b17, b28, b33, b41, b51, b61, b69, b76, b82, b86, b94, b106, b116 (the last five at 51.79, 54.32, 59.37, 66.95, 73.26 s). It gives a muted viewer 0.95 s clear after Joanne's line to read the 9b chip (0.32 s in the default), and leaves the "Also inside:" row up for 4.82 s. The choice is made after t09c, t11b and v44 are measured and before the edit list is written. The default cut, and every table in this script, is the 5-beat 9b.

Joins: beats 1 and 2 are one continuous piece of t19, so b6 is a shot boundary and not a visible cut (unless a wide is used, section 5). Seam into and out of every card. Hard cuts elsewhere, including 9a to 9b. No glitch join.

Balance: the office open 17 beats, 10.7 s; title and red card 16 beats, 10.1 s; email pick and cost 18 beats, 11.4 s; device pick and cost 18 beats, 11.4 s; the attacker's seat 12 beats, 7.58 s (10.3 percent, about its size in the episode: one optional step, S3); the defender's seat (beats 10 to 12) 24 beats, 15.2 s; close 6.9 s. The role is named at the open, in 9a, on a tab and at the close, and gets no further mention.

## 3. Narrator VO

**The gate.** Gate = window - lead - 0.3. A line is scripted only if the longer of these two reads is at or under its gate:

- **Stops read** = words x 0.495 s + 0.3 s for each internal stop (full stop, colon, question mark or comma inside the line).
- **Rate read** = words x 0.57 s, the measured rate of the cached v1 (9 words, 5.112 s) and v11 (10 words, 5.760 s), which contain their own pauses.

"Hacktivity.co.uk" counts as one word. For v44 the worst case is the cached v11 itself (5.76 s, one word longer, same shape). Recomputed by script for this revision (`ca15_r7_check.py`, section 13):

| id | Beat | Line | Words | Stops | Window | w/s at gate | Lead | Gate | Stops read | Rate read | Worst | Slack | Ends | Margin to cut |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| v40 | 2 | "The only security awareness training where you play the attacker first." | 11 | 0 | 6.95 | 1.68 | 0.1 | 6.55 | 5.45 | 6.27 | 6.27 | 0.28 | 6.37 | 0.58 |
| v30 | 3 | "Shadow IT: the shortcuts staff take that IT doesn't know about." | 11 | 1 | 6.95 | 1.68 | 0.1 | 6.55 | 5.75 | 6.27 | 6.27 | 0.28 | 6.37 | 0.58 |
| v31 | 4 | "The official way's slow." | 4 | 0 | 3.16 | 1.45 | 0.1 | 2.76 | 1.98 | 2.28 | 2.28 | 0.48 | 2.38 | 0.78 |
| v32 | 5 | "Client files go to a personal inbox." | 7 | 0 | 5.05 | 1.54 | 0.2 | 4.55 | 3.47 | 3.99 | 3.99 | 0.56 | 4.19 | 0.86 |
| v41 | 6 | "An attacker breaks in. IT never knew the copy existed." | 10 | 1 | 6.32 | 1.69 | 0.1 | 5.92 | 5.25 | 5.70 | 5.70 | 0.22 | 5.80 | 0.52 |
| v34 | 7 | "Unknown devices plugged into work laptops. Even a USB stick." | 10 | 1 | 6.32 | 1.72 | 0.2 | 5.82 | 5.25 | 5.70 | 5.70 | 0.12 | 5.90 | 0.42 |
| v35 | 8 | "Its program copies every folder in reach." | 7 | 0 | 5.05 | 1.54 | 0.2 | 4.55 | 3.47 | 3.99 | 3.99 | 0.56 | 4.19 | 0.86 |
| v42 | 9a | "Play the attacker. Leave a stick." | 6 | 1 | 4.42 | 1.49 | 0.1 | 4.02 | 3.27 | 3.42 | 3.42 | 0.60 | 3.52 | 0.90 |
| v43 | 10 | "Now you defend." | 3 | 0 | 2.53 | 1.41 | 0.1 | 2.13 | 1.49 | 1.71 | 1.71 | 0.42 | 1.81 | 0.72 |
| v46 | 11 | "This time, the stick comes to you." | 7 | 1 | 5.05 | 1.50 | 0.1 | 4.65 | 3.77 | 3.99 | 3.99 | 0.66 | 4.09 | 0.96 |
| v44 | 13 | "Play the attacker, then the defender. Learn on Hacktivity.co.uk." | 9 | 2 | 6.95 | 1.37 | 0.1 | 6.55 | 5.06 | 5.13 | 5.76 | 0.79 | 5.86 | 1.09 |

85 narrator words: 11 + 11 + 4 + 7 + 10 + 10 + 7 + 6 + 3 + 7 + 9. The fastest line would be 1.72 words a second if it filled its gate, well under the 3.0 cap; no cached clip is in the default cut. Beats 1, 9b and 12 carry no narration, and no narrator line overlaps a cast line (M9): Joanne's hook clip ends 2.63 s in and v40 starts at 3.89 s; v42 ends 0.90 s or more before the cut into 9b.

All eleven clear both reads. Four are thin: v34 (0.12), v41 (0.22), v30 and v40 (0.28); they are voiced and measured first (section 11). The rate read overstates plain lines (cached plain clips run 0.33 to 0.43 s a word), so the slack figures are a floor. v40 is forecast at about 4.2 s (the product trailer's 12-word version measures 4.608 s). v42 is forecast at 2.6 to 3.2 s: cached six-word clips with one stop run 1.97 to 2.54 s (v12, v2). The slow v1c clip (2.688 s for 4 words) is not a guide for it, because 0.27 s of that file is leading silence that `trim_vo.py` removes.

**v42 against the picture.** In 9a the learner walks for about 2.3 s, the item menu opens about 2.33 s in and the stick lands at 3.03 s. v42 starts at lead 0.1, so "Leave a stick." is heard as the menu opens and the stick goes down. No word is tied to a frame.

**After voicing.** Measure each clip, compare it with its gate, and only then choose between the line and its reserve. A clip over its gate is replaced by its reserve; a line is never trimmed, sped up or given time from a neighbour (M4). v40's wording is fixed: if it measures over 6.55 s, lead 0.0 lifts the gate to 6.65, and beyond that the cached v1 takes the open and the missing "The only..." line goes back to the owner. If v43 measures over 2.13 s it is dropped and the blue card carries the words. Reserves, voiced in the same run:

| For | Reserve | Words | Worst at the same lead | Slack |
|---|---|---|---|---|
| v40 | cached v1 "Hacktivity Cyber Aware: Security awareness training you can play." (`~/video-takes-local/ca16/vo/Sulafat_v2/trim/v1.mp3`, 5.112 s by ffprobe; the copy under `ca15/vo/Sulafat_v2/trim/` is the same length), lead 0.2, gate 6.45 | 9 | 5.112 | 1.34 |
| v30 | v30r "Shadow IT: shortcuts staff take that IT doesn't know about." | 10 | 5.70 | 0.85 |
| v41 | v41r "Someone breaks in. IT never knew the copy existed." | 9 | 5.13 | 0.79 |
| v34 | v34r "Unknown devices get plugged in. Even a USB stick." | 9 | 5.13 | 0.69 |
| v42 | v42r "Now you play the attacker." | 5 | 2.85 | 1.17 |
| v46 | v46r "The stick comes to you." | 5 | 2.85 | 1.80 |
| v44 | v44r "Play both sides. Learn on Hacktivity.co.uk." | 6 | about 4.5 (v11's 2.96 s call to action, a 3-word sentence and a pause) | about 2.0 |

With v40's reserve the trailer has no "The only..." line, so that case goes back to the owner. With v30r the title card's body line 1 becomes "Shortcuts staff take" (20). With v42r the seat has no imperative line and the S2 count is not met, so that case goes back to the orchestrating session; its caption is "Now you play the attacker." (26). With v44r the close's caption is "Play both sides." (16) and the card's tagline alone carries the two roles.

Ids. No narrator clip exists on disk for any id from v30 up, so no clip carries an older wording. The eleven lines are v30, v31, v32, v34, v35, v40 to v44 and v46. v47 is the alternative wording of v41 in owner question 6. v45 is not used.

Voicing notes. v40: level and unhurried, one breath, a slight lift on "attacker". v30: a short pause after "Shadow IT", then level. v31: level, stress on "slow". v32 plain. v41 and v35: plain, no menace, present tense; v41 a clear break between the sentences and stress on "I.T.". v34: a pause before "Even". v42: an invitation with a grin in it, a brief break between the two sentences, stress on "Play" and "Leave". v43: level, stress on "defend", no pause. v46: a light comma after "This time", stress on "you". v44: a light comma after "attacker", one clear break before "Learn".

Truth checks, against the episode on this branch:

- **v40:** the fixed line (S4), and true of this episode: the kiosk heading "Try the attacker's side" (erb :652), Nilesh's "Before we go on, try the attacker's side" (ink :86), and the step's place ahead of `defend` (erb :776 to :779). The step is offered to every player and may be walked past (erb :657). "The only" is the owner's claim for the course.
- **v30:** the brief (erb :657) and Nilesh (ink :68): work on "devices, apps, accounts or services that IT doesn't know about or hasn't approved, usually as a shortcut"; the scope note (erb :560) says "the shortcuts staff take round IT". The definition part is 9 words.
- **v31:** `habitLine` (erb :664) and Nilesh's "If the official way's slow" (ink :65), which beat 12 repeats. It answers the hook (erb :1583) and card 1 (erb :578).
- **v32:** card 1, `send_personal`: "Send the client files to your personal email to finish at home" (erb :588).
- **v41:** "Months on, the personal inbox was broken into. The client files were still in its sent items, and IT had never known the copy was there, so nobody could protect it or take it back. The client got a convincing fake invoice built from them." (erb :691). The episode does not name who broke in; someone who breaks into an inbox and builds a fake invoice from it is an attacker in plain speech.
- **v34:** card 3, "Plug the visitor's USB stick into your work laptop" (erb :616). "Unknown device" is the episode's term (ink :87, :48).
- **v35:** "It carried a program that ran on yours and copied the folders it could reach" (erb :699). The line does not say an attacker planted the visitor's stick; nobody did.
- **v42:** ink :86 to :89: "try the attacker's side. One USB stick, no label, no note." and "Leave it next door, somewhere people stop. Then watch who picks it up."
- **Chip `NO LABEL, NO NOTE`:** ink :86, word for word; ink :93 gives the reason. The item menu in the shot reads "Unlabelled USB stick" (a t11b assert; the string is in the brief, the aim and a task title, erb :5, :55, :61).
- **Chip `SHE'LL PLUG IT IN TO HELP`:** Joanne takes the stick to her PC and plugs it in (erb :1599 to :1607), her next bark is "I'll just plug it in and see whose it is." (erb :1614), and Nilesh gives her reason (ink :92, :93, :47). The cut does not show the plug-in; the chip states it.
- **v43:** the inbox step: "decide what to do with each" (erb :665); the stage id is `defend`.
- **v46:** two inbox rows are sticks that came to the learner: "A padded envelope came in for you, marked from the client" (erb :323, body :325 "Inside there's a USB stick and a handwritten note") and "Great to meet you at the Expo, here's our catalogue on a USB" (erb :408, body :410 "we've posted you a branded USB stick"). The line does not say an attacker sent either.
- **Chip `PLUG IT IN, OR HAND IT IN?`:** "the kind move is to hand it in rather than plug it in" (erb :433).
- **Chip `HAND IT TO THE SERVICE DESK`:** "don't plug it in, not even to see what's on it or who it's from. Hand it to IT, who can check it safely." (erb :345); "It comes to us, and nobody plugs it in." (ink :61). Nilesh is the IT service desk; the chip is his "tell us" applied to the stick, so the cut still states one lesson.
- **v44:** the two roles in the episode's order.
- **"Also inside:" chips:** `PERSONAL GROUP CHATS` is choice card 2 (erb :595). `FREE APPS` is choice card 4 (erb :629), the row "Edit any PDF free, everyone's using it" (erb :445) and its flag (erb :379). `APPROVED ALTERNATIVES` is "Match each shortcut to the approved way" (erb :764) and Nilesh's software-portal message (erb :529). None is shown or named elsewhere in the cut.

**Words on screen for each voiced line (28 or fewer a line, all three formats):**

- Hook (Joanne): "The file share's\ncrawling again." (16 / 15)
- v40 A: "The only\nsecurity awareness training" (8 / 27). B: "where you play\nthe attacker first." (14 / 19)
- v30: the title card's own text, the same words, on screen for the whole line. Cue `onCard: "hide"`
- v31 "The official way's slow." (24)
- v32 "Client files go\nto a personal inbox." (15 / 20)
- v41 A: "An attacker breaks in." (22). B: "IT never knew\nthe copy existed." (13 / 17)
- v34 A: "Unknown devices\nplugged into work laptops." (15 / 26). B: "Even a USB stick." (17)
- v35 "Its program copies\nevery folder in reach." (18 / 22)
- v42 A: "Play the attacker." (18). B: "Leave a stick." (14)
- 9b (Joanne): "Someone's dropped\na memory stick.\nWhose is this?" (17 / 15 / 14)
- v43: the blue card's own text, "Now you defend". Cue `onCard: "hide"`
- v46 "This time, the stick\ncomes to you." (20 / 13)
- Nilesh, beat 12: section 4
- v44 A: burned caption "Play the attacker,\nthen the defender." (18 / 18) from 0.1 s to 1.5 s into the close, when the card's tagline with the same words arrives and stays to the cut. B ("Learn on Hacktivity.co.uk."): the plate, up from 1.2 s, before the words are spoken (about 2.9 s in). Cue `onCard: "hide"`

**How M5 is met on the three card lines.** M5 asks for the words of every voiced line on screen. For v30 and v43 the card shows exactly the spoken words from its first frame to its last, so a burned caption would print them twice on one card; `onCard: "hide"` keeps the audio and the .srt entry. For v44 the card's words are not up when the voice starts (0.1 s against 1.5 s), so the first 1.4 s is captioned and the caption goes off on the frame the tagline comes on. This is a reading of M5 and is listed for CA0 in section 10.

**Two cues on one clip.** v40, v41, v34, v42 and v44 each carry an A and a B text. `CaVo` shows one cue at a time and the lint forbids overlapping cues, so each is two cues in `vo[]` (`v40a`, `v40b`, and so on). The `file` goes on the A cue only. For v40, v41, v34 and v42 the split is the clip's own internal silence, read after voicing: v41 after "in.", v34 after "laptops.", v42 after "attacker.". **v40 has no punctuation and may have no silence:** if silencedetect finds no gap of 0.1 s or more, split at the onset of "where", estimated at 45 percent of the speech time (5 of 11 words) and corrected to the frame against the clip's waveform. For v44 the split is fixed by the card: `v44a` runs from close + 0.1 to close + 1.5 (66.416 to 67.816 s) and `v44b` from 67.816 s to the end of the clip. Expected lint warnings, accepted: audio more than 0.3 s past its cue on the five A cues, and "6 words in 1.40 s is 4.3 words/s" on `v44a` (the cue is shorter than the sentence by design; the audio is not sped up). The .srt has two entries for each of the five lines.

**The v44 caption and the plate.** On the close `CaVo` draws the caption at the foot until the plate shows and above the plate afterwards. With `url` 1.2 and `tag` 1.5 the caption therefore moves up once, 0.3 s before it goes. Check it on the still at close + 1.3 s; if the hop reads badly, `url` 1.5 removes it (the lint allows equal values), which is CA0's call because the timing was ruled.

**Forced line breaks.** A cast-line caption (the hook, 9b, the two Nilesh captions) is a `lines[]` entry on a gameplay shot: write `\n` in `lines[].text` and set `"caption_breaks": true` on that shot. Those three shots give each `lines[]` entry no `speaker` key: the lint adds the prefix ("Nilesh: ", 8 characters) to line 1 and that would put Nilesh A at 33. A narrator caption is a cue in `vo[]`: keep `text` as the plain spoken line and put the same words with `\n` in the cue's `caption` field (`CaVo` sets `pre-line` whenever `caption` is present). The lint checks the 28 limit only on cast-line captions, so the counts above are the check for the narrator ones.

Caption size: the caption skin's smallest step in every format; record the size per format in the edit list notes. Joanne's two captions sit over footage that also shows her bubble; frame-check both in 16:9 and 1:1, and if the caption covers the bubble move the crop centre by whole pixels.

Cards:

- **Title card (beat 3)**, a plain `card` with `style: "ca"`. Field mapping: `tool` "Hacktivity Cyber Aware" (22, the kicker, Press Start 2P); `text` "Shadow IT" (9); `body` "The shortcuts staff take" (24) and "that IT doesn't know about" (26), two VT323 lines. `CaCard` has no reveal, so the whole card is up from the first frame for 6.95 s and the narrator speaks across it. Nothing else on the card makes a claim (S1, M8).
- **Red card (beat 4).** "Take the shortcut" (17), `chapter: "attack"`.
- **Blue card (beat 10).** "Now you defend" (14), `chapter: "defend"`.
- **Close (beat 13)**, the `ca-close` preset, unstaged (no `ca.stages`):

```json
"ca": {
  "name": "Shadow IT",
  "tagline": "Play the attacker · Then the defender",
  "hacktivity": "Hacktivity Cyber Aware",
  "cta": "Learn on Hacktivity.co.uk",
  "wordmark": ["HACKTIVITY", "CYBER AWARE"],
  "alsoInside": ["PERSONAL GROUP CHATS", "FREE APPS", "APPROVED ALTERNATIVES"],
  "timing": { "slide_end": 0.5, "shrink_end": 0.9, "text": 1.0, "url": 1.2, "tag": 1.5 }
}
```

The tagline splits on " · " into "Play the attacker" (17) and "Then the defender" (17), one per line; no trailing dot is written. What shows when: halves slide and shrink to 0.9 s; logo and "Shadow IT" at 1.0 s; the plate "Learn on Hacktivity.co.uk" (25) at 1.2 s; the tagline and the "Also inside:" label with its three chips (20, 9, 21) at 1.5 s, all held to the cut (5.45 s). The chips sit on one row in 16:9 and one to a line in 9:16 and 1:1. **`ca.timing` is always given in full:** without it `CaClose` stretches its 3 s default over the shot and the name arrives at 4.0 s and the tagline at 4.9 s. Not checked by render: that logo, name, two tagline lines, label, three stacked chips and plate fit in 9:16 and 1:1 (`CaClose` tries chip sizes 56 down to 24 and has no warning if none fits). Pull one still per aspect at close + 2 s before the edit list is trusted; if it does not fit, drop the logo in 9:16 first (`"logo": false` there is not per-aspect, so that is an integrator question), not a chip.

Chips on gameplay: `THE OFFICE` (10), `PERSONAL EMAIL` (14), `SIX MONTHS LATER` (16), `A VISITOR'S USB STICK` (21), `NO LABEL, NO NOTE` (17), `SHE'LL PLUG IT IN TO HELP` (25), `PLUG IT IN, OR HAND IT IN?` (26), `HAND IT TO THE SERVICE DESK` (27). All upper case and 28 or under, as the lint wants.

**Chip widths, computed.** From `ca.tsx` (`unit` :7, `tabFont` :17) and `CaSeats.tsx`: all three formats have a short side of 1080, so u = 2, the tab font is 24 px and the chip font is 16 px (Press Start 2P, one em a character, `nowrap`). Chip width = characters x 16 + 2 x 13 padding + 8 border. On a framed seat the chip starts at 10 + round(24 x 9.6) + 6 = 246 px (label `ATTACKER` or `DEFENDER`, 8 characters); on `full` at 12 px.

| Chip | Chars | Starts | Width | Right edge | Frame is 1080 wide in 9:16 and 1:1 |
|---|---|---|---|---|---|
| `HAND IT TO THE SERVICE DESK` | 27 | 246 | 466 | 712 | fits on one line, 358 px spare |
| `PLUG IT IN, OR HAND IT IN?` | 26 | 246 | 450 | 696 | fits |
| `SHE'LL PLUG IT IN TO HELP` | 25 | 246 | 434 | 680 | fits |
| `A VISITOR'S USB STICK` (full) | 21 | 12 | 370 | 382 | fits |

So the 27-character chip is used as written; no shorter wording is needed.

## 4. Character lines

| Beat | Speaker | Line | Caption (all three formats) | Source | Audio |
|---|---|---|---|---|---|
| 1 hook | Joanne (kettle chatter) | "The file share's crawling again." | "The file share's\ncrawling again." (16 / 15), for the length of the clip | erb :1583, third line of Joanne's `ca15_kettle` pool (a5ff69226) | cached, `tts_cache/ca15_shadow_it/feba2d607d58151d92fde440a24a6968.mp3`, 1.872 s (speech 0 to 1.63). Lay the clip in at the bubble's first frame (1.0 s into the shot; speech ends 2.63 s in, 1.16 s before b6), take audio muted |
| 9b found | Joanne | "Someone's dropped a memory stick. Whose is this?" | "Someone's dropped\na memory stick.\nWhose is this?" (17 / 15 / 14); the caption may switch after "stick." inside the clip's 0.51 s silence (1.64 to 2.15) if two shorter captions read better | erb :1596, bark on `npc_picked_up:ca15_red_stick` | cached, `tts_cache/ca15_shadow_it/570745991c46ff0775faec32350e5944.mp3`: 3.144 s, speech 0.00 to 1.64 and 2.15 to 2.785 |
| 12 nilesh | Nilesh | "That's shadow IT for you. If the official way's slow, tell us rather than building your own way round." | A: "That's shadow IT for you." (25). B: "If the official way's slow,\ntell us rather than\nbuilding your own way round." (27 / 19 / 28). A to B switches in the clip's measured silence, 2.178 to 2.572 s | ink :65, after the sort is complete | voiced at c784c780a; `tts_cache/ca15_shadow_it/f64426aacb79ea3a3f5a4e43833cd38c.mp3`, 7.368 s, speech 0.176 to 6.943 s. L is 6.94 s, to be confirmed on t09c |

**Beat 9b timing, measured.** On `t11_red_drop_run` the found-stick bubble is up for 2.70 s and ends only because Joanne's PC line replaces it, so t11b holds her next action. In the shot: in = `find_bubble` - 0.05, take audio muted, cached clip laid in at 0.05 s. Speech runs 0.05 to 1.69 and 2.20 to 2.835; the cut is at 3.158, so the line ends 0.32 s before it. The clip file runs 0.04 s past the cut as silence: cut it at the shot's out point. In variant B the cut is at 3.789 and the line ends 0.95 s before it.

**Beat 12 timing.** W = 7.58 s (12 beats). In = `line_start` - 0.2. On t09b Nilesh's next line starts 0.723 s after this one ends, so:

> out = min(`line_start` + W - 0.2, `line_end` + 0.55), then hold that last frame (mouth closed, eyes open, portrait up, no subtitle of the next line) to the cut.

If the frame at `line_end` + 0.55 is mid-blink on t09c, freeze the `line_end` + 0.4 frame. On the measured clip (L 6.94 s) the window ends first (`line_start` + 7.38) and no freeze fires; the line ends 0.44 s before the cut. The line fits 12 beats up to L = 7.08 s (0.14 s of headroom), 7.18 s at lead 0.1. Beyond that, beat 12 takes the close's spare beat (section 2). Beat 11 is not used for this: at 7 beats v46 would have 0.03 s of slack.

## 5. Shot list and framing

Takes live in `~/video-takes-local/ca15/takes/`. New takes run with the standard ca15 flags (`--hide-hud --zoom-step 1`) from this branch. Zoom is given as 16:9 / 9:16 / 1:1; cx and cy are source pixels of the 1920 x 1080 frame.

**Crop geometry** (`visibleRect`, `tools/video/remotion/src/timeline.js` :83 to :89; an axis wider than the source is centred, the other is clamped so the crop stays inside the source):

| Format | Zoom | Output scale | Source area shown | Centre limits |
|---|---|---|---|---|
| 16:9 | 1 | 1 | 1920 x 1080 | fixed |
| 16:9 | 2 | 2 | 960 x 540 | cx 480 to 1440, cy 270 to 810 |
| 1:1 | 1 | 1 | 1080 x 1080 | cx 540 to 1380 |
| 1:1 | 2 | 2 | 540 x 540 | cx 270 to 1650, cy 270 to 810 |
| 9:16 | 0.5625 | 1 | 1080 wide x the full 1080 height, with 420 px of void above and below in the 1920-tall frame | cx 540 to 1380; cy fixed at 540 |
| 9:16 | 1.125 | 2 | 540 wide x 960 tall | cx 270 to 1650, cy 480 to 600 |
| 9:16 | 1.6875 | 3 | 360 wide x 640 tall | not used in this cut |

In 9:16 the panels (beats 5 to 8 and 11) are at 0.5625: the panel is at native size in the middle of the frame, the chip sits in the void above it and the burned caption in the void below, and those two carry the beat. The kettle shots and Nilesh are at 1.125.

**Crops on the two kettle takes are measured on the take.** NPCs now stand with their feet at the floor base of the thing they are using, about 25 px lower than on footage recorded before 27 Nov, so no centre from older footage carries over. The rule for t19 and t11b: measure the union box of the people in the shot and the whole bubble at the bubble's widest frame. If it is at most 508 px wide (540 less 16 px each side), 9:16 is 1.125 and 1:1 is 2, centred on the box, cy inside the limits above. If it is wider, that format drops one step for that shot (9:16 to 0.5625, 1:1 to 1). 16:9 at zoom 2 has 960 px and is not at risk.

| # | Shot | Take and window | Zoom and crop | On-screen text to check |
|---|---|---|---|---|
| 1 | hook | **t19_kettle_hook**: Joanne and Niamh at the kettle, player sprite hidden, Joanne's line forced (section 6). Mark `share_bubble`; in = mark - 1.0, out = mark + 2.79. Cached clip at 1.0 s, take audio muted. Stand-in for review renders only: t11_red_drop_run 37.20 to 40.99 (shows the printer line, the learner and the stick) | t19: 2 / 1.125 / 2 by the union-box rule. Stand-in: 1 / 0.5625 / 1, 9:16 and 1:1 cx 1100, crop x 560 to 1640 | No other bubble in the 1.0 s before the mark or in the window |
| 2 | office | **t19_kettle_hook**, running on: mark + 2.79 to mark + 9.74. Bubble removed at mark + 2.75, every NPC in the room silenced from there. **Wide tail:** after v40 is measured, if it ends more than 1.5 s before b17 (clip shorter than 5.35 s, which the 4.2 s forecast is), hard cut on the first whole beat after v40 ends to the same take at zoom 1 (at the forecast, b13, 8.21 s, leaving 2.53 s of wide), provided at least 2 beats remain; the room with people moving replaces a held, silent pair. **If the pair walks off** before mark + 9.74: hard cut at b6 to the wide. **If neither holds:** the Brief fallback below | close: as beat 1, no move. Wide: 1 / 0.5625 / 1 from the same take, 9:16 and 1:1 on one cx measured on the take (1080 px of the room, the kettle inside it); on older footage the room frame ended at x 1703, so check the right edge in 16:9 | No bubble, toast, objectives panel or item name from mark + 2.79 to mark + 9.74 anywhere in the frame used. In the close crop both NPCs still or in idle animation |
| 3 | title card | card (section 3). v30 across it, `onCard: "hide"` | none | none |
| 4 | red card | card "Take the shortcut" | none | none |
| 5 | email | **t16_shortcuts**: card 1, `send_personal` picked. In = `c1_pick` - 2.6; out + 5.05. The click falls under "to a personal inbox"; the picked option holds 2.45 s | 1 / 0.5625 / 1. 9:16 and 1:1 cx 960, cy 540: crop x 420 to 1500, which holds the 716 x 632 px panel with 182 px each side | Card 1 says "client files" and "The share has crawled to a halt". "Choice N of 4" header hidden. No verdict tag, mark or colour after the pick |
| 6 | email cost | t16_shortcuts: "Six months later", card 1's consequence only. In = `reveal_email`; out + 6.32 | **Expected 1 / 0.5625 / 1**, 9:16 and 1:1 crop x 420 to 1500. The page was 754 x 508 px on older footage and the text has grown by about two lines. Use 16:9 zoom 2 (cx 960, cy 540, crop x 480 to 1440, y 270 to 810) only if the page measures 540 px tall or less on t16. At zoom 1 the 16:9 page text is small and the caption carries the beat | Per-choice labels and tags hidden; the item's warn-colour left border set to the neutral panel border (`awareness-skin.css` :224). Body must read "IT had never known the copy was there" and not "reused password" (take assert) |
| 7 | device | t16_shortcuts: card 3, `plug_visitor` picked. In = `c3_pick` - 3.9; out + 6.32. Set the final in point from the measured v34 so the click sits 0.3 s after the onset of "Even", no earlier than `c3_pick` - 3.9 | 1 / 0.5625 / 1, crop as beat 5 | The option reads "Plug the visitor's USB stick into your work laptop". Checks as beat 5 |
| 8 | device cost | t16_shortcuts: card 3's consequence only. In = `reveal_stick`; out + 5.05 | as beat 6; both cost shots use the same zoom. One 16:9 frame from t16 is checked for legibility with the caption before the cut is approved | Body as erb :699; border and tags as beat 6 |
| 9a | attacker | **t11b_drop**: in = `drop_land` - 3.03, out + 4.42. v42 at lead 0.1. Review renders only, on existing footage: t11_red_drop_run 30.25 to 34.67 | t11b: 2 / 1.125 / 2 centred on the learner and the stick, measured on the take; in 9:16 the crop is 960 tall, so check for the inventory bar at the foot and void at the top, and drop 9:16 to 0.5625 if either shows. t11 footage: 16:9 zoom 2 cx 1220, cy 616 (crop x 740 to 1700, y 346 to 886); 1:1 zoom 2 cx 870, cy 616 (x 600 to 1140, y 346 to 886); 9:16 at 1.125 cx 870, cy 600 (x 600 to 1140, y 120 to 1080: the same columns as the 1:1 crop; the inventory tray at y 945 to 1050 is inside it) | t11b: menu header reads "Unlabelled USB stick"; no bubble, click-path line or ring marker; camera settled. t11 footage: header reads RED-TEAM STICK, flat box `{x:920,y:765,w:115,h:30}` from 32.35 to 33.20; the camera pans and a click-path line and ring show from 30.82 (ring near 1530, 816, inside the 16:9 crop) in both the 7-beat and the 6-beat window; a chatter bubble is up from 33.50 |
| 9b | found | **t11b_drop**, later window: in = `find_bubble` - 0.05, out + 3.16 (variant B: + 3.79). Cached clip at 0.05 s, cut at the out point. Review renders only: t11_red_drop_run 42.19 to 45.35, clip at 0.08 s (the voice leads the bubble by 0.55 s) | t11b: 2 / 1.125 / 2 by the union-box rule on Joanne and the whole bubble, valid because the take holds her in place. If the hold cannot be scripted: 1 / 0.5625 / 1. t11 footage: 1 / 0.5625 / 1, 9:16 and 1:1 cx 940, crop x 400 to 1480 | Bubble text whole in every format's crop. No toast, objectives panel or item name. The next bark must not replace the bubble before the cut |
| 10 | blue card | card "Now you defend". v43, `onCard: "hide"` | none | none |
| 11 | inbox | **t06b_inbox_list**: in = `list_shown` + 0.10; out + 5.05. The list held, one posted-stick row highlighted (row choice in section 6), no message opened. Fallback, existing: t06 2.87 to 6.66, list only (6 beats; the close takes the other 2 beats, 13; v46 is replaced by v46r, gate 3.39, slack 0.54). Keep 6.66: the message pane opens at 6.773 | 1 / 0.5625 / 1. 9:16 and 1:1 cx 960: crop x 420 to 1500, which holds the whole panel (x 480 to 1436) with the reading pane. In 16:9 the panel is half the frame, so the chip and caption carry the beat | Hidden by the take: verb row, advice text, the "0 of 6 sorted" counter and bar. Fine: the header strip with tabs, the senders, "Select a message to read it." t06 fallback: box the counter `{x:430,y:100,w:440,h:62}` for the whole shot; row 1 (the padded envelope) already carries the list's yellow focus outline in that window, which is what the beat wants; its fileshare row is the stale "Mo...", truncated |
| 12 | nilesh | **t09c_nilesh_tell_it**. In = `line_start` - 0.2; out and freeze by the rule in section 4. Stand-in for review renders only: t09b 9.03 to 15.35 | 1 / 1.125 / 1. 9:16 cx 1228, cy 540: crop x 958 to 1498, y 60 to 1020. 1:1 cx 1238: crop x 698 to 1778. Recheck on t09c that the portrait is whole in the 540 px crop and that the chip (right edge 712 of 1080) clears his head | Portrait and burned captions. Masks in all three formats: the subtitle bar (y 850 to 1080; inside the 9:16 crop that is y 850 to 1020), which covers "Skip", and in 16:9 `{x:1860,y:0,w:60,h:60}`. The next line's subtitle, audio and mouth movement must not appear before the cut |
| 13 | close | `ca-close` as section 3; `v44a` captioned to 1.5 s, `v44b` hidden | none | stills at close + 1.3 s and + 2 s per aspect |

**The Brief fallback for beats 2 and 3.** Used only if t19 cannot give 9.74 s of usable office, close or wide. Beat 2 becomes the title card without its body lines, with v40 and its two captions over it. Beat 3 becomes take t17_brief: the kiosk opened on the Brief, with v30 over it, chip `WHAT IS SHADOW IT?` (18) and the caption "Shadow IT:\nthe shortcuts staff take\nthat IT doesn't know about." (10 / 24 / 27). In = `brief_shown` + 0.1, out + 6.95. Zoom 2 / 0.5625 / 1 if the Brief panel is 540 px tall or less, otherwise 1 / 0.5625 / 1. It is second best: 17 s of card and text panel after the hook.

Never on screen: "authorised", "exercise", "audit", "test" or "scope" in any kiosk header, brief, scope note, aim or toast (S2); tallies, scores and the debrief (S7); an opened inbox message; the inbox verbs (M9). Kept off by choice (T8): choice verdict tags, advice text, the Monday card, the habit line as kiosk text, the session note, the old item name "Red-team stick".

## 6. Takes

All on this branch. None of the take scripts exists yet and none of the takes is on disk. Every take carries one shared assert: no visible text inside the shot's window matches `/authoris|exercise|audit|\btest\b|\bscope\b|red.team|pen.?test|booked|engagement|assessment|simulat/i`; on a match the take stops and reports. The episode has that wording in its brief and scope note (erb :5, :560, :657), an aim (erb :55), the stick's description (erb :889) and the kiosk's description (erb :1445, :1449).

**The kettle stand point is read at run time.** t19 and t11b do not carry the constants `KETTLE_STAND` and `STAND` from `t11_red_drop_run.mjs` (:23, :24). Both ask the game: `npcNeedsSystem.world.approachCell(kettleObject)` (`npc-needs.js` :5614), or the pair's live positions once formed. `window.__needsLegacyApproach` is not set. Each take logs the stand point and both NPCs' positions.

**Required (five scripts):**

| Take | Covers | Must show | Marks |
|---|---|---|---|
| t19_kettle_hook | beats 1 and 2 | Entry: a fresh game from the normal start (`training_room`), no globals set; `setup()` walks the learner into `open_plan` off camera. Player sprite hidden, standing 100 to 150 px from Joanne and at least 96 px from Niamh (outside the 96 px `facePlayerDistance`, `npc-behavior.js` :709, :1242; inside the 160 px full-alpha radius with a clear line, `npc-needs.js` :5757 to :5760, :4663 to :4690), measured from the pair's live positions. **Keep the pair at the kettle:** before either NPC starts to use it, set the kettle object's `affordance.useSeconds` to 40 on the live object (`npcNeedsSystem.world.getObject(<kettle id>).affordance.useSeconds = 40`; the scenario value is 15, capacity 2, erb :1713 to :1731, and the job reads the live value at `npc-needs.js` :3702). A chat line is only started while both are still using it (`overlapEnd`, :4694), so 40 s covers the 10.74 s window, the time before the mark and a seed retry. **Force the line:** before the pair forms, `window.npcNeedsSystem._bags.set('ca15_joanne_pell|ca15_kettle', { sig: <the live chatterPool's lines joined with "\n">, order: [2], round: 1, last: -1 })` (`_bags` is a `Map`, :524, :2937; a bag whose `sig` differs is reset). Prime Niamh's bag too if the framing needs a set order; retry the seed if Niamh speaks first. **Beat 1 asserts:** bubble text equals erb :1583, speaker Joanne, heard (`talking.faint` false, `npcNeedsSystem.world.playerHears('ca15_joanne_pell', 160).overheard` true), bubble alpha 1; a frame check at `share_bubble` + 0.5 that both face the kettle; no other bubble from 1.0 s before the mark. **Remove the bubble at `share_bubble` + 2.75** (mark `share_bubble_off`). There is no remove call for a chatter bubble: `NpcWorldBubbles.update()` (`npc-world-bubbles.js` :1040) draws it each frame from `npcNeedsSystem.getState(id).talking`, which `_talking()` (`npc-needs.js` :4716 to :4720) returns only while the kettle chat's `current.until` is ahead of the needs clock. So the hook is: find the kettle's entry in `npcNeedsSystem._chats` (keyed by the object id) and set `chat.current.until = npcNeedsSystem.clockMs`; the bubble is gone on the next frame and the tick clears `current` (:4596). The line's normal life is 4.0 s (2.5 s + 50 ms a character, capped), so 2.75 s is inside it; if the bubble is already gone at 2.75 s, stop and report. In the same step set `chattiness` 0 on **every NPC in `open_plan`** (objects from `npcManager.getNPC(id)`, :4660), so the wide tail has no bubble either. Assert no bubble of any kind in the whole frame from `share_bubble` + 2.79 to + 10.0, and no toast or panel. Log both kettle NPCs' positions every 0.5 s from `share_bubble` - 1.0 to + 10.0 and report whether either moved more than 4 px (if so the edit uses the wide). Hold 11.0 s from `share_bubble` - 1.0. The `useSeconds` override and the bubble hook are read from the code and have not been run: **prototype this take once before filming anything else**, and report if the hold fails | `share_bubble`, `share_bubble_off` |
| t16_shortcuts | beats 5 to 8 | Fresh game. Kiosk, Everyday choices, "Choice N of 4" hidden from the first card. Card 1: hold 2.8 s, pick `send_personal`, hold 4.0 s. Card 2: either, off window. Card 3: hold 4.5 s, pick `plug_visitor`, hold 3.5 s. Card 4: either. "See where they led"; dismiss the step-away panel off camera (as `t03c_flip_one.mjs`). Before each reveal set the shown item's `border-left-color` to the neutral panel border. Card 1's consequence only (others hidden by `data-beat`), hold 7.0 s; then card 3's only, hold 6.0 s. Asserts: card 1 contains "client files"; card 3 contains "USB stick"; card 1's consequence contains "never known the copy was there" and not "reused password"; no `\bpack\b`; no verdict tag or colour while a card holds; no `.aw-montage-tag` visible during either reveal. Record each consequence page's height (the 16:9 zoom for beats 6 and 8 is chosen from it) and save one 16:9 frame of card 3's consequence | `c1_pick`, `c3_pick`, `reveal_email`, `reveal_stick` |
| t11b_drop | beats 9a and 9b | The t11 opening, then the find, in one take, kettle stand point read at run time. Kettle-pair chatter off from the start until `find_bubble` - 0.5 (`chattiness` 0 on both NPC objects); about 20 s of that ends the kettle chat for good, which is acceptable (9b is the `npc_picked_up` bark, not chatter). Assert no bubble from `drop_land` - 3.1 to + 2.0. The learner walks in from a spot where the camera has already settled, at least 2.4 s of walking before the menu opens: no camera movement from `drop_land` - 3.8, click-to-move path line and ring marker hidden. Menu header reads "Unlabelled USB stick" (assert). After Joanne picks the stick up, hold her where she stands and delay her PC use until `find_bubble` + 4.2, so the bubble neither changes nor travels and either 9b length can be cut; assert the bubble text equals the erb :1596 bark and no other bubble shows from `find_bubble` - 0.5 to + 3.8. **Report the bubble's own life:** under 3.2 s, stop and report; 3.2 to 3.85 s, the take is good for the default 5-beat 9b only; 3.85 s or more, variant B is possible. No toast or objectives panel in either window | `menu_open`, `drop_click`, `drop_land`, `find_bubble`, `find_bubble_end` |
| t06b_inbox_list | beat 11 | The t06 script and entry state, with the verb row, advice text and counter hidden by CSS before the list appears; list held 6.2 s; no row opened. A list row shows the sender, the time and the subject on one line, with no body preview (`mail-reader.js` :173 to :208), and the subject is cut with an ellipsis when it is too long (`mail-client-minigame.css` :152). **Row choice: highlight the Expo row** (subject "Great to meet you at the Expo, here's our catalogue on a USB", erb :408) **if its subject shows the word "USB" in the list** (assert the subject element's `scrollWidth` is no more than its `clientWidth`, or read a frame), so the highlighted line itself says what has arrived. **Otherwise highlight the padded-envelope row** (erb :323), the case Nilesh's mirror line is about. Find the row by its subject text, not its index: the list draws records in the order it is handed and that order was not checked. Highlight is keyboard focus, not selection: on t06 the first row already carries the yellow focus outline with the reading pane still on "Select a message to read it.", and selecting a row (`.selected`, a click) opens the message. Move focus to the chosen row (Tab or arrow keys, or `row.focus()`), then assert `document.activeElement` is that row, the outline is visible in a frame, and the reading pane has not changed. If focus cannot be moved without opening the message, leave the default focus on row 1 and say so in the notes. Assert none of the hidden parts shows from `list_shown` to + 6.2, the intro page has gone, the fileshare row's subject contains "Client files for Monday", and no `\bpack\b` in any subject (not the sender column: "Benmoor Packaging") | `list_shown` |
| t09c_nilesh_tell_it | beat 12 | t09b's seeding (sort complete, then talk); the new first line, whole; menu hidden. Assert the line text equals ink :65. Hold at least 8.0 s after `line_start`. Save the frames at `line_end` + 0.4 and + 0.55 in case the freeze fires | `line_start`, `line_end`, `next_line_start` |

**Conditional (recorded only if t19 cannot hold beat 2):**

| Take | Covers | Must show | Marks |
|---|---|---|---|
| t17_brief | beat 3 of the Brief fallback | A fresh game, no `--set`, so the kiosk opens on the Brief; assert the panel is the Brief. Static, 8.0 s. Cursor and any start button hidden. The Brief's first sentence ("You're on an authorised exercise at Tarrowby Logistics, a fictional firm.") is removed from the DOM before the panel shows, so the paragraph starts "This one is about shadow IT" with no gap; no other word changes. Assert "shadow IT" present, no `\bpack\b`, and the shared assert. Save a frame at `brief_shown` + 0.5. Record the panel's height | `brief_shown` |

**Existing footage, and what each is good for:**

| Beat | Existing take and window | Use |
|---|---|---|
| 1 | t11_red_drop_run 37.20 to 40.99 (printer line) | review renders only |
| 2 | the title card held | review renders only |
| 9a | t11_red_drop_run 30.25 to 34.67, mask box | **review renders only.** Both the 7-beat window and the 6-beat one from 30.88 carry the camera pan and the click-path line and ring. A shipped cut needs t11b |
| 9b | t11_red_drop_run 42.19 to 45.35, zoom 1 | review renders only unless owner question 3 says otherwise: the voice leads the bubble by 0.55 s and 11 percent of the 16:9 frame is void |
| 11 | t06_inbox_list 2.87 to 6.66, counter boxed, v46r | a usable fallback: 6 beats, the close grows to 13, row 1 has the focus outline |
| 12 | t09b 9.03 to 15.35 (old first words) | review renders only |

Beats 5 to 8 have no fallback: every one shows text that changed. Nothing needs TTS before recording.

**Existing takes that show outdated episode text:** t03_choices_reveal and t03c_flip_one (card 1 "pack"); t06_inbox_list (row "Monday pack, final", truncated to "Mo..." in the list window); t08, t08b (Nilesh's old welcome); t09, t09b ("That's the lot."); t10_worldbeat_panel (heading "One from the red-team kit"); t11_red_drop_run (menu header "Red-team stick", Nilesh's hand-over lines, the session note, toasts naming the kit after 45.68; recorded before the stand-point change). Not stale and not used: t14, t15, t07, t03b.

## 7. Music

PeaceFolk "Guitar Motif" from 37.442 s, 73.263 s (29 bars), grid `guitar_motif_75.json` (95 BPM). The start is a bar line and the drop at b28 (17.684 s) is the cut into the red card. Mix to -14 LUFS, music ducked under every narrator and cast line (M10).

## 8. Rubric (CA fun and USP, trailer-observable, 0 to 3)

| Item | Score | Evidence |
|---|---|---|
| F1 hook | 2 | An office grumble everyone knows, naming the cause the story then uses, and the promise spoken over the same office: 10.7 s of the game before any card. Held at 2 because nothing is played until 20.84 s; the wide tail keeps beat 2 from ending on a still |
| F3 agency | 2 | Two picks, each with its outcome; the viewer is told to leave the stick and does; then a decision is put to them |
| F4 living world | 3 | Kettle chatter, a colleague finding the stick and asking whose it is, Nilesh at the desk |
| O1 attacker method | 2 | The viewer leaves the stick and a colleague picks it up; the plug-in is stated on a chip and not shown |
| O2 attacker reasoning | 3 | "Leave a stick.", then the two chips as the plan: `NO LABEL, NO NOTE`, so `SHE'LL PLUG IT IN TO HELP`. Muted, it rests on the 9b chip being read in 3.16 s beside an 8-word caption; variant B gives it 0.95 s clear if the reserve beat is free |
| O4 tone | 3 | "Staff", a slow file share as the cause, "tell us"; the kind colleague is the attacker's opening, not the fool |
| P1 practice | 2 | The inbox shows a stick that has come to the viewer, the chip asks "plug it in, or hand it in?" and the next chip answers it. Without the beat 12 chip this is 1 |
| A1 accuracy (gate) | pass | Reordered for clarity and declared: each cost follows its pick, and the attacker's seat is shown after the costs. In the game all four costs share one page |
| A2 safe takeaway (gate) | pass | Pattern level only: a blank stick left where people stop, and why a kind person picks it up. Nothing about what goes on a stick, no readable lure, no opened message |

17 of 21. For information, O3 (turning the view into defence) is 2 with the beat 12 chip: the action is "hand it to the service desk" and its cue is a stick that turns up.

## 9. Episode text changes

None requested by this script. Already made on this branch and relied on here: erb :691 and :692 (the consequence wording, 36378d2a7), erb :5 and :657 ("Only the inbox is scored.", 36378d2a7), erb :1580 to :1584 (Joanne's third kettle line, a5ff69226, voiced), `mission.json` :3 (04ff15447).

## 10. Open questions

**For the owner (via AC0), each with its default.** Both R2 reviews recommend the default on all seven.

1. **The close line.** Default v44 "Play the attacker, then the defender. Learn on Hacktivity.co.uk.", tagline "Play the attacker · Then the defender". Alternative tagline "Take the shortcut · Then play both sides", text only.
2. **"Unknown devices plugged into work laptops" for the owner's "untrusted devices on business networks".** Default: the episode's words and the chip `A VISITOR'S USB STICK`. Option: chip `AN UNTRUSTED USB STICK` (22).
3. **The 9b footage on t11.** Applies only if t11b cannot be recorded. Default: do not ship it.
4. **Beat 11 never opens a message.** Default: the list held, one row highlighted. An opened message is a readable worked lure on a paused frame.
5. **"Authorised exercise" in the episode files and on the course page** (form item caauth). The trailer's own text has none of it. `mission.json` :3 still opens "On an authorised exercise at Tarrowby Logistics" beside the trailer; the sell review suggests losing those three words. Default: no change requested here.
6. **v41 or v47.** Default v41. Alternative v47 "An attacker breaks in. Your client gets a fake invoice." (10 words, gate 5.92, slack 0.22; captions A "An attacker breaks in." (22), B "Your client gets\na fake invoice." (16 / 15)), voiced only on a yes.
7. **The consequence page and zoom 2 in 16:9.** Default: zoom 1 and leave the episode alone.

**For CA0 or the integrator, not the owner:**

- **M5 on card lines.** v30 and v43 rely on the card's own text and `onCard: "hide"`; v44 is captioned for 1.4 s and then relies on the tagline and plate. If M5 is read as "a burned caption regardless", remove the two `onCard` flags on v30 and v43 and the captions stack above the card's plate.
- **The caption hop on the close** at 1.2 s (section 3); `url` 1.5 removes it.
- **Close fit in 9:16 and 1:1** is unrendered; a per-aspect way to drop the logo does not exist yet.
- **The defend-only twin** (`ca15_shadow_it_defend`) has no "tell us" line, no kettle pool and no stick to leave. If this trailer fronts the twin, beats 1, 2, 9 and 12 show things it does not contain and "Play the attacker" is untrue of it.

## 11. Lines to voice

Narrator, 11 lines, and six reserves (v40's reserve is the cached v1). v47 only if the owner picks it.

**Order of work.** First run: v40, v30, v34, v41 with v30r, v34r, v41r; trim, measure against the gates and settle line or reserve before any take is recorded. If v40 goes over at lead 0.0 the open goes back to the owner, which is better known before t19 is filmed. v40's measured length also settles the wide tail in beat 2. Second run: the other seven lines and three reserves. Voice with `tools/video/scripts/narrate.rb`, trim with `trim_vo.py` and the `LINES_v2.md` gain pass. Cast: nothing to voice.

| id | Text |
|---|---|
| v40 | The only security awareness training where you play the attacker first. |
| v30 | Shadow IT: the shortcuts staff take that IT doesn't know about. |
| v31 | The official way's slow. |
| v32 | Client files go to a personal inbox. |
| v41 | An attacker breaks in. IT never knew the copy existed. |
| v34 | Unknown devices plugged into work laptops. Even a USB stick. |
| v35 | Its program copies every folder in reach. |
| v42 | Play the attacker. Leave a stick. |
| v43 | Now you defend. |
| v46 | This time, the stick comes to you. |
| v44 | Play the attacker, then the defender. Learn on Hacktivity.co.uk. |
| v30r (reserve) | Shadow IT: shortcuts staff take that IT doesn't know about. |
| v41r (reserve) | Someone breaks in. IT never knew the copy existed. |
| v34r (reserve) | Unknown devices get plugged in. Even a USB stick. |
| v42r (reserve) | Now you play the attacker. |
| v46r (reserve) | The stick comes to you. |
| v44r (reserve) | Play both sides. Learn on Hacktivity.co.uk. |
| v47 (question 6 only) | An attacker breaks in. Your client gets a fake invoice. |

## 12. What changed from r6

No narrator line, cast line, beat length or cut point changed. 85 narrator words, 116 beats, 73.263 s.

| Where | r6 | r7 |
|---|---|---|
| Edit | no kind; would not lint | `"kind": "product"`, id `ca15_trailer_r7` |
| Seats, beats 5 to 8 | a grey `STAFF` tab (no such seat exists) | `full`, chip only; red first appears at 9a |
| Beat 12 chip | `IT SERVICE DESK` | `HAND IT TO THE SERVICE DESK` (27), answering the beat 11 chip |
| Close card | no timing; "Play the attacker ·" with a trailing dot | `ca.timing` {0.5, 0.9, 1.0, 1.2, 1.5}, tagline "Play the attacker · Then the defender", unstaged, `ca.alsoInside` |
| v44 on screen | no caption | `v44a` captioned "Play the attacker,\nthen the defender." to 1.5 s; `v44b` hidden under the plate |
| v30, v43 cues | `"caption": false` | `onCard: "hide"` (same picture; the reason is written down) |
| Title card | body lines revealed at 1.0 and 2.5 s (not buildable) | whole card from frame one; `tool` / `text` / `body` mapping given |
| 9:16 crops | sizes had width and height swapped; kettle shots at 1.6875, panels at 1.125 | panels at 0.5625 (x 420 to 1500), kettle shots and Nilesh at 1.125 (540 x 960), nothing at 1.6875; every crop range restated |
| Beat 2 | held on the pair to the cut | wide tail from the first beat after v40 if v40 ends more than 1.5 s early |
| 9b length | 5 beats | 5 beats; 6 (variant B) only if beat 12 does not need the close's spare beat |
| Beat 11 highlight | row 1 | the Expo row if its subject shows "USB" in the list, else row 1; highlight is focus, not selection |
| t19 | bubble removal unnamed; pair's stay untested | the removal hook named; kettle `useSeconds` set to 40 on the live object; the whole room silenced; prototype first |
| t11b | PC use delayed to + 3.6 | delayed to + 4.2, bubble life reported, so either 9b length can be cut |
| t11 footage for 9a | a fallback | review renders only, both windows |
| t06 fallback note | "no row is highlighted" | row 1 carries the focus outline |
| v42 risk note | 4.03 s at v1c's rate | forecast 2.6 to 3.2 s; v1c's figure included leading silence |
| v40 caption split | at the clip's silence | at the silence, or at the onset of "where" if there is none |
| Rubric P1 | 2, not earned as written | 2, earned by the beat 12 chip |

## 13. Checks run for this revision

- **Totals by script.** `ca15_r7_check.py` (scratchpad of the writing session) recomputes the beat sums and cut times for the default and variant B, every line's words, stops, gate, both reads, slack and words a second, the reserves, the crop ranges in section 5 through the `visibleRect` formula with its clamp, the chip widths, and the `v44a` cue times. Every figure in sections 2, 3 and 5 is its output. Narrator words 85; beats 116 in both variants.
- **Lint probe.** `r7_probe_edit.json` (same scratchpad): this script's 14 shots and durations, `full` seats on beats 1, 2 and 5 to 8, `attack` on 9a and 9b, `defend` on 11 and 12 with the stripe, the eight chips, zooms 2 / 1.125 / 2 on the kettle shots, 1 / 0.5625 / 1 on the panels, 1 / 1.125 / 1 on Nilesh, the title card with `tool`, the close as section 3, and the `v44a` and `v44b` cues. `node scripts/lint-edit.mjs` reports **0 errors** with `"kind": "product"` (warnings: the stand-in take file is absent, the two cues are unvoiced, and the 4.3 words/s note on `v44a`). The same file without `kind` reports 1 error: "a CA edit needs exactly one ca_open shot (the ca-open preset), found 0".
- **Not run.** No render and no still, so the close's fit in 9:16 and 1:1 and every crop are unconfirmed by picture. No take exists, so the t19 hold, the `useSeconds` override, the bubble hook, the focus move on the inbox list, the list's row order and the Expo row's truncation are untested in the game. No new line is voiced, so every gate is a forecast.

## 14. Dispositions: every R2 finding

| Finding | Severity | Disposition | Where |
|---|---|---|---|
| Timing B1: no `ca_open`, edit will not lint | Blocker | **Fixed.** `"kind": "product"`; checked that the kind is read only at lint :365 and :369; probe lints at 0 errors and fails without the key. No lint change needed | sections 2, 13 |
| Timing M1: the `STAFF` grey seat does not exist | Major | **Fixed by CA0's ruling:** `full` seat with chips on beats 1 to 8, no new seat type. How the staff half stays distinct is ruled point 4 | ruled point 4, section 2 |
| Timing M2: close has no timing; words arrive 4 s late | Major | **Fixed.** `ca.timing` {0.5, 0.9, 1.0, 1.2, 1.5}, tagline without the trailing dot, unstaged, `ca.alsoInside`; always an explicit timing. v44 captioned until the tagline arrives. Fit in 9:16 and 1:1 still needs a still | section 3 Cards, section 10 |
| Timing M3: 9:16 crop sizes swapped | Major | **Fixed.** Geometry table from `visibleRect`; panels 0.5625, kettle shots and Nilesh 1.125, nothing at 1.6875; every 9:16 range recomputed; a union-box rule for the unmeasured kettle crops | section 5 |
| Timing M4: t19 not safe, no tested hold, hook unnamed | Major | **Addressed in the script; proof is the prototype.** Hook named (`_chats` entry's `current.until` set to the clock, with the code path), kettle `useSeconds` 40 on the live object, wide fallback kept and stated as 1 / 0.5625 / 1 from the same take, prototype ordered before any other filming | sections 5, 6 |
| Timing m1: v42 risk overstated | minor | **Fixed.** Forecast 2.6 to 3.2 s; v42r kept | section 3 |
| Timing m2: v40 has no silence to split on | minor | **Fixed.** Split at the onset of "where" (45 percent of speech time), corrected on the waveform | section 3 |
| Timing m3: title card reveal times unsupported | minor | **Fixed.** No reveal; `tool` / `text` / `body` mapping written | section 3 Cards |
| Timing m4: t06 does show a highlighted row | minor | **Fixed.** Fallback note corrected; t06b treats highlight as the list's focus state | sections 5, 6 |
| Timing m5: t06 window clean, 0.11 s margin | minor | **Taken.** Out point stays 6.66, said in the shot row | section 5 |
| Timing m6: t11 9a head is the same pan, ring in crop | minor | **Fixed.** t11 footage for 9a is review renders only, both windows | sections 5, 6 |
| Timing m7: close captions and the M5 exceptions | minor | **Fixed.** v44 is now captioned; v30 and v43 stated as the deliberate reading, listed for CA0 | sections 3, 10 |
| Timing m8: beat 8 small in 16:9; beat 11 half-frame | minor | **Taken.** One 16:9 frame of card 3's consequence saved by t16 and checked before approval; beat 11 accepted as written | sections 5, 6 |
| Sell M1: "plug it in, or hand it in?" never answered | Major | **Fixed.** Beat 12 chip `HAND IT TO THE SERVICE DESK`; computed right edge 712 px of 1080, one line in every format | section 3 chip table |
| Sell m1: beat 2 ends on a still, silent office | minor | **Taken, conditional on v40's measured length:** wide tail from the first beat after v40 if it ends more than 1.5 s early; t19 silences the whole room for it | sections 5, 6 |
| Sell m2: 9b reading load; take a beat from the close | minor | **Conditional, per CA0.** The close's spare beat is reserved for beat 12; 9b gets it (variant B) only if Nilesh's measured clip leaves it unused, v44 fits 5.92 s and the bubble lives to + 3.8. t11b is recorded so either length cuts | section 2, section 6 |
| Sell m3: highlighted row does not say "stick" or "USB" | minor | **Taken.** No body preview exists in the list, so the Expo row is highlighted if its subject shows "USB" untruncated; otherwise row 1 | section 6 |
| Sell m4: P1 scored one too high | minor | **Fixed** by M1's chip; the evidence line says what earns the 2 | section 8 |
| Sell m5: menu header string and list order unconfirmed | minor | **Kept as take asserts.** t11b asserts the header; t06b finds its row by subject text, not index, because the order was not checked | section 6 |

## Sources

NCSC "Shadow IT" guidance (read 26 Nov) for the definition and the cause. Episode text: `scenarios/ca15_shadow_it/scenario.json.erb` and `ink/nilesh_solanki.ink` on this branch, at the line numbers the earlier revision and its two reviews opened; they were not re-opened for this one. Opened for this revision: `lint-edit.mjs` (the CA block and the VO lane), `CaSeats.tsx`, `CaVo.tsx`, `CaClose.tsx`, `ca.tsx`, `timeline.js` (`visibleRect`, `closeFrames`), `npc-world-bubbles.js` (:956 to :988, :1040 to :1075), `npc-needs.js` (:4596, :4655 to :4720, the `useSeconds` readers), `mail-reader.js` (:173 to :208) and `mail-client-minigame.css` (:142 to :152). Clip lengths and silence marks are the earlier measurements, except v1, re-probed at 5.112 s.
