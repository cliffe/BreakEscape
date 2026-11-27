# ca10 trailer script, round 3 (Fake downloads and checks)

Status: script round 3, 27 Nov 2026. Review round R1 (sell/truth and timing/rules) is applied; the dispositions are at the end. R2 has not been run. Not voiced, not captured, not rendered. Written to `docs/video/recipes/ca-trailer-rules.md`; layout follows `ca16_trailer_script_r2.md`. Length **74.146 s** (176 beats of 0.4213 s).

**This replaces a shipped trailer.** The v1.1 finals exported on 25 Nov (hacktivity-videos 912214c, a local commit) came from `ca10_trailer_script.md` and `tools/video/edits/ca10_trailer_r1.json`. The old finals stay until the owner withdraws them (question 1).

Scenario files: `scenarios/ca10_downloads_and_fake_checks/scenario.json.erb` ("att"), `scenarios/ca10_downloads_and_fake_checks_defend/scenario.json.erb` ("def"), and each folder's `ink/niamh_doherty.ink`. Line numbers were re-read on 27 Nov at 284e2624e.

## The thread, in one sentence

A fake "prove you're human" page gets you to press three keys that run the attacker's program, and a real check never leaves the page.

## What changes from the shipped cut, and why

| Shipped cut | This script | Why (rule) |
|---|---|---|
| Hook "Phones haven't stopped today." | Darren: "Supplier portal's asking me to prove I'm human now." | T6: the hook was not about the topic |
| Topic "Some web pages are traps that look ordinary." over a list | "A fake 'prove you're human' check has you run an attacker's program." over the page itself | T1 (the paste trick was never said) |
| The fake page was never opened | The page is opened in the second half with its three steps on screen, and the narrator says what they do | S7, T1, T9 |
| "Seven pages, one morning." / "Real, or rigged?" | Cut. The honest tick box is shown and named as the real thing | T8, T2 |
| Research shot, Niamh's "take the other seat", the Look up panel | Cut | T3, T8 |
| Ends on Darren's first line | Ends on Darren's question ("Shall I?"), answered by the narrator | T7 |
| No lesson | "Told to press keys or paste? Close it. Report it." | T2 |
| No download on screen | Three short download and alert shots under the "The only..." line | T9 |
| Close: "Play the attack, learn to stop it, on Hacktivity.co.uk." | "The only..." line, "Also inside" chips, then "Learn on Hacktivity.co.uk." | S4, S5, W3 |
| v4b "Put it on a site staff already trust." (8 words in 2.376 s, 3.37 words a second) | Re-voiced as "Put it on a trusted site." | M3: over the 3.0 words a second limit |
| Captions up to 30 characters | 28 or under on every line | M5 |

Kept from the shipped voicing: v1 (shared), v4, v5. Kept takes: `t03`/`t03b` (builder) and `t02`/`t02b` (send).

Music: as `ca10_trailer_r1.json`. PeaceFolk "Quiet Reflection", start 72.891 s, gain -5 dB, fade out 2.5 s, duck -10 dB under VO. `music.length` and `length` become 74.146; the track is used to 147.04 s of 168.56 s. Beat period 0.4213 s, offset 0, so time 0 is 6 ms off a beat and every cut below is a whole number of beats from it (M10).

## Beat table

