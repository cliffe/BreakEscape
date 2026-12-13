# Pair trailer script, round 1: silent-read and timing review

Reviewed: `docs/video/scripts/sis_pair_trailer_script.md` (1929 f, 64.30 s). Reviewer: Sonnet 5.5, 7 Dec 2026. Method: table arithmetic by script; every cast clip re-measured with ffprobe and `nice -n 19 ffmpeg -af silencedetect=noise=-35dB:d=0.15` from `tts_cache/`; ink and take scripts read, not run. No SecGen XML opened, no browser or server, script not edited.

**Counts: B 1, M 4, m 10.**

## What passed

- Arithmetic. All 20 rows are contiguous, each Dur equals end minus start, the Time column equals frames / 30 to two decimals, the 20 durations sum to 1929 f = 64.30 s (under the 65 s cap by 0.70 s). Crescendo 15+15+8+7+8+7+6x4+5x3 = 99 (60 + 39). Montage A 75, montage B 75.
- Cast window lengths match their frame counts exactly: hook_a + ransom 234 f = 0.21 to 8.01; ahmed + bed4 220 f = 0.03 to 7.363; normal 147 f = 3.756 to 8.656; ravi 56 f; mechanic 81 f; side_a 138 f; side_b 108 f; end 116 f = 0.02 to 3.887.
- Measured silences for the seven cached cast clips agree with the script (table below). Every picture cut that sits on a pause lands inside it: ransom/hook_a picture cut at clip 2.677 (a sub-0.15 s dip, picture only, audio continuous); normal cut at shot 2.70 in the 2.493 to 2.991 break; side_a cut at 2.93 in 2.787 to 3.107; end cut at clip 2.587 in 2.41 to 2.794.
- Speech gaps between consecutive cast shots, mapped through the windows: Sarah to Helen 0.37 s, bed4 to normal 0.47 s, mechanic to side_a 0.34 s, side_a to side_b 0.35 s. All above 0.2 s. Every other pair is seconds apart.
- Hook: speech starts at 0.20 s, the ransom note is on screen at 2.47 s, both inside 5 s. Cards 50 f, plates 45 f, crescendo and end card counts as stated.

Measured clips (silence ranges at -35 dB, d 0.15):

| key | file s | speech | in / out used | lead | tail | verdict |
|---|---|---|---|---|---|---|
| 024fc8 | 8.208 | 0.412 to 7.844, break 4.945 to 5.399 | 0.21 / 8.01 | 0.20 | 0.166 | ok |
| 7ddd76 | 7.608 | 0.232 to 3.728, 4.236 to 6.154, 6.689 to 7.194 | 0.03 / 7.363, cut 3.93 | 0.20 | 0.169 | ok |
| 947018 | 8.904 | 4.056 to 6.249, 6.747 to 8.504 | 3.756 / 8.656 | 0.30 | 0.152 | ok |
| e1d540 | 6.168 | 0.257 to 1.755 | 0.06 / 1.927 | 0.197 | 0.172 | lead short (m1) |
| 849f3b | 7.704 | 4.984 to 7.238 | 4.684 / 7.384 | 0.30 | 0.146 | tight (m4) |
| 6b0a5b | 9.048 | 0.384 to 4.637, 5.375 to 7.51, 7.76 to 8.642 | 0.19 / 4.79 and 5.175 / 8.775 | 0.194, 0.20 | 0.153, 0.133 | ok / tight (m4) |
| 46aae3 | 5.568 | 0.242 to 3.752 | 0.04 / 4.04 | 0.20 | 0.288 | out 0.07 s before "That's" (m4) |
| 498a90 | 4.056 | 0.216 to 2.41, 2.794 to 3.703 | 0.02 / 3.887 | 0.196 | 0.184 | **file not in this tree** (B1) |

## Findings

### B1. The end line no longer exists in the game, and its audio is pruned

