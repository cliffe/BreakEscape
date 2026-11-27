# ca07 trailer script, round 3 (Cloned voices)

Status: script round 3, 27 Nov 2026. Round 2 had review R1 (sell and truth: 0 Blocker, 4 Major, 8 minor; timing and rules: 1 Blocker, 4 Major, 9 minor); every finding is answered in "R1 dispositions" at the end. Not voiced, not captured, not rendered. Written to `docs/video/recipes/ca-trailer-rules.md`. Length 73.736 s (175 beats).

**This replaces a shipped trailer.** The v3.1 finals exported on 25 Nov (hacktivity-videos fd08a86) came from `ca07_trailer_script.md` and `tools/video/edits/ca07_trailer_r1.json`. They stay up until the new finals are exported (question 1).

Scenario files read at 284e2624e: `scenarios/ca07_voice_ceo/scenario.json.erb` ("att"), `scenarios/ca07_voice_ceo_defend/scenario.json.erb` ("def"), `scenarios/_office_kit/ink/graham_whitfield_ambient.ink` ("graham"). Take marks and audio measured from `~/video-takes-local/ca07/takes/` on 27 Nov (`silencedetect` at -40 dB for speech).

## The thread, in one sentence

A scammer copies the boss's voice and rings finance for a payment, so the voice proves nothing and you ring back on a number you already hold.

## What this cut does

- One sentence says the threat over the finance phone's own list of calls.
- The scammer's half is short: write the email in the boss's name, then watch finance reply "I'll release it now and keep it quiet".
- The defender's half opens on the same trick arriving: a voicemail that sounds like the boss and says not to ring him, then the email that backs it.
- Graham takes the live call and asks "Go ahead?". The viewer sees the tempting wrong answer, the right one picked, and Graham act on it. The narrator then gives the principle.
- Close: "The only..." line over an "Also inside" row, then "Learn on Hacktivity.co.uk".

Music: as `ca07_trailer_r1.json`. PeaceFolk "Quiet Reflection", start 91.43 s, gain -5 dB, fade out 2.5 s, duck -10 dB under VO. `music.length` and `length` become 73.736; the track position at the end is 165.17 s of 168.56 s.

Beat grid: 142.4 bpm, one beat = 60 / 142.4 = 0.42135 s. Every cut is a whole number of beats from the start (M10). Times below are beats x 0.42135, rounded to the millisecond.

## Beat table

| # | Beats | Time (s) | Dur (s) | Shot | On screen | How it serves the thread | Narrator | Game voice |
|---|---|---|---|---|---|---|---|---|
| 1 | 0–7 | 0.000–2.949 | 2.949 | hook | `t01r_graham_call` (retake). In = G1 speech start minus 0.3 s. Graham at his desk, the call on hold; his line is in the game's speech bubble | the call arrives | none | Graham: "Ravinder's on the line, from his mobile." |
| 2 | 7–21 | 2.949–8.848 | 5.899 | open | `ca-open`: Cloned voices / Brightwell Foods | title | **v1** | none |
| 3 | 21–38 | 8.848–16.011 | 7.163 | topic | New take `t04c_finance_line_listonly_narrow`: the finance phone's list, five rows, the count and step tabs hidden. Chip `FINANCE OFFICE` | names the threat over the calls themselves | **v20** | none |
| 4 | 38–45 | 16.011–18.961 | 2.949 | red_card | Chapter card, attack colour, title only: "You're the scammer" | seat change | **v21** | none |
| 5 | 45–55 | 18.961–23.174 | 4.213 | build | New take `t02c_attack_reply`: the compose pane, From filling in as the chief executive (name, then address). "Send as" line hidden. Chip `THE EMAIL` | the email exists to make the call believable | **v4** (voiced) | none |
| 6 | 55–69 | 23.174–29.073 | 5.899 | lands | Same take: Tom Reilly's reply open, sender, subject and the one line "Of course, I'll release it now and keep it quiet until you're back." Chip `FINANCE REPLIES` | the scam works on a person, in his own words | **v23** | none |
| 7 | 69–76 | 29.073–32.022 | 2.949 | blue_card | Chapter card, defend colour, title only: "Now it's your phone" | seat change | **v24** | none |
| 8 | 76–91 | 32.022–38.343 | 6.320 | voicemail | New take `t05_cloned_card`: the voicemail from "07700 900771 (not in your contacts)" opened; header, waveform and the transcript's first line only ("Hi, it's Ravinder. I'm on a borrowed phone, mine's died, so don't bother trying my mobile."). Verdict buttons hidden. Chip `A VOICEMAIL` | the copied voice, and the scammer blocking the ring-back | **v25** | none |
| 9 | 91–101 | 38.343–42.556 | 4.213 | email | Same take: the email "Need this paid today" opened; subject and From line only, body hidden. Chip `THEN AN EMAIL` | the same trick as beat 5, now arriving | **v26** | none |
| 10 | 101–118 | 42.556–49.719 | 7.163 | office | `t01r_graham_call`. In = G2 speech start minus 0.3 s. Graham turns with the question; the line pages through his speech bubble | the live call, and the question | none | Graham: "Sounds just like him. Ashcarr Haulage have changed bank, and he wants them paid today. Go ahead?" |
| 11 | 118–131 | 49.719–55.197 | 5.478 | pick | New take `t06_graham_pick`: the two answers in frame ("Hang up. Ring Ravinder on his saved mobile, and Ashcarr on the number on file." and "Go ahead. It's his own mobile on the screen, so it's him."), the first picked at 1.5 s, then Graham's reply | the viewer plays the answer | none | Graham: "You're right. I'll hang up and ring them both myself." |
| 12 | 131–149 | 55.197–62.781 | 7.584 | lesson | Chapter card, defend colour: "A voice proves nothing", then the body "Ring back on a number / you already hold" | the principle behind the pick | **v27** (the lesson) | none |
| 13 | 149–166 | 62.781–69.944 | 7.163 | also | `ca-close`, stage 1: Cloned voices / "Also inside:" and three chips | breadth | **v28** | none |
| 14 | 166–175 | 69.944–73.736 | 3.792 | close | `ca-close`, stage 2: plate "Learn on Hacktivity.co.uk" | CTA | **v29** | none |

