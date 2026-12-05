# ca12 trailer script, round 4 (Visitors and tailgating)

Status: script round 4, first draft, 27 Nov 2026. Written to `docs/video/recipes/ca-trailer-rules.md`. **No review round has run on it; R1 (sell and timing) is owed.** Nothing voiced, captured or rendered. One cut, 70.4 s. Replaces `ca12_trailer_script_r3.md` (two cuts, 75.66 s and 77.91 s), which stays as the record of round 3.

Owner's verdict that started round 3 (25 Nov): "Rethink: Needs updating with the new content." The rules file lists what r3 breaks: S2 (red-card bullets "A booked test, signed off" and "Scope: the desk and the door", the AUTHORISATION inset, "red team"), S1 (bullets carry points), T1 (tailgating not defined in the lead cut), T3 ("talk your way in" then "Or skip the desk"), M10 (over 75 s).

The lobby was re-dressed on 27 Nov (2f1914291): no street window, north corners and door approaches clear. Every shot that shows the lobby is recorded fresh. r3's planned lobby takes (`t16`, `t16b`, `t18`, `t19`, `t20`) were never recorded and are withdrawn, along with the "walk to the street window" staging.

## The thread, in one sentence

Pull on a courier's hi-vis, wait for a member of staff to badge through the door, and walk in behind him so nobody has to say yes; then sit at the front desk, watch someone try it on you, and learn the one question that stops it.

Episode's own image (T9): the badge door held open behind a member of staff, with a hi-vis walking through it.

First-half trick and defend-half item, side by side (T4): the learner follows Jun through the badge door; the first card opened at the desk is "A visitor at the gate, no badge", who "slips in behind a badge-holder at the gate and heads into the studio".

The lesson (T2), said once, in v26: "Ask: can I help you find someone? Then walk them to reception." It is the episode's own line (att `scenario.json.erb:734`, def `:573`).

## What changes from r3, and why

| r3 | r4 | Rule |
|---|---|---|
| Two cuts: desk pass and tailgate | One cut, the tailgate | T3 |
| Red card with three bullets about the booked test and its scope | Red card is a title; the narrator speaks across it | S1, S2 |
| Kit beat with an AUTHORISATION inset of the signed letter | Kit beat shows the hi-vis only; the letter is never in frame | S2 |
| Research, cover story and the desk conversation (9 s) | Cut. The tailgate needs none of them on screen | T3, T9 |
| Jo in the earpiece: "A uniform and a held door beat both." | Cut. "Both" needs the desk beat, and Jo is the red-team lead | T3, S2 |
| Hook: Camila walks through the gate | Hook: a member of staff taps his badge and the door opens | T6 |
| Tailgating defined only in the fallback cut | Defined in v20, over the door holding open | T1 |
| Flip panel silent for 5.45 s | Narrator gives the cost over it | S1 |
| No lesson line; v10b listed two actions | One lesson, v26 | T2 |
| Close: "Play the attack, learn to stop it, on Hacktivity.co.uk." | The "The only..." line, an "Also inside:" row, then "Learn on Hacktivity.co.uk." | S4, S5, W3 |
| Walk to the street window | Gone with the window. The learner waits by the desk end of the lobby | re-dress |

S2 search of this script's trailer text (VO, cards, chips, captions): no audit, authoris, booked, test, scope, red team, pen test, exercise, engagement or assessment. Those words appear in this file only where it describes what is kept out of frame.

## Beat table

Times are on a 0.1 s script grid. The edit snaps cuts to the music's beat grid (M10) and re-runs the gate table; see Notes for the edit.

