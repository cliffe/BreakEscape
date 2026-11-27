# ca15 trailer script r6 (Shadow IT): play the attacker, then the defender

Owner's note on the last script (27 Nov): "'You drop one as an authorised test' - don't frame these as security audits. This is aimed at a general audience. Instead it's explaining what an attacker does: they play the attacker to understand the threat AND the defender."

This script is complete in itself. It tells one story to a general viewer: staff take shortcuts round IT, here is what each shortcut hands to an attacker, now you play the attacker and see why the trick works, then you play the defender and decide what to do with the same trick. Nothing in the VO, chips, tabs, cards or captions calls the attacker's side a test, an exercise or an audit.

Status: script, 27 Nov, revised the same day. Nothing is voiced, recorded or rendered for it. Checked against `docs/video/recipes/ca-trailer-rules.md` as at 111bf338c; rule ids are given in brackets where a choice rests on one. The edit list will be `tools/video/edits/ca15_trailer_r6.json`, id `ca15_trailer_r6`; the file `ca15_trailer_r5.json` on disk was built from an older script and must not be rendered as this cut. Target 73.263 s (116 beats, 29 bars). The episode text this script relies on is on this branch only (cf31e6c5d, 8dabd5955, 36378d2a7, voiced at c784c780a, and the kettle line a5ff69226).

House rules in force:

- Narrator VO (Sulafat, the ca15 style) at most 3.0 words a second; every line ends at least 0.3 s before its cut or the next line; no em or en dashes in VO. No narrator over a character line and none while verdict buttons are on screen (M9).
- **Attacker and defender, never an audit.** The viewer plays the attacker to see how the threat works, then plays the defender. Banned in VO, chips, tabs, cards and captions: "authorised", "test", "exercise", "audit", "booked", "scope", "pen test", "pentest", "red team", "engagement", "assessment", "simulated" (S2). The game's own text that carries those words is kept out of frame. The attacker's side is told in the attacker's terms: what they leave, why it gets picked up, what happens next.
- **One "The only..." line, the fixed one (S4).** "The only security awareness training where you play the attacker first." It is spoken once, as a claim about the course, at the open over office footage.
- **"Also inside:" row (S5).** A text-only row on the close card names three topics the episode covers that the cut does not show. No VO for it. It is a text layer that can be reworded without re-voicing.
- **Small burned captions on every voiced line, in all three formats (M5).** That includes Joanne's two cast lines. Burned captions use the smallest size step of the caption skin, 16:9 included, and are never scaled up to fill the frame.
- Cards and burned captions at most 28 characters a line. UK English, "Cyber Security" as two words. No "Break Escape" on screen. Close plate "Learn on Hacktivity.co.uk".
- Off screen: scores, tallies ("0 of 6 sorted"), grades, the debrief and an opened inbox message (a worked lure). The trick, why it works and the lesson are shown and said (S7). The one stated lesson is Nilesh's own line in beat 12 (T2).
- No in-game terms in VO, cards, chips, tabs or captions. Banned: "pack", "flip", "red-team", "tracker", "session note", "Swap Shop", "Look up", "Carry on", "TL-OPS", "drop" as a noun, "Your call" (the game's own verdict tag).
- Whole-number output scale on every gameplay shot, no pushins: 16:9 and 1:1 at 1, 2 or 3; 9:16 at 0.5625, 1.125 or 1.6875. Lower zoom on NPC chats. Crop centres on whole source pixels (source 1920 x 1080).
- Every cut on the beat grid (b = 60 / 95 = 0.6316 s).
- The term in the title is defined in 12 words or fewer (T1); one stated lesson (T2); two picks, both cases of the same idea, each followed by its cost (T5); the defend half opens on the trick the first half showed (T4).

Ruled points (orchestrating session, 27 Nov). These are settled and are not owner questions:

1. **S2's count of attacker-voice lines.** S2 asks for two narrator lines in the imperative from the attacker's side. On ca15 two imperative sentences in one line meet it, because S3 caps the size of the attacker's seat. The line is v42, "Play the attacker. Leave a stick."
2. **Joanne's cast lines are burned in 16:9, 1:1 and 9:16.** Her speech bubble in the footage does not stand in for a caption in any format.
3. **The "The only..." line opens the trailer.** It plays over held office footage (beat 2), and the definition of the term sits on the title card that follows, spoken by v30 (beat 3; S1 and M8 allow a card with a title and the topic definition). The cached opening line of W4 ("Hacktivity Cyber Aware: Security awareness training you can play.", v1) is not used in this trailer except as v40's reserve; the brand is carried as a text line on the title card and the close card.
4. **Seat colours.** The first-half tab is `STAFF` in a neutral colour. Red is the attacker's alone and blue the defender's.
5. **Option cards are not verdict buttons.** The two-option choice cards in beats 5 and 7 are unscored choices (`consequence-sandbox.js` :15, "Nothing is scored and nothing says which option is the safe one"; `mistake.scored` is false), so narration over them is allowed under M9.
6. **Chips.** "Also inside:" `PERSONAL GROUP CHATS`, `FREE APPS`, `APPROVED ALTERNATIVES`. Beat 9b `SHE'LL PLUG IT IN TO HELP`. Beat 11 `PLUG IT IN, OR HAND IT IN?`, with v46 "This time, the stick comes to you."

## 1. The line of thought

The thread in one sentence: staff take shortcuts round IT, each shortcut hands something to an attacker, and you play that attacker and then the defender to see why it works and what to do about it.

In order:

1. **Cause.** Two staff at the kettle: "The file share's crawling again."
2. **The promise.** Over the same office, still at the kettle: "The only security awareness training where you play the attacker first." The office the viewer is looking at is the target.
3. **Name and definition, together.** Title card "Shadow IT", with the definition on it and spoken: "the shortcuts staff take that IT doesn't know about."
4. **The response.** Red card "Take the shortcut"; "The official way's slow."
5. **Shortcut one, in the staff seat, and what it hands over.** Client files go to a personal inbox. An attacker breaks in, and IT never knew the copy existed.
6. **Shortcut two, and what it hands over.** Unknown devices plugged into work laptops, even a USB stick (the visiting surveyor's own). Its program copies every folder in reach.
7. **You play the attacker.** "Play the attacker. Leave a stick." The viewer leaves a stick by the kettle: no label, no note. A colleague finds it and asks whose it is ("Someone's dropped a memory stick. Whose is this?", played whole), and the chip gives the attacker's forecast: she'll plug it in to help.
8. **You play the defender.** "Now you defend." "This time, the stick comes to you." The inbox opens on a stick that has come to the viewer, and the chip asks the defender's question: plug it in, or hand it in?
9. **The answer, in a cast member's words.** Nilesh: "That's shadow IT for you. If the official way's slow, tell us rather than building your own way round."
10. **Close.** "Play the attacker, then the defender." The "Also inside:" row, and the CTA.

Steps 5 and 6 are the threat, played from the staff seat under a neutral tab so that nobody takes them for the attacker's moves. Step 7 is why it works, seen from the attacker's seat: an attacker does not need to beat a lock, only to leave something a helpful person will pick up. Step 8 turns the same trick round and puts the decision to the viewer. Step 9 answers both threads at once: the slow official way and the stick both go to IT. A viewer who only hears the cut gets the roles four times: at 3.9 s (the promise), at 43.7 s ("Play the attacker"), at 51.3 s ("Now you defend") and at the close.

The trick and its mirror (T4): in the first half the viewer leaves an unlabelled stick where a colleague will find it; the defend half opens on a stick posted to the viewer. Nilesh says they are the same thing: "A stick in the post is a found stick, whatever the note says. It comes to us, and nobody plugs it in." (ink :61).

The two picks (T5, S6). Both are a quicker way round a slow official one, and each is followed at once by its cost. Neither is a blunder at a glance. Card 1: the share has stopped, the files are due Monday, a colleague suggests it and the compose window already offers "Me (personal)" (erb :578). Card 3: a visiting surveyor holds out a stick with the site drawings, "it's quicker than emailing" (erb :612); refusing feels rude. The shot holds each card for the pick and shows the pick as an action.

The email's cost in VO and on the page is lost visibility: IT never knew the copy existed. The consequence page says so.

## 2. Shape

Seat tabs: `STAFF` (neutral grey, beats 5 to 8), `ATTACKER` (red, beats 9a and 9b), `DEFENDER` (blue, beats 11 and 12). Purple stripe `#6b4c9a` on every seat label. The grey is the caption skin's neutral panel tone; record the token in the edit list notes. Beats 1 and 2 carry the chip `THE OFFICE` and no seat tab.

| # | Beats | Time (s) | Dur | Beat | Seat / chip | Footage |
|---|---|---|---|---|---|---|
| 1 | 0-6 | 0.00-3.79 | 3.79 | hook: two staff at the kettle, Joanne: "The file share's crawling again." The cause of every shortcut that follows | full / `THE OFFICE` | **new take t19** |
| 2 | 6-17 | 3.79-10.74 | 6.95 | the promise, spoken and captioned over the same office: the shot holds on the kettle pair | full / `THE OFFICE` | **new take t19**, the same take running on |
| 3 | 17-28 | 10.74-17.68 | 6.95 | title card: Shadow IT and its definition, spoken across the card | card | card text change |
| 4 | 28-33 | 17.68-20.84 | 3.16 | red card "Take the shortcut", on the music drop (b28) | card | exists |
| 5 | 33-41 | 20.84-25.89 | 5.05 | email: card 1, the personal-email option picked | `STAFF` / `PERSONAL EMAIL` | **new take t16** |
| 6 | 41-51 | 25.89-32.21 | 6.32 | email cost: "Six months later", card 1's consequence only | `STAFF` / `SIX MONTHS LATER` | **new take t16** |
| 7 | 51-61 | 32.21-38.53 | 6.32 | device: card 3, the visitor's USB stick option picked | `STAFF` / `A VISITOR'S USB STICK` | **new take t16** |
| 8 | 61-69 | 38.53-43.58 | 5.05 | device cost: "Six months later", card 3's consequence only | `STAFF` / `SIX MONTHS LATER` | **new take t16** |
| 9a | 69-76 | 43.58-48.00 | 4.42 | you play the attacker: the viewer leaves an unlabelled stick by the kettle | `ATTACKER` / `NO LABEL, NO NOTE` | **new take t11b** |
| 9b | 76-81 | 48.00-51.16 | 3.16 | it works: Joanne picks it up, "Someone's dropped a memory stick. Whose is this?" | `ATTACKER` / `SHE'LL PLUG IT IN TO HELP` | **new take t11b** (same take, later window) |
| 10 | 81-85 | 51.16-53.68 | 2.53 | blue card "Now you defend" | card | card text change |
| 11 | 85-93 | 53.68-58.74 | 5.05 | you play the defender: the inbox list with the posted-stick row highlighted, held for the whole shot; no message opened; verbs and counter hidden | `DEFENDER` / `PLUG IT IN, OR HAND IT IN?` | **new take t06b** |
| 12 | 93-105 | 58.74-66.32 | 7.58 | Nilesh: "That's shadow IT for you. If the official way's slow, tell us rather than building your own way round." | `DEFENDER` / `IT SERVICE DESK` | **new take t09c** |
| 13 | 105-116 | 66.32-73.26 | 6.95 | close, with the brand line and the "Also inside:" row | card | card text change |

Total 116 beats = 73.263 s: 6 + 11 + 11 + 5 + 8 + 10 + 10 + 8 + 7 + 5 + 4 + 8 + 12 + 11. Cut points: b6, b17, b28, b33, b41, b51, b61, b69, b76, b81, b85, b93, b105, b116. Every cut is on a whole beat and the end is on a bar. The music drop (b28, 17.684 s) is the cut into the red card, so "Take the shortcut" lands on it.

Joins: beats 1 and 2 are one continuous piece of t19, so b6 is a shot boundary in the edit list and not a visible cut (unless the wide fallback in section 5 is used, when it is a hard cut). Seam into and out of every card, including the title card to the red card at b28. Hard cuts elsewhere, including 9a to 9b (the crop changes from the viewer's character to Joanne, so it does not read as a jump cut). No glitch join.

Balance: the office open 17 beats, 10.7 s, all of it the game; title card and red card together 16 beats, 10.1 s; email pick and cost 18 beats, 11.4 s; device pick and cost 18 beats, 11.4 s; the attacker's seat 12 beats, 7.58 s; the defender's seat (beats 10 to 12) 24 beats, 15.2 s; close 6.9 s. The two shortcuts are the same length. The attacker's seat is 10.3 percent of the running time, which is about its size in the episode: one optional step between the choices and the inbox (S3). It is not the hook. The role is named at the open, in 9a, on a tab and at the close; that is the owner's pitch for this episode and it gets no further mention. Beats 1 to 3 total 28, so the music drop stays on the red card.

## 3. Narrator VO

**The gate, and the two reads every line must clear.** Gate = window - lead - 0.3: the longest clip that still ends 0.3 s before its cut. A line is scripted only if both of these are at or under its gate:

- **Stops read** = words x 0.495 s + 0.3 s for each internal stop (a full stop, colon, question mark or comma inside the line; the final full stop does not count). 0.495 s a word is the rate of the slowest cached plain clip, v17.
- **Rate read** = words x 0.57 s, the measured rate of the two cached clips closest in shape to the long lines here: v1 (9 words, one colon, 5.112 s, 0.568 s a word) and v11 (10 words, a comma and a full stop, 5.760 s, 0.576 s a word). Those clips contain their own pauses, so no stop allowance is added.

"Worst" is the larger of the two; slack = gate - worst. "Hacktivity.co.uk" counts as one word, which the rate read allows for because v11 ends on it.

**Which read governs.** The measured rates include their own pauses (v1 has 0.61 s of silence inside its 5.112 s, v11 0.73 s inside its 5.760 s), so no stop allowance goes on the rate read. The stops read under-predicts any line with a colon or the URL (v1 by 0.36 s, v1c 0.41, v8 0.25, v11 0.21), so it is never used alone for v30 or v44: the rate read, or a cached clip of the same shape, governs there (M3: the longer read governs). The rate read overstates plain lines of 3 to 10 words by 30 to 45 percent (cached plain clips run 0.33 to 0.43 s a word, and the product trailer's 12-word "The only security awareness training where your staff play the attacker first." measures 4.608 s, 0.38 s a word), so for v40, v31, v32, v35 and v43 the closest cached analogue is the better forecast (v40 about 4.2 s, from the product clip less one word, v31 1.2 to 1.8 s, v32 and v35 about 3.0 s, v43 1.0 to 1.4 s) and the slack figures in the table are a floor, not a forecast. The voicing step still measures every clip.

| id | Beat | Line | Words | Stops | Window (s) | w/s | Lead | Gate | Stops read | Rate read | Worst | Slack | Ends (worst) | Margin to cut | Status |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| v40 | 2 office | "The only security awareness training where you play the attacker first." | 11 | 0 | 6.95 | 1.58 | 0.1 | 6.55 | 5.45 | 6.27 | 6.27 | 0.28 | 6.37 | 0.58 | to voice (the S4 line) |
| v30 | 3 title card | "Shadow IT: the shortcuts staff take that IT doesn't know about." | 11 | 1 | 6.95 | 1.58 | 0.1 | 6.55 | 5.75 | 6.27 | 6.27 | 0.28 | 6.37 | 0.58 | to voice |
| v31 | 4 red card | "The official way's slow." | 4 | 0 | 3.16 | 1.27 | 0.1 | 2.76 | 1.98 | 2.28 | 2.28 | 0.48 | 2.38 | 0.78 | to voice |
| v32 | 5 email | "Client files go to a personal inbox." | 7 | 0 | 5.05 | 1.39 | 0.2 | 4.55 | 3.47 | 3.99 | 3.99 | 0.56 | 4.19 | 0.86 | to voice |
| v41 | 6 email cost | "An attacker breaks in. IT never knew the copy existed." | 10 | 1 | 6.32 | 1.58 | 0.1 | 5.92 | 5.25 | 5.70 | 5.70 | 0.22 | 5.80 | 0.52 | to voice |
| v34 | 7 device | "Unknown devices plugged into work laptops. Even a USB stick." | 10 | 1 | 6.32 | 1.58 | 0.2 | 5.82 | 5.25 | 5.70 | 5.70 | 0.12 | 5.90 | 0.42 | to voice |
| v35 | 8 device cost | "Its program copies every folder in reach." | 7 | 0 | 5.05 | 1.39 | 0.2 | 4.55 | 3.47 | 3.99 | 3.99 | 0.56 | 4.19 | 0.86 | to voice |
| v42 | 9a attacker | "Play the attacker. Leave a stick." | 6 | 1 | 4.42 | 1.36 | 0.1 | 4.02 | 3.27 | 3.42 | 3.42 | 0.60 | 3.52 | 0.90 | to voice |
| v43 | 10 blue card | "Now you defend." | 3 | 0 | 2.53 | 1.19 | 0.1 | 2.13 | 1.49 | 1.71 | 1.71 | 0.42 | 1.81 | 0.72 | to voice |
| v46 | 11 inbox | "This time, the stick comes to you." | 7 | 1 | 5.05 | 1.39 | 0.1 | 4.65 | 3.77 | 3.99 | 3.99 | 0.66 | 4.09 | 0.96 | to voice |
| v44 | 13 close | "Play the attacker, then the defender. Learn on Hacktivity.co.uk." | 9 | 2 | 6.95 | 1.29 | 0.1 | 6.55 | 5.06 | 5.13 | 5.76 (cached v11, one word longer, same shape) | 0.79 | 5.86 | 1.09 | to voice |

85 narrator words: 11 + 11 + 4 + 7 + 10 + 10 + 7 + 6 + 3 + 7 + 9. Beats 1, 9b and 12 carry no narration (cast lines), and no narrator line overlaps a cast line (M9): Joanne's hook clip ends its speech 2.63 s in and v40 starts at 3.89 s; v42 ends 0.90 s or more before the cut into 9b, and Joanne's clip starts 0.05 s after it.

**The attacker's own voice (S2).** v42 is two imperative sentences from the attacker's side, "Play the attacker." and "Leave a stick." Together with the chips `NO LABEL, NO NOTE` and `SHE'LL PLUG IT IN TO HELP` the seat says what the attacker leaves, why it gets picked up and what happens next.

**What clears, and by how much.** All eleven lines clear both reads at their scripted lead. Four are thin: v34 (0.12), v41 (0.22), v30 and v40 (0.28). With the rate read at v11's own 0.576 s a word the thin four still clear (v34 is the tightest: 5.76 against 5.82; v30 and v40 read 6.34 against 6.55). At 0.60 s a word v34, v41 and v40 would all go over, which is why those four are voiced and measured first (section 11). v43 has no internal stop, because a short line with a pause can run slow: the cached v1c "This episode: Shadow IT." is 2.688 s for 4 words, 0.672 s a word. v42 does have a stop. At v1c's rate its six words take 4.03 s, 0.01 s over the gate at lead 0.1; lead 0.0 lifts the gate to 4.12, and past that the reserve takes over.

**v42 against the picture.** In beat 9a the learner walks for about 2.3 s, the item menu opens about 2.33 s into the shot and the stick lands at 3.03 s, 1.39 s before the cut. v42 starts at lead 0.1. "Play the attacker." is expected to end 1.2 to 1.7 s in and "Leave a stick." to run from about 1.8 s to between 2.6 and 3.5 s, so the second sentence is heard as the menu opens and the stick goes down. No word is tied to a frame.

**v44 and the call to action.** v11's call to action alone runs 2.96 s (2.80 to 5.76 by silence detection). v44's first sentence is six words against v11's seven, so the clip is expected at 5.0 to 5.5 s; the worst figure in the table is v11 itself.

**After voicing.** Order of checks: measure each clip, compare it with its gate (window - lead - 0.3), and only then choose between the line and its reserve; the choice is never made first. A clip over its gate is replaced by its reserve line; a line is never trimmed, sped up or given time from a neighbour (M4). v40's wording is fixed, so it has no shorter form: if it measures over 6.55 s, lead 0.0 lifts its gate to 6.65, and beyond that the cached v1 takes the open and the missing "The only..." line goes back to the owner. If v43 measures over 2.13 s it is dropped and the blue card carries the words. All of this happens before the edit list is written. Reserves, voiced in the same run:

| For | Reserve | Words | Worst at the same lead | Slack |
|---|---|---|---|---|
| v40 | the cached v1 "Hacktivity Cyber Aware: Security awareness training you can play." (`Sulafat_v2/trim/`, 5.112 s measured; not the older 5.016 s clip in `Sulafat/trim/`), at lead 0.2 (gate 6.45) | 9 | 5.112 | 1.34 |
| v30 | v30r "Shadow IT: shortcuts staff take that IT doesn't know about." | 10 | 5.70 | 0.85 |
| v41 | v41r "Someone breaks in. IT never knew the copy existed." | 9 | 5.13 | 0.79 |
| v34 | v34r "Unknown devices get plugged in. Even a USB stick." | 9 | 5.13 | 0.69 |
| v42 | v42r "Now you play the attacker." | 5 | 2.85 | 1.17 |
| v46 | v46r "The stick comes to you." | 5 | 2.85 | 1.80 |
| v44 | v44r "Play both sides. Learn on Hacktivity.co.uk." | 6 | about 4.5 (v11's 2.96 s call to action plus a 3-word sentence and a pause) | about 2.0 |

With v40's reserve the promise is not spoken and the trailer has no "The only..." line, which is why that case goes back to the owner; the captions for beat 2 become v1's. With v30r the title card's body line 1 becomes "Shortcuts staff take" (20) so the card still matches the voice. With v42r the seat has no imperative line and the S2 count is not met, so that case goes back to the orchestrating session before the edit list is written; the caption becomes "Now you play the attacker." (26). With v44r the close card alone carries "then the defender"; "Learn on Hacktivity.co.uk" stays spoken either way.

Word counts, by hand, for every line: v40 The / only / security / awareness / training / where / you / play / the / attacker / first (11); v30 Shadow / IT / the / shortcuts / staff / take / that / IT / doesn't / know / about (11); v31 The / official / way's / slow (4); v32 Client / files / go / to / a / personal / inbox (7); v41 An / attacker / breaks / in (4) + IT / never / knew / the / copy / existed (6) = 10; v34 Unknown / devices / plugged / into / work / laptops (6) + Even / a / USB / stick (4) = 10; v35 Its / program / copies / every / folder / in / reach (7); v42 Play / the / attacker (3) + Leave / a / stick (3) = 6; v43 Now / you / defend (3); v46 This / time (2) + the / stick / comes / to / you (5) = 7; v44 Play / the / attacker (3) + then / the / defender (3) + Learn / on / Hacktivity.co.uk (3) = 9.

Ids. No narrator clip exists on disk for any id from v30 up (`Sulafat_v2/trim/` holds v1 to v13, v1b, v1b_r3, v1c and v5b; `Sulafat_v2_r3/trim/` holds v10, v15 to v19, v21 and v2_r3), so no clip carries an older wording of v42 or v46. The eleven lines here are v30, v31, v32, v34, v35, v40 to v44 and v46. v47 is the alternative wording of v41 in owner question 6 and is voiced only if the owner picks it. v45 is not used.

Cached clips reused: none in the default cut. Kept on disk and not used: v1 (the reserve for v40), v1c, v10, v11 (5.760 s) and v2_r3.

Voicing notes. v40: level and unhurried, one breath, a slight lift on "attacker". v30: a short pause after "Shadow IT", then level. v31: level, no pause, stress on "slow". v32 plain statement. v41 and v35 are what the shortcut hands over: plain, no menace, present tense. v41 only: a clear break between the two sentences and stress on "I.T." in the second, because spoken "it" and "IT" sound the same. v34: a pause before "Even". v42: an invitation with a grin in it, two short sentences with a brief break between them and no drawn-out pause, stress on "Play" and "Leave". v43: level, stress on "defend", no pause. v46: a light comma after "This time", stress on "you". v44: a light comma after "attacker", one clear break before "Learn".

Truth checks, against the episode on this branch:

- **v40:** the fixed line for every episode trailer, a claim about the course (S4). It is also true of this episode: there is an attacker's step and it comes before the inbox: the kiosk heading "Try the attacker's side" (erb :652), Nilesh's "Before we go on, try the attacker's side" (ink :86), and the step's place in the order (`stepAways` `red_stick`, `after: "mistake"`, ahead of `defend`; erb :776 to :779). "First" is true as "before you defend"; the episode puts the staff choices ahead of both, which is why the staff seat has its own tab and colour. The brief words the step as "you can try the attacker's side" (erb :657): it is offered to every player and a player may walk past it. "The only" is the owner's claim for the course and is not checked in this script.
- **v30:** the brief (erb :657) and Nilesh (ink :68) say shadow IT is work on "devices, apps, accounts or services that IT doesn't know about or hasn't approved, usually as a shortcut". The scope note (erb :560) says "the shortcuts staff take round IT". The definition part is 9 words.
- **v31:** the episode's own phrase: `habitLine` (erb :664, "When the official way is too slow, tell IT rather than build your own way round it") and Nilesh's "If the official way's slow" (ink :65), which beat 12 repeats, so the trailer's cause and its fix use the same words. It answers the hook (erb :1583) and card 1, "The share has crawled to a halt" (erb :578).
- **v32:** card 1, `send_personal`: "Send the client files to your personal email to finish at home" (erb :588).
- **v41:** "Months on, the personal inbox was broken into. The client files were still in its sent items, and IT had never known the copy was there, so nobody could protect it or take it back. The client got a convincing fake invoice built from them." (erb :691). The episode does not name who broke in; someone who breaks into an inbox and builds a fake invoice from what is in it is an attacker in plain speech, and naming them is the point of the line: the shortcut's cost is told as the attacker's gain. What they break into is the personal inbox, the last noun of v32, and the chip `SIX MONTHS LATER` gives the time (erb :658, `flipHeading`).
- **v34:** card 3, "Plug the visitor's USB stick into your work laptop" (erb :616). "Unknown device" is the episode's term (ink :87 and :48). "Untrusted" and "on the work network" appear nowhere in the episode (owner question 2). The plural names the kind of shortcut; the picture and the chip show the one case.
- **v35:** "It carried a program that ran on yours and copied the folders it could reach" (erb :699). The line does not say an attacker planted the visitor's stick; nobody did (it "had been in three other firms' laptops first").
- **v42:** the viewer's character leaves the stick herself in the picture under the line. Ink :86 to :89: "try the attacker's side. One USB stick, no label, no note." and "Leave it next door, somewhere people stop. Then watch who picks it up." "Leave" is Nilesh's verb.
- **Chip `NO LABEL, NO NOTE`:** Nilesh, ink :86, word for word. Ink :93 gives the attacker's reason: "No label is deliberate. A labelled stick gets opened out of nosiness. A blank one gets plugged in to find its owner." The item menu in the shot reads "Unlabelled USB stick", so chip and picture agree.
- **Chip `SHE'LL PLUG IT IN TO HELP`:** the attacker's forecast, and what happens next in the episode. Joanne takes the stick to her PC and plugs it in (erb :1599 to :1607, `npc_used:ca15_ops_pc` sets `ca15_drop_used`). Nilesh gives her reason: "To find out whose it is. Kindness does the attacker's work." (ink :92), "A blank one gets plugged in to find its owner." (ink :93) and "She was being kind, and that's what a drop relies on." (ink :47). The cut does not show the plug-in; the chip states it.
- **v43:** the inbox step: "decide what to do with each" (erb :665); the result lines say "Every risky shortcut was stopped" (erb :660) and "you kept an unknown USB stick or a risky shortcut away from the rest of your team" (erb :667). "Defend" is the trailer's word for that seat; the episode's stage id is `defend`.
- **v46:** the inbox's first row is a posted stick: subject "A padded envelope came in for you, marked from the client" (erb :323), body "Inside there's a USB stick and a handwritten note" (erb :325). A second arrives the same way, "we've posted you a branded USB stick" (erb :410). "The stick" ties the line to the one the viewer has just left; it is the same trick, not the same object, which is Nilesh's own reading (ink :61). The line does not say an attacker sent it.
- **Chip `PLUG IT IN, OR HAND IT IN?`:** the decision the inbox asks for, in the episode's words: "the kind move is to hand it in rather than plug it in" (erb :433) and "don't plug it in, not even to see what's on it or who it's from. Hand it to IT, who can check it safely." (erb :345). The chip asks; Nilesh's "tell us" in beat 12 answers.
- **v44:** the two roles in the episode's order. It promises nothing the cut has not shown.
- **"Also inside:" chips:** `PERSONAL GROUP CHATS` is choice card 2, the drivers' personal group chat (erb :595) and its consequence. `FREE APPS` is choice card 4, the rota in a free app (erb :629), the inbox row "Edit any PDF free, everyone's using it" (erb :445) and its flag, "A free app or online service with no contract, no control and no off switch" (erb :379). `APPROVED ALTERNATIVES` is the matching step, "Match each shortcut to the approved way" (erb :764), and Nilesh's message that the approved editor is on the software portal (erb :529). None of the three is shown or named elsewhere in the cut, and none repeats the lesson ("tell us").

Burned captions (28 or fewer a line, small size, all three formats):

- Hook (Joanne): "The file share's\ncrawling again." (16 / 15)
- v40 A: "The only\nsecurity awareness training" (8 / 27). B: "where you play\nthe attacker first." (14 / 19). Two timed captions over the office shot, so the phrase "security awareness training" is not split
- v30: none. The title card shows the same words
- v31 "The official way's slow." (24)
- v32 "Client files go\nto a personal inbox." (15 / 20)
- v41 A: "An attacker breaks in." (22). B: "IT never knew\nthe copy existed." (13 / 17)
- v34 A: "Unknown devices\nplugged into work laptops." (15 / 26). B: "Even a USB stick." (17)
- v35 "Its program copies\nevery folder in reach." (18 / 22)
- v42 A: "Play the attacker." (18). B: "Leave a stick." (14)
- 9b (Joanne): "Someone's dropped\na memory stick.\nWhose is this?" (17 / 15 / 14)
- v46 "This time, the stick\ncomes to you." (20 / 13)
- Nilesh, beat 12: section 4
- No burned caption for v30, v43 and v44: the title card, the blue card and the close card show the same words. The .srt carries every spoken line.

Joanne's two captions sit over footage that also shows her speech bubble. That is the bubble and a caption, not two subtitle layers (M11 is about the game's subtitle bar, which is not in either shot). Frame-check both shots in 16:9 and 1:1 so the caption does not cover the bubble; if it does, move the crop centre by whole pixels, not the caption.

**Two captions on one clip.** v40, v41, v34 and v42 each carry an A and a B caption. `CaVo` shows one cue at a time and the lint forbids overlapping cues, so each is two cues in `vo[]`: `v40a` and `v40b`, `v41a` and `v41b`, `v34a` and `v34b`, `v42a` and `v42b`. The `file` goes on the first cue only; the second cue carries its caption and no file. The split time is the clip's own internal silence, read after voicing: v40 after "training", v41 after "in.", v34 after "laptops.", v42 after "attacker.". The first cue's audio runs past its end, so the lint's warning for audio more than 0.3 s past its cue is expected on those four and accepted. The .srt has two entries for each of those lines.

**Forced line breaks.** Cast-line captions and narrator captions take their breaks in different fields. A cast-line caption (the hook, 9b, and the two Nilesh captions in beat 12) is a `lines[]` entry on a gameplay shot: write `\n` in `lines[].text` and set `"caption_breaks": true` on that shot; without the flag the `\n` collapses to a space and the line runs past 28 characters. A narrator caption (v40 A and B, v32, v41 B, v34 A, v35, v46; beats 2, 5, 6, 7, 8 and 11) is a cue in `vo[]` and does not use the flag: keep `text` as the plain spoken line (it feeds the voicing and the .srt) and put the same words with `\n` in the cue's `caption` field, as `ca00_trailer_r1_narrow.json` does (`CaVo` sets `pre-line` whenever `caption` is present). The lint checks the 28-character limit only for the cast-line captions, so the counts in this section and section 4 are the check for the narrator ones. The cards, including the title card's body and the close card's lines and "Also inside:" row, are card text and not captions. For v30, v43 and v44, which have no burned caption, set `"caption": false` on the cue (the audio and the .srt stay). **Cast-line shots carry no `speaker`.** The three shots that use the cast-line caption (the hook, 9b and beat 12) set `"caption_breaks": true` and give each `lines[]` entry no `speaker` key: the lint adds the speaker prefix ("Nilesh: ", 8 characters) to line 1 on the plain skin, and that would put Nilesh A (25 + 8 = 33) and Nilesh B line 1 (27 + 8 = 35) over the 28 limit. The chip `IT SERVICE DESK` names Nilesh and the bubble in the footage names Joanne, so the speaker is not lost.

In 9:16 and 1:1 the panel text in beats 5, 6, 7, 8 and 11 is 18 px or smaller on a 1080-wide frame, so in those formats the burned caption and the chip carry the beat and the panel is texture. "Small" has no pixel figure yet; use the caption skin's smallest step and record the size per format in the edit list notes.

Cards:

- **Title card (beat 3).** Kicker "Hacktivity Cyber Aware" (22); title "Shadow IT" (9); body "The shortcuts staff take" (24) over "that IT doesn't know about" (26). The kicker and title are up from the first frame. Body line 1 comes up at 1.0 s and line 2 at 2.5 s at the latest, so the last line is on screen for 4.4 s (M8 asks for 2.0). The card holds the title and the definition and nothing else that makes a claim (S1, M8). "Tarrowby Logistics" is no longer on a card; the firm's name is not needed to follow the cut.
- **Red card (beat 4).** "Take the shortcut" (17).
- **Blue card (beat 10).** "Now you defend" (14).
- **Close card (beat 13).** Title "Shadow IT"; "Play the attacker ·" (19) over "Then the defender" (17); the "Also inside:" row; brand line "Hacktivity Cyber Aware" (22) above the plate; plate "Learn on Hacktivity.co.uk" (25).

**The "Also inside:" row (close card, text only).** Label "Also inside:" (12), then three chips: `PERSONAL GROUP CHATS` (20), `FREE APPS` (9), `APPROVED ALTERNATIVES` (21). In 16:9 and 1:1 the label and chips sit on one row between the tagline and the brand line; in 9:16 the label takes a line and each chip its own line. On screen from 1.5 s into the close to the cut (5.45 s). No VO, no caption cue, not in the .srt. It is its own text layer in the edit list, so the wording can change without touching the audio.

Chips: `THE OFFICE` (10), `PERSONAL EMAIL` (14), `SIX MONTHS LATER` (16), `A VISITOR'S USB STICK` (21), `NO LABEL, NO NOTE` (17), `SHE'LL PLUG IT IN TO HELP` (25), `PLUG IT IN, OR HAND IT IN?` (26), `IT SERVICE DESK` (15). Tabs `STAFF`, `ATTACKER`, `DEFENDER`. In 9a the narrator and the captions say who is acting and what they do, the tab names the seat, and the chip gives the attacker's choice of bait in four words. In 9b the chip says why Joanne's question matters: read in order the two chips are the attacker's whole plan, no label and no note, so she'll plug it in to help. In beat 11 the chip is the defender's decision, put as a question while the game's own verbs are hidden.

## 4. Character lines

| Beat | Speaker | Line | Caption (all three formats) | Source | Audio |
|---|---|---|---|---|---|
| 1 hook | Joanne (kettle chatter) | "The file share's crawling again." | "The file share's\ncrawling again." (16 / 15), on screen for the length of the clip | erb :1583, third line of Joanne's `ca15_kettle` pool (a5ff69226) | cached, `tts_cache/ca15_shadow_it/feba2d607d58151d92fde440a24a6968.mp3`, 1.872 s (speech 0 to 1.63). Lay the clip in at the bubble's first frame (1.0 s into the shot; speech ends 2.63 s in, 1.16 s before b6 and 1.26 s before v40 starts), take audio muted |
| 9b found | Joanne | "Someone's dropped a memory stick. Whose is this?" | "Someone's dropped\na memory stick.\nWhose is this?" (17 / 15 / 14) | erb :1596, bark on `npc_picked_up:ca15_red_stick` | cached, `tts_cache/ca15_shadow_it/570745991c46ff0775faec32350e5944.mp3`: 3.144 s, speech 0.00 to 1.64 and 2.15 to 2.785 (silencedetect -40 dB) |
| 12 nilesh | Nilesh | "That's shadow IT for you. If the official way's slow, tell us rather than building your own way round." | A: "That's shadow IT for you." (25). B: "If the official way's slow,\ntell us rather than\nbuilding your own way round." (27 / 19 / 28) | ink :65, after the sort is complete | voiced at c784c780a; the clip (`tts_cache/ca15_shadow_it/f64426aacb79ea3a3f5a4e43833cd38c.mp3`) measures 7.368 s with speech from 0.176 to 6.943 s. L, from the line's start to the end of speech, is 6.94 s, to be confirmed on t09c |

Nilesh's caption B breaks between phrases: "tell us rather than" and then the whole of "building your own way round", so the verb stays with its object.

**Beat 9b timing, measured.** On `t11_red_drop_run` the found-stick bubble is up from 42.824 to 45.525 by the marks (2.70 s), and it ends only because Joanne's PC line replaces it. The cached clip's last word ends 2.785 s after its start, so the line cannot finish under its own bubble on that take; t11b holds Joanne's next action so the bubble stays. In the shot: in = `find_bubble` - 0.05, take audio muted, cached clip laid in at 0.05 s (the bubble's first frame). Speech runs 0.05 to 1.69 and 2.20 to 2.835; the cut is at 3.158, so the line ends 0.32 s before it. The clip file itself runs to 3.194 s, 0.04 s past the cut, and that tail is silence: cut the clip at the shot's out point so it does not run into the blue card, where v43 starts 0.1 s in. These are measured figures, not estimates. The bubble (47 characters) is on screen for 3.11 s.

**Beat 12 timing.** W = 7.58 s (12 beats, b93 to b105). In = `line_start` - 0.2. On t09b Nilesh's next line ("And nobody gets told off for asking.") starts 0.723 s after this one ends, so a fixed out point would catch its first syllable whenever the line runs short. Rule:

> out = min(`line_start` + W - 0.2, `line_end` + 0.55), then hold that last frame (mouth closed, eyes open, portrait up, no subtitle of the next line) to the cut.

`line_end` + 0.55 leaves 0.17 s clear of the next line and 0.55 s of tail after the last word. If the frame at `line_end` + 0.55 is mid-blink on t09c, freeze the `line_end` + 0.4 frame. On the measured clip (L 6.94 s) `line_end` + 0.55 falls at `line_start` + 7.49 and the window ends at `line_start` + 7.38, so the window ends first and no freeze fires. The shot runs from `line_start` - 0.2 to `line_start` + 7.38 and the line ends 0.44 s before the cut; `line_start` - 0.2 stays, do not move the in point later. The line must end 0.3 s before the cut, so it fits 12 beats up to L = 7.08 s: the measured clip has 0.14 s of headroom. For reference, the length L each window takes without a freeze:

| Beats | W | L without a freeze | With the freeze rule |
|---|---|---|---|
| 11 | 6.95 | 6.20 to 6.45 | up to 6.45 |
| 12 (scripted) | 7.58 | 6.83 to 7.08 | up to 7.08 (measured L 6.94 s is inside it) |

If L measures over 7.08 s on t09c: lead 0.1 covers up to 7.18. Beyond that, beat 12 takes a beat from the close (10 beats, 6.32 s), where v44 still clears: gate 5.92 at lead 0.1 against the cached v11's 5.76. Beat 11 is not used for this: at 7 beats v46 would be left with 0.03 s of slack.

## 5. Shot list and framing

Takes live in `~/video-takes-local/ca15/takes/`. New takes run with the standard ca15 flags (`--hide-hud --zoom-step 1`) **from this branch** (cf31e6c5d, 8dabd5955 and 36378d2a7 are not on main). Zoom is 16:9 / 9:16 / 1:1; cx and cy are fractions of the 1920 x 1080 source with the pixel in brackets. Crop sizes: 16:9 zoom 2 is 960 x 540, zoom 3 is 640 x 360; 9:16 at 1.125 is 960 wide, at 1.6875 640 wide; 1:1 zoom 2 is 540 square, zoom 1 is 1080 square.

**Crops on the two kettle takes are provisional.** NPCs now stand with their feet at the floor base of the thing they are using, on the side its `useFrom` names, so the kettle pair stands roughly 25 px lower than on any footage recorded before 27 Nov. Every cx and cy given below for t19 and t11b is a starting value from the older geometry and is measured again on the new take before the edit list is written. The figures for the existing t11 footage (fallbacks and stand-ins) were measured on that footage and stay valid for it; they do not carry over to a new recording.

| # | Shot | Take and window | Zoom and crop | On-screen text to check |
|---|---|---|---|---|
| 1 | hook | **t19_kettle_hook** (new): the open-plan room (`open_plan`), no stick dropped, Joanne and Niamh at the kettle, the player sprite hidden, Joanne's pool line forced to "The file share's crawling again." (section 6). Mark `share_bubble` on its first frame; in = mark - 1.0, beat 1 ends at mark + 2.79. Cached clip at 1.0 s, take audio muted. Stand-in for review renders only: t11_red_drop_run in 37.20, out 40.99 (bubble "Printer's jammed again." up from about 37.60 to 41.40), clip laid in at 0.4 s | t19: 2 / 1.6875 / 2, crop centred on the pair and the whole bubble, measured on the take; check in 16:9 at zoom 2 that the bubble text reads and that the burned caption does not cover it. Stand-in: 1 / 0.5625 / 1, 1:1 cx 0.5729 (1100) | No other bubble in the 1.0 s before the mark or in the window ("Printer's jammed again.", "Is the Shipley run late again?", "Kettle's on, want one?" and "Who's nicked the big mug?" all fire in this room). The stand-in shows the printer line, the learner and the dropped stick at her feet, which is why it is not a fallback |
| 2 | office | **t19_kettle_hook**, running on: beat 2 is mark + 2.79 to mark + 9.74. The take removes Joanne's bubble at mark + 2.75, so none is on screen under the narrator, and silences the pair from there. The pair stays at the kettle. **If the pair walks off** before mark + 9.74: hard cut at b6 to the same take at zoom 1 (the whole room, people coming and going). **If neither holds:** the Brief fallback below. Stand-in for review renders before t19 exists: the title card held across beats 2 and 3 | as beat 1, the same crop, no move. Wide fallback: 1 / 0.5625 / 1, centre measured on the take; the room frame ends at x 1703 on older footage, so check the right edge in 16:9 | No bubble, toast, objectives panel or item name from mark + 2.79 to mark + 9.74. Both NPCs still, or moving only in their idle animation |
| 3 | title card | card: kicker "Hacktivity Cyber Aware", title "Shadow IT", body "The shortcuts staff take" / "that IT doesn't know about". v30 across it, `"caption": false` | none | none |
| 4 | red card | card "Take the shortcut" | none | none |
| 5 | email | **t16_shortcuts** (new): card 1, `send_personal` picked. In = `c1_pick` - 2.6; out + 5.05. The card reads for 2.6 s, the click falls under "to a personal inbox" (the phrase starts 1.5 to 1.9 s in and runs past 3.3), and the picked option holds 2.45 s | 1 / 1.125 / 1, 9:16 cx 0.5 (the 716 x 632 px panel does not fit a zoom 2 crop) | Card 1 says "client files" and "The share has crawled to a halt". "Choice N of 4" header hidden. No verdict tag, mark or verdict colour after the pick |
| 6 | email cost | t16_shortcuts: "Six months later" with card 1's consequence only. In = `reveal_email`; out + 6.32 | **Expected 1 / 1.125 / 1.** On older footage the 754 x 508 px page fitted a 540 px crop with 16 px spare, and the consequence text is now about 20 words longer, about two more lines and 40 px by estimate, which takes it past 540. Measure the page on t16; use 2 / 1.125 / 1 (16:9 cx 0.50 (960), cy 0.50 (540)) only if it is 540 px tall or less. At zoom 1 the panel text is small in 16:9 and the burned caption carries the beat | Per-choice labels and tags hidden with `hideText`; the item's warn-colour left border set to the neutral panel border (`awareness-skin.css` :224 colours it for a taken, unsafe item). The body must read "IT had never known the copy was there" and must not read "reused password" (take assert) |
| 7 | device | t16_shortcuts: card 3, `plug_visitor` picked. In = `c3_pick` - 3.9; out + 6.32. With the 10-word v34 "Even" starts about 3.2 to 3.6 s in and the line ends by about 5.9, so the click at 3.9 s falls inside "Even a USB stick" at either pace. Set the final in point from the measured clip so the click sits 0.3 s after the onset of "Even", no earlier than `c3_pick` - 3.9 (the script's own floor). The picked option holds 2.42 s | 1 / 1.125 / 1, 9:16 cx 0.5 | The option reads "Plug the visitor's USB stick into your work laptop". Header hidden; checks as beat 5 |
| 8 | device cost | t16_shortcuts: "Six months later" with card 3's consequence only. In = `reveal_stick`; out + 5.05 | as beat 6, measured on t16; both cost shots use the same zoom | Body as erb :699; border and tags as beat 6 |
| 9a | attacker | **t11b_drop** (new): in = `drop_land` - 3.03, out + 4.42. About 2.3 s of walking, the menu for 0.7 s, the stick landing 3.03 s in and 1.39 s after it. v42 sits at a fixed lead of 0.1 s (section 3). Fallback, existing: t11_red_drop_run in 30.25, out 34.67 (`menu_open` 32.42, `drop_click` 33.12, `drop_land` 33.275). The first 0.63 s of that window (30.25 to 30.88) has not been frame-checked and is likely to show more of the camera pan; check it before use. If it cannot be used, the fallback goes back to 6 beats (in 30.88) with v42r, and beat 11 takes the beat (9 beats, v46 gate 5.28) | t11b: 2 / 1.6875 / 2, starting from cx 0.50 (960) in all three and cy 0.5704 (616) in 16:9 and 1:1, **measured again on the take**; in 9:16 check frames for the inventory bar and the top void and mask or drop to 1.125 if either shows. t11 fallback (measured on that footage): a chatter bubble ("Who's nicked the big mug?", x 1152 to 1552, y 440 to 497) is up from 33.50, the last 1.17 s of the window. Use 16:9 zoom 2 cx 0.6354 (1220), crop 740 to 1700, which stays inside the room frame (it ends at x 1703; cx 1240 showed a 17 px black sliver); 9:16 at 1.6875 cx 1240, crop 920 to 1560 (if the stick touches the left edge, cx 1230); 1:1 zoom 2 cx 0.4531 (870), crop 600 to 1140, cy 616 (if Joanne's sleeve shows at the right edge, cx 860) | t11b: the menu header reads "Unlabelled USB stick", plain, no mask; no bubble, click-path line or ring marker in the window, camera settled (take asserts). t11 fallback: the header reads RED-TEAM STICK; flat box `{x:920,y:765,w:115,h:30}` from take 32.35 to 33.20, unchanged by the new centres; frames 34.42 to 34.67 carry no toast, panel or item name. From 30.88 to about 31.6 the camera is still panning (the kettle pair moves about 500 px) and a click-path line and ring show, and the unchecked 0.63 s before that is likely the same; in 9:16 about 215 px of void sits at the top with the inventory slots at the foot. None is a spoiler; all of it is why the new take is preferred |
| 9b | found | **t11b_drop**, later window: in = `find_bubble` - 0.05, out + 3.16. Take audio muted; cached clip at 0.05 s, cut at the shot's out point (section 4). Fallback, existing, for review renders only unless the owner accepts it (question 3): t11_red_drop_run in 42.19, out 45.35 (bubble up at 42.82, 0.63 s in, and whole to the cut), with the clip laid in at 0.08 s so the line ends 0.30 s before the cut. In the fallback the voice leads the bubble by 0.55 s, which cannot be reduced; Joanne is already at the stick | t11b: 2 / 1.6875 / 2 centred on Joanne and the whole bubble, whole-pixel centre **measured on the take**, valid only because the take holds her in place; check the burned caption clears the bubble in 16:9 and 1:1. If the hold cannot be scripted she walks about 700 px in 2.4 s: use 1 / 0.5625 / 1. t11 fallback (measured on that footage): 1 / 0.5625 / 1; 1:1 cx 0.4896 (940), crop 400 to 1480, which keeps the bubble text whole at both ends of her walk (cx 920 clipped the last letter of "memory" for 0.3 s). In 16:9 the room frame ends at x 1703, so 217 px (11 percent) on the right is void, the room's own edge, also present in the 9:16 frame | Bubble text whole in every format's crop. No toast, objectives panel or item name ("Picked up..." toasts name the kit on t11 after 45.68, outside the window). The next bark ("I'll just plug it in...") must not replace the bubble before the cut |
| 10 | blue card | card "Now you defend" | none | none |
| 11 | inbox | **t06b_inbox_list** (new): in = `list_shown` + 0.10; out + 5.05. The list is held for the whole shot with row 1, the padded envelope, highlighted and not opened. Fallback, existing: t06 in 2.87 (`list` + 0.10), out 6.66, the list only (6 beats, 3.79 s, ending before `row_usb` at 6.773); the close takes the other 2 beats (13), and v46 is replaced by v46r (gate 3.39 at lead 0.1, worst 2.85, slack 0.54). Frames before the `list` mark at 2.767 are not used | 1 / 1.125 / 1, 9:16 cx 0.5 (the panel is 480 to 1436 px of a 480 to 1440 crop) | Hidden by the take: the verb row, the advice text, the "0 of 6 sorted" counter and bar. Expected and fine: the header strip "Shadow IT: the shortcuts" with tabs "1 Brief, 2 Sort, 3 Review, 4 Result", the sender "Benmoor Packaging", and the reading pane's "Select a message to read it." t06 fallback: box the counter `{x:430,y:100,w:440,h:62}` for the whole shot and check the verb row is absent in the window; no row is highlighted; its fileshare row is the stale "Mo...", truncated, usable |
| 12 | nilesh | **t09c_nilesh_tell_it** (new; t09b's script on this branch, same seeding: sort complete, then talk). In = `line_start` - 0.2; out and freeze by the rule in section 4. Stand-in for review renders only: t09b in 9.03, out 15.35 at 10 beats; its first words are the old "That's the lot." | 1 / 1.125 / 1. 9:16 cx 0.6396 (1228); 1:1 cx 0.6448 (1238), rechecked on t09c | Portrait and burned captions. Masks in all three formats: the subtitle bar (y 850 to 1080, the part inside each crop), which covers "Skip", and in 16:9 `{x:1860,y:0,w:60,h:60}`. If the 1:1 or 9:16 crop is later moved so the bar falls outside it, say so in the edit list. The next line's subtitle, audio and mouth movement must not appear before the cut |
| 13 | close | card: Shadow IT / "Play the attacker ·" over "Then the defender" / the "Also inside:" row from 1.5 s in (`PERSONAL GROUP CHATS`, `FREE APPS`, `APPROVED ALTERNATIVES`) / "Hacktivity Cyber Aware" / plate "Learn on Hacktivity.co.uk" | none | none |

**The Brief fallback for beats 2 and 3.** Used only if t19 cannot give 9.74 s of usable office after the mark, close or wide. Beats and cuts are unchanged. Beat 2 becomes the title card without its body lines (kicker, "Shadow IT"), with v40 and its two captions over it. Beat 3 becomes take t17_brief (section 6): the kiosk opened on the Brief, whose text defines shadow IT, with v30 over it, chip `WHAT IS SHADOW IT?` (18) and the caption "Shadow IT:\nthe shortcuts staff take\nthat IT doesn't know about." (10 / 24 / 27) held for the whole line. In = `brief_shown` + 0.1, out + 6.95. Zoom 2 / 1.125 / 1 if the Brief panel, frame included, is 540 px tall or less, cx 0.50 (960), cy 0.50 (540); otherwise 1 / 1.125 / 1. It is second best: it puts 17 s of card and text panel after the hook, plays the definition over a brief panel (T1), and depends on a DOM edit to keep the Brief's first sentence off screen.

Never on screen: the words "authorised", "exercise", "audit", "test" or "scope" in any kiosk header, brief, scope note, aim or toast (S2); tallies ("0 of 6 sorted"), scores and the debrief (S7); an opened inbox message (S7, a worked lure); the inbox verbs, which are verdict buttons and the narrator speaks over that shot (M9). Kept off by choice, as game furniture or clutter (T8): choice verdict tags (the game's "Your call"), advice text, the Monday card, the habit line as kiosk text, the session note, the old item name "Red-team stick".

## 6. Takes

All on this branch. None of the take scripts exists yet (`tools/video/takes/ca15/` holds only the older ones), and none of the takes is on disk. Every take carries one assert on top of its own: no visible text inside the shot's window matches `/authoris|exercise|audit|\btest\b|\bscope\b|red.team|pen.?test|booked|engagement|assessment|simulat/i`; on a match the take stops and reports. The episode has that wording in its brief and scope note (erb :5, :560, :657), in the aim "Nilesh's test" (erb :55), in the stick's description "Nilesh's test stick" (erb :889) and in the kiosk's description (erb :1445, :1449), so the assert is what keeps a header, an objectives panel or an item tooltip from bringing it into frame.

**The kettle stand point is read at run time.** t19 and t11b do not carry the constants `KETTLE_STAND` and `STAND` that `t11_red_drop_run.mjs` hardcodes (:23, :24); those describe where NPCs stood before the stand-point change. Both takes ask the game instead: `npcNeedsSystem.world.approachCell(kettleObject)` (`npc-needs.js` :5614) for the cell an NPC uses the kettle from, or the pair's live positions (`npcPos`) once they have formed. The learner's own stand spot and drop spot are worked out from that live point (in t11b, the same 1.6 tiles west of it, checked clear of the cooler and the wet-floor sign), and `kettleDist` is logged against it. `window.__needsLegacyApproach` is not set: the footage shows NPCs where the shipped game puts them. Each of the two takes logs the stand point and both NPCs' positions in its notes, and **the crops for beats 1, 2, 9a and 9b are measured on the new takes**, not taken from section 5's starting values.

**Required (five scripts):**

| Take | Covers | Must show | Marks |
|---|---|---|---|
| t19_kettle_hook | beats 1 and 2 | Entry: a fresh game from the normal start (`training_room`), no globals set, no kiosk step taken, so there is no stick in the inventory; `setup()` walks the learner through the east door into `open_plan` off camera. To confirm when the take script is written: `BE_SPRITE=female_office_worker_v2 tools/video/takes/run-take.sh ca15_shadow_it t19_kettle_hook "" "--hide-hud --zoom-step 1"`. The player sprite is hidden (`setVisible(false)` or alpha 0) and the player stands 100 to 150 px from Joanne and at least 96 px from Niamh (either can turn to face the player inside 96 px), outside Joanne's 96 px `facePlayerDistance` (`npc-behavior.js` :709, :1242, where an idle NPC turns to face the player, hidden or not) and inside the 160 px full-alpha radius, with a clear line to her (`playerHears` needs `canSeePlayerToFace` clear, `npc-needs.js` :5757 to :5760). Those distances are measured from the pair's live positions, read at run time. A visible learner out of the crop is 480 px or more away, where the chat turn becomes a picture bubble; 160 to 480 px gives a faint, 0.6 alpha line; within 160 px the line is heard at full alpha (`npc-needs.js` :4663 to :4690, `OVERHEAR_RADIUS`). Force the line: before the kettle pair forms, call `window.npcNeedsSystem._bags.set('ca15_joanne_pell|ca15_kettle', { sig: <the live chatterPool's lines joined with "\n">, order: [2], round: 1, last: -1 })` (`_bags` is a `Map`, npc-needs.js :524, :2937 to :2938; assigning a property on it, `_bags[key] = ...`, has no effect) (the line is index 2 of her pool; `_bagNext` resets any bag whose `sig` differs, :2933 to :2937, so a bag without `sig` is ignored silently; `_bagPeek` skips an echo of a line said lately within 320 px). Which of the pair speaks first is a seeded roll, so prime Niamh's bag as well if the framing needs a set order, and retry the seed if Niamh speaks first. **For beat 1:** assert the bubble text equals erb :1583 and the speaker is Joanne, that the line is heard (`talking.faint` false and `npcNeedsSystem.world.playerHears('ca15_joanne_pell', 160).overheard` true; `npcNeedsSystem.playerHears()` itself returns a boolean) and the bubble alpha is 1; a frame check at `share_bubble` + 0.5 that both NPCs face the kettle and not the player; no other bubble from 1.0 s before the mark. **For beat 2:** at `share_bubble` + 2.75 remove Joanne's bubble (mark `share_bubble_off`; if the bubble's own life is under 2.75 s, stop and report) and set `chattiness` 0 on both NPC objects from `npcManager.getNPC(id)`, the t11b method, so neither speaks again; the silence lasts about 7 s, well short of the 20 s at which a silent pair's chat is deleted. Assert no bubble of any kind from `share_bubble` + 2.79 to + 10.0, and no toast or panel. Log both NPCs' positions every 0.5 s from `share_bubble` - 1.0 to + 10.0 and report whether either moved more than 4 px: if one did, the take is still kept, and the edit uses the wide fallback. Hold 11.0 s from `share_bubble` - 1.0. Whether the pair stays at the kettle that long has not been tried | `share_bubble`, `share_bubble_off` |
| t16_shortcuts | beats 5 to 8 | Fresh game. Kiosk, Everyday choices, header "Choice N of 4" hidden from the first card. Card 1: hold 2.8 s, pick `send_personal`, hold 4.0 s. Card 2: either, off window. Card 3: hold 4.5 s, pick `plug_visitor`, hold 3.5 s. Card 4: either, off window. "See where they led"; dismiss the step-away panel off camera (as `t03c_flip_one.mjs`). Before each reveal set the shown item's `border-left-color` to the neutral panel border. Show card 1's consequence only (others hidden by `data-beat`), hold 7.0 s; then card 3's only, hold 6.0 s. Asserts, any failure fails the take: card 1 contains "client files"; card 3 contains "USB stick"; card 1's consequence contains "never known the copy was there" and does not contain "reused password"; no text matches `\bpack\b`; no verdict tag or colour shows while a card holds; no `.aw-montage-tag` is visible during either reveal. Record the consequence page's height for each of the two reveals; the zoom for beats 6 and 8 is chosen from it (expected zoom 1) | `c1_pick`, `c3_pick`, `reveal_email`, `reveal_stick` |
| t11b_drop | beats 9a and 9b | The t11 opening, then the find, in one take, with the kettle stand point read at run time (above). Kettle-pair chatter suppressed from the start of the take until `find_bubble` - 0.5 by setting `chattiness` 0 on both NPCs (`npc-needs.js` :4660, so no bark and no picture bubble; `chatter: false` still allows picture bubbles, which the no-bubble assert would catch), restored then. A pair left silent is dropped for good: each silent turn counts on the chat, the gap is `CHAT_GAP_MS` 500 ms, and a chat past 40 turns is deleted (npc-needs.js :4684), so about 20 s of `chattiness` 0 ends the kettle chat and restoring the value does not bring it back. That is acceptable: nothing in 9a or 9b depends on the chat resuming (9b is the `npc_picked_up` event bark, not chatter). Set `chattiness` on the NPC objects from `npcManager.getNPC(id)` (the record `world.getNpc` returns, npc-needs.js :4662; documented at `NPC_NEEDS_SYSTEM.md` :592) and keep the no-bubble assert. Assert no bubble element from `drop_land` - 3.1 to `drop_land` + 2.0. The learner walks in from a spot where the camera has already settled, with at least 2.4 s of walking before the menu opens: no camera movement from `drop_land` - 3.8, and the click-to-move path line and ring marker hidden. Menu header reads "Unlabelled USB stick" (assert). After Joanne picks the stick up, hold her where she stands and delay her PC use until `find_bubble` + 3.6, so the found-stick bubble is not replaced and does not travel; assert the bubble text equals the erb :1596 bark, is on screen for at least 3.4 s from its first frame, and no other bubble shows from `find_bubble` - 0.5 to + 3.4. No toast or objectives panel in either window. If the bubble's own life is under 3.2 s, stop and report | `menu_open`, `drop_click`, `drop_land`, `find_bubble`, `find_bubble_end` |
| t06b_inbox_list | beat 11 | The t06 script and entry state, with the verb row, advice text and counter hidden by CSS before the list appears; list held 6.2 s; no row opened. Row 1 (subject "A padded envelope came in for you, marked from the client") is shown highlighted, so the eye lands on it: use the list's own selected or hover state if that can be set without opening the message; if selecting a row opens the reading pane, leave every row unselected and say so in the take notes. Assert none of the hidden parts shows from `list_shown` to + 6.2, that the intro page has gone, and that the reading pane stays on "Select a message to read it." Assert the fileshare row's subject contains "Client files for Monday". Assert no `\bpack\b` in any row's subject or preview text (not the sender column: "Benmoor Packaging" is a sender and must not trip it) | `list_shown` |
| t09c_nilesh_tell_it | beat 12 | t09b's seeding; the new first line, whole; menu hidden. Assert the line text equals ink :65. Hold at least 8.0 s after `line_start`. Save the frames at `line_end` + 0.4 and + 0.55 in case the freeze fires (on the measured clip, L 6.94 s, it does not) | `line_start`, `line_end`, `next_line_start` |

**Conditional (recorded only if t19 cannot hold beat 2):**

| Take | Covers | Must show | Marks |
|---|---|---|---|
| t17_brief | beat 3 of the Brief fallback | Entry: a fresh game from the normal start, no `--set`, so the kiosk opens on its first step, the Brief; assert the panel is the Brief before marking. Kiosk open on the Brief, static, 8.0 s. Cursor hidden; any start button hidden. The Brief's first sentence ("You're on an authorised exercise at Tarrowby Logistics, a fictional firm.") is hidden before the panel shows: wrap or remove the text up to and including "a fictional firm. " in the DOM so the paragraph starts "This one is about shadow IT", with no gap left where it was; no other word of the brief changes. Assert "shadow IT" present, no `\bpack\b`, and the shared assert above on the panel's visible text. The brief ends "Only the inbox is scored": not a score, keep. Save a frame at `brief_shown` + 0.5 and check it for anything but the brief text and the step strip. Record the panel's height in the take notes | `brief_shown` |

**Fallbacks on existing takes (no new recording):**

| Beat | Existing take and window | What it costs |
|---|---|---|
| 9a | t11_red_drop_run 30.25 to 34.67, mask box, crops cx 1220 / 1240 / 870 | stale menu header under a mask; a chatter bubble in the last 1.17 s; a camera pan and a click marker from 30.88 to about 31.6, and 0.63 s before that unchecked. If that head is unusable: 30.88 to 34.67 at 6 beats with v42r, and beat 11 at 9 beats |
| 9b | t11_red_drop_run 42.19 to 45.35, zoom 1, 1:1 cx 940 | the voice leads the bubble by 0.55 s; 11 percent void on the right in 16:9. Review renders only unless question 3 says otherwise |
| 11 | t06_inbox_list 2.87 to 6.66, counter boxed, v46r | 6 beats; the close grows to 13; no highlighted row |

Stand-ins for review renders only, never the final: beat 1 on t11 37.20 to 40.99 (printer line), beat 2 as the title card held, beat 12 on t09b 9.03 to 15.35 (old first words). Beats 5 to 8 have no fallback: every one shows text that changed.

Nothing needs TTS before recording: Joanne's kettle line is voiced (a5ff69226) and Nilesh's ink :65 line was voiced at c784c780a.

**Existing takes that show outdated episode text:**

| Take | Stale text | Use here |
|---|---|---|
| t03_choices_reveal | card 1 "the pack" (situation and option); card 3 "Plug the visitor's stick into your laptop" (now "USB stick", "work laptop") | none |
| t03b_choices_hold | not stale, but shows the Everyday choices intro, not the Brief | none |
| t03c_flip_one | card 1 "pack"; consequence "the pack sat in its sent items" | geometry reference only |
| t06_inbox_list | row "Monday pack, final" (now "Client files for Monday, final"), truncated to "Mo..." in the list window | beat 11 fallback, usable |
| t08, t08b | Nilesh's old welcome (no definition of shadow IT) | none |
| t09, t09b | "That's the lot." (now "That's shadow IT for you.") | beat 12 stand-in only |
| t10_worldbeat_panel | heading "One from the red-team kit" (now "Try the attacker's side") | none |
| t11_red_drop_run | item menu header "Red-team stick" (now "Unlabelled USB stick"); Nilesh's hand-over lines ("red-team kit", "safe tracker, booked in with IT"); the session note; toasts naming the kit after 45.68. Recorded before the stand-point change, so the kettle pair stands about 25 px higher than the game now puts them; do not re-record it as it is | beat 9a and 9b fallbacks, beat 1 stand-in. The stale lines and toasts are outside all three windows |

Not stale and not used: t14, t15, t07.

## 7. Music

PeaceFolk "Guitar Motif" from 37.442 s, 73.263 s (29 bars), grid `guitar_motif_75.json` (95 BPM). The drop at b28 (17.684 s) is the cut into the red card. Mix to -14 LUFS, music ducked under every narrator and cast line (M10).

## 8. Rubric (CA fun and USP, trailer-observable, 0 to 3)

| Item | Score | Evidence |
|---|---|---|
| F1 hook | 2 | An office grumble everyone knows, naming the cause the story then uses (the slow share), and the promise is spoken over the same office: 10.7 s of the game before any card |
| F3 agency | 2 | Two picks, each with its outcome; the viewer is told to leave the stick and does; then a decision is put to them as a question |
| F4 living world | 3 | Kettle chatter, a colleague finding the stick and asking whose it is, Nilesh at the desk |
| O1 attacker method | 2 | The viewer leaves the stick and a colleague picks it up; the plug-in is stated on a chip and not shown |
| O2 attacker reasoning | 3 | "Leave a stick." in the imperative, then the two chips as the plan: `NO LABEL, NO NOTE`, so `SHE'LL PLUG IT IN TO HELP`, either side of Joanne's helpful "Whose is this?"; "An attacker breaks in" names who gains from the first shortcut |
| O4 tone | 3 | "staff", a slow file share as the cause, Nilesh's "tell us"; no blame; the kind colleague is the attacker's opening, not the fool |
| P1 practice | 2 | The inbox, opening on a stick posted to the viewer, with the decision on screen: plug it in, or hand it in? The viewer is not shown making it |
| A1 accuracy (gate) | pass | Reordered for clarity: each cost follows its pick, and the attacker's seat moves from before the reveal to after it. In the game all four costs share one page |
| A2 safe takeaway (gate) | pass | Pattern level only: the cut shows a stick left where people stop and says why a kind person picks it up. Nothing about what goes on a stick. "Play" and the pixel-art office make it a game; the stated lesson is "tell IT" |

17 of 21. Scored against this script as written; O1, O2 and F4 depend on 9b, F1 on t19 holding beat 2, and P1 on the beat 11 chip.

## 9. Episode text changes requested

Scenario and ink files are untouched by this script.

| # | File:line | Old | New | State |
|---|---|---|---|---|
| 1 | `scenarios/ca15_shadow_it/scenario.json.erb:691` (`send_personal` consequence) | "...broken into with a reused password; the client files sat in its sent items..." | "Months on, the personal inbox was broken into. The client files were still in its sent items, and IT had never known the copy was there, so nobody could protect it or take it back. The client got a convincing fake invoice built from them." | **made**, 36378d2a7 |
| 2 | same file `:692` (`ask_nilesh`) | "...broken into with a reused password and the files were copied." | "...that inbox was broken into, and IT never knew a copy was there to protect." | **made**, 36378d2a7 |
| 3 | same file `:5` and `:657` (the two briefs) | `:5` ended "Only the sort is scored." | both end "Only the inbox is scored." | **made**, 36378d2a7 |
| 4 | same file `:1580-1584`, Joanne's `ca15_kettle` chatter pool (the defend-only twin has no kettle pool, so no mirror) | lines: "Kettle's on, want one?", "Who's nicked the big mug?" | third line added: "The file share's crawling again." | **made**, a5ff69226 (voiced). The hook, v31 and the hook caption are written on it |
| 5 | `scenarios/ca15_shadow_it/mission.json:3` (the description, shown on the course page beside the trailer) | "...Only the sort is scored, and reporting when you're unsure is always fine..." | "Only the inbox is scored, and reporting when you're unsure is always fine and never marked down." | **made**, 04ff15447 |

Not requested, raised as owner questions: the same description still opens "On an authorised exercise at Tarrowby Logistics" (question 5), and the clause "so nobody could protect it or take it back" in row 1 could go to bring the consequence page back inside a zoom 2 crop (question 7).

No change is needed for v34: it uses "unknown device" and "work laptop", both in the episode.

## 10. Open questions for the owner (via AC0)

Each carries its default.

1. **The close line.** Default v44 "Play the attacker, then the defender. Learn on Hacktivity.co.uk.", with the card "Play the attacker ·" over "Then the defender". If the owner wants the shortcut named at the close, the card can read "Take the shortcut ·" over "Then play both sides" with the narrator unchanged; that is a text change only. The default is recommended: the alternative brings a third idea back at the close, and "both sides" is vaguer than the two named roles.
2. **"Unknown devices plugged into work laptops" for the owner's "untrusted devices on business networks".** The episode says "unknown device" and never says "untrusted" or "network", and the picture shows a laptop. Default: the episode's words in VO, and the chip `A VISITOR'S USB STICK`, which tells the viewer whose stick it is. Option if the owner wants "untrusted" seen: chip `AN UNTRUSTED USB STICK` (22), no episode change.
3. **The 9b fallback and its void edge in 16:9.** Applies only if t11b cannot be recorded. The existing t11 window at zoom 1 has 11 percent void on the right in 16:9 (the room's own edge, also present in the 9:16 frame), and the voice leads the bubble by 0.55 s. Default: do not ship it; use it for review renders only.
4. **Beat 11 never opens a message.** Default: the list for the whole 5.05 s, row 1 highlighted, the chip asking the question. An opened message shown for under 2.5 s is neither read nor understood, and its body quotes the note and a phone number, so a paused frame would be a readable worked lure. If the owner wants a message opened, it needs at least 2.5 s and a beat from the close.
5. **"Authorised exercise" in the episode files and on the course page.** See form item caauth. The trailer's own text has none of it, and in the default cut the Brief is not filmed at all (only the Brief fallback films it, with the first sentence hidden). Two places outside the trailer still carry the wording: the kiosk Brief (erb :5, :657) and the mission description, `scenarios/ca15_shadow_it/mission.json` :3, "On an authorised exercise at Tarrowby Logistics, a fictional haulier", which the course page shows beside the trailer. Default: no change requested here; add the description to form item caauth so the owner rules on both together.
6. **v41: what IT lost, or what the attacker got.** Default v41 "An attacker breaks in. IT never knew the copy existed.", which ties the cost to the definition (IT doesn't know about it). Alternative v47 "An attacker breaks in. Your client gets a fake invoice." (10 words, one stop, gate 5.92, stops read 5.25, rate read 5.70, slack 0.22, the same as v41), captions A "An attacker breaks in." (22), B "Your client gets\na fake invoice." (16 / 15). It is true at erb :691 ("The client got a convincing fake invoice built from them.") and says the attacker's gain; the page in frame would still read "IT had never known the copy was there". v47 is voiced only on a yes.
7. **The consequence page and zoom 2 in 16:9.** The `send_personal` consequence grew by about 20 words, so beats 6 and 8 are expected at zoom 1 in 16:9, where the page text is small and the caption carries the beat. Default: accept zoom 1 and leave the episode alone. Alternative: drop the clause "so nobody could protect it or take it back" from erb :691 before t16 is recorded, which should bring the page back inside the 540 px crop; that is an episode text change and a re-voice is not involved (the page is not spoken).

For the integrator, not the owner: the defend-only twin (`ca15_shadow_it_defend`) has no "tell us" line in Nilesh's ink, no kettle pool and no stick to leave. If this trailer also fronts the twin on a course page, beats 1, 2, 9 and 12 show things that variant does not contain, and "Play the attacker" is untrue of it.

## 11. Lines to voice

Narrator, 11 lines: v40, v30, v31, v32, v41, v34, v35, v42, v43, v46, v44. Six reserves: v30r, v41r, v34r, v42r, v46r, v44r (the reserve for v40 is the cached v1). v47 only if the owner picks it (question 6).

**Order of work.** The four thin lines go first: voice v40, v30, v34 and v41 with v30r, v34r and v41r in one run, trim and measure them against their gates, and settle line or reserve for each before any take is recorded or anything is cut. If v40 goes over at lead 0.0 the open has to go back to the owner, and that is better known before t19 is filmed. The other seven lines and three reserves follow in a second run.

Voice with `tools/video/scripts/narrate.rb`, trim with `trim_vo.py` and the `LINES_v2.md` gain pass, then measure each clip against its gate first and choose between the line and its reserve second (section 3); a clip over its gate is swapped for its reserve, not trimmed. Cast: nothing to voice.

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

## 12. What changed from the script before this one

That script (r5) told the attacker's side as an authorised test. This one tells it as the viewer playing the attacker and then the defender.

**Narrator lines changed (6 of 11).** Slack is against the stricter of the two reads at the scripted lead.

| Beat | Was | Now | Words | Gate | Stops read | Rate read | Slack |
|---|---|---|---|---|---|---|---|
| 2 open | "Hacktivity Cyber Aware: Security awareness training you can play." (cached) | v40 "The only security awareness training where you play the attacker first." | 11 | 6.55 | 5.45 | 6.27 | 0.28 |
| 6 email cost | "Then it's broken into. IT never knew the copy existed." | v41 "An attacker breaks in. IT never knew the copy existed." | 10 | 5.92 | 5.25 | 5.70 | 0.22 |
| 9a attacker | "Attackers leave sticks to be found." | v42 "Play the attacker. Leave a stick." | 6 | 4.02 | 3.27 | 3.42 | 0.60 |
| 10 blue card | "Your turn." | v43 "Now you defend." | 3 | 2.13 | 1.49 | 1.71 | 0.42 |
| 11 inbox | "A stick in the post. A free upload site." | v46 "This time, the stick comes to you." | 7 | 4.65 | 3.77 | 3.99 | 0.66 |
| 13 close | "Take the shortcut here, see where it leads. Learn on Hacktivity.co.uk." | v44 "Play the attacker, then the defender. Learn on Hacktivity.co.uk." | 9 | 6.55 | 5.06 | 5.13 (5.76 on the cached clip of the same shape) | 0.79 |

Same words as before, still to voice: v30, v31, v32, v34, v35 and the reserve v34r. Narrator total 85 words.

**Timing changed.** Beat 1 is 6 beats (was 7) and beat 2 is 11 (was 10). 9a is 7 beats (was 6) and beat 11 is 8 (was 9), so three cuts move one beat later: b76, b81 and b85 (were b75, b80, b84). Every other cut from b17 on is where it was.

**Pictures changed.**

| Beat | Was | Now |
|---|---|---|
| 2 | the open card, "Shadow IT / Tarrowby Logistics" | the kettle shot running on, with the promise over it |
| 3 | the kiosk Brief panel under the definition | a title card carrying the definition; the Brief is filmed only as a fallback |
| 11 | the inbox list | the inbox list with the posted-stick row highlighted |

**On-screen text changed.**

| Where | Was | Now |
|---|---|---|
| Tab, beats 5 to 8 | `SHORTCUT`, red | `STAFF`, neutral grey |
| Tab, beats 11 and 12 | "Your turn" | `DEFENDER` |
| Chip, beat 3 | `WHAT IS SHADOW IT?` | none (a card); kept for the Brief fallback |
| Chip, 9a | a chip that called the drop an authorised test | `NO LABEL, NO NOTE` (17) |
| Chip, 9b | `KINDNESS DOES THE WORK` | `SHE'LL PLUG IT IN TO HELP` (25) |
| Chip, beat 11 | `YOUR INBOX` | `PLUG IT IN, OR HAND IT IN?` (26) |
| Title card | "Shadow IT / Tarrowby Logistics" at beat 2 | at beat 3: "Hacktivity Cyber Aware", "Shadow IT", "The shortcuts staff take" (24) / "that IT doesn't know about" (26) |
| Blue card | "Now it's your turn" | "Now you defend" (14) |
| Close card | "Take the shortcut here ·" over "See where it leads" | "Play the attacker ·" (19) over "Then the defender" (17), with "Hacktivity Cyber Aware" (22) above the plate |
| Close card, new | none | "Also inside:" row: `PERSONAL GROUP CHATS`, `FREE APPS`, `APPROVED ALTERNATIVES` |
| Caption, hook and 9b | burned in 9:16 only | burned in all three formats |
| Caption, beat 2, new | none | A "The only\nsecurity awareness training" (8 / 27), B "where you play\nthe attacker first." (14 / 19) |
| Caption, beat 3 | the definition in three lines | none; the card shows the words |
| Caption, beat 6 A | "Then it's broken into." | "An attacker breaks in." (22) |
| Caption, beat 9a | "Attackers leave sticks\nto be found." | A "Play the attacker." (18), B "Leave a stick." (14) |
| Caption, beat 11 | two captions naming a posted stick and an upload site | "This time, the stick\ncomes to you." (20 / 13) |
| Caption, beat 12 B | "...tell us rather than building\nyour own way round." (27 / 28 / 19) | "If the official way's slow,\ntell us rather than\nbuilding your own way round." (27 / 19 / 28) |
| All burned captions | skin default size | small size, 16:9 included |

The red card, the other chips and the cast lines are as they were.

**Takes that change.**

| Take | Change | Why |
|---|---|---|
| t19_kettle_hook (beats 1 and 2, not yet recorded) | Holds 11.0 s, not 4.0 s, and covers beat 2 as well: the bubble is removed at `share_bubble` + 2.75, the pair is silenced from there, and their positions are logged. Entry state written down. The pair's positions are read at run time and the crop is measured on the take | The promise plays over the office; NPC stand points moved on 27 Nov |
| t17_brief (not yet recorded) | No longer required. Recorded only if t19 cannot hold beat 2, and then as before, with the Brief's first sentence hidden | The definition moved to the title card |
| t11b_drop (beats 9a, 9b) | The kettle stand point is read at run time; the two hardcoded constants from the t11 script are not carried over. 9a's window is `drop_land` - 3.03 to + 1.39 (was - 2.40), so the no-bubble assert starts at `drop_land` - 3.1 and the walk before the menu is at least 2.4 s. Crops measured on the take | Stand points moved; 9a is a beat longer |
| t06b_inbox_list (beat 11) | Row 1 highlighted without opening it. The edit window is 5.05 s, not 5.68 s | The eye should land on the posted stick; a beat went to 9a |
| t16_shortcuts (beats 5 to 8) | The recording is as specified before. Beats 6 and 8 are now expected at zoom 1 in 16:9 | The consequence text grew |
| t09c_nilesh_tell_it (beat 12) | No change to the recording. L is quoted as 6.94 s | Measured on the voiced clip |
| All takes | One more assert each: no visible text inside the shot's window matches `/authoris|exercise|audit|\btest\b|\bscope\b|red.team|pen.?test|booked|engagement|assessment|simulat/i`; stop and report on a match | So no kiosk header, scope note, aim or tooltip brings the wording into frame |
| t06 fallback (beat 11) | Window 2.87 to 6.66 (6 beats), was 2.20 to 6.62 (7 beats) | The old window opened 0.57 s before the `list` mark |

The existing-take fallbacks keep their masks: the t11 fallback for 9a still boxes the stale "Red-team stick" menu header.

## Sources

NCSC "Shadow IT" guidance (read 26 Nov) for the definition and for the cause: staff struggling with sanctioned tools. Episode text: `scenarios/ca15_shadow_it/scenario.json.erb` and `ink/nilesh_solanki.ink` on this branch; the lines cited for the new chips and v46 (erb :323, :325, :345, :433, :1596 to :1607; ink :47, :61, :86 to :93) were opened for this revision. Measurements: the three cached cast clips (ffprobe and silencedetect), the bubble marks in `t11_red_drop_run.trimmed.markers.json`, the `list` and `row_usb` marks in `t06_inbox_list.trimmed.markers.json`, the v1 and v11 clip lengths (v11 5.760 s) and the product clip's 4.608 s. The frame measurements on existing takes were not re-pulled, and nothing about t19 holding the kettle pair for ten seconds, the stand-point shift in pixels, or a highlight state on the inbox list has been tried in the game.