Total 175 beats = 73.736 s (7 + 14 + 17 + 7 + 10 + 14 + 7 + 15 + 10 + 17 + 13 + 18 + 17 + 9). Hook 2.949 s (limit 5.0). No shot over 4 s is without a narrator or cast line (S1).

T4 pair: the first-half trick is an email in the boss's name written to back a cloned call (v4). The defend half opens on a voicemail in the boss's voice (beat 8) and the email that backs it (beat 9). They are two different emails built on one trick; no line says the viewer wrote the second.

T9, this episode's own image: the voice. Graham's "from his mobile" (hook), the voicemail that says "Hi, it's Ravinder" from a stranger's number (beat 8), Graham's "Sounds just like him" (beat 10). No cloned voice is heard, because the episode's voicemails are transcripts with a waveform; the trailer never says the viewer hears one. Builder footage (the compose pane) is 4.213 s against the 6 s guide. Counting beat 6 as well, the mail client is on screen for 10.112 s; beat 6 is the victim's reply, not the builder, and it is the half's pay-off.

S6, the choice in frame (beat 11): the wrong answer is "Go ahead. It's his own mobile on the screen, so it's him." (graham `:92`). A sensible person could pick it, because the caller's number does show as Ravinder's saved mobile (att `:416`, `:421`); it is also what the hook's "from his mobile" sets up.

## VO table

Voice: Sulafat, ca15 style. Rate read = words x 0.57 s. Stops read = words x 0.495 s + 0.3 s for each internal stop. The longer governs. Each line starts 0.2 s after its cut (v1: 0.1 s; v29: 0.3 s). Gate = cut minus line end; pass at 0.3 s or more. Max clip = the longest voiced clip that still leaves 0.3 s.

