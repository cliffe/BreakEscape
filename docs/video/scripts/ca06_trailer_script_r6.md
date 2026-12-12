# ca06 trailer script, round 6 (Texts and QR codes)

Status: script round 6, 27 Nov 2026. A standalone script under the CA trailer house rules (`docs/video/recipes/ca-trailer-rules.md`, including M12 to M15). Not captured, not rendered; the narrator lines v30 and v31 are voiced and the rest are as listed in the VO table. Length 73.60 s (108 beats), the same beats, shots and narrator lines as round 5; this round changes the 9:16 sticker framing, the inset label, the fallback timing of v4b, how the shared close clips are cited, the scope assert and the `t13` pass test. It replaces `ca06_trailer_script_r5.md`, which stays as the record along with the shipped cut (`ca06_trailer_script.md`, round 1.1, exported 25 Nov at 73.0 s; edit lists `ca06_trailer_r1.json` and `_r1_narrow.json`).

Defaults in force until the owner answers: the fixed "The only..." line, spoken once over the close card and shown on it; a text-only "Also inside:" row with no VO; the lesson worded "before you open it" (owner question 1); the episode's "authorised exercise" and "red team" wording kept out of frame and logged under "Episode text changes requested". The learner plays the attacker and then the defender. Nothing in the trailer frames the attack as an audit or an authorised test.

**Thread (T3):** A QR code is a link you cannot read: you send a colleague to one, then you find one taped to the car park barrier, and the phone shows you where it goes.

**The episode's own image (T9):** a parking notice with a sticker over its code, and a colleague standing in front of it asking if it is one of ours. Builder footage is 5.45 s (`write`), under T9's 6 s; the 3.41 s `lands` shot is the result, not the builder. There is no research shot.

**First-half trick and defend-half item (T4):** first half, the learner writes as Facilities and tells Kaylee to "Scan the QR code on the parking notice" (`ca06_texts_and_qr/scenario.json.erb`:535). Defend half, the item opened is a parking code, "Staff car park: set up contactless payment" (`:239`), taped to the barrier (`:244`) and captioned Tarrowby Facilities (`:245`). Same trick: a parking code that claims to be from Facilities. v24 says so: "Same trick".

**The one lesson (T2):** narrator, v25: "Check where a code goes before you open it." The episode says it at `:413` ("On a notice, check where the code goes before you would scan it.") and `:157` ("press 'Where does this code go?' to see the address behind the code"), and the phone has a button for it, "Where does this code go?" (`public/break_escape/js/minigames/inbox-triage/triage-kinds.js:553`). The trailer says "open" where `:413` says "scan", because pointing a phone camera at a code is what shows its address; the thing to hold back is opening it. Owner question 1.

Rules followed: every S, T, M and W rule in `ca-trailer-rules.md`. This script forbids nothing about saying the lesson (W7).

Music: as `tools/video/edits/ca06_trailer_r1.json`: PeaceFolk "Gently Decaying", start 28.151 s, gain -5 dB, fade out 2.5 s, duck -10 dB, 88.04 bpm, period 0.6815 s, offset 0. Every shot is a whole number of beats, so every cut is on the grid.

## Beat table

| # | Beats | Time (s) | Dur | Shot | On screen | How it serves the thread | Narrator | Game voice |
|---|---|---|---|---|---|---|---|---|
| 1 | 6 | 0.00–4.09 | 4.09 | hook | `t08_zainab_to_notice` 6.465–10.554: Zainab walks to the notice on the wall; the notice and its code are in frame from the first frame. Two timed captions, no speaker name | The topic as a colleague meets it: a notice nobody remembers | none | Zainab: "Is that new? I've not seen a parking notice up in here before." |
| 2 | 9 | 4.09–10.22 | 6.13 | open | `ca-open`: Texts and QR codes / Tarrowby Logistics | Brand and title | **v1** | none |
| 3 | 9 | 10.22–16.36 | 6.13 | define_a | New take `t11_parking_qr`, first hold: the parking notice on the phone, cropped close on the code and its caption "Tarrowby Facilities". No button in the take yet | Says what a QR code is, over a QR code | **v20** | none |
| 4 | 6 | 16.36–20.45 | 4.09 | define_b | `t11_parking_qr`, same hold, cropped on the heading and the body: "Scan to set up your vehicle and card. Vehicles not set up may be clamped." | Says what this one wants, over the words that prove it | **v21** | none |
| 5 | 8 | 20.45–25.90 | 5.45 | sticker | New take `t13_notice_sticker`: the notice on the depot wall, Zainab standing at it, the player walking up; zoom 2 in 16:9 and 1:1, zoom 1.125 in 9:16 (output scale 2 in all three). No bubble, no panel. From 0.6 s an edit-layer inset magnifies the notice from the take's own frame at 4x, where the sticker over the code can be read (M15) | How a fake code gets in front of staff: the attacker's side of a notice | **v22** | none |
| 6 | 5 | 25.90–29.30 | 3.41 | attack | Chapter card, red: "You play the attacker" | Hands the viewer the attacker's job | **v2** | none |
| 7 | 8 | 29.30–34.76 | 5.45 | write | Re-recorded `t02_attack_run`: the message being written. The sender slots already read Dev Acharya and his address; the parking line is set before the shot opens, the scheme name fills about 1.2 s in, the ask about 3.3 s in. The "Send as" row is hidden | The learner's attack: send someone to a code | **v4**, **v4b** | none |
| 8 | 5 | 34.76–38.16 | 3.41 | lands | Re-recorded `t02_attack_run`: Send is clicked 0.40 s in and the result panel follows within 0.15 s and holds: "It landed. They acted on it." with three ticks. The shot ends on the result panel | It works: she scans | **v26a**, **v26b** | none |
| 9 | 5 | 38.16–41.57 | 3.41 | defend | Chapter card, blue: "Now it's your phone" | Seats flip | **v23** | none |
| 10 | 8 | 41.57–47.02 | 5.45 | item | `t11_parking_qr`, first hold, the whole notice: heading, body, code, caption | The same trick, aimed at the viewer | **v24** | none |
| 11 | 8 | 47.02–52.48 | 5.45 | zainab_end | `t07_notice_beat` 10.59–16.04: Zainab at the wall notice. Two timed captions | The question a QR code leaves you with | none | Zainab: "This one says my parking permit needs renewing. Is it one of ours?" |
| 12 | 9 | 52.48–58.61 | 6.13 | reveal | `t11_parking_qr`, second hold: "Where does this code go?" is pressed 0.4 s in and the line appears: "This would have gone to: https://tarrowby-parking.example/pay". Heading out of frame | The answer to Zainab, and the one lesson, shown being done | **v25** | none |
| 13 | 5 | 58.61–62.02 | 3.41 | choice | New take `t12_canteen_choice`: the canteen menu code, "How was lunch? Rate this week's menu", with the "Where does this code go?" button and the verdict buttons in frame. Nothing pressed. No narrator (M9) | A second code, the check on offer, and a choice a careful person could get wrong: this one is real (S6) | none | none |
| 14 | 17 | 62.02–73.60 | 11.59 | close | `ca-close`, two stages: "The only..." lines and the "Also inside:" chips from 1.2 s; the plate "Learn on Hacktivity.co.uk" from 7.8 s | The course claim, what else is inside, where to go | **v30**, **v31** | none |

Total 73.60 s = 108 beats x 0.68151 s (60 / 88.04), inside 70 to 75 s. Hook 4.09 s. Recomputed by script from the beat counts; shot starts fall on beats 0, 6, 15, 24, 30, 38, 43, 51, 56, 61, 69, 77, 86 and 91.

