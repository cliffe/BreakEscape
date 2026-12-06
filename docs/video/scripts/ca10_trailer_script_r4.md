# ca10 trailer script, round 4 (Fake downloads and checks)

Status: script round 4, 27 Nov 2026. Review round R2 (sell/truth and timing/silent viewing) is applied on top of R1; the dispositions for both rounds are at the end. Not voiced, not captured, not rendered. Written to `docs/video/recipes/ca-trailer-rules.md`. Length **74.570 s** (177 beats of 0.4213 s).

**This replaces a shipped trailer.** The v1.1 finals exported on 25 Nov (hacktivity-videos 912214c, a local commit) came from `ca10_trailer_script.md` and `tools/video/edits/ca10_trailer_r1.json`. The old finals stay until the owner withdraws them (question 1).

Scenario files: `scenarios/ca10_downloads_and_fake_checks/scenario.json.erb` ("att"), `scenarios/ca10_downloads_and_fake_checks_defend/scenario.json.erb` ("def"), and each folder's `ink/niamh_doherty.ink`. Line numbers were read on 27 Nov at 284e2624e and not re-read for this round.

The learner plays the attacker and then the defender. Nothing in the cut frames the first half as an audit, a red team or an authorised test.

## The thread, in one sentence

A fake "prove you're human" page gets you to press three keys that run the attacker's program, and a real check never leaves the page.

## What changes from the shipped cut, and why

| Shipped cut | This script | Why (rule) |
|---|---|---|
| Hook "Phones haven't stopped today." | Darren: "Supplier portal's asking me to prove I'm human now." | T6: the hook was not about the topic |
| Topic "Some web pages are traps that look ordinary." over a list | "A fake 'prove you're human' check has you run an attacker's program." over the page itself | T1 (the paste trick was never said) |
| The fake page was never opened | The page is opened in the second half; its three steps appear as the narrator names them | S7, T1, T9 |
| "Seven pages, one morning." / "Real, or rigged?" | Cut. The honest tick box is shown and named as the real check | T8, T2 |
| Research shot, Niamh's "take the other seat", the Look up panel | Cut | T3, T8 |
| Ends on Darren's first line | Ends on Darren's question ("Shall I?"), answered by the narrator | T7 |
| No lesson | "Told to press keys or paste? Close it. Report it." | T2 |
| No download on screen | Three download and alert shots under the "The only..." line, the `.pdf.exe` bar longest | T9 |
| Close: "Play the attack, learn to stop it, on Hacktivity.co.uk." | "The only..." line, "Also inside" chips, then "Learn on Hacktivity.co.uk." | S4, S5, W3 |
| v4b "Put it on a site staff already trust." (8 words in 2.376 s, 3.37 words a second) | Re-voiced as "Plant it on a trusted site." | M3: over the 3.0 words a second limit |
| Captions up to 30 characters | 28 or under on every line | M5 |
| Seat labels `ATTACKER` / `AT YOUR DESK` | `ATTACKER` / `DEFENDER` | owner direction: attacker and defender |

Kept from the shipped voicing: v1 (shared), v4, v5. Kept takes: `t03`/`t03b` (builder) and `t02`/`t02b` (send).

Music: as `ca10_trailer_r1.json`. PeaceFolk "Quiet Reflection", start 72.891 s, gain -5 dB, fade out 2.5 s, duck -10 dB under VO. `music.length` and `length` become 74.570; the track is used to 147.46 s of 168.56 s. Beat period 0.4213 s, offset 0 (M10).

## Beat table

Every time is n x 0.4213 s rounded to three decimals; the "Beat" column gives n at each end so the edit can recompute. The totals and gates in this script were recomputed by script from the beat counts.

| # | Beats | Beat n | Time (s) | Dur (s) | Shot | On screen | How it serves the thread | Narrator | Game voice |
|---|---|---|---|---|---|---|---|---|---|
| 1 | 10 | 0–10 | 0.000–4.213 | 4.213 | hook | New take `t07d_darren_shall_i`: Darren at his workstation. Game bar masked, speech bubble hidden, two burned caption cues | the page turns up in an ordinary morning | none | Darren (D1): "Supplier portal's asking me to prove I'm human now." |
| 2 | 14 | 10–24 | 4.213–10.111 | 5.898 | open | `ca-open`: Fake downloads and checks / Quayholt Insurance | title | **v1** | none |
| 3 | 18 | 24–42 | 10.111–17.695 | 7.583 | topic | New take `t06_fake_check_page`, stage A: the page from the bookmark with its address bar, padlock, the heading "Verify you are human" and the first body line. The three numbered steps are hidden. Chip `A PAGE AT WORK` | names the threat over the page itself | **v20** | none |
| 4 | 8 | 42–50 | 17.695–21.065 | 3.370 | red_card | Chapter card, attack colour, title only: "You build the trap" | seat change | **v21** | none |
| 5a | 10 | 50–60 | 21.065–25.278 | 4.213 | build_page | `t03_fake_check_builder` 10.2–14.413, window on the preview at scale 3: address bar `orders.fernside.example`, padlock, "Verify you are human", the button "What did this page copy?". Chip `BUILD THE PAGE` | the learner makes the page from beat 3 | **v4** (voiced) | none |
| 5b | 10 | 60–70 | 25.278–29.491 | 4.213 | build_host | `t03_fake_check_builder` 5.4–9.613, window on the options: "Where does the check sit?" with "The real Fernside order page (orders.fernside.example), after someone has broken into it" picked at 0.77 s into the shot. Chip `THE SUPPLIER'S OWN SITE` | why staff will trust it | **v4c** | none |
| 6 | 7 | 70–77 | 29.491–32.440 | 2.949 | send | `t02_attack_run`, Send minus 2.949 s to Send: the Ask line "Place the order through the Fernside portal you've got bookmarked, as you always do." and the Send button, highlighted on the last frame. Chip `TO LEO: NO LINK NEEDED` | no link is needed: he goes there himself | **v5** (voiced) | none |
| 7 | 8 | 77–85 | 32.440–35.810 | 3.370 | blue_card | Chapter card, defend colour, title only: "Now it's on your screen" | seat change; the trap follows the learner across | **v23** | none |
| 8 | 17 | 85–102 | 35.810–42.973 | 7.162 | fake_page | `t06_fake_check_page`, continuous across its `stage-b` mark, same crop as beat 3: the page as in beat 3, then "1. Press Windows + R. 2. Press Ctrl + V. 3. Press Enter." appears about 3.79 s in, as the narrator reaches "These three keys". Verdict buttons hidden. Chip `THE FAKE CHECK` for the whole shot | the trick, in full | **v24** | none |
| 9 | 11 | 102–113 | 42.973–47.607 | 4.634 | real_check | New take `t05c_real_check`: the genuine page, one tick box, "I am not a robot". List, tally and verdict buttons hidden in the take. Chip `THE REAL CHECK` | the contrast that makes the fake spottable | **v25** | none |
| 10a | 20 | 113–133 | 47.607–56.033 | 8.426 | office | `t07d_darren_shall_i`: Darren's second line up to the pause before "Shall I?", room shot. Chip `SAME PAGE, NEXT DESK` | the same page on a colleague's screen | none | Darren (D2): "It says press Windows and R, then paste and press Enter. It's off my bookmarks." |
| 10b | 3 | 133–136 | 56.033–57.297 | 1.264 | office_close | The same take, continuous in take time, cut to the next whole scale up, centred on Darren. Same chip | his question, on him | none | Darren (D2, same clip): "Shall I?" |
| 11 | 15 | 136–151 | 57.297–63.616 | 6.319 | lesson | Chapter card, defend colour: title "Told to press keys or paste?", then the body "Close it. Report it." when the narrator reaches it. No burned caption | the answer to Darren | **v26** (the lesson) | none |
| 12a | 5 | 151–156 | 63.616–65.723 | 2.107 | also_update | New take `t08_downloads`: the fake update page, framed on its heading. Chip `ALSO: FAKE UPDATE PAGES` | breadth | **v28** | none |
| 12b | 5 | 156–161 | 65.723–67.829 | 2.107 | also_alarm | `t08`: the full-screen alarm, framed on its heading. Chip `ALSO: FAKE ALARM SCREENS` | breadth | v28 continues | none |
| 12c | 7 | 161–168 | 67.829–70.778 | 2.949 | also_download | `t08`: the download bar, "Fernside_pricelist.pdf.exe has finished downloading. Open file?", framed so the file name is the largest text. Chip `ALSO: FILES NAMED .PDF.EXE` | the downloads of the title | v28 ends | none |
| 13 | 9 | 168–177 | 70.778–74.570 | 3.792 | close | `ca-close`: Fake downloads and checks, plate "Learn on Hacktivity.co.uk", tagline | CTA | **v29** | none |

