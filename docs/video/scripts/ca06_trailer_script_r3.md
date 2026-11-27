# ca06 trailer script, round 3 (Texts and QR codes)

Status: script round 3, 27 Nov 2026. A standalone script under the CA trailer house rules (`docs/video/recipes/ca-trailer-rules.md`). Not voiced, not captured, not rendered. Length 72.24 s (106 beats). It replaces `ca06_trailer_script_r2.md`, and the shipped cut behind that (`ca06_trailer_script.md`, round 1.1, exported 25 Nov at 73.0 s; edit lists `ca06_trailer_r1.json` and `_r1_narrow.json`), both of which stay as the record.

Defaults in force until the owner answers: the fixed "The only..." line, spoken once over the close card and shown on it; a text-only "Also inside:" row with no VO; caption size set in the edit layer; the episode's "authorised exercise" wording kept out of frame and logged under "Episode text changes requested".

**Thread (T3):** A QR code is a link you cannot read: you send a colleague to one, then you find one taped to the car park barrier, and the phone shows you where it goes.

**The episode's own image (T9):** a parking notice with a sticker over its code, and a colleague standing in front of it asking if it is one of ours. Builder footage is 5.45 s (`write`), under T9's 6 s; the 3.41 s `lands` shot is the result, not the builder. There is no research shot.

**First-half trick and defend-half item (T4):** first half, the learner writes as Facilities and tells Kaylee to "Scan the QR code on the parking notice" (`ca06_texts_and_qr/scenario.json.erb`:535). Defend half, the item opened is a parking code, "Staff car park: set up contactless payment" (`:239`), taped to the barrier (`:244`) and captioned Tarrowby Facilities (`:245`). Same trick: a parking code that claims to be from Facilities. v24 says so: "The same trick".

**The one lesson (T2):** narrator, v25: "Check where a code goes before you scan it." The episode says it at `:413` ("On a notice, check where the code goes before you would scan it."), and the phone has a button for it, "Where does this code go?" (`public/break_escape/js/minigames/inbox-triage/triage-kinds.js:553`).

Rules followed: every S, T, M and W rule in `ca-trailer-rules.md`. This script forbids nothing about saying the lesson (W7).

Music: as `tools/video/edits/ca06_trailer_r1.json`: PeaceFolk "Gently Decaying", start 28.151 s, gain -5 dB, fade out 2.5 s, duck -10 dB, 88.04 bpm, period 0.6815 s, offset 0. Cuts are on the beat grid: every shot is a whole number of beats.

## Beat table

| # | Beats | Time (s) | Dur | Shot | On screen | How it serves the thread | Narrator | Game voice |
|---|---|---|---|---|---|---|---|---|
| 1 | 6 | 0.00–4.09 | 4.09 | hook | `t08_zainab_to_notice` 6.465–10.554: Zainab walks to the notice on the wall; the notice and its code are in frame from the first frame. Two timed captions, no speaker name | The topic as a colleague meets it: a notice nobody remembers | none | Zainab: "Is that new? I've not seen a parking notice up in here before." |
| 2 | 9 | 4.09–10.22 | 6.13 | open | `ca-open`: Texts and QR codes / Tarrowby Logistics | Brand and title | **v1** | none |
| 3 | 9 | 10.22–16.36 | 6.13 | define_a | New take `t11_parking_qr`, first hold: the parking notice on the phone, cropped close on the code and its caption "Tarrowby Facilities". No button in the take yet | Says what a QR code is, over a QR code | **v20** | none |
| 4 | 6 | 16.36–20.45 | 4.09 | define_b | `t11_parking_qr`, same hold, cropped on the heading and the body: "Scan to set up your vehicle and card. Vehicles not set up may be clamped." | Says what this one wants, over the words that prove it | **v21** | none |
| 5 | 8 | 20.45–25.90 | 5.45 | sticker | New take `t13_notice_sticker`: the notice on the depot wall at 3x, Zainab standing at it, the player walking up. No bubble, no panel | How a fake code gets in front of staff: the attacker's side of a notice | **v22** | none |
| 6 | 5 | 25.90–29.30 | 3.41 | attack | Chapter card, red: "You play the attacker" | Hands the viewer the attacker's job | **v2** | none |
| 7 | 8 | 29.30–34.76 | 5.45 | write | `t02_attack_run` 28.10–33.55: the message being written. The sender slots already read Dev Acharya and his address; the parking line is set as the shot opens, the scheme name fills 3.3 s in | The learner's attack: send someone to a code | **v4**, **v4b** | none |
| 8 | 5 | 34.76–38.16 | 3.41 | lands | `t02_attack_run` 36.60–40.01: Send at 0.3 s; at 1.8 s the result: "It landed. They acted on it." with three ticks | It works: she scans | **v26** | none |
| 9 | 5 | 38.16–41.57 | 3.41 | defend | Chapter card, blue: "Now it's your phone" | Seats flip | **v23** | none |
| 10 | 8 | 41.57–47.02 | 5.45 | item | `t11_parking_qr`, first hold, the whole notice: heading, body, code, caption | The same trick, aimed at the viewer | **v24** | none |
| 11 | 8 | 47.02–52.48 | 5.45 | zainab_end | `t07_notice_beat` 10.59–16.04: Zainab at the notice. Two timed captions | The question a QR code leaves you with | none | Zainab: "This one says my parking permit needs renewing. Is it one of ours?" |
| 12 | 9 | 52.48–58.61 | 6.13 | reveal | `t11_parking_qr`, second hold: "Where does this code go?" is pressed 0.4 s in and the line appears: "This would go to: https://tarrowby-parking.example/pay". Heading out of frame | The answer to Zainab, and the one lesson, shown being done | **v25** | none |
| 13 | 5 | 58.61–62.02 | 3.41 | choice | New take `t12_canteen_choice`: the canteen menu code, "How was lunch? Rate this week's menu", with the verdict buttons in frame. Nothing pressed. No narrator (M9) | A second code, and a choice a careful person could get wrong: this one is real (S6) | none | none |
| 14 | 15 | 62.02–72.24 | 10.22 | close | `ca-close`, two stages: "The only..." lines and the "Also inside:" chips from 1.2 s; the plate "Learn on Hacktivity.co.uk" from 6.8 s | The course claim, what else is inside, where to go | **v30**, **v31** | none |