Why `choice` passes S6: every code before it is a fake, so a careful viewer leans towards Report. The canteen code is genuine (`:275` `"isPhish": false`; it goes to `forms.tarrowby.example/canteen-menu`, `:270`, and the episode says "A QR code is fine when you'd expect one", `:278`). The right answer is not obvious at a glance. The button on the card is the check v25 has just taught, left for the viewer to press.

## VO table

Voice: Sulafat, ca15 style. Rate read = words x 0.57 s. Stops read = words x 0.495 s + 0.3 s for each internal stop. The longer governs (M3); a voiced clip uses its measured length. Gap = time from the governing end to the next line or the cut; it passes at 0.30 s or more. Max clip = the longest trimmed clip that still leaves 0.30 s. Cached clips are held to 3.0 words a second.

| id | Text | Words | Stops | Rate read (s) | Stops read (s) | Governs (s) | Shot, offset: start (s) | End (s) | Next line or cut (s) | Gap (s) | Gate | Words/s | Max clip (s) | State |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| v1 | Hacktivity Cyber Aware: Security awareness training you can play. | 9 | 1 | 5.13 | 4.76 | 5.112 measured | open +0.20: 4.29 | 9.40 | cut 10.22 | 0.82 | pass | 1.76 | 5.63 | voiced: copy `~/video-takes-local/ca16/vo/Sulafat_v2/trim/v1.mp3` |
| v20 | A QR code is a link you can't read. | 9 | 0 | 5.13 | 4.46 | 5.130 | define_a +0.20: 10.42 | 15.55 | cut 16.36 | 0.80 | pass | 1.75 | 5.63 | **to voice** |
| v21 | This one wants your card details. | 6 | 0 | 3.42 | 2.97 | 3.420 | define_b +0.20: 16.56 | 19.98 | cut 20.45 | 0.47 | pass | 1.75 | 3.59 | **to voice** |
| v22 | Scammers stick their code on a real notice. | 8 | 0 | 4.56 | 3.96 | 4.560 | sticker +0.20: 20.65 | 25.21 | cut 25.90 | 0.69 | pass | 1.75 | 4.95 | **to voice** |
| v2 | First, you play the attacker. | 5 | 1 | n/a | n/a | 2.400 measured | attack +0.20: 26.10 | 28.50 | cut 29.30 | 0.81 | pass | 2.08 | 2.91 | voiced (`v2.mp3`) |
| v4 | Pretend to be Facilities. | 4 | 0 | n/a | n/a | 1.872 measured | write +0.20: 29.50 | 31.38 | v4b at 31.80 | 0.43 | pass | 2.14 | 2.00 | voiced (`v4.mp3`) |
| v4b | Ask her to scan the parking code. | 7 | 0 | n/a | n/a | 2.448 measured | write +2.50: 31.80 | 34.25 | cut 34.76 | 0.50 | pass | 2.86 | 2.65 | voiced (`v4b.mp3`) |
| v26a | Send it. | 2 | 0 | 1.14 | 0.99 | 1.140 | lands +0.10: 34.86 | 36.00 | v26b at 36.50 | 0.50 | pass | 1.75 | 1.34 | **to voice** |
| v26b | Kaylee scans. | 2 | 0 | 1.14 | 0.99 | 1.140 | lands +1.74: 36.50 | 37.64 | cut 38.16 | 0.53 | pass | 1.75 | 1.37 | **to voice** |
| v23 | Now it's your phone. | 4 | 0 | 2.28 | 1.98 | 2.280 | defend +0.20: 38.36 | 40.64 | cut 41.57 | 0.93 | pass | 1.75 | 2.91 | **to voice** |
| v24 | Same trick, taped to the car park barrier. | 8 | 1 | 4.56 | 4.26 | 4.560 | item +0.20: 41.77 | 46.33 | cut 47.02 | 0.69 | pass | 1.75 | 4.95 | **to voice** |
| v25 | Check where a code goes before you open it. | 9 | 0 | 5.13 | 4.46 | 5.130 | reveal +0.20: 52.68 | 57.81 | cut 58.61 | 0.80 | pass | 1.75 | 5.63 | **to voice** |
| v30 | The only security awareness training where you play the attacker first. | 11 | 0 | n/a | n/a | 4.752 measured | close +1.20: 63.22 | 67.97 | v31 at 70.02 | 2.05 | pass | 2.31 | 6.50 | voiced, shared across the batch: copy `~/video-takes-local/ca_batch/vo/Sulafat_v2/trim/only.mp3` |
| v31 | Learn on Hacktivity.co.uk. | 3 | 0 | n/a | n/a | 3.048 measured | close +8.00: 70.02 | 73.07 | cut 73.60 | 0.53 | pass | 0.98 | 3.29 | voiced, shared across the batch: copy `~/video-takes-local/ca_batch/vo/Sulafat_v2/trim/cta.mp3` |

14 narrator lines: 8 to voice (v20, v21, v22, v26a, v26b, v23, v24, v25), 6 from cache (v1, v2, v4, v4b, v30, v31). v30 and v31 are the same text in every trailer of the batch and are cited by path, not by episode: `~/video-takes-local/ca_batch/vo/Sulafat_v2/trim/only.mp3` (4.752 s, 11 words, 2.31 words a second, ceiling 6.50 s) and `~/video-takes-local/ca_batch/vo/Sulafat_v2/trim/cta.mp3` (3.048 s, 3 words, 0.98 words a second, ceiling 3.29 s). Both pass.

Notes on single rows:

- **v1** is the W4 line at its measured 5.112 s. The clip in `ca06/vo/Sulafat_v2/trim/v1.mp3` (4.704 s) is an older line and is not used.
- **v4** has 0.43 s of gap, under the 0.50 s that calls for a reserve. It is a measured clip, so the gap cannot grow and no reserve is needed.
- **v24** counts Same, trick, taped, to, the, car, park, barrier: eight words, one internal stop.
- **v26a and v26b** are two cues so that each can be placed. The `lands` window is cut from the Send click, so the click is 0.40 s into the shot and the result panel is up by 0.55 s. "Send it." starts 0.30 s before the click; "Kaylee scans." starts 1.19 to 1.34 s after the result appears, and the chip with her reply comes on at the same moment. The cached v5 ("Send it to Kaylee.", 1.320 s, 3.03 words a second) is over the cap and not used.
- **v30 and v31** are measured clips, so the gates are the real lengths. v31 is written as three words, but the voice reads "Hacktivity dot co dot U K"; it gates on 3.048 s, not on the written count. v30 ends at 67.97, 1.85 s before the split (69.82) and 2.05 s before v31.

After voicing, measure each trimmed clip against Max clip. **A clip over its maximum is swapped for its reserve line; it is never trimmed, sped up or given time from a neighbour (M4).** Reserves written now:

| id | Reserve wording | Words | Stops | Governs (s) | End (s) | Gap with reserve (s) | Caption (counts) |
|---|---|---|---|---|---|---|---|
| v21 | It wants your card details. | 5 | 0 | 2.85 | 19.41 | 1.04 | "It wants your card details." (27) |
| v24 | The same trick, on the barrier. | 6 | 1 | 3.42 | 45.19 | 1.83 | "The same trick,\non the barrier." (15, 15) |

v26a and v26b are two words each and have no shorter wording. If either clip is over its maximum, drop v26a (the click shows the send) and place v26b alone at lands +0.60: it ends at 1.74 s of 3.41 on the gate.

v30 and v31 are fixed wording and cannot take a reserve. Both measured clips are inside their ceilings (4.752 s of 6.50 s, 3.048 s of 3.29 s), so the one-beat extension is not needed and the close stays at 17 beats.

No narrator line sits over a cast line (M9). Hook: measured on the take's audio track, Zainab's speech runs 6.616–7.349 and 7.977–10.032 s, which is 0.15–0.88 and 1.51–3.57 s of the 4.09 s shot, ending 0.52 s before the cut. `zainab_end`: bark audio 10.687–15.526 in the take, 0.10–4.94 s of 5.45, 0.51 s before the cut; the out (16.04) is 0.11 s before the take's `end` mark. `choice` is 3.41 s with no voice, under the 4 s limit in S1.