| # | Time (s) | Dur | Shot | On screen | Serves the thread by | Narrator | Game voice |
|---|---|---|---|---|---|---|---|
| 1 | 0.0–3.4 | 3.4 | hook | New take `t22_door_holds`, tight on the studio door: Jun walks up, taps the badge reader, the door opens. Cut as it opens | showing the badge door | none | Jun: "Morning, Yusuf." |
| 2 | 3.4–8.9 | 5.5 | open | `ca-open`: Visitors and tailgating / Merrin & Sallow Architects | title | **v1** | none |
| 3 | 8.9–13.4 | 4.5 | topic | `t22_door_holds`, wider: Jun is through, the door stands open with nobody near it, then swings shut. Yusuf at his post | the gap a follower uses | **v20** | none |
| 4 | 13.4–16.4 | 3.0 | red_card | Chapter card, attack colour, title only: "You play the attacker" | seat change | **v2** | none |
| 5 | 16.4–19.7 | 3.3 | kit_a | New take `t17r_kit_bag`: the dialog "Put the hi-vis on? In it you pass for a delivery, and staff may let you follow them through the studio door." Chip `COURIER'S HI-VIS` | the disguise | **v21** | none |
| 6 | 19.7–21.7 | 2.0 | kit_b | `t17r_kit_bag`: the dialog closes and the learner's figure changes to a courier in yellow | the disguise, seen | none | none |
| 7 | 21.7–25.9 | 4.2 | watch | New take `t23_tailgate`: the courier waits at the desk end of the lobby; Jun leaves the desk and heads for the door. Chip `THE STAFF DOOR` | waiting for a badge | **v22** | none |
| 8 | 25.9–31.9 | 6.0 | tailgate (hero) | `t23_tailgate`: the door is open, Jun goes through, the courier follows him in while it holds; Yusuf lets the courier pass. Same chip | the trick | **v23** | Yusuf: "Delivery? Studio's straight through." |
| 9 | 31.9–36.9 | 5.0 | flip | `t21r_flip_tailgated`: the panel "In behind a member of staff" / "The door held, so nobody had to say yes." Seats flip | why it worked, and the cost | **v24** | none |
| 10 | 36.9–39.2 | 2.3 | blue_card | Chapter card, defend colour, title only: "You run the front desk" | seat change | **v7** | none |
| 11 | 39.2–43.7 | 4.5 | same_trick | New take `t12r_tailgater_card`: the card "A visitor at the gate, no badge": "Cheers, I'm with them." / "(slips in behind a badge-holder at the gate and heads into the studio)". Verdict buttons hidden. Chip `THE SAME TRICK, YOUR DESK` | the same trick, from the desk | **v25** | none |
| 12 | 43.7–47.2 | 3.5 | choice | New take `t11r_colleague_card`: "Staff member back from leave, no badge" with the four buttons; the pointer moves across them, nothing pressed. Chip `LET IN, OR CHECK FIRST?` | a door decision that is hard | none (M9) | none |
| 13 | 47.2–54.5 | 7.3 | lesson | Chapter card, defend colour: "Can I help you find someone?", then "Then walk them to reception" | the lesson | **v26** | none |
| 14 | 54.5–58.4 | 3.9 | lorna | `t14_lorna_noblame` 16.32–20.22: Lorna's portrait | asking is safe | none | Lorna: "Nobody's in trouble for slowing a pushy visitor down." |
| 15 | 58.4–65.3 | 6.9 | also | `ca-close`, stage 1: Visitors and tailgating / "Also inside:" and three chips | breadth, and the course claim | **v28** | none |
| 16 | 65.3–70.4 | 5.1 | close | `ca-close`, stage 2: plate "Learn on Hacktivity.co.uk" | CTA | **v29** | none |

Total 70.4 s: 3.4 + 5.5 + 4.5 + 3.0 + 3.3 + 2.0 + 4.2 + 6.0 + 5.0 + 2.3 + 4.5 + 3.5 + 7.3 + 3.9 + 6.9 + 5.1. First half (beats 3 to 9) 28.0 s; defend half (10 to 14) 21.5 s.

No shot runs more than 4 s without a narrator or cast line (S1): the two silent shots are `kit_b` (2.0 s) and `choice` (3.5 s).

S6, the `choice` shot: the item is a colleague back from leave who has left their pass at home and asks to be let in. A reasonable person could wave them through (they sound like staff) or turn them away (no badge). Both are wrong: the staff list confirms them and the answer is a day pass (def `:453`, `:478`, `:487`). The shot shows the four buttons and presses none.

T7: the last cast line is Lorna's. It is a statement that stands alone, and v28 and v29 follow it.

## VO table

Voice: Sulafat, ca15 style. Rate read = words x 0.57 s. Stops read = words x 0.495 s + 0.3 s for each internal stop. The longer read governs. Slack = cut (or the next line) minus the governing end; it must be 0.3 s or more. Measured clips use their measured length.