| # | Beats | Time (s) | Dur (s) | Shot | On screen | How it serves the thread | Narrator | Game voice |
|---|---|---|---|---|---|---|---|---|
| 1 | 10 | 0.000–4.213 | 4.213 | hook | New take `t07d_darren_shall_i`: Darren at his workstation. Game bar masked, burned caption | the page turns up in an ordinary morning | none | Darren (D1): "Supplier portal's asking me to prove I'm human now." |
| 2 | 14 | 4.213–10.111 | 5.898 | open | `ca-open`: Fake downloads and checks / Quayholt Insurance | title | **v1** | none |
| 3 | 18 | 10.111–17.694 | 7.583 | topic | New take `t06_fake_check_page`, stage A: the page from the bookmark with its address bar, padlock, the heading "Verify you are human" and the first body line. The three numbered steps are hidden in this stage. Chip `A PAGE AT WORK` | names the threat over the page itself | **v20** | none |
| 4 | 8 | 17.694–21.064 | 3.370 | red_card | Chapter card, attack colour, title only: "You build the trap" | seat change | **v21** | none |
| 5a | 10 | 21.064–25.277 | 4.213 | build_page | `t03_fake_check_builder` 10.2–14.413, window on the preview: address bar `orders.fernside.example`, padlock, "Verify you are human", the button "What did this page copy?". Chip `BUILD THE PAGE` | the learner makes the page from beat 3 | **v4** (voiced) | none |
| 5b | 10 | 25.277–29.490 | 4.213 | build_host | `t03_fake_check_builder` 5.4–9.613, window on the options: "Where does the check sit?" with "The real Fernside order page (orders.fernside.example), after someone has broken into it" picked at 0.77 s into the shot. Chip `THE SUPPLIER'S OWN SITE` | why staff will trust it | **v4c** | none |
| 6 | 7 | 29.490–32.439 | 2.949 | send | `t02_attack_run`, Send minus 2.949 s to Send: the Ask line "Place the order through the Fernside portal you've got bookmarked, as you always do." and the Send button, pressed on the last frame. Chip `NO LINK NEEDED` | no link is needed: he goes there himself | **v5** (voiced) | none |
| 7 | 8 | 32.439–35.809 | 3.370 | blue_card | Chapter card, defend colour, title only: "Now you're the one browsing" | seat change | **v23** | none |
| 8 | 17 | 35.809–42.971 | 7.162 | fake_page | `t06_fake_check_page`, stage B: the same page, same crop, with "1. Press Windows + R. 2. Press Ctrl + V. 3. Press Enter." Verdict buttons hidden. Chip `THE FAKE` for the whole shot | the trick, in full | **v24** | none |
| 9 | 11 | 42.971–47.605 | 4.634 | real_check | New take `t05c_real_check`: the genuine page, one tick box, "I am not a robot". List, tally and verdict buttons hidden in the take. Chip `THE REAL ONE` | the contrast that makes the fake spottable | **v25** | none |
| 10 | 23 | 47.605–57.295 | 9.690 | office | `t07d_darren_shall_i`: Darren's second line, whole, with its pauses. Four timed captions. Chip `SAME PAGE, NEXT DESK` | the same page on a colleague's screen, and his question | none | Darren (D2): "It says press Windows and R, then paste and press Enter. It's off my bookmarks. Shall I?" |
| 11 | 15 | 57.295–63.614 | 6.319 | lesson | Chapter card, defend colour: "Close it. Report it.", then the body "A real check stays / on the page" | the answer to Darren | **v26** (the lesson) | none |
| 12 | 17 | 63.614–70.776 | 7.162 | also | New take `t08_downloads`, three shots: the fake update page (63.614–66.142), the full-screen alarm (66.142–68.670), the `.pdf.exe` download bar (68.670–70.776). One "Also inside" chip on each | breadth, and the downloads of the title | **v28** | none |
| 13 | 8 | 70.776–74.146 | 3.370 | close | `ca-close`: Fake downloads and checks, plate "Learn on Hacktivity.co.uk" | CTA | **v29** | none |

Total 176 beats, 74.146 s (limit 70 to 75). Hook 4.213 s (limit 5.0). The cuts are final beat-grid times, so the edit stage has no snapping left to do.

Length note: the same beats off the grid come to about 73.5 s with the shipped v4b. The grid adds 0.6 s of rounding and the v4b re-voice adds three beats (1.26 s) to `build_host`, less the 0.7 s saved on the lesson and tick-box beats. If the owner keeps the shipped v4b (question 4), `build_host` is 7 beats and the film is 173 beats, 72.885 s.

T4 pair: the first-half trick is the fake "Verify you are human" page the learner builds on the supplier's real site (beats 5a and 5b). The defend half opens on that page (beat 8).

T9, this episode's own image: the fake human check, built in beat 5 and opened with its steps in beat 8. The builder is that image, so its 8.4 s stands; the shared email client gets 2.9 s and there is no research shot. The title's "downloads" are on screen in beat 12.

S6, the hard item: beat 9 is the honest tick box. It sits on the same supplier site as the fake, with the same padlock, and a viewer who has just been warned off "prove you're human" pages could well close it. No buttons are in frame; the narrator says what makes it real.

S1: no shot over 4 s is without a voice. The lesson card's body repeats v25, which the narrator has said.

### Beat 12 fallback: the chip row on the close card

If the owner declines the footage (question 3), or `t08` fails its frame checks, beats 12 and 13 become one `ca-close` shot of 25 beats, 63.614–74.146, with `shot.ca.alsoInside: ["Fake update pages", "Fake alarm screens", "Files named .pdf.exe"]` and `shot.ca.stages: { "split": 7.162 }`. Stage 1 (title, "Also inside:", three chips) runs under v28; stage 2 brings the plate in under v29. Set `shot.ca.timing` so stage 1 is up by 0.5 s. `shot.ca.only` is not set: the "The only..." line is the burned caption, and the card does not print it twice. No cut time, VO line or caption changes between the two versions.

## VO table