Where each line rests in the episode (T11); line numbers are `scenarios/ca06_texts_and_qr/scenario.json.erb`:

- **v1**: W4, shared opening line.
- **v20**: the topic line (T1), nine words. `:255`: "exactly where you can't see the address before you scan"; the phone hides the address until "Where does this code go?" is pressed.
- **v21**: `:241`: "Scan to set up your vehicle and card"; `:259`: "The page would take your card details and your number plate".
- **v22**: `:1241`: "A printed notice about staff parking permits" and "The code is on a sticker, stuck over whatever was printed there."; `:421`: "The sticker came down"; `:668`: Tarrowby's own parking notice on the board. The line claims a real notice and a scammer's code on it, and nothing about what was underneath. Third person: the learner does not do this (S3).
- **v2**: the learner writes and sends one message (`:700-705`, `:535`).
- **v4**: attacker's side, imperative (S2). `:468`: "Facilities at Tarrowby is run by Dev Acharya".
- **v4b**: attacker's side, imperative (S2). `:535` and `:565`.
- **v26a, v26b**: attacker's side (S2). Target Kaylee Dunford (`:701-704`); her landed reply is "Cheers Dev, scanning it now so I'm on the list." (`:789`). True on the landed path, which is the path the take records.
- **v23**: `:157`: "six things are waiting on your work phone".
- **v24**: `:244`: "Taped to the barrier at the staff car park entrance"; "same trick" is T4 above. The take hides the notice's "Seen:" line, so the narrator adds the barrier and does not read the screen (T8).
- **v25**: the lesson (T2). `:413`, `:157`, and `:256`: "The code goes to tarrowby-parking.example. Tarrowby's own pages are on tarrowby.example". No stronger than the episode: the picture shows the address being read and nothing being opened.
- **v30**: the batch's fixed S4 line. A claim about the course; also true of this episode, where the learner builds and sends an attack.
- **v31**: W3, exact string.

## Burned captions

Every caption line is at most 28 characters in every aspect (M5); counts are from a script. Narrator captions go in `vo[].caption` with `\n` (M7). Cast-line shots take `"caption_breaks": true`, `\n` in `lines[].text` and no `speaker` (M6).

- v1: "Hacktivity Cyber Aware:\nSecurity awareness training\nyou can play." (23, 27, 13). `ca-open` draws no caption; this is the `.srt` text
- v20: "A QR code is a link\nyou can't read." (19, 15)
- v21: "This one wants\nyour card details." (14, 18)
- v22: "Scammers stick their code\non a real notice." (25, 17)
- v2: "First, you play\nthe attacker." (15, 13). `onCard: "hide"`: the card title says it. Audio and `.srt` stay (M12)
- v4: "Pretend to be Facilities." (25)
- v4b: "Ask her to scan\nthe parking code." (15, 17)
- v26a: "Send it." (8)
- v26b: "Kaylee scans." (13)
- v23: "Now it's your phone." (20). `onCard: "hide"`: the card title is the same words. Audio and `.srt` stay (M12)
- v24: "Same trick, taped to\nthe car park barrier." (20, 21)
- v25: "Check where a code goes\nbefore you open it." (23, 19)
- v30: "The only security awareness\ntraining where you play\nthe attacker first." (27, 23, 19). `onCard: "hide"`: not drawn over the close card, see Cards. Audio and `.srt` stay
- v31: "Learn on Hacktivity.co.uk." (26). `onCard: "hide"`: not drawn over the close card, see Cards. Audio and `.srt` stay
- hook (cast): "Is that new?" (12)
- hook (cast): "I've not seen a parking\nnotice up in here before." (23, 25)
- zainab_end (cast): "This one says my parking\npermit needs renewing." (24, 22)
- zainab_end (cast): "Is it one of ours?" (18)

Zainab's speech bubble is drawn by the game and is in frame on both of her shots, so her words appear in the bubble and in the caption. Both stay: M12 requires the caption, and a doubled bubble on a reused shipped take is a minor at most. `t13` is a new take and has no bubble in its window.

## Cards and chips

| Shot | Style | Text (characters) |
|---|---|---|
| open | `ca-open` | "Texts and QR codes" (18) / "Tarrowby Logistics" (18) |
| attack | `ca` chapter, `"chapter": "attack"` (red), title only | "You play the attacker" (21) |
| defend | `ca` chapter, `"chapter": "defend"` (blue), title only | "Now it's your phone" (19) |
| close | `ca-close`, two stages | see below |

**Close card (`ca-close`, 17 beats, 11.59 s).** Fields as `CaClose` takes them:

| Field | Value | Note |
|---|---|---|
| `ca.name` | "Texts and QR codes" (18) | |
| `ca.wordmark` | `["HACKTIVITY", "CYBER AWARE"]` | The logo wordmark, as ca16 (M13) |
| `ca.layout` | `{ "1:1": { "mark_y": 0.14 } }` | As ca16; without it the 1:1 chips overflow (M13) |
| `ca.only` | ["The only security awareness", "training where you play", "the attacker first."] (27, 23, 19) | Stage 1. The same words as v30, on the card |
| `ca.alsoInside` | ["Parcel fee texts", "'New number' texts", "Reporting to 7726"] (16, 18, 17) | Stage 1, under the "Also inside:" label. Never spoken (S5). Stacked one to a line in 9:16 and 1:1 |
| `ca.timing` | `{ "slide_end": 0.6, "shrink_end": 1.0, "text": 1.0, "url": 1.1, "tag": 1.2 }` | Explicit, as M13 requires. Lint: all five positive, none falls, `tag` 1.2 is under 11.59, and the split is over `tag` |
| `ca.stages` | `{ "split": 7.8 }` | Stage 2 starts 0.2 s before v31 |
| `ca.cta` | "Learn on Hacktivity.co.uk" (25) | Stage 2 plate (W3) |
| `ca.tagline` | "Play the attack\nLearn to stop it" (15, 16) | Stage 2, two lines in every aspect |
| `ca.vo_caption` | `false` | v30's words are on the card and v31's are on the plate; a caption over them would say each twice. Both lines stay in the `.srt` |
| `vo[]` entries for v30 and v31 | `"onCard": "hide"` on both | Required as well as `ca.vo_caption` (M13). `CaClose` sizes the card for a caption under any cue that lacks the flag and does not read `ca.vo_caption`, so without it the stage 1 text shrinks and a blank band is left at the foot |

Close layout, seconds from the close's start (62.02):

| Event | At (s) | Absolute (s) |
|---|---|---|
| Stage 1 text on (`tag`) | 1.2 | 63.22 |
| v30 starts | 1.2 | 63.22 |
| v30 ends (4.752 s, measured) | 5.95 | 67.97 |
| Stage 2 on (`split`) | 7.8 | 69.82 |
| v31 starts | 8.0 | 70.02 |
| v31 ends (3.048 s, measured) | 11.05 | 73.07 |
| Cut | 11.59 | 73.60 |

The layout does two things at once. v30 starts on the frame its words appear (M13: spoken text is on screen by the time the voice starts), and v31 has room for its 3.048 s read with 0.53 s clear. The close stays at 17 beats. On 15 beats the two cannot both pass, and a 16-beat close (10.91 s) would need the split at 7.3 s or earlier to keep 0.30 s clear of the cut, which cuts stage 1 to about 6.1 s for a 4.75 s line; it is not taken. Stage 1 is readable for 6.6 s, stage 2 for 3.79 s.

