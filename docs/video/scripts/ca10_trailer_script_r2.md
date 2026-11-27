# ca10 trailer script, round 2 (Fake downloads and checks)

Status: script round 2, 27 Nov 2026, first draft. **Review round R1 has not been run yet** (two passes, sell/truth and timing/rules, are owed before this goes to the owner). Not voiced, not captured, not rendered. Written to `docs/video/recipes/ca-trailer-rules.md`; layout follows `ca16_trailer_script_r2.md`. Length 71.6 s.

**This replaces a shipped trailer.** The v1.1 finals exported on 25 Nov (hacktivity-videos 912214c, a local commit) came from `ca10_trailer_script.md` and `tools/video/edits/ca10_trailer_r1.json`. This script replaces that cut; the old finals stay until the owner withdraws them (question 1).

Scenario files read at bed0014e2: `scenarios/ca10_downloads_and_fake_checks/scenario.json.erb` ("att"), `scenarios/ca10_downloads_and_fake_checks_defend/scenario.json.erb` ("def"), and each folder's `ink/niamh_doherty.ink`.

## The thread, in one sentence

A fake "prove you're human" page gets you to press three keys that run the attacker's program, and a real check never leaves the page.

## What changes from the shipped cut, and why

| Shipped cut | This script | Why (rule) |
|---|---|---|
| Hook "Phones haven't stopped today." | Darren: "Supplier portal's asking me to prove I'm human now." | T6: the hook was not about the topic |
| Topic "Some web pages are traps that look ordinary." / "This episode: fake downloads and checks." over a list | "A fake 'prove you're human' check gets you to run their program." over the page itself | T1 (the paste trick was never said) |
| The fake page was never opened; the take refused to record its steps | The page is opened in the second half with its three steps on screen, and the narrator says what they do | S7, T1, T9 |
| "Seven pages, one morning." / "Same site as the page you built." / "Real, or rigged?" | Cut. The honest tick box is shown and named as the real thing | T8, T2 |
| Research shot (4.8 s), Niamh's "take the other seat" (8.4 s), the Look up panel | Cut | T3, T8 |
| Ends on Darren's first line after "Then a colleague's screen asks." | Ends on Darren's actual question ("Shall I?"), answered by the narrator | T7 |
| No lesson | "If a page wants your keyboard, close it and report it." | T2 |
| Close: "Play the attack, learn to stop it, on Hacktivity.co.uk." | "The only..." line, an "Also inside" row, then "Learn on Hacktivity.co.uk." | S4, S5, W3 |
| Captions up to 30 characters | 28 or under on every line | M5 |

Kept: three voiced narrator clips (v4, v4b, v5), the builder take, the genuine tick-page take, the music bed.

Music: as `ca10_trailer_r1.json`. PeaceFolk "Quiet Reflection", start 72.891 s, gain -5 dB, fade out 2.5 s, duck -10 dB under VO. `music.length` and `length` become 71.6. Cuts sit on the 0.1 s script grid; beat snapping is for the edit stage.

## Beat table