Total 177 beats, 74.570 s (limit 70 to 75). Hook 4.213 s (limit 5.0). The cuts are final beat-grid times, so the edit stage only snaps them to frames.

Length note: one beat longer than round 3. It goes to the close (8 beats to 9), so the plate can be up when v29 starts and still hold for 2.89 s. The 8-beat alternative is in "The close card" below.

Beat 12 keeps its order and its 17 beats, now split 5, 5, 7: the download is the last game picture, has the most to read and carries v28's closing words.

Beat 10 is one take played in real time. The only change at 56.033 s is the scale. That beat falls inside the 0.59 s pause before "Shall I?" (55.770–56.364 s by the speech blocks), so the cut does not touch a word. D2 is not trimmed or sped up.

T4 pair: the first-half trick is the fake "Verify you are human" page the learner builds on the supplier's real site (beats 5a and 5b). The defend half opens on that page (beat 8).

T9, this episode's own image: the fake human check, built in beat 5 and opened with its steps in beat 8. The builder is that image, so its 8.4 s stands; the shared email client gets 2.9 s and there is no research shot. The title's "downloads" are on screen in beat 12.

S6, the hard item: beat 9 is the honest tick box. It sits on the same supplier site as the fake, with the same padlock, and a viewer who has just been warned off "prove you're human" pages could well close it. No buttons are in frame; the narrator says what makes it real.

S1: no shot over 4 s is without a voice.

### Beat 12 fallback: the chip row on the close card

If the owner declines the footage (question 3), or `t08` fails its frame checks, beats 12 and 13 become one `ca-close` shot of 26 beats, 63.616–74.570 (10.954 s). Its fields and timings are in "The close card". Two VO starts move (v28 to 64.616, v29 to 71.400); no cut before 63.616 s and no wording changes.

## VO table

Voice: Sulafat, ca15 style. Rate read = words x 0.57 s. Stops read = words x 0.495 s + 0.3 s for each internal stop. The longer governs; a measured clip uses its measured length. Lines start 0.2 s after their cut, except v29, which starts 0.9 s into the close as the plate arrives. Gate = cut minus line end; pass at 0.3 s or more. "Largest" is the longest clip the slot can take with 0.3 s clear.

| id | Text | Words | Stops | Rate read (s) | Stops read (s) | Governs | Shot, start (s) | End (s) | Cut (s) | Gate (s) | Largest (s) | State |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| v1 | Hacktivity Cyber Aware: Security awareness training you can play. | 9 | 1 | 5.112 measured | n/a | measured | open, 4.413 | 9.525 | 10.111 | 0.586 | 5.398 | voiced, W4 (`~/video-takes-local/ca16/vo/Sulafat_v2/trim/v1.mp3`) |
| v20 | A fake 'prove you're human' check has you run an attacker's program. | 12 | 0 | 6.84 | 5.94 | rate | topic, 10.311 | 17.151 | 17.695 | 0.543 | 7.083 | to voice; reserve |
| v21 | First, you build the trap. | 5 | 1 | 2.85 | 2.775 | rate | red_card, 17.895 | 20.745 | 21.065 | 0.320 | 2.870 | to voice; reserve |
| v4 | Build a fake 'verify you are human' check. | 8 | 0 | 3.408 measured | n/a | measured | build_page, 21.265 | 24.673 | 25.278 | 0.605 | 3.713 | voiced (`~/video-takes-local/ca10/vo/Sulafat_v2/trim/v4.mp3`) |
| v4c | Plant it on a trusted site. | 6 | 0 | 3.42 | 2.97 | rate | build_host, 25.478 | 28.898 | 29.491 | 0.593 | 3.713 | to voice; reserve. Replaces the shipped v4b |
| v5 | Remind Leo to order from his bookmark. | 7 | 0 | 2.424 measured | n/a | measured | send, 29.691 | 32.115 | 32.440 | 0.325 | 2.449 | voiced (`.../ca10/vo/Sulafat_v2/trim/v5.mp3`) |
| v23 | Now it's on your screen. | 5 | 0 | 2.85 | 2.475 | rate | blue_card, 32.640 | 35.490 | 35.810 | 0.320 | 2.870 | to voice; reserve |
| v24 | The page copied a hidden command. These three keys run it. | 11 | 1 | 6.27 | 5.745 | rate | fake_page, 36.011 | 42.281 | 42.973 | 0.692 | 6.662 | to voice; reserve |
| v25 | A real check stays on the page. | 7 | 0 | 3.99 | 3.465 | rate | real_check, 43.173 | 47.163 | 47.607 | 0.444 | 4.134 | to voice; reserve |
| v26 | Told to press keys or paste? Close it. Report it. | 10 | 2 | 5.70 | 5.55 | rate | lesson, 57.497 | 63.197 | 63.616 | 0.419 | 5.819 | to voice; reserve; `onCard: "hide"` |
| v28 | The only security awareness training where you play the attacker first. | 11 | 0 | 6.27 | 5.445 | rate | also_update, 63.816 | 70.086 | 70.778 | 0.692 | 6.662 (fallback 6.283) | to voice, once for the batch |
| v29 | Learn on Hacktivity.co.uk. | 3 | 0 | 1.71 | 1.485 | 2.40 planning figure | close, 71.678 | 74.078 | 74.570 | 0.492 | 2.592 | to voice, once for the batch; `onCard: "hide"` |