Total 72.24 s = 106 beats x 0.6815 s, inside 70 to 75 s. Hook 4.09 s.

Why `choice` passes S6: every code before it is a fake, so a careful viewer leans towards Report. The canteen code is genuine (`:275` `"isPhish": false`; it goes to `forms.tarrowby.example/canteen-menu`, `:270`, and the episode says "A QR code is fine when you'd expect one", `:278`). The right answer is not obvious at a glance.

## VO table

Voice: Sulafat, ca15 style. Rate read = words x 0.57 s. Stops read = words x 0.495 s + 0.3 s for each internal stop. The longer governs (M3); a voiced clip uses its measured length. Gap = time from the governing end to the next line or the cut; it passes at 0.30 s or more. Max clip = the longest trimmed clip that still leaves 0.30 s. Cached clips are held to 3.0 words a second.

| id | Text | Words | Stops | Rate read (s) | Stops read (s) | Governs (s) | Shot, start (s) | End (s) | Next line or cut (s) | Gap (s) | Gate | Words/s | Max clip (s) | State |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| v1 | Hacktivity Cyber Aware: Security awareness training you can play. | 9 | 1 | 5.13 | 4.76 | 5.112 measured | open, 4.29 | 9.40 | cut 10.22 | 0.82 | pass | 1.8 | 5.63 | voiced: copy `~/video-takes-local/ca16/vo/Sulafat_v2/trim/v1.mp3` |
| v20 | A QR code is a link you can't read. | 9 | 0 | 5.13 | 4.46 | 5.130 | define_a, 10.42 | 15.55 | cut 16.36 | 0.80 | pass | 1.8 | 5.63 | **to voice** |
| v21 | This one wants your card details. | 6 | 0 | 3.42 | 2.97 | 3.420 | define_b, 16.56 | 19.98 | cut 20.45 | 0.47 | pass | 1.8 | 3.59 | **to voice** |
| v22 | Scammers stick their code over a real one. | 8 | 0 | 4.56 | 3.96 | 4.560 | sticker, 20.64 | 25.20 | cut 25.90 | 0.69 | pass | 1.8 | 4.95 | **to voice** |
| v2 | First, you play the attacker. | 5 | 1 | n/a | n/a | 2.400 measured | attack, 26.10 | 28.50 | cut 29.30 | 0.81 | pass | 2.1 | 2.91 | voiced (`v2.mp3`) |
| v4 | Pretend to be Facilities. | 4 | 0 | n/a | n/a | 1.872 measured | write, 29.50 | 31.38 | v4b at 31.80 | 0.43 | pass | 2.1 | 2.00 | voiced (`v4.mp3`) |
| v4b | Ask her to scan the parking code. | 7 | 0 | n/a | n/a | 2.448 measured | write, 31.80 | 34.25 | cut 34.76 | 0.50 | pass | 2.9 | 2.65 | voiced (`v4b.mp3`) |
| v26 | Send it. Kaylee scans. | 4 | 1 | 2.28 | 2.28 | 2.280 | lands, 35.06 | 37.34 | cut 38.16 | 0.83 | pass | 1.8 | 2.81 | **to voice** |
| v23 | Now it's your phone. | 4 | 0 | 2.28 | 1.98 | 2.280 | defend, 38.36 | 40.64 | cut 41.57 | 0.93 | pass | 1.8 | 2.91 | **to voice** |
| v24 | The same trick, taped to the car park barrier. | 8 | 1 | 4.56 | 4.26 | 4.560 | item, 41.77 | 46.33 | cut 47.02 | 0.69 | pass | 1.8 | 4.95 | **to voice** |
| v25 | Check where a code goes before you scan it. | 9 | 0 | 5.13 | 4.46 | 5.130 | reveal, 52.68 | 57.81 | cut 58.61 | 0.80 | pass | 1.8 | 5.63 | **to voice** |
| v30 | The only security awareness training where you play the attacker first. | 11 | 0 | 6.27 | 5.45 | 6.270 | close, 62.22 | 68.49 | v31 at 69.02 | 0.53 | pass | 1.8 | 6.50 | **to voice** (shared across the batch) |
| v31 | Learn on Hacktivity.co.uk. | 3 | 0 | 1.71 | 1.48 | 1.710 | close, 69.02 | 70.73 | cut 72.24 | 1.51 | pass | 1.8 | 2.92 | **to voice** (shared across the batch) |