The slide runs 0.6 s and the shrink 0.4 s, about 1.5 times faster than stock. If the probe render looks rushed, use `{ 0.7, 1.1, 1.1, 1.15, 1.3 }` and start v30 at +1.30: it ends at 6.05, 1.97 s before v31, and its maximum falls to 6.40 s. Lint a probe edit, then take one still per aspect at stage 1 and at stage 2 (M13).

No other cue overlaps the close: v25 ends at 57.81 s and `choice` has no narrator, so v30 and v31 are the only cues that need the flag for it.

Probe run for this script (27 Nov): a two-shot edit (`open`, then this close with the fields above and v30 and v31 unvoiced, both with `onCard: "hide"`) lints with 0 errors. A 1:1 still at close +6.0 s shows stage 1 whole: the wordmark, the name, the three "The only..." lines at a line pitch of about 32 px, the "Also inside:" label and the three chips stacked, the lowest chip ending about 50 px above the frame edge, with no band held back for a caption. The 16:9 and 9:16 stage 1 stills and all three stage 2 stills were taken later (commit e1000fb4d) and passed: stage 1 shows the full block with no caption band held back in each aspect, and stage 2 shows the wordmark, name, tagline and plate inside the frame with no overlap.

"Also inside:" chips against the episode:

| Chip | Characters | In the episode |
|---|---|---|
| Parcel fee texts | 16 | `:185-191`, the £1.45 redelivery fee text |
| 'New number' texts | 18 | `:330-336`, "it's Dermot, lost my old phone so this is my new number" |
| Reporting to 7726 | 17 | `:208` and `:348`: forward a scam text to 7726 |

Corner chips (edit-list text, none is a panel name, none is spoken):

- hook: `TARROWBY LOGISTICS` (18)
- define_a, define_b: `A NOTICE AT WORK` (16). The phone is not called the viewer's until v23
- sticker: `A STICKER OVER THE CODE` (23), as `seat.chip`. It says what the inset shows (M15). It is too long for the inset's own label (20 characters), which reads `STICKER, UP CLOSE` (17)
- write: `TO: KAYLEE, WAREHOUSE STAFF` (27). Kaylee Dunford, Warehouse operative (`:703-704`); names "her" before v4b
- lands: `HER REPLY: "SCANNING IT NOW"` (28). From her reply at `:789`. A timed chip, on from 1.74 s with v26b: `"seat": { "seat": "attack", "chips": [ { "from": 1.74, "to": 3.41, "text": "HER REPLY: \"SCANNING IT NOW\"" } ] }`, with `to` set to the shot's exact duration in the edit list. `lands` sets no plain `seat.chip` (it is ignored when `chips` is present), so nothing sits over the unsent form in the first 1.74 s. The limit for a timed chip is 28 characters and this one is exactly 28: any rewording must be recounted. Fallback if the render clips it: `HER REPLY: "SCANNING NOW"` (25), the same quote cut from `:789`, same timing and `to`
- item: `10:20 · STAFF CAR PARK` (22)
- zainab_end: `ANOTHER ONE, ON THE WALL` (24). Her notice is a different one from the barrier notice the viewer has just read
- reveal: `NOT TARROWBY'S OWN SITE` (23). `:256`: Tarrowby's pages are on tarrowby.example; "the added word makes it a different site"
- choice: `NOT EVERY CODE IS A TRAP` (24). `:278`; does not say which way this one goes

Every plain `seat.chip` is upper case and at most 28 characters, and the inset label is upper case and at most 20, which is what the lint enforces.

Seat tabs: left `ATTACKER`, right `DEFENDER`. Both are true here: the learner builds and sends the attack (S3). `'New number' texts` uses straight single quotes so the count holds in every font.

**Sticker inset (M15).** The edit layer's inset (`shot.insets`, drawn by `CaInset.tsx`) magnifies a rectangle of the shot's own take frame at the same moment. It has no sprite-file source, so the inset is cut from `t13` itself.

| Field | Value | Note |
|---|---|---|
| `src` | `notice-box` from the `t13` dry run, padded by 3 to 4 source px a side to even numbers. Expected about 48 x 64 source px (the notice measures 42 x 56 px in `t08`) | The rectangle must hold the whole notice: blue header, grey bar and the yellow code panel, so the panel reads as stuck over a notice. Whole source pixels |
| `at["16:9"]`, `at["9:16"]`, `at["1:1"]` | `{ x, y, "scale": 4 }` in each | Scale 4 is a whole number (M15) and the lint's upper limit (1.5 to 4). The inset is about 192 x 256 output px in every aspect. `x` and `y` are whole output pixels, set per aspect from the dry-run frame |
| `from` | 0.6 | Shot seconds. No `to`: it stays until the cut. It scales in over 0.2 s |
| `label` | `STICKER, UP CLOSE` (17) | Upper case, at most 20 characters. The tab sits above the inset and needs 40 px of room at 1080 px output, so `y` is 40 or more |

What the inset gains over the picture it sits on. Output scale = max(outW/sw, outH/sh) x zoom, with sw x sh the 1920 x 1080 take: 16:9 and 1:1 at zoom 2 are 2.0 output px per source px; 9:16 is max(1080/1920, 1920/1080) = 1.7778, so zoom 1.125 gives 2.0 and zoom 1.6875 would give only 3.0 (notice 126 x 168, a 1.33x gain, which is why 9:16 does not use it here):

| Aspect | Shot zoom | Notice in the frame (output px) | Notice in the inset (output px) | Gain |
|---|---|---|---|---|
| 16:9 | 2 | 84 x 112 | 168 x 224 | 2x |
| 1:1 | 2 | 84 x 112 | 168 x 224 | 2x |
| 9:16 | 1.125 | 84 x 112 | 168 x 224 | 2x |

In the inset each sprite pixel is about 10.5 output px (the notice sprite, `aw_notice_qr_parking1.png`, is 16 x 21 px and the take draws it at about 2.6x). The scale on the take frame is a whole number, which is what M15 asks; the take's own sprite scale is not, so pixel edges inside the inset are slightly uneven. The yellow sticker is about 126 px wide in the inset.

Placement: on the side of the wall notice away from Zainab and away from the player's path, at least 48 output px from the notice in the frame, wholly inside the output frame, and clear of both characters, the caption band, the chip and the seat tabs. Nothing is added to the inset beyond the standard border and label tab: no arrow, no outline on the sticker, no redrawn art.

The inset copies whatever is inside `src` at that moment, so a character who stands or walks in front of the notice shows in the inset too. The `t13` dry run checks that neither Zainab's nor the player's sprite box crosses the padded `notice-box` from 0.6 s into the window to its end. If Zainab's head or shoulder does, trim the padding on that side; if the player's does, stop the player further back.

Fallback if the dry run shows the inset cannot be placed clear in an aspect (or the take-frame crop does not read): 16:9 and 1:1 run the shot at zoom 3, and 9:16 at zoom 1.6875 (360 x 640), with the chip `A STICKER OVER THE CODE` and no inset. That version shows a poster with a yellow code panel and relies on the chip and v22 for the word "sticker". If neither version can be built, cut `sticker` and v22 and give the 8 beats to `write` and `item`.

## Framing per aspect

Whole-multiple scales only (M1): 16:9 and 1:1 at 1, 2 or 3; 9:16 at 0.5625, 1.125 or 1.6875 (output scales 1, 2, 3). No push-ins, no animated scale. Centres are whole source pixels; where a centre is "from marks" the take logs the box and the edit rounds to a whole pixel.

Source rectangle each window shows (M14), on a 1920 x 1080 take:

| Aspect | Zoom | Source window (px) |
|---|---|---|
| 16:9 | 2 / 3 | 960 x 540 / 640 x 360 |
| 9:16 | 0.5625 / 1.125 / 1.6875 | 1080 wide, full height / 540 x 960 / 360 x 640 |
| 1:1 | 1 / 2 / 3 | 1080 x 1080 / 540 x 540 / 360 x 360 |

