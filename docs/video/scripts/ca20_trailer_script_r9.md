# ca20 trailer script, round 9 (Working away from the office)

Status: DRAFT, round 9, 4 Dec 2026. First script written against the built café (main 75f59e165): the walkable BeanBarrow café, the rogue access point plant, the café laptop Wi-Fi panel, Kofi the barista and Jun the victim. It replaces `ca20_trailer_script_r8.md`, which was written against the pre-café kiosk game; r8 is kept for the record. No takes are recorded for this round, nothing is rendered. Narration is gated on the house reads; existing voiced clips are reused where the wording survives, and every new line is marked "to voice". Review rounds run before any voicing.

## Owner notes and what changed since r8

The episode now has a real attacker seat. On main the player is the attacker first: Zainab hands you a pocket box that copies a Wi-Fi name, you hide it in the big plant by the café window, open its console, scan, and copy "BeanBarrow Guest", the network the regulars already trust (`ink/zainab_hussain.ink` `set_trap`; `scenario.json.erb:761`, `:1527` `apScan`). Then you watch a regular's laptop join it and sign in, and his work password lands in your box (`:598` worldBeatTrap, `:834`-`:838` trap_caught, `ink/zainab_hussain.ink` `trap_reasoning`). So r9 flips the r8 premise:

- **S2/S3 now pass honestly.** r8 said "ca20 has no attacker seat" and kept every "you play the attacker" line out. r9 adds a red "You play the attacker" card and tells the first half in the attacker's own imperatives, because the learner builds and plants the trap.
- **The r8 layout C gate is closed on its own terms.** Its Major was "the fixed line claims an attacker seat this episode does not have". This episode now has one, so the "The only..." line reads as this episode's own claim and the close no longer needs `ca.only_pos: "top"`. The close reverts to the standard card order (owner question 5).
- **The defend half opens on the trick from the first half (T4), in the café.** r8 opened on a hotel list; r9 opens on your own laptop Wi-Fi list in the same café, showing two "BeanBarrow Guest" networks, the stronger one the box you planted (`:80`-`:81`, `cafe_guest_ap` signal 2 `:1466`, `cafe_copy_ap` signal 4 `:1505`). The hotel evil twin and the kiosk triage are the scored "spot the fake" half; they carry the same lesson, so they stay off the one thread (T3).
- **The café's other choices go to "Also inside" (S5):** the laptop left on the table, the call taken in public, the lost device. They are real episode content but not the featured thread.
- **Kofi Mensah has committed art** (`public/break_escape/assets/characters/kofi_mensah.png`, tracked, walk/talk/visemes, commit 4d4ad66d2). He is not a placeholder. He appears only as background colour in the café; no cast line of his is in the cut.

Music kept: PeaceFolk "Gently Decaying Again", track start 35.541 s, period 0.6549 s (as `tools/video/edits/ca20_trailer_r1.json`). No argument to change it.

Length 71.035 s (89 beats plus a 12.749 s close), inside M10 and under the 72 s target.

## The thread, in one sentence (T3)

You plant a box in the café that copies the Wi-Fi name, then sit down as a customer and find two networks with that one name, the stronger one yours, its page after your work password.

The episode's own image (T9): the café laptop Wi-Fi list with two "BeanBarrow Guest" networks, the box's copy the stronger of the two.

## What this cut does

1. Opens on Zainab naming the topic: "a password typed into the wrong Wi-Fi page" (`t10`, reused).
2. Says "First, you play the attacker" (now true), then tells it in three imperatives over the built café: hide the box in the plant, copy the café's own Wi-Fi name, make yours the stronger signal.
3. Shows what the attacker gets, from the box's own console: a regular joins the copy and signs in, and his work password is yours.
4. Turns the viewer into the customer in the same café: your laptop lists two "BeanBarrow Guest" networks, the stronger one the box; its page wants your work password; the café's own page wants a tick.
5. States one lesson, in the episode's own words: "No Wi-Fi page needs your work password" (`:350`, reused clip v28).
6. Closes in two stages: the fixed "The only..." line, the name and the "Also inside:" chips; then the plate "Learn on Hacktivity.co.uk".

## Beat table

Period 0.6549 s; beat n is at n x 0.6549 s. Shots 1 to 10 have `snap: true`; the close has none (its end is off the grid).