| # | Time (s) | Dur | Shot | On screen | How it serves the thread | Narrator | Game voice |
|---|---|---|---|---|---|---|---|
| 1 | 0.0–4.3 | 4.3 | hook | New take `t07d_darren_shall_i` (fallback `t07_darren_prompt` 5.29–9.59): Darren at his workstation. Game bar masked, burned caption | the page turns up in an ordinary morning | none | Darren: "Supplier portal's asking me to prove I'm human now." |
| 2 | 4.3–9.8 | 5.5 | open | `ca-open`: Fake downloads and checks / Quayholt Insurance | title | **v1** | none |
| 3 | 9.8–17.2 | 7.4 | topic | New take `t06_fake_check_page`, stage A: the page from Darren's bookmark with its address bar, padlock and heading "Verify you are human". The three steps are hidden in this stage. Chip `A PAGE AT WORK` | names the threat over the page itself | **v20** | none |
| 4 | 17.2–20.6 | 3.4 | red_card | Chapter card, attack colour, title only: "You build the trap" | seat change | **v21** | none |
| 5 | 20.6–27.2 | 6.6 | build | `t03_fake_check_builder` 6.0–12.6: the host chips with the real supplier page chosen, then the preview with address bar, padlock and "Verify you are human". Chip `BUILD THE PAGE` | the learner makes the page from beat 3 | **v4**, then **v4b** (from 24.5), both voiced | none |
| 6 | 27.2–30.6 | 3.4 | lands | `t02_attack_run`, Send minus 0.8 s to plus 2.6 s: the To line "Leo Brennan", Send, the result panel. Inbox list and account name out of frame | no link is needed: he goes there himself | **v5** (voiced) | none |
| 7 | 30.6–34.2 | 3.6 | blue_card | Chapter card, defend colour, title only: "Now you're the one browsing" | seat change | **v23** | none |
| 8 | 34.2–41.2 | 7.0 | fake_page | `t06_fake_check_page`, stage B: the same page with its body shown: "1. Press Windows + R. 2. Press Ctrl + V. 3. Press Enter." Verdict buttons hidden. Chip `THE FAKE` | the trick, in full | **v24** | none |
| 9 | 41.2–46.2 | 5.0 | real_check | `t05_pages_list_runB` 11.9–16.9: the genuine page, one tick box, "I am not a robot". Verdict buttons hidden in the take. Chip `THE REAL ONE` | the contrast that makes the fake spottable | **v25** | none |
| 10 | 46.2–53.8 | 7.6 | office | `t07d_darren_shall_i`: Darren's second line, cut before the choice menu. Three timed captions | the same page, on a colleague's screen, and his question | none | Darren: "It says press Windows and R, then paste and press Enter. It's off my bookmarks. Shall I?" |
| 11 | 53.8–60.8 | 7.0 | lesson | Chapter card, defend colour: "Close it. Report it.", then a body line "No real check needs / your keyboard" | the answer to Darren | **v26** (the lesson) | none |
| 12 | 60.8–67.8 | 7.0 | also | `ca-close` stage 1: Fake downloads and checks / "Also inside:" and three chips | breadth, and the "downloads" of the title | **v28** | none |
| 13 | 67.8–71.6 | 3.8 | close | `ca-close` stage 2: plate "Learn on Hacktivity.co.uk" | CTA | **v29** | none |

Total 71.6 s: 4.3 + 5.5 + 7.4 + 3.4 + 6.6 + 3.4 + 3.6 + 7.0 + 5.0 + 7.6 + 7.0 + 7.0 + 3.8. Hook 4.3 s (limit 5.0).

T4 pair: the first-half trick is the fake "Verify you are human" page the learner builds on the supplier's real site (beat 5). The defend half opens on that page (beat 8).

T9, this episode's own image: the fake human check, built in beat 5 and opened with its steps in beat 8. The builder is that image, so its 6.6 s stands; the shared email client gets 3.4 s and there is no research shot.

S6, the hard item: beat 9 is the honest tick box. It sits on the same supplier site as the fake, with the same padlock, and a viewer who has just been warned off "prove you're human" pages could well close it. No buttons are in frame; the narrator says what makes it real.

## VO table

Voice: Sulafat, ca15 style. Rate read = words x 0.57 s. Stops read = words x 0.495 s + 0.3 s for each internal stop. The longer governs. Lines start 0.2 s after their cut unless stated. Gate = cut (or next line) minus line end; pass at 0.3 s or more.

| id | Text | Words | Stops | Rate read (s) | Stops read (s) | Governs | Shot, start (s) | End (s) | Cut / next (s) | Gate (s) | Pass | State |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| v1 | Hacktivity Cyber Aware: Security awareness training you can play. | 9 | 1 | 5.112 measured | n/a | measured | open, 4.38 | 9.49 | 9.8 | 0.31 | pass | voiced (shared clip, `~/video-takes-local/ca16/vo/Sulafat_v2/trim/v1.mp3`) |
| v20 | A fake 'prove you're human' check gets you to run their program. | 12 | 0 | 6.84 | 5.94 | rate | topic, 10.0 | 16.84 | 17.2 | 0.36 | pass | to voice; reserve |
| v21 | First, you build the trap. | 5 | 1 | 2.85 | 2.78 | rate | red_card, 17.4 | 20.25 | 20.6 | 0.35 | pass | to voice; reserve |
| v4 | Build a fake 'verify you are human' check. | 8 | 0 | 3.408 measured | n/a | measured | build, 20.8 | 24.21 | v4b at 24.5 | 0.29 | see note | voiced (`~/video-takes-local/ca10/vo/Sulafat_v2/trim/v4.mp3`) |
| v4b | Put it on a site staff already trust. | 8 | 0 | 2.376 measured | n/a | measured | build, 24.5 | 26.88 | 27.2 | 0.32 | pass | voiced |
| v5 | Remind Leo to order from his bookmark. | 7 | 0 | 2.424 measured | n/a | measured | lands, 27.4 | 29.82 | 30.6 | 0.78 | pass | voiced |
| v23 | Now you're the one browsing. | 5 | 0 | 2.85 | 2.48 | rate | blue_card, 30.8 | 33.65 | 34.2 | 0.55 | pass | to voice |
| v24 | It asks you to press three keys. That runs their program. | 11 | 1 | 6.27 | 5.75 | rate | fake_page, 34.4 | 40.67 | 41.2 | 0.53 | pass | to voice; reserve |
| v25 | A real check stays on the page. | 7 | 0 | 3.99 | 3.47 | rate | real_check, 41.4 | 45.39 | 46.2 | 0.81 | pass | to voice |
| v26 | If a page wants your keyboard, close it and report it. | 11 | 1 | 6.27 | 5.75 | rate | lesson, 54.0 | 60.27 | 60.8 | 0.53 | pass | to voice; reserve |
| v28 | The only security awareness training where you play the attacker first. | 11 | 0 | 6.27 | 5.45 | rate | also, 61.0 | 67.27 | 67.8 | 0.53 | pass | shared batch clip |
| v29 | Learn on Hacktivity.co.uk. | 3 | 0 | 2.40 est. | n/a | see ca07 r2 note | close, 68.1 | 70.50 | 71.6 | 1.10 | pass | shared batch clip |