Voice: Sulafat, ca15 style. Rate read = words x 0.57 s. Stops read = words x 0.495 s + 0.3 s for each internal stop. The longer governs; a measured clip uses its measured length. Lines start 0.2 s after their cut (v29: 0.3 s). Gate = cut minus line end; pass at 0.3 s or more.

| id | Text | Words | Stops | Rate read (s) | Stops read (s) | Governs | Shot, start (s) | End (s) | Cut (s) | Gate (s) | Pass | State |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| v1 | Hacktivity Cyber Aware: Security awareness training you can play. | 9 | 1 | 5.112 measured | n/a | measured | open, 4.413 | 9.525 | 10.111 | 0.59 | pass | voiced (`~/video-takes-local/ca16/vo/Sulafat_v2/trim/v1.mp3`) |
| v20 | A fake 'prove you're human' check has you run an attacker's program. | 12 | 0 | 6.84 | 5.94 | rate | topic, 10.311 | 17.151 | 17.694 | 0.54 | pass | to voice; reserve |
| v21 | First, you build the trap. | 5 | 1 | 2.85 | 2.78 | rate | red_card, 17.894 | 20.744 | 21.064 | 0.32 | pass | to voice; reserve |
| v4 | Build a fake 'verify you are human' check. | 8 | 0 | 3.408 measured | n/a | measured | build_page, 21.264 | 24.672 | 25.277 | 0.61 | pass | voiced (`~/video-takes-local/ca10/vo/Sulafat_v2/trim/v4.mp3`) |
| v4c | Put it on a trusted site. | 6 | 0 | 3.42 | 2.97 | rate | build_host, 25.477 | 28.897 | 29.490 | 0.59 | pass | to voice; reserve. Replaces the shipped v4b |
| v5 | Remind Leo to order from his bookmark. | 7 | 0 | 2.424 measured | n/a | measured | send, 29.690 | 32.114 | 32.439 | 0.33 | pass | voiced (`.../ca10/vo/Sulafat_v2/trim/v5.mp3`) |
| v23 | Now you're the one browsing. | 5 | 0 | 2.85 | 2.48 | rate | blue_card, 32.639 | 35.489 | 35.809 | 0.32 | pass | to voice; reserve |
| v24 | The page copied a hidden command. Its three steps run it. | 11 | 1 | 6.27 | 5.75 | rate | fake_page, 36.009 | 42.279 | 42.971 | 0.69 | pass | to voice; reserve |
| v25 | A real check stays on the page. | 7 | 0 | 3.99 | 3.47 | rate | real_check, 43.171 | 47.161 | 47.605 | 0.44 | pass | to voice; reserve |
| v26 | Told to press keys or paste? Close it. Report it. | 10 | 2 | 5.70 | 5.55 | rate | lesson, 57.495 | 63.195 | 63.614 | 0.42 | pass | to voice; reserve |
| v28 | The only security awareness training where you play the attacker first. | 11 | 0 | 6.27 | 5.45 | rate | also, 63.814 | 70.084 | 70.776 | 0.69 | pass | to voice, once for the batch. Not voiced yet |
| v29 | Learn on Hacktivity.co.uk. | 3 | 0 | 2.40 est. | n/a | estimate | close, 71.076 | 73.476 | 74.146 | 0.67 | pass | to voice, once for the batch. Not voiced yet |

To voice for this episode, seven lines: v20, v21, v4c, v23, v24, v25, v26. To voice once for the batch, two lines: v28 and v29. Reused clips: v1, v4, v5.

Largest clips this cut can take: v28 6.66 s, v29 2.77 s. v29's 2.40 s is an estimate carried from the batch (three words on the rate read would be 1.71 s; the URL is slow to say).

Words a second on the cached clips (limit 3.0): v1 1.76, v4 2.35, v5 2.89. The shipped v4b (8 words in 2.376 s, 3.37) is over the limit and is not used.

Reserve lines (swap, never trim):

| id | Reserve wording | Words | Governing read (s) | Gate with reserve (s) | Caption |
|---|---|---|---|---|---|
| v20 | A fake 'prove you're human' check runs an attacker's program. | 10 | 5.70 | 1.68 | "A fake 'prove you're human'\ncheck runs an\nattacker's program." (27, 13, 19) |
| v21 | You build the trap. | 4 | 2.28 | 0.89 | "You build the trap." (19) |
| v4c | Put it somewhere trusted. | 4 | 2.28 | 1.73 | "Put it somewhere trusted." (25) |
| v23 | Now it's your screen. | 4 | 2.28 | 0.89 | "Now it's your screen." (21) |
| v24 | It copied a command. Three steps run it. | 8 | 4.56 | 2.40 | "It copied a command.\nThree steps run it." (20, 19) |
| v25 | A real check stays put. | 5 | 2.85 | 1.58 | "A real check stays put." (23) |
| v26 | Told to press keys? Close it. Report it. | 8 | 4.56 (both reads) | 1.56 | "Told to press keys?\nClose it. Report it." (19, 20) |