| # | Beats | Time (s) | Dur (s) | Shot | On screen | Narrator | Game voice |
|---|---|---|---|---|---|---|---|
| 1 | 0–6 | 0.000–3.929 | 3.929 | hook | `t10_zainab_wifi` (REUSE): Zainab in the chat view, the last clause of her third line. Cast line, game subtitle is the caption (M11, M12); 9:16 keeps a burned caption and mask (see Framing). Chip `TARROWBY LOGISTICS`, no seat tab | none | Zainab: "...a password typed into the wrong Wi-Fi page." |
| 2 | 6–16 | 3.929–10.478 | 6.549 | open | `ca-open`: Working away from the office / Tarrowby Logistics | **v1** | none |
| 3 | 16–22 | 10.478–14.407 | 3.929 | red_card | Chapter card, attack colour: "You play the attacker" | **v2** | none |
| 4 | 22–37 | 14.407–24.231 | 9.823 | attack | **NEW `t11_attack_plant`**: the café before open. Hide the pocket box in the big window plant, open its console, scan, copy "BeanBarrow Guest". Chip `THE ROGUE BOX`, seat tab `YOU, THE ATTACKER` | **va1**, **va2**, **va3** (in-shot cues) | none |
| 5 | 37–48 | 24.231–31.435 | 7.204 | caught | **NEW `t12_attack_log`**: the box's console Log, a laptop joined the copy and signed in ("Jun's laptop"). Chip `THE BOX'S LOG`, seat tab `YOU, THE ATTACKER` | **vc** (two captions) | none |
| 6 | 48–53 | 31.435–34.710 | 3.275 | blue_card | Chapter card, defend colour, tab `SPOT THE FAKE`: "Now you're the customer" | **vb** | none |
| 7 | 53–65 | 34.710–42.569 | 7.859 | cafe_list | **NEW `t13_cafe_wifi`** (+ `t13n`): your café laptop Wi-Fi list, two "BeanBarrow Guest" rows, the stronger one selected. Chip `YOUR WI-FI LIST` | **vl** (two captions) | none |
| 8 | 65–73 | 42.569–47.808 | 5.239 | page_fake | **NEW `t14_cafe_page_fake`** (+ `t14n`): the copy's sign-in page, fields "Work email" and "Work password". Chip `THE PAGE IT OPENS` | **v26** (two captions) | none |
| 9 | 73–82 | 47.808–53.701 | 5.894 | page_real | **NEW `t15_cafe_page_real`** (+ `t15n`): the café's own page, "Tick to accept the terms and connect", one tick box. Chip `THE CAFÉ'S OWN PAGE` | **v27** (two captions) | none |
| 10 | 82–89 | 53.701–58.286 | 4.584 | lesson | Plain `ca` card, defend tint, tab `SPOT THE FAKE`: "No Wi-Fi page needs" / "your work password" | **v28**, the lesson | none |
| 11 | 89–end | 58.286–71.035 | 12.749 | close | `ca-close`, two stages. Stage 1: the mark, the "The only..." line, the name, "Also inside:" and three chips. Stage 2: the mark, the name and the plate "Learn on Hacktivity.co.uk" | **only** from 60.141, **cta** from 67.100 | none |

Total 71.035 s: 89 beats (58.286 s) plus a 12.749 s close. Hook 3.929 s. First half (red card to caught) 20.3 s, the attacker seat. Second half (blue card to lesson) 23.6 s. No shot over 4 s is without a narrator or cast line (S1): the close has a voice from 1.86 s in.

How each shot serves the thread: the hook names the topic; the red card and `attack` are the trap being built; `caught` is what it gets; the blue card turns the viewer into the customer; `cafe_list` is the same box on your own screen (T4); `page_fake` and `page_real` are the tell (what the page asks for); the lesson says the rule.

T4, side by side: first-half trick is the copy of "BeanBarrow Guest" you plant in the window plant (`cafe_copy_ap`, ssid "BeanBarrow Guest", signal 4, `:1505`-`:1521`). The defend-half item is the same copy on your own Wi-Fi list (`:80`-`:81` the two networks, `cafe_list` and `cafe_copy_ap`), and its sign-in page (`page_fake`, fields email and password). Same name, same box, now from the customer's seat.

## VO table

Voice: Sulafat, ca15 style. Reused clips are measured (`ffprobe`); new lines carry the house estimate only and are re-timed after voicing (M17). Reads: rate = words x 0.57 s; stops = words x 0.495 s + 0.3 s per internal stop; the longer governs the estimate, the measured clip governs once voiced. Each line starts 0.2 s after its cut (`only` 1.0 s into the card). "Hacktivity.co.uk" is one word. Window = cut minus start; slack/tail = cut (or next cue) minus line end; Max clip = window minus 0.3 s.

| id | Text | Words | Stops | Rate (s) | Stops (s) | Measured (s) | Shot, start (s) | End (s) | Cut/next (s) | Tail/gap (s) | Max clip (s) | State |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| v1 | Hacktivity Cyber Aware: Security awareness training you can play. | 9 | 1 | 5.13 | 4.75 | 5.112 | open, 4.129 | 9.241 | 10.478 | 1.237 | 6.049 | REUSE `~/video-takes-local/ca16/vo/Sulafat_v2/trim/v1.mp3` |
| v2 | First, you play the attacker. | 5 | 1 | 2.85 | 2.77 | 2.400 | red_card, 10.678 | 13.078 | 14.407 | 1.329 | 3.429 | REUSE `~/video-takes-local/ca13/vo/Sulafat_v2/trim/v2.mp3` |
| va1 | Hide a box in the plant. | 6 | 1 | 3.42 | 3.27 | — | attack, 14.607 | ~17.5 | va2 | ~0.5 (gap) | 3.07 | to voice |
| va2 | Copy the café's Wi-Fi name. | 5 | 1 | 2.85 | 2.78 | — | attack, ~18.0 | ~20.4 | va3 | ~0.5 (gap) | 3.5 | to voice |
| va3 | Make yours the stronger signal. | 5 | 1 | 2.85 | 2.78 | — | attack, ~20.9 | ~23.3 | 24.231 | ~0.9 | 3.03 | to voice |
| vc | A regular joins yours and signs in. His work password is yours. | 12 | 2 | 6.84 | 6.54 | — | caught, 24.431 | ~30.0 | 31.435 | ~1.4 | 6.70 | to voice; two captions (split at the stop) |
| vb | Now you're the customer. | 4 | 1 | 2.28 | 2.28 | — | blue_card, 31.635 | ~33.9 | 34.710 | ~0.8 | 2.78 | to voice |
| vl | Two networks carry the café's name. The stronger one is your box. | 12 | 2 | 6.84 | 6.54 | — | cafe_list, 34.910 | ~40.6 | 42.569 | ~1.9 | 7.36 | to voice; two captions |
| v26 | This page wants your work password. It's a fake. | 9 | 1 | 5.13 | 4.75 | 4.008 | page_fake, 42.769 | 46.777 | 47.808 | 1.031 | 4.74 | REUSE `~/video-takes-local/ca20/vo/Sulafat_v2/trim/v26.mp3` |
| v27 | The café's real page asks for a tick. Nothing else. | 10 | 1 | 5.70 | 5.25 | 4.272 | page_real, 48.008 | 52.280 | 53.701 | 1.421 | 5.39 | REUSE `~/video-takes-local/ca20/vo/Sulafat_v2/trim/v27.mp3` |
| v28 | No Wi-Fi page needs your work password. | 7 | 0 | 3.99 | 3.46 | 2.976 | lesson, 53.901 | 56.877 | 58.286 | 1.409 | 4.08 | REUSE `~/video-takes-local/ca20/vo/Sulafat_v2/trim/v28.mp3`; `onCard: "hide"` |
| only | The only security awareness training where you play the attacker first. | 11 | 0 | 6.27 | 5.45 | 4.752 | close, 60.141 | 64.893 | split 66.145 | 1.252 | 5.70 | REUSE `~/video-takes-local/ca_batch/vo/Sulafat_v2/trim/only.mp3`; `onCard: "hide"` |
| cta | Learn on Hacktivity.co.uk. | 3 | 0 | 1.71 | 1.48 | 3.048 | close, 67.100 | 70.148 | 71.035 | 0.887 | 3.64 | REUSE `~/video-takes-local/ca_batch/vo/Sulafat_v2/trim/cta.mp3`; `onCard: "hide"` |

New lines to voice: va1, va2, va3, vc, vb, vl. Each is re-timed against its measured clip after voicing (M17): if a measured clip runs over its Max clip it is swapped for its reserve (M4), never trimmed. The attacker shot (`attack`) holds three cues on 9.823 s, as r8's topic shot did; in-shot cue starts move to the previous measured end plus 0.3 to 0.5 s, caption dwell to match. The two-caption lines (vc, vl, v26, v27) enter as two `vo[]` cues, the second from the measured stop between the sentences; the lint warns on the first cue of each pair, which is expected.

**Batch clips (M16).** `only` 4.752 s and `cta` 3.048 s, the shared batch clips, cited by path above; spares `only_b` 4.896 s and `cta_c` 2.880 s. Ceilings: `only` 5.70 s (60.141 to 0.3 s before the split at beat 101, 66.145 s); `cta` 3.64 s (67.100 to 1.0 s before the 71.035 s end). Both measured clips and both spares are inside. `cta.mp3`'s brand word still awaits a listen by the owner (M16). Copy the ca16 `v1.mp3` into the ca20 VO folder before the edit (`~/video-takes-local/ca20/vo/Sulafat_v2/trim/v1.mp3` is 4.704 s, the old wording).

### Reserve lines (M4)

| id | Reserve wording | Words | Stops | Gov read (s) | Caption (counts) |
|---|---|---|---|---|---|
| va1 | Hide the box in the plant. | 6 | 1 | 3.42 | "Hide the box in the plant." (26) |
| va2 | Copy the café's Wi-Fi name. | 5 | 1 | 2.85 | "Copy the café's\nWi-Fi name." (15, 11) |
| va3 | Make it the louder signal. | 5 | 1 | 2.85 | "Make it the\nlouder signal." (12, 14) |
| vc | He joins yours and signs in. His password is yours. | 10 | 2 | 6.00 | "He joins yours,\nsigns in." (15, 9) then "His password is yours." (22) |
| vb | Now it's your turn. | 4 | 1 | 2.28 | "Now it's your turn." (19) |
| vl | Two networks share the café's name. One is your box. | 10 | 2 | 6.00 | "Two networks share\nthe café's name." (19, 16) then "One is your box." (16) |

`v26`, `v27`, `v28`, `only`, `cta` are voiced; their reserves are the r8 reserves if ever re-voiced.

**The close: split and stage 1 quiet.** Close starts 58.286 s; `stages.split` 7.859 s puts the split on beat 101 (66.145 s). `only` runs 60.141 to 64.893 (1.252 s clear of the split); `cta` runs 67.100 to 70.148 (0.887 s to the end). Stage 1 holds 24 words besides the name for a muted viewer across 5.86 s (60.286 to 66.145). If the split is reopened: beat 100 (65.490) gives stage 1 only 5.20 s, too little; beat 101 (chosen) 5.86 s; beat 102 (66.800) pushes the end to 71.69 s, still inside M10.

## Burned captions

Each caption line is at most 28 characters (counted); breaks fall between phrases. Narrator captions are one step smaller than the current CA size, set on the first render (M5). The hook is a cast line captioned by the game's own subtitle (M11, M12); 9:16 keeps a burned caption and the bar mask until the `t10` frame check (see Framing, carried from r8).

- hook: cast line, game subtitle (M11). `.srt` only: "A password typed into\nthe wrong Wi-Fi page." (21, 21). 9:16 burned caption same text until the frame check.
- v1: "Hacktivity Cyber Aware:\nSecurity awareness training\nyou can play." (23, 27, 13). `open` sets `"voPos": {"1:1": "top"}` (r8, kept): the three-line plate at the foot touches the tab otherwise.
- v2: "First, you play\nthe attacker." (15, 13)
- va1: "Hide a box in the plant." (24)
- va2: "Copy the café's\nWi-Fi name." (15, 11)
- va3: "Make yours the\nstronger signal." (14, 16)
- vc: "A regular joins yours\nand signs in." (21, 13), then "His work password\nis yours." (17, 9) from the stop
- vb: "Now you're the customer." (24)
- vl: "Two networks carry\nthe café's name." (18, 16), then "The stronger one\nis your box." (16, 12)
- v26: "This page wants\nyour work password." (15, 19), then "It's a fake." (12)
- v27: "The café's real page\nasks for a tick." (20, 16), then "Nothing else." (13)
- v28: `onCard: "hide"`; the card shows the same words. `.srt` cue "No Wi-Fi page needs\nyour work password." (19, 19)
- only: `onCard: "hide"`; the card prints `ca.only` for the whole of stage 1. `.srt` cue "The only security awareness\ntraining where you play\nthe attacker first." (27, 23, 19)
- cta: `onCard: "hide"`; the plate prints "Learn on Hacktivity.co.uk" (25). `.srt` cue "Learn on Hacktivity.co.uk." (26)

## Cards and chips

| Shot | Style | Text (characters) |
|---|---|---|
| open | `ca-open` | Working away from the office (28) / Tarrowby Logistics (18), stripe `#6b4c9a` |
| red_card | `ca` chapter, `"chapter": "attack"` | Title "You play the attacker" (21). No body |
| blue_card | `ca` chapter, `"chapter": "defend"` | Title "Now you're the customer" (22). The only defend chapter card |
| lesson | plain `ca` card, `"seat": "defend"` | `text: ["No Wi-Fi page needs", "your work password"]` (19, 18) |
| close | `ca-close`, staged | See below |