13 narrator lines: 9 to voice (v20, v21, v22, v26, v23, v24, v25, v30, v31), 4 from cache (v1, v2, v4, v4b). v30 and v31 are the same text in every trailer of the batch: voice once, reuse; if another trailer has voiced them by then, copy that clip and measure it against Max clip.

v1 is the W4 line at its measured 5.112 s. The clip in `ca06/vo/Sulafat_v2/trim/v1.mp3` (4.704 s) is an older line, "Cyber Security training you play", and is not used. v26 starts 0.30 s into `lands` so "Send it." sits on the Send click (0.33 s) and "Kaylee scans." on the result (1.83 s). The cached v5 ("Send it to Kaylee.", 1.320 s, 3.03 words a second) is over the cap and not used.

After voicing, measure each trimmed clip against Max clip. **A clip over its maximum is swapped for its reserve line; it is never trimmed, sped up or given time from a neighbour (M4).** Lines with under 0.50 s of gap on the governing read have a reserve written now:

| id | Reserve wording | Words | Governs (s) | End (s) | Gap with reserve (s) | Caption (counts) |
|---|---|---|---|---|---|---|
| v21 | It wants your card details. | 5 | 2.85 | 19.41 | 1.04 | "It wants your card details." (27) |

v30 is fixed wording and cannot take a reserve. If its clip measures over 6.50 s, the close card gains one beat (16 beats, 10.90 s; total 107 beats, 72.92 s) and v31, the stage split and the plate each move 0.68 s later.

No narrator line sits over a cast line (M9). Hook: measured on the take's audio track, Zainab's speech runs 6.616–7.349 and 7.977–10.032 s, which is 0.15–0.88 and 1.51–3.57 s of the 4.09 s shot, ending 0.52 s before the cut. `zainab_end`: bark audio 10.687–15.526 in the take, 0.10–4.94 s of 5.45, 0.51 s before the cut; the out (16.04) is 0.11 s before the take's `end` mark. `choice` is 3.41 s with no voice, under the 4 s limit in S1.

Where each line rests in the episode (T11); line numbers are `scenarios/ca06_texts_and_qr/scenario.json.erb`:

- **v1**: W4, shared opening line.
- **v20**: the topic line (T1), nine words. `:255`: "exactly where you can't see the address before you scan"; the phone hides the address until "Where does this code go?" is pressed.
- **v21**: `:241`: "Scan to set up your vehicle and card"; `:259`: "The page would take your card details and your number plate".
- **v22**: `:1241`: "The code is on a sticker, stuck over whatever was printed there."; `:668`: Tarrowby's own notice has a real code on the notice board; `:421`: "The sticker came down". Third person: the learner does not do this (S3).
- **v2**: the learner writes and sends one message (`:700-705`, `:535`).
- **v4**: attacker's side, imperative (S2). `:468`: "Facilities at Tarrowby is run by Dev Acharya".
- **v4b**: attacker's side, imperative (S2). `:535` and `:565`.
- **v26**: attacker's side, imperative (S2). Target Kaylee Dunford (`:701-704`); her landed reply is "Cheers Dev, scanning it now so I'm on the list." (`:789`). True on the landed path, which is the path the take records.
- **v23**: `:157`: "six things are waiting on your work phone".
- **v24**: `:244`: "Taped to the barrier at the staff car park entrance"; "the same trick" is T4 above. The take hides the notice's "Seen:" line, so the narrator adds the barrier and does not read the screen (T8).
- **v25**: the lesson (T2). `:413`, and `:256`: "The code goes to tarrowby-parking.example. Tarrowby's own pages are on tarrowby.example".
- **v30**: the batch's fixed S4 line. A claim about the course; also true of this episode, where the learner builds and sends an attack.
- **v31**: W3, exact string.