Cast lines (no narrator over either). Both are cached; neither needs voicing.

| Shot | Clip | Measured | In the shot | Clear before the cut |
|---|---|---|---|---|
| hook | D1, `tts_cache/ca10_downloads_and_fake_checks/72cfd0eeedc7039686d143dbf282bf5b.mp3`, 9 words | clip 4.104 s; speech 0.35–3.68 | in-point = first speech minus 0.3 s; speech ends 3.63 | 0.58 s |
| office | D2, `.../dd36fb9cb3c2b03764f0dc6dd2178c38.mp3`, 17 words | clip 9.528 s; speech blocks 0.33–1.08, 1.33–3.72, 4.34–6.03, 7.00–8.22, 8.78–9.09 (8.79 s from first to last) | in-point = first speech minus 0.3 s; speech ends 9.06 | 0.63 s |

D2 is played whole, pauses included. It is not trimmed or sped up. The pause before "Shall I?" is where the viewer answers for him.

Attacker-side lines in the first half (S2 needs two): v21, v4, v4c and v5; v4, v4c and v5 are imperatives.

Sources (T11):

- v20: att `:270` (heading "Verify you are human"); att `:271`, "A hidden command that would run a program on your computer"; "attackers got into their site" (att `:285`).
- v21, v4, v4c: the builder; the host option "The real Fernside order page (orders.fernside.example), after someone has broken into it" (att `:885`); "the site {firstName} already trusts and has bookmarked" (att `:941`).
- v5: the learner's email ask, "Place the order through the Fernside portal you've got bookmarked, as you always do." (att `:736`).
- v24: att `:265` (the three steps), att `:271`; def `ink/niamh_doherty.ink:28`, "Three key presses, and a hidden program runs with nothing showing on screen. The page had already copied the command for you."
- v25: att `:246`, "A real 'prove you are human' check keeps you on the page, ticking a box or picking pictures."; def `:253`–`:254`.
- v26: att `:246`, "The moment a page tells you to press keys, paste or run something on your computer, close it and report it, however familiar the site looks."
- Hook and office: att `:1363`, `:1370`.

## Burned captions

Each line at most 28 characters in every aspect. Narrator captions in `vo[].caption`; cast captions in `lines[].text` with `"caption_breaks": true` and no `speaker`.

- hook: "Supplier portal's asking me\nto prove I'm human now." (27, 23)
- v1: "Hacktivity Cyber Aware:\nSecurity awareness training\nyou can play." (23, 27, 13), as the shared clip
- v20: "A fake 'prove you're human'\ncheck has you run\nan attacker's program." (27, 17, 22)
- v21: "First, you build the trap." (26)
- v4: "Build a fake 'verify\nyou are human' check." (20, 21)
- v4c: "Put it on a\ntrusted site." (11, 13)
- v5: "Remind Leo to order\nfrom his bookmark." (19, 18)
- v23: "Now you're the\none browsing." (14, 13)
- v24: "The page copied\na hidden command.\nIts three steps run it." (15, 17, 23)
- v25: "A real check stays\non the page." (18, 12)
- office, four timed entries, one per phrase: "It says press Windows and R," (28); "then paste and press Enter." (27); "It's off my bookmarks." (22); "Shall I?" (8). Each goes up at the start of its phrase and comes down at the start of the next; "Shall I?" holds to the cut. Proposed times in the shot, from the speech blocks: 0.30, 4.31, 6.97, 8.75. **Confirm by ear** which pause ends which phrase: the two R1 reviews read the blocks differently and the cache holds no word timings.
- v26: "Told to press keys or paste?\nClose it. Report it." (28, 20)
- v28: "The only security awareness\ntraining where you play\nthe attacker first." (27, 23, 19)
- v29: "Learn on Hacktivity.co.uk." (26). Suppressed on the plate; keep the `.srt` cue

## Cards and chips

| Shot | Style | Text (characters) |
|---|---|---|
| open | `ca-open` | Fake downloads and checks / Quayholt Insurance |
| red_card | `ca` chapter, attack | Title "You build the trap" (18). No body |
| blue_card | `ca` chapter, defend | Title `"Now you're the\none browsing"` (14, 12). No body |
| lesson | `ca` chapter, defend, `"reveal": { "at": [2.0] }` | Title "Close it. Report it." (20). Body, on at 59.295 s: `"A real check stays\non the page"` (18, 11); 4.3 s on screen |
| close | `ca-close` | Fake downloads and checks (25) / plate "Learn on Hacktivity.co.uk" (25). No `alsoInside`, no `stages` (the chips are on the beat 12 footage) |
| close, fallback | `ca-close`, `stages.split` 7.162 | stage 1: title / "Also inside:" (12) / `alsoInside` "Fake update pages" (17), "Fake alarm screens" (18), "Files named .pdf.exe" (20), stacked in 9:16 and 1:1. Stage 2: the plate |