| id | Text | Words | Stops | Rate read (s) | Stops read (s) | Governs (s) | Shot, start (s) | End (s) | Cut (s) | Gate (s) | Max clip (s) | State |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| v1 | Hacktivity Cyber Aware: Security awareness training you can play. | 9 | 1 | 5.13 | 4.755 | 5.112 measured | open, 3.049 | 8.161 | 8.848 | 0.687 | 5.499 | cached, shared: `~/video-takes-local/ca16/vo/Sulafat_v2/trim/v1.mp3` (5.112 s, 1.76 words/s) |
| v20 | Someone copies your boss's voice and rings finance for a payment. | 11 | 0 | 6.27 | 5.445 | 6.27 rate | topic, 9.048 | 15.318 | 16.011 | 0.693 | 6.663 | to voice; reserve |
| v21 | First, you're the scammer. | 4 | 1 | 2.28 | 2.28 | 2.28 | red_card, 16.211 | 18.491 | 18.961 | 0.469 | 2.449 | to voice; reserve |
| v4 | Write a phishing email to back up a cloned call. | 10 | 0 | 5.70 | 4.95 | 3.480 measured | build, 19.161 | 22.641 | 23.174 | 0.533 | 3.713 | cached: `~/video-takes-local/ca07/vo/Sulafat_v2/trim/v4.mp3` (3.480 s, 2.87 words/s, under the 3.0 cap) |
| v23 | Ask for a payment today, and keep it quiet. | 9 | 1 | 5.13 | 4.755 | 5.13 rate | lands, 23.374 | 28.504 | 29.073 | 0.569 | 5.399 | to voice; reserve |
| v24 | Now it's your phone. | 4 | 0 | 2.28 | 1.98 | 2.28 rate | blue_card, 29.273 | 31.553 | 32.022 | 0.469 | 2.449 | to voice; reserve |
| v25 | Sounds like Ravinder, your boss, and says don't ring him. | 10 | 2 | 5.70 | 5.55 | 5.70 rate | voicemail, 32.222 | 37.922 | 38.343 | 0.420 | 5.820 | to voice; reserve |
| v26 | Then an email backs it up. | 6 | 0 | 3.42 | 2.97 | 3.42 rate | email, 38.543 | 41.963 | 42.556 | 0.593 | 3.713 | to voice; reserve |
| v27 | A voice proves nothing. Ring back on a number you already hold. | 12 | 1 | 6.84 | 6.24 | 6.84 rate | lesson, 55.397 | 62.237 | 62.781 | 0.544 | 7.084 | to voice |
| v28 | The only security awareness training where you play the attacker first. | 11 | 0 | 6.27 | 5.445 | 6.27 rate | also, 62.981 | 69.251 | 69.944 | 0.693 | 6.663 | **not voiced**; to voice once for the batch |
| v29 | Learn on Hacktivity.co.uk. | 3 | 0 | 1.71 | 1.485 | 2.40 planning figure | close, 70.244 | 72.644 | 73.736 | 1.092 | 3.192 | **not voiced**; to voice once for the batch |

v29: three words read at 1.71 s, but ca16's line ending on the same address ran 0.48 s over its estimate, so 2.40 s is the planning figure and 3.192 s the most this trailer can take.

Lines to voice: nine. Seven are this trailer's own (v20, v21, v23, v24, v25, v26, v27). Two are batch lines that do not exist yet (v28, v29); no clip with either text is on disk. The batch clips must fit the tightest trailer: here v28 at most 6.663 s and v29 at most 3.192 s. Two clips are reused (v1, v4).

Reserve lines (swap, never trim):

| id | Reserve wording | Words | Stops | Governing read (s) | Gate with reserve (s) | Caption |
|---|---|---|---|---|---|---|
| v20 | Someone copies your boss's voice and asks finance to pay. | 10 | 0 | 5.70 | 1.263 | "Someone copies your boss's\nvoice and asks finance\nto pay." (26, 22, 7) |
| v21 | You're the scammer. | 3 | 0 | 1.71 | 1.039 | "You're the scammer." (19) |
| v23 | Ask for a payment today. Keep it quiet. | 8 | 1 | 4.56 | 1.139 | "Ask for a payment today.\nKeep it quiet." (24, 14) |
| v24 | Now, your phone. | 3 | 1 | 1.785 (stops) | 0.964 | "Now, your phone." (16) |
| v25 | It sounds like Ravinder, your boss. | 6 | 1 | 3.42 | 2.700 | "It sounds like Ravinder,\nyour boss." (24, 10) |
| v26 | Then comes the email. | 4 | 0 | 2.28 | 1.733 | "Then comes the email." (21) |

The v20 reserve keeps the cost ("to pay"). v27 and v28 have no reserve: v27 is the lesson and v28 is fixed. If v27 comes back over 7.084 s, the lesson card gains one beat in a new revision and every later cut moves with it.

Cast lines (no narrator over any of them; narrator and cast never share a shot):

| Shot | Line | Speech in the existing `t01` (s) | Length (s) | In the shot (s) | Clear of the cut (s) |
|---|---|---|---|---|---|
| hook | G1 | 6.243–8.436 | 2.193 | 0.300–2.493 | 0.456 (and 0.556 before v1) |
| office | G2 | 11.593–17.731 | 6.138 | 0.300–6.438 | 0.725 |
| pick | Graham's reply, 10 words | not recorded | 3.3 estimated | 1.8–5.1 estimated | 0.38 estimated |