The narrow phone takes (`t11b`, `t12b`) are recorded with `narrowMail(520)` so the whole card fits the 540 px window at 9:16 zoom 1.125 and 1:1 zoom 2. `t02b` keeps the width of the existing `t02b` script and plays at 9:16 zoom 0.5625, where panels go.

| Shot | 16:9 | 9:16 | 1:1 | Note |
|---|---|---|---|---|
| hook (`t08`) | zoom 2, cx 960 cy 520, as r1. Window x 480–1440 | zoom 1.125, cx 925 cy 540. Window x 655–1195, y 60–1020 | zoom 2, cx 925 cy 460. Window x 655–1195, y 190–730 | Camera follows Zainab. Measured on the take: the notice spans x 660–702 on the first frame (6.465 s) and 783–825 at 10.5 s; the bubble's right edge is at 1166 on the first frame and 1187 on the last; the room's left wall is at x 615 on the first frame and 738 at the end. At cx 925 the notice has 5 px of margin on the first frame and the bubble 8 px on the last. No static 540 px window holds all three and also stays inside the room: from about 8 s the area left of the wall, which the game draws black, enters the window and is about 82 px wide (15%) by the cut. The 16:9 window shows the same black, 135 px at the start and 257 px at the end, as the shipped cut does. See owner question 4. The notice is about 42 x 56 source px; the bubble and caption carry the words |
| define_a (`t11`, `t11b`) | zoom 3, centre on `qr-box` | zoom 1.6875 on `t11b`, centre on `qr-box` (360 x 640) | zoom 2 on `t11b` | The code and its caption. The heading may be out of frame |
| define_b (`t11`, `t11b`) | zoom 3, centre on `body-box`, heading in frame | zoom 1.125 on `t11b` (540 x 960) | zoom 2 on `t11b` | The body line must be whole: "Scan to set up your vehicle and card. Vehicles not set up may be clamped." If it is not whole at 16:9 zoom 3, use zoom 2 |
| sticker (`t13`) | zoom 2 (960 x 540), centred on `notice-box` and then shifted right until the room's left wall is at or outside the window's left edge | zoom 1.125 (540 x 960), same rule: window x from `wall-left` to `wall-left` + 540, so cx = `wall-left` + 270, cy 480 as a start value (y 0–960) | zoom 2 (540 x 540), same rule | This shot alone uses zoom 2 in 16:9 and 1:1 and zoom 1.125 in 9:16, so the inset doubles what the frame shows in all three (output scale 2.0 each). Inset at scale 4 in every aspect (see Cards and chips). 9:16 numbers, output px = 2 x source offset from the window's left edge: the notice hangs about 45 to 87 source px right of the wall (measured on `t08`: wall 738, notice 783–825), so in the frame it is x 90–174, 84 x 112; the inset (192 x 256 with `src` padded to 48 x 64) goes at x 222 or more (48 px clear of the notice) and y 40 or more, which leaves about 666 output px (333 source px) to its right for Zainab and the player. `zainab_end` already shows the same wall, notice and Zainab in a 540 px window at 1.125, so the walk is likely to fit; `t13` must prove it. If 540 source px cannot hold the walk (the player's box at `walk-start` or Zainab's outside the window, or no inset position clear of both), 9:16 takes the chip-only fallback below The notice hangs close to the room's left wall, so a window centred on it would be part black; `t13` logs `wall-left` for the shift. `zainab_end` frames the same wall from the same fixed camera at cx 520 cy 480, which is the starting point to try. The zoom 2 window takes in more of the player's walk than zoom 3 would. Fallback without the inset: zoom 3 (640 x 360 and 360 x 360), 9:16 zoom 1.6875 (360 x 640) with the chip only |
| write (`t02`, `t02b`) | zoom 2, cx 960 cy 400. Window y 130–670 | zoom 0.5625 on `t02b` (1080 wide) | zoom 1 on `t02b` | The "Send as" row and the "Authorised exercise" mail row are hidden in the take, so no window needs to dodge them. If a shift of the 16:9 centre drops the field label "Pretext" while the parking line stays whole, take it; if not, leave the label |
| lands (`t02`, `t02b`) | zoom 2, cx 960 cy 280. Window y 10–550 | zoom 0.5625 on `t02b` | zoom 1 on `t02b` | The Send button and the result panel both inside the window; confirm on the dry-run frames either side of the click. The timed chip arrives at 1.74 s |
| item (`t11`, `t11b`) | zoom 2, centre on `card-box` | zoom 1.125 on `t11b` | zoom 2 on `t11b` if `card-box` is at most 540 px tall, else zoom 1 | The whole notice |
| zainab_end (`t07`) | zoom 2, cx 520 cy 480, as r1 | zoom 1.125, as `_r1_narrow` | zoom 2, as `_r1_narrow` | Checked at 12.5 s in 16:9: Zainab, the notice and its code in frame |
| reveal (`t11`, `t11b`) | zoom 2. Window top at or below the bottom of `heading-box`, with `where-box` and `address-box` both inside; the status line on one line | zoom 1.125 on `t11b`, same rule; the status line on two lines, broken after "to:" | zoom 2 on `t11b`, same rule, two lines | The heading "Staff car park: set up contactless payment" is out of frame in all three aspects. The button and the status line sit next to each other in the pane (the line is appended straight after the card), so one window holds both |
| choice (`t12`, `t12b`) | zoom 2, centre on the box from `card-box` top to `buttons-box` bottom; zoom 1 if that box is over 540 px tall | zoom 1.125 on `t12b` | zoom 2 on `t12b` if the box is at most 540 px tall, else zoom 1 | Card, "Where does this code go?" button and verdict buttons all whole |

**The status line at 9:16.** The text is 61 characters: "This would have gone to: " (25) and "https://tarrowby-parking.example/pay" (36). At 16 px it is about 550 source px, wider than the 540 px window at zoom 1.125, and the style wraps anywhere, so left alone it could break inside the address. At `narrowMail(520)` the line should break at its last space, giving "This would have gone to:" over the whole address (about 325 px). The dry run measures it (see Takes). If the address itself breaks, record a third variant at `narrowMail(760)` and show `reveal` at 9:16 zoom 0.5625 and 1:1 zoom 1, with the line whole and smaller.

## Takes

Marks lag the screen in these takes; `frame:` marks and frame grabs decide every window. Every new or re-recorded take shows no tally ("0 of N sorted"), score, grade or debrief page, keeps the step tabs ("1 Brief", "2 Sort", "3 Review", "4 Result") hidden with `visibility: hidden`, and keeps audit wording out of the picture. Each of these takes asserts at every mark that no visible text on the page matches `/red.?team|audit|authori[sz]|in scope|scope note|\bscope\b|exercise|engagement|pen.?test|assessment/i`, and throws if any does. "Booked" and a bare "test" are left out as too noisy. That covers the episode's `scopeNote` (`:365`, "Authorised exercise ... In scope: ..."), which the brief panel and the pretext card draw (`public/break_escape/js/minigames/pretext-prep/pretext-card.js:153`, `public/break_escape/js/minigames/intel-board/intel-board-minigame.js:164`), and the seeded mail body at `:617`. Record with `window.__test.throttleFps(20)`, `BE_SPRITE=female_office_worker_v2`, and run-take options `"--hide-hud --zoom-step 1"`, as the existing takes do. Windows are hidden while recording (xvfb).

### Existing, reused

| Take | Shot | Window (trimmed s) | Evidence |
|---|---|---|---|
| `t08_zainab_to_notice` | hook | 6.465–10.554 | walk starts 6.15, arrives 8.16; bubble up from 6.197, so it is on screen at the first frame; speech 6.616–10.032 on the audio track; the second bubble is at 10.994, after the out |
| `t07_notice_beat` | zainab_end | 10.59–16.04 | second bubble from 10.475, bark audio 10.687–15.526; take `end` at 16.152 |