Corner chips: `A PAGE AT WORK` (14), `BUILD THE PAGE` (14), `THE SUPPLIER'S OWN SITE` (23), `NO LINK NEEDED` (14), `THE FAKE` (8), `THE REAL ONE` (12), `SAME PAGE, NEXT DESK` (20).

"Also inside" chips on the beat 12 shots: `ALSO: FAKE UPDATE PAGES` (23), `ALSO: FAKE ALARM SCREENS` (24), `ALSO: FILES NAMED .PDF.EXE` (26). They are edit-list text, never burned into the take, and no VO refers to them.

"Also inside" sources: fake update pages, def `:123` (`fake_update_prompt`) and the page `e10_fake_update` at def `:259` (10:05); fake alarm screens, att `:225` ("A full-screen alarm with a phone number to call") and the page at def `:314`–`:320` (11:02); files named .pdf.exe, def `:388` ("Fernside_pricelist.pdf.exe has finished downloading. Open file?", 14:22). ".pdf.exe" stays as worded because the picture shows the file name. A fourth topic, browser extensions (att `:226`), is held back to keep the row at three.

Seat labels: left `ATTACKER`, right `AT YOUR DESK`.

## Framing per aspect

Fields as the shipped edit list: `framing: { "16:9": { cx, cy, zoom }, ... }`. Zoom 2 is a 960 x 540 source window in 16:9 and 540 x 540 in 1:1. In 9:16 at 1.125 the whole height of the take is in frame, so nothing can be cropped out by the window there: it is hidden in the take or covered with `shot.masks`. Pixel positions below were read from the 25 Nov takes.

| Shot | 16:9 | 9:16 | 1:1 | Note |
|---|---|---|---|---|
| hook, office | 1 | 1.125 | 1 | room shots centred on Darren; game bar masked (M11) |
| topic, fake_page | 2, centred from the take's card mark | 1.125 (`t06b`) | 2 (`t06b`) | one crop for both stages, so the viewer knows it is the same page |
| build_page | 2, window x 192–1152, y 200–740 (cx 0.35, cy 0.435185) | 1.125 (`t03b`), cx 0.5, cy 0.444444 | 2 (`t03b`), cx 0.5, cy 0.487037 | The window starts below the step tabs (y 168–197), so the tab "Pretext" is out. Its right edge cuts the "What Leo is expecting" column at x 1152: frame check. 9:16: `masks` over the tab row of `t03b` (about x 700–1230, y 220–256), which also covers "3 Score" |
| build_host | 2, window x 760–1720, y 440–980 (cx 0.645833, cy 0.657407) | as build_page | 2 (`t03b`), centre on the host options from a frame at 6.2 s | In `t03b` the option list scrolls under the preview: check the picked host row is in frame at 6.2 s in both narrow aspects |
| send | 2, window x 480–1440, y 456–996 (cx 0.5, cy 0.672222) | 1.125 (`t02b`) with `masks` | 1 (`t02b`) with `masks` | See below |
| real_check | 2, centred from the card mark | 1.125 (`t05d`) | 2 (`t05d`) | address bar, padlock, heading and tick box; list and tally are hidden in the take |
| also (three shots) | 2, centred from each card mark | 1.125 (`t08b`) | 2 (`t08b`) | the alarm page's layout is not known until the take; if it fills the panel, use 1 in 16:9 and 1:1 |

**The `send` window.** In the composer (`t02`, frame at 43.0 s) the line "Send as Red-team analyst <analyst@quayholt.example>" is at y 107, the To line at y 148, the label "Pretext" at y 396, the cover-story drop-down at y 410–453, the Ask line at y 473 and the Send button at y 822–868. The To line is dropped from the shot. The window is source y 456–996: it holds the Ask line and Send and nothing else, 349 px clear of the "Send as" line. A window from y 400 was tried against the frame first: it cuts through the "Pretext" label and shows the whole cover-story sentence, so the top edge moved down 56 px. The sent-result panel is not in the shot: it replaces the composer within 0.05 s of Send and sits at y 60–320, outside any window that also clears the "Send as" line. It also prints "It landed." and the analyst address. So the shot ends on the Send press.

The Send button is greyed, with the hint "Choose how to word your message.", until the `pretext-set` mark (0.61 s into the shot).