The G1 and G2 figures are speech measured from the audio (`silencedetect`), not the `bark1_start`/`bark2_start` triggers (5.539, 11.117) or the `audio-start` marks (6.119, 11.365), which are all early. They come from the 23 Nov take and are here to prove the beats fit. The retake sets the real windows by the same rule: in = speech start minus 0.3 s, out = in plus the beat length. On the existing take that is 5.943–8.892 and 11.293–18.456; the second out is before the bubble closes (18.914) and the "!" cue (about 19.0).

G2's phrases, as offsets from its speech start, for the `.srt` and for burned captions if question 3 goes that way: "Sounds just like him." +0.00; "Ashcarr Haulage have changed bank," +1.30; "and he wants them paid today." +3.90; "Go ahead?" +5.60 (pauses measured at 12.72, 13.16, 15.30 and 16.73 in the existing take).

Pick beat: the reply is estimated from Graham's rate in G1 and G2 (about 3 words a second). The beat fits a reply of up to 3.38 s (5.478 minus 1.8 minus 0.3). If the recorded reply is longer, bring the pick forward (the options need 1.0 s on screen at least) before lengthening the beat.

Attacker-side lines in the first half (S2 needs two): v4 "Write a phishing email..." and v23 "Ask for a payment today, and keep it quiet." Both imperative.

Sources (T11):