Seat labels: hook, cafe_list, page_fake, page_real carry a chip and no tab (`"seat": "full"`); `attack` and `caught` take the left label `YOU, THE ATTACKER` (17); the blue card, page shots and lesson take the right label `SPOT THE FAKE` (13). Corner chips (each plain English, none an in-game panel name): hook `TARROWBY LOGISTICS` (18); attack `THE ROGUE BOX` (13); caught `THE BOX'S LOG` (13); cafe_list `YOUR WI-FI LIST` (15); page_fake `THE PAGE IT OPENS` (17); page_real `THE CAFÉ'S OWN PAGE` (19).

### Close card

```json
"ca": {
  "name": "Working away from the office",
  "cta": "Learn on Hacktivity.co.uk",
  "wordmark": ["HACKTIVITY", "CYBER AWARE"],
  "layout": { "1:1": { "mark_y": 0.14 } },
  "only": ["The only security awareness", "training where you play", "the attacker first."],
  "alsoInside": ["Lock the screen you leave", "Calls taken in public", "Lost work devices"],
  "timing": { "slide_end": 0.4, "shrink_end": 0.8, "text": 0.8, "url": 0.9, "tag": 1.0 },
  "stages": { "split": 7.859 }
}
```

No `ca.only_pos` and no `ca.tagline`. r8 needed layout C (`only_pos: "top"`) because the episode had no attacker seat and the fixed line could not read as this episode's claim. This episode has an attacker seat (the learner plants the rogue AP), so the standard card order (mark, name, line, chips) now reads true and layout C is dropped. Option A was probed clean in all three aspects in r8 (`tmp/handover/ca0/ca20_close_probe/option_a/`); re-lint and re-still on the real edit list. Stage 1 on by 1.0 s into the close (59.286 s), `only` from 60.141. Stage 2 from the split (66.145 s), `cta` from 67.100.