In 9:16 and 1:1 (`t02b`) the whole panel is in frame. Cover the two "Send as" rows with `masks` (about x 720–1190, y 96–142, panel colour) and the label "Pretext" (about x 720–800, y 524–546). Check both on a frame.

## Takes

Take scripts live in `tools/video/takes/ca10/`.

### Existing, reused

| Take | Shot | Window (trimmed s) | Note |
|---|---|---|---|
| `t03_fake_check_builder` (`t03b`) | build_page | 10.2–14.413 | take is 15.04 s, `hold-end` 14.565; `step-chosen` 11.565 falls inside |
| `t03_fake_check_builder` (`t03b`) | build_host | 5.4–9.613 | `host-chosen` 6.165, `pretext-chosen` 7.854, `urgency-chosen` 9.514 (`t03b`: 6.083, and step 11.631) |
| `t02_attack_run` | send | 40.785–43.734 | out-point is the `send` mark; check the last frame still shows the composer |
| `t02b_attack_run_narrow` | send, 9:16 and 1:1 | 40.429–43.378 | `send` 43.378 |

Not used: `t01_anjali_hook`, `t04_niamh_flip`, `t05_pages_list_runA`, `t05_pages_list_runB`, `t05b_pages_list_narrow`, `t07_darren_prompt`, `t07b`, `t07c`, `t09_darren_cooler`.

Needs-stand: every existing take was recorded on 25 Nov, before the stand fix of 27 Nov (282c2c08f, 3a82ae52e). `t07_darren_prompt` is a room take and is retired; the hook comes from `t07d`, recorded on the current build, and there is no fallback to the old take. `t02` and `t03` are panel shots and are not affected. ca10 hardcodes its water-cooler use points (att `:1498`–`:1508`, def `:747`–`:758`), and Anjali walks to the cooler during room takes.

### New takes

Five recordings and their narrow twins where listed: `t07d`, `t06` + `t06b`, `t05c` + `t05d`, `t08` + `t08b`.

**`t07d_darren_shall_i`** (one room take for the hook and the office beat, so the two match). Copy `t07_darren_prompt.mjs`.

- Entry state as `t07`: defend complete, `kit_defend_done` true, percent 100, `kit_quiet` true. Press Look up.
- D1 plays about 1.6 s after the press. D2 queues behind it and its audio is requested about 5.4 s after D1 starts. D2 is 9.528 s. Hold at least 17 s after the press, and until 1.0 s after D2's audio ends.
- Hide the choice menu with an injected stylesheet so the room keeps running after D2. Do not click. If the menu cannot be hidden, the office out-point must be before `menu-up`.
- Marks: `d1_start`, `d2_start`, speech start and end for both from `silencedetect` on the take (the `d1_*` timers are not audio), `menu-up`, and a `frame:` mark on the last frame before the menu.
- Windows: hook = D1 first speech minus 0.3 s, for 4.213 s. Office = D2 first speech minus 0.3 s, for 9.690 s. D2's speech starts about 1 s after D1's ends, so the two windows are adjacent in take time: check neither holds a frame with the other line's bubble.
- Watch Anjali across the 17 s. If she is walking to the cooler or standing at it in either window, check her spot against the current build, and retake if she crosses behind Darren.

**`t06_fake_check_page` and `t06b` narrow.** Copy `t05_pages_list.mjs`.

- Entry state as `t05`: defend panel open, `phish_order_colleague_attempts=1`.
- Open the fake-check row, id `e10_fake_check`, at **09:12** (def `:199`–`:203`). Selector `/09:12.*From a bookmark: Fernside/`. The 09:20 row has the same subject and is the genuine page.
- Guard, restored and turned round. Throw unless the card shows the heading "Verify you are human" and an address ending `/verify`. In stage A, throw if "Press Windows" is visible. In stage B, throw unless "Press Windows + R", "Press Ctrl + V" and "Press Enter" are all visible.
- One injected stylesheet hides the list pane, the list header count ("0 of 7 sorted"), the team tally, the verdict buttons and their hints. Use `visibility: hidden` on the list so the card does not move.
- Stage A: the body is one string (def `:203`). Keep its first line, "To continue to the order portal, confirm you are human:", and hide the three numbered steps (clip the body element to one line). A heading over an empty card looks broken. Hold 9.0 s. Mark `stage-a`, card box.
- Stage B: remove only the clip. Hold 8.5 s. Mark `stage-b`, card box. Press nothing.
- Never on screen: a verdict, feedback, the "what you noticed" chips, a count, the "What the pasted line did" panel, any command text.