To voice for this episode, seven lines: v20, v21, v4c, v23, v24, v25, v26. To voice once for the batch, two lines: v28 and v29. Reused clips: v1, v4, v5.

v29's 2.40 s is carried from the batch (the rate read is 1.71 s; the URL is slow to say).

Words a second on the cached clips (limit 3.0): v1 1.76, v4 2.35, v5 2.89. The shipped v4b (3.37) is over the limit and is not used.

Reserve lines (swap, never trim):

| id | Reserve wording | Words | Stops | Governing read (s) | Gate with reserve (s) | Caption or card |
|---|---|---|---|---|---|---|
| v20 | A fake 'prove you're human' check runs an attacker's program. | 10 | 0 | 5.70 | 1.683 | "A fake 'prove you're human'\ncheck runs an\nattacker's program." (27, 13, 19) |
| v21 | You build the trap. | 4 | 0 | 2.28 | 0.890 | "You build the trap." (19) |
| v4c | Put it somewhere trusted. | 4 | 0 | 2.28 | 1.733 | "Put it somewhere trusted." (25) |
| v23 | Now it's yours. | 3 | 0 | 1.71 | 1.460 | "Now it's yours." (15); card title "Now it's yours" (14) |
| v24 | It copied a command. Three keys run it. | 8 | 1 | 4.56 | 2.402 | "It copied a command.\nThree keys run it." (20, 18) |
| v25 | A real check stays put. | 5 | 0 | 2.85 | 1.584 | "A real check stays put." (23) |
| v26 | Told to press keys? Close it. Report it. | 8 | 2 | 4.56 (both reads) | 1.559 | card title "Told to press keys?" (19); body unchanged |

Cast lines (no narrator over either). Both are cached; neither needs voicing.

| Shot | Clip | Measured | In the shot | Clear before the cut |
|---|---|---|---|---|
| hook | D1, `tts_cache/ca10_downloads_and_fake_checks/72cfd0eeedc7039686d143dbf282bf5b.mp3`, 9 words | clip 4.104 s; speech 0.358–3.579, one 0.08 s dip at 2.04–2.12 | in-point = first speech minus 0.3 s (clip 0.05); speech ends about 3.53 s into the shot | 0.68 s |
| office | D2, `.../dd36fb9cb3c2b03764f0dc6dd2178c38.mp3`, 17 words | clip 9.528 s; speech blocks 0.332–1.075, 1.326–3.700, 4.337–6.014, 7.007–8.193, 8.787–9.089; gaps 0.25, 0.64, 0.99, 0.59 | in-point = first speech minus 0.3 s (clip 0.03); speech ends 9.059 s into the 9.690 s of beats 10a and 10b | 0.631 s |

Attacker-side lines in the first half (S2 needs two): v21, v4, v4c and v5; v4, v4c and v5 are imperatives.

Sources (T11):

- v20: att `:270` (heading "Verify you are human"); att `:271`, "A hidden command that would run a program on your computer"; "attackers got into their site" (att `:285`).
- v21, v4, v4c: the builder; the host option "The real Fernside order page (orders.fernside.example), after someone has broken into it" (att `:885`); "the site {firstName} already trusts and has bookmarked" (att `:941`). "Plant" is the attacker's verb for putting the check on a site that was broken into; the episode says the same thing in the option text.
- v5: the learner's email ask, "Place the order through the Fernside portal you've got bookmarked, as you always do." (att `:736`).
- v23: the defend half opens the same page the learner built (def `:199`–`:203`).
- v24: att `:265` (the three steps), att `:271`; def `ink/niamh_doherty.ink:28`, "Three key presses, and a hidden program runs with nothing showing on screen. The page had already copied the command for you."
- v25: att `:246`, "A real 'prove you are human' check keeps you on the page, ticking a box or picking pictures."; def `:253`–`:254`.
- v26: att `:246`, "The moment a page tells you to press keys, paste or run something on your computer, close it and report it, however familiar the site looks."
- Hook and office: att `:1363`, `:1370`.

## Burned captions

Each line is at most 28 characters in every aspect. Narrator captions go in `vo[].caption`; cast captions in `lines[].text` with `"caption_breaks": true` and no `speaker`. Every count below was made by script on the exact strings, not left to the lint.

- hook (D1), two cues: 0.30–2.07 s "Supplier portal's asking me" (27); 2.07 s to the cut "to prove I'm human now." (23). The break is D1's one internal dip
- v1: "Hacktivity Cyber Aware:\nSecurity awareness training\nyou can play." (23, 27, 13), as the shared clip
- v20: "A fake 'prove you're human'\ncheck has you run\nan attacker's program." (27, 17, 22)
- v21: "First, you build the trap." (26)
- v4: "Build a fake\n'verify you are human'\ncheck." (12, 22, 6)
- v4c: "Plant it on a\ntrusted site." (13, 13)
- v5: "Remind Leo to order\nfrom his bookmark." (19, 18)
- v23: "Now it's on your screen." (24)
- v24: "The page copied\na hidden command.\nThese three keys run it." (15, 17, 24)
- v25: "A real check stays\non the page." (18, 12)
- office (D2), three cues, times in the shot from the start of beat 10a (global in brackets):
  - 0.30–6.97 s (47.907–54.577): "It says press Windows and R,\nthen paste and press Enter." (28, 27)
  - 6.97–8.75 s (54.577–56.357): "It's off my bookmarks." (22)
  - 8.75 s to the cut (56.357–57.297): "Shall I?" (8)
  
  The two boundaries are the 0.99 s and 0.59 s gaps, which are full-stop pauses on any reading of the speech blocks. The first cue holds two lines because the clip has no word timings and the break between its two phrases is not settled (2.42 s or 4.31 s). The editor may split it into one cue per phrase by ear at the edit; the three cues above need no listen. The "Shall I?" cue runs across the scale cut at 56.033 s plus 0.324 s, so the caption changes after the picture does