## Burned captions

Every caption line is at most 28 characters in every aspect (M5). Narrator captions go in `vo[].caption` with `\n` (M7). Cast-line shots take `"caption_breaks": true`, `\n` in `lines[].text` and no `speaker` (M6).

- v1: "Hacktivity Cyber Aware:\nSecurity awareness training\nyou can play." (23, 27, 13). `ca-open` draws no caption; this is the `.srt` text
- v20: "A QR code is a link\nyou can't read." (19, 15)
- v21: "This one wants\nyour card details." (14, 18)
- v22: "Scammers stick their code\nover a real one." (25, 16)
- v2: "First, you play\nthe attacker." (15, 13)
- v4: "Pretend to be Facilities." (25)
- v4b: "Ask her to scan\nthe parking code." (15, 17)
- v26: "Send it. Kaylee scans." (22)
- v23: "Now it's your phone." (20)
- v24: "The same trick, taped to\nthe car park barrier." (24, 21)
- v25: "Check where a code goes\nbefore you scan it." (23, 19)
- v30: "The only security awareness\ntraining where you play\nthe attacker first." (27, 23, 19). Not drawn over the close card: see Cards
- v31: "Learn on Hacktivity.co.uk." (26). Not drawn over the close card: see Cards
- hook (cast): "Is that new?" (12)
- hook (cast): "I've not seen a parking\nnotice up in here before." (23, 25)
- zainab_end (cast): "This one says my parking\npermit needs renewing." (24, 22)
- zainab_end (cast): "Is it one of ours?" (18)

Zainab's speech bubble is drawn by the game and is in frame, readable, on both of her shots, so her words appear twice (bubble and caption). That is how the shipped cut ran. Owner question 3.

## Cards and chips

| Shot | Style | Text (characters) |
|---|---|---|
| open | `ca-open` | "Texts and QR codes" (18) / "Tarrowby Logistics" (18) |
| attack | `ca` chapter, `"chapter": "attack"` (red), title only | "You play the attacker" (21) |
| defend | `ca` chapter, `"chapter": "defend"` (blue), title only | "Now it's your phone" (19) |
| close | `ca-close`, two stages | see below |

**Close card (`ca_close`, 10.22 s).** Fields as `CaClose` takes them:

| Field | Value | Note |
|---|---|---|
| `ca.name` | "Texts and QR codes" (18) | |
| `ca.only` | ["The only security awareness", "training where you play", "the attacker first."] (27, 23, 19) | Stage 1. The same words as v30, on the card |
| `ca.alsoInside` | ["Parcel fee texts", "'New number' texts", "Reporting to 7726"] (16, 18, 17) | Stage 1, under the "Also inside:" label. Never spoken (S5). Stacked one to a line in 9:16 and 1:1 |
| `ca.stages` | `{ "split": 6.8 }` | Stage 2 starts 0.2 s before v31 |
| `ca.cta` | "Learn on Hacktivity.co.uk" (25) | Stage 2 plate (W3) |
| `ca.tagline` | "Play the attack\nLearn to stop it" (15, 16) | Stage 2, two lines in every aspect |
| `ca.timing` | `tag` 1.2 (stage 1 on), the slide, shrink, text and url times all before it | Proposed. If the open animation looks rushed, use the stock 3 s timing with `tag` 2.13; the split stays at 6.8 and the lint's `split > tag` holds either way |
| `ca.vo_caption` | `false` | v30's words are on the card and v31's are on the plate; a caption over them would say each twice. Both lines stay in the `.srt` |

Stage 1 is readable for 5.6 s (1.2 to 6.8), stage 2 for 3.42 s. Owner question 2 covers the other way round (no `ca.only`, captions on).

"Also inside:" chips against the episode:

| Chip | Characters | In the episode |
|---|---|---|
| Parcel fee texts | 16 | `:185-191`, the £1.45 redelivery fee text |
| 'New number' texts | 18 | `:330-336`, "it's Dermot, lost my old phone so this is my new number" |
| Reporting to 7726 | 17 | `:208` and `:348`: forward a scam text to 7726 |

Corner chips (edit-list text, none is a panel name):

