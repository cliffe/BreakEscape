# ca10 trailer script r2: sell and truth review, round 1

Script: `docs/video/scripts/ca10_trailer_script_r2.md` (71.6 s, first draft, 27 Nov 2026). Checked against `scenarios/ca10_downloads_and_fake_checks/scenario.json.erb` ("att"), `scenarios/ca10_downloads_and_fake_checks_defend/scenario.json.erb` ("def"), both `ink/niamh_doherty.ink` files, the TTS cache, the shipped script `docs/video/scripts/ca10_trailer_script.md`, the log `docs/video/logs/ca10_VIDEO_LOG.md` and `docs/video/recipes/ca-trailer-rules.md` (S and T sections; W where wording came up). Read as a general viewer with no security background. Reviewer: sell and truth. 27 Nov 2026.

**Totals: 1 B, 4 M, 8 m.**

## Verdict

It sells, and it is clearly better than the shipped cut. The shipped film never says what the trick is, opens on a line about phones, and ends on Darren's set-up line with no answer. This one says the trick in the topic line, shows it, and ends on a question the narrator answers. The bookend (Darren in the hook, Darren asking "Shall I?" at 46 s) is the best structural idea in the batch so far: by the time he asks, the viewer already knows the answer and wants to shout it.

Four things stop it going to the owner as it is. Darren's second line is already voiced and is 9.5 s long, so the ending does not fit its beat. The lesson is worded more broadly than the episode ("wants your keyboard"). The narrator skips the step that makes three key presses dangerous. And a film titled "Fake downloads and checks" still shows no download.

## What holds

- **Attacker then defender.** Clear. Red card, three imperatives from the attacker's side (v4, v4b, v5), blue card, then the same page from the other chair. S2 passes: none of audit, authoris, booked, test, scope, red team, pen test, exercise, engagement or assessment appears in any VO line, card, chip, caption or seat label. The in-game text that carries those words (att `:5`, `:746`, `:777`–`:783`) is listed as out of frame.
- **S3.** The attacker seat is real: the learner builds the page (att `:882`–`:938`) and sends the email (att `:736`).
- **S4, W3, W4.** One "The only..." line, in the fixed wording, late. The CTA string is exact. v1 is the shared clip.
- **T4.** The page built in beat 5 is the page opened in beat 8. Both sit on `orders.fernside.example` (att `:267`, host option att `:885`).
- **T6.** Cover the title and Darren's hook still points at the topic.
- **Verified true, by grep:**
  - Hook, "Supplier portal's asking me to prove I'm human now.": att `:1363`.
  - Office, "It says press Windows and R, then paste and press Enter. It's off my bookmarks. Shall I?": att `:1370`.
  - Page heading "Verify you are human": att `:270`. Steps "1. Press Windows + R. 2. Press Ctrl + V. 3. Press Enter.": att `:265`, def `:203` area (same message, 09:12).
  - v4b "a site staff already trust": att `:885`, "The real Fernside order page (orders.fernside.example), after someone has broken into it"; att `:941`, "the site {firstName} already trusts and has bookmarked".
  - v5 "order from his bookmark": att `:736`.
  - v25 "A real check stays on the page.": att `:246`, "keeps you on the page, ticking a box or picking pictures"; def `:253`–`:254`.
  - Genuine page, "I am not a robot", 09:20: att `:297`, `:305`; def `:235`, `:243`.
  - Chips: fake update page def `:259`–`:278`; alarm att `:225`; `.pdf.exe` def `:388`.
- **No numbers** are claimed anywhere, so nothing needs a numeric source.

## Findings