**"Also inside:" chips (S5).** Text only, never spoken, never burned into a take:

| Chip | In the episode |
|---|---|
| Lock the screen you leave | the laptop left on the café table (`:535` situation, `ca20_laptop_pick` `:846`-`:847`; concept `:628`), and the consequence "anyone at the next table could read your inbox" (`:669`) |
| Calls taken in public | Lorna rings during the café day for the alarm code and room list (`:516`-`:517`, `ink/lorna_easton.ink`), overheard if taken in the café (`:564`, `ca20_call_overheard`) |
| Lost work devices | the missing tablet (`:496`) and the two lost-device items, `e20_lost_device_genuine` and `e20_lost_device_fake` (`:342` area, lure `:458`-`:461`) |

None repeats the featured lesson, and no `vo[]` line refers to the chips. The hotel evil twin is left out: it is the same lesson as the café twin, which the trailer already shows.

## Framing per aspect

Whole-number scales only (M1): 16:9 and 1:1 use 1, 2 or 3; 9:16 uses 0.5625, 1.125 or 1.6875. No push-ins. Game panel text is 16 px in the takes, so zoom 2 (16:9, 1:1) and 1.125 (9:16) print it at 32 px (M18); world-view café shots carry no must-read small text. Every value for a new take is a starting point to confirm from that take's marks.