In `t07` and `t08` the only NPC that moves is Zainab, to the notice, and nobody uses a drinks machine, so neither needs a re-record for where NPCs stand. Keep a one-frame check against the current build. They also get the scope assert as a frame check at their windows: at the first and last frame of each window (hook 6.465 and 10.554 s; `zainab_end` 10.59 and 16.04 s) run the same pattern over the visible page text of the current build and read the frame by eye. Any hit stops the shot and the take is re-recorded.

Cached VO reused: v2, v4, v4b in `~/video-takes-local/ca06/vo/Sulafat_v2/trim/`; v1 copied from `~/video-takes-local/ca16/vo/Sulafat_v2/trim/v1.mp3` (5.112 s); v30 and v31 from `~/video-takes-local/ca_batch/vo/Sulafat_v2/trim/only.mp3` (4.752 s) and `cta.mp3` (3.048 s).

Not used: the existing `t02_attack_run` and `t02b` recordings (see the re-record below), `t07_notice_beat` 0.15–5.60 (a kiosk panel covers a dimmed room), `t05_work_phone_runA` and `runB` (the script hides the verdict row and the "Where does this code go?" button), `t04_chidi_flip` (his line says "take the other seat"), `t10_fatima_drinks`.

### Re-record: `t02_attack_run` and `t02b`

The whole take is recorded again, wide and narrow, from the existing scripts with three changes. The existing recordings show "Send as / Red-team analyst <analyst@tarrowby.example>" in the first 0.33 s of `lands` (all aspects) and the first 0.8 s of `write` (9:16 and 1:1), and their result panel gives way to the next panel after 2.93 s, short of a 3.41 s shot.

1. **Hide the "Send as" row.** `hideText(page, /Red-team analyst/)`, the helper already in `_ca06.mjs`. Also `hideText(page, /Authorised exercise/)` for the seeded mail row and `hideText(page, /In scope/)` for any scope line. The assert is the wide one given at the top of Takes, run on the whole page and not only the mail client, so a brief panel or pretext card left open behind the mail client is caught.
2. **Hold the result panel.** After Send, leave "It landed. They acted on it." on screen for at least 4.5 s before anything advances to the next panel ("Now it lands on you"). Mark `frame:send` on the frame of the Send click, `frame:result-shown` and `flip`; throw if `frame:result-shown` is more than 0.15 s after `frame:send`, or if `flip` is under 4.5 s after `frame:result-shown`.
3. **Hold after the ask.** After the ask line is set, no pointer move, scroll or click for at least 2.5 s. Mark `frame:ask-shown`.

Marks: `parking-set`, `scheme-set`, `ask-set`, `frame:ask-shown`, `send`, `frame:send`, `frame:result-shown`, `flip`, `end`.

Windows, cut from the `frame:` marks, the same rule for wide and narrow:

| Shot | In | Out | What that puts where |
|---|---|---|---|
| write | `frame:ask-shown` − 3.30 s | in + 5.45 s | The ask is set 3.30 s in, inside v4b (2.50–4.95). At the existing pacing the parking line is set 2.2 s before the in point and the scheme name about 1.2 s in. The out is 2.15 s after the ask, inside the 2.5 s hold |
| lands | `frame:send` − 0.40 s | in + 3.41 s | Keyed to the click, because v26a is placed against the click: Send is pressed 0.40 s in, 0.30 s after "Send it." starts. The assert holds the result to within 0.15 s of the click, so it is up between 0.40 and 0.55 s in. The out is 2.86 to 3.01 s after the result appears, well inside the 4.5 s hold, so the shot ends on the result panel. If the assert throws, the click-to-result delay is longer than this shot allows: report the measured delay and do not widen the tolerance |

If the re-recorded pacing puts the parking line inside the `write` window, the shot still reads (the line fills during v4); the scheme name and the ask must both be inside it.

The two small paragraphs under "It landed." ("Their reply is on its way...", "In real life a reply to this would land in Dev Acharya's own inbox...") stay as the game draws them. They carry no audit wording.

**Edit-only fallback, if the re-record cannot be done.** From the existing recordings: `write` becomes 9 beats (6.13 s) and `lands` 4 beats (2.73 s); the total stays 108 beats and no later shot moves. `write`: wide 28.10–34.23; narrow `t02b` 28.85–34.98, which starts after the "Send as" line has left the 9:16 and 1:1 windows. `lands`: wide 36.97–39.70; narrow 36.84–39.57. That opens after the Send click, on the result panel, and ends before the next panel at about 39.90. v26a is dropped (there is no click for it) and v26b is placed at lands +0.30: it ends at 1.44 s of 2.73, 1.29 s clear. v4 keeps its offset (+0.20, ends 2.07 s in). v4b moves to write +3.20 in this fallback only: the ask line is set at 33.58 in the wide recording and 33.45 in the narrow one, so at +2.50 the line would be spoken and finished before the ask appears, and at +3.00 the wide line ends as the ask appears. At +3.20 v4b runs 32.50–34.95 on the timeline (take time 31.30–33.75 wide, 32.05–34.50 narrow), 1.13 s after v4 and 0.48 s before the cut, and the ask appears under it in both recordings. `lands` then starts at 35.44 and v26b at 35.74. The timed chip moves with v26b: `from` 0.30, `to` 2.73.

### New takes

Entry seeds, as `tools/video/takes/ca06/_ca06.mjs`:

- **Defend seed** (`t11`, `t12`): `--set episode_e6_texts_and_qr_state={"done":["brief","osint","write","flip"]} --set phish_mobile_staff_attempts=1`. The kiosk opens on the Defend panel: `Open the phone`, `Start`.
- **Step-away seed** (`t13`): `--set episode_e6_texts_and_qr_state={"done":["brief","osint","write","flip","defend"]} --set episode_e6_texts_and_qr_defend_complete=true --set kit_defend_done=true --set kit_attack_done=true --set kit_quiet=true --set kit_ca06_notice_choice=silent`. The kiosk opens on "Before the debrief": `Look up`.

`HIDE_PHONE` gains the reader's "Back to list" button (`public/break_escape/js/minigames/mail-client/mail-reader.js:264`), which sits above the card in the pane.

| Take | Entry | Hidden throughout | Shown | What it records | Marks |
|---|---|---|---|---|---|
| `t11_parking_qr`; `t11b_parking_qr_narrow` with `narrowMail(520)` | Defend seed. Copy `t05_work_phone.mjs`; open row 3, "Staff car park: set up contactless payment" (`e6_parking_permit`) | The whole of `HIDE_PHONE` including "Back to list": tally badge, advisory, verdict row (`.tri-actions`, `.tri-verdicts`), tells sheet, the "Seen:" label; also `.tri-progress` and the step tabs | Heading, body, code, caption. From the second hold only: the "Where does this code go?" button (`.tri-qr-where`) and the status line it writes (`.mail-link-status`). Nothing else is unhidden | **First hold** (define_a, define_b, item): the card for 11.5 s, button hidden, pointer off the panel. **Between holds, off shot:** add one rule of higher specificity that shows `.tri-qr-where` alone, wait 1.0 s, move the pointer to the button. **Second hold** (reveal): mark `reveal-start`, press the button 0.4 s later, hold 7.0 s with the address line showing. Press no verdict | `list`, `row_open`, `card-box`, `heading-box`, `body-box`, `qr-box`, `caption-box`, `where-shown`, `where-box`, `reveal-start`, `where-press`, `address-box` (with width, height and line count), `frame:address-shown`, `end` |
| `t12_canteen_choice`; `t12b` with `narrowMail(520)`. **Required** | Defend seed. Copy `t05_work_phone.mjs`; open row 4, "How was lunch? Rate this week's menu" (`e6_canteen_qr`) | Tally badge, advisory, tells sheet, "Seen:" label, "Back to list", `.tri-progress`, step tabs | The card, the "Where does this code go?" button (`.tri-qr-where`), and the verdict row (Trust, Report, Delete, Verify). The button is not pressed, so no address shows | The card with the button and the verdict row for 5.0 s. The pointer comes to rest between two verdict buttons within the first 1.0 s and stays there; it hovers on nothing and presses nothing. No result line, no tells | `list`, `row_open`, `card-box`, `where-box`, `buttons-box`, `pointer-rest`, `end` |
| `t13_notice_sticker` (16:9 take serves all three aspects) | Step-away seed with `kit_ca06_notice_choice=silent`. Fixed camera, as `t07` | The speech bubble is out of the window by timing (M12); nothing else needs hiding if the seed works | The room, the notice, Zainab standing at it, the player walking up | Look up; let Zainab's first line play and her walk to the notice finish; wait for that bubble to clear (the `bw` mark). Then, with no click in the room and without opening the chat or examining the notice, walk the player by keyboard or bridge movement to about one tile from the notice, and hold 5 s. The window is 5.45 s from just after the bubble clears | `look_up`, `bubble1-end`, `clean-start`, `notice-box`, `wall-left`, `zainab-box`, `player-box` (at `arrive`), `walk-start`, `arrive`, `frame:clean`, `end` |