- v26: no burned caption (`onCard: "hide"`): the lesson card prints the words. `.srt` text "Told to press keys or paste?\nClose it. Report it." (28, 20)
- v28: "The only security awareness\ntraining where you play\nthe attacker first." (27, 23, 19). In the fallback close it is `onCard: "hide"` and the card prints it
- v29: "Learn on Hacktivity.co.uk." (26). `onCard: "hide"`; the plate shows it; keep the `.srt` cue

`.srt`: one cue per voiced line (12) and five cast cues (two for the hook, three for the office beat).

## Cards and chips

| Shot | Style | Text (characters) |
|---|---|---|
| open | `ca-open` | Fake downloads and checks / Quayholt Insurance |
| red_card | `ca` chapter, attack | Title "You build the trap" (18). No body |
| blue_card | `ca` chapter, defend | Title "Now it's on your screen" (23). No body |
| lesson | `ca` chapter, defend, `"reveal": { "at": [3.792] }` | Title "Told to press keys or paste?" (28), up from the cut. Body "Close it. Report it." (20), revealed as the narrator reaches it: planned at 3.792 s (61.089 s), set from the voiced clip, and no later than 4.319 s so it has 2.0 s on screen |
| close | `ca-close` | See "The close card" |

Corner chips: `A PAGE AT WORK` (14), `BUILD THE PAGE` (14), `THE SUPPLIER'S OWN SITE` (23), `TO LEO: NO LINK NEEDED` (22), `THE FAKE CHECK` (14), `THE REAL CHECK` (14), `SAME PAGE, NEXT DESK` (20).

`THE FAKE CHECK`, not `THE FAKE`: the site in frame is the supplier's real one (att `:285`), and the check is what is fake. `TO LEO: NO LINK NEEDED` names the person v5 mentions, because the To line is out of the 16:9 and 1:1 windows.

"Also inside" chips on the beat 12 shots: `ALSO: FAKE UPDATE PAGES` (23), `ALSO: FAKE ALARM SCREENS` (24), `ALSO: FILES NAMED .PDF.EXE` (26). They are edit-list text, never burned into the take, and no VO refers to them.

"Also inside" sources: fake update pages, def `:123` (`fake_update_prompt`) and the page `e10_fake_update` at def `:259` (10:05); fake alarm screens, att `:225` ("A full-screen alarm with a phone number to call") and the page at def `:314`–`:320` (11:02); files named .pdf.exe, def `:388` ("Fernside_pricelist.pdf.exe has finished downloading. Open file?", 14:22). A fourth topic, browser extensions (att `:226`), is held back to keep the row at three.

Seat labels: left `ATTACKER`, right `DEFENDER`.

## The close card

Rule M13: explicit `ca.timing` on both versions, the logo wordmark, and the 1:1 `mark_y`. Both versions share these fields:

```json
"ca": {
  "name": "Fake downloads and checks",
  "cta": "Learn on Hacktivity.co.uk",
  "tagline": "Play the attack · Learn to stop it",
  "wordmark": ["HACKTIVITY", "CYBER AWARE"],
  "layout": { "1:1": { "mark_y": 0.14 } }
}
```

Text on the card: name "Fake downloads and checks" (25); plate "Learn on Hacktivity.co.uk" (25); tagline, one line per clause, "Play the attack" (15) / "Learn to stop it" (16). The tagline is the component's default wording, set here on purpose: it says attacker and then defender.

**Primary close** (beat 13, 9 beats, 70.778–74.570, 3.792 s), added to the shared fields:

```json
"timing": { "slide_end": 0.4, "shrink_end": 0.9, "text": 0.9, "url": 0.9, "tag": 1.0 }
```

- 0.0–0.9 s: the halves slide in, meet and shrink. 0.9 s: wordmark, name and the plate. 1.0 s: the tagline. The plate holds 2.89 s.
- v29 starts at 0.9 s (71.678 s), as the plate arrives, with `onCard: "hide"` on that cue alone. `shot.ca.vo_caption` is not set.
- No `only`, `alsoInside` or `stages`: the fixed line is v28's caption over the beat 12 footage and the chips are on that footage.
- Eight-beat alternative, if the film must stay at 74.149 s: the close is 70.778–74.149 (3.370 s) and v29 has to start by 0.67 s to clear its gate, 0.23 s before the plate. Not chosen: M13 wants the words up when the voice starts.

**Fallback close** (beats 12 and 13 as one shot, 26 beats, 63.616–74.570, 10.954 s), added to the shared fields:

```json
"only": ["The only security awareness", "training where you play", "the attacker first."],
"alsoInside": ["Fake update pages", "Fake alarm screens", "Files named .pdf.exe"],
"stages": { "split": 7.583 },
"timing": { "slide_end": 0.4, "shrink_end": 0.9, "text": 0.9, "url": 1.0, "tag": 1.0 }
```

- 0.0–0.9 s: the halves. 1.0–7.583 s, stage 1: the three `only` lines (27, 23, 19), "Also inside:" (12) and the chips (17, 18, 20), stacked one to a line in 9:16 and 1:1. From 7.583 s (71.200 s, beat 169), stage 2: the plate and the tagline, for 3.370 s.
- v28 starts at 1.0 s (64.616 s), as its words appear, and ends 70.886 s: 0.313 s before the split. It carries `onCard: "hide"`, so no caption sits at the foot and the 1:1 chip stack has the room the caption would have taken. Largest v28 clip here: 6.283 s.
- v29 starts 0.2 s after the split (71.400 s), with the plate already up, and ends 73.800 s; gate 0.770 s. `onCard: "hide"`.
- With no `timing`, the default puts the tag after the split and stage 1 never draws.

Lint: two probe edits built from CA0's one-shot template, one per version, were run through `tools/video/remotion/scripts/lint-edit.mjs` on 27 Nov. Each returned the template's two expected errors (no `ca_open`; a seam on the first shot) and nothing against `timing`, `stages`, `only`, `alsoInside`, `tagline` or the VO cues. Probes: `/tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/ad8eaaeb-1d0e-460b-9802-75c392a3c39c/scratchpad/caclose/probe_ca10_primary.json` and `/tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/ad8eaaeb-1d0e-460b-9802-75c392a3c39c/scratchpad/caclose/probe_ca10_fallback.json`. No still was rendered for this script: M13's one still per aspect at each stage is due at the edit, above all the 1:1 stage 1 of the fallback.