Evidence: `scenarios/sis01_healthcare/ink/npc_sarah.ink` lines 55 to 70 now hold eight cutscene lines; the ninth ("Whatever you decide up there lands down here.") is gone (`git log -S` points at `6141384dfa`, 29 Nov, "Sarah arrival under maxRun 9"). `tts_cache/sis01_healthcare/498a90…` is not in the tree: commit `4233579e54` deleted it ("prune 195 superseded clips"). No sidecar in `tts_cache/sis01_healthcare/*.json` contains the text. The only copies are in parked worktrees under `/var/tmp/be-delete-parked/`. `tools/video/takes/sis01/t01_cutscene.mjs` still waits for `/Whatever you decide up there lands down here/` (line 17), so the take would time out, and `docs/video/takes_sis01.md` still lists cutscene line 9. The pair script says "all cached and already measured"; for this one clip that is no longer true. The sis01 single script has the same defect.

Failure: the end_wide + end_close shot (116 f, 55.77 to 59.63 s) and the whole "what lands on the ward" ending cannot be recorded or voiced as written. The recipe rule (sidecar present, line still in the current ink) is broken.

Fix: swap in Sarah de301f, "Please be quick. Every minute without monitoring, I'm guessing." It is in the current ink (`npc_sarah.ink:390`, her reply to "I'll come back when I know more.", default branch, so reachable on the first hub with no flags) and the mp3 is cached. Measured: 4.008 s, speech 0.274 to 1.159 ("Please be quick."), 1.40 to 1.611, 1.774 to 3.71; only the 1.159 to 1.400 pause is a sentence break. Window in 0.07, out 3.86 (lead 0.20, tail 0.15) = 3.79 s = 114 f; cut wide to close at clip 1.28 (shot 1.21 s = 36 f), wide 36 f then close 78 f, or hold the wide to 1.25 s and close 2.54 s. Caption "Please be quick." then "Every minute without monitoring, I'm guessing." Either the shot gives back 2 f to the close card or the close takes 142 f; the total stays 1929. New take needed (hub, not the cutscene: add `t01c_sarah_hub.mjs`: talk to Sarah, pick "I'll come back when I know more.", mark the line). Second choice: 689c2f "Up there? Ask Helen. Down here, we're on paper and managing." (needs `network_isolated`, so not first hub, and "Helen" would read as Helen Marsh). Edit the table, the take list ("t01_cutscene (hook, ahmed, end)" becomes hook and ahmed only) and `takes_sis01.md`.

### M1. The ransom shot needs 5.33 s of picture; the take holds 4 s

Evidence: ransom is 160 f (5.33 s) of one DOM panel (headline, amount, countdown). `tools/video/takes/sis01/t02_ransom_station.mjs` header: "Hold 4 s after the mask", frames at 1, 2, 3, 3.9 s; `takes_sis01.md` says the same. The shot is a hold with no cut inside it, so the edit is 1.3 s short plus the 0.3 s of entry.

Failure: the edit either freezes the countdown (a ticking clock that stops reads as a bug) or loops.

Fix: raise the t02 and t02b hold to 6.5 s (one constant) and re-run the dry mark check. Alternative that costs no take change: split the ransom shot at the sentence break (timeline 4.735 to 5.19): picture A headline wide 74 f to 4.735 s (clip break), picture B an integer 2x crop on the £1,200,000 amount line 86 f. That also gives the money figure a caption beat. Pick one and say which in the table.

### M2. Montage labels are not readable at the stated lengths

Evidence: montage_b shots are 15, 20, 25, 15 f (0.50, 0.67, 0.83, 0.50 s) with two-word labels in Press Start 2P ("Incident folder" 15 characters, "Jump server"). Two-word labels need about 0.7 s clear on screen to read at a glance. Montage_a is 25 f each, but shot 1 starts inside the 8 f dissolve from card_a, so "Patient records" has 17 f (0.57 s) clear. The recipe says labels are there "so the silent read works".

Failure: with sound off, "Incident folder" and "Jump server" are flashes of colour, not information, so the second case's montage says nothing.