**`t05c_real_check` and `t05d` narrow.** The same script as `t06`, pointed at the 09:20 row (`e10_genuine_captcha`, def `:232`), selector `/09:20.*From a bookmark: Fernside/`, with the original guard: throw if the card shows "Press Windows", "Ctrl + V" or "paste", or lacks "not a robot". Same stylesheet, so the tally and the 09:12 row are gone. Hold 7.0 s. Mark `card`, card box. This replaces `t05_pages_list_runB`, whose frame shows "0 of 7 sorted" beside the card and has 0.27 s of take to spare.

**`t08_downloads` and `t08b` narrow.** The same script and stylesheet, three rows in one take, 3.5 s hold on each, a `card` mark and box for each:

- 10:05, `e10_fake_update` (def `:259`), the fake update page.
- 11:02, "A page that took the whole screen" (def `:314`–`:320`), the alarm. Its phone number is a fictional one.
- 14:22, "A download that started from a link" (def `:386`–`:392`), the bar that reads "Fernside_pricelist.pdf.exe has finished downloading. Open file?"

Guard each by its heading or body text. Press nothing on any of them. Shot windows: 2.528, 2.528 and 2.107 s, each starting 0.5 s after its `card` mark.

## Notes for the edit

- Beats 3 and 8 are the same page and the same crop; the difference is the three steps.
- Beats 5a and 5b come from one take, out of take order: the finished preview first, the host pick second.
- The lesson card follows Darren's "Shall I?" directly. Do not tighten D2's pauses.
- `THE FAKE` is on for the whole of beat 8, so no frame shows the steps unlabelled.
- The cut never holds the page, its steps and the covering email in one frame.
- Re-run every gate after voicing; a clip over its gate is swapped for its reserve. The thinnest gates are v21 and v23 (0.32 s) and v5 (0.33 s, a measured clip).
- Never on screen: the brief panel, the scope note, the seeded "Authorised exercise" email, the account name "Red-team analyst", a verdict or feedback, a count or tally, the builder's Score rows, the sent-result panel, Darren's choice menu, the "What the pasted line did" panel, the debrief.
- `.srt`: one cue per voiced line and five cast cues (one for the hook, four for the office beat).

## Owner questions

1. **Withdraw the shipped finals** on the day the new ones land? Default: yes.
2. **Show the three steps** ("Press Windows + R, Ctrl + V, Enter") on the fake page? The page never shows a command. Default: yes.
3. **Downloads as footage.** Three 2 to 2.5 s shots (fake update, alarm, `.pdf.exe`) under the "The only..." line, from one new take. The alternative is the chip row on the close card, same timings. Default: footage.
4. **v4b.** The shipped clip runs at 3.37 words a second, over the 3.0 limit. Re-voice it as "Put it on a trusted site."? Keeping the old clip shortens the film to 72.9 s. Default: re-voice.
5. **Length.** 74.1 s with Darren's question played whole (9.5 s). Default: accept.
6. **"Trap"** on the red card, or "You build the fake"? Default: trap.

## Episode text changes requested

No scenario or engine file is edited by this script. Until these change, each is kept out of frame, masked, or hidden in the take. Nothing on screen may frame the first half as a red team or an authorised exercise.

| # | File:line | Text now | Request |
|---|---|---|---|
| 1 | att `:5`, `:545`; def `:5`, `:452`; att `mission.json:3` | "You're on an authorised exercise at Quayholt Insurance... First you're on the red team" | Reword in the attacker's terms |
| 2 | att `:509`; def `:436` (`scopeNote`, printed by the runner) | "Authorised exercise at Quayholt Insurance, a fictional company. In scope: ..." | Reword; drop "authorised exercise" and "in scope" |
| 3 | att `:777`–`:783` (seeded email) | sender "Red team lead", address `lead@redteam.example`, subject "Authorised exercise: Quayholt Insurance", body "This is the authorised Quayholt Insurance exercise. In scope: this inbox and the colleague listed on it." | Rename the sender and address; reword the subject and body |
| 4 | att `:746` | account name "Red-team analyst" (shown on "Send as") | Rename. Once done, the `send` masks are not needed |
| 5 | att `ink/niamh_doherty.ink:56` | Niamh: "Welcome back to the Quayholt exercise." | Voiced line; reword only with a re-voice. Not in this cut |
| 6 | att `:1475`–`:1483` (kiosk descriptions) | "the Quayholt downloads-and-fake-checks exercise" | Reword. Not in this cut |
| 7 | `public/break_escape/js/minigames/landing-page-builder/landing-page-builder-minigame.js:110` (engine, every episode with a builder) | step tab "Pretext" | "Cover story" (W5) |
| 8 | the email composer's field label (engine; file not located) and att `:548` "whatever the pretext" | "Pretext" | "Cover story" (W5) |