| # | Sev | Quote | Evidence | Fix |
|---|---|---|---|---|
| 1 | **B** | Cast table: "D2, 17 words, **not measured**: never recorded. Estimate 5.5 to 6.5 s ... the maximum clip is 7.0 s". Beat 10 is 7.6 s. | The line is already voiced. `tts_cache/ca10_downloads_and_fake_checks/dd36fb9cb3c2b03764f0dc6dd2178c38.json` (text matches att `:1370` word for word, voice Orus, generated 21 Nov) and its `.mp3`: 9.528 s by ffprobe. Speech by silencedetect at -35 dB: 0.33–3.72 (sentence 1), 4.34–6.03 (sentence 2), 7.00–8.22 and 8.78–9.09 ("Shall I?" and its tail; confirm by ear). `docs/video/takes_ca10.md:39` already records "D2 audio request 5.4 s after D1 start". The clip is 2.5 s over the script's own 7.0 s maximum, and the script says that case means a new revision. | Retime, keep the whole line (option A). Office beat 46.2–55.7 (9.5 s: in at clip 0.03, speech ends 9.09, 0.4 s tail). Lesson 55.7–62.7, also 62.7–69.7, close 69.7–73.5. Total **73.5 s**, inside 70 to 75. v26 starts 55.9, v28 62.9, v29 70.0; gates unchanged. Caption cues at clip 0.33, 4.34 and 7.00. Not recommended (option B): enter at sentence 2 ("It's off my bookmarks. Shall I?", 5.5 s). It saves 4.0 s against option A, but read cold the line no longer says what he is asking about, which is rule T7's own check. |
| 2 | **M** | v26 "If a page wants your keyboard, close it and report it." (11 words). Lesson card body "No real check needs / your keyboard". | T11: stronger than the episode. Every sign-in page "wants your keyboard", and a typed-letters check, which most viewers have met, needs it too. The episode's absolute is narrower: "The moment a page tells you to press keys, paste or run something on your computer, close it and report it" (att `:246`); "it never tells you to do anything to your computer" (def `:253`); "paste and run something on his computer, and no real check ever does" (att `:548`). S1 and M8 as well: the card body is a claim the narrator never says, and a chapter card holds a title and at most the topic definition. | v26: **"Told to press keys or paste? Close it. Report it."** 10 words, 2 internal stops; rate read 5.70 s, stops read 5.55 s, rate governs; from 54.0 it ends 59.70, gate 1.10 s (same gate after the finding 1 retime). Caption "Told to press keys or paste?\nClose it. Report it." (28, 20). Reserve: **"Told to press keys? Close it. Report it."** 8 words, 4.56 s both reads. Card body: **"A real check stays\non the page"** (18, 11), which the narrator has said in v25, so the card repeats a spoken line and the cut keeps one lesson (T2). |
| 3 | **M** | v24 "It asks you to press three keys. That runs their program." (11 words). Reserve "Three key presses run their program." | T11, cause and effect with the middle missing. A viewer sees "Press Ctrl + V" and is not told that anything was copied, so "that runs their program" reads as magic. The episode supplies the middle: "Three key presses, and a hidden program runs with nothing showing on screen. The page had already copied the command for you." (def `ink/niamh_doherty.ink:28`); "A hidden command that would run a program on your computer" (att `:271`). Also, the steps are five keys (Windows, R, Ctrl, V, Enter); the episode says "three key presses". | v24: **"The page has copied a hidden command. Its three steps run it."** 11 words, 1 stop; rate read 6.27 s, stops read 5.75 s; from 34.4 it ends 40.67, gate 0.53 s (identical to the current line). Caption "The page has copied\na hidden command.\nIts three steps run it." (19, 17, 23). Reserve: **"It copied a command. Three steps run it."** 8 words, 1 stop; 4.56 s; ends 38.96, gate 2.24 s. Caption "It copied a command.\nThree steps run it." (20, 19). |
| 4 | **M** | v20 "A fake 'prove you're human' check gets you to run their program." (12 words) | T1 asks for who does what to you. "Their" has nobody behind it: no person has been named or shown, and the word comes back in v24 and two reserves. The episode has plain words for the person: "scammer" (att `:402`), "attackers" (att `:285`), "whoever built that page" (att ink `:42`). | v20: **"A fake 'prove you're human' check has you run a criminal's program."** 12 words, 0 stops; 6.84 s; from 10.0 it ends 16.84, gate 0.36 s (unchanged). Caption "A fake 'prove you're human'\ncheck has you run\na criminal's program." (27, 17, 21). Reserve: **"A fake 'prove you're human' check runs a criminal's program."** 10 words, 5.70 s, ends 15.70, gate 1.50 s. Caption (27, 23, 8). If the topic beat can take 0.6 s more, "tricks you into running a criminal's program" (13 words, 7.41 s) reads better. With findings 3 and 4 applied, "their program" is gone from the cut. |
| 5 | **M** | Owner question 3: "The title says downloads and the cut films none; they are the three 'Also inside' chips." | T9: "The footage matches the title", and the rules file lists "T9 (no download shown)" against the shipped ca10 (`ca-trailer-rules.md:213`, from review A's Major). r2 carries the fail forward and leaves it to a question. The first noun of the title is still never on screen. | Put the three chips over footage inside the existing 7.0 s `also` beat, under v28, at 2.3 s a shot: the `.pdf.exe` download bar (def `:386`–`:392`), the fake update page (def `:259`–`:278`), the full-screen alarm (def `:314`–`:320`). One new take from the same panel as `t06`, verdict buttons and tally hidden. No runtime added, no VO changed, and 2.3 s is long enough to read a chip; the 0.6 s shots in the rules' option B are not. v28 does not refer to the chips, so S5 holds. If the owner says no, the default row stays and this finding stands as accepted. |
| 6 | m | Owner question 4: "It has never been recorded and its audio may not be cached. If it is not, may it be voiced?" | See finding 1: cached in both scenario folders since 21 Nov. | Delete the question. Replace it with the length choice from finding 1 (73.5 s with the whole line, recommended). |
| 7 | m | v5 "Remind Leo to order from his bookmark." then beat 10, Darren at his desk. | The email goes to Leo (att `:761`–`:762`), who never appears. The man on screen with the page is Darren. True of the episode (the page is on the supplier's own site, so anyone ordering meets it), but the trailer does not say so and a viewer may wonder where Leo went. | Corner chip on the office beat: **`SAME PAGE, NEXT DESK`** (20). No VO change; v5 is voiced. |
| 8 | m | Beat 6, 3.4 s, purpose "no link is needed: he goes there himself". | That is the clever part of the attack and the narrator has no room to say it. The seeded brief says it outright: "There is no link to send: they open it from their own bookmark." (att `:783`). | Corner chip on `lands`: **`NO LINK NEEDED`** (14). If the result line "Convincing enough that Leo would follow the steps." (att `:940`) is readable in the 2.6 s after Send, frame it; it is the only payoff the first half has. |
| 9 | m | New takes: "Open the row ... at 09:15 or whichever row carries the fake check". | The fake check is 09:12 (att `:264`, def `:202`). 09:20 is the genuine page. There is no 09:15 row. | "at 09:12 (id `e10_fake_check`)". |
| 10 | m | Beat 3: "The three steps are hidden in this stage." with the whole card body hidden. | The body is one string that starts "To continue to the order portal, confirm you are human:" (att `:265`). With all of it hidden the topic shot is a heading over an empty card for 7.4 s and may look broken. | Keep the first line of the body in stage A and hide only the numbered steps (clip the body's height if it is one element). Frame-check before the take is accepted. |
| 11 | m | Chip "Files named .pdf.exe" (20) | Accurate (def `:388`), but ".exe" is the one piece of file-type shorthand in the cut. The episode's own words are "a program pretending to be a document" (att `:224`). | Optional: **"Programs posing as documents"** (28, at the limit). If finding 5's footage is used, keep ".pdf.exe": the picture shows the name. |
| 12 | m | Beat 5, builder take 6.0–12.6. | The builder's option groups are keyed `pretexts` (att `:901`) and the scoring strings use "pretext" (att `:548`). W5 swaps "pretext" for "cover story". I could not tell from the scenario file whether the word is printed as a label in the builder. | Frame check on `t03` and `t03b`: if "Pretext" is readable in the window, crop it or shift the window. |
| 13 | m | Episode text row 5: "the seeded email is reported to say no command is ever shown, while the page shows its three steps ... not verified by this script". | Checked. Att `:783` says "no command is ever shown". The page shows key presses (att `:265`) and describes the copied line without printing it (att `:271`). The two agree. | Drop row 5. |

## Showing the three steps (rule S7)

Safe to show. It is a pattern-level shot, not a copyable lure.

- S7 keeps out "a full worked lure that could be copied and sent". The working part of this lure is the copied command and the page code that plants it. Neither exists in the episode: the page carries a description, "A hidden command that would run a program on your computer" (att `:271`), and the brief says "nothing runs on anyone's computer, and no command is ever shown" (att `:783`). Three lines of key names give a sender nothing they could use.
- The three steps are the tell. They are what a member of staff has to recognise, and the lesson is written about them. Hiding them is why the shipped cut never said what the trick was.
- Darren says the same steps aloud in beat 10. Masking them on screen while a colleague reads them out would protect nothing.
- Fix 3 above ("has copied a hidden command") adds understanding, not capability.

Conditions for the take, most already in the script: no command text or clipboard content in frame; the "What the pasted line did" panel stays out; the address is the `.example` one; chip `THE FAKE` is on screen for the whole of stage B so no frame shows the steps unlabelled; the email body in beat 6 stays unreadable, so the cut never holds page, steps and covering email together.

## Hook and close

**Hook.** Earns its place. It is on topic, it is an ordinary man with an ordinary problem, and it is the first half of a question the film answers. It is quiet for a cold open; what carries it is the pay-off at 46 s, so the two beats must be the same take, as the script says.

**Close.** The shape is right: question, answer, then the sell. Three things weaken it as drafted. The answer overreaches (finding 2). The question does not fit its beat (finding 1). And with the whole line, 46 to 56 s is one slow, dry read with nearly 2.2 s of pauses and no narrator; that is the cost of keeping the line whole, and it is worth paying, because the pause before "Shall I?" is where the viewer answers for him. Do not tighten the pauses.

## Owner questions: recommendations

1. **Withdraw the shipped finals?** Yes, on the day the new finals land and not before. The shipped cut fails T1 at Blocker level (it never says the trick), so it should not outlive its replacement, but a gap with no ca10 trailer is worse than a few more days of the old one.
2. **Showing the three steps.** Yes, on the conditions in the S7 section.
3. **Downloads.** Yes, as in finding 5: three shots of 2.3 s under v28 inside the existing beat, not three 0.6 s flashes added before the close. If no, keep the chip row.
4. **Darren's second line.** Moot: it is cached (finding 1). The question to ask instead is whether 73.5 s with the whole line is acceptable. Recommend yes.
5. **"Trap".** Keep "You build the trap". "Fake" is already in v20, v4 and the chip `THE FAKE`; a fourth use flattens it, and "trap" says what the page is for.

## Rule checks, S and T

| Rule | Result | Note |
|---|---|---|
| S1 | fail | lesson card body is an unspoken claim (finding 2); no shot over 4 s is without a voice |
| S2 | pass | two or more attacker-side imperatives; no trade word in the trailer's own text; frame check owed on the builder (finding 12) |
| S3 | pass | |
| S4 | pass | |
| S5 | pass | three chips, each sourced, none repeats the lesson; see finding 5 for footage |
| S6 | pass | no choices in frame; the honest tick box is named as the hard item |
| S7 | pass | see section above |
| T1 | fail | "their" (finding 4) |
| T2 | pass after finding 2 | v25 and v26 are two halves of one line in the episode (att `:246`) |
| T3 | pass | |
| T4 | pass | |
| T5 | n/a | |
| T6 | pass | |
| T7 | pass on shape, blocked on fit | finding 1 |
| T8 | pass | |
| T9 | fail | finding 5 |
| T10 | n/a | |
| T11 | fail | findings 2 and 3 |