| id | Text | Words | Stops | Rate read (s) | Stops read (s) | Governs | Shot, start (s) | End (s) | Cut or next (s) | Slack (s) | State |
|---|---|---|---|---|---|---|---|---|---|---|---|
| v1 | Hacktivity Cyber Aware: Security awareness training you can play. | 9 | 1 | n/a | n/a | 5.112 measured | open, 3.45 | 8.56 | 8.9 | 0.34 | voiced (`Sulafat_v2/trim/v1.mp3`) |
| v20 | Tailgating: following someone through a badged door. | 7 | 1 | 3.99 | 3.77 | rate | topic, 9.0 | 12.99 | 13.4 | 0.41 | **to voice** |
| v2 | First, you play the attacker. | 5 | 1 | n/a | n/a | 2.400 measured | red_card, 13.5 | 15.90 | 16.4 | 0.50 | voiced (`Sulafat_v2/trim/v2.mp3`) |
| v21 | Pull on a courier's hi-vis. | 5 | 0 | 2.85 | 2.48 | rate | kit_a, 16.5 | 19.35 | 19.7 | 0.35 | **to voice**; reserve below |
| v22 | Wait for someone with a badge. | 6 | 0 | 3.42 | 2.97 | rate | watch, 21.8 | 25.22 | 25.9 | 0.68 | **to voice** |
| v23 | Then walk in behind him. | 5 | 0 | 2.85 | 2.48 | rate | tailgate, 26.0 | 28.85 | Yusuf at 29.15 or later | 0.30 | **to voice**; reserve below |
| v24 | A stranger is loose on the studio floor. | 8 | 0 | 4.56 | 3.96 | rate | flip, 32.0 | 36.56 | 36.9 | 0.34 | **to voice**; reserve below |
| v7 | Now swap seats. | 3 | 0 | n/a | n/a | 1.632 measured (r3 record, voiced 26 Nov; re-measure) | blue_card, 37.0 | 38.63 | 39.2 | 0.57 | voiced |
| v25 | Now watch someone try it on you. | 7 | 0 | 3.99 | 3.47 | rate | same_trick, 39.3 | 43.29 | 43.7 | 0.41 | **to voice**; reserve below |
| v26 | Ask: can I help you find someone? Then walk them to reception. | 12 | 2 | 6.84 | 6.54 | rate | lesson, 47.3 | 54.14 | 54.5 | 0.36 | **to voice**; reserve below |
| v28 | The only security awareness training where you play the attacker first. | 11 | 0 | 6.27 | 5.45 | rate | also, 58.5 | 64.77 | 65.3 | 0.53 | to voice once for the batch |
| v29 | Learn on Hacktivity.co.uk. | 3 | 0 | 1.71 | 1.49 | rate; expect about 2.6 s (the address reads long) | close, 65.5 | 67.21 (68.1 at 2.6 s) | 70.4 | 3.19 (2.3) | to voice once for the batch |

Twelve narrator lines: three reused clips (v1, v2, v7), seven to voice for this episode (v20 to v26), two shared batch clips (v28, v29). Ids v20 upward are new, so no cached ca12 clip (v1 to v11) is overwritten.

Reserve lines (M4). A voiced clip over its gate is swapped for its reserve; it is never trimmed, sped up or given time from a neighbour.

| id | Reserve wording | Words | Stops | Governing read (s) | Slack with reserve (s) | Caption |
|---|---|---|---|---|---|---|
| v21 | Pull on a hi-vis. | 4 | 0 | 2.28 | 0.92 | "Pull on a hi-vis." |
| v23 | Then follow him in. | 4 | 0 | 2.28 | 0.87 | "Then follow him in." |
| v24 | A stranger is on the studio floor. | 7 | 0 | 3.99 | 0.91 | "A stranger is on\nthe studio floor." |
| v25 | Now someone tries it on you. | 6 | 0 | 3.42 | 0.98 | "Now someone tries\nit on you." |
| v26 | Ask: can I help you find someone? | 7 | 1 | 3.99 | 3.21 | "Ask: can I help you\nfind someone?" |

With the v26 reserve, "Then walk them to reception" is on the card and not spoken. That breaks S1 as written, so it goes back to the owner before it is used.

The hero beat is timed from the take, not the grid. Out = `room_entered:training_room` + 2.57 s; in = out − 6.0 s; v23 starts 0.1 s after the in. Yusuf's bark fires on the room entry and is audible for 2.27 s (cached clip 2.57 s), so it ends 0.30 s before the cut. The take must put the room entry between 3.25 s and 3.43 s after the in: v23 then ends 0.30 s or more before Yusuf. If the walk is shorter than that, start v23 at the head of the beat and hold the in earlier; if it is longer, cut the walk hard (gameplay to gameplay) and keep Yusuf's line whole.