v4 note: v4 ends 0.29 s before v4b at 24.5. Fix applied: v4 starts at 20.75 (0.15 s after the cut), ends 24.16, gate 0.34 s.

Six lines to voice for this episode (v20, v21, v23, v24, v25, v26). Reused: v1, v4, v4b, v5. v28 and v29 are voiced once for the batch.

Reserve lines (swap, never trim):

| id | Reserve wording | Words | Governing read (s) | Gate with reserve (s) | Caption |
|---|---|---|---|---|---|
| v20 | A fake 'prove you're human' check runs their program. | 9 | 5.13 | 2.07 | "A fake 'prove you're human'\ncheck runs their program." |
| v21 | You build the trap. | 4 | 2.28 | 0.92 | "You build the trap." |
| v24 | Three key presses run their program. | 6 | 3.42 | 3.38 | "Three key presses\nrun their program." |
| v26 | Wants your keyboard? Close it. Report it. | 7 | 3.99 (stops read 4.07 governs) | 2.73 | "Wants your keyboard?\nClose it. Report it." |

Cast lines (no narrator over either):

| Shot | Line | Length | In shot | Ends before cut |
|---|---|---|---|---|
| hook | D1, cached clip 4.10 s, speech 0.35–3.59 | measured | clip starts at 0.30; speech ends 3.89 | 0.41 s |
| office | D2, 17 words | **not measured**: never recorded. Estimate 5.5 to 6.5 s from D1's pace (0.32 s a word) plus two sentence stops | in = audio start minus 0.3 s; a 6.5 s clip ends at 6.8 | 0.80 s at 6.5 s; the maximum clip is 7.0 s |

If D2 measures over 7.0 s, the office beat takes the time from the lesson card's 0.53 s of slack first, and beyond that the script is retimed in a new revision. D2 is not trimmed.

Attacker-side lines in the first half (S2 needs two): v21, v4, v4b and v5, all from the attacker's side; v4, v4b and v5 are imperatives.

Sources (T11):

- v20: att `:270` (heading "Verify you are human"); the reveal line beside it, "A hidden command that would run a program on your computer" (att `:271`).
- v21, v4, v4b: the builder, att `:882`–`:938`; the host option "The real Fernside order page (orders.fernside.example), after someone has broken into it".
- v5: the learner's email ask, "Place the order through the Fernside portal you've got bookmarked, as you always do." (att `:736`).
- v24: att `:265` (the three steps); def `ink/niamh_doherty.ink:28`, "Three key presses, and a hidden program runs with nothing showing on screen. The page had already copied the command for you."
- v25: att `:246`, "A real 'prove you are human' check keeps you on the page, ticking a box or picking pictures."; def `:253`.
- v26: att `:246`, "The moment a page tells you to press keys, paste or run something on your computer, close it and report it, however familiar the site looks."
- Hook and office: att `:1363`, `:1370`.

## Burned captions

Each line at most 28 characters in every aspect. Narrator captions in `vo[].caption`; cast captions in `lines[].text` with `"caption_breaks": true` and no `speaker`.