| Shot | 16:9 | 9:16 | 1:1 | Notes |
|---|---|---|---|---|
| hook | `t10`: cx 0.5, cy 0.5, zoom 1 | cx 0.695833, cy 0.514815, zoom 1.125 (window y 76..1036, carried from r8/CA0 28 Nov) | cx 0.680208, cy 0.5, zoom 1 | REUSE. 16:9 bar text whole (926 px): drop burned caption and mask. 1:1 and 9:16: text not whole, keep the burned caption and the y 890..1080 mask (r8 `t10` finding) |
| attack | `t11`: world view of the café, cx and cy from the take's `plant-box` and then `console-box` marks, zoom 1 (room) stepping to zoom 2 for the console panel if the console text is under 32 px | narrow/1.125 from the same marks | 1:1 zoom 1 room, zoom 2 console | World shot: hide bubbles and the HUD. The console is a UI panel: confirm its text size; if under 32 px, zoom 2 on the console or an M15 inset. The plant and the box must read; the "exercise"/"Break Escape" frame check applies (W2, S2) |
| caught | `t12`: the console Log panel, zoom 2 (16:9, 1:1) / 1.125 (9:16), centre from `log-box` | as 16:9, narrow | as 16:9 | The Log row that shows a laptop joined and signed in ("Jun's laptop"). Keep any score, tally or debrief out of the window |
| cafe_list | `t13`/`t13n`: the laptop Wi-Fi list, zoom 2 / 1.125 / 2, centre from `list-box` | `t13n` | `t13n` | The two "BeanBarrow Guest" rows and their signal bars must read at 32 px. The stronger row (signal 4) selected. No connect confirmation, no score in frame |
| page_fake | `t14`/`t14n`: the sign-in page, zoom 2 / 1.125 / 2, centre from `card-box`, the address bar out of the window | `t14n` | `t14n` | Readable at 32 px: the heading, "Work email", "Work password". The page address (`wifi-login.example`, `:1515`) and any "tarrowby" string kept out of frame (W2/S2) |
| page_real | `t15`/`t15n`: the café page, as page_fake | `t15n` | `t15n` | Readable: the accept-the-terms line and the one tick box. Fallback: the kiosk genuine-page card from `t09`/`t05` if the live portal cannot be framed clean |

