# ca10 trailer script r3: review R2 (sell and truth)

27 Nov 2026. Independent review of `docs/video/scripts/ca10_trailer_script_r3.md` (99d53f1df) against `docs/video/recipes/ca-trailer-rules.md`, the two ca10 scenario files, both `niamh_doherty.ink` files and `scenarios/_office_kit/ink/darren_price_ambient.ink`. No earlier review file was read. The script was not edited.

**Count: 0 Blocker, 1 Major, 10 minor.**

Gate used throughout: the longer of 0.57 s a word and (0.495 s a word + 0.3 s for each internal stop), starting 0.2 s after the cut, with 0.3 s clear before the next cut.

## Verdict

The script sells. It says what the page does (v20, v24), shows the real thing beside the fake (beat 9), and ends on a colleague's question that the narrator answers. Every spoken line is true of the episode, and none is stronger than its source. The attacker half is the learner's real work: build the page, pick where it sits, send the reminder.

One thing needs fixing before capture: beat 12 gives the download, the first word of the title, the shortest shot in the film. The rest are small.

Two things about the shape that I am not raising as findings, because the rules fix them: cards take 22.4 s of 74.1 s (open, red, blue, lesson, close), and the attacker's seat gets 11.4 s. The same page is on screen in one crop for 14.7 s across beats 3 and 8.

## Truth, line by line

All cited lines were opened at the file and line given.

| Line | Text | Source checked | Verdict |
|---|---|---|---|
| D1 (hook) | Supplier portal's asking me to prove I'm human now. | att `:1363`, exact | True. Cast line, cached |
| v1 | Hacktivity Cyber Aware: Security awareness training you can play. | W4 | Shared clip |
| v20 | A fake 'prove you're human' check has you run an attacker's program. | att `:270` heading; att `:271` "A hidden command that would run a program on your computer"; att `:285` "attackers got into their site" | True. 12 words by my count. The page heading says "Verify", the narrator "prove"; the episode uses both (att `:246`), and Darren says "prove". No change |
| v21 | First, you build the trap. | att `:5` "build a fake 'verify you are human' check from ready-made parts" | True. The learner builds it |
| v4 | Build a fake 'verify you are human' check. | builder, att `:872`–`:938` | True |
| v4c | Put it on a trusted site. | att `:885`, att `:941` | True. The learner picks where it sits; the break-in is given, and the option on screen says so |
| v5 | Remind Leo to order from his bookmark. | att `:736` Ask line; att `:547` names Leo; att `:783` "There is no link to send" | True. Leo is fixed text, so W6 holds |
| v23 | Now you're the one browsing. | att `:5` "Then you swap seats and work through a morning of web pages" | True |
| v24 | The page copied a hidden command. Its three steps run it. | att `:265`, `:271`; def ink `:28` "The page had already copied the command for you." | True. 11 words |
| v25 | A real check stays on the page. | att `:246`; def `:253`–`:254` "a check that stays on the page" | True, close to the episode's own words |
| D2 (office) | It says press Windows and R, then paste and press Enter. It's off my bookmarks. Shall I? | att `:1370`, exact | True. Cast line, cached |
| v26 | Told to press keys or paste? Close it. Report it. | att `:246` "The moment a page tells you to press keys, paste or run something on your computer, close it and report it" | True and no stronger. It leaves out "a page", which Darren's "It says" supplies |
| v28 | The only security awareness training where you play the attacker first. | fixed line (S4) | Exact match to the fixed line |
| v29 | Learn on Hacktivity.co.uk. | W3 | Exact |

Chips and "Also inside": `NO LINK NEEDED` (att `:783`), `THE SUPPLIER'S OWN SITE` (att `:885`, `:941`), fake update pages (def `:259`–`:269`, heading "Update required"), fake alarm screens (att `:225`; def `:312`–`:321`), files named .pdf.exe (def `:388`, `:395`). All confirmed. The alarm's number, 0808 157 0000, sits in the range Ofcom keeps for drama.

Darren's question has the answer the narrator gives: his knot accepts "close", "paste" or "silent" (`darren_price_ambient.ink:126`), and the episode's nudge says close and report.

Arithmetic: I re-ran every gate in the VO table and the beat sum (176). All match the script.

## Rules