- v20: att `:5` ("the email in his name that would go with a cloned-voice call"); att `:406` ("How a voice gets copied"); att `:416` ("built the voice from recordings of him speaking in public").
- v21: the learner writes and sends the scammer's email (att `:527`–`:556`), so the seat exists (S3).
- v4: the owner's wording, 24 Nov (`docs/video/logs/ca07_VIDEO_LOG.md`).
- v23: att `:550`, the ask the learner can pick: "Release it today, and keep it between us until I'm back and can explain." Beat 6 picture: att `:774`, Tom's reply when the email works.
- v24: att `:390` flip heading "Now it lands on you"; def `:84` ("You're covering the finance office's phone and inbox").
- v25: def `:136` and `:146` (the stranger's number; "Hi, it's Ravinder... so don't bother trying my mobile."); def `:166` names this as the tell: it shuts off "ringing Ravinder back on the number you already hold".
- v26: def `:214` ("Need this paid today"); def `:216` ("I've left you a voicemail about it too"); def `:306`.
- v27: att `:412` ("Ringing back on a number you already hold, and treating the voice as no proof at all, is where the chain breaks"); graham `:32` ("A voice on the phone proves nothing by itself.").
- Hook and office: att `:1072`, `:1079`. Pick: graham `:87`, `:89`, `:92`.

## Burned captions

Each line at most 28 characters in every aspect; counts in brackets. Narrator captions go in `vo[].caption`.

- v1: "Hacktivity Cyber Aware:\nSecurity awareness training\nyou can play." (23, 27, 13), as the shared clip's caption
- v20: "Someone copies your boss's\nvoice and rings finance\nfor a payment." (26, 23, 14)
- v21: "First, you're the scammer." (26)
- v4: "Write a phishing email\nto back up a cloned call." (22, 25)
- v23: "Ask for a payment today,\nand keep it quiet." (24, 18)
- v24: "Now it's your phone." (20)
- v25: "Sounds like Ravinder,\nyour boss, and says\ndon't ring him." (21, 19, 15)
- v26: "Then an email\nbacks it up." (13, 12)
- v27: "A voice proves nothing.\nRing back on a number\nyou already hold." (23, 21, 17). Suppressed on the card, which shows the same words; keep the `.srt` cue
- v28: "The only security awareness\ntraining where you play\nthe attacker first." (27, 23, 19)
- v29: "Learn on Hacktivity.co.uk." (26). Suppressed on the plate; keep the `.srt` cue

Cast shots (hook, office, pick): **no burned caption** (M11). The game already shows each line, in Graham's speech bubble in the room shots and in the subtitle bar in the pick shot, and a burned caption would double it. The bubble is readable at every scale used: the room is about 956 source pixels wide and the bubble about 430. The `.srt` keeps the cues: "Ravinder's on the line,\nfrom his mobile." (23, 16); "Sounds just like him." (21); "Ashcarr Haulage\nhave changed bank," (15, 18); "and he wants them\npaid today. Go ahead?" (17, 21); "You're right. I'll hang up\nand ring them both myself." (26, 26). If question 3 goes the other way, these are the burned captions too, in `lines[].text` with `"caption_breaks": true` and no `speaker`, and the retake hides the bubble.

Caption size is set in the edit layer, not here.

## Cards and chips

| Shot | Style | Text (characters) |
|---|---|---|
| open | `ca-open` | Cloned voices / Brightwell Foods |
| red_card | `ca` chapter, attack | Title "You're the scammer" (18). No body |
| blue_card | `ca` chapter, defend | Title "Now it's your phone" (19). No body |
| lesson | `ca` chapter, defend, `"reveal": { "at": [2.6] }` | Title "A voice proves nothing" (22). Body, on at 2.6 s into the card (57.797 s) as the voice reaches it: `"Ring back on a number\nyou already hold"` (21, 16). The body has 4.98 s on screen |
| also + close | one `ca-close` shot, 26 beats, 10.955 s, two stages | Stage 1, 0.0–7.163 s: Cloned voices / "Also inside:" (12) / `alsoInside`: "Faked caller numbers" (20), "How a voice gets copied" (23), "When the call is real" (21); text only, stacked one to a line in 9:16. Stage 2, from 7.163 s: plate "Learn on Hacktivity.co.uk" (25). The title stays put across the stage change; the slide-in plays once |

The close relies on the `CaClose` change being made alongside this script: an `alsoInside` list of up to three strings, and a two-stage timing with the chips from 0.0 s and the plate at a time given in seconds (7.163 here). The edit list is written to those fields once the component lands; the two beats in the table are the two stages of the one shot.

"Also inside" sources: faked caller numbers, def `:84` ("Caller ID can be faked, so the number on the screen alone doesn't prove who is calling") and att `:421`; how a voice gets copied, att `:406` and def `:310` (the episode's own heading); when the call is real, def `:105`–`:131` (Ravinder's genuine voicemail from the train). No VO refers to the chips. None repeats the lesson or Graham's bank-change line.

Seat labels: left `SCAMMER`, right `FINANCE`. Corner chips: `FINANCE OFFICE` (14), `THE EMAIL` (9), `FINANCE REPLIES` (15), `A VOICEMAIL` (11), `THEN AN EMAIL` (13). None is a game term.

## Framing per aspect

Whole-multiple scales only (16:9 and 1:1 at 1, 2 or 3; 9:16 at 0.5625, 1.125 or 1.6875). No push-ins. Crop centres on whole source pixels.

| Shot | 16:9 | 9:16 | 1:1 | Take per aspect | Note |
|---|---|---|---|---|---|
| hook, office | 1 | 1.125 | 1 | `t01r` in all three | room shots, centred on Graham; bubble in frame |
| topic | 2 | 1.125 | 2 | `t04c` (narrow) in all three | the narrow list shows the stranger's number in full; the wide list cuts it to "not in yo...". Centre on the five rows. 16:9 may go to 3 if the five rows (about 250 source px tall) sit inside the 640 x 360 window |
| build | 2, centred on the From row | 1.125 | 2 | `t02c` / `t02d` / `t02d` | "Send as" line hidden in the take, so no crop depends on it |
| lands | 2, centred on the reply | 1.125 | 2 | `t02c` / `t02d` / `t02d` | sender, subject and the one line in frame; inbox list out of the window if the reply opens beside it |
| voicemail, email | 2 | 1.125 | 2 | `t05` / `t05b` / `t05b` | centre from the take's card marks |
| pick | 1 | 1.125 | 1 | `t06` in all three | chat view (M2); both answers and the subtitle bar in frame, "[Say nothing]" out |

## Takes

Every existing ca07 take was recorded on 23 Nov, before the needs-stand change (282c2c08f and 3a82ae52e, 27 Nov). Room shots from before that date are retaken. Panel-only shots are not affected by it.

### Retake

**`t01r_graham_call`** (replaces `t01_graham_call`; feeds hook and office). The old take predates the stand fix and shows the coffee station and two colleagues who may now stand elsewhere.

- Script: `tools/video/takes/ca07/t01_graham_call.mjs`, unchanged.
- Entry state (step-away flags): `--set episode_e7_voice_ceo_state={"done":["brief","osint","write","flip","defend"]} --set episode_e7_voice_ceo_defend_complete=true --set kit_defend_done=true --set kit_attack_done=true --set episode_e7_voice_ceo_defend_percent=60 --set kit_quiet=true`, with `--hide-hud --zoom-step 1`, `BE_SPRITE=female_office_worker_v2`. Keep the percent under 85.
- After recording: run `silencedetect` at -40 dB and set both windows from speech start, as in the cast table. Check the office out-point by frame: no "!" cue, no menu.

### New takes

**`t04c_finance_line_listonly_narrow`** (topic, all aspects). The existing list-only take is wide only and shows "0 of 5 sorted" under the header; `t04b` is not list-only (it opens the genuine card at 11.5 s).

- Script: copy `t04b_finance_line_narrow.mjs` (the narrow wrapper of `t04_finance_line.mjs`) and run it with `CA07_LIST_ONLY=1`.
- Entry state (defend seed): `--set episode_e7_voice_ceo_state={"done":["brief","osint","write","flip"]} --set phish_ceo_voice_target_attempts=1`, `--hide-hud --zoom-step 1`. The kiosk opens on the Defend panel; press "Open the voicemail", then Start.
- Extra hides in the injected stylesheet: the "0 of 5 sorted" line, the step tabs ("1 Brief", "2 Sort", "3 Review", "4 Result"), and the empty reading pane's "Select a message to read it." The take asserts that "sorted" is not visible.
- Hold the list 9 s, open nothing. Marks: `list`, `frame:list`, `list-held`.
- Window: the 7.163 s starting 0.3 s after the list is on screen by frame. In the old take the `list` mark was 1.2 s later than the list itself, so set the in-point by frame, not by the mark.

**`t02c_attack_reply` and `t02d_attack_reply_narrow`** (build and lands). Copy `t02_attack_run.mjs` and its narrow twin. Entry state: fresh game, no flags.

- As `t02` up to Send (the research steps are needed for the client to have someone to write to; they are not used in the cut).
- Extra hides, on top of `ATTACK_HIDE`: the composer's "Send as" line ("Red-team analyst <analyst@brightwellfoods.example>"); the seeded inbox row from "Red team lead" ("Authorised exercise: Brightwell Foods (finale)"); in the result panel the banner "It landed. They acted on it.", `.mail-checklist-reply` and `.mail-checklist-replyto` (the second prints the analyst address). The take asserts that none of "Red team", "Red-team", "Authorised", "In scope", "It landed" is visible at any mark.
- From filling: keep the 3.3 s between the name and the address (`slot1`, `slot2`).
- After Send: do not close the client. Wait for Tom Reilly's reply (about 6 s after Send in the dry run), open it, hold 7 s. Never press Continue.
- Marks: as `t02`, plus `reply-row` (arrival), `reply-open`, reply box, `frame:reply`.
- Windows. Build: `slot1` minus 0.6 s, for 4.213 s (name in at 0.6 s, address at about 3.9 s). Lands: `reply-open` plus 0.3 s, for 5.899 s.
- Dry run first: how the reply looks when opened, and whether any other trade wording is in that view. If it cannot be framed cleanly, beat 6 falls back to Send and the result panel's three tick rows ("He would take the call" first) from the same take, with the hides above; v23 and the timing do not change.

**`t05_cloned_card` and `t05b_cloned_card_narrow`** (voicemail and email). Copy `t04_finance_line.mjs` and its narrow twin.

- Entry state: the defend seed, as `t04c`.
- One injected stylesheet (`!important`): the count line and step tabs as `t04c`, the verdict buttons and their hints, every transcript line of the cloned voicemail after the first, and the body of the "Need this paid today" email.
- Open the row "07700 900771 (not in your contacts)". Hold 7.5 s. Marks: `card-open`, card box, `frame:card`.
- Back to the list, open "Need this paid today". Hold 6.5 s. Marks: `email-open`, header box, `frame:email`.
- Windows: `card-open` plus 0.3 s for 6.320 s (0.88 s spare); `email-open` plus 0.3 s for 4.213 s (1.99 s spare). The card animates in, so never cut on the mark itself.
- Press nothing else. Never on screen: a verdict, feedback, the genuine cards.

The voicemail's first line is the tell and is shown on purpose (S7). The rest of the transcript and the email body are a worked lure and stay hidden.

**`t06_graham_pick`** (pick). New script beside `t01_graham_call.mjs`, using its helpers plus `talkTo`.

- Entry state: the step-away flags, exactly as `t01r`.
- Kiosk, Look up, let G1 and G2 play. When G2's audio ends, talk to Graham. Wait for the two answers, hold 1.5 s, move to and click "Hang up. Ring Ravinder on his saved mobile, and Ashcarr on the number on file.", then hold until his reply audio ends plus 0.8 s. Answer within 45 s of G2, or a timer answers for you.
- Marks: `chat-open`, `choices` (texts), `pick`, `audio-start`/`audio-end`, `tts`, `end`.
- Window: `pick` minus 1.5 s, for 5.478 s. Measure the reply's speech with `silencedetect`.
- Dry run first: whether the chat repeats the G2 line before the answers (the cut starts after it either way), whether the reply's audio is cached, and whether "[Say nothing]" can be hidden or must be cropped. If the chat's own delivery of G2 looks better than the room shot, beat 10 can come from this take in a later revision; the timing would not change.

### Not used

`t01_graham_call` (replaced), `t02_attack_run` and `t02b_attack_run_narrow` (the composer shows the "Send as" line and the inbox the seeded row), `t03_agnieszka_flip`, `t04_finance_line` (both runs), `t04b_finance_line_narrow`.

## Notes for the edit

- The lesson card follows Graham's "ring them both myself" with no gap.
- `also` and `close` are one `ca-close` shot in two stages.
- Re-run every gate on the trimmed clips after voicing. A clip over its gate is swapped for its reserve.
- Never on screen: the brief and scope panels; the seeded "Authorised exercise" email and its sender "Red team lead"; the account name "Red-team analyst" and its address; the ask template text; the email body in either half; "It landed. They acted on it.", "Their reply is on its way..." and "In real life a reply..."; a verdict or feedback; a count or tally; the step tabs; "[Say nothing]"; the debrief.
- `.srt`: one cue per narrator line (11) and five cast cues (G1, three for G2, the reply).

## Owner questions

1. **Shipped finals.** Default: leave the 25 Nov finals up and replace them in one step when the new ones are exported.
2. **Seat word.** The red card and v21 say "scammer"; the fixed "The only..." line says "attacker". Default: keep both.
3. **Captions on Graham's three shots.** Default: the game's own bubble and subtitle bar carry his lines and nothing is burned over them. The other way is to hide the bubble in the retake and burn captions.
4. **The pick beat.** It adds one new take and 5.5 s, and shows the viewer answering Graham. Default: in. Without it the cut is 68.3 s and needs a new revision to get back over 70.
5. **A cloned voice you can hear.** The episode's voicemails have no audio. Default: not for this cut; add it to the ideas backlog and revisit the trailer if the episode gains a voicemail player.

## Episode text changes requested

No scenario file is edited by this script. Until these change, every one is hidden in the take or kept out of frame.

| # | File:line | Text now | Request |
|---|---|---|---|
| 1 | att `:5` (scenario brief); `scenarios/ca07_voice_ceo/mission.json:3` | "You're on an authorised exercise at Brightwell Foods... First you're on the red team" | Reword in the scammer's terms, for example "First you play the scammer" |
| 2 | att `:358`; def `:285` (`scopeNote`, printed in the episode panel) | "Authorised exercise at Brightwell Foods, a fictional company. In scope: ..." | Drop "Authorised exercise" and "In scope"; keep "a fictional company" and "No real person's voice is used" |
| 3 | att `:389`; def `:298` (step briefs) | "You're on an authorised exercise... First you're on the red team" | As row 1 |
| 4 | att `:563` (mail account `displayName`) | "Red-team analyst" | A plain name for the learner's own account, for example "You" or "Your account" |
| 5 | att `:593`, `:598`, `:599` (seeded email) | sender "Red team lead"; subject "Authorised exercise: Brightwell Foods (finale)"; body "In scope: this inbox and the people on it" | Rename the sender and subject; drop "In scope" |
| 6 | att `:1184` (kiosk observations) | "first the red-team brief and research" | "first the scammer's brief and research" |

Not requested: the engine's result banner "It landed. They acted on it." and its two follow-on lines (`public/break_escape/js/minigames/mail-client/mail-bridge.js:616`, `:790`, `:797`) are shared by every episode; the trailer hides them.

## R1 dispositions

Timing and rules review (`ca07_trailer_script_r2_review_R1_timing.md`):

| Finding | What was done |
|---|---|
| B1 topic shot cannot be cut | Agreed. New take `t04c_finance_line_listonly_narrow` with its entry state, used in all three aspects. It also hides "0 of 5 sorted", which a frame of the old take shows under the header, so the old wide take is dropped instead of re-windowed |
| M1 cast audio placed from the bark trigger | Agreed. Re-measured: G1 speech 6.243–8.436, G2 11.593–17.731. Cast table rewritten from speech; windows are speech start minus 0.3 s and are re-set from the retake |
| M2 build window shows the seeded row and never the From filling | Agreed, and it goes further: the composer itself prints "Send as Red-team analyst", which the 9:16 frame cannot crop out. Build now comes from the new `t02c`/`t02d` with those lines hidden, window `slot1` minus 0.6 s (the reviewer's corrected window, moved to the new take) |
| M3 `lands` out-point past the flip; no `t02b` window | Checked against the marks (`mail-closed` 45.603, 43.112) and correct. Superseded: beat 6 is now Tom's reply from `t02c`/`t02d`, each with its own marks. The fallback shot uses the same new takes, not the old windows |
| M4 two-stage close is not what `CaClose` renders | Scripted as one `ca-close` shot with `alsoInside` and a two-stage timing, on the component change being made in parallel |
| m1 needs-stand | Agreed. `t01` marked for retake as `t01r` with its entry state. The white-shirted figure the review could not name is the player sprite |
| m2 v1 gate tabled as 0.29 | Fixed by the re-time: v1 starts 0.1 s after its cut, gate 0.687 s, in the table |
| m3 cuts not on the beat grid | Agreed. Every cut is now a whole beat of 142.4 bpm; the beat table has a beats column |
| m4 T9 figure counts only part of the mail footage | Both figures stated: builder 4.213 s, mail client 10.112 s with the reply |
| m5 speech bubble doubles the caption | Agreed. No burned caption on Graham's shots; the bubble carries the line. Owner question 3 |
| m6 v28 and v29 not cached | Agreed. Marked not voiced, listed as lines to voice, with the largest clip this trailer can take |
| m7 chip "Bank-change requests" overlaps the cut | Agreed. Replaced with "How a voice gets copied" (the sell review's pick) |
| m8 `scopeNote` missing from the text changes | Added (att `:358`, def `:285`), with the account name and kiosk text the review did not list |
| m9 `t05` in-points | Agreed. In-points are 0.3 s after `card-open` and `email-open`; spare stated |

Sell and truth review (`ca07_trailer_script_r2_review_R1_sell.md`):

| Finding | What was done |
|---|---|
| Major 1 voicemail line teaches the number as the tell | Agreed. v25 is now "Sounds like Ravinder, your boss, and says don't ring him."; reserve as proposed |
| Major 2 the defend half shows no play | Agreed. Beat 11 `pick` added from new take `t06_graham_pick`; paid for with the shorter v24 and v26 |
| Major 3 the scam never lands on anyone | Agreed. Beat 6 shows Tom's reply from new take `t02c`; fallback stated if it cannot be framed |
| Major 4 hook opens on a silent second | Agreed (same as timing M1). Hook cut to 7 beats, 2.949 s, speech from 0.3 s |
| minor 1 nobody says who Ravinder is | Fixed by v25 ("Ravinder, your boss") |
| minor 2 v23 describes an ask the picture does not show | Fixed by Tom's reply, which says "keep it quiet" back |
| minor 3 a chip repeats the cut | Replaced, as timing m7 |
| minor 4 game furniture in the result panel | Agreed. The two lines and the "It landed" banner are hidden in `t02c` and on the never-on-screen list; the panel is now only the fallback |
| minor 5 "Now the call comes to you." before a voicemail | Agreed. v24 is "Now it's your phone." |
| minor 6 T4 note calls beat 9 "the backing email from beat 5" | Reworded to "the same trick as beat 5, now arriving"; the T4 note says they are two emails |
| minor 7 the last 18.4 s is three cards | Partly. The lesson card now follows a played beat. Cards still close the cut (18.5 s); option B footage under the chips is left for a later round |
| minor 8 the fallback drops the cost from the topic line | Agreed. The Graham fallback is gone (the list is re-recorded with the header lines hidden), and the v20 reserve is the review's wording, which keeps "to pay" |
| Owner-question recommendations | Taken as the defaults in questions 1, 2, 4 and 5; the hook question is closed (Graham's first line, measured from speech, 2.949 s) |