**`t13` method, unproven.** Zainab's second line and the ask cue both need `kit_ca06_notice_choice === ''`. Seeding it to `silent` should leave her first line and her walk as they are (`onceOnly` mappings are not fired by `--set`) and remove the second bubble, the "!" marker over her head, the "Zainab Hussain is asking you something" toast and the 45 s timer. If the string seed does not take, drop it from the seed, let the second line play, and call `window.askCue.clear('kit_zainab_hussain')` once it starts; that is cosmetic and changes no state, and the window then starts after the second bubble clears. The dry run must show: no second bubble within 12 s of `arrive`, no marker, `person-chat-opened` never marked. Also unproven: the player's walk. No take has walked the player in this room. If `walk-start` to `arrive` is over 2.5 s, start the player closer or start the window later. Record whether a proximity prompt shows beside Zainab at `arrive`; if one does, hold the player a little further back.

Asserts for `t11` and `t12` replace the list in `t05_work_phone.mjs`, which throws on any verdict or "Where" text:

- `t11`, first hold: throw if `.tri-qr-where`, `.tri-actions`, a verdict button, "Seen:", "Back to list" or a tally is visible. The body text "Vehicles not set up" must be visible (the old script treats it as a fault).
- `t11`, second hold: throw unless the button is visible before the press and the status line's text is exactly "This would have gone to: https://tarrowby-parking.example/pay" after it (the prefix is `linkPrefix` at `inbox-triage-minigame.js:272`); throw if a verdict button, tally or result line is visible.
- `t11` (wide): throw unless the status line is on one line. `t11b`: throw unless it is on exactly two lines and the address is unbroken (the address's text range has one client rect).
- `t12`: throw unless all four verdict buttons and `.tri-qr-where` are visible; throw if the status line (`.mail-link-status`), a tally, a tells sheet or a result line is visible, or if any verdict is selected at `end`.

**Dry run first (live proof).** No ca06 footage has ever shown the button pressed. Before recording, run each take headless on a keyless server from this worktree and save frames:

- `t11` and `t11b`: one frame after the press, with `where-box` and `address-box`. Log the status line's width, height and line count for both. Confirm `narrowMail(520)` leaves the card whole and under 540 px wide; if the layout breaks at 520, use the 760 variant and the 0.5625 framing given above.
- `t12` and `t12b`: one frame with the button and the verdict row, and the height of the card-to-buttons box.
- `t13`: one frame after `bubble1-end` to confirm no bubble, marker, toast or menu, and one at `arrive`. Take `notice-box` and `wall-left` from it; fix the shot centre, the inset `src` and the inset position per aspect; confirm neither character's box crosses the padded `notice-box`; confirm the header, grey bar and yellow panel are all inside `src`. Then lint a probe edit with the inset and take one still per aspect at sticker +2.0 s. **Pass test, per aspect:** (1) the sticker reads in the inset: shown the inset alone with the chip covered, a viewer can say the yellow square is on top of the poster; (2) the inset fits clear in that aspect's window: wholly inside the output frame, 48 px or more from the notice, clear of both characters, the caption band, the chip and the seat tabs, with 40 px above it for the label tab. In 9:16 this is checked in the 540 x 960 window at zoom 1.125. An aspect that fails either part takes the fallback above.
- `t02` and `t02b`: frames at `frame:ask-shown`, either side of the Send click, at `frame:result-shown` + 3.0 s, and at `flip`; confirm no "Red-team analyst" text in any of them, and read the `write` frame by eye for any scope, exercise or engagement wording. Log `frame:result-shown` minus `frame:send`.

## Notes for the edit

- `define_a`, `define_b` and `item` are three crops of one held card, as ca16 uses one take for several shots. `define_a` and `define_b` can use the same 6 s of the hold; `item` uses any 5.45 s of it.
- `sticker`: no bubble, no speech, no panel in the window. The player walking in is the movement, and the inset arrives at 0.6 s. `insets: [{ src, at: { "16:9", "9:16", "1:1" }, from: 0.6, label: "STICKER, UP CLOSE" }]`, scale 4 in each aspect.
- `write` shows the game's own field label "Pretext" beside the parking line. It is in-game text; it is not in the VO, a caption or a chip. Crop it out in 16:9 only if that costs nothing (see Framing).
- `lands`: the picture changes once, at the click. v26b and its timed chip (`seat.chips`, from 1.74 s) come about 1.3 s later, over the held result. No plain `seat.chip` on this shot.
- `reveal` shows `https://tarrowby-parking.example/pay`. A `.example` address cannot be visited or lifted. The chip says what is wrong with it.
- `choice` is the genuine canteen code. Nothing in the trailer says it is genuine. The buttons are on screen, so no narrator (M9). It is the shortest read in the film for a muted viewer (card, button, four verdicts, chip, in 3.41 s); it stays under S1's 4 s for a silent shot.
- v2, v23, v30 and v31 carry `onCard: "hide"`.
- Close card: `ca.vo_caption` false and `onCard: "hide"` on v30 and v31; explicit `ca.timing`; stage 1 and v30 at 1.2 s; split at 7.8 s; v31 at 8.0 s. Chip fallback for `lands` as given under Cards and chips.
- Never on screen: a score, tally, grade or debrief page; the episode brief; the step tabs; the "Send as / Red-team analyst" row; the seeded "Authorised exercise" email; Chidi's welcome line.

## Owner questions

Each has a default; the script proceeds on the defaults.

1. **The lesson's wording.** The episode says "check where the code goes before you would scan it" (`:413`). Scanning is how a phone shows the address, so the trailer's headline line would tell people not to do the thing that lets them check. Default: v25 is "Check where a code goes before you open it.", and the episode line changes to match (episode text row 6). Otherwise: keep "before you scan it" in both; the gate and slot are the same, and the caption becomes "Check where a code goes\nbefore you scan it." (23, 19). What "scan" costs: v25 alone is voiced with the other wording (or re-voiced, if the answer comes after the voicing batch); no other line, gate, shot or take changes, and episode text row 6 is withdrawn. What "open" costs: the episode line at `:413` is edited and its game audio redone; until that edit lands the trailer says "open" where the episode says "scan".
2. **Shipped cut.** Withdraw the r1.1 finals when the new finals are exported, not before. Default: yes.
3. **Episode wording, rows 1 to 5 below.** Batch decisions on "authorised exercise" and "red team", and the two mismatches. Default: the trailer keeps them out of frame and nothing in the episode changes for this trailer.

4. **Black at the room's edge in the hook.** In 9:16 and 1:1 the last second or so of the 4.09 s hook shows a black strip down the left of the frame, up to about 82 px of 540 (15%), where the camera has followed Zainab past the room's left wall. The 16:9 hook shows the same black, as the shipped cut does. Default: accept it, and look at the first and last hook frame of each aspect on the review stills. Otherwise: 9:16 and 1:1 start on the `open` card and drop the hook, which shortens those two cuts by 6 beats (4.09 s) to 69.51 s, just under the 70 s floor, so the close would take one more beat. A camera pan that tracks the wall was considered and is not used: pans not used in CA trailers (CA0).

Settled and no longer asked: the sticker shot is recorded at zoom 2 in 16:9 and 1:1 and zoom 1.125 in 9:16 with a 4x take-frame inset; "The only..." is on the close card and spoken with no caption over it; Zainab's bubble and caption both stay; the last picture is the genuine canteen code with the check button showing; the `lands` paragraphs stay.

## Episode text changes requested

No scenario or ink file is edited by this script. Rows 1 to 3 are the wording the trailer keeps out of frame; rows 4 and 5 are mismatches found while checking claims; row 6 follows from owner question 1. None blocks the trailer.

| # | File:line | Now | Requested | Status |
|---|---|---|---|---|
| 1 | `ca06_texts_and_qr/scenario.json.erb:5` and `:397`; `_defend/scenario.json.erb:306` | "You're on an authorised exercise at Tarrowby Logistics ... First you're on the red team" | Owner to decide for the batch. Suggested: "First you play the scammer: ..." | Logged, open |
| 2 | `scenario.json.erb:365`, `:616-617`; `_defend:293`; the compose form's "Send as / Red-team analyst <analyst@tarrowby.example>" row | `scopeNote`, the seeded email "Authorised exercise: Tarrowby Logistics" / "In scope: ...", and the sender label | As row 1. Hidden in the re-recorded `t02` | Logged, open |
| 3 | `ink/chidi_okeke.ink:52` and `:50` | "Welcome to the Tarrowby exercise."; "Now take the other seat" | As row 1; neither line is used | Logged, open |
| 4 | `scenario.json.erb:535` and `:668` against `:1096` and `:241` | Three parking stories: the learner's message is about registering for the YardPass scheme; Zainab's wall notice says her permit "needs renewing"; the phone's barrier notice is about contactless payment | Consider one story in the episode. The trailer calls them all "the parking code", labels Zainab's as another notice, and keeps the barrier notice's heading out of the `reveal` frame | Requested, open; does not block |
| 5 | `scenario.json.erb:421` against `:668` and `:489` | The outcome text says "There was no new permit scheme", but Tarrowby's own depot notices page announces one (YardPass) and tells staff to scan a code for it, and the research fact repeats it | Reword `:421` (for example, "That notice wasn't one of ours") or drop the scheme from the notices page | Requested, open; does not block |
| 6 | `scenario.json.erb:413` (`defendIntro`) and `:157` (`brief`) | `:413`: "On a notice, check where the code goes before you would scan it." `:157`: "On a notice, press 'Where does this code go?' to see the address behind the code." Neither says that a phone camera shows the address when pointed at a code | `:413`: "On a notice, check where the code goes before you open it." `:157`: keep, and consider adding "Your own phone's camera shows it too, before you open anything." | **Owner question 1.** Default: change `:413`; the `:157` addition is optional. Any change to a voiced line needs its audio redone |

## R5 dispositions

Two reviews of round 5: sell and truth (0 Blocker, 0 Major, 5 minor) and timing and silent viewing (0 Blocker, 1 Major, 3 minor). One row per finding.

| Review | Finding | Disposition |
|---|---|---|
| timing | M1: the 9:16 sticker shot at zoom 1.6875 gives a 1.33x inset, not 2.4x (output scale 3.0, notice 126 x 168 against an inset of 168 x 224) | Fixed: 9:16 runs the sticker shot at zoom 1.125 (540 x 960 source window, M14), output scale 2.0, notice 84 x 112 and a 2x gain, as in 16:9 and 1:1. Window x from the wall's left edge, cx = `wall-left` + 270, cy 480 as a start value. The inset goes at output x 222 or more and y 40 or more. If 540 px cannot hold the walk, 9:16 keeps the chip-only version at zoom 1.6875 (360 x 640) |
| timing | m1: in the wide edit-only fallback, v4b at write +3.00 ends as the ask appears | Taken: v4b at write +3.20 in the fallback only (32.50–34.95, 1.13 s after v4, 0.48 s before the cut; ask inside it in both recordings) |
| timing | m2: cite the batch clips by path and use the measured lengths | Taken: `~/video-takes-local/ca_batch/vo/Sulafat_v2/trim/only.mp3` (4.752 s) and `cta.mp3` (3.048 s). v30 ends 67.97, v31 ends 73.07 and gates on 3.048 s, 0.53 s clear of the cut. The working gate and the one-beat extension are removed |
| timing | m3: idle stage 1 after v30; optionally take a beat from the close | Declined by ruling: the close stays at 17 beats |
| sell | m1: the inset label `THE SAME NOTICE` adds nothing | Taken: the label is `STICKER, UP CLOSE` (17). The chip `A STICKER OVER THE CODE` is unchanged |
| sell | m2: the 4x take-frame inset is only a 2x gain and "reads as a sticker" is unproven | Taken: the `t13` dry run has an explicit pass test per aspect (the sticker reads in the inset; the inset fits clear in that aspect's window), and a failing aspect takes the zoom 3 or chip-only fallback |
| sell | m3: owner question 4 accepts black in the hook; add a tracking pan as option C | Declined by ruling: no pan, pans not used in CA trailers (CA0). Question 4 is unchanged, default accept |
| sell | m4: the scope assert lacks `audit`, bare `scope` and `authorized`, and the reused takes are not asserted | Taken: the pattern adds `audit`, `\bscope\b` and `authori[sz]`, and the reused `t07` and `t08` get it as a frame check at the first and last frame of their windows. "Booked" and bare "test" stay out as too noisy |
| sell | m5: the reply chip has no slack at 28 characters | Taken: fallback chip `HER REPLY: "SCANNING NOW"` (25), same quote from `:789`, used if the render clips the full one |

## Not proven by this script

- The inset's `src` rectangle and its position in each aspect: both come from the `t13` dry run. Whether the notice reads as "a sticker over a code" at 4x of the take frame is a judgement to make on that still; the fallback is above.
- The Send click to result delay on the re-recorded `t02`. The `lands` window assumes 0.15 s or less and the take throws if it is more.
- How visible the black strip in the hook is at 9:16 and 1:1 (owner question 4).
- `narrowMail(520)`: whether the phone card lays out cleanly at that width and where the status line breaks.
- The `t13` string seed, the player's walk time, and any proximity prompt.
- The re-recorded `t02` pacing; the windows are defined from marks so they hold if it shifts.
- Every length for the eight lines still to voice. v30 and v31 are measured.

## Video r3 note (12 Dec)

Owner verdict on video r2: reroll the "Is that new" line. Zainab's hook bark (`tts_cache/ca06_texts_and_qr/7ee0d75819bfa92bed73dbe7c6b6ca68.mp3`, text "Is that new? I've not seen a parking notice up in here before.") has new audio, 3.72 s (was 4.01 s). `t08_zainab_to_notice` was retaken on a keyless server, so the new clip plays in the game. In `tools/video/edits/ca06_trailer_r3*.json` the hook is in 5.848, out 9.748 (duration still 3.9 s, so no other shot moves); speech 5.948 to 9.596, "Is that new?" 5.948 to 6.910, gap 0.28 s, second sentence from 7.191. Captions: 0.10 to 1.062 and 1.343 to 3.748.
