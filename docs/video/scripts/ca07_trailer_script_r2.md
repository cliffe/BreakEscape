# ca07 trailer script, round 2 (Cloned voices)

Status: script round 2, 27 Nov 2026, first draft. **Review round R1 has not been run yet** (two passes, sell/truth and timing/rules, are owed before this goes to the owner). Not voiced, not captured, not rendered. Written to `docs/video/recipes/ca-trailer-rules.md`; layout follows `ca16_trailer_script_r2.md`. Length 70.3 s.

**This replaces a shipped trailer.** The v3.1 finals exported on 25 Nov (hacktivity-videos fd08a86) came from `ca07_trailer_script.md` and `tools/video/edits/ca07_trailer_r1.json`. This script replaces that cut; the old finals stay up until the owner withdraws them (question 1).

Scenario files read at bed0014e2: `scenarios/ca07_voice_ceo/scenario.json.erb` ("att"), `scenarios/ca07_voice_ceo_defend/scenario.json.erb` ("def"), `scenarios/_office_kit/ink/graham_whitfield_ambient.ink` ("graham").

## The thread, in one sentence

A scammer copies the boss's voice and rings finance for a payment, so the voice proves nothing and you ring back on a number you already hold.

## What changes from the shipped cut, and why

| Shipped cut | This script | Why (rule) |
|---|---|---|
| Topic line "A voice you know can be faked on a live call." then "This episode: cloned voices." over a list | One sentence that says who does what and what it costs: "Someone copies your boss's voice and rings finance for a payment." | T1 |
| 7.6 s on the research page and 7.6 s on the email builder | No research shot; 4.2 s of builder | T9: the title is voices and the footage was the email builder |
| The call is heard only in the last shot, as a cliffhanger after "Then a colleague asks." | The cloned voicemail is opened in the second half, and Graham's live call is answered by the narrator | T9, T7 |
| No lesson; "Whose voice it is matters less than what it asks." | "A voice proves nothing. Ring back on a number you already hold." | T2, T10 |
| "Now take the other seat at the kiosk..." (Agnieszka, 6.9 s) | Cut | T8 ("the other seat at the kiosk") |
| "Three voicemails and two emails to sort." over a list with "0 of 5 sorted" | Cut; no tally in frame | T8, S7 |
| Close: "Play the attack, learn to stop it, on Hacktivity.co.uk." | "The only..." line, an "Also inside" row, then "Learn on Hacktivity.co.uk." | S4, S5, W3 |
| Captions up to 33 characters; VO fitted at 2.3 words/s | Every caption line 28 or under; gates at 0.57 s a word | M5, M3 |

Kept: Graham's two lines, the owner's v4 wording and its voiced clip, the music bed.

Music: as `ca07_trailer_r1.json`. PeaceFolk "Quiet Reflection", start 91.43 s, gain -5 dB, fade out 2.5 s, duck -10 dB under VO. `music.length` and `length` become 70.3. Cuts sit on the 0.1 s script grid, as the shipped cut and the ca16 model; snapping to the beat grid is for the edit stage (M10, see timing review).

## Beat table