| Rule | Result | Note |
|---|---|---|
| S1 | pass | No shot over 4 s without a voice. Lesson card body: see m4 |
| S2 | pass | No hit for audit, authoris, booked, test, scope, red team, pen test, exercise, engagement or assessment in VO, cards, chips or captions. Three imperatives from the attacker's side (v4, v4c, v5) |
| S3 | pass | ca10 has an attack the learner builds and sends |
| S4 | pass | One "The only..." line, exact, late |
| S5 | pass with a note | Three chips, 23 to 26 characters, sourced, unspoken. The footage version is not option B as the rule writes it (see owner question 3) |
| S6 | pass | Beat 9 is the hard item, with no buttons in frame |
| S7 | pass | No tally, score or debrief. No command is ever shown |
| T1 | pass | v20 says who does what to you; 12 words |
| T2 | pass | v26 is the one lesson; v25 is its other half in the episode's own sentence (att `:246`) |
| T3, T4 | pass | Thread stated; first-half page is the defend-half page |
| T6 | pass | Cover the title and the hook still hints at the topic |
| T7 | pass | "Shall I?" is a real question and v26 answers it |
| T8 | pass with notes | m6 (builder frame), m7 (composer frame) |
| T9 | at risk | M1 |
| T11 | pass | Table above. One chip is looser than the episode: m1 |
| M3, M5, M10 | pass | Gates, counts and length re-checked |
| W1 to W7 | pass | "program" is right for software in UK English |

## The eight points asked for

**Sell to a general viewer.** Good. A viewer who has ticked a "not a robot" box will know by 43 s what the fake does and by 63 s what to do. The first half makes its case with a clever idea a non-specialist can follow: no link, a trusted site, a polite reminder.

**Truth.** Clean. See the table.

**Rules.** No fail. T9 is at risk until M1 is fixed.

**Is the attacker seat honest? The "Send as Red-team analyst" composer.** Yes, with two riders.

I pulled one frame from each send take (`t02` at 43.0 s, `t02b` at 42.6 s). What the learner does in that composer is an attacker's work: the To line is Leo, the From line is a forged "Quayholt Operations <operations@quayholt.example>", and the Ask is the reminder. v5 describes that action truthfully. "Send as Red-team analyst" is the game's name for the learner's account. Hiding it removes a label and changes nothing about what the learner is shown doing, so the seat the trailer claims is the seat the episode has.

Rider 1: in 16:9 the label is out of the window, which is what S2 allows ("kept out of frame or cropped"). In 9:16 and 1:1 it is painted over. Paint on the game's own panel goes a step past the rule, and the rules file still has that as an open owner question (its question 2). See m7.

Rider 2: the script's account of the composer leaves out the From row (y 181–223) and the two sender chips (y 237–290). The 16:9 window clears them, so nothing breaks. It does mean the 16:9 cut never shows the forged sender, the most attacker-like thing on that panel, while the two narrow cuts do. That is acceptable: the shot's point is "no link needed", and a window that held the From row would also hold the "Pretext" label and the whole email.

The episode itself still opens on "authorised exercise" and "red team" (text changes 1 to 4). A buyer who clicks through from this trailer reads that first. The trailer cannot fix it; rows 1 to 4 should land before the new finals go out.

**Does the downloads-as-footage beat (v28) earn its place over the close-card chip row?** Yes. Two reasons. The title says "downloads" and T9 asks the footage to match the title; a chip that says "Files named .pdf.exe" does not show one. And the fallback turns the last 10.5 s of the film into one card. The cost is real: v28 is the line the whole batch hangs on, and here it plays under three new pages with a chip each and a three-line caption. A muted viewer has three things to read in every 2.5 s. M1 reduces that and puts the weight on the download.

**"Trap" and "fake".** Keep "trap" on the red card. It is the attacker's word, it is used once, and "You build the fake" sits three seconds before "Build a fake ... check" and says the same thing twice. "Fake" is right everywhere it describes the check. It is loose in one place, the chip `THE FAKE`: m1.

**The hook (t07d, Darren).** Passes T6 and is the right line. It is quiet: a man at a desk saying something mildly odd, with nothing at stake until 10.3 s. What earns it the slot is the bookend. The same man comes back at 47.6 s with the question, so the hook is a set-up and not a stray bark. No change. Darren is never named and Leo is never seen, so a viewer may take the man in the hook for Leo. Nothing in the cut says so and nothing depends on it.