- hook: "Supplier portal's asking me\nto prove I'm human now." (27, 23)
- v1: as the shared clip's caption
- v20: "A fake 'prove you're human'\ncheck gets you to run\ntheir program." (27, 21, 14)
- v21: "First, you build the trap." (26)
- v4: "Build a fake 'verify\nyou are human' check." (20, 21)
- v4b: "Put it on a site\nstaff already trust." (16, 20)
- v5: "Remind Leo to order\nfrom his bookmark." (19, 18)
- v23: "Now you're the\none browsing." (14, 13)
- v24: "It asks you to press\nthree keys. That runs\ntheir program." (20, 21, 14)
- v25: "A real check stays\non the page." (18, 12)
- office, three timed entries: "It says press Windows and R," (28); "then paste and press Enter." (26); "It's off my bookmarks.\nShall I?" (22, 8)
- v26: "If a page wants your\nkeyboard, close it\nand report it." (20, 18, 14)
- v28: "The only security awareness\ntraining where you play\nthe attacker first." (27, 23, 19)
- v29: "Learn on Hacktivity.co.uk." (26). Suppressed on the plate; keep the `.srt` cue

## Cards and chips

| Shot | Style | Text (characters) |
|---|---|---|
| open | `ca-open` | Fake downloads and checks / Quayholt Insurance |
| red_card | `ca` chapter, attack | Title "You build the trap" (18). No body |
| blue_card | `ca` chapter, defend | Title `"Now you're the\none browsing"` (14, 12). No body |
| lesson | `ca` chapter, defend, `"reveal": { "at": [2.0] }` | Title "Close it. Report it." (20). Body, on at 55.8 s: `"No real check needs\nyour keyboard"` (19, 13); 5.0 s on screen |
| also | `ca-close`, stage 1 | Fake downloads and checks / "Also inside:" (12) / chips, text only, stacked in 9:16: "Fake update pages" (17), "Fake alarm screens" (18), "Files named .pdf.exe" (20) |
| close | `ca-close`, stage 2 | plate "Learn on Hacktivity.co.uk" (25) |

The open and close title "Fake downloads and checks" is 25 characters.

"Also inside" sources: fake update pages, def `:123` and the page at def `:259`–`:278` ("That 'update' came from a web page, not your browser."); fake alarm screens, att `:225` ("A full-screen alarm with a phone number to call"); files named .pdf.exe, def `:388` ("Fernside_pricelist.pdf.exe has finished downloading. Open file?"). These three are the "downloads" half of the title, which the cut does not film. A fourth, "Browser extensions" (att `:226`), is held back to keep the row at three. No VO refers to the chips.

Seat labels: left `ATTACKER`, right `AT YOUR DESK`. Corner chips: `A PAGE AT WORK` (14), `BUILD THE PAGE` (14), `THE FAKE` (8), `THE REAL ONE` (12).

## Framing per aspect

| Shot | 16:9 | 9:16 | 1:1 | Note |
|---|---|---|---|---|
| hook, office | 1 | 1.125 | 1 | room shots centred on Darren; game bar masked (M11) |
| topic, fake_page | 2, centred from the take's card marks | 1.125 (`t06b`) | 2 (`t06b`) | the address bar, padlock and heading in frame in both stages |
| build | 2 | 1.125 (`t03b`) | 2 (`t03b`) | the builder's count of giveaways and Score rows are already hidden in the take |
| lands | 2, centred on the To line and Send | 1.125 (`t02b`) | 2 (`t02b`) | frame check: the seeded "Authorised exercise: Quayholt Insurance" row, its sender "Red team lead" and the account name "Red-team analyst" must be outside the window (S2); retake with them hidden if not |
| real_check | 2 | 1.125 (`t05b`) | 2 (`t05b`) | address bar, padlock, heading and tick box |

## Takes

### Existing, reused

| Take | Shot | Window (trimmed s) | Note |
|---|---|---|---|
| `t03_fake_check_builder` (`t03b`) | build | 6.0–12.6 | take is 15.04 s |
| `t02_attack_run` (`t02b`) | lands | Send minus 0.8 to plus 2.6 | take the Send time from the take's `send` mark; the reply arrives 7.07 s after Send, well outside |
| `t05_pages_list_runB` (`t05b`) | real_check | 11.9–16.9 | card at 11.716; take ends 17.17, so the out-point has 0.27 s of take left. If the card is still animating at 11.9, the shot is short of footage: retake with a 7 s hold |
| `t07_darren_prompt` | hook, fallback only | 5.29–9.59 | D1 at 5.585 |