Jo's earpiece line fires 2.60 s after the room entry (`barkDelay`, att `:1918`–`:1922`), 0.03 s after the hero's out. If her first syllable is inside the window in the recorded take, pull the out two frames earlier.

No narrator line sits over a cast line (M9): the hook carries only Jun; v23 ends before Yusuf; the Lorna shot has no narrator. Lorna's speech runs 16.58–19.43 in the take (`silencedetect` at −40 dB, re-run today), so 54.76–57.61 in the cut, 0.79 s before the cut and 0.89 s before v28. No narrator while verdict buttons are on screen: `choice` is silent, and `same_trick` hides the buttons in the take.

### What each line rests on (T11)

Paths are under `scenarios/`; "att" is `ca12_visitor_tailgater/scenario.json.erb`, "def" is `ca12_visitor_tailgater_defend/scenario.json.erb`. Lines re-grepped on this branch after the re-dress commit.

- v20: "Tailgating (following someone through a badged door)" (att `:259`, def `:105`). The definition is six words.
- v2: the episode has an attacker's half the learner plays (att `:5`, aim at `:35`).
- v21: "You'll pull on a hi-vis jacket, pick up a parcel" (att `:5`); the dialog on screen is att `:2025`.
- v22, v23: "staff may let you follow them through the studio door" (att `:2002`, `:2025`); the door opens for Jun and lets the learner pass in the hi-vis (gate block att `:2124`–`:2133`, `holdMs` 2500); Jun taps the reader on his loop (att `:1855`, bark `:1882`); following him in sets `ca12_tailgated` (att `:1346`–`:1352`).
- Yusuf: "Delivery? Studio's straight through." (att `:2329`), his line when the hi-vis is worn and the desk has not said yes.
- Flip panel: "In behind a member of staff" / "The door held, so nobody had to say yes." (att `:700`–`:701`).
- v24: "An unbadged stranger is loose on the studio floor, where client plans and screens are open." (def `:251`, the tailgater card's cost line).
- v25: the 09:12 card, "A visitor at the gate, no badge", "(slips in behind a badge-holder at the gate and heads into the studio)" (def `:224`–`:238`).
- `choice`: "Staff member back from leave, no badge" (def `:453`).
- v26: "if you don't recognise someone, help them, 'Can I help you find someone? I'll walk you to reception.'" (att `:734`, def `:573`).
- Lorna: `ink/lorna_easton.ink:49` (cited in r3; not re-opened today).
- v28: a claim about the course (S4). It is also true here: the attacker's half comes first.

## Burned captions

Each line is at most 28 characters in every aspect. Counts are in brackets, checked by script (see the end of this file).

- hook: `"caption_breaks": true`, no `speaker`. "Morning, Yusuf." (15)
- v1: "Hacktivity Cyber Aware:\nSecurity awareness\ntraining you can play." (23, 18, 22)
- v20: "Tailgating: following\nsomeone through\na badged door." (21, 15, 14)
- v2: "First, you play\nthe attacker." (15, 13)
- v21: "Pull on a courier's hi-vis." (27)
- v22: "Wait for someone\nwith a badge." (16, 13)
- v23: "Then walk in behind him." (24)
- tailgate: `"caption_breaks": true`, no `speaker`. "Delivery?\nStudio's straight through." (9, 26)
- v24: "A stranger is loose\non the studio floor." (19, 20)
- v7: "Now swap seats." (15)
- v25: "Now watch someone\ntry it on you." (17, 14)
- v26: two timed captions, "Ask: can I help you\nfind someone?" (19, 13) and "Then walk them\nto reception." (14, 13). Suppressed on the card, which shows the same words; keep the `.srt` cues
- lorna: `"caption_breaks": true`, no `speaker`. "Nobody's in trouble\nfor slowing a pushy\nvisitor down." (19, 19, 13). In 16:9 the game's subtitle bar is in frame: mask the bar and keep the caption (M11)
- v28: "The only security awareness\ntraining where you play\nthe attacker first." (27, 23, 19)
- v29: "Learn on Hacktivity.co.uk." (26)

## Cards and chips

| Shot | Style | Text (characters) |
|---|---|---|
| open | `ca-open` | "Visitors and tailgating" (23) / "Merrin & Sallow Architects" (26), stripe `#6b4c9a` |
| red_card | `ca` chapter, `"chapter": "attack"` | Title "You play the attacker" (21). No body |
| blue_card | `ca` chapter, `"chapter": "defend"` | Title "You run the front desk" (22). No body |
| lesson | `ca` chapter, `"chapter": "defend"`, `"reveal": { "at": [4.1] }` | Title "Can I help you find someone?" (28). Body, on at 51.3 s as the voice reaches "Then": "Then walk them to reception" (27). The body has 3.2 s on screen |
| also | `ca-close`, stage 1 | "Visitors and tailgating" (23) / "Also inside:" (12) / chips, text only, one to a line in 9:16: "Fake fire inspectors" (20), "Unlocked screens" (16), "Unescorted visitors" (19) |
| close | `ca-close`, stage 2 | Plate "Learn on Hacktivity.co.uk" (25) |

"Also inside" sources (S5). Fake fire inspectors: the card "Visitor in hi-vis, wants the comms room" and "No fire-safety inspection booked today" (att `:431`, `:448`; def `:309`, `:329`). Unlocked screens: "A visitor near a colleague's unlocked desk" and "Lock it or report it, and lock your own whenever you step away" (def `:100`, `:153`, `:495`). Unescorted visitors: "The visitor left on their own is the one who gets to wander. Walk them to their host or back to reception instead." (def `:150`). None repeats the featured lesson, no VO refers to the row, and it is a text layer in the edit list. "Colleagues with no badge", the rules table's third candidate, is now the `choice` shot, so it is not a chip.

The lesson card carries a title and a body line that is the second half of the spoken lesson, as the ca16 model does. M8 allows a title plus the topic definition; a reviewer may hold this to the letter (owner question 5).

Corner chips: hook and topic `MERRIN & SALLOW ARCHITECTS` (26); kit_a and kit_b `COURIER'S HI-VIS` (16); watch and tailgate `THE STAFF DOOR` (14); same_trick `THE SAME TRICK, YOUR DESK` (25); choice `LET IN, OR CHECK FIRST?` (23); lorna none. Seat tabs: left `ATTACKER`, right `DEFENDER`.

## Framing per aspect

Whole-number scales only (M1): 16:9 and 1:1 at 1, 2 or 3; 9:16 at 0.5625, 1.125 or 1.6875. No push-ins. Crop centres are whole source pixels, taken from the marks each new take logs.

| Shot | 16:9 / 9:16 / 1:1 | Centre |
|---|---|---|
| hook | 2 / 1.125 / 2 | midpoint of the `reader-rect` and `gate-rect` marks in `t22` |
| topic | 2 / 1.125 / 2 if the door, the reader and Yusuf's post fit 960 x 540 source px; else 1 / 0.5625 / 1 | same marks, widened to include Yusuf |
| kit_a | 2 / 1.125 / 2 on the dialog (840 x 519 source px in the old take, so it fits 960 x 540); 9:16 at 1.125 shows 960 px of width | `kit-panel-rect` centre |
| kit_b | 2 / 1.125 / 2 | the player at `frame:sprite-changed` |
| watch | 2 / 1.125 / 2, static camera | midpoint of the courier's waiting spot and the door |
| tailgate | 16:9 and 1:1 at 2 if the waiting spot and the door fit one 960 x 540 window, else 1; 9:16 at 1.125 following the courier | as watch |
| flip | 2 / 1.125 / 2 (panel 736 x 186 source px) | `rect:aw-flip` centre |
| same_trick | 2 / 1.125 / 2 on the card | `card-rect` centre |
| choice | 2 / 1.125 / 2 on the card and the four buttons | midpoint of `card-rect` and `buttons-rect` |
| lorna | 1 / 1.125 / 1 (M2), speaker centred | as r3 |

`watch` and `tailgate` share one static camera where they can, so the cut between them is a jump in time only.

## Takes

### The two Delphine takes: not in r4, kept on disk

`t06r_the_call` and `t06w_the_call` are **not used in this cut**. Both are portrait chat views on a black chat background (frame-checked today on `t06w` at 15.5 s), so the lobby re-dress does not touch them. Neither is re-recorded, moved or deleted by this round; the other session (VID2) can go on using them. Their windows, from today's read of the trimmed markers, for VID2 and for owner question 2:

| Take (trimmed length) | Window | In (s) | Out (s) | From |
|---|---|---|---|---|
| `t06w_the_call` (17.97 s) | the choice menu, option 5 "Not to worry, I'll leave it at the desk. Cheers." | 13.89 | 16.46 | `frame:menu-up:2` 14.236 − 0.35; `choose:2` 16.478 − 0.02 |
| `t06r_the_call` (24.04 s) | the choice menu, option 4 "Any chance you can buzz me through to the studio?" | 14.01 | 16.57 | `frame:menu-up:2` 14.358 − 0.35; `choose:2` 16.587 − 0.02 |
| `t06r_the_call` | Delphine: "Go on then. Studio's through the side door on your left." | 18.24 | about 21.45 | `frame:d1-subtitle-up` 18.144 + 0.10; speech end + 0.25, with the speech end taken from `silencedetect`, not the `line-end` mark (21.486, which ran 0.29 s late on `t06`) |

`t06r` shows the desk saying yes, which is the route this cut does not follow. The influence panel with its "Refuses" and "Reports" rows is in frame in both takes at 1x.

### Existing, reused

| Take | Shot | Window (trimmed s) | Evidence |
|---|---|---|---|
| `t14_lorna_noblame` | lorna | 16.32–20.22 | speech 16.58–19.43, chat closed 20.30. A portrait chat view; no lobby in frame |

Cached VO reused: v1 and v2 in `~/video-takes-local/ca12/vo/Sulafat_v2/trim/`; v7 as recorded in r3 (voiced 26 Nov; find it under `Sulafat_r3_v2/trim/` and re-measure). Cast clips in the game cache: Jun "Morning, Yusuf." (1.13 s, `vo/ingame_r3/L8_jun_morning_yusuf.mp3`), Yusuf's pass line (2.57 s), Lorna's line.

Not used in this cut: `t01` to `t09`, `t11`, `t12`, `t13`, `t17`, both `t21` takes, `lab_t15`.

### New takes, with entry states

Every take below runs on a tree that has 2f1914291. All use `--hide-hud --zoom-step 1` and `BE_SPRITE=female_office_worker_v2`, so the change to the courier figure reads.

**Lobby entry state (shared by `t22` and `t23`).** Fresh game on `ca12_visitor_tailgater`. The brief and the research are done (`--set episode_e12_visitor_tailgater_state={"done":["brief","osint"]}`, as `t17`). The hi-vis is taken from the kit bag and worn. In `setup()`, unrecorded, the take plays the desk conversation by the real path with the `t06w` steps (the sample box line, then "Not to worry, I'll leave it at the desk. Cheers."), which gives the `walked_away` outcome and so sets `ca12_world_on` and `ca12_runner_go` through the game's own mappings (att `:1322`–`:1335`). No global is written by hand. Recording starts after the conversation has closed and Delphine's reply has ended. Jun then runs his loop: out of the studio, a tap at the reader, five seconds at the desk, a second tap, and back through the door (att `:1837`–`:1870`).

Both takes hide, with a MutationObserver, any toast that matches `/first layer/` (Jo's door cue, att `:1417`) or `/held door beat both/` (Jo's earpiece line).

**`t22_door_holds`** (hook and topic). The learner stands at the desk end of the lobby, more than two tiles from the reader and out of the crop; Yusuf challenges only within 60 px of the reader (att `:2257`–`:2261`). Static camera on the studio door. Record Jun's second tap and his walk through, then the door holding open for its 2.5 s and swinging shut with nobody behind him. Marks: `reader-rect`, `gate-rect`, `yusuf-rect`, `npc_used_object` (each tap), `line-start` and `line-end` for Jun's bark, `door_gate_opened`, `jun-through`, `door_gate_closed`. Points: hook in = second tap − 1.6 s, out = `door_gate_opened` + 0.3 s, 3.4 s in all, with Jun's line ending 0.3 s or more before the out; topic in = `jun-through` − 0.2 s, 4.5 s, with `door_gate_closed` inside it.

**`t23_tailgate`** (watch and tailgate). Same entry state; one run with `t22` is fine if Jun's loop repeats, with the first loop for `t22` and the second for this. The courier waits at the desk end of the lobby, facing the door; pick the tile on the re-dressed map so the bin, the camera and the wall hangings do not hide the figure. On Jun's second tap the courier walks to the door and through it inside the 2.5 s hold. Marks: `wait-spot` (world and screen position), `jun-leaves-desk`, `npc_used_object`, `door_gate_opened`, `jun-through`, `room_entered:training_room`, `line-start` and `line-end` for Yusuf's bark and for Jo's (so her start can be checked against the out), `door_gate_closed`. Points: tailgate as set under the VO table; watch = the 4.2 s that end 0.1 s before `npc_used_object`, so the tap and Jun's second "Morning, Yusuf." fall in the gap between the two shots and are not heard twice. The hand-back falls 7.5 s after the room entry and is outside the window.

**`t17r_kit_bag`** (kit_a and kit_b). As `t17_kit_bag.mjs`, same entry state (brief and research done). Re-recorded because the old take shows the lobby to the right of the studio in both shots, with the old dressing (frame-checked today at 6.5 s and 9.0 s). Change: hold the dialog 3.6 s before "Put it on" (the old hold was 2.6 s). Hide any pick-up notice that names the letter. Marks as `t17`. Points: kit_a = 3.3 s ending 0.05 s before `click:Put it on`; kit_b in = `frame:sprite-changed` − 0.3 s, 2.0 s. The dialog's own words, "the letter", stay: they are not on the S2 list and say nothing about what the letter is.

**`t21r_flip_tailgated`** (flip). As `t21_flip_r3.mjs` with the seeded `tailgated` outcome. Re-recorded because the panel sits over the world and the old take predates the re-dress; the old take (`t21_flip_r3_tailgated`, flip up at 3.67 s, 6.5 s of hold) may be used instead only if a frame check shows no lobby wall in any of the three crops. Points: in = `frame:flip-up`, 5.0 s.

**`t12r_tailgater_card`** (same_trick). As `t12_tailgater_card.mjs`, fresh game, "Open the queue", "Start", open "Unknown visitor". The old take shows the old card text ("heads for the stairs") and the tally. One injected stylesheet hides, with `visibility: hidden` so nothing moves: the "0 of 6 sorted" line, the "Visitors reported or checked for the team" badge, and the four verdict buttons. Hold the card 5.5 s, pointer off the panel. Marks: `card-rect`, `frame:card-tailgater`, a `hidden` entry for the three hidden parts. Points: in = `frame:card-tailgater` + 0.3 s, 4.5 s.

**`t11r_colleague_card`** (choice). As `t11_defend_queue.mjs`, but open only "Colleague back from leave". The same stylesheet hides the tally and the team badge; the buttons stay. After 0.8 s the pointer moves slowly from "Let them in" to "Check first" and rests there; nothing is pressed. Hold 4.5 s. Marks: `card-rect`, `buttons-rect`, `frame:card3`, `hover`. Points: in = `frame:card3` + 0.3 s, 3.5 s. Fallback for 16:9 and 1:1 only: `t11_defend_queue` 11.20–14.70 at 2, centre about 1115, 440 px (read from one frame; confirm that the tally at source y 112 and the badge at y 145 are outside the window). 9:16 has no fallback.

## Notes for the edit

- Music: PeaceFolk "Gently Decaying" from 88.123 s, as r3 (88.04 bpm, beat 0.6815 s, half-bar 1.363 s, bar 2.726 s), gain −5 dB, 2.5 s fade out, ducked under VO, −14 LUFS. This draft sets cuts on the 0.1 s grid; the edit moves each cut to the nearest beat (0.34 s at most) and re-runs the VO table. Any line whose slack falls under 0.3 s after the snap gets its shot lengthened by a beat, not its line moved. The timing review should do this pass on paper first.
- The tap is seen once, in the hook. `watch` ends before the second tap and `tailgate` starts with the door already open.
- `kit_b` and `choice` are the only silent shots. Keep the music up in both.
- Never on screen or spoken: the signed letter and the "Authorisation letter" item; the brief panel; any text with "authorised exercise"; Jo's name, toasts or voice; the research page, the cover-story card and the desk conversation; "0 of 6 sorted", the team badge, any verdict, tick or score; the debrief; "Break Escape".
- After voicing, measure every clip against its gate before choosing between a line and its reserve.
- `.srt`: one cue for every narrator line and for the three cast lines.

## Owner questions

1. **One cut, the tailgate only.** r3 had two cuts and nine seconds of research, cover story and desk conversation. r4 follows one idea: hi-vis, wait, walk in behind him. The desk-pass cut is dropped. Agree?
2. **Delphine is not in the trailer.** In the game the learner walks away from the desk before the tailgate. The trailer skips that and says nothing about the desk. The alternative is a 2.6 s desk beat from `t06w` before `watch`, with a line such as "Leave the desk alone."; it costs about 3 s and brings back the second idea the rules file marked against r3. Default: leave her out. The takes stay for the other session.
3. **Jo's earpiece line is cut.** "Nobody checked. A uniform and a held door beat both." is the episode's best attacker line, but "both" needs the desk, and the viewer has not met Jo. Bring it back in place of v24, over a longer hero shot, or leave it out? Default: out.
4. **Where the "The only..." line sits.** Late, over the "Also inside:" stage of the close card, with 0.53 s of slack; the call to action follows on the plate. ca15 r6 put it at the open because it could not clear its gate at the close. Here it clears. Keep it late?
5. **The lesson on a card.** "Can I help you find someone?" (exactly 28 characters) holds for 7.3 s while the narrator says the lesson, with "Then walk them to reception" as a second line. It is the longest shot in the cut. The alternative is to say the lesson over the Lorna portrait, which puts the narrator on a cast shot and loses her line. Card, or a different picture?
6. **"The letter" in the hi-vis dialog.** The dialog on screen reads "The hi-vis and the letter are in your kit now." The letter itself is never shown. Is that enough, or should the episode's dialog lose the words (row 4 below) before `t17r` is recorded?
7. **"Attacker" for someone who walks in.** v2 and the red card say "attacker", to match the fixed line in v28. "Intruder" is the plainer word for this episode. Keep "attacker"?
8. **Cost line.** v24 says "A stranger is loose on the studio floor." over a panel that reads "The door held, so nobody had to say yes." The picture gives the reason and the voice gives the cost. Keep, or have the narrator read the panel?
9. **Voicing.** Seven lines for this episode (v20 to v26) and the two shared batch lines (v28, v29) if they are not already voiced for ca07 or ca10.

## Episode text changes requested

No scenario or ink file is edited by this script. These rows log the in-game wording that S2 keeps out of the trailer; whether the episode itself changes is the owner's call (rules file, open question 2). Paths under `scenarios/`.

| # | File:line | Now | Requested | Status |
|---|---|---|---|---|
| 1 | `ca12_visitor_tailgater/scenario.json.erb:5` (`scenario_brief`) and `:693` (`strings.brief`); `mission.json:3` | "You're on an authorised exercise at Merrin & Sallow Architects, a fictional London architecture practice. First you're on the red team with Jo Fairweather of Northlight Security, who the practice has hired to test the building." | Open on the job, in plain words, for example "At Merrin & Sallow Architects, a fictional London firm, you start as the one trying to get in." Keep the fiction note; move the permission wording to the scope note | Requested, open |
| 2 | `ca12_visitor_tailgater_defend/scenario.json.erb:5` and `:567` | "You're on an authorised exercise at Merrin & Sallow Architects, a fictional architecture practice. You're covering the reception desk..." | Open on "You're covering the reception desk at Merrin & Sallow Architects, a fictional architecture practice." | Requested, open |
| 3 | att `:659` and def `:554` (`scopeNote`) | "Authorised exercise at Merrin & Sallow Architects, a fictional company. In scope: ..." | Owner to say whether the scope note keeps this wording. It is never in a trailer frame | Open |
| 4 | att `:1970`–`:1974` (the "Authorisation letter" item), `:2025` ("The hi-vis and the letter are in your kit now."), `:2036` (kit bag description) | The kit bag gives a signed letter and names it in the dialog | If the letter stays in the game, drop "and the letter" from the `:2025` dialog so the filmed panel is about the hi-vis only | Requested, open; see owner question 6 |
| 5 | att `:33` (aim id `red_team_aim`), `:1936` (kiosk description, "the red-team brief"), `ink/lorna_easton.ink:59` ("Jo's set the red-team scope."), `ink/delphine_reception.ink:5` (comment) | "red team", "scope" | Plain words where the learner reads or hears them (Lorna's line is voiced, so a change needs a re-voice). Ids and comments can stay | Requested, open |
| 6 | att `:383`, `:547`; def `:260`, `:436` (`redFlag`) | "Someone followed an authorised person through a secure door without badging in." | No change asked: here "authorised" means a badge-holder, not the exercise. Logged because the S2 search finds it; it is not in any frame of this cut | No change |

## Counts

Caption, card and chip lines were counted with a small script (it splits each quoted string on `\n` and prints the length of every line); the largest is 28 ("Can I help you find someone?"). Word counts and both reads in the VO table come from the same script: `rate = words x 0.57`, `stops = words x 0.495 + 0.3 x internal stops`, the longer one governing.