**The last picture.** The close card (title, plate, URL) is fine and I would not add the "The only..." line to it: 3.37 s cannot carry three more lines. The last game picture is the download bar asking "Open file?". That is a good last image, an open question to the viewer that echoes "Shall I?", but as written it is on screen for 2.107 s. M1 gives it 2.949 s. Do not reorder beat 12 to put the download first: the alarm page ("Your computer has been locked. Call support now...") would then be the last game picture, and a scare screen is the wrong note to end on.

## Findings

### M1 (Major). Beat 12 gives the download the shortest shot

The title is "Fake downloads and checks". R1 asked for a download on screen, and beat 12 is the answer. Its three shots run 2.528, 2.528 and 2.107 s, and the 2.107 s one is the only download in the film. It needs the most reading ("Fernside_pricelist.pdf.exe has finished downloading. Open file?", where the tell is the last four characters), it is also the last game picture, and v28's closing words land over it. The alarm page reads at a glance and has the same time as the update page.

Fix: split the 17 beats 5, 5, 7.

| Shot | Beats | Time (s) | Dur (s) |
|---|---|---|---|
| fake update page | 5 | 63.614–65.721 | 2.107 |
| alarm | 5 | 65.721–67.827 | 2.107 |
| `.pdf.exe` download bar | 7 | 67.827–70.776 | 2.949 |

- In `t08`/`t08b`, hold the 14:22 row for 4.5 s. With the 3.5 s hold in the script, a window that starts 0.5 s after the `card` mark and runs 2.949 s has 0.05 s to spare.
- Frame the download shot on the bar so the file name is the largest text in frame. On the other two, frame the heading ("Update required", "Your computer has been locked").
- Replacement line: none. v28 stays as the fixed line, "The only security awareness training where you play the attacker first." 11 words, 0 stops, rate read 6.27 s (stops read 5.45 s), 63.814 to 70.084, gate 0.69 s. Pass. No cut outside beat 12 moves.
- The fallback is unchanged.

### Minors

Each row gives the replacement, its word count and its gate. Where the change is not spoken, the gate is the one already in the script for the line over that shot.