- hook, sticker, zainab_end: `TARROWBY LOGISTICS` (18)
- define_a, define_b: `ON YOUR WORK PHONE` (18)
- write: `TO: KAYLEE, WAREHOUSE STAFF` (27). Kaylee Dunford, Warehouse operative (`:703-704`); names "her" before v4b
- lands: `SENT AS FACILITIES` (18)
- item: `10:20 · STAFF CAR PARK` (22)
- reveal: `NOT TARROWBY'S OWN SITE` (23). `:256`: Tarrowby's pages are on tarrowby.example; "the added word makes it a different site"
- choice: `NOT EVERY CODE IS A TRAP` (24). `:278`; does not say which way this one goes

Optional second label on `reveal`, if the shot can carry a second text line, on at 2.0 s: `Real site: tarrowby.example` (27). The chip alone is enough.

Seat tabs: left `ATTACKER`, right `DEFENDER`. Both are true here: the learner builds and sends the attack (S3). `'New number' texts` uses straight single quotes so the count holds in every font.

## Framing per aspect

Whole-multiple scales only (M1): 16:9 and 1:1 at 1, 2 or 3; 9:16 at 0.5625, 1.125 or 1.6875. No push-ins, no animated scale. Centres are whole source pixels; where a centre is "from marks" the take logs the box and the edit rounds to a whole pixel.

| Shot | 16:9 | 9:16 | 1:1 | Note |
|---|---|---|---|---|
| hook (`t08`) | zoom 2, cx 0.5 cy 0.48148 (960, 520 px), as r1 | zoom 1.125 | zoom 2 | Camera follows Zainab. Checked on frames at 6.6 and 10.2 s in 16:9: the notice and its code are in frame beside her. Check the same in 9:16; if the notice is cut off, centre between Zainab and the notice |
| define_a (`t11`, `t11b`) | zoom 3, centre on `qr-box` | zoom 1.6875 on `t11b` | zoom 2 on `t11b` | The code and its caption. The heading may be out of frame |
| define_b (`t11`, `t11b`) | zoom 3, centre on `body-box`, heading in frame | zoom 1.125 on `t11b` | zoom 1 on `t11b` | The body line must be whole: "Scan to set up your vehicle and card. Vehicles not set up may be clamped." |
| sticker (`t13`) | zoom 3, centre on `notice-box` | zoom 1.6875, same centre | zoom 3, same centre | If the sticker over the code cannot be made out at 3x, use zoom 2 and let v22 carry it |
| write (`t02`; `t02b` 27.97–33.42) | zoom 2, cx 0.5 cy 0.37037 (960, 400 px) | zoom 0.5625 on `t02b` | zoom 1 on `t02b` | As r1 and r1_narrow. Checked at 30.5 and 33.4 s: no red-flag counter in the window. Keep the mail list's "Authorised exercise: Tarrowby Logistics" row out |
| lands (`t02`; `t02b` 36.47–39.88) | zoom 2, cx 0.5 cy 0.25926 (960, 280 px) | zoom 0.5625 on `t02b` | zoom 1 on `t02b` | As r1 and r1_narrow |
| item (`t11`, `t11b`) | zoom 2, centre on `card-box` | zoom 1.125 on `t11b` | zoom 1 on `t11b` | The whole notice |
| zainab_end (`t07`) | zoom 2, cx 0.27083 cy 0.44444 (520, 480 px), as r1 | zoom 1.125 | zoom 2 | Checked at 12.5 s: Zainab, the notice and its code in frame |
| reveal (`t11`, `t11b`) | zoom 2, centre midway between `where-box` and `address-box`; zoom 3 if the heading would be in frame at 2 | zoom 1.125 on `t11b` | zoom 1 on `t11b` | The heading "Staff car park: set up contactless payment" is out of frame in all three aspects. In 9:16 and 1:1, shift the centre down to lose it |
| choice (`t12`, `t12b`) | zoom 2, centre on the box from `card-box` top to `buttons-box` bottom; zoom 1 if that box is over 540 px tall | zoom 1.125 on `t12b` | zoom 1 on `t12b` | Card and verdict buttons both whole |

## Takes

Marks lag the screen in these takes; `frame:` marks and frame grabs decide every window. Every new take shows no tally ("0 of N sorted"), score, grade or debrief page, keeps the step tabs ("1 Brief", "2 Sort", "3 Review", "4 Result") hidden with `visibility: hidden`, and keeps any text reading "Authorised exercise" or "red team" out of the panel area the shot uses. Record with `window.__test.throttleFps(20)`, `BE_SPRITE=female_office_worker_v2`, and run-take options `"--hide-hud --zoom-step 1"`, as the existing takes do.

### Existing, reused