| # | Time (s) | Dur | Shot | On screen | How it serves the thread | Narrator | Game voice |
|---|---|---|---|---|---|---|---|
| 1 | 0.0–3.4 | 3.4 | hook | `t01_graham_call`, in = G1 audio start (5.539) minus 0.3 s. Graham at his desk with a call on hold. Game bar masked, burned caption | the call arrives | none | Graham: "Ravinder's on the line, from his mobile." |
| 2 | 3.4–8.9 | 5.5 | open | `ca-open`: Cloned voices / Brightwell Foods | title | **v1** | none |
| 3 | 8.9–15.9 | 7.0 | topic | `t04_finance_line.listonly`, 1.5–8.5 s, cropped to the three voicemail rows; the header and any count out of frame. Chip `FINANCE OFFICE` | names the threat over the calls themselves | **v20** | none |
| 4 | 15.9–18.9 | 3.0 | red_card | Chapter card, attack colour, title only: "You're the scammer" | seat change | **v21** | none |
| 5 | 18.9–23.1 | 4.2 | build | `t02_attack_run`, from `mail-open` (23.439): the compose pane, From filling in as the chief executive. Inbox list, the ask text and the red-flag lines out of frame. Chip `THE EMAIL` | the email exists to make the call believable | **v4** (voiced) | none |
| 6 | 23.1–28.9 | 5.8 | lands | `t02_attack_run`, Send (41.094) minus 1.2 s to plus 4.6 s: Send click, then the result panel headed "He would take the call". Ends before Tom's reply | what the scammer asks for | **v23** | none |
| 7 | 28.9–32.9 | 4.0 | blue_card | Chapter card, defend colour, title only: "Now it's your phone" | seat change | **v24** | none |
| 8 | 32.9–39.3 | 6.4 | voicemail | New take `t05_cloned_card`: the voicemail from "07700 900771 (not in your contacts)" opened; header, waveform and the transcript's first line only ("Hi, it's Ravinder. I'm on a borrowed phone, mine's died, so don't bother trying my mobile."). Verdict buttons hidden. Chip `A VOICEMAIL` | the copied voice, on the finance phone | **v25** | none |
| 9 | 39.3–44.5 | 5.2 | email | Same take: the email "Need this paid today" opened; subject and From line only, body hidden. Chip `THEN AN EMAIL` | the backing email from beat 5, now arriving | **v26** | none |
| 10 | 44.5–51.9 | 7.4 | office | `t01_graham_call`, in = G2 audio start (11.117) minus 0.3 s. Graham turns with the question. Cut before the choice menu. Three timed captions | the live call, and the question | none | Graham: "Sounds just like him. Ashcarr Haulage have changed bank, and he wants them paid today. Go ahead?" |
| 11 | 51.9–59.5 | 7.6 | lesson | Chapter card, defend colour: "A voice proves nothing", then a body line "Ring back on a number / you already hold" | the answer to Graham | **v27** (the lesson) | none |
| 12 | 59.5–66.5 | 7.0 | also | `ca-close` stage 1: Cloned voices / "Also inside:" and three chips (see Cards) | breadth | **v28** | none |
| 13 | 66.5–70.3 | 3.8 | close | `ca-close` stage 2: plate "Learn on Hacktivity.co.uk" | CTA | **v29** | none |

Total 70.3 s: 3.4 + 5.5 + 7.0 + 3.0 + 4.2 + 5.8 + 4.0 + 6.4 + 5.2 + 7.4 + 7.6 + 7.0 + 3.8. Hook 3.4 s (limit 5.0). Research plus builder footage: 4.2 s (T9 figure: 6 s).

T4 pair: the first-half trick is a cloned call backed by an email in the boss's name (v4). The defend half opens on a voicemail in the boss's voice (beat 8), followed by the email that backs it (beat 9).

T9, this episode's own image: the voice. It appears three times: Graham's "from his mobile" (hook), the voicemail card that says "Hi, it's Ravinder" from a stranger's number (beat 8), and Graham's "Sounds just like him" (beat 10). No cloned voice is heard, because the episode has no voicemail audio; the trailer never says the viewer hears one.

## VO table

Voice: Sulafat, ca15 style. Rate read = words x 0.57 s. Stops read = words x 0.495 s + 0.3 s for each internal stop. The longer governs. Each line starts 0.2 s after its cut (v29: 0.3 s). Gate = cut minus line end; pass at 0.3 s or more.

| id | Text | Words | Stops | Rate read (s) | Stops read (s) | Governs | Shot, start (s) | End (s) | Cut (s) | Gate (s) | Pass | State |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| v1 | Hacktivity Cyber Aware: Security awareness training you can play. | 9 | 1 | 5.112 measured | n/a | measured | open, 3.5 | 8.61 | 8.9 | 0.29 | see note | voiced (shared clip, `~/video-takes-local/ca16/vo/Sulafat_v2/trim/v1.mp3`) |
| v20 | Someone copies your boss's voice and rings finance for a payment. | 11 | 0 | 6.27 | 5.45 | rate | topic, 9.1 | 15.37 | 15.9 | 0.53 | pass | to voice; reserve |
| v21 | First, you're the scammer. | 4 | 1 | 2.28 | 2.28 | either | red_card, 16.1 | 18.38 | 18.9 | 0.52 | pass | to voice |
| v4 | Write a phishing email to back up a cloned call. | 10 | 0 | 3.48 measured | n/a | measured | build, 19.1 | 22.58 | 23.1 | 0.52 | pass | voiced, take 1 (`~/video-takes-local/ca07/vo/Sulafat_v2/trim/v4.mp3`) |
| v23 | Ask for a payment today, and keep it quiet. | 9 | 1 | 5.13 | 4.76 | rate | lands, 23.3 | 28.43 | 28.9 | 0.47 | pass | to voice; reserve |
| v24 | Now the call comes to you. | 6 | 0 | 3.42 | 2.97 | rate | blue_card, 29.1 | 32.52 | 32.9 | 0.38 | pass | to voice; reserve |
| v25 | It sounds like him, from a number you don't know. | 10 | 1 | 5.70 | 5.25 | rate | voicemail, 33.1 | 38.80 | 39.3 | 0.50 | pass | to voice; reserve |
| v26 | Then an email arrives to back it up. | 8 | 0 | 4.56 | 3.96 | rate | email, 39.5 | 44.06 | 44.5 | 0.44 | pass | to voice; reserve |
| v27 | A voice proves nothing. Ring back on a number you already hold. | 12 | 1 | 6.84 | 6.24 | rate | lesson, 52.1 | 58.94 | 59.5 | 0.56 | pass | to voice |
| v28 | The only security awareness training where you play the attacker first. | 11 | 0 | 6.27 | 5.45 | rate | also, 59.7 | 65.97 | 66.5 | 0.53 | pass | to voice once for the batch |
| v29 | Learn on Hacktivity.co.uk. | 3 | 0 | 2.40 est. | n/a | see note | close, 66.8 | 69.20 | 70.3 | 1.10 | pass | to voice once for the batch |