## Framing per aspect

Fields as the shipped edit list: `framing: { "16:9": { cx, cy, zoom }, ... }`. Source windows, in take pixels (1920 x 1080):

| Aspect | Zoom | Scale | Window |
|---|---|---|---|
| 16:9 | 1, 2, 3 | 1, 2, 3 | 1920 x 1080, 960 x 540, 640 x 360 |
| 1:1 | 1, 2 | 1, 2 | 1080 x 1080, 540 x 540 |
| 9:16 (M14) | 0.5625, 1.125, 1.6875 | 1, 2, 3 | 1080 px wide, 540 x 960, 360 x 640 |

Every scale is a whole number. In 9:16 at 1.125 the window is 540 x 960 of a 1080-row take, so 120 rows are outside it; what is still in frame and must not be seen is hidden in the take or covered with `shot.masks`. Rectangles marked "from the mark" are centred on the box the take script writes with its mark, then clamped to the frame; the takes do not exist yet.

| Shot | 16:9 | 9:16 | 1:1 | Note |
|---|---|---|---|---|
| hook, office (10a) | 1, whole frame | 1.125, 540 x 960 centred on Darren's x from the `frame:` mark, y clamped to keep his head and desk | 1, 1080 x 1080 centred on Darren's x | game bar masked where it is in the window (M11) |
| office_close (10b) | 2, 960 x 540 centred on Darren | 1.6875, 360 x 640 centred on Darren | 2, 540 x 540 centred on Darren | one cut between whole scales, no push-in (M1). Check the chip and the caption do not cover his face |
| topic, fake_page | 2, 960 x 540 from the `stage-a` card box | 1.125 (`t06b`), 540 x 960 from the card box | 2 (`t06b`), 540 x 540 from the card box | one crop for both beats, so the viewer knows it is the same page |
| build_page | **3**, x 372–1012, y 200–560 (cx 0.360417, cy 0.351852); mask x 960–1012, y 200–560 | 1.125 (`t03b`), x 683–1223, y 60–1020 (cx 0.496354, cy 0.5); mask x 700–1223, y 220–256 | 2 (`t03b`), x 683–1223, y 256–796 (cx 0.496354, cy 0.487037) | see below |
| build_host | 2, x 760–1720, y 440–980 (cx 0.645833, cy 0.657407) | as build_page 9:16, same mask | 2 (`t03b`), x 683–1223, y 440–980 (cx 0.496354, cy 0.657407) | 16:9: the picked row is in frame throughout and scrolls up about 24 px by the end. 9:16: check the picked row is in frame at 6.2 s |
| send | 2, x 480–1440, y 456–996 (cx 0.5, cy 0.672222) | 1.125 (`t02b`), x 683–1223, y 0–960 (cx 0.496354, cy 0.444444); three masks | **2** (`t02b`), x 690–1230, y 540–1080 (cx 0.5, cy 0.75); one mask over x 690–1230, y 540–600 | see below |
| real_check | 2, 960 x 540 from the card box | 1.125 (`t05d`), 540 x 960 from the card box | 2 (`t05d`), 540 x 540 from the card box | address bar, padlock, heading and tick box |
| also_update, also_alarm | 2, 960 x 540 placed so the heading ("Update required", "Your computer has been locked") is in the upper half | 1.125 (`t08b`), 540 x 960 from the card box | 2 (`t08b`), 540 x 540 on the heading | if the alarm fills the panel, use 1 in 16:9 and 1:1 |
| also_download | 2, 960 x 540 centred on the download bar | 1.125 (`t08b`), 540 x 960 with the bar in the middle third | 2 (`t08b`), 540 x 540 centred on the file name | the file name is the largest text in frame; if the bar is under 640 px wide in `t08`, use 3 in 16:9 |

**The `build_page` window in 16:9.** Read from a `t03` frame at 12.0 s: the map labels "SEE" and "LOCK" sit at x 323–372, the panel edge at x 372, the preview at x 403–944, a divider near x 960 and the right column's text from about x 992. Round 3's window (x 192–1152) showed 180 px of game world and cut the right column mid-line. Two fixes were on offer. Scale 2 from x 372 to 1332 removes the world but leaves 370 px of the right column, every line of it cut off at the edge, beside the page the shot is about. Scale 3 from x 354 keeps 18 px of the map labels, by that review's own coordinates. This script uses scale 3 moved 18 px right, **x 372–1012, y 200–560**: no game world, the tab row (y 168–197) out, and the preview's own text (address bar, padlock, heading, body line, button) whole at three times size, which also matches the size of the real page in beats 3 and 8. The cost is the last 52 px, where the divider and the first letter or two of each right-column line would show; one mask in the panel's background colour covers x 960–1012 for the full window height. Check on a frame that the mask edge reads as the panel's edge.

**Narrow builder windows (`t03b`).** The panel is x 683–1238 and its title wraps to two lines with the close box under it (y 118–200), then the tab row (y 224–252). The 9:16 window starts at y 60, not y 0, so the 78 px dead band above the panel is not shown. The mask covers the whole tab row, which hides "Pretext" and "3 Score".

**The `send` window.** In the composer (`t02`, frame at 43.0 s) the line "Send as Red-team analyst <analyst@quayholt.example>" is at y 107, the To line at y 148, the label "Pretext" at y 396, the cover-story drop-down at y 410–453, the Ask line at y 473 and the Send button at y 822–868. The 16:9 window is y 456–996: the Ask line and Send and nothing else, 349 px clear of the "Send as" line, with a 76 px dark band below the panel at the bottom. The To line is out of the shot, which is why the chip names Leo. The sent-result panel replaces the composer within 0.05 s of Send, outside the window; the shot ends on the `send` mark, where the button shows its hover glow (there is no pressed state, and no visible greyed state earlier in the shot).

In 9:16 (`t02b`, panel x 683–1238, y 20–920) most of the composer is in frame: the To line "Leo Brennan (Operations colleague)", the From row "Quayholt Operations <operations@quayholt.example>", the two sender chips (name and address), the cover-story box, the Ask line and the buttons. Three masks in panel colour, each checked on a frame:

1. the two "Send as" rows, about x 720–1190, y 96–142;
2. the label "Pretext", about x 720–800, y 524–546;
3. the clipped Compose button behind the panel ("pose"), which starts at x 1200: x 1195–1223, y 55–115. The red close box at x 1278–1305 is outside the window.

