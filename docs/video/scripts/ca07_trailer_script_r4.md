# ca07 trailer script, round 4 (Cloned voices)

Status: script round 4, 27 Nov 2026. Round 3 had review R2 (sell and truth: 0 Blocker, 3 Major, 7 minor; timing and silent viewing: 0 Blocker, 5 Major, 9 minor); every finding is answered in "R2 dispositions" at the end. Not voiced, not captured, not rendered. Written to `docs/video/recipes/ca-trailer-rules.md`. Length 74.579 s (177 beats).

**This replaces a shipped trailer.** The v3.1 finals exported on 25 Nov (hacktivity-videos fd08a86) came from `ca07_trailer_script.md` and `tools/video/edits/ca07_trailer_r1.json`. They stay up until the new finals are exported (question 1).

Scenario files read at 284e2624e: `scenarios/ca07_voice_ceo/scenario.json.erb` ("att"), `scenarios/ca07_voice_ceo_defend/scenario.json.erb` ("def"), `scenarios/_office_kit/ink/graham_whitfield_ambient.ink` ("graham"). Take marks and audio measured from `~/video-takes-local/ca07/takes/` on 27 Nov (`silencedetect` at -40 dB for speech).

## The thread, in one sentence

A scammer copies the boss's voice and rings finance for a payment, so the voice proves nothing and you ring back on a number you already hold.

## What this cut does

- One sentence says the threat over the finance phone's own list of calls.
- The scammer's half is short: write the email in the boss's name, then watch finance reply "I'll release it now and keep it quiet".
- The defender's half shows three arrivals in order, each with a chip: a voicemail that sounds like the boss and says not to ring him, the email that backs it, then a live call that Graham takes.
- Graham asks "Go ahead?". The cursor rests on the tempting wrong answer long enough to read it, the right answer is picked, and Graham says it aloud. The narrator then gives the principle.
- Close: the "The only..." line and an "Also inside" row on the card, then "Learn on Hacktivity.co.uk".

The learner plays the scammer and then the defender. Nothing in the cut frames either seat as an audit or an authorised test.