Fix: montage_b three shots of 25 f (incident folder 25, network map 25, access log 25), drop the jump server shot (it is already in the crescendo and the sis02 jump-server rack carries no label meaning without the log). Montage_a: 29 / 23 / 23 (labels 0.7 s clear after the dissolve), or cut into montage_a instead of dissolving (card to gameplay cut is allowed). Total stays 75 each. Update the sum line.

### M3. A silent viewer cannot always tell which site they are in

Evidence: the place tags ("Northgate General", "Albion Battery Hall") sit on frames 0 to 45 of hook_a and hook_b only, and share that 1.5 s with a name plate and a caption (two overlays plus a caption, about 8 words, in 1.5 s). The title card lists "Code Black" and "Code Red" without site names. After the title nothing names a site again until the close card: ahmed, bed4, normal, montage_a, montage_b, ravi, mechanic, side_a, side_b, the crescendo and the end shot all carry no tag. The site changes at 23.13 s (bed4 to normal, same music, one cut), at 32.20 s (montage_a to montage_b, no card between) and at 36.37 s (montage_b to ravi, behind a teal card). Card accents only help at cards. Open owner question 7 asks the same thing for the 7.8 s cut.

Failure: montage_a to montage_b is a cut between hospital and plant with only small labels ("Security alerts" then "Incident folder"); a viewer takes the hall for part of the hospital.

Fix: (a) make the place tag a standing bug: the case accent (teal or amber) on the montage label strip and on every plate, so colour carries the site. (b) Hold the first tag on each hook to 60 f and stagger the plate by 8 f (plate 8 to 53, tag 0 to 60). (c) Re-tag at each site change after a long absence: "Albion Battery Hall" for 30 f on the first frame of `normal`, and on montage_b shot 1. Cost: no frame change.

### M4. The slack plan cannot put four cards on the beat

Evidence: "cards may move by up to 6 frames, slack taken from the two montages, never from a cast window". Only one card sits between the montages' slack and the cast shots in the right way: card_a (841) follows `normal`, a cast window, so it cannot move earlier (the tail is 0.152 s) and can move later by at most 5 f (silence to 8.84). Montage slack then moves card_b and everything after it together. Card_c (1147) is wedged between ravi and mechanic, card_d (1524) between side_b and the crescendo. Card_b to card_c is fixed at 112 f, card_c to card_d at 377 f, card_d to crescendo at 50 f. So there is one free parameter for four cards, not four.

Failure: the beat analysis at the edit stage will find at best two of the four cards on a strong hit, and the fix will then come out of a cast tail or the crescendo, which the plan forbids.

Fix: say so in the plan and give it a rule. Choose the Noir seek offset (Noir starts at 841 and may be entered at any bar) so that the fixed intervals 841 to 1147 (306 f = 10.20 s) and 1147 to 1524 (377 f = 12.57 s) fall on bar lines; allow card_b to float with the montages; allow the two silent cast tails with measured room (ravi 0.5 s, side_b 0.2 s) to flex by 3 f, stated explicitly as an exception. The music switch itself is sound: CutScene to Noir at 841 on the dissolve, under card_a, 0.15 s after Helen's last word.

### m1. Ravi lead after a card is 0.197 s; plate 1.0 s for a first appearance

The header rule is 0.30 s after a card. Ravi follows card_b with a cut and the clip begins with 0.257 s of silence, so 0.30 is not available; the best is in 0.00 (lead 0.257, 58 f, +2 f taken from montage_a). Also, in this cut Ravi appears once, so his plate is a first appearance: use 45 f, not 30 f (the 1.0 s plate was for a second sighting in the sis01 script).

### m2. Ahmed lead (0.20 s) is shorter than the 8 f dissolve from the title

Speech starts 6 f into the shot; the dissolve runs 8 f, so "Mr Ahmed" starts under a 25 percent title picture. The sis02 script moved its leads to 0.30 for exactly this reason. The clip allows at most 0.232 s. Fix: join the title to ahmed as a cut (a card to gameplay cut is allowed), or shorten that dissolve to 6 f.