Needs-stand and the water cooler: **ca10 hardcodes its use points** (cooler at att `:1498`–`:1508`, def `:747`–`:758`). Anjali's thirst decays at 30 a minute (att `:1252`), so she walks to the cooler during room takes. `t07_darren_prompt` was recorded before the needs-stand fix: if Anjali is at the cooler in its window, her standing spot may have shifted since. That is why the hook's primary source is the new `t07d`, recorded on the current build, with `t07` as fallback only after a frame comparison. `t09_darren_cooler` (Darren at the cooler) is affected too and is not used. Darren's own thirst decay is 0.01 in the attack scenario (att `:1332`), so he stays at his workstation.

Not used: `t01_anjali_hook`, `t04_niamh_flip`, `t05_pages_list_runA`, `t07b`, `t07c`, `t09`.

### New takes

**`t07d_darren_shall_i`** (one room take for both the hook and the office beat, so the two match). Copy `t07_darren_prompt.mjs`.

- Entry state as `t07`: defend complete, `kit_defend_done` true, percent 100, `kit_quiet` true. Press Look up.
- D1 plays about 1.5 s after the press, D2 about 5.5 s after (it queues behind D1). Record through D2 and stop when the choice menu appears. Do not click.
- Marks: `d1_start`, `d2_start`, audio ends for both by `silencedetect`, `menu-up`, and a `frame:` mark on the last frame before the menu. The office out-point must be before `menu-up`.
- If D2's audio is not cached, it has to be voiced before the take. This script does not ask for that; it goes to the owner as question 4.

**`t06_fake_check_page` and `t06b` narrow.** Copy `t05_pages_list.mjs` and remove its guard that throws on "Press Windows", "Ctrl + V" or "paste".

- Entry state as `t05`: defend panel open, `phish_order_colleague_attempts=1`.
- Open the row "From a bookmark: Fernside Catering order portal" at 09:15 or whichever row carries the fake check (id `e10_fake_check`), not the 09:20 genuine page.
- Stage A: one injected stylesheet hides the card body and the verdict buttons, hints and tally. Hold 8.5 s. Mark `stage-a`, card box.
- Stage B: remove only the body rule. Hold 8.0 s. Mark `stage-b`, card box. Press nothing.
- Never on screen: a verdict, feedback, the "what you noticed" chips, a count.

## Notes for the edit

- Beats 3 and 8 are the same page; the difference is that beat 8 shows the three steps. Keep the same crop so the viewer recognises it.
- The lesson card follows Darren's "Shall I?" directly.
- `also` and `close` are two stages of one close card.
- Re-run every gate after voicing; a clip over its gate is swapped for its reserve.
- Never on screen: the brief panel, the seeded "Authorised exercise" email, a verdict or feedback, a count or tally, the builder's giveaway count, Darren's choice menu, the "What the pasted line did" panel, the debrief.
- `.srt`: one cue per voiced line and four cast cues.

## Owner questions

1. **Withdraw the shipped finals?** The 25 Nov v1.1 finals are replaced by this cut. Withdraw when the new finals land?
2. **Showing the three steps.** Beat 8 shows "Press Windows + R, Ctrl + V, Enter" and the narrator says what they do. The earlier takes were written to refuse that text. The page never shows the command, and the steps are the thing staff need to recognise. Show them? Default: yes.
3. **Downloads.** The title says downloads and the cut films none; they are the three "Also inside" chips. With option B of the rules (chips over footage) the .pdf.exe prompt, the fake update and the alarm page would each get a 0.6 s shot from one new take. Wanted?
4. **Darren's second line.** The ending depends on "It says press Windows and R, then paste and press Enter. It's off my bookmarks. Shall I?" It has never been recorded and its audio may not be cached. If it is not, may it be voiced?
5. **"Trap".** The red card says "You build the trap". Alternative: "You build the fake".

## Episode text changes requested

No scenario file is edited by this script. All are kept out of frame meanwhile.

| # | File:line | Text now | Request |
|---|---|---|---|
| 1 | att `:5`, `:545`; def `:5`, `:452`; `mission.json:3` | "You're on an authorised exercise at Quayholt Insurance... First you're on the red team" | Reword in the attacker's terms |
| 2 | att `:777`–`:783` (seeded email) | sender "Red team lead", subject "Authorised exercise: Quayholt Insurance", "In scope: this inbox and the colleague listed on it." | Rename and reword |
| 3 | att `:746` | account name "Red-team analyst" | Rename |
| 4 | att ink `:56` | Niamh: "Welcome back to the Quayholt exercise." | Voiced line; reword only with a re-voice. Not in this cut |
| 5 | att `:783` against att `:265` | the seeded email is reported to say no command is ever shown, while the page shows its three steps | Check the wording; not verified by this script |