In 1:1 the window is the lower half of the panel at scale 2, the same scale as every other 1:1 panel shot: the Ask label (y 606), the Ask line (y 637–660) and the buttons (y 822–870). At scale 1 the line would be about 14 px tall in the output, too small on a phone. The one mask over y 540–600 covers the cover-story box (y 551–594) and the last 4 px of the "Pretext" label. The "Send as" rows and the Compose fragment are outside this window.

`pretext-set` falls 0.611 s into the `t02` window and 0.774 s into the `t02b` window.

The masks are the plan for now. Owner question 7 asks whether to rename the account and re-record instead.

## Takes

Take scripts live in `tools/video/takes/ca10/`.

### Existing, reused

| Take | Shot | Window (trimmed s) | Note |
|---|---|---|---|
| `t03_fake_check_builder` (`t03b`) | build_page | 10.2–14.413 | take is 15.04 s, `hold-end` 14.565; `step-chosen` 11.565 falls inside |
| `t03_fake_check_builder` (`t03b`) | build_host | 5.4–9.613 | `host-chosen` 6.165, `pretext-chosen` 7.854, `urgency-chosen` 9.514 (`t03b`: 6.083, and step 11.631) |
| `t02_attack_run` | send | 40.785–43.734 | out-point is the `send` mark (`pretext-set` 41.396); the sent panel lands 37 ms later, outside the window |
| `t02b_attack_run_narrow` | send, 9:16 and 1:1 | 40.429–43.378 | `send` 43.378, `pretext-set` 41.203 |

Not used: `t01_anjali_hook`, `t04_niamh_flip`, `t05_pages_list_runA`, `t05_pages_list_runB`, `t05b_pages_list_narrow`, `t07_darren_prompt`, `t07b`, `t07c`, `t09_darren_cooler`.

Needs-stand: every existing take was recorded on 25 Nov, before the stand fix of 27 Nov (282c2c08f, 3a82ae52e). `t07_darren_prompt` is a room take and is retired; the hook comes from `t07d`, recorded on the current build, and there is no fallback to the old take. `t02` and `t03` are panel shots and are not affected. ca10 hardcodes its water-cooler use points (att `:1498`–`:1508`, def `:747`–`:758`), and Anjali walks to the cooler during room takes.

### New takes

Four recordings and three narrow twins: `t07d`, `t06` + `t06b`, `t05c` + `t05d`, `t08` + `t08b`.

**`t07d_darren_shall_i`** (one room take for the hook and both office shots, so they match). Copy `t07_darren_prompt.mjs`.

- Entry state as `t07`: defend complete, `kit_defend_done` true, percent 100, `kit_quiet` true. Press Look up.
- D1 plays about 1.6 s after the press. D2 queues behind it and its audio is requested about 5.4 s after D1 starts. D2 is 9.528 s. Hold at least 17 s after the press, and until 1.0 s after D2's audio ends.
- Hide the speech bubble with the injected stylesheet (M12): the burned captions carry both lines. Hide the choice menu the same way so the room keeps running after D2. Do not click. If the menu cannot be hidden, the office out-point must be before `menu-up`.
- Marks: `d1_start`, `d2_start`, speech start and end for both from `silencedetect` on the take (the `d1_*` timers are not audio), `menu-up`, and a `frame:` mark with Darren's box on the last frame before the menu.
- Windows: hook = D1 first speech minus 0.3 s, for 4.213 s. Office = D2 first speech minus 0.3 s, for 9.690 s (beats 10a and 10b, continuous). D2's speech starts about 1 s after D1's ends, so the two windows are adjacent in take time.
- After recording, run `silencedetect` on the take and confirm the pause before "Shall I?" still spans 8.426 s into the office window. If it has moved off that beat, move the scale cut one beat; do not move the audio.
- Darren must not walk or turn between 8.0 s and 9.7 s of the office window, or the scale cut will show it.
- Watch Anjali across the 17 s. If she is walking to the cooler or standing at it in either window, check her spot against the current build, and retake if she crosses behind Darren.

**`t06_fake_check_page` and `t06b` narrow.** One continuous recording with both stages. Copy `t05_pages_list.mjs`.

- Entry state as `t05`: defend panel open, `phish_order_colleague_attempts=1`.
- Open the fake-check row, id `e10_fake_check`, at **09:12** (def `:199`–`:203`). Selector `/09:12.*From a bookmark: Fernside/`. The 09:20 row has the same subject and is the genuine page.
- Guard. Throw unless the card shows the heading "Verify you are human" and an address ending `/verify`. In stage A, throw if "Press Windows" is visible. In stage B, throw unless "Press Windows + R", "Press Ctrl + V" and "Press Enter" are all visible.
- One injected stylesheet hides the list pane, the list header count ("0 of 7 sorted"), the team tally, the verdict buttons and their hints. Use `visibility: hidden` on the list so the card does not move.
- Stage A: the body is one string (def `:203`). Keep its first line, "To continue to the order portal, confirm you are human:", and hide the three numbered steps (clip the body element to one line). Hold 9.0 s. Mark `stage-a`, card box.
- Stage B, without stopping the recording: remove only the clip. Hold 8.5 s. Mark `stage-b`, card box. Press nothing. The heading, address bar and first line must not move when the clip comes off; if they do, fix the card's height in the stylesheet for both stages.
- Windows: beat 3 = `stage-a` plus 0.5 s, for 7.583 s. Beat 8 = `stage-b` minus 3.792 s, for 7.162 s, so the steps appear 3.792 s into the shot and stay 3.370 s. This is the take playing through, not a cut, so it need not sit on the beat grid. After voicing, slide the beat 8 window so the steps land on the first word of "These three keys run it"; keep them on screen for at least 2.8 s.
- Frame check on stage A: the kept line ends in a colon above an empty card. If that reads as cut off, clip the card one line lower so the frame ends inside the card's padding. Do not show a step in beat 3.
- Never on screen: a verdict, feedback, the "what you noticed" chips, a count, the "What the pasted line did" panel, any command text.

**`t05c_real_check` and `t05d` narrow.** The same script as `t06`, pointed at the 09:20 row (`e10_genuine_captcha`, def `:232`), selector `/09:20.*From a bookmark: Fernside/`, with the guard turned round: throw if the card shows "Press Windows", "Ctrl + V" or "paste", or lacks "not a robot". Same stylesheet, so the tally and the 09:12 row are gone. Hold 7.0 s. Mark `card`, card box.

**`t08_downloads` and `t08b` narrow.** The same script and stylesheet, three rows in one take, a `card` mark and box for each:

- 10:05, `e10_fake_update` (def `:259`), the fake update page. Hold 3.5 s.
- 11:02, "A page that took the whole screen" (def `:314`–`:320`), the alarm. Its phone number is a fictional one. Hold 3.5 s.
- 14:22, "A download that started from a link" (def `:386`–`:392`), the bar that reads "Fernside_pricelist.pdf.exe has finished downloading. Open file?" **Hold 4.5 s**, and add a box mark for the bar itself.

Guard each by its heading or body text. Press nothing on any of them. Shot windows: 2.107, 2.107 and 2.949 s, each starting 0.5 s after its `card` mark; the last leaves 1.05 s of the hold spare.

## Notes for the edit

- Beats 3 and 8 are the same page and the same crop. Beat 8 starts as beat 3 looked and the steps arrive under the narrator.
- Beats 5a and 5b come from one take, out of take order: the finished preview first, the host pick second.
- Beats 10a and 10b are one window of `t07d` split at 56.033 s; the audio runs across the cut untouched. The lesson card follows "Shall I?" directly. Do not tighten D2's pauses.
- `THE FAKE CHECK` is on for the whole of beat 8, so no frame shows the steps unlabelled.
- The cut never holds the page, its steps and the covering email in one frame.
- Re-run every gate after voicing; a clip over its gate is swapped for its reserve. The thinnest gates are v21 and v23 (0.320 s) and v5 (0.325 s, a measured clip). In the fallback, v28 has 0.313 s.
- The edit lint checks `vo[].caption` at 28 characters in the current tree (`lint-edit.mjs`, the M5 block in the vo lane). Count any caption changed at the edit by hand as well.
- Never on screen: the brief panel, the scope note, the seeded "Authorised exercise" email, the account name "Red-team analyst", a verdict or feedback, a count or tally, the builder's Score rows and tab row, the sent-result panel, Darren's choice menu and speech bubble, the "What the pasted line did" panel, the debrief.

## Owner questions

1. **Withdraw the shipped finals** on the day the new ones land? Default: yes.
2. **Show the three steps** ("Press Windows + R, Ctrl + V, Enter") on the fake page? The page never shows a command. Default: yes.
3. **Downloads as footage.** Three shots (fake update 2.1 s, alarm 2.1 s, `.pdf.exe` bar 2.9 s) under the "The only..." line, from one new take. The alternative is the chip row on the close card. Default: footage.
4. **v4b.** The shipped clip runs at 3.37 words a second, over the 3.0 limit. Re-voice it as "Plant it on a trusted site."? Default: re-voice.
5. **Length.** 74.6 s with Darren's question played whole (9.5 s) and a nine-beat close. Default: accept.
6. **"Trap"** on the red card, or "You build the fake"? Default: trap.
7. **"Send as Red-team analyst" in the narrow cuts.** The 9:16 and 1:1 `send` shots paint panel-colour masks over the account name and the "Pretext" label. If episode text change 4 (rename the account) lands before capture, rename it and re-record `t02`/`t02b` in the same session as the new takes, with no masks? Default: masks now; rename and re-record if change 4 lands first.

## Episode text changes requested

No scenario or engine file is edited by this script. Until these change, each is kept out of frame, masked, or hidden in the take.

| # | File:line | Text now | Request |
|---|---|---|---|
| 1 | att `:5`, `:545`; def `:5`, `:452`; att `mission.json:3` | "You're on an authorised exercise at Quayholt Insurance... First you're on the red team" | Reword in the attacker's terms |
| 2 | att `:509`; def `:436` (`scopeNote`, printed by the runner) | "Authorised exercise at Quayholt Insurance, a fictional company. In scope: ..." | Reword; drop "authorised exercise" and "in scope" |
| 3 | att `:777`–`:783` (seeded email) | sender "Red team lead", address `lead@redteam.example`, subject "Authorised exercise: Quayholt Insurance", body "This is the authorised Quayholt Insurance exercise. In scope: this inbox and the colleague listed on it." | Rename the sender and address; reword the subject and body |
| 4 | att `:746` | account name "Red-team analyst" (shown on "Send as") | Rename. Once done, the `send` masks over it are not needed (question 7) |
| 5 | att `ink/niamh_doherty.ink:56` | Niamh: "Welcome back to the Quayholt exercise." | Voiced line; reword only with a re-voice. Not in this cut |
| 6 | att `:1475`–`:1483` (kiosk descriptions) | "the Quayholt downloads-and-fake-checks exercise" | Reword. Not in this cut |
| 7 | `public/break_escape/js/minigames/landing-page-builder/landing-page-builder-minigame.js:110` (engine, every episode with a builder) | step tab "Pretext" | "Cover story" (W5) |
| 8 | the email composer's field label (engine; file not located) and att `:548` "whatever the pretext" | "Pretext" | "Cover story" (W5) |

## R2 dispositions

Sell and truth review (`ca10_trailer_script_r3_review_R2_sell.md`, 0 Blocker, 1 Major, 10 minor):

| # | Sev | Finding | Disposition |
|---|---|---|---|
| M1 | M | Beat 12 gives the download the shortest shot | Fixed. 5, 5, 7 beats, order kept; the `.pdf.exe` bar has 2.949 s; `t08`/`t08b` hold the 14:22 row 4.5 s; the bar is framed so the file name is the largest text |
| m1 | m | Chip `THE FAKE` reads as "fake website" | Fixed. `THE FAKE CHECK` and `THE REAL CHECK` |
| m2 | m | v24 "its three steps" does not tie to the lesson's "keys" | Fixed. "The page copied a hidden command. These three keys run it."; reserve changed to match ("Three keys run it.") |
| m3 | m | v23 "browsing" drops the trap (optional) | Taken. "Now it's on your screen."; card title to match; new reserve "Now it's yours." |
| m4 | m | Lesson card: three blocks of text out of step with the voice | Fixed. Title "Told to press keys or paste?", body "Close it. Report it." revealed as the narrator reaches it, no burned caption (`onCard: "hide"`), `.srt` cue kept |
| m5 | m | Seat label `AT YOUR DESK` | Fixed. `DEFENDER` |
| m6 | m | `build_page` 16:9 shows game world and a sliced column | Fixed. Scale 3, x 372–1012, y 200–560, with an edge mask; reasoning under "Framing". The review's x 354 start was moved 18 px right because it kept part of the map labels |
| m7 | m | `send` masks are paint; "pose" fragment unmentioned; From row omitted | (a) Masks kept for now; the rename and re-record is owner question 7. (b) Third mask added in 9:16; the fragment is outside the 1:1 window. (c) From row and sender chips added to the framing note |
| m8 | m | The office beat is 9.69 s of one shot | Fixed. One cut to the next whole scale at 56.033 s, in the pause before "Shall I?"; D2 untouched |
| m9 | m | v4c is flat (optional) | Taken. "Plant it on a trusted site." is the re-voice |
| m10 | m | Stage A's colon line may look cut off | Frame-check note in the `t06` spec, with the fix if it does |
| note | | The builder preview prints the option's description as the page body | No change, as the review says |