| Take | Shot | Window (trimmed s) | Evidence |
|---|---|---|---|
| `t08_zainab_to_notice` | hook | 6.465–10.554 | walk starts 6.15, arrives 8.16; bubble up from 6.197, so it is on screen at the first frame; speech 6.616–10.032 on the audio track; the second bubble is at 10.994, after the out |
| `t07_notice_beat` | zainab_end | 10.59–16.04 | second bubble from 10.475, bark audio 10.687–15.526; take `end` at 16.152 |
| `t02_attack_run`, `t02b` | write | 28.10–33.55 | parking line set 28.04, scheme slot 31.44 (3.34 s in); the ask is set at 33.58, after the out |
| `t02_attack_run`, `t02b` | lands | 36.60–40.01 | send 36.93 (0.33 s in), result held from 38.43 (1.83 s in), mail closes 40.08 |

In `t07` and `t08` the only NPC that moves is Zainab, to the notice, and nobody uses a drinks machine, so neither needs a re-record for where NPCs stand. Keep a one-frame check against the current build.

Cached VO reused: v2, v4, v4b in `~/video-takes-local/ca06/vo/Sulafat_v2/trim/`; v1 copied from `~/video-takes-local/ca16/vo/Sulafat_v2/trim/v1.mp3` (5.112 s).

Not used: `t07_notice_beat` 0.15–5.60 (the "Before the debrief" kiosk panel covers a dimmed room until Look up at 3.96, which leaves 1.4 s clear before the first bubble), `t05_work_phone_runA` and `runB` (its script hides the verdict row and the "Where does this code go?" button), `t04_chidi_flip` (his line says "take the other seat"), `t10_fatima_drinks`.

### New takes

Entry seeds, as `tools/video/takes/ca06/_ca06.mjs`:

- **Defend seed** (`t11`, `t12`): `--set episode_e6_texts_and_qr_state={"done":["brief","osint","write","flip"]} --set phish_mobile_staff_attempts=1`. The kiosk opens on the Defend panel: `Open the phone`, `Start`.
- **Step-away seed** (`t13`): `--set episode_e6_texts_and_qr_state={"done":["brief","osint","write","flip","defend"]} --set episode_e6_texts_and_qr_defend_complete=true --set kit_defend_done=true --set kit_attack_done=true --set kit_quiet=true`. The kiosk opens on "Before the debrief": `Look up`.

| Take | Entry | Hidden throughout | Shown | What it records | Marks |
|---|---|---|---|---|---|
| `t11_parking_qr`; `t11b_parking_qr_narrow` with `narrowMail(760)` | Defend seed. Copy `t05_work_phone.mjs`; open row 3, "Staff car park: set up contactless payment" (`e6_parking_permit`) | The whole of `HIDE_PHONE`: tally badge, advisory, verdict row (`.tri-actions`, `.tri-verdicts`), tells sheet, the "Seen:" label; also `.tri-progress` and the step tabs | Heading, body, code, caption. From the second hold only: the "Where does this code go?" button (`.tri-qr-where`) and the status line it writes (`.mail-link-status`). Nothing else is unhidden | **First hold** (define_a, define_b, item): the card for 11.5 s, button hidden, pointer off the panel. **Between holds, off shot:** add one rule of higher specificity that shows `.tri-qr-where` alone, wait 1.0 s, move the pointer to the button. **Second hold** (reveal): mark `reveal-start`, press the button 0.4 s later, hold 7.0 s with the address line showing. Press no verdict | `list`, `row_open`, `card-box`, `heading-box`, `body-box`, `qr-box`, `caption-box`, `where-shown`, `where-box`, `reveal-start`, `where-press`, `address-box`, `frame:address-shown`, `end` |
| `t12_canteen_choice`; `t12b` with `narrowMail(760)`. **Required** | Defend seed. Copy `t05_work_phone.mjs`; open row 4, "How was lunch? Rate this week's menu" (`e6_canteen_qr`) | Tally badge, advisory, tells sheet, "Seen:" label, `.tri-progress`, step tabs | The card and the verdict row (Trust, Report, Delete, Verify). `.tri-qr-where` stays hidden and is not pressed, so no address shows | The card with the verdict row for 5.0 s. The pointer comes to rest between two verdict buttons within the first 1.0 s and stays there; it hovers on none and presses none. No result line, no tells | `list`, `row_open`, `card-box`, `buttons-box`, `pointer-rest`, `end` |
| `t13_notice_sticker` (16:9 take serves all three aspects) | Step-away seed, as `t07_notice_beat`. Fixed camera, as `t07` | Nothing to hide; the hazard is what must not appear | The room, the notice, Zainab standing at it | Look up; let both of Zainab's lines play out; wait for the second bubble to clear (mark it). Then, with no click in the room and without opening the chat or examining the notice: walk the player by keyboard or bridge movement to about one tile from the notice (about 2 s), and hold 5 s. The window is 5.45 s from just after the bubble clears. A choice menu follows her second line on a 45 s timer if the chat is opened, and defaults when the timer ends: stay clear of both | `look_up`, `bubble2-end`, `clean-start`, `notice-box`, `walk-start`, `arrive`, `frame:clean`, `end` |