v1 note: the open card is 5.5 s and the measured clip 5.112 s. Starting at 3.5 (0.1 s after the cut, as ca16 starts it 0.02 s after) leaves 0.29 s, 0.01 s under the gate. Fix applied in the edit: start v1 at 3.48, gate 0.31 s. The hook's last word ends at 3.08 s (see cast lines), 0.40 s before it.

v29 note: the address reads long. ca16's line ending on the same address ran 0.48 s over its estimate, so 3 words x 0.57 = 1.71 s is not trusted; 2.40 s is the planning figure and 3.2 s the maximum clip.

Nine lines to voice (v20, v21, v23 to v29), two reused (v1, v4). v28 and v29 are the same text in every trailer of the batch, so they are voiced once and shared, like v1.

Reserve lines (swap, never trim):

| id | Reserve wording | Words | Governing read (s) | Gate with reserve (s) | Caption |
|---|---|---|---|---|---|
| v20 | Someone copies your boss's voice and rings finance. | 8 | 4.56 | 2.24 | "Someone copies your boss's\nvoice and rings finance." |
| v23 | Ask for a payment today. Keep it quiet. | 8 | 4.56 | 1.04 | "Ask for a payment today.\nKeep it quiet." |
| v24 | Now it's your phone. | 4 | 2.28 | 1.52 | "Now it's your phone." |
| v25 | It sounds like him. The number is new. | 8 | 4.56 | 1.64 | "It sounds like him.\nThe number is new." |
| v26 | Then an email backs it up. | 6 | 3.42 | 1.58 | "Then an email\nbacks it up." |

v27 and v28 have no reserve: v27 is the lesson and v28 is fixed. If v27 comes back over 7.1 s, the lesson card is lengthened in a new revision and every later cut recomputed.

Cast lines (no narrator over either):

| Shot | Line | Audio in take (s) | In shot | Ends before cut |
|---|---|---|---|---|
| hook | G1, 2.68 s | 5.539–8.219 | 0.30–2.98, tail to 3.08 | 0.32 s |
| office | G2, 6.76 s | 11.117–17.877 | 0.30–7.06 | 0.34 s |

`t01` ends at 19.437 s, so the office out-point (18.217) is inside the take. Confirm both speech ends with `silencedetect` at -40 dB before the edit; the marks have run late on other takes.

Attacker-side lines in the first half (S2 needs two): v4 "Write a phishing email..." and v23 "Ask for a payment today, and keep it quiet." Both imperative.

Sources (T11):

- v20: att `:5` (brief: "the email in his name that would go with a cloned-voice call, pushing accounts payable to release an urgent payment"); att `:416` ("built the voice from recordings of him speaking in public").
- v21: the learner writes and sends the attacker's email (att `:527`–`:556`, mail slots), so the seat exists (S3).
- v4: owner's wording, 24 Nov (`docs/video/logs/ca07_VIDEO_LOG.md`).
- v23: att `:550`, the ask the learner can pick: "Release it today, and keep it between us until I'm back and can explain."
- v24: att `:390` flip heading "Now it lands on you"; def `:84` ("You're covering the finance office's phone and inbox").
- v25: def `:132`–`:146`, the voicemail from "07700 900771 (not in your contacts)" that opens "Hi, it's Ravinder."
- v26: def `:214` ("Need this paid today"); def `:306` ("A voice that sounds like the boss, backed by an email that agrees").
- v27: att `:412` ("Ringing back on a number you already hold, and treating the voice as no proof at all, is where the chain breaks"); Graham's own "A voice on the phone proves nothing by itself." (graham `:32`).
- Hook and office: att `:1072`, `:1079`.