Carried measurement list (confirm at take/edit): `t10` bar width per aspect (as r8); console and portal text sizes against each window; the two Wi-Fi rows and signal bars at 32 px; the page address and "tarrowby"/"exercise" strings out of every used window; whether the console or portal can be left open without a score, verdict or debrief in frame.

## Takes

For every window, `frame:` marks and frame grabs are the source of truth. New takes are recorded hidden (no desktop window), HUD hidden, frame-checked for "Break Escape" (W2) and for "exercise" in any panel (S2). Seeds and helpers follow `tools/video/takes/ca20/_ca20.mjs`.

### Existing, reused

| Take | Shot | Entry state | Why it still matches |
|---|---|---|---|
| `t10_zainab_wifi` | hook | fresh game, talk to Zainab, hold to line 3's last clause (recorded 28 Nov, `~/video-takes-local/ca20/takes/t10_zainab_wifi.trimmed.mkv`) | Zainab's hook line is unchanged (`ink/zainab_hussain.ink` hub welcome, line 3). The take, marks and 9:16 decision carry from r8 |

Reused VO clips: v1 (ca16 folder), v2 (ca13 folder), v26, v27, v28 (ca20 folder), `only`, `cta` (ca_batch). All measured.

Possible reuse as a fallback: `t09_wifi_defend` / `t09n` (the kiosk triage cards, hotel and pages) and `t05_inbox_list` (genuine page) are the pre-café kiosk pictures. The café is truer for the defend half, so `cafe_list`, `page_fake` and `page_real` are new live-café takes; `t09`/`t05` stand only as a page fallback if the live portal cannot be framed clean (page_real note).

Not reused (the game changed under them): `t08`/`t08n` (kiosk choice cards; the café choices are now made live in the room), `t03`/`t03n` (choice reveal), `t01_zainab_hook`, `t02`, `t06`, `t07`.

### New takes (required)

Five to seven recordings; each needs a narrow (520/560 px) sibling for 9:16 and 1:1 where it is a UI panel.