## R1 dispositions

Sell and truth review (`ca10_trailer_script_r2_review_R1_sell.md`):

| # | Sev | Finding | Disposition |
|---|---|---|---|
| 1 | B | D2 is cached at 9.528 s; the office beat was 7.6 s | Fixed. Office beat 23 beats, 9.690 s; the whole line, pauses kept; later cuts re-placed and every gate re-run |
| 2 | M | v26 "wants your keyboard" is stronger than the episode; the card body was an unspoken claim | Fixed. v26 "Told to press keys or paste? Close it. Report it."; card body "A real check stays / on the page", which v25 says |
| 3 | M | v24 skips the copied command | Fixed. "The page copied a hidden command. Its three steps run it." The review's wording with "has copied" is 12 words by count, not 11, and would need another beat |
| 4 | M | "their program" has nobody behind it | Fixed. "an attacker's program", the episode's word for whoever is behind this page (att `:285`); "their" is gone from every line and reserve. "A criminal's" was not used: the episode never says it |
| 5 | M | No download on screen | Fixed. Beat 12 is three download and alert shots under v28 (`t08`). The close-card chip row is kept as a same-timing fallback and is owner question 3 |
| 6 | m | Delete the question about voicing D2 | Done |
| 7 | m | Chip `SAME PAGE, NEXT DESK` on the office beat | Done |
| 8 | m | Chip `NO LINK NEEDED` on the send shot; frame the result line if readable | Chip done. The result line is not framed: "Convincing enough that Leo would follow the steps." is on the builder's Score step, and the email's own result panel is outside the window (see Framing) |
| 9 | m | The fake check is the 09:12 row | Done |
| 10 | m | Stage A hid the whole card body | Done. The first body line stays; only the steps are hidden |
| 11 | m | ".pdf.exe" is shorthand | Kept, as the review allows when the footage shows the file name |
| 12 | m | "Pretext" may be readable in the builder | Checked on frames. It is the first step tab and a composer label. Out of both 16:9 windows; masked in 9:16; engine change requested (rows 7 and 8) |
| 13 | m | Drop the unverified text-change row | Done |
| S7 | note | Condition: the email body in the send shot stays unreadable | Part declined. The shot shows one sentence, the Ask line, which is what v5 says. The cover-story sentence, greeting, subject and sender are out of frame in 16:9. In 9:16 and 1:1 the whole composer is in frame; the email has no link and no attachment and does nothing without the broken-into site |

Timing and rules review (`ca10_trailer_script_r2_review_R1_timing.md`):

| # | Sev | Finding | Disposition |
|---|---|---|---|
| B1 | B | D2 is 9.53 s; the office beat is too short | Fixed, as sell 1. In-point is first speech minus 0.3 s. Four caption entries; "Shall I?" has its own |
| M1 | M | The `lands` window cannot hold the To line and Send | Fixed. To line dropped; window y 456–996 (not y 400–940, which cuts the "Pretext" label); the shot is renamed `send` and ends on the press, because the result panel never enters the window |
| M2 | M | "0 of 7 sorted" in frame in the tick-box shot | Fixed by retake: `t05c`/`t05d` hide the count, the tally and the list. A crop cannot clear it in 9:16 and leaves the 09:12 row in 16:9 |
| M3 | M | `CaClose` had no chip row or stage split | Resolved. The component now takes `shot.ca.alsoInside` and `shot.ca.stages.split`; the fallback close is written to those fields, and the primary close is the plain single-stage card |
| M4 | M | `t06` selector matched two rows and the guard was removed | Fixed. Selector `/09:12.*From a bookmark: Fernside/`; guard restored and turned round for each stage |
| m1 | m | v4's tabled gate failed | Fixed. v4 now has its own shot; gate 0.61 s |
| m2 | m | The hook fallback's numbers were wrong and the take predates the stand fix | Fallback removed. D1's speech end is taken as 3.68 s |
| m3 | m | The `t07d` windows are adjacent | In the take spec: mark both, check for a shared bubble frame |
| m4 | m | Cuts were off the beat grid | Fixed. Every cut is a whole number of beats; gates were run on the grid times |
| m5 | m | v28 and v29 do not exist as clips | State changed to "to voice, once for the batch"; largest clips given |
| m6 | m | Needs-stand and the long D2 hold | In the take spec: 17 s hold, watch Anjali |
| m7 | m | No action | None |
| m8 | m | `scopeNote` missing from the text changes | Added, for both scenarios (row 2) |
| m9 | m | Chip sources confirmed | None |
| note | | The shipped v4b is 3.37 words a second | Treated as a gate failure: replaced by v4c (question 4) |