## Burned captions

Each line at most 28 characters in every aspect; counts in brackets. Narrator captions go in `vo[].caption`; cast captions in `lines[].text` with `"caption_breaks": true` and no `speaker`.

- hook: "Ravinder's on the line,\nfrom his mobile." (23, 16)
- v1: as the shared clip's caption
- v20: "Someone copies your boss's\nvoice and rings finance\nfor a payment." (26, 23, 14)
- v21: "First, you're the scammer." (26)
- v4: "Write a phishing email\nto back up a cloned call." (22, 25)
- v23: "Ask for a payment today,\nand keep it quiet." (24, 18)
- v24: "Now the call comes to you." (26)
- v25: "It sounds like him, from a\nnumber you don't know." (26, 22)
- v26: "Then an email arrives\nto back it up." (21, 14)
- office, three timed entries: "Sounds just like him." (21); "Ashcarr Haulage\nhave changed bank," (15, 18); "and he wants them\npaid today. Go ahead?" (17, 20)
- v27: "A voice proves nothing.\nRing back on a number\nyou already hold." (23, 21, 17). Suppressed on the card, which shows the same words; keep the `.srt` cue
- v28: "The only security awareness\ntraining where you play\nthe attacker first." (27, 23, 19)
- v29: "Learn on Hacktivity.co.uk." (26). Suppressed on the plate; keep the `.srt` cue

Caption size is set in the edit layer, not here.

## Cards and chips

| Shot | Style | Text (characters) |
|---|---|---|
| open | `ca-open` | Cloned voices / Brightwell Foods |
| red_card | `ca` chapter, attack | Title "You're the scammer" (18). No body |
| blue_card | `ca` chapter, defend | Title "Now it's your phone" (19). No body |
| lesson | `ca` chapter, defend, `"reveal": { "at": [2.4] }` | Title "A voice proves nothing" (22). Body, on at 54.3 s as the voice reaches it: `"Ring back on a number\nyou already hold"` (21, 16). The body has 5.2 s on screen |
| also | `ca-close`, stage 1 | Cloned voices / "Also inside:" (12) / chips, text only, stacked one to a line in 9:16: "Faked caller numbers" (20), "Bank-change requests" (20), "When the call is real" (21) |
| close | `ca-close`, stage 2 | plate "Learn on Hacktivity.co.uk" (25) |