| # | Finding | Replacement | Words | Gate |
|---|---|---|---|---|
| m1 | Chip `THE FAKE` sits for 7.2 s over a frame whose plainest features are a real address and a padlock. The episode is firm that the site is real: "Fernside is a genuine supplier; attackers got into their site, it is not a fake" (att `:285`). The check is the fake. A bare `THE FAKE` invites "fake website", which is the lesson this episode is trying to unteach | Chips `THE FAKE CHECK` (14) and `THE REAL CHECK` (14) | not spoken | v24 0.69 s and v25 0.44 s, unchanged |
| m2 | v24 says "its three steps"; the lesson says "press keys" and the picture says "Press". Using "keys" in both ties the tell to the lesson, and "these" points at the picture | "The page copied a hidden command. These three keys run it." Caption: "The page copied\na hidden command.\nThese three keys run it." (15, 17, 24) | 11, 1 stop | rate 6.27 s (stops 5.75 s); 36.009 to 42.279; gate 0.69 s. Pass |
| m3 | v23, "Now you're the one browsing.", changes the seat but drops the trap. "Browsing" also sounds like leisure, and this is a work order. Optional | "Now it's on your screen." Card title "Now it's on your screen" (23). The script's reserve ("Now it's your screen.") then needs a new reserve: "Now it's yours." (3 words, 1.71 s, gate 1.46 s) | 5, 0 stops | rate 2.85 s (stops 2.48 s); 32.639 to 35.489; gate 0.32 s. Pass, as thin as now |
| m4 | Lesson card. The title "Close it. Report it." is up from 57.295 s, about 3.4 s before the narrator says it; the body "A real check stays on the page" comes up at 59.295 s while the narrator is saying "press keys or paste"; and the burned caption repeats the title as its second line. Three blocks of text, one printed twice, none in step with the voice. M8 also limits a card body to the topic definition, which this is not | Card title "Told to press keys or paste?" (28). Body "Close it. Report it." (20), revealed when the narrator reaches it (about 3.4 s into the shot; set from the clip; 2.0 s on screen needs a reveal by 4.319 s). No burned caption on this card, as on the plate; keep the `.srt` cue. v26 itself is unchanged: "Told to press keys or paste? Close it. Report it." | 10, 2 stops | rate 5.70 s (stops 5.55 s); 57.495 to 63.195; gate 0.42 s. Pass |
| m5 | Seat labels are `ATTACKER` and `AT YOUR DESK`. The owner's direction is attacker and defender, and ca12 r5 and ca16 r2 both use `DEFENDER` on the right. Nothing else in this cut says "defend" | Right label `DEFENDER` (8) | not spoken | none affected |
| m6 | `build_page` in 16:9. On the take frame at 12.0 s the panel's left edge is at x 372, so the window x 192–1152 has 180 px of dimmed room on the left with the map labels "SEE" and "LOCK" in it (x 323–372, y 380–595), and 190 px of the "What Leo is expecting" column sliced on the right. The episode's own image deserves a clean frame. The preview pane is x 403–944, y 225–495 | Zoom 3 in 16:9: window x 354–994, y 200–560 (centre 674, 380). It holds the address bar, padlock, heading and "What did this page copy?" and starts below the step tabs. 18 px of room edge and 32 px of the right column remain; check on a frame. Chip and VO unchanged: v4 "Build a fake 'verify you are human' check." | 8, 0 stops | measured 3.408 s; 21.264 to 24.672; gate 0.61 s. Pass |
| m7 | `send` in 9:16 and 1:1. (a) The masks are paint over the game's panel, a step past S2's "out of frame or cropped". (b) On the `t02b` frame a clipped button reading "pose" and a red close box sit to the right of the panel at about x 1205–1305, y 65–105; both narrow windows include them and the script does not mention them. (c) The framing note omits the From row and sender chips | (a) Add an owner question: "Paint over 'Send as Red-team analyst' in the two narrow cuts, or rename the account (text change 4) and re-record `t02`/`t02b` in the same session as the five new takes? Default: rename and re-record; masks only if the rename cannot land in time." (b) Add a third mask for the clipped button and close box, or hide them in the retake. (c) Add the From row to the framing note. v5 unchanged: "Remind Leo to order from his bookmark." | 7, 0 stops | measured 2.424 s; 29.690 to 32.114; gate 0.33 s. Pass |
| m8 | The office beat is 9.69 s of one room shot at scale 1, the longest shot in the film, with pauses of up to a second. The line should stay whole. A cut inside the shot would land the question | One cut within the take to scale 2 (16:9 and 1:1) and 1.6875 (9:16), centred on Darren, on the beat that falls in the pause before "Shall I?" (56.031 s by the script's speech blocks; confirm by ear with the caption times). A cut between whole scales, with no push-in (M1). D2 is unchanged and uncut | 17, cast line | cached clip 9.528 s; clear before the cut 0.63 s, unchanged |
| m9 | v4c, "Put it on a trusted site.", is true but flat. The attacker's verb says something has been hidden there. Optional | "Plant it on a trusted site." Caption "Plant it on a\ntrusted site." (13, 13). Reserve unchanged | 6, 0 stops | rate 3.42 s (stops 2.97 s); 25.477 to 28.897; gate 0.59 s. Pass |
| m10 | Stage A of `t06` keeps the first body line, which ends in a colon: "To continue to the order portal, confirm you are human:". A colon above an empty card looks cut off, the fault the script set out to avoid | Check stage A on a frame. If it reads as broken, clip the card one line lower so the frame ends inside the card's padding, or let step 1 fade in during the last second of beat 3. v20 unchanged: "A fake 'prove you're human' check has you run an attacker's program." | 12, 0 stops | rate 6.84 s (stops 5.94 s); 10.311 to 17.151; gate 0.54 s. Pass |

Noted, no change asked: the builder preview prints the option's description ("A smooth, routine-looking accessibility check") as the page body in beat 5a. It is what the game shows and it reads as harmless.

## Owner questions: recommendations

| # | Question | Recommendation |
|---|---|---|
| 1 | Withdraw the shipped finals when the new ones land? | Yes. The shipped cut never says what the page does. |
| 2 | Show the three steps on the fake page? | Yes. They are the tell the lesson names, the pattern is widely published, and no command is shown. Without them v24 and v26 have nothing to point at. |
| 3 | Downloads as footage, or chips on the close card? | Footage, with the M1 split (5, 5, 7 beats). It departs from S5 option B as written (one beat a shot, only where takes exist), and the reason is T9: the title promises downloads. Keep the chip row as the fallback if `t08` fails its frame checks. |
| 4 | Re-voice v4b as "Put it on a trusted site."? | Yes. 3.37 words a second is over the limit, and the old line's "staff already trust" is carried by the chip. Consider "Plant" (m9) while it is being voiced. |
| 5 | Accept 74.1 s with Darren's question whole? | Yes. The pause before "Shall I?" is the best moment in the film. Add the cut in m8 so the shot is not static for 9.7 s. |
| 6 | "Trap" on the red card, or "You build the fake"? | Trap. |
| new | Masks or a re-record for "Send as Red-team analyst" in the narrow cuts (m7)? | Rename and re-record if text change 4 can land before capture. |

## CA fun and USP rubric

The rubric is written for a played episode. A script can be scored only on what the trailer shows and promises, so two heuristics are marked not observed and the total is out of 33.

| Heuristic | Score | Evidence |
|---|---|---|
| F1 Early hook | 2 | Darren's line at 0.0 s is on topic and odd enough to hold. Nothing is at stake until v20 at 10.3 s |
| F2 Challenge | not observed | A script shows no play. Beat 9 (the honest tick box) is the one hard item on screen |
| F3 Agency | 2 | Beat 5b shows three places to put the check and two levels of pressure, with the pick made on screen. No consequence of the pick is shown: the result line is outside every window |
| F4 Living world | 2 | Darren has two voiced lines that bookend the film, and asks instead of blundering. He is never named |
| F5 Pace | 2 | 74.1 s, in range. 22.4 s of cards, and one 9.7 s shot with no movement (m8) |
| F6 Play again, tell someone | not observed | |
| O1 Attacker's method shown | 3 | Three steps done and said in the imperative: build the check (v4), put it on a trusted site (v4c), remind Leo (v5) |
| O2 Attacker's reasoning | 2 | Why it works is on chips (`THE SUPPLIER'S OWN SITE`, `NO LINK NEEDED`) and in v4c. Why Leo, and why now, are not in the cut |
| O3 Turned into defence | 3 | A cue and an action: "Told to press keys or paste? Close it. Report it.", with the contrast "A real check stays on the page." |
| O4 Tone | 3 | No threat and no fool. Darren stops and asks. The alarm page in beat 12 is mid-run, and M1 keeps it from being the last game picture |
| A1 Correct | 3 | Every spoken line checked against its source (table above). One chip is looser than the episode (m1) |
| A2 Safe takeaway | 3 | No command on screen at any point; the keys are the published pattern. The real check is shown, so the advice is not "distrust every check" |
| P1 Practice or outcome | 2 | The habit turns up again at a colleague's desk and the narrator answers him. What happens after the answer is not shown |

Total 27 of 33 on the eleven heuristics scored. No score of 0. Accuracy at 3 on both items.

### Usefulness rows

| Heuristic | Useful on a trailer script? | Note |
|---|---|---|
| F1 | yes | Maps straight onto the hook and T6 |
| F2 | no | Needs a player; S6 does the script-level job |
| F3 | partly | Caught that the pick in 5b has no visible consequence |
| F4 | partly | Raised the unnamed Darren and the unseen Leo |
| F5 | partly | Read as card time and static time, not minutes |
| F6 | no | Needs a viewer's own words |
| O1 | yes | The check that the attacker half is done and not described |
| O2 | yes | Showed the "why" sits on chips only |
| O3 | yes | Same test as T2 |
| O4 | yes | Drove the advice not to end on the alarm page |
| A1 | yes | Same work as T11; found m1 |
| A2 | yes | Settles owner question 2 |
| P1 | partly | A trailer can show the habit recur, not the learner applying it |

## Not checked

- No audio was heard: D1, D2 and the three cached narrator clips were not played, so the D2 caption times and the pause before "Shall I?" rest on the script's speech blocks.
- Frames: three only, from the 25 Nov takes (`t02` at 43.0 s, `t02b` at 42.6 s, `t03` at 12.0 s). `t03b`, `t03` at the host pick, and the 9:16 and 1:1 windows were not looked at. The five new takes do not exist yet.
- The scenario files were read at the cited lines and around the composer, builder and Darren's triggers, not end to end. Line numbers are as at the worktree head; the script cites 284e2624e.
- `CaClose` fields (`alsoInside`, `stages.split`), the edit list and the lint were not opened.
- Whether a chapter card can suppress its burned caption (m4) and whether one take can be cut at two scales in the edit list (m8) were not checked against the Remotion components.
- Music, loudness, the `.srt` and the hacktivity-videos export were out of scope.
- No SecGen file or exploit guide was opened.
