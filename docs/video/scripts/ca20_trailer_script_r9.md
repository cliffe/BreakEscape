# ca20 trailer script, round 9 (Working away from the office)

Status: DRAFT, round 9, rev R5 applied (4 Dec 2026: review R5 delta `ca20_trailer_script_r9_review_R5_delta.md` (M1 fixed, m1 accepted); review R4 delta `ca20_trailer_script_r9_review_R4_delta.md`, after review R3 delta and R3 sell, `ca20_trailer_script_r9_review_R3_delta.md`, `ca20_trailer_script_r9_review_R3_sell.md`, after review R2 sell and R2 timing, `ca20_trailer_script_r9_review_R2_sell.md`, `ca20_trailer_script_r9_review_R2_timing.md`, after review R1 sell and R1 timing, `ca20_trailer_script_r9_review_R1_sell.md`, `ca20_trailer_script_r9_review_R1_timing.md`). First script written against the built café (main 75f59e165): the walkable BeanBarrow café, the rogue access point plant, the café laptop Wi-Fi panel, Kofi the barista and Jun the victim. It replaces `ca20_trailer_script_r8.md`, which was written against the pre-café kiosk game; r8 is kept for the record. No takes are recorded for this round, nothing is rendered. Narration is gated on the house reads; existing voiced clips are reused where the wording survives, and every new or changed line is marked "to voice". Review rounds run before any voicing. S3 (attacker seat): approved by BE0 4 Dec (S3 update 7743114f9).

## Owner notes and what changed since r8

The episode now has a real attacker seat. On main the player is the attacker first: Zainab hands you a pocket box that copies a Wi-Fi name, you hide it in the big plant by the café window, open its console, scan, copy "BeanBarrow Guest", the network the regulars already trust, and choose the page the copy shows (`ink/zainab_hussain.ink:96` `set_trap`; `scenario.json.erb:761`, `:1527` `apScan`, `:1547`-`:1564` `apPortal` templates). Then you watch a regular's laptop join it and sign in, and his work password lands in your box (`:598` worldBeatTrap, `:834`-`:838` trap_caught, `:1568` capture log, `ink/zainab_hussain.ink` `trap_reasoning`). So r9 flips the r8 premise:

- **S2/S3 now pass honestly.** r8 said "ca20 has no attacker seat" and kept every "you play the attacker" line out. r9 adds a red "First, you play the attacker" card and tells the first half in the attacker's own imperatives, because the learner builds and plants the trap. The S3 rule was updated for ca20 by BE0 on 4 Dec (S3 update 7743114f9), so the line is approved. A fallback line that avoids the phrase is kept in the reserves table in case the ruling is ever reversed.
- **The r8 layout C gate is closed on its own terms.** Its Major was "the fixed line claims an attacker seat this episode does not have". This episode now has one, so the "The only..." line reads as this episode's own claim and the close no longer needs `ca.only_pos: "top"`. The close reverts to the standard card order (owner question 5).
- **The attacker's decisive act is in the imperatives (R1 sell M2).** On the Clone tab the learner copies the network and chooses the portal page, "Accept page" (the default, a dud) or "Sign-in page" (`:1547`-`:1564`). Only the sign-in page catches anything; the accept page gets "Nothing worth having." (`:1569`). va3 is now that choice: "Ask for a work password."
- **Signal strength is not taught (R1 sell M3).** The episode says "a stronger signal says nothing about who runs it" (`:307`) and "On his screen there was nothing to tell them apart." (`ink/zainab_hussain.ink:117`). The cut no longer says "stronger" anywhere; the list line says the two networks cannot be told apart, and the page is the tell.
- **The defend half opens on the trick from the first half (T4), in the café.** r8 opened on a hotel list; r9 opens on your own laptop Wi-Fi list in the same café, showing two "BeanBarrow Guest" networks that look the same (`:80`-`:81`; `cafe_guest_ap` signal 2 `:1468`, `cafe_copy_ap` signal 4 `:1507`). The hotel evil twin and the kiosk triage are the scored "spot the fake" half; they carry the same lesson, so they stay off the one thread (T3).
- **v27 is re-voiced as v27b to match the live café page (R1 sell M4).** The café's own portal has no tick box: "Accept the terms to get online." and one "Accept and connect" button, no fields (`:1475`-`:1479`). The old clip said "asks for a tick", which is the kiosk card (`:358`).
- **The lesson now carries its act (R3 sell m1, owner question 7).** After v28 comes a new line, vh: "Close it. Use your phone's hotspot." (the episode's own act, `:350`, `:310`). It needs room: `page_real` ends on beat 83 and the lesson runs beats 83 to 95. The cut is 74.965 s.
- **`freezeAt` holds a whole shot, so the two held frames are their own shots (R3 delta M1, M2).** `hook` plus `hook_hold`, and `caught` plus `caught_hold`: 14 shots in all.
- **The café's other choices go to "Also inside" (S5):** the laptop left on the table, the call taken in public, the lost device. They are real episode content but not the featured thread.
- **Kofi Mensah has committed art** (`public/break_escape/assets/characters/kofi_mensah.png`, tracked, walk/talk/visemes, commit 4d4ad66d2). He is not a placeholder. He appears only as background colour in the café; no cast line of his is in the cut.

Music kept: PeaceFolk "Gently Decaying Again", track start 35.541 s, period 0.6549 s (as `tools/video/edits/ca20_trailer_r1.json`). No argument to change it. Window 35.541 to 110.506 s of a 191.640 s track (74.965 s; the fade-out is 2.5 s).

Length 74.965 s (95 beats plus a 12.749 s close), inside M10 (70 to 75 s) with 0.035 s to spare. Frame-rounded the cut is 2249 frames (74.967 s), one frame under 75 s, so the margin is real but one frame: build every shot duration as beats x 0.6549 (not rounded up) and set `music.length` equal to the shot total (the lint at `lint-edit.mjs:41` errors if they differ by more than 1/fps). It is 2.965 s over r9's first 72 s aim: the attack and caught shots gained beats so their lines hold at the gate (R1 timing B1, M1), and the lesson gained 7 beats for the act line vh (R3 sell m1). M17 re-timing after voicing may give some back; if the measured vh runs over its Max clip, swap to its reserve (M4), never trim. There is no more room: do not add beats.

## The thread, in one sentence (T3)

You plant a box in the café that copies the Wi-Fi name and shows a page that asks for a work password, then sit down as a customer and find two networks with that one name, nothing to say which is real, and behind one of them the page that wants your work password.

The episode's own image (T9): the café laptop Wi-Fi list with two "BeanBarrow Guest" networks that look the same; the page behind one of them asks for your work password.

## What this cut does

1. Opens on Zainab naming the topic: "a password typed into the wrong Wi-Fi page" (`t10`, reused).
2. Says "First, you play the attacker" (now true, approved), then tells it in three imperatives over the built café: hide the box in the plant, copy the café's own Wi-Fi name, ask for a work password (the page choice).
3. Shows what the attacker gets, from the box's own console: a regular joins the copy and signs in, and his work password is yours.
4. Turns the viewer into the customer in the same café: your laptop lists two "BeanBarrow Guest" networks and nothing says which is real; one page wants your work password; the café's own page asks for nothing.
5. States one lesson, in the episode's own words: "No Wi-Fi page needs your work password" (`:350`, reused clip v28), then its act: "Close it. Use your phone's hotspot." (`:350`, `:310`, new line vh).
6. Closes in two stages: the fixed "The only..." line, the name and the "Also inside:" chips; then the plate "Learn on Hacktivity.co.uk".

## Beat table

Period 0.6549 s; beat n is at n x 0.6549 s. Shots 1 to 13 have `snap: true`; the close has none (its end is off the grid). 14 shots.

| # | Beats | Time (s) | Dur (s) | Shot | On screen | Narrator | Game voice |
|---|---|---|---|---|---|---|---|
| 1 | 0–5 | 0.000–3.274 | 3.274 | hook | `t10_zainab_wifi` (REUSE), live part: Zainab in the chat view, the last clause of her third line; source in 26.233, out 29.600 (at least 29.507; stays before `hold_frame` 29.763). Cast line; burned caption and bar mask in all three aspects (m5, see Framing). Chip `TARROWBY LOGISTICS`, no seat tab | none | Zainab: "...a password typed into the wrong Wi-Fi page." |
| 2 | 5–6 | 3.274–3.929 | 0.655 | hook_hold | `t10_zainab_wifi`, held frame: `freezeAt` 29.763 (`hold_frame`), source in 29.763, out 30.500 (at least 30.418; the take is 31.436 s). Audio off (`audio.gain_db: -60`, no `dialogue`); own `lines[]` entry, start 0, end 0.655, same caption text, so the caption does not blink at the cut. Accepted (R5 m1): the `.srt` then shows Zainab's hook cue as two back-to-back cues; merge them in the srt step if the review page shows a blink. Same caption, mask and chip as `hook`, hard cut | none | none (the hook's voice has ended; the held frame is Zainab's still face and the bar) |
| 3 | 6–16 | 3.929–10.478 | 6.549 | open | `ca-open`: Working away from the office / Tarrowby Logistics | **v1** | none |
| 4 | 16–22 | 10.478–14.408 | 3.929 | red_card | Chapter card, attack colour: "First, you play the attacker" | **v2** (`onCard: "hide"`) | none |
| 5 | 22–29 | 14.408–18.992 | 4.584 | attack_room | **NEW `t11_attack_plant`** (room part): the café before open, the pocket box going into the big window plant. One fixed scale (zoom 1 world). Chip `THE FAKE WI-FI BOX`, seat tab `YOU, THE ATTACKER` | **va1** | none |
| 6 | 29–40 | 18.992–26.196 | 7.204 | attack_console | **NEW `t11_attack_plant`** (console part, + `t11n`): the box console's Clone tab, "BeanBarrow Guest" already chosen with the Accept page preview showing briefly (not must-read), then "Sign-in page" clicked and its preview showing (the wording line "Sign in with your work email and password to get online.", fields "Work email" and "Password"), Start. One fixed scale (zoom 2 / 1.125). Chip `THE FAKE WI-FI BOX`, seat tab `YOU, THE ATTACKER` | **va2**, **va3** (chained cues) | none |
| 7 | 40–48 | 26.196–31.435 | 5.239 | caught | **NEW `t12_attack_log`** (+ `t12n`), live part: the console's Log tab (clicked after Start), the row "Jun's laptop joined the copy; the sign-in page took his work email and password." lands with vc's second caption (the measured second-cue start, local about 3.97 to 4.49 s, never before 3.74 s). The first caption runs over the Log before the row lands: accepted, the row and Jun's headshot arrive with the second caption (R3 delta m1). Chip `WHAT THE BOX CAUGHT`, seat tab `YOU, THE ATTACKER` | **vc** (first part, caption 1 and the start of caption 2) | none |
| 8 | 48–52 | 31.435–34.055 | 2.620 | caught_hold | **`t12_attack_log`** (+ `t12n`), held frame: `freezeAt` about 1.0 to 1.4 s after the row appears (clean row, no chat, no score), source in = that second, out at least in + 2.620. Audio off. Hard cut from `caught`; same chip and seat tab | **vc** (the rest of caption 2) | none |
| 9 | 52–57 | 34.055–37.329 | 3.275 | blue_card | Chapter card, defend colour, tab `SPOT THE FAKE`: "Now you're the customer" | **vb** (`onCard: "hide"`) | none |
| 10 | 57–68 | 37.329–44.533 | 7.204 | cafe_list | **NEW `t13_cafe_wifi`** (+ `t13n`): your café laptop Wi-Fi list, two "BeanBarrow Guest" rows (the copy first, then the café's own, then the work phone hotspot row last, take-script finding), nothing clicked or selected. Chip `YOUR WI-FI LIST`, tab `SPOT THE FAKE` | **vl** (two captions) | none |
| 11 | 68–76 | 44.533–49.772 | 5.239 | page_fake | **NEW `t14_cafe_page_fake`** (+ `t14n`): the copy's sign-in page, the wording line "Sign in with your work email and password to get online." and the fields "Work email" and "Password". Chip `THE PAGE IT OPENS`, tab `SPOT THE FAKE` | **v26** (two captions) | none |
| 12 | 76–83 | 49.772–54.357 | 4.584 | page_real | **NEW `t15_cafe_page_real`** (+ `t15n`): the café's own page, "Accept the terms to get online.", one "Accept and connect" button, no fields. Chip `THE CAFÉ'S OWN PAGE`, tab `SPOT THE FAKE` | **v27b** (re-voiced, one caption) | none |
| 13 | 83–95 | 54.357–62.216 | 7.859 | lesson | Plain `ca` card, defend tint, tab `SPOT THE FAKE`: "No Wi-Fi page needs" / "your work password" | **v28**, the lesson, then **vh**, the act (chained cues) | none |
| 14 | 95–end | 62.216–74.965 | 12.749 | close | `ca-close`, two stages. Stage 1: the mark, the "The only..." line, the name, "Also inside:" and three chips. Stage 2: the mark, the name and the plate "Learn on Hacktivity.co.uk" | **only** from 64.071, **cta** from 71.030 | none |

Total 74.965 s: 95 beats (62.216 s) plus a 12.749 s close (build rule: shot durations are beats x 0.6549, `music.length` equals the shot total, margin one frame under 75 s). Hook (two shots) 3.929 s. First half (red card to caught_hold, beats 16 to 52) 23.576 s, the attacker seat. Second half (blue card to lesson, beats 52 to 95) 28.161 s. No shot over 4 s is without a narrator or cast line (S1): the close has a voice from 1.86 s in; `caught_hold` (2.620 s) carries the end of vc.

How each shot serves the thread: the hook names the topic; the red card, `attack_room` and `attack_console` are the trap being built, ending on the page choice; `caught` and `caught_hold` are what it gets; the blue card turns the viewer into the customer; `cafe_list` is the same copy on your own screen (T4), with nothing to say which is real; `page_fake` and `page_real` are the tell (what the page asks for); the lesson says the rule and then the act (vh).

T4, side by side: the first-half trick is the copy of "BeanBarrow Guest" you plant in the window plant, set to show the sign-in page (`cafe_copy_ap`, ssid "BeanBarrow Guest", `:1505`; Sign-in page template `:1556`-`:1563`). The defend-half item is the same copy on your own Wi-Fi list (`:80`-`:81`, the two networks) and its sign-in page (`page_fake`, fields email and password, `:1514`-`:1516`). Same name, same box, same page, now from the customer's seat.

## VO table

Voice: Sulafat, ca15 style. Reused clips are measured (`ffprobe`); new lines carry the house estimate only and are re-timed after voicing (M17). Reads (M3): rate = words x 0.57 s; stops = words x 0.495 s + 0.3 s per internal stop; the longer governs the estimate, the measured clip governs once voiced. Each line starts 0.2 s after its cut (`only` 1.855 s into the close, `cta` 8.814 s into it, as r9 first set them). For vh the tail rule is stricter: at least 0.8 s before the cut (R3 sell, owner question 7), and the gate is 0.3 s air + read + 0.3 s air on the longer read. In-shot cues chain: the next cue starts 0.3 s after the previous line's end. "Hacktivity.co.uk" is one word. End = start plus the governing read (or the measured clip); Tail = cut (or next cue) minus End; Max clip = cut minus start minus 0.3 s (for a chained pair, what each line may run if the other holds its estimate).

| id | Text | Words | Stops | Rate (s) | Stops (s) | Measured (s) | Shot, start (s) | End (s) | Cut/next (s) | Tail/gap (s) | Max clip (s) | State |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| v1 | Hacktivity Cyber Aware: Security awareness training you can play. | 9 | 1 | 5.13 | 4.76 | 5.112 | open, 4.129 | 9.241 | 10.478 | 1.237 | 6.049 | REUSE `~/video-takes-local/ca16/vo/Sulafat_v2/trim/v1.mp3` |
| v2 | First, you play the attacker. | 5 | 1 | 2.85 | 2.78 | 2.400 | red_card, 10.678 | 13.078 | 14.408 | 1.330 | 3.430 | REUSE `~/video-takes-local/ca13/vo/Sulafat_v2/trim/v2.mp3`; `onCard: "hide"`; approved by BE0 4 Dec (S3 update 7743114f9) |
| va1 | Hide a box in the plant. | 6 | 0 | 3.42 | 2.97 | not yet | attack_room, 14.608 | 18.028 | 18.992 | 0.964 | 4.084 | to voice |
| va2 | Copy the café's Wi-Fi name. | 5 | 0 | 2.85 | 2.48 | not yet | attack_console, 19.192 | 22.042 | va3 22.342 | 0.300 (gap) | 3.554 | to voice |
| va3 | Ask for a work password. | 5 | 0 | 2.85 | 2.48 | not yet | attack_console, 22.342 | 25.192 | 26.196 | 1.004 | 3.554 | to voice; va2 and va3 together at most 6.404 s |
| vc | A regular joins it and signs in. His work password is yours. | 12 | 1 | 6.84 | 6.24 | not yet | caught, 26.396 | 33.236 | 34.055 | 0.819 | 7.359 | to voice; two captions (split at the stop) |
| vb | Now you're the customer. | 4 | 0 | 2.28 | 1.98 | not yet | blue_card, 34.255 | 36.535 | 37.329 | 0.794 | 2.774 | to voice; `onCard: "hide"` |
| vl | Two networks carry the café's name. Nothing says which is real. | 11 | 1 | 6.27 | 5.75 | not yet | cafe_list, 37.529 | 43.799 | 44.533 | 0.734 | 6.704 | to voice; two captions |
| v26 | This page wants your work password. It's a fake. | 9 | 1 | 5.13 | 4.76 | 4.008 | page_fake, 44.733 | 48.741 | 49.772 | 1.031 | 4.739 | REUSE `~/video-takes-local/ca20/vo/Sulafat_v2/trim/v26.mp3` |
| v27b | The café's own page asks for nothing. | 7 | 0 | 3.99 | 3.47 | not yet | page_real, 49.972 | 53.962 | 54.357 | 0.395 | 4.085 | to voice (re-voice; file the new clip as `v27b.mp3`, the old `v27.mp3` 4.272 s "asks for a tick" no longer matches the filmed page); tail 0.395 s clears the 0.3 s air by 0.095 s, so a measured clip over 4.085 s swaps to the reserve. Accepted: it passes M3 at the estimate and has the thinnest tail; the 0.8 s tail of M17 is checked after the voicing listen, and the reserve "The real page asks for nothing." (3.42 s, buys 0.57 s) is the fallback |
| v28 | No Wi-Fi page needs your work password. | 7 | 0 | 3.99 | 3.47 | 2.976 | lesson, 54.557 | 57.533 | vh 57.833 | 0.300 (gap) | 6.859 (the pair, vh 0.8 s tail) | REUSE `~/video-takes-local/ca20/vo/Sulafat_v2/trim/v28.mp3`; `onCard: "hide"` |
| vh | Close it. Use your phone's hotspot. | 6 | 1 | 3.42 | 3.27 | not yet | lesson, 57.833 | 61.253 | 62.216 | 0.963 | 3.583 (0.8 s tail) | to voice (new id; no `vh.mp3` exists under `~/video-takes-local/ca20/vo/`); burned caption, not `onCard: "hide"`. Accepted: "Close it" has no spoken antecedent after `page_real`, but the card text "No Wi-Fi page needs your work password" sits above the caption throughout and names the page that is closed; if the voicing listen trips on it, swap to the second reserve "Use your phone's hotspot." (4 words, 2.28 s, no "it") |
| only | The only security awareness training where you play the attacker first. | 11 | 0 | 6.27 | 5.45 | 4.752 | close, 64.071 | 68.823 | split 70.074 | 1.251 | 5.703 | REUSE `~/video-takes-local/ca_batch/vo/Sulafat_v2/trim/only.mp3`; `onCard: "hide"` |
| cta | Learn on Hacktivity.co.uk. | 3 | 0 | 1.71 | 1.49 | 3.048 | close, 71.030 | 74.078 | 74.965 | 0.887 | 3.635 | REUSE `~/video-takes-local/ca_batch/vo/Sulafat_v2/trim/cta.mp3`; `onCard: "hide"` |

Every row passes its own gate at the estimate: each line ends at least 0.3 s before its cut or the next cue (vh at least 0.8 s), and every Max clip is at or above its governing read. The tightest are va2 to va3 and v28 to vh (0.300 s gaps, by construction of the chains), v27b (0.395 s tail) and vl (0.734 s tail). The lesson shot is 12 beats because vh needs 0.2 + 2.976 + 0.3 + 3.42 + 0.8 = 7.696 s, and 11 beats is 7.204 s. vc spans the cut between `caught` and `caught_hold` (cues are timeline-global; its two captions carry across unchanged).

New lines to voice: va1, va2, va3, vc, vb, vl, vh, and v27b (re-voice): eight in all. Each is re-timed against its measured clip after voicing (M17): if a measured clip runs over its Max clip it is swapped for its reserve (M4), never trimmed. In `attack_console`, va3's start moves to va2's measured end plus 0.3 s, caption dwell to match. In `lesson`, vh's start moves to v28's measured end (2.976 s, already measured) plus 0.3 s; vh is the only line with a stricter tail (0.8 s). The two-caption lines (vc, vl, v26; v27b and vh each one cue, vh with two sentences in one caption) enter as two `vo[]` cues, the second from the measured stop between the sentences; the lint warns on the first cue of each pair, which is expected.

**Batch clips (M16).** `only` 4.752 s and `cta` 3.048 s, the shared batch clips, cited by path above; spares `only_b` 4.896 s and `cta_c` 2.880 s. Ceilings: `only` 5.70 s (64.071 to 0.3 s before the split at beat 107, 70.074 s); `cta` 3.64 s (71.030 to 0.3 s before the 74.965 s end). Both measured clips and both spares are inside; the measured `cta` leaves 0.887 s, which meets M17's 0.8 s. `cta.mp3`'s brand word still awaits a listen by the owner (M16). Never copy a clip over an existing ca20 id: `~/video-takes-local/ca20/vo/Sulafat_v2/trim/v1.mp3` (4.704 s, the old wording) and `v2.mp3` (2.616 s, "First, make the everyday calls.") belong to older edits (`tools/video/edits/ca20_trailer_r1.json`, `ca20_trailer_r1_narrow.json`). The edit list cites the absolute source paths in the VO table (`~/video-takes-local/ca16/vo/Sulafat_v2/trim/v1.mp3`, `~/video-takes-local/ca13/vo/Sulafat_v2/trim/v2.mp3`). If a copy into the ca20 folder is wanted, give it a new name: `v1r9.mp3`, `v2r9.mp3`.

### Reserve lines (M4)

Each reserve is shorter than its primary, so a swap always buys time.

| id | Reserve wording | Words | Stops | Gov read (s) | Caption (counts) |
|---|---|---|---|---|---|
| va1 | Plant the box. | 3 | 0 | 1.71 | "Plant the box." (14) |
| va2 | Copy the Wi-Fi name. | 4 | 0 | 2.28 | "Copy the Wi-Fi name." (20) |
| va3 | Ask for a password. | 4 | 0 | 2.28 | "Ask for a password." (19) |
| vc | He joins and signs in. His password is yours. | 9 | 1 | 5.13 | "He joins and signs in." (22) then "His password is yours." (22) |
| vb | Your turn now. | 3 | 0 | 1.71 | "Your turn now." (14) |
| vl | Two networks, one name. Nothing says which is real. | 9 | 2 | 5.13 | "Two networks, one name." (23) then "Nothing says which is real." (27) |
| v27b | The real page asks for nothing. | 6 | 0 | 3.42 | "The real page\nasks for nothing." (13, 17) |
| vh | Use your phone's hotspot. | 4 | 0 | 2.28 | "Use your phone's\nhotspot." (16, 8) |

Second reserve for vh: "Close it." (2 words, 1.14 s). Fallback note for vc (R3 sell m3), to use only if the voicing listen trips on the spoken-antecedent of "it": "A regular joins and signs in. His work password is yours." (11 words, shorter than the primary; the Log row on screen names the copy; keep "signs in" because it is the step that gives up the password, T11). The reserve above already drops "it".

Fallback only, not in the cut: if the S3 approval for ca20 were ever withdrawn, v2 becomes "First, you set the trap." (5 words, 1 stop, 2.85 s; card and caption "First, you set the trap" (23)), the seat tab on shots 4 to 6 becomes `YOU SET THE TRAP` (16), and the close takes layout C again. The approved line stays in the cut.

`v26`, `v28`, `only`, `cta` are voiced; their reserves are the r8 reserves if ever re-voiced.

**The close: split and stage 1 quiet.** Close starts 62.216 s (beat 95); `stages.split` 7.859 s puts the split on beat 107 (70.074 s), the same offset as before because the lesson is also 12 beats. `only` runs 64.071 to 68.823 (1.251 s clear of the split); `cta` runs 71.030 to 74.078 (0.887 s to the end). Stage 1 holds 24 words besides the name for a muted viewer across 5.86 s (64.216 to 70.074). If the split is reopened: beat 106 (69.419) gives stage 1 only 5.20 s, too little; beat 107 (chosen) 5.86 s; beat 108 (70.729) pushes the end to 75.62 s, over M10, so it is out.

## Burned captions

Each caption line is at most 28 characters (counted; the longest are still 28); breaks fall between phrases. Narrator captions are one step smaller than the current CA size, set on the first render (M5). The hook is a cast line (M11, M12). The game bar is complete (the whole third line, frame grab at 26.30 s) but it shows four topics while only the last clause is heard, so the bar would out-read the voice, and its text is about 26 px tall at 1920 wide, under the 32 px of M18. Both are the M11/M12 exception: all three aspects keep a burned caption and the bar mask (m5).

- hook: cast line. Burned caption and `.srt`: "A password typed into\nthe wrong Wi-Fi page." (21, 21), with the bar mask (y 890..1080) in all three aspects.
- v1: "Hacktivity Cyber Aware:\nSecurity awareness training\nyou can play." (23, 27, 13). A three-line caption: the accepted exception shared by every episode, because W4 fixes the wording and it cannot fit two lines of 28. `open` sets `"voPos": {"1:1": "top"}` (r8, kept): the three-line plate at the foot touches the tab otherwise.
- v2: `onCard: "hide"`; the red card shows the same words. `.srt` cue "First, you play\nthe attacker." (15, 13)
- va1: "Hide a box in the plant." (24)
- va2: "Copy the café's\nWi-Fi name." (15, 11)
- va3: "Ask for a work password." (26)
- vc: "A regular joins it\nand signs in." (18, 13), then "His work password\nis yours." (17, 9) from the stop
- vb: `onCard: "hide"`; the blue card shows the same words. `.srt` cue "Now you're the customer." (24)
- vl: "Two networks carry\nthe café's name." (18, 16), then "Nothing says which is real." (27)
- v26: "This page wants\nyour work password." (15, 19), then "It's a fake." (12)
- v27b: "The café's own page\nasks for nothing." (19, 17), one caption
- v28: `onCard: "hide"`; the card shows the same words. `.srt` cue "No Wi-Fi page needs\nyour work password." (19, 19)
- vh: burned caption (the card does not print these words): "Close it. Use your\nphone's hotspot." (18, 16). Check on the first render that the caption clears the two-line card text in all three aspects.
- only: `onCard: "hide"`; the card prints `ca.only` for the whole of stage 1. `.srt` cue "The only security awareness\ntraining where you play\nthe attacker first." (27, 23, 19)
- cta: `onCard: "hide"`; the plate prints "Learn on Hacktivity.co.uk" (25). `.srt` cue "Learn on Hacktivity.co.uk." (26)

## Cards and chips

| Shot | Style | Text (characters) |
|---|---|---|
| open | `ca-open` | Working away from the office (28) / Tarrowby Logistics (18), stripe `#6b4c9a` |
| red_card | `ca` chapter, `"chapter": "attack"` | Title "First, you play the attacker" (28). No body. v2 is `onCard: "hide"` |
| blue_card | `ca` chapter, `"chapter": "defend"` | Title "Now you're the customer" (23). The only defend chapter card. vb is `onCard: "hide"` |
| lesson | plain `ca` card, `"seat": "defend"` | `text: ["No Wi-Fi page needs", "your work password"]` (19, 18) |
| close | `ca-close`, staged | See below |

Seat labels: the hook (both shots) alone is `"seat": "full"` (chip, no tab). `attack_room`, `attack_console`, `caught` and `caught_hold` take the left label `YOU, THE ATTACKER` (17). `blue_card`, `cafe_list`, `page_fake`, `page_real` and `lesson` take the right label `SPOT THE FAKE` (13). Corner chips (each plain English, none an in-game panel name): hook and hook_hold `TARROWBY LOGISTICS` (18); attack_room and attack_console `THE FAKE WI-FI BOX` (18), so a muted viewer knows what the box is for before va2; caught and caught_hold `WHAT THE BOX CAUGHT` (19); cafe_list `YOUR WI-FI LIST` (15); page_fake `THE PAGE IT OPENS` (17); page_real `THE CAFÉ'S OWN PAGE` (19).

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

No `ca.only_pos` and no `ca.tagline`. r8 needed layout C (`only_pos: "top"`) because the episode had no attacker seat and the fixed line could not read as this episode's claim. This episode has an attacker seat (the learner plants the rogue AP and chooses its page; S3 approved by BE0 4 Dec, 7743114f9), so the standard card order (mark, name, line, chips) now reads true and layout C is dropped. Option A was probed clean in all three aspects in r8 (`tmp/handover/ca0/ca20_close_probe/option_a/`); re-lint and re-still on the real edit list. Stage 1 on by 1.0 s into the close (63.216 s), `only` from 64.071. Stage 2 from the split (70.074 s), `cta` from 71.030.

**"Also inside:" chips (S5).** Text only, never spoken, never burned into a take:

| Chip | In the episode |
|---|---|
| Lock the screen you leave | the laptop left on the café table (`:535` situation, `ca20_laptop_pick` `:846`-`:847`; concept `:628`), and the consequence "anyone at the next table could read your inbox" (`:669`) |
| Calls taken in public | Lorna rings during the café day for the alarm code and room list (`cafe_call`, `:516`-`:517`, `ink/lorna_easton.ink`), overheard if taken in the café (`ca20_call_overheard`, declared `:121`, mapped `:1348`, `:1403`) |
| Lost work devices | the missing tablet (`lost_tablet`, `:570`-`:571`, consequence `:660`-`:661`) and the two lost-device triage items, `e20_lost_device_genuine` (`:386`) and `e20_lost_device_fake` (`:414`), lure notes `:458`-`:461` |

None repeats the featured lesson, and no `vo[]` line refers to the chips. The hotel evil twin is left out: it is the same lesson as the café twin, which the trailer already shows.

## Framing per aspect

Whole-number scales only (M1): 16:9 and 1:1 use 1, 2 or 3; 9:16 uses 0.5625, 1.125 or 1.6875. No push-ins, no `zoomTo`, no zoom step inside a shot: each shot has one fixed scale per aspect (R1 timing M2), and the room-to-console change is a cut on beat 29, and the live-to-held changes (beats 5 and 48) are hard cuts on a fixed scale. Game panel text is 16 px in the takes, so zoom 2 (16:9, 1:1) and 1.125 (9:16) print it at 32 px (M18); world-view café shots carry no must-read small text. Must-read panel content sits above the narrator caption's footprint (M18), or that shot sets `voPos` top.

Source rectangles (M14, from `timeline.js` `visibleRect`, source 1920 x 1080). Every centre taken from a mark is clamped to these ranges before it goes in the edit list:

| Aspect, scale | Source window (px) | cx range | cy range |
|---|---|---|---|
| 16:9 zoom 1 | 1920 x 1080 | 0.5 | 0.5 |
| 16:9 zoom 2 | 960 x 540 | 0.25 to 0.75 | 0.25 to 0.75 |
| 1:1 zoom 1 | 1080 x 1080 | 0.28125 to 0.71875 | 0.5 |
| 1:1 zoom 2 | 540 x 540 | 0.140625 to 0.859375 | 0.25 to 0.75 |
| 9:16 0.5625 | 1080 x 1080 (full height, letterboxed) | 0.28125 to 0.71875 | 0.5 |
| 9:16 1.125 | 540 x 960 | 0.140625 to 0.859375 | 0.4444 to 0.5556 |

| Shot | 16:9 | 9:16 | 1:1 | Notes |
|---|---|---|---|---|
| hook, hook_hold | `t10`: zoom 1, cx 0.5, cy 0.5; x 0..1920, y 0..1080 | `t10`: zoom 1.125, cx 0.695833, cy 0.514815; x 1066..1606, y 76..1036 (carried from r8/CA0 28 Nov; cy inside 0.4444..0.5556) | `t10`: zoom 1, cx 0.680208, cy 0.5; x 766..1846, y 0..1080 | REUSE. The game bar shows the whole third line (four topics) while only the last clause is heard, so all three aspects keep the burned caption and the y 890..1080 mask (m5, M11/M12). 16:9 zoom 1 also shows about 20 px of letterbox band top and bottom and the dialogue close "x" at about (1890, 30): accepted as cosmetic, carried from r8 |
| attack_room | `t11` room part: zoom 1; x 0..1920, y 0..1080 | `t11` room part: zoom 0.5625; x = cx(`plant-box`) x 1920 ± 540, cx clamped to 0.28125..0.71875; y 0..1080 | `t11` room part: zoom 1; x = cx(`plant-box`) x 1920 ± 540, same clamp; y 0..1080 | World shot: hide bubbles and the HUD. The plant and the box must both sit inside the 1080 px window; the "exercise"/"Break Escape" frame check applies (W2, S2) |
| attack_console | `t11` console part: zoom 2; centre from `console-box`, clamped 0.25..0.75 both axes; at the default centre x 480..1440, y 270..810 | `t11n`: zoom 1.125; centre from `console-box`, clamped (cy 0.4444..0.5556); at the default centre x 690..1230, y 60..1020 | `t11n`: zoom 2; centre from `console-box`, clamped; at the default centre x 690..1230, y 270..810 | The Clone tab: the "BeanBarrow Guest" row (the Accept preview is held briefly and is not must-read; its template is the café's own page word for word, `:1548`-`:1554`), the "Portal page" choice switching from "Accept page" to "Sign-in page", and the preview's wording line "Sign in with your work email and password to get online." must read at 32 px (must-read; the `page-pick` mark proves it is inside each aspect's window). The preview's address bar is kept out of the window (one rule, see page_fake). The clone status line ("...louder than the café's own...") appears only after Start, so at most the last moment of the shot shows it: accepted from the attacker's seat, never narrated. If the panel is wider than the window, an M15 inset of the preview at an integer scale, labelled by the chip |
| caught, caught_hold | `t12`: zoom 2; centre from `log-box`, clamped; default x 480..1440, y 270..810 | `t12n`: zoom 1.125; centre from `log-box`, clamped; default x 690..1230, y 60..1020 | `t12n`: zoom 2; centre from `log-box`, clamped; default x 690..1230, y 270..810 | The Log row that says Jun's laptop joined and the sign-in page took his work email and password; centre on that row with Jun's headshot (`log-row`). The clone status line ("...louder than the café's own...") sits above the row in the Log: keep it above the window where the clamp allows; if it cannot be cropped it shows in the first part of the shot only (accepted from the attacker's seat, never narrated). If the room shows round the console in 16:9, keep Jun's table in the window so "a regular" has a face (F4). Keep any score, tally, debrief, HUD or objective toast out of the window. Both shots take the same centre, so the cut to the held frame does not move the view |
| cafe_list | `t13`: zoom 2; centre from `list-box`, clamped; default x 480..1440, y 270..810 | `t13n`: zoom 1.125; centre from `list-box`, clamped; default x 690..1230, y 60..1020 | `t13n`: zoom 2; centre from `list-box`, clamped; default x 690..1230, y 270..810 | The two "BeanBarrow Guest" rows must read at 32 px. The list has no selected state (a click joins at once), so it is held untouched, nothing clicked. Three rows, in the real order (take-script finding, `t13_cafe_wifi.mjs`): the copy ("Strong signal", top, the row a reasonable person picks, S6), then the café's own ("Fair signal"), then the work phone hotspot ("Good signal", in frame, not narrated), which the laptop appends last after the two access points sort by signal. Every row reads "Open (no password)" except the hotspot. The signal words are in frame and never spoken; vl names no signal. No connect confirmation, no score in frame |
| page_fake | `t14`: zoom 2; centre from `card-box`, clamped; default x 480..1440, y 270..810; the address bar out of the window | `t14n`: zoom 1.125; centre from `card-box`, clamped; default x 690..1230, y 60..1020 | `t14n`: zoom 2; centre from `card-box`, clamped; default x 690..1230, y 270..810 | Must-read at 32 px: the wording line "Sign in with your work email and password to get online." and the fields "Work email" and "Password" (the game draws no "Work password" label, `:1516`); `card-lines` proves the wording line is inside each aspect's window. One address rule for this shot and `attack_console`: the page address (`wifi-login.example`, `:1512`) is out of every window, including the Clone-tab preview's address bar, because the lesson is what the page asks for and an address is a second tell the trailer does not teach (T2); the real page's bar also reads "Not secure" (`:1477`), so neither bar is a fair tell. Take findings (`t14`/`t15`, `_cafe.mjs`): the wide edit must use the `window-16x9` mark's centre (about y 672 for t14, y 749 for t15), which crops the "Not secure" bar and the address, drawn 78 px below the card top; in 9:16 the whole card shows, so the take script makes the address text transparent (mark `addr-hidden`) and "Not secure" stays visible. The game prefixes the wording line with "BeanBarrow Guest Wi-Fi. ", so the must-read line is its tail |
| page_real | `t15`: as page_fake | `t15n`: as page_fake | `t15n`: as page_fake | Readable: "Accept the terms to get online." and the one "Accept and connect" button. Fallback: the kiosk genuine-page card from `t09`/`t05` if the live portal cannot be framed clean (v27b still fits as to personal details: the kiosk card asks only for acceptance, `:358`) |

Carried measurement list (confirm at take/edit): each centre from its mark and its clamped rectangle in all three aspects; console, Log, list and portal text sizes against each window; the page address and "tarrowby"/"exercise" strings out of every used window; whether the console or portal can be left open without a score, verdict or debrief in frame.

## Takes

For every window, `frame:` marks and frame grabs are the source of truth. New takes are recorded hidden (no desktop window), HUD hidden, frame-checked for "Break Escape" (W2) and for "exercise" in any panel (S2). Seeds and helpers follow `tools/video/takes/ca20/_ca20.mjs`.

### Existing, reused

| Take | Shot | Entry state | In, out, hold | Why it still matches |
|---|---|---|---|---|
| `t10_zainab_wifi` | hook, hook_hold | fresh game, talk to Zainab, hold to line 3's last clause (recorded 28 Nov, `~/video-takes-local/ca20/takes/t10_zainab_wifi.trimmed.mkv`, 31.436 s; marks in `t10_zainab_wifi.trimmed.markers.json`: `window_in` 26.243, `l3_audio_end` 29.292, `hold_frame` 29.763, `frame:window-out` 30.078) | Two shots, because `freezeAt` holds a whole shot (`Gameplay.tsx:25-37`, `timeline.js:101-110`) and the lint needs a source span at least as long as the shot (`lint-edit.mjs:297`). `hook`: live, beats 0 to 5, 3.274 s, in 26.233, out 29.600 (needs at least 29.507, ends before `hold_frame` 29.763), audio on; the shot ends before the take audio's silent tail (voice ends 29.292), so no fade is needed. `hook_hold`: beat 5 to 6, 0.655 s, `freezeAt` 29.763, source in 29.763, out 30.500 (needs at least 30.418, inside the 31.436 s take), audio off (`audio.gain_db: -60`, no `dialogue`; `lines[0]` start 0, end 0.655, same caption text) so line 4 ("I'll walk you through...", voice from 29.83 s) is never heard; the frozen frame shows the line 3 bar, never the 30.078 swap to line 4's subtitle. Total 3.929 s. Confirm on the first render the 0.256 s step between the last live frame and the held frame (the bar and Zainab's still face) | Zainab's hook line is unchanged (`ink/zainab_hussain.ink` hub welcome, line 3). The take, marks and 9:16 centre carry from r8; the bar shows the full line 3 (frame grab at 26.30 s), hence the mask in all aspects |

Reused VO clips: v1 (ca16 folder), v2 (ca13 folder), v26, v28 (ca20 folder), `only`, `cta` (ca_batch). All measured. v27 is re-voiced as v27b.

Possible reuse as a fallback: `t09_wifi_defend` / `t09n` (the kiosk triage cards, hotel and pages) and `t05_inbox_list` (genuine page) are the pre-café kiosk pictures. The café is truer for the defend half, so `cafe_list`, `page_fake` and `page_real` are new live-café takes; `t09`/`t05` stand only as a page fallback if the live portal cannot be framed clean (page_real note).

Not reused (the game changed under them): `t08`/`t08n` (kiosk choice cards; the café choices are now made live in the room), `t03`/`t03n` (choice reveal), `t01_zainab_hook`, `t02`, `t06`, `t07`.

### New takes (required)

Five wide recordings (t11 to t15) plus five narrow siblings (`t11n` console part, `t12n`, `t13n`, `t14n`, `t15n`), ten files. Narrow siblings record at 520 px panel width for 9:16 and 1:1, as `t08n`/`t09n` did.

- **`t11_attack_plant` / `t11n`**: entry: fresh game, talk to Zainab (`set_trap`), take the box, enter the café (`room_entered:cafe`), hide the box in `cafe_window_plant`, open the planted AP console (`ca20_planted_ap`), scan (`apScan`), then on the Clone tab, which opens with "BeanBarrow Guest" and "Accept page" already chosen (`rogue-ap-model.js` `initialSelection`), hold the Accept preview briefly (short, not must-read), click "Sign-in page" (the preview swaps: wording line "Sign in with your work email and password to get online.", fields "Work email" and "Password") and Start. Start applies the row's `cloneGlobals` (`ca20_twin_guest`) and then the template's `setGlobals` (`ca20_portal_signin` true, `:1556`); without the Sign-in page pick the trap goes to the dud (`:836`, `:838`) and `t12` records "Nothing worth having." Marks: `plant-box`, `box-hidden`, `console-open`, `scan-shown`, `row-shown` (the pre-chosen row in frame, no click), `page-pick` (the Sign-in click), `clone-start`, `console-box`, `frame:room`, `frame:console`, `end`. `t11n` records from `console-open`. Cue map (local to `attack_console`, which starts at 18.992 s): `row-shown` at 0.3 to 1.0 s (va2 starts at 0.2 s), `page-pick` at 3.4 to 4.2 s (va3 starts at 3.35 s), `clone-start` by 6.4 s; for `attack_room` (4.584 s; va1 runs local 0.2 to 3.62 s) `box-hidden` at 1.5 to 3.0 s, so the box is in the plant before the voice finishes saying so, and `console-open` in the last 0.8 s only. Keep out of frame: the preview's address bar, the scope note, "exercise", the other scan rows' refusals ("Not who we're after.", `:1542`), and the HUD.
- **`t12_attack_log` / `t12n`**: entry: continue from `t11` (copy started with the Sign-in page). Start does not switch tabs and the Log redraws only while its tab shows (`rogue-ap-minigame.js:141`, `:351`-`:368`), so after Start click the Log tab (mark `log-tab`) before Jun's capture fires; `log-tab` falls at least 0.3 s before the live shot's in-point (otherwise the live part opens on the Clone tab: lengthen the lead-in). The row lands 6 s after both `ca20_jun_seated` and `ca20_portal_signin` are set (`:834`-`:835`, `delayMs` 6000), and Jun sets `ca20_jun_seated` on arriving at his seat after walking in from the porch (`:1189`-`:1205`), so the row lands at Jun's arrival + 6 s, not Start + 6 s: take the in-point from the `log-row` mark. Jun's walk-in starts on `ca20_twin_guest` (`:1189`-`:1206`); the capture mapping has `fireDuringMinigame` (`:834`, 6 s delay), so the Log row "Jun's laptop joined the copy; the sign-in page took his work email and password." (`:1568`) appears with the console open. The `trap_reasoning` chat follows 2 s later (`:840`), so a clean live view of the row lasts about 2 s. **Two shots, because `freezeAt` freezes the whole shot (R3 delta M1):**
  - `caught` (live), beats 40 to 48, 26.196 to 31.435 s (5.239 s): source in = `row_time` minus the row's local landing time, `out` at least in + 5.239. The row lands at the measured start of vc's second caption (local about 3.97 to 4.49 s after voicing, M17), and never before local 3.74 s, so that the live part ends at least 0.5 s before the chat (row + 2 s). Until then the first caption runs over a Log with only the clone status line: accepted; the row and Jun's headshot arrive with the second caption. Plan with row at local 4.0 s; re-derive in and the hold when vc is measured.
  - `caught_hold`, beats 48 to 52, 31.435 to 34.055 s (2.620 s): `freezeAt` = the take second 1.0 to 1.4 s after the row appears (clean row, no chat overlay, no score, tally or debrief), source in = that same second, out at least in + 2.620 (inside the take; the chat is never shown because the frame is held). Audio off (`audio.gain_db: -60`, no `dialogue`; no `lines[]`, because vc is a narrator `vo` cue captioned by CaVo and a `lines[]` entry would duplicate the caption and the `.srt` cue), so the take audio from `in` cannot carry the chat's voice. Hard cut from `caught`, no glitch or dissolve join; same chip, same seat tab, same centre.
  Marks: `log-tab`, `log-row`, `log-box`, `chat-open`, `frame:log`, `freeze` (the chosen held second), `end`. The `end` mark falls at least 4.2 s after `log-row`, so the take covers `caught_hold`'s out (the chat opens at row + 2 s and may show in the take; the held frame never does). Keep out: score, tally, the debrief, the HUD, the objective toast and the Start button's capture status.
- **`t13_cafe_wifi` / `t13n_cafe_wifi`**: entry: café day (`ca20_cafe_open`), open the laptop on the window table (`player_laptop`, `player_laptop_panel_opened`), hold the Wi-Fi list untouched: three rows in the real order (the copy `cafe_copy_ap`, signal 4, "Strong"; `cafe_guest_ap`, signal 2, "Fair"; then the work phone hotspot, "Good", appended last), every row "Open (no password)" except the hotspot, no row clicked and no selected state (a click joins at once, `wifi-panel-minigame.js:56`-`:63`). Record `t13` first in its game, before any row is clicked, or the joined row shows "Joined". Order: t13, t14, t15. Marks: `list-box`, `row-lines` (both rows readable), `frame:list`, `end`. Do not join; no connect confirmation or score in frame.
- **`t14_cafe_page_fake` / `t14n`**: entry: from the list, open the copy's portal (`cafe_copy_ap` portal, `:1510`). Hold the page with the wording line and the "Work email" and "Password" fields unfilled; do not submit (`ca20_copy_signed_in` must stay false). Marks: `card-box`, `card-lines`, `addr-box` (prove `wifi-login.example` is out of the window), `window-16x9` (the wide edit's centre, about y 672; crops "Not secure" and the address 78 px below the card top), `addr-hidden` (narrow: address text made transparent, "Not secure" stays visible), `frame:card`, `end`. The wording line carries the prefix "BeanBarrow Guest Wi-Fi. "; the must-read line is its tail. Every `t14` and `t14n` take is a fresh game: closing the copy's page sets `ca20_copy_closed` and the portal never reopens (`:1521`, `systems/wifi-panel.js:56`-`:57`).
- **`t15_cafe_page_real` / `t15n`**: entry: open the café's own portal (`cafe_guest_ap` portal, `:1471`). Hold "Accept the terms to get online." and the one "Accept and connect" button; do not accept. Marks as `t14` (the `window-16x9` centre is about y 749 here). Record after `t14` (order t13, t14, t15). Fallback: `t09`/`t05` genuine-page card.

If a live portal, the console or the Wi-Fi list cannot be framed clean at 9:16 and 1:1 (text under 32 px, or an address/score in frame), the take comes back to CA0 before the edit, with the kiosk card (`t09`) as the page fallback.

## Notes for the edit

- `snap: true` on shots 1 to 13; none on the close. 14 shots: `hook`/`hook_hold` and `caught`/`caught_hold` are each a live shot plus a `freezeAt` shot, hard cut between.
- `attack_room` (beats 22 to 29) carries va1; `attack_console` (beats 29 to 40) carries va2 and va3 as chained cues, va3 at va2's measured end plus 0.3 s. Each shot has one fixed scale per aspect; no `zoomTo`.
- `caught` plus `caught_hold` are 12 beats so vc holds its gate at the rate read (tail 0.819 s). The live Log row lasts about 2 s before the chat, so the live part is 8 beats and `caught_hold` holds a clean row frame for the last 4 (Takes, `t12`). The `vo[]` cues for vc are timeline-global and cross the cut.
- `lesson` is 12 beats: v28 and then vh as chained cues (vh at v28's end plus 0.3 s), vh's tail at least 0.8 s before the cut.
- `cafe_list` is the T4 picture: the same copy, now on the customer's screen, and nothing to say which row is real. Leave the quiet after `vl`; do not pull the cut in if the clip measures short.
- v2 and vb are `onCard: "hide"` (their cards print the same words); v28, `only` and `cta` as before; vh is a burned caption.
- The close reverts to the standard order (no `only_pos`); re-lint and re-still option A on the real edit list, three aspects, two stages. `only` and `cta` keep their r9 offsets into the close (1.855 s, 8.814 s).
- Expected lint warnings: the first cue of each two-caption pair (vc, vl, v26); a possible "frozen frame outside source.in-out" on each hold shot if `source.in` is not set equal to the held second (`lint-edit.mjs:321`); and "defend chapter card without an attack chapter card" does not apply here (the red card is present).
- Never copy a clip over an existing ca20 id. Cite `v1` and `v2` by absolute source path (ca16 and ca13 folders, as in the VO table), or copy them as `v1r9.mp3` and `v2r9.mp3`; use `v27b.mp3` (re-voice) for v27b, never the old `v27.mp3`; vh is a new id (`vh.mp3`).
- Never on screen or spoken: scores, the "0 of N sorted" tally, verdict buttons, reason panels, the debrief, the scope note, "exercise" in any panel, the fake page's address, Kofi's or Zainab's unused lines, the hotel list (it is a chip's worth of breadth, left to the course), and any claim that the stronger signal is the fake.

## Owner questions

1. **Attacker seat in the trailer.** Approved by BE0 4 Dec (S3 update 7743114f9); the owner may overrule. Default: keep. The first half shows three attacker steps (plant, copy, choose the page) under the red card "First, you play the attacker" and the seat tab `YOU, THE ATTACKER`. The fallback in the reserves section stays unused unless the ruling changes.
2. **Hook.** Kept as Zainab's Wi-Fi-page clause (`t10`, reused). The café now gives a visual alternative (the plant, the box): open on the plant instead? Default: keep Zainab, because the clause names the topic in one line.
3. **The defend-half picture.** Default: the live café laptop Wi-Fi list and the two portal pages (new takes), because they are the same box from the customer's seat (T4) and keep the café. The kiosk triage (hotel, `t09`) is left to the "Also inside" idea and the course. Agree, or keep the hotel evil twin in the cut?
4. **"Also inside" chips.** Default: lock the screen you leave, calls taken in public, lost work devices. These are the episode's three other situations; the hotel twin is left out as the same lesson.
5. **Close layout.** Default: the standard card order, because the episode now has an attacker seat and the "The only..." line reads as its own claim. r8's layout C is dropped. Veto if you want layout C kept for consistency with ca11 and ca17.
6. **New voicing.** Seven new narrator lines (va1, va2, va3, vc, vb, vl, vh) and one re-voice (v27b, to match the live café page). They go to voicing after the review rounds. The other reused clips (v1, v2, v26, v28, only, cta) are not re-voiced.
7. **The lesson's act.** Default: add the act line (VID2, 4 Dec); the owner may overrule. v28 gives the cue (no Wi-Fi page needs your work password); vh adds what to do instead, in the episode's own words: "Close it. Use your phone's hotspot." (`:350`, `:310`). The hotspot row is already on the `cafe_list` frame, so the line pays off something the viewer has seen, and it moves the takeaway off "trust the page that asks for nothing" (R3 sell m2). It fits: `page_real` ends on beat 83, the lesson runs beats 83 to 95 (7.859 s), v28 ends 57.533, vh runs 57.833 to 61.253 at the estimate (0.3 s air, 6 words x 0.57 s = 3.42 s read), tail 0.963 s before the cut (at least 0.8 s), and the total is 74.965 s (inside 75 s; the music cuts stay on the 0.6549 s grid, the close split stays at 7.859 s, now beat 107). Reserves: "Use your phone's hotspot." (2.28 s), then "Close it.". Cost: one more line to voice and 7 beats of lesson shot. To drop it, keep v28 alone: lesson back to 7 beats, the total falls to 71.7 s, and O3 returns to 2 (35 of 39).

## Episode text notes for CA0

Not in the cut and not trailer faults; this script edits no scenario file. Four inconsistencies sit next to the filmed panels:

- The menu board says "Just tick the box" (`:1455`) and the dud Log line says Jun "ticked the box" (`:1569`), but the café page has no tick box, only an "Accept and connect" button (`:1476`-`:1479`).
- The Recon scan lists BeanBarrow Guest as "WPA2" (`:1537`), while the café network is open (`:1467`) and the Clone tab says "The copy is an open network" (`rogue-ap-minigame.js:41`).
- The password field on both pages takes the shared label "Password" (`landing-page-model.js:756`); only the email label is overridden (`fieldLabels`, `:1516`, `:1562`). An optional `fieldLabels.password: "Work password"` on both would put the word "work" on the field itself. The trailer does not depend on it, because the wording line carries it.
- The `cafe_wifi` situation (`:553`) reads "Two networks on your list were both called BeanBarrow Guest. The stronger one's page asked for your work email and password." That ties the stronger signal to the fake, against `:624` ("The copy may have the stronger signal or the weaker one") and `:307`. Suggested: "The one whose page asked for your work email and password was the copy." The trailer cites `:553` only for the two-networks sentence.

## Truth notes (T11)

Every narrator claim and its episode source. Bare `:n` is `scenarios/ca20_remote_and_mobile_working/scenario.json.erb`.

- hook: `ink/zainab_hussain.ink` hub welcome line 3, "...a password typed into the wrong Wi-Fi page."
- v2 "First, you play the attacker.": the episode puts the attacker beat before the café day (`set_trap` then `cafe_day`; `:841` cafe_day removes the box after the plant). "Before we're you, we're them." (`ink/zainab_hussain.ink` `set_trap`); worldBeatTrap "You're the attacker." (`:598`). S3 approved for ca20 by BE0 4 Dec (7743114f9).
- va1 "Hide a box in the plant.": "Tuck it in the big plant by the window" (`ink/zainab_hussain.ink:96` `set_trap`); the box item and its hide spot `cafe_window_plant` (`:761`-`:782`), the plant object (`:1486`).
- va2 "Copy the café's Wi-Fi name.": "copy the one the regulars already trust" (`set_trap`); the Clone tab copies "BeanBarrow Guest" (`:1527` apScan, `cloneGlobals` `ca20_twin_guest`, `cloneLog` "Copy of BeanBarrow Guest up, same name...", `:1536`-`:1539`).
- va3 "Ask for a work password.": the Clone tab's "Portal page" choice, "Accept page" or "Sign-in page" (`:1547`-`:1564`); the Sign-in page template asks for the work email and password (`:1556`-`:1563`) and sets `ca20_portal_signin` true; only that leads to `ca20_trap_caught` (`:834`-`:837`); the accept page is a dud (`:836`, `:838`, `:1569` "Nothing worth having."). The line says "a" because nobody has been named yet; vc then brings in "a regular".
- vc "A regular joins it and signs in. His work password is yours.": worldBeatTrap "see who joins. What will Jun's laptop give up?" (`:598`); trap fires on `ca20_jun_seated` and `ca20_portal_signin` (`:834`-`:838`); capture log "Jun's laptop joined the copy; the sign-in page took his work email and password." (`:1568`); `trap_reasoning` "the page asked for more than a café ever needs. That's where his work password went." (`ink/zainab_hussain.ink:115`-`:121`). Jun Watanabe is the victim NPC (`:1176`). "It" is the copy; "yours" is the attacker the learner is playing.
- vb "Now you're the customer.": `cafe_day` "Day two, and it's you at the table now." (`ink/zainab_hussain.ink:140`); the episode's own turn "Tomorrow you're the customer." (`ink/zainab_hussain.ink:132`).
- vl "Two networks carry the café's name. Nothing says which is real.": two "BeanBarrow Guest" networks (`:80`-`:81`), the café's own `cafe_guest_ap` and the copy `cafe_copy_ap` (`:1466`, `:1505`); `cafe_wifi` montage "Two networks on your list were both called BeanBarrow Guest." (`:553`); "Same name, letter for letter. On his screen there was nothing to tell them apart." (`ink/zainab_hussain.ink:117`, `:121`). `:624` ("The copy may have the stronger signal or the weaker one"). The line says nothing tells you which is real, not that nothing differs on screen (the rows print different signal words); it names no signal; "a stronger signal says nothing about who runs it" (`:307`).
- v26 "This page wants your work password. It's a fake.": the copy's portal asks for "Work email" and password (`:1514`-`:1516`); kindLine "This page was a fake, after your work password; a real Wi-Fi page never needs it." (`:340`). Triage item `e20_wifi_page_fake` (`:314`-`:347`).
- v27b "The café's own page asks for nothing.": `fields: []` (`:1476`), one button (`:1479`); Zainab's "A page that asks for nothing gets nothing." (`:839`); Kofi's "Ours never wants a password" (`:1171`). Also: the café's own portal reads "BeanBarrow Guest Wi-Fi. Accept the terms to get online.", `fields: []`, one button "Accept and connect" (`:1475`-`:1479`); the menu board, "Just tick the box, we never ask for a password." (`:1455`); "A real venue page asks you to accept the terms and nothing more." (`:380`). Other venues may ask for an email or a room number (`:346`), so the line is about this café's page. The box's Accept template is the same page (`:1548`-`:1554`): the line says what the café's page asks for, not that a page asking for nothing proves the network is the café's (the episode answers a copy with the VPN, `:380`, `:615`, and the hotspot, `:350`).
- v28 "No Wi-Fi page needs your work password.": "No Wi-Fi page needs your work password." word for word (`:350` reportReply; concept `:346`; habit `:615`).
- vh "Close it. Use your phone's hotspot.": reportReply "Close it, join the network the venue names or use your phone's hotspot" (`:350`, `:310`); end-of-day habit (`:563`, `:646`: "You never typed your work password into a Wi-Fi page, so the box in the plant never got it."). In this café both rows carry the venue's name, so the hotspot is the act that fits the picture; the "Work phone hotspot" row is on the `cafe_list` frame (`:1605`).
- only: the batch's fixed line (S4); this episode has an attacker seat the learner plays, so it reads true (S3, approved 4 Dec).
- Chips: sources in the "Also inside" table above.

No absolute ("never"/"always") sits in a narrator line without its source. No narrator claim is stronger than the episode, and no line names signal strength as a tell. The scope note (`:481`) is kept out of frame (S2); no ca20 text in a used window carries "exercise" (the frame check stays). This script requires no episode text change; four inconsistencies are listed for CA0 under "Episode text notes for CA0".

## Rubric scores (CA_FUN_USP_RUBRIC)

Scored against `tmp/handover/ac0/CA_FUN_USP_RUBRIC.md` (13 items, max 39). Script-stage estimate after R3 (review R3 sell); the render round re-scores against footage. Review R1 sell put r9 as first written at 27 of 39; R2 put the fixed script at 35; R3 puts it at 35 without the act line and 36 with it (the default, owner question 7).

| # | Heuristic | Score | Evidence |
|---|---|---|---|
| F1 | Early hook | 3 | Zainab names the topic at 0 s; the viewer is acting by 14.4 s |
| F2 | Challenge for a first-timer | 3 | Two thinking moments: the default Accept page is the dud; two same-named networks with nothing to say which is real |
| F3 | Agency and meaningful choice | 2 | The page pick pays off on the Log; the dud outcome is never shown |
| F4 | Living world and characters | 2 | Zainab hooks; Jun is a Log row with a headshot; Kofi is background only |
| F5 | Pace and length | 3 | 74.965 s with the act line, one thread, a clean turn at the blue card |
| F6 | Wants to play / tell someone | 2 | "Hide a box in a café plant" is easy to retell; unproven until a render |
| O1 | Attacker goal and method shown | 3 | Plant, copy the name, ask for the password, and what it gets |
| O2 | Attacker reasoning visible | 3 | Same name the regulars trust, nothing to say which is real, a page asking for more than a café needs |
| O3 | Turning the view into defence | 3 (2 without vh) | Cue (v28) plus a concrete act tied to a row the viewer has seen (vh); the ca13 bar ends on the act ("Ring the number on file.") |
| O4 | Tone | 3 | Calm; "a regular"; no fear words |
| A1 | Technically correct | 3 | Every line traced to `scenario.json.erb` or ink (Truth notes) |
| A2 | Safe takeaway | 3 | Pattern level, no liftable lure; signal never named as the tell; vh moves the takeaway off "trust the page that asks for nothing" |
| P1 | Practice or outcome shown | 3 | The capture plays out in the world; the viewer then meets the same page and the real one |
| | **Total** | **36** | Release bar 26, no 0; Accuracy 3 on both items. 35 without vh |

Against ca13 r8 (shipped): ca20 matches it on O1, O2, accuracy and shape, and with vh meets or beats it on every item. It sells the seat harder, because the trap visibly catches a named person before the viewer sits down in front of it.

Weakest point: the attacker half leans on two UI panels (the Clone tab with its page preview, and the Log) whose text size and clean framing are unproven until the takes exist; if they cannot be framed at 32 px without a score or address in frame, the console shot falls back to an M15 inset and the Log to its one row. The lesson shot is a 7.859 s static card with two lines of voice, and the total sits 0.035 s under M10, so there is no spare time anywhere.