Asserts for `t11` and `t12` replace the list in `t05_work_phone.mjs`, which throws on any verdict or "Where" text:

- `t11`, first hold: throw if `.tri-qr-where`, `.tri-actions`, a verdict button, "Seen:" or a tally is visible. The body text "Vehicles not set up" must be visible (the old script treats it as a fault).
- `t11`, second hold: throw unless the button is visible before the press and the status line reads "This would go to: https://tarrowby-parking.example/pay" after it; throw if a verdict button, tally or result line is visible.
- `t12`: throw unless all four verdict buttons are visible; throw if `.tri-qr-where`, a tally, a tells sheet or a result line is visible, or if any verdict is selected at `end`.

**Dry run first (live proof).** No ca06 footage has ever shown the button pressed. Before recording, run `t11` headless on a keyless server from this worktree and save one frame after the press, with the `where-box` and `address-box` marks. If the status line sits more than 400 px from the button, `reveal` centres on the status line and the code instead, and the framing row is updated. Do the same for `t12` (one frame with the buttons) and `t13` (one frame after `bubble2-end`, to confirm no menu or bubble).

## Notes for the edit

- `define_a`, `define_b` and `item` are three crops of one held card, as ca16 uses one take for several shots. `define_a` and `define_b` can use the same 6 s of the hold; `item` uses any 5.45 s of it.
- `sticker`: no bubble, no speech, no panel in the window. The player walking in is the movement.
- `write` shows the game's own field label "Pretext" beside the parking line. It is in-game text, as shipped; it is not in the VO, a caption or a chip.
- `lands` shows the result panel: "It landed. They acted on it.", three ticks, then two smaller paragraphs ("Their reply is on its way...", "In real life a reply to this would land in Dev Acharya's own inbox..."). Kaylee's own reply is not on screen in this take; v26 carries the payoff. The paragraphs are on screen for 1.6 s, as in the shipped cut. Owner question 6.
- `reveal` shows `https://tarrowby-parking.example/pay`. A `.example` address cannot be visited or lifted. The chip says what is wrong with it.
- `choice` is the genuine canteen code. Nothing in the trailer says it is genuine. The buttons are on screen, so no narrator (M9).
- Close card: `ca.vo_caption` false; stage 1 at 1.2 s; split at 6.8 s; v31 at 7.0 s.
- Never on screen: a score, tally, grade or debrief page; the episode brief; the step tabs; the seeded "Authorised exercise" email; Chidi's welcome line.

## Owner questions

Each has a default; the script proceeds on the defaults.

1. **Sticker shot.** It needs a new take (`t13`), because the old window is under a kiosk panel. Default: record it. Otherwise: cut the shot and v22, and give its 8 beats to `write` and `lands`.
2. **"The only..." on the close card.** Default: the line is on the card as text and spoken, with no caption over the card. Otherwise: caption only, card shows just the chips.
3. **Zainab's bubble and caption.** Her words show twice on her two shots, in the game's bubble and in the burned caption. Default: keep both, as shipped. Otherwise: drop the caption on those two shots.
4. **Last picture.** The genuine canteen code under `NOT EVERY CODE IS A TRAP`. Default: yes.
5. **Shipped cut.** Withdraw the r1.1 finals when the new finals are exported, not before. Default: yes.
6. **`lands` panel text.** Two small paragraphs of game text sit under "It landed." for 1.6 s. Default: leave, as shipped. Otherwise: re-record the last 4 s of `t02` with them hidden.

## Episode text changes requested

No scenario or ink file is edited by this script. Rows 1 to 3 are the wording the trailer keeps out of frame; rows 4 and 5 are mismatches found while checking claims. None blocks the trailer.