Music: as `ca07_trailer_r1.json`. PeaceFolk "Quiet Reflection", start 91.43 s, gain -5 dB, fade out 2.5 s, duck -10 dB under VO. `music.length` and `length` become 74.579; the track position at the end is 166.009 s of 168.56 s (2.55 s spare; the track length is the earlier script's figure and the file was not probed for this round).

Beat grid: 142.4 bpm, `beat.period` **0.42135** (60 / 142.4; the r1 edit list's 0.4213 is replaced). Every cut is a whole number of beats from the start (M10). Times below are beats x 0.42135, rounded to the millisecond, computed by script.

## Beat table

| # | Beats | Time (s) | Dur (s) | Shot | On screen | How it serves the thread | Narrator | Game voice |
|---|---|---|---|---|---|---|---|---|
| 1 | 0–7 | 0.000–2.949 | 2.949 | hook | `t01r_graham_call` (retake, speech bubble hidden). In = G1 speech start minus 0.3 s. Graham at his desk, the call on hold. Burned caption. Chip `THE BOSS IS CALLING` | the call arrives, and the viewer learns who Ravinder is | none | Graham: "Ravinder's on the line, from his mobile." |
| 2 | 7–21 | 2.949–8.848 | 5.899 | open | `ca-open`: Cloned voices / Brightwell Foods | title | **v1** | none |
| 3 | 21–38 | 8.848–16.011 | 7.163 | topic | New take `t04c_finance_line_listonly_narrow`: the finance phone's list, five rows, the count and step tabs hidden. Chip `FINANCE OFFICE` | names the threat over the calls themselves | **v20** | none |
| 4 | 38–45 | 16.011–18.961 | 2.949 | red_card | Chapter card, attack colour, title only: "You're the scammer" | seat change | **v21** | none |
| 5 | 45–55 | 18.961–23.174 | 4.213 | build | New take `t02c_attack_reply`: the compose pane, From filling in as the chief executive (name, then address). "Send as" line hidden. Chip `THE EMAIL` | the email exists to make the call believable | **v4** (voiced) | none |
| 6 | 55–69 | 23.174–29.073 | 5.899 | lands | Same take: Tom Reilly's reply open, sender, subject and the one line "Of course, I'll release it now and keep it quiet until you're back." Chip `FINANCE REPLIES` | the scam works on a person, in his own words | **v23** | none |
| 7 | 69–76 | 29.073–32.023 | 2.949 | blue_card | Chapter card, defend colour, title only: "Now it's your phone" | seat change | **v24** | none |
| 8 | 76–91 | 32.023–38.343 | 6.320 | voicemail | New take `t05_cloned_card`: the voicemail from "07700 900771 (not in your contacts)" opened; header, waveform and the transcript's first line only ("Hi, it's Ravinder. I'm on a borrowed phone, mine's died, so don't bother trying my mobile."). Verdict buttons hidden. Chip `A VOICEMAIL` | the copied voice, and the scammer blocking the ring-back | **v25** | none |
| 9 | 91–101 | 38.343–42.556 | 4.213 | email | Same take: the email "Need this paid today" opened; subject and From line only, body hidden. Chip `THEN AN EMAIL` | the same trick as beat 5, now arriving | **v26** | none |
| 10 | 101–118 | 42.556–49.719 | 7.163 | office | `t01r_graham_call`, bubble hidden. In = G2 speech start minus 0.3 s. Graham turns with the question. Four burned captions. Chip `THEN A LIVE CALL`, on from the first frame | a second, live call, and the question | none | Graham: "Sounds just like him. Ashcarr Haulage have changed bank, and he wants them paid today. Go ahead?" |
| 11 | 118–133 | 49.719–56.040 | 6.320 | pick | New take `t06_graham_pick`, subtitle bar hidden: the two answers in frame from the first frame. The cursor rests on "Go ahead. It's his own mobile on the screen, so it's him." from 0.5 s to 2.0 s, moves up and clicks "Hang up. Ring Ravinder on his saved mobile, and Ashcarr on the number on file." at 2.5 s. Graham's reply, burned caption. Chip `HIS NUMBER ON THE SCREEN` | the viewer reads the trap, then plays the answer | none | Graham: "You're right. I'll hang up and ring them both myself." |
| 12 | 133–151 | 56.040–63.624 | 7.584 | lesson | Chapter card, defend colour: "A voice proves nothing", then the body "Ring back on a number / you already hold" | the principle behind the pick | **v27** (the lesson) | none |
| 13 | 151–169 | 63.624–71.208 | 7.584 | also | `ca-close`, stage 1: Cloned voices / the "The only..." line / "Also inside:" and three chips | the course claim, and breadth | **v28** | none |
| 14 | 169–177 | 71.208–74.579 | 3.371 | close | `ca-close`, stage 2: plate "Learn on Hacktivity.co.uk" | CTA | **v29** | none |

Total 177 beats = 74.579 s (7 + 14 + 17 + 7 + 10 + 14 + 7 + 15 + 10 + 17 + 15 + 18 + 18 + 8). One more beat is 178 x 0.42135 = 75.0003 s, over the limit, so 177 is the ceiling. Against round 3: the pick gains two beats, the "also" stage gains one, the plate loses one; two beats come from the spare under 75 s. Hook 2.949 s (limit 5.0). No shot over 4 s is without a narrator or cast line (S1).

T4 pair: the first-half trick is an email in the boss's name written to back a cloned call (v4). The defend half opens on a voicemail in the boss's voice (beat 8) and the email that backs it (beat 9). They are two different emails built on one trick; no line says the viewer wrote the second.

T3, three arrivals: the chips `A VOICEMAIL`, `THEN AN EMAIL`, `THEN A LIVE CALL` run in order across beats 8, 9 and 10. The voicemail comes from a stranger's number and says not to ring his mobile; the live call shows his own mobile on the screen. The third chip tells the viewer these are two calls, so Graham's "Sounds just like him" and the wrong answer's "his own mobile on the screen" are read against the live call.

T9, this episode's own image: the voice. Graham's "from his mobile" (hook), the voicemail that says "Hi, it's Ravinder" from a stranger's number (beat 8), Graham's "Sounds just like him" (beat 10). No cloned voice is heard, because the episode's voicemails are transcripts with a waveform; the trailer never says the viewer hears one, and the waveform stays inside the crop in all three aspects because it is the only sign on screen that this is audio. Builder footage (the compose pane) is 4.213 s against the 6 s guide. Email views are on screen for 14.325 s (beats 5, 6 and 9) and the voicemail for 6.320 s; message panels total 27.808 s.

S6, the choice in frame (beat 11): the wrong answer is "Go ahead. It's his own mobile on the screen, so it's him." (graham `:92`), 57 characters. A sensible person could pick it, because the caller's number does show as Ravinder's saved mobile (att `:416`, `:421`); it is also what the hook's "from his mobile" sets up. Both answers are on screen for 2.5 s before the click. That is time to read one answer and see the other, so the cursor rests on the wrong one for 1.5 s to say which to read. The right answer (78 characters) does not need reading: Graham's reply says it aloud and in the caption.

## VO table

Voice: Sulafat, ca15 style. Rate read = words x 0.57 s. Stops read = words x 0.495 s + 0.3 s for each internal stop. The longer governs. Each line starts 0.2 s after its cut, except v1 and v29 (0.1 s) and v28 (1.0 s, the moment its words appear on the card). Gate = cut minus line end; pass at 0.3 s or more. Max clip = the longest voiced clip that still leaves 0.3 s. `vo[].end` = the shot's cut minus 0.1 s, so the caption holds for the whole shot; the audio length comes from the file.

| id | Text | Words | Stops | Rate read (s) | Stops read (s) | Governs (s) | Shot, start (s) | End (s) | Cut (s) | Gate (s) | Max clip (s) | `vo[].end` (s) | State |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| v1 | Hacktivity Cyber Aware: Security awareness training you can play. | 9 | 1 | 5.13 | 4.755 | 5.112 measured | open, 3.049 | 8.161 | 8.848 | 0.687 | 5.499 | 8.748 | cached, shared: `~/video-takes-local/ca16/vo/Sulafat_v2/trim/v1.mp3` (5.112 s, 1.76 words/s) |
| v20 | Someone copies your boss's voice and rings finance for a payment. | 11 | 0 | 6.27 | 5.445 | 6.27 rate | topic, 9.048 | 15.318 | 16.011 | 0.693 | 6.663 | 15.911 | to voice; reserve |
| v21 | First, you're the scammer. | 4 | 1 | 2.28 | 2.28 | 2.28 | red_card, 16.211 | 18.491 | 18.961 | 0.470 | 2.450 | 18.861 | to voice; reserve; `onCard: "hide"` |
| v4 | Write a phishing email to back up a cloned call. | 10 | 0 | 5.70 | 4.95 | 3.480 measured | build, 19.161 | 22.641 | 23.174 | 0.533 | 3.713 | 23.074 | cached: `~/video-takes-local/ca07/vo/Sulafat_v2/trim/v4.mp3` (3.480 s, 2.87 words/s, under the 3.0 cap) |
| v23 | Tell finance: pay today, and keep it quiet. | 8 | 2 | 4.56 | 4.56 | 4.56 | lands, 23.374 | 27.934 | 29.073 | 1.139 | 5.399 | 28.973 | to voice; reserve |
| v24 | Now it's your phone. | 4 | 0 | 2.28 | 1.98 | 2.28 rate | blue_card, 29.273 | 31.553 | 32.023 | 0.470 | 2.450 | 31.923 | to voice; reserve; `onCard: "hide"` |
| v25 | Sounds like Ravinder, your boss, and says don't ring him. | 10 | 2 | 5.70 | 5.55 | 5.70 rate | voicemail, 32.223 | 37.923 | 38.343 | 0.420 | 5.820 | 38.243 | to voice; reserve |
| v26 | Then an email backs it up. | 6 | 0 | 3.42 | 2.97 | 3.42 rate | email, 38.543 | 41.963 | 42.556 | 0.593 | 3.713 | 42.456 | to voice; reserve |
| v27 | A voice proves nothing. Ring back on a number you already hold. | 12 | 1 | 6.84 | 6.24 | 6.84 rate | lesson, 56.240 | 63.080 | 63.624 | 0.544 | 7.084 | 63.524 | to voice; `onCard: "hide"` |
| v28 | The only security awareness training where you play the attacker first. | 11 | 0 | 6.27 | 5.445 | 6.27 rate | also, 64.624 | 70.894 | 71.208 (the split) | 0.314 | **6.284** | 71.108 | **not voiced**; to voice once for the batch; `onCard: "hide"` |
| v29 | Learn on Hacktivity.co.uk. | 3 | 0 | 1.71 | 1.485 | 2.40 planning figure | close, 71.308 | 73.708 | 74.579 | 0.871 | **2.971** | 74.479 | **not voiced**; to voice once for the batch; `onCard: "hide"` |

v29: three words read at 1.71 s, but ca16's line ending on the same address ran 0.48 s over its estimate, so 2.40 s is the planning figure.

**Batch ceilings changed.** For this trailer the largest batch v28 clip is now 6.284 s (round 3: 6.663 s) and the largest batch v29 clip is 2.971 s (round 3: 3.192 s). Voice v28 and v29 first and gate every trailer in the batch against its own tightest figure.

Lines to voice: nine. Seven are this trailer's own (v20, v21, v23, v24, v25, v26, v27). Two are batch lines that do not exist yet (v28, v29); no clip with either text is on disk. Two clips are reused (v1, v4). No cached narrator clip is over 3.0 words/s (v1 1.76, v4 2.87).

What to expect after voicing: the cached Sulafat clips read at a median of about 0.39 s a word, well under the 0.57 budget. On that rate the voice would end near v20 13.34 s (cut 16.011), v23 26.49 (29.073), v25 36.12 (38.343), v27 60.92 (63.624), v28 68.91 (71.208). That leaves 2 to 2.7 s of music over a still list, reply, voicemail or card. The gate stays on the formula. The caption does not leave with the voice, because `vo[].end` runs to the cut.

Reserve lines (swap, never trim):

| id | Reserve wording | Words | Stops | Governing read (s) | Gate with reserve (s) | Caption |
|---|---|---|---|---|---|---|
| v20 | Someone copies your boss's voice and asks finance to pay. | 10 | 0 | 5.70 | 1.263 | "Someone copies your boss's\nvoice and asks finance\nto pay." (26, 22, 7) |
| v21 | You're the scammer. | 3 | 0 | 1.71 | 1.040 | "You're the scammer." (19) |
| v23 | Tell finance to pay today, quietly. | 6 | 1 | 3.42 | 2.279 | "Tell finance to pay today,\nquietly." (26, 8) |
| v24 | Now, your phone. | 3 | 1 | 1.785 (stops) | 0.965 | "Now, your phone." (16) |
| v25 | It sounds like Ravinder, your boss. | 6 | 1 | 3.42 | 2.700 | "It sounds like Ravinder,\nyour boss." (24, 10) |
| v26 | Then comes the email. | 4 | 0 | 2.28 | 1.733 | "Then comes the email." (21) |

The v20 reserve keeps the cost ("to pay"). v27 and v28 have no reserve: v27 is the lesson and v28 is fixed. If v27 comes back over 7.084 s or v28 over 6.284 s, the cut has no beat to give (177 is the ceiling), so a beat comes off the plate (v29 ceiling then 2.549 s) in a new revision.

Cast lines (no narrator over any of them; narrator and cast never share a shot):

| Shot | Line | Speech in the source (s) | Length (s) | In the shot (s) | Clear of the cut (s) |
|---|---|---|---|---|---|
| hook | G1 | existing `t01`: 6.243–8.436 | 2.193 | 0.300–2.493 | 0.456 (and 0.556 before v1) |
| office | G2 | existing `t01`: 11.593–17.731 | 6.138 | 0.300–6.438 | 0.725 |
| pick | Graham's reply, 10 words | cached clip `tts_cache/ca07_voice_ceo/b3a015ec...mp3`: file 3.624 s, speech 0.312–3.245 (2.933 s), a 0.35 s pause after "You're right." (0.954–1.307) | 2.933 | 2.812–5.745, with the click at 2.5 s | 0.575 |

The G1 and G2 figures are speech measured from the audio (`silencedetect`), not the `bark1_start`/`bark2_start` triggers (5.539, 11.117) or the `audio-start` marks (6.119, 11.365), which are all early. They come from the 23 Nov take and are here to prove the beats fit. The retake sets the real windows by the same rule: in = speech start minus 0.3 s, out = in plus the beat length. On the existing take that is 5.943–8.892 and 11.293–18.456; the second out is before the "!" cue (about 19.0).

The reply runs at 3.41 words a second. The 3.0 cap is for narrator clips; this is game audio and cannot change, so its caption holds from speech start to 0.3 s before the cut (3.21 s, about 16 characters a second). Check the reply by `silencedetect` on the take as well; if the audio does not start at the click, move the window so the click stays at 2.5 s or later and the speech stays 0.3 s clear.

Attacker-side lines in the first half (S2 needs two): v4 "Write a phishing email..." and v23 "Tell finance: pay today, and keep it quiet." Both imperative, and v23 now says who is told to keep quiet.

Sources (T11):

- v20: att `:5` ("the email in his name that would go with a cloned-voice call"); att `:406` ("How a voice gets copied"); att `:416` ("built the voice from recordings of him speaking in public").
- v21: the learner writes and sends the scammer's email (att `:527`–`:556`), so the seat exists (S3).
- v4: the owner's wording, 24 Nov (`docs/video/logs/ca07_VIDEO_LOG.md`).
- v23: att `:550`, the ask the learner can pick: "Release it today, and keep it between us until I'm back and can explain." It is addressed to finance. Beat 6 picture: att `:774`, Tom's reply when the email works.
- v24: att `:390` flip heading "Now it lands on you"; def `:84` ("You're covering the finance office's phone and inbox").
- v25: def `:136` and `:146` (the stranger's number; "Hi, it's Ravinder... so don't bother trying my mobile."); def `:166` names this as the tell: it shuts off "ringing Ravinder back on the number you already hold".
- v26: def `:214` ("Need this paid today"); def `:216` ("I've left you a voicemail about it too"); def `:306`.
- v27: att `:412` ("Ringing back on a number you already hold, and treating the voice as no proof at all, is where the chain breaks"); graham `:32` ("A voice on the phone proves nothing by itself.").
- Hook and office: att `:1072`, `:1079`. Pick: graham `:87`, `:89`, `:92`.

## Burned captions

Every voiced line, narrator and cast, has a burned caption in all three aspects (M5, M12) unless a card already shows the same words. Each line is at most 28 characters; counts in brackets.

Narrator captions go in `vo[].caption`:

- v1: "Hacktivity Cyber Aware:\nSecurity awareness training\nyou can play." (23, 27, 13), as the shared clip's caption
- v20: "Someone copies your boss's\nvoice and rings finance\nfor a payment." (26, 23, 14)
- v21: "First, you're the scammer." (26). `onCard: "hide"`: the red card shows the words; keep the `.srt` cue
- v4: "Write a phishing email\nto back up a cloned call." (22, 25). Held to the cut, so it is still up when the address row fills at about 3.9 s
- v23: "Tell finance: pay today,\nand keep it quiet." (24, 18)
- v24: "Now it's your phone." (20). `onCard: "hide"`; keep the `.srt` cue
- v25: "Sounds like Ravinder,\nyour boss, and says\ndon't ring him." (21, 19, 15)
- v26: "Then an email\nbacks it up." (13, 12)
- v27: "A voice proves nothing.\nRing back on a number\nyou already hold." (23, 21, 17). `onCard: "hide"`; keep the `.srt` cue
- v28: "The only security awareness\ntraining where you play\nthe attacker first." (27, 23, 19). `onCard: "hide"` in all three aspects: the same three lines are on the close card as `ca.only`; keep the `.srt` cue
- v29: "Learn on Hacktivity.co.uk." (26). `onCard: "hide"`; the plate shows it; keep the `.srt` cue

Cast captions go in `lines[].text` with `"caption_breaks": true` on the shot and no `speaker` (M6). The game's own text layer is hidden in each take, so there is one subtitle layer (M11): `t01r` hides Graham's speech bubble, and `t06` hides the chat's subtitle bar by stylesheet. Times are seconds into the shot.

| Shot | Cue | Lines (characters) | On | Off | Note |
|---|---|---|---|---|---|
| hook (2.949) | G1 | "Ravinder's on the line,\nfrom his mobile." (23, 16) | 0.30 | 2.90 | speech ends 2.49; held to 2.90 so 39 characters get 2.6 s |
| office (7.163) | G2a | "Sounds just like him." (21) | 0.30 | 1.55 | speech 0.30–1.43 |
| office | G2b | "Ashcarr Haulage\nhave changed bank," (15, 18) | 1.59 | 4.10 | speech to 3.99 |
| office | G2c | "and he wants them\npaid today." (17, 11) | 4.18 | 5.85 | speech to 5.37; ends before G2d |
| office | G2d | "Go ahead?" (9) | 5.89 | 7.163 (the cut) | speech 5.89–6.44; the question stands alone and holds to the cut, 1.27 s |
| pick (6.320) | reply | "You're right. I'll hang up\nand ring them both myself." (26, 26) | 2.81 | 6.02 | speech 2.81–5.75; on at the click plus 0.31 s, off 0.3 s before the cut |

All six are re-set from speech measured on the new takes; the offsets from each speech start stay as above (G2: +0.00, +1.29, +3.88, +5.59).

With the bubble gone nothing on screen points at the speaker, and M6 forbids a speaker prefix. Graham is the centre of both room shots; check by frame that he is the figure a first-time viewer looks at.

`.srt`: 17 cues. Eleven narrator cues (v1 to v29, including the five whose burned caption is hidden) and **six cast cues** (G1, G2a, G2b, G2c, G2d, the reply).

Caption size is set in the edit layer, not here.

## Cards and chips

| Shot | Style | Text (characters) |
|---|---|---|
| open | `ca-open` | Cloned voices / Brightwell Foods |
| red_card | `ca` chapter, attack | Title "You're the scammer" (18). No body |
| blue_card | `ca` chapter, defend | Title "Now it's your phone" (19). No body |
| lesson | `ca` chapter, defend, `"reveal": { "at": [2.6] }` | Title "A voice proves nothing" (22). Body `"Ring back on a number\nyou already hold"` (21, 16), on at 2.6 s into the card (58.640 s); 4.98 s on screen. 2.6 s is the formula's figure. A real clip is likely to reach "Ring back" nearer 2.2 s, so re-set `reveal.at` from the silence after "nothing" in the voiced clip before the render |
| also + close | one `ca-close` shot, 26 beats, 10.955 s, two stages | See below |

The close, written out as the edit list needs it (rule M13):

```json
"ca": {
  "name": "Cloned voices",
  "hacktivity": "Hacktivity",
  "cta": "Learn on Hacktivity.co.uk",
  "wordmark": ["HACKTIVITY", "CYBER AWARE"],
  "layout": { "1:1": { "mark_y": 0.14 } },
  "only": ["The only security awareness", "training where you play", "the attacker first."],
  "alsoInside": ["If you can't reach them", "How a voice gets copied", "When the call is real"],
  "stages": { "split": 7.584 },
  "timing": { "slide_end": 0.45, "shrink_end": 0.9, "text": 0.9, "url": 0.95, "tag": 1.0 }
}
```

- `timing` is in seconds from the close's start. With a split set and no timing the default stretch puts the tag after the split and stage 1 never shows; the explicit block fixes that.
- 0.0–1.0 s: the halves slide in, meet and shrink (0.45 s each). 1.0–7.584 s, stage 1: the three `only` lines (27, 23, 19), "Also inside:" (12) and the chips (23, 23, 21), stacked one to a line in 9:16 and 1:1. From 7.584 s (71.208 s), stage 2: the plate "Learn on Hacktivity.co.uk" (25). No `tagline`, so stage 2 shows the plate alone.
- v28 starts at 1.0 s into the close, as its words appear, and carries `onCard: "hide"`. No caption sits at the foot, so the 1:1 chip stack has the room the caption would have taken. The muted viewer reads the line from the card.
- Wordmark: the logo wordmark `["HACKTIVITY", "CYBER AWARE"]`, with `mark_y` 0.14 at 1:1, as the r1 close and ca16.
- Lint: a probe edit with this block, the 10.955 s duration and both VO cues was run through `tools/video/remotion/scripts/lint-edit.mjs` on 27 Nov. Result: two "not voiced yet" warnings and the two errors any one-shot probe gives (no `ca_open`; a seam on the first shot). Nothing on `only`, the chips, `timing` or the split. No still was rendered: one frame per aspect in stage 1 (about 3 s in) and stage 2 (about 9 s in) is due before the render, 1:1 first.

"Also inside" sources: if you can't reach them, att `:407` and def `:311` ("If you can't reach the person to check, ask someone who would know, such as the finance manager"); how a voice gets copied, att `:406` and def `:310` (the episode's own heading); when the call is real, def `:105`–`:131` (Ravinder's genuine voicemail from the train). No VO refers to the chips. None repeats the lesson, the faked number (now in the cut) or Graham's bank-change line.

Seat labels: left `SCAMMER`, right `FINANCE`. Corner chips, in order: `THE BOSS IS CALLING` (19, hook), `FINANCE OFFICE` (14), `THE EMAIL` (9), `FINANCE REPLIES` (15), `A VOICEMAIL` (11), `THEN AN EMAIL` (13), `THEN A LIVE CALL` (16, office), `HIS NUMBER ON THE SCREEN` (24, pick). None is a game term. Each chip is on for its whole shot.

## Framing per aspect

Whole-multiple scales only (16:9 and 1:1 at 1, 2 or 3; 9:16 at 0.5625, 1.125 or 1.6875). No push-ins. Crop centres on whole source pixels.

| Shot | 16:9 | 9:16 | 1:1 | Take per aspect | Note |
|---|---|---|---|---|---|
| hook, office | 2 | 1.125, `cx` 0.40 | 2 | `t01r` in all three | In the 23 Nov take the game canvas is x 288–1248 of a 1920-wide frame. 16:9 at 2 is a 960 x 540 window, the room's full width, centred on Graham (about x 588, y 640): Graham, the desk, the player and the kiosk. 1:1 at 2 is 540 x 540 on Graham. 9:16 at 1.125 with `cx` 0.40 is exactly the room (x 288–1248). Check the canvas position on the retake before fixing numbers |
| topic | 3 | 1.6875 | 2 | `t04c` (narrow) in all three | The five rows are 496 x 293 source pixels. 16:9 at 3 (640 x 360) shows only the rows, 72 px either side. 9:16 at 1.6875 is a 640-px-wide window. 1:1 at 2 (540 x 540) leaves 22 px either side; 3 does not fit. Centre on the list's own box (`frame:list`), not a fixed `cy`: hiding the tabs and count moves the list up about 62 px |
| build | 2, centred on the From row | 1.125 | 2 | `t02c` / `t02d` / `t02d` | "Send as" line hidden in the take, so no crop depends on it |
| lands | 2, centred on the reply | 1.125 | 2 | `t02c` / `t02d` / `t02d` | sender, subject and the one line in frame; inbox list out of the window if the reply opens beside it |
| voicemail, email | 2 | 1.125 | 2 | `t05` / `t05b` / `t05b` | centre from the take's card marks; the waveform inside the crop in every aspect |
| pick | 1 | 1.125 | 1 | `t06` in all three | chat view; both answers in frame, the subtitle bar hidden, "[Say nothing]" out. If the dry run shows the answers need a different scale to fit at 9:16, it stays on the whole-multiple set |

How the 9:16 output fills its height from a 1080-px-tall source at 1.125 depends on the engine's layout and is checked on the first preview frame.

## Takes

Every existing ca07 take was recorded on 23 Nov, before the needs-stand change (282c2c08f and 3a82ae52e, 27 Nov). Room shots from before that date are retaken. Panel-only shots are not affected by it.

### Retake

**`t01r_graham_call`** (replaces `t01_graham_call`; feeds hook and office). The old take predates the stand fix and shows the coffee station and two colleagues who may now stand elsewhere.

- Script: `tools/video/takes/ca07/t01_graham_call.mjs`, with one change: the injected stylesheet hides Graham's world speech bubble (460 x 90 source pixels at x 358–818, y 455–545 in the old take). The dry run finds the bubble's selector. The take asserts the bubble is not visible at any mark and that both lines' audio still plays.
- Entry state (step-away flags): `--set episode_e7_voice_ceo_state={"done":["brief","osint","write","flip","defend"]} --set episode_e7_voice_ceo_defend_complete=true --set kit_defend_done=true --set kit_attack_done=true --set episode_e7_voice_ceo_defend_percent=60 --set kit_quiet=true`, with `--hide-hud --zoom-step 1`, `BE_SPRITE=female_office_worker_v2`. Keep the percent under 85.
- After recording: run `silencedetect` at -40 dB and set both windows from speech start, as in the cast table. Check the office out-point by frame: no "!" cue, no menu. Note the canvas position for the framing table.

### New takes

**`t04c_finance_line_listonly_narrow`** (topic, all aspects). The existing list-only take is wide only and shows "0 of 5 sorted" under the header; `t04b` is not list-only (it opens the genuine card at 11.5 s).

- Script: copy `t04b_finance_line_narrow.mjs` (the narrow wrapper of `t04_finance_line.mjs`) and run it with `CA07_LIST_ONLY=1`.
- Entry state (defend seed): `--set episode_e7_voice_ceo_state={"done":["brief","osint","write","flip"]} --set phish_ceo_voice_target_attempts=1`, `--hide-hud --zoom-step 1`. The kiosk opens on the Defend panel; press "Open the voicemail", then Start.
- Extra hides in the injected stylesheet: the "0 of 5 sorted" line, the step tabs ("1 Brief", "2 Sort", "3 Review", "4 Result"), and the empty reading pane's "Select a message to read it." The take asserts that "sorted" is not visible.
- Hold the list 9 s, open nothing. Marks: `list`, `frame:list` (the list's box), `list-held`.
- Window: the 7.163 s starting 0.3 s after the list is on screen by frame. In the old take the `list` mark was 1.2 s later than the list itself, so set the in-point by frame, not by the mark.

**`t02c_attack_reply` and `t02d_attack_reply_narrow`** (build and lands). Copy `t02_attack_run.mjs` and its narrow twin. Entry state: fresh game, no flags.

- As `t02` up to Send (the research steps are needed for the client to have someone to write to; they are not used in the cut).
- Extra hides, on top of `ATTACK_HIDE`: the composer's "Send as" line; the seeded inbox row and its subject; in the result panel the banner "It landed. They acted on it.", `.mail-checklist-reply` and `.mail-checklist-replyto`. The take asserts that none of "Red team", "Red-team", "Authorised", "In scope", "It landed", `analyst@` is visible at any mark.
- Tom's reply, once opened, has its own header. If it prints a To line with the learner's account address, hide that line in the stylesheet; the sender, subject and the one line are all beat 6 needs.
- From filling: keep the 3.3 s between the name and the address (`slot1`, `slot2`).
- After Send: do not close the client. Wait for Tom Reilly's reply (about 6 s after Send in the dry run), open it, hold 7 s. Never press Continue.
- Marks: as `t02`, plus `reply-row` (arrival), `reply-open`, reply box, `frame:reply`.
- Windows. Build: `slot1` minus 0.6 s, for 4.213 s (name in at 0.6 s, address at about 3.9 s). Lands: `reply-open` plus 0.3 s, for 5.899 s.
- Dry run first: how the reply looks when opened, whether a To line shows, and whether any other trade wording is in that view. If it cannot be framed cleanly, beat 6 falls back to Send and the result panel's three tick rows ("He would take the call" first) from the same take, with the hides above; v23 and the timing do not change.

**`t05_cloned_card` and `t05b_cloned_card_narrow`** (voicemail and email). Copy `t04_finance_line.mjs` and its narrow twin.

- Entry state: the defend seed, as `t04c`.
- One injected stylesheet (`!important`): the count line and step tabs as `t04c`, the verdict buttons and their hints, every transcript line of the cloned voicemail after the first, and the body of the "Need this paid today" email. The waveform stays.
- Open the row "07700 900771 (not in your contacts)". Hold 7.5 s. Marks: `card-open`, card box, `frame:card`.
- Back to the list, open "Need this paid today". Hold 6.5 s. Marks: `email-open`, header box, `frame:email`.
- Windows: `card-open` plus 0.3 s for 6.320 s (0.88 s spare); `email-open` plus 0.3 s for 4.213 s (1.99 s spare). The card animates in, so never cut on the mark itself.
- Press nothing else. Never on screen: a verdict, feedback, the genuine cards.

The voicemail's first line is the tell and is shown on purpose (S7). The rest of the transcript and the email body stay hidden.

**`t06_graham_pick`** (pick). New script beside `t01_graham_call.mjs`, using its helpers plus `talkTo`.

- Entry state: the step-away flags, exactly as `t01r`.
- Injected stylesheet: hide the chat's subtitle bar text (the burned caption carries Graham's reply) and "[Say nothing]" if it can be hidden without moving the two answers. The take asserts the bar's text is not visible after the pick. The reply's audio must still play.
- Kiosk, Look up, let G1 and G2 play. When G2's audio ends, talk to Graham. Wait for the two answers, then:
  - +0.0 s: both answers on screen, cursor away from them;
  - +1.0 s: the cursor arrives on "Go ahead. It's his own mobile on the screen, so it's him." and rests there, with the option's hover state showing;
  - +2.5 s: the cursor moves up to "Hang up. Ring Ravinder on his saved mobile, and Ashcarr on the number on file.";
  - +3.0 s: click.
  - Hold until the reply audio ends plus 1.0 s.
- Answer within 45 s of G2, or a timer answers for you.
- Marks: `chat-open`, `choices` (texts), `rest` (cursor on the wrong answer), `pick`, `audio-start`/`audio-end`, `tts`, `end`.
- Window: `pick` minus 2.5 s, for 6.320 s. The answers are then on screen from the first frame and for 2.5 s before the click; the cursor rests on the wrong answer from 0.5 s to 2.0 s. Measure the reply's speech with `silencedetect`.
- Dry run first: whether the chat repeats the G2 line before the answers (the cut starts after it either way); whether the cursor and the hover state are visible in the capture (if no cursor is drawn, the hover highlight alone must show which answer is under it); whether the subtitle bar hides cleanly at 16:9 and at the narrow width; whether "[Say nothing]" can be hidden or must be cropped; whether both answers fit the 9:16 window.

### Not used

`t01_graham_call` (replaced), `t02_attack_run` and `t02b_attack_run_narrow` (the composer shows the "Send as" line and the inbox the seeded row), `t03_agnieszka_flip`, `t04_finance_line` (both runs), `t04b_finance_line_narrow`.

## Notes for the edit

- `beat.period` 0.42135.
- The lesson card follows Graham's "ring them both myself" with no gap.
- `also` and `close` are one `ca-close` shot in two stages, with the `ca` block above.
- Hook, office and pick: `lines[]` from the cue table, `"caption_breaks": true`, no `speaker`.
- `onCard: "hide"` on v21, v24, v27, v28 and v29.
- Every `vo[].end` is its shot's cut minus 0.1 s (the table's last timing column).
- After voicing: re-run every gate on the trimmed clips, swap any clip over its gate for its reserve, and re-set `reveal.at` on the lesson card from the clip.
- Before the render: one still per aspect of the close in stage 1 and stage 2, and one of each room shot to confirm the scale-2 windows.
- Never on screen: the brief and scope panels; the seeded inbox email and its sender; the learner's mail account name and its address; the ask template text; the email body in either half; "It landed. They acted on it.", "Their reply is on its way..." and "In real life a reply..."; a verdict or feedback; a count or tally; the step tabs; "[Say nothing]"; Graham's speech bubble; the chat subtitle bar's text; the debrief.
- Known weak point with the sound off: the topic list does not show which row is the copied voice, so v20's caption carries that claim alone until beat 8.

## Owner questions

1. **Shipped finals.** Default: leave the 25 Nov finals up and replace them in one step when the new ones are exported.
2. **Seat word.** The red card and v21 say "scammer"; the fixed "The only..." line says "attacker". Default: keep both.
3. **Chip on the pick, `HIS NUMBER ON THE SCREEN`.** It gives a muted viewer the temptation even if they miss the option text. Default: in. Out costs nothing.
4. **"Also inside" first chip.** "Faked caller numbers" is now shown in the cut, so the row uses "If you can't reach them". Default: the new chip. If "Faked caller numbers" is preferred, drop the pick chip in question 3 so the phrase is not on screen twice.
5. **v25 wording.** Kept: "Sounds like Ravinder, your boss, and says don't ring him." The other option, "A voicemail in your boss's voice says don't ring him." (10 words, 0 stops, 5.70 s, gate 0.420 s; caption 26, 26), names the voicemail aloud and drops the name. Default: keep.
6. **A cloned voice you can hear.** The episode's voicemails have no audio. Default: not for this cut; add it to the ideas backlog and revisit the trailer if the episode gains a voicemail player.

Closed since round 3: captions on Graham's three shots (CA0: burned captions, bubble and subtitle bar hidden); the pick beat (CA0: in, 2.5 s options hold, cursor rest on the wrong answer).

## Episode text changes requested

No scenario file is edited by this script. Until these change, every one is hidden in the take or kept out of frame. Each asks for the scammer's seat to be named in the scammer's terms, with no authorised-test framing.

| # | File:line | Text now | Request |
|---|---|---|---|
| 1a | att `:5` (scenario brief) | "You're on an authorised exercise at Brightwell Foods... First you're on the red team" | Reword in the scammer's terms, for example "First you play the scammer" |
| 1b | `scenarios/ca07_voice_ceo/mission.json:3` | "On an authorised exercise at Brightwell Foods, a fictional company, you first play the attacker" | "At Brightwell Foods, a fictional company, you first play the scammer" |
| 2 | att `:358`; def `:285` (`scopeNote`, printed in the episode panel) | "Authorised exercise at Brightwell Foods, a fictional company. In scope: ..." | Drop "Authorised exercise" and "In scope"; keep "a fictional company" and "No real person's voice is used" |
| 3 | att `:389`; def `:298` (step briefs) | "You're on an authorised exercise... First you're on the red team" | As row 1a |
| 4 | att `:563` (mail account `displayName`) | "Red-team analyst" | A plain name for the learner's own account, for example "You" or "Your account" |
| 5 | att `:593`, `:598`, `:599` (seeded email) | sender "Red team lead"; subject "Authorised exercise: Brightwell Foods (finale)"; body "In scope: this inbox and the people on it", signed off "Red team lead" | Rename the sender, the subject and the sign-off; drop "In scope" |
| 6 | att `:1184` (kiosk observations) | "first the red-team brief and research" | "first the scammer's brief and research" |

Not requested: the engine's result banner "It landed. They acted on it." and its two follow-on lines (`public/break_escape/js/minigames/mail-client/mail-bridge.js:616`, `:790`, `:797`) are shared by every episode; the trailer hides them.

## R2 dispositions

Sell and truth review (`ca07_trailer_script_r3_review_R2_sell.md`):

| Finding | What was done |
|---|---|
| Major 1 the wrong answer cannot be read | Agreed, on CA0's terms. The cursor rests on the wrong answer from 0.5 s to 2.0 s, the click is at 2.5 s, Graham's reply says the right answer. The pick is 15 beats (6.320 s), not the 16 proposed: with the close now needing 18 beats for stage 1, a 16-beat pick would leave a 7-beat plate and a v29 ceiling of 2.549 s against a 2.40 s plan. The chip `HIS NUMBER ON THE SCREEN` is in (question 3) |
| Major 2 two calls read as one | Agreed. Chip `THEN A LIVE CALL` on beat 10 from the first frame; T3 note added |
| Major 3 caption ruling not written through | Agreed. Beat 1, 10 and 11 descriptions, the caption section, the framing table, both take specs and the `.srt` count (six cast cues) are rewritten. "Go ahead?" is its own cue, held to the cut |
| minor 1 v23 ambiguity | Agreed. v23 is "Tell finance: pay today, and keep it quiet."; reserve "Tell finance to pay today, quietly." |
| minor 2 the hook names a stranger | Agreed. Chip `THE BOSS IS CALLING` on the hook |
| minor 3 v25 leans on a sound | Line kept, as the review advises. The waveform is kept inside every crop (T9 note, framing table, `t05` spec). The optional wording is question 5 |
| minor 4 the reply view may print the account address | Agreed. `analyst@` added to the `t02c` assert list and the dry-run checks; hide the To line if it shows |
| minor 5 text-change row 1 misquotes `mission.json` | Agreed. Row split into 1a and 1b with the real text and the requested wording; row 5 lists the sign-off |
| minor 6 T9 note counts part of the email footage | Agreed. The note gives 14.325 s, 6.320 s and 27.808 s |
| minor 7 "Faked caller numbers" is in the cut | Agreed. Replaced with "If you can't reach them" (23), sourced; question 4 |
| Owner-question recommendations | 1, 2 and 5 taken as defaults; 3 and 4 are closed by CA0 |

Timing and silent-viewing review (`ca07_trailer_script_r3_review_R2_timing.md`):

| Finding | What was done |
|---|---|
| M1 cast captions have no cue table; the subtitle bar doubles | Agreed. The review's cue table is in "Burned captions", with the pick row moved to the 2.5 s click and "Go ahead?" held to the cut (7.163) instead of 7.05. `t01r` hides the bubble, `t06` hides the subtitle bar by stylesheet. The bubble-size sentence is gone |
| M2 stage 1 of the close never draws | Agreed. Explicit `ca.timing`; "chips from 0.0 s" is now "from 1.0 s"; `cta`, wordmark and the 1:1 `mark_y` stated. Probe edit linted |
| M3 1:1 caption and chips collide | Agreed, the `ca.only` route. v28 has `onCard: "hide"` and the line is on the card in all three aspects. One change from the review's numbers: the tag is at 1.0 s, not 1.2 s, so the words are on the card when v28 starts at 1.0 s (rule M13). The split is at 18 beats; v28's gate to it is 0.314 s |
| M4 room shots at scale 1 | Agreed. Hook and office at 2 / 1.125 (`cx` 0.40) / 2, with the canvas check on the retake |
| M5 pick options on screen for 1.5 s | Agreed. 2.5 s hold, 15-beat pick. The two beats come from the spare under 75 s, so office stays at 17 beats (G2 clear 0.725 s, not 0.304 s). The plate is 8 beats as the review proposed |
| m1 beat period | Agreed. 0.42135, stated for the edit list |
| m2 cards repeat their captions | Agreed. `onCard: "hide"` on v21 and v24 |
| m3 v27 reveal time is a guess | Agreed. 2.6 s stays as the planning figure; the script says to re-set `reveal.at` from the voiced clip before the render |
| m4 pick reply, measured | Agreed. The cast table carries the measured clip (2.933 s of speech); the caption holds to 0.3 s before the cut |
| m5 dead air after voicing | Agreed. `vo[].end` is each shot's cut minus 0.1 s; the predicted silent tails are listed; the gate stays on the formula |
| m6 topic scale | Agreed. 3 / 1.6875 / 2, centred on the list's own box |
| m7 v28 and v29 are batch lines | Agreed. New ceilings stated: v28 6.284 s, v29 2.971 s. Voice them first |
| m8 silent walk weak points | The v4 caption now holds to the cut, covering the address row. The topic list not marking the copied-voice row is noted for the edit and left: fixing it needs a new shot |
| m9 music end | Restated: 166.009 s of 168.56 s. The track length is still the earlier script's figure, not probed |