- **`t11_attack_plant`** — entry: fresh game, talk to Zainab (`set_trap`), take the box, enter the café (`room_entered:cafe`), hide the box in `cafe_window_plant`, open the planted AP console (`ca20_planted_ap`), scan (`apScan`), copy "BeanBarrow Guest" (`ca20_twin_guest` true). Marks: `plant-box`, `box-hidden`, `console-open`, `scan-shown`, `clone-row`, `console-box`, `frame:room`, `frame:console`, `end`. Keep out of frame: the scope note, "exercise", the other scan rows' refusals if they name a real-looking place, and the HUD.
- **`t12_attack_log`** — entry: continue from `t11` (box copied), trigger the victim join (`ca20_jun_seated` + `ca20_portal_signin` leading to `ca20_trap_caught`, `:834`-`:838`), open/stay on the box console Log. Marks: `log-row` (a laptop joined and signed in), `log-box`, `frame:log`, `end`. Keep out: score, tally, the `trap_reasoning` chat if it names the player as the attacker in a way that reads as a brief, the debrief.
- **`t13_cafe_wifi` / `t13n_cafe_wifi`** — entry: café day (`ca20_cafe_open`), open the laptop on the window table (`player_laptop`, `player_laptop_panel_opened`), hold the Wi-Fi list with the two "BeanBarrow Guest" rows (`cafe_guest_ap` signal 2, `cafe_copy_ap` signal 4), the stronger selected, unpicked. Marks: `list-box`, `row-lines` (both rows and signal bars readable), `frame:list`, `end`. Do not join; no connect confirmation or score in frame.
- **`t14_cafe_page_fake` / `t14n`** — entry: from the list, open the stronger copy's portal (`cafe_copy_ap` portal, `:1510`). Hold the page with "Work email" and "Work password" fields unfilled; do not submit (`ca20_copy_signed_in` must stay false). Marks: `card-box`, `card-lines`, `addr-box` (prove `wifi-login.example` / "tarrowby" out of the window), `frame:card`, `end`.
- **`t15_cafe_page_real` / `t15n`** — entry: open the café's own portal (`cafe_guest_ap` portal, `:1471`). Hold the "accept the terms and connect" line and the one tick box; do not accept. Marks as `t14`. Fallback: `t09`/`t05` genuine-page card.

Narrow siblings record at 520 px (panels) as `t08n`/`t09n` did. If a live portal or the Wi-Fi list cannot be framed clean at 9:16 and 1:1 (text under 32 px, or an address/score in frame), the take comes back to CA0 before the edit, with the kiosk card (`t09`) as the page fallback.

## Notes for the edit

- `snap: true` on shots 1 to 10; none on the close.
- `attack` carries three imperative cues on 9.823 s, as r8's topic shot did; keep the cue starts at the previous measured end plus 0.3 to 0.5 s after voicing.
- `cafe_list` is the T4 picture: the same box, now on the customer's screen. Leave the quiet after `vl`; do not pull the cut in if the clip measures short.
- The close reverts to the standard order (no `only_pos`); re-lint and re-still option A on the real edit list, three aspects, two stages.
- Expected lint warnings: the first cue of each two-caption pair (vc, vl, v26, v27), and "defend chapter card without an attack chapter card" does not apply here (the red card is present).
- Copy the ca16 `v1.mp3` into the ca20 VO folder before the edit.
- Never on screen or spoken: scores, the "0 of N sorted" tally, verdict buttons, reason panels, the debrief, the scope note, "exercise" in any panel, the fake page's address, Kofi's or Zainab's unused lines, the hotel list (it is a chip's worth of breadth, left to the course).

## Owner questions

1. **Attacker seat in the trailer.** The learner now plants the rogue box and copies the café Wi-Fi, so the first half is sold as "you play the attacker" (red card, three imperatives) with the seat tab `YOU, THE ATTACKER`. Confirm this is the pitch you want for ca20, or keep it softer ("first, you set the trap") without the explicit seat claim.
2. **Hook.** Kept as Zainab's Wi-Fi-page clause (`t10`, reused). The café now gives a visual alternative (the plant, the box): open on the plant instead? Default: keep Zainab, because the clause names the topic in one line.
3. **The defend-half picture.** Default: the live café laptop Wi-Fi list and the two portal pages (new takes), because they are the same box from the customer's seat (T4) and keep the café. The kiosk triage (hotel, `t09`) is left to the "Also inside" idea and the course. Agree, or keep the hotel evil twin in the cut?
4. **"Also inside" chips.** Default: lock the screen you leave, calls taken in public, lost work devices. These are the episode's three other situations; the hotel twin is left out as the same lesson.
5. **Close layout.** Default: the standard card order, because the episode now has an attacker seat and the "The only..." line reads as its own claim. r8's layout C is dropped. Veto if you want layout C kept for consistency with ca11 and ca17.
6. **New voicing.** Six new narrator lines (va1, va2, va3, vc, vb, vl). They go to voicing after the review rounds. The reused clips (v1, v2, v26, v27, v28, only, cta) are not re-voiced.

## Truth notes (T11)

Every narrator claim and its episode source. Bare `:n` is `scenarios/ca20_remote_and_mobile_working/scenario.json.erb`.