| # | File:line | Now | Requested | Status |
|---|---|---|---|---|
| 1 | `ca06_texts_and_qr/scenario.json.erb:5` and `:397`; `_defend/scenario.json.erb:306` | "You're on an authorised exercise at Tarrowby Logistics ... First you're on the red team" | Owner to decide for the batch. Suggested: "First you play the scammer: ..." | Logged, open |
| 2 | `scenario.json.erb:365`, `:616-617`; `_defend:293` | `scopeNote` and the seeded email "Authorised exercise: Tarrowby Logistics" / "In scope: ..." | As row 1. Kept out of every window | Logged, open |
| 3 | `ink/chidi_okeke.ink:52` and `:50` | "Welcome to the Tarrowby exercise."; "Now take the other seat" | As row 1; neither line is used | Logged, open |
| 4 | `scenario.json.erb:535` and `:668` against `:1096` and `:241` | Three parking stories: the learner's message is about registering for the YardPass scheme; Zainab's wall notice says her permit "needs renewing"; the phone's barrier notice is about contactless payment. The trailer asks Zainab's question about the wall notice and answers it on the barrier notice | Consider one story in the episode. The trailer calls them all "the parking code", names none, and keeps the barrier notice's heading out of the `reveal` frame | Requested, open; does not block |
| 5 | `scenario.json.erb:421` against `:668` and `:489` | The outcome text says "There was no new permit scheme", but Tarrowby's own depot notices page announces one (YardPass) and tells staff to scan a code for it, and the research fact repeats it | The debrief contradicts the research page. Reword `:421` (for example, "That notice wasn't one of ours") or drop the scheme from the notices page | Requested, open; does not block |

## R2 dispositions

| Review | Finding | Disposition |
|---|---|---|
| sell | M1: the reveal shows an address and never says what is wrong with it | Fixed: reveal chip is `NOT TARROWBY'S OWN SITE` (23). Optional second label `Real site: tarrowby.example` (27) offered |
| sell | M2: the attack's payoff cannot be read and is not said | Fixed: v26 is "Send it. Kaylee scans.", started 0.30 s in so the two halves sit on the click and the result. A frame check also found her reply is not on screen in this take at all (the result panel is), so the chip `HER REPLY` became `SENT AS FACILITIES` and the shot description was corrected |
| sell | M3: nothing moves from 4 s to 28 s; "can't read first" is weak | Fixed: v20 is "A QR code is a link you can't read."; define is split into `define_a` (9 beats, on the code) and `define_b` (6 beats, on the body line) at different scales; v21 has a reserve. `sticker` gets the player walking in. Every line re-gated |
| sell | m1: v24 only names what the screen shows | Agreed: v24 is "The same trick, taped to the car park barrier." The take also keeps the "Seen:" line hidden, so the narrator adds the barrier |
| sell | m2: "Ask her" before anyone is named | Agreed: write chip is `TO: KAYLEE, WAREHOUSE STAFF` (27) |
| sell | m3: Zainab asks about one notice and the check is done on another | Agreed: the heading is out of frame on `reveal` in all aspects; logged in episode text row 4 |
| sell | m4: the last picture can teach "every code is a trap" | Agreed: choice chip is `NOT EVERY CODE IS A TRAP` (24) |
| sell | m5: the hook passes only if the code is visible | Checked on frames at 6.6 and 10.2 s: the notice and its code are in the 16:9 window. The 9:16 check is in the framing row |
| sell | m6: two citations to correct | Fixed: heading `:239`, body `:241`, destination `:243`, location `:244`, caption `:245`; `:668` added to v22 |
| sell | Three parking stories, and `:421` against `:668` | Logged as episode text rows 4 and 5 |
| timing | M-1: cached v1 is the wrong line; the right clip fails its gate | Fixed: v1 is the 5.112 s W4 clip from ca16; `open` is 9 beats (6.13 s), gap 0.82 s. Total 106 beats, 72.24 s |
| timing | M-2: `choice` and `reveal` depend on buttons the takes hide | Fixed: `t12_canteen_choice` is required, with the verdict row shown; `t11` unhides only the "Where does this code go?" button, for the second hold; entry seeds, hide lists, asserts and a dry-run proof of the press are specified |
| timing | M-3: the edit layer cannot build the close card | Scripted against the close card as it now is: `ca.only`, `ca.alsoInside`, `ca.stages`, a two-line `ca.tagline`, and close captions switched off with `ca.vo_caption` because the card carries the words |
| timing | m-1: the hook's line timing is not in the marks | Measured on the take's audio: speech ends at 10.032, 0.52 s before the out. No change |
| timing | m-2: sticker shot unverified | Checked: the notice and its code read at zoom 2. The scripted window was unusable (kiosk panel until 3.96 s), so `sticker` moves to a new take, `t13`. The 3x check moves to that take, with the zoom 2 fallback |
| timing | m-3: needs-stand re-record is not needed | Agreed: the NS flags are dropped; a one-frame check stays |
| timing | m-4: red-flags counter and bubbles | Checked: no counter in the `write` window at 30.5 or 33.4 s. The bubble is in frame on both Zainab shots and doubles the caption; stated, and put to the owner (question 3) |