"Also inside" sources: faked caller numbers, def `:84` ("Caller ID can be faked, so the number on the screen alone doesn't prove who is calling") and att `:421`; bank-change requests, def `:251` and `:265` (the Marsh End Eggs change, "checked the safe way"); when the call is real, def `:105`–`:131` (Ravinder's genuine voicemail from the train). No VO refers to the chips. The rules table's "'Keep it between us'" chip is not used: v23 already says "keep it quiet", and a chip may not repeat what the cut features.

Seat labels: left `SCAMMER`, right `FINANCE`. Corner chips: `FINANCE OFFICE` (14), `THE EMAIL` (9), `A VOICEMAIL` (11), `THEN AN EMAIL` (13). None is a game term.

## Framing per aspect

Whole-multiple scales only; no push-ins. 9:16 and 1:1 use the narrow takes where they exist.

| Shot | 16:9 | 9:16 | 1:1 | Note |
|---|---|---|---|---|
| hook, office | 1 | 1.125 | 1 | room shots, centred on Graham; the game bar is masked and the caption burned (M11) |
| topic | 2, centred on the three voicemail rows | 1.125 (`t04b` list) | 2 (`t04b`) | frame check: no header, no count, and the stranger's number row is in frame but not singled out |
| build | 2, centred on the compose pane | 1.125 (`t02b`) | 2 (`t02b`) | frame check: the seeded inbox row "Authorised exercise: Brightwell Foods (finale)" from "Red team lead" must be out of the window (S2). If no window at 2 clears it, retake with the inbox list hidden |
| lands | 2, centred on the result panel | 1.125 (`t02b`) | 2 (`t02b`) | heading "He would take the call" in frame |
| voicemail, email | 2 | 1.125 (`t05b`) | 2 (`t05b`) | centre from the take's card marks |

## Takes

### Existing, reused

| Take | Shot | Window (trimmed s) | Note |
|---|---|---|---|
| `t01_graham_call` | hook | 5.24–8.64 | G1 |
| `t01_graham_call` | office | 10.82–18.22 | G2; out is before the choice menu, confirm by frame |
| `t04_finance_line.listonly` (`t04b` narrow) | topic | 1.5–8.5 | list held 8 s; tally already hidden in the take |
| `t02_attack_run` (`t02b` narrow) | build | 23.44–27.64 | from `mail-open` |
| `t02_attack_run` (`t02b` narrow) | lands | 39.89–45.69 | `landed` at 41.159; `flip-up` is 45.610, so check the last 0.1 s by frame and pull the window 0.15 s earlier if the flip shows |

Needs-stand check: `t01` is a room shot in the attack scenario, where Gwen Pritchard's home point is by the coffee station (att `:951`–`:956`; her chatter is "Anyone for a brew?"). If she is in frame at the machine in either `t01` window, the needs-stand fix may have moved where she stands; look at one frame from each window against the current build and retake `t01` if they differ. Graham's caffeine decay is 0.01 a minute in the attack scenario (att `:1040`), so he stays at his desk.

Not used: `t03_agnieszka_flip`, `t04_finance_line` run B (the genuine card).

### New take

**`t05_cloned_card` and `t05b_cloned_card_narrow`.** Copy `t04_finance_line.mjs`.

- Entry state: the `t04` seed (`--set episode_e7_voice_ceo_state={"done":["brief","osint","write","flip"]} --set phish_ceo_voice_target_attempts=1`), finance-line panel open.
- One injected stylesheet (`!important`): hide the tally and header count as `t04`, the verdict buttons and their hints, every transcript line of the cloned voicemail after the first, and the body of the "Need this paid today" email.
- Open the row "07700 900771 (not in your contacts)". Hold 7.5 s. Marks: `card-open`, card box, `frame:card`.
- Back to the list, open "Need this paid today". Hold 6.5 s. Marks: `email-open`, header box, `frame:email`.
- Press nothing else. Never on screen: a verdict, feedback, the genuine cards.

The voicemail's first line is the tell and is shown on purpose (S7). The rest of the transcript and the email body are a worked lure and stay hidden.

## Notes for the edit

- The lesson card follows Graham's "Go ahead?" with no gap: the narrator answers him. Do not put a beat between them.
- `also` and `close` are two stages of one close card; the title stays put across the cut.
- Re-run every gate on the trimmed clips after voicing. A clip over its gate is swapped for its reserve.
- Never on screen: the brief panel, the seeded "Authorised exercise" email and its sender, the ask template text, the email body in either half, a verdict or feedback, a count or tally, Graham's choice menu, the debrief.
- `.srt`: one cue per voiced line and four cast cues.

## Owner questions

1. **Withdraw the shipped finals?** The 25 Nov v3.1 finals are replaced by this cut. Withdraw them when the new finals land, or sooner?
2. **Seat word.** The red card and v21 say "scammer" ("First, you're the scammer."). The fixed "The only..." line says "attacker". Keep "scammer" for the episode's own lines, or use "attacker" throughout?
3. **Hook.** Graham's "Ravinder's on the line, from his mobile." (3.4 s) opens. The alternative is the first sentence of his second line, "Sounds just like him." (about 1.3 s), which is more plainly about voices and then repeats in beat 10. Default: the first.
4. **Show the answer as an action.** After "Go ahead?" the episode offers "Hang up. Ring Ravinder on his saved mobile, and Ashcarr on the number on file." and Graham replies "You're right. I'll hang up and ring them both myself." Filming that pick would add about 5 s (75.3 s, over the limit unless the email beat goes). Default: the narrator answers.
5. **No cloned voice is heard.** The episode's voicemails are transcripts with a waveform. A trailer called "Cloned voices" would be stronger with five seconds of one playing. That needs voicemail audio in the episode first. Wanted?
6. **Topic footage.** v20 plays over the list of three voicemails. If the crop cannot clear the header, the fallback is Graham at his desk with the call on hold (`t01`, 8.3–11.0), which is 2.7 s and would need the topic line cut to its reserve.

## Episode text changes requested

No scenario file is edited by this script. All are kept out of frame meanwhile.

| # | File:line | Text now | Request |
|---|---|---|---|
| 1 | att `:5` and `:389` (briefs); `mission.json:3` | "You're on an authorised exercise at Brightwell Foods... First you're on the red team" | Reword in the scammer's terms, for example "First you play the scammer" |
| 2 | att `:593`–`:599` (seeded email) | sender "Red team lead", subject "Authorised exercise: Brightwell Foods (finale)", body "In scope: this inbox and the people on it" | Rename the sender and subject; drop "In scope" |
| 3 | def `:298` (brief) | "authorised exercise" | As row 1 |