Timing and silent-viewing review (`ca10_trailer_script_r3_review_R2_timing.md`, 0 Blocker, 5 Major, 11 minor):

| # | Sev | Finding | Disposition |
|---|---|---|---|
| M1 | M | D2 caption cue 2 fits no consistent reading | Fixed. Three cues whose boundaries hold on any reading (0.30–6.97, 6.97–8.75, 8.75 to the cut); per-phrase cues may be set by ear at the edit |
| M2 | M | `send` in 1:1 at scale 1 is unreadable | Fixed. Scale 2, x 690–1230, y 540–1080, one mask over y 540–600 |
| M3 | M | `build_page` 16:9: 180 px of game world and a clipped column | Fixed, as sell m6. `build_host` 16:9 unchanged |
| M4 | M | Primary close: the plate is up for 1.27 s, after the voice starts; no wordmark or `mark_y`; tagline unlisted | Fixed. Explicit `ca.timing`, plate at 0.9 s; wordmark and 1:1 `mark_y` set; tagline listed and set on purpose. One step past the review: the close is nine beats and v29 starts at 0.9 s, so the plate is up when the voice starts and holds 2.89 s |
| M5 | M | Fallback close: stage 1 never shows; 1:1 chips collide with the v28 caption | Fixed. Explicit `ca.timing` with the tag at 1.0 s; `ca.only` prints the fixed line and v28 has `onCard: "hide"`. Two changes from the review's numbers: v28 starts at 1.0 s, with its words, not 0.2 s, and the split moves to 18 beats (7.583 s) to keep its gate. Both probes linted; stills are due at the edit |
| m1 | m | v4 caption splits a quoted phrase | Fixed. "Build a fake\n'verify you are human'\ncheck." (12, 22, 6) |
| m2 | m | 9:16 column has no source rectangles; "whole height" claim wrong | Fixed. Window table per M14; a rectangle or a "from the mark" rule on every 9:16 row; `t03b` at y 60–1020 |
| m3 | m | "pose" fragment at the right edge | Fixed. Narrow windows start at x 683; the remaining fragment is masked in 9:16 |
| m4 | m | `build_host` 1:1 loses the picked row | Fixed. x 683–1223, y 440–980 |
| m5 | m | The last "Also inside" shot is the shortest | Fixed, as sell M1 |
| m6 | m | Cut times were truncated | Fixed. Every time is n x 0.4213 rounded to three decimals, with n in the table |
| m7 | m | The lint does not check narrator captions | The current `lint-edit.mjs` has the check. Captions were also counted by script for this round |
| m8 | m | "Leo" has no antecedent in 16:9 | Fixed. Chip `TO LEO: NO LINK NEEDED`, which keeps the R1 point and names him |
| m9 | m | `send` frame facts | Fixed. "Highlighted", not pressed; the greyed-state sentence is gone; `pretext-set` offsets given for both takes; the dead band noted |
| m10 | m | D1 could carry two cues | Done. 0.30–2.07 and 2.07 to the cut |
| m11 | m | Beats 3 and 8 are one static page for 14.7 s | Done. `t06` is one continuous take and the steps appear inside beat 8, under "These three keys" |

## R1 dispositions (carried from round 3)

Sell and truth review (`ca10_trailer_script_r2_review_R1_sell.md`):

| # | Sev | Finding | Disposition |
|---|---|---|---|
| 1 | B | D2 is cached at 9.528 s; the office beat was 7.6 s | Fixed. 23 beats, 9.690 s; the whole line, pauses kept |
| 2 | M | v26 "wants your keyboard" overstated; the card body was an unspoken claim | Fixed. v26 as now; the card prints only v26's words |
| 3 | M | v24 skips the copied command | Fixed. "The page copied a hidden command." opens v24 |
| 4 | M | "their program" has nobody behind it | Fixed. "an attacker's program" (att `:285`) |
| 5 | M | No download on screen | Fixed. Beat 12; the chip row is the fallback (question 3) |
| 6 | m | Delete the question about voicing D2 | Done |
| 7 | m | Chip `SAME PAGE, NEXT DESK` | Done |
| 8 | m | Chip `NO LINK NEEDED`; frame the result line if readable | Chip kept inside `TO LEO: NO LINK NEEDED`. The result panel is outside the window |
| 9 | m | The fake check is the 09:12 row | Done |
| 10 | m | Stage A hid the whole card body | Done. The first body line stays |
| 11 | m | ".pdf.exe" is shorthand | Kept: the footage shows the file name |
| 12 | m | "Pretext" may be readable in the builder | Out of the 16:9 windows; masked in 9:16; engine change requested (rows 7 and 8) |
| 13 | m | Drop the unverified text-change row | Done |
| S7 | note | Keep the email body unreadable in the send shot | Part declined. The shot shows the Ask line, which is what v5 says; the email has no link and no attachment |

Timing and rules review (`ca10_trailer_script_r2_review_R1_timing.md`):

| # | Sev | Finding | Disposition |
|---|---|---|---|
| B1 | B | D2 is 9.53 s; the office beat is too short | Fixed, as sell 1 |
| M1 | M | The `lands` window cannot hold the To line and Send | Fixed. To line dropped; window y 456–996; the shot is `send` and ends on the `send` mark |
| M2 | M | "0 of 7 sorted" in the tick-box shot | Fixed by retake (`t05c`/`t05d`) |
| M3 | M | `CaClose` had no chip row or stage split | Resolved in the component; the fallback close uses it |
| M4 | M | `t06` selector matched two rows; guard removed | Fixed. Selector and guard as in the take spec |
| m1 | m | v4's gate failed | Fixed. Own shot; gate 0.605 s |
| m2 | m | Hook fallback numbers wrong | Fallback removed |
| m3 | m | The `t07d` windows are adjacent | In the take spec; the bubble is now hidden |
| m4 | m | Cuts off the beat grid | Fixed |
| m5 | m | v28 and v29 do not exist as clips | "To voice, once for the batch"; largest clips given |
| m6 | m | Needs-stand and the long D2 hold | In the take spec |
| m7, m9 | m | No action | None |
| m8 | m | `scopeNote` missing from the text changes | Added (row 2) |
| note | | The shipped v4b is 3.37 words a second | Replaced by v4c (question 4) |