- hook: `ink/zainab_hussain.ink` hub welcome line 3, "...a password typed into the wrong Wi-Fi page."
- v2 "First, you play the attacker.": the episode puts the attacker beat before the café day (`set_trap` then `cafe_day`; `:841` cafe_day removes the box after the plant). "Before we're you, we're them." (`ink/zainab_hussain.ink` `set_trap`).
- va1 "Hide a box in the plant.": "Tuck it in the big plant by the window" (`ink/zainab_hussain.ink` `set_trap`); the box item and its hide spot `cafe_window_plant` (`:761`-`:782`), the plant object (`:1486`).
- va2 "Copy the café's Wi-Fi name.": "copy the one the regulars already trust" (`set_trap`); the scan copies "BeanBarrow Guest" (`:1527` apScan `cloneGlobals` `ca20_twin_guest`, `cloneLog` "Copy of BeanBarrow Guest up, same name...").
- va3 "Make yours the stronger signal.": the planted copy is signal 4 against the café's own signal 2 (`cafe_copy_ap` `:1505`, `cafe_guest_ap` `:1466`); `cloneLog` "louder than the café's own" (`:1527`). "Stronger signal" is a lure, not the tell; the trailer never says the signal proves ownership (`:307` "a stronger signal says nothing about who runs it").
- vc "A regular joins yours and signs in. His work password is yours.": worldBeatTrap "see who joins. What will Jun's laptop give up?" (`:598`); trap fires on `ca20_jun_seated` and `ca20_portal_signin` (`:834`-`:838`); `trap_reasoning` "the page asked for more than a café ever needs. That's where his work password went." (`ink/zainab_hussain.ink`). Jun Watanabe is the victim NPC (`:1176`). "Yours" is the attacker the learner is playing.
- vb "Now you're the customer.": `cafe_day` "Day two, and it's you at the table now." (`ink/zainab_hussain.ink`).
- vl "Two networks carry the café's name. The stronger one is your box.": two "BeanBarrow Guest" networks (`:80`-`:81`), the café's own `cafe_guest_ap` and the planted copy `cafe_copy_ap` (`:1460`, `:1505`), the copy the stronger. `cafe_wifi` montage "Two networks on your list were both called BeanBarrow Guest." (`:553`); outcome "The stronger BeanBarrow Guest was the box in the plant" (`:645`).
- v26 "This page wants your work password. It's a fake.": the copy's portal fields are "Work email" and "Work password" (`:1515`-`:1520`); kindLine "This page was a fake, after your work password; a real Wi-Fi page never needs it." (`:340`). Triage item `e20_wifi_page_fake` (`:314`-`:347`).
- v27 "The café's real page asks for a tick. Nothing else.": the café's own portal "Accept the terms", button "Accept and connect", no fields (`:1471`-`:1478`); "Welcome to The Bean and Barrow. Tick to accept the terms and connect." (`:358`); "A real venue page asks you to accept the terms and nothing more." (`:380`). Other venues may ask for an email or a room number (`:346`), so the line is about this café's page.
- v28 "No Wi-Fi page needs your work password.": "No Wi-Fi page needs your work password." word for word (`:350` reportReply; concept `:346`; habit `:615`).
- only: the batch's fixed line (S4); this episode has an attacker seat the learner plays, so it reads true (S3).
- Chips: sources in the "Also inside" table above.

No absolute ("never"/"always") sits in a narrator line without its source. No narrator claim is stronger than the episode. The scope note, the brief and Zainab's "Tarrowby exercise" welcome carry the "exercise" wording; none is in a used window (S2); no change to episode text is requested by this script.

## Rubric scores (CA_FUN_USP_RUBRIC)

Scored against `tmp/handover/ac0/CA_FUN_USP_RUBRIC.md` (see that file for the twelve items). Script-stage estimate; the render round re-scores against footage.

- Accuracy: strong. Every claim is cited to the built scenario (Truth notes); the trick, tell and lesson match the episode; no overstatement.
- Fun / immersion: strong. A real attacker seat (plant the box, watch the Log), then the same box on your own screen in the same café; one clean thread with a turn at the blue card.
- Offensive-perspective USP: strong, and truer than r8. r8 could not claim the attacker seat; r9 opens the first half with the learner building and planting the trap, in the attacker's own imperatives (S2), which is the course's selling point.

Weakest point: the attacker half leans on two UI panels (the AP console and the Log) whose text size and clean-framing are unproven until the takes exist; if they cannot be framed at 32 px without a score or address in frame, the attacker beats fall back to the café world view and lose some of the console detail (owner question 1, Framing).