### m3. Voice-order times in the table notes are wrong

"Helen (7.9 s)" should be 8.00 s (window starts 7.80 plus lead 0.20). "Helen (normal, 24.0 s)" should be 23.43 s (shot starts 23.13 plus lead 0.30). The other six times are right. Fix the sentence so the edit lint is not fed wrong marks.

### m4. Three cuts are tight against neighbouring speech

hook_b out 4.04 leaves 0.07 s before "That's" (4.112), with the tail at 0.29 s, so the window could end 3.95 (117 f, tail 0.20) and give 3 f to the title; mechanic in 4.684 sits 0.066 s after "...ask for" ends (4.618), so a bleed of the previous word is possible: use 4.72 (lead 0.264); mechanic tail 0.146 and side_b tail 0.133 are under the 0.15 s the header states (the header also says "never under 0.13", so state that floor in the rule). None is clipped; these are margins, not errors.

### m5. t09 gives about 2.2 s after the guard click; the shot needs 2.4 s

`t09_esd_station.mjs`: click at about 1.0 s after panel open, then 0.7 s plus waits to 1.5 s, then 0.7 s before the close, so about 2.2 to 2.3 s of open guard. The shot is 2.7 s with the guard opening at 0.3 s, so it needs 2.4 s after the click. Raise the final sleep from 700 to 1000 ms.

### m6. "Too normal for a night on charge." has 1.76 s on screen for 7 words

Caption 2 starts at shot 2.99. At about 3.3 words a second a silent reader needs 2.1 s. Start it at the break (2.49) and let caption 1 end there: 2.26 s. The hook captions (8 words in 2.27 s) are at the same limit; leave them, they are spoken.

### m7. The title arrives at 11.8 s

The recipe puts it near 8 s; the single scripts have it at 7.8 s and 6.6 s. Here 18 percent of the runtime passes before the series name. The hook still works inside 5 s, so this is a flag, not a fault. Fix: keep the order and put the 11.8 s title position on the owner's question 3, so it is a stated choice.

### m8. side_b needs a static rack shot that t07 does not provide

`t07_hall_walk.mjs` ends with the player standing at the dial and its header still says "slow push-in on one rack row". The pair script wants a static whole-pixel framing of a rack row, player out of frame, 3.6 s. Add a final 4 s hold with the player parked out of frame (or at the door) and a mark `rack_hold`, and drop "push-in" from the header.

### m9. The "Takes needed" list and the crescendo order are loose

The list names takes the table does not use: sis01 `t04` charts walk, `t06` VPN log and network map, `t11c` Hartley; sis02 `t08` cable and phone and `t06` alarm panel at rest and NIS form . Trim the list to what the table uses so nobody records extras. The crescendo says "6 cuts of 4 f and 5 of 3 f" for 11 named shots but does not say which are 4 f. Assign them, and give the last shot (Helen's face) 4 f so it reads.

### m10. Card accents

`CcCfg` in `cc.tsx` has one accent per card, so "teal line one, amber line two" for card_a is not supported without a change; plan for the cream fallback or a small `accent2`. Card_d is amber but the crescendo opens on the sis01 teal HUD timer; make card_d cream (it is about both cases), or open the crescendo on the sis02 shot.

## Takes check

Everything else in the table can be supplied from `tools/video/takes/sis01` and `sis02` as listed in `takes_sis01.md` and `takes_sis02.md`: hook, ahmed, bed4, EHR, pump (t04p), security alerts (t06), ravi (third choice), ICO HUD timer (t09b), command board, drug checker (t10), badge tap (t05b), faces (t11) on sis01; hook chat, hall alarm, HMI status, cutscene portrait (947018), control room folder and network map, ESD station, shutdown chat, control grid, gas monitor (t03c), alarm panel, workshop log, jump server, cabinet, face (t13) on sis02. Gaps: B1 (end line), M1 (ransom hold), m5, m8. The `cc` theme (`cc.tsx`) carries `case1`, `case2` and `series`, so the two-case title and close are supported.
