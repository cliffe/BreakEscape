# ca20 trailer script r2: review R1, timing and rules

27 Nov 2026. Read against `docs/video/scripts/ca20_trailer_script_r2.md` (first draft, no review round before this one) and `docs/video/recipes/ca-trailer-rules.md` (M and W in full, S2, S4, S5). Every figure below comes from the check script in the appendix, from `ffprobe`/`silencedetect` on the cached clips, from frame grabs of `t05_inbox_list.trimmed.mkv`, or from reading the Remotion components and `lint-edit.mjs`. Nothing was voiced or rendered. Result: **0 Blocker, 6 Major, 6 minor.**

## Verdict table

| Rule | Result | Evidence |
|---|---|---|
| M1 | pass | Every scale row is 1, 2 or 3 (16:9, 1:1) and 1.125 (9:16); no push-in. Spot check of centres: 0.695833 x 1920 = 1336, 0.444444 x 1080 = 480, 0.570833 x 1920 = 1096, 0.268519 x 1080 = 290, all whole pixels |
| M2 | pass | Hook chat at 1 / 1.125 / 1 |
| M3 | pass, tight | All 13 lines clear 0.3 s on the longer read (smallest slack 0.31 s, v22). See minors 10 and 11 |
| M4 | pass | Every line under 0.45 s of slack has a written, counted reserve. v30 has none and 1.69 s of slack |
| M5 | **fail** | Finding 4: the close tagline renders as one 38-character line in 16:9. Every other caption, chip and card line is 28 or fewer (check script section 4) |
| M6 | pass | Hook is the only cast-line shot: `caption_breaks`, no speaker, `\n` in the text |
| M7 | pass, with a note | Every narrator caption over 28 characters has `\n` in `vo[].caption`. The three "two timed entries" captions are not a `vo[]` feature (finding 8) |
| M8 | **fail** | Finding 2 (second defend chapter card) and finding 3 (no reveal on a plain card) |
| M9 | pass | v1 starts 0.05 s after the hook's cut; Zainab's clause ends 2.70 s into the hook; no verdict buttons in frame; no dashes in VO (searched for en and em dashes and `--`) |
| M10 | **fail** | Finding 1: cuts are off the beat grid by up to 0.264 s. Sum is 72.1 s, in range |
| M11 | not checkable | Hook masks y 890 to 1080 and burns its own caption; no frame viewed. Same as the script's own "Not checked" |
| W1 | pass | No US spellings; "Cyber Security" not used |
| W2 | not checkable | No "Break Escape" in any text. Frame checks of the new takes still owed |
| W3 | **fail on timing** | Text exact ("Learn on Hacktivity.co.uk." last in v30, plate the same). The plate arrives about 2 s after the voice says it (finding 4b) |
| W4, W6 | pass | v1 is the 9-word W4 line and the 5.112 s clip exists (see "v1" below); every `vo[].text` is a fixed string |
| S2 | **fail** | Finding 5: one attacker-side imperative line, the rule asks for two. No audit, authoris, booked, test, scope, red team, pen test, exercise, engagement or assessment in any VO, card, chip, tab or caption |
| S4 | pass | Exactly one line starting "The only" (v29), late, on the card before the close, rule wording |
| S5 | pass on wording, **fail on build** | Three chips, all 28 or fewer, each with a file and line, none repeats the lesson, no VO refers to them. The card cannot be built as described (finding 3) |

## Findings

**1. Major, M10. Cuts are not on the beat grid, and snapping them naively breaks four gates.**
Evidence: beat period 0.6549 s, offset 0. The 12 internal cuts sit off the nearest beat by +0.225, -0.169, +0.063, -0.022, -0.216, +0.245, -0.229, -0.033, -0.227, +0.179, -0.061 and -0.264 s (check script, section 2). The script says "Cuts are on the 0.1 s grid, not the 0.6549 s beat grid" and leaves the decision to the edit, but M10's check is a beat table giving beats and seconds, and the script gives seconds only. Snapping each cut to its nearest beat while keeping every line's offset takes v21 to +0.09 s of slack, v24 to -0.09 s, v25 to +0.16 s and v27 to -0.01 s (section 3). So "the edit decides" would fail the gates.
Fix: put a beat column in the beat table. A layout that keeps every gate (section 7, each cut is the first beat at or after the governing read plus 0.3 s): hook 0 to beat 5 (3.27 s), open to 14 (9.17), topic to 29 (18.99), pick to 36 (23.58), led_a to 45 (29.47), led_b to 54 (35.36), blue_card to 59 (38.64), list to 71 (46.50), page_fake to 80 (52.39), page_real to 90 (58.94), lesson to 97 (63.53), also to 108 (70.73), close 3.6 s, total 74.33 s (in range). Every shot's footage hold in the take plan (topic 10.5 s, pick 5.0, led 6.5 each, list 8.5, page_fake 6.5, page_real 7.0) still covers its snapped duration. Set `snap: true` on each shot so the lint checks it, set `music.length` and `length` to 74.3, and re-run the gates once the clips are voiced.

**2. Major, M8 and lint. The second defend chapter card is a lint error.**
Evidence: `lint-edit.mjs:369-370` ("at most one defend chapter card, found 2"). The script has two cards with `"chapter": "defend"`: `blue_card` (shot 7) and `lesson` (shot 11). A chapter card also needs exactly one `text[]` line and takes its tab from `seat_labels`, so it cannot be retitled either.
Fix: keep `blue_card` as the one defend chapter (the owner's blue card). Make `lesson` a plain `ca` card (`CaCard`): `"style": "ca"`, `"seat": "defend"`, `text: ["No Wi-Fi page needs", "your work password"]` (19 and 18 characters; the component takes up to two GNF lines of about 22). Both lines appear together, so the card says exactly what the voice says. If the build-up matters, split it into two cards across a cut at the voice's pause, or add `reveal` support to `CaCard` (a small change reusing `chapterRevealFrame`, with the test and demo the engine standing rule asks for).

**3. Major, S5. The "Also inside" card as described (title, three chips building one at a time) is not supported.**
Answer to the question asked: a separate card with a title and three body lines is supported by `CaCard` (`text: ["Also inside:"]`, `body: [three lines]`, lint warns only above three body lines, `tab` sets the label, default CYBER AWARE). It has no reveal, so all three lines appear at once, and the lines are plain VT323 text, not chips with boxes. A chip row does not exist: `seat.chips` are timed corner labels on gameplay shots only (`lint-edit.mjs:218-226`, 28 characters, upper case). A chapter card has `reveal.at` and bullet squares, but the one-defend-chapter limit (finding 2) rules it out, and its tab would read DEFENDER. The script's own "Not checked" admits this was not looked at, and the shot row and Cards table promise `"reveal": { "at": [1.0, 2.2, 3.4] }` on it.
Fix: a `style: "ca"` card with `text: ["Also inside:"]`, `body: ["Screens read on trains", "Calls overheard in queues", "Lost work devices"]` (22, 25, 17), all at once; drop the `reveal` and "build one at a time" from the script, or add the `CaCard` reveal under finding 2. In 9:16 and 1:1 the three lines already stack one to a line, and at 64 px VT323 the longest (25 characters) is about 670 px in a 924 px inner width.

**4. Major, M5 and W3. The close card.**
(a) `CaClose` splits the tagline on " · " only when the frame is stacked (`CaClose.tsx`, `tagLines`). In 16:9 "Make the choices · See where they lead" is one line of 38 characters. M5 says the close card is at 28 with no exception in any aspect. The script's counts (16 and 19) describe 9:16 and 1:1 only. Round 1 and the ca16 model have the same gap.
Fix: a tagline that is at most 28 characters as a single line and still splits in two on " · ", for example "Choose · See where it leads" (27), or add a forced `\n` in 16:9 to `CaClose` with a lint check.
(b) With no `ca.timing`, `closeFrames` uses the defaults stretched to the shot: for a 3.6 s close (108 frames) the halves finish sliding at 0.96 s and the CTA plate (`url`) appears at 2.24 s, the tagline at 2.56 s. The cue starts 0.2 s into the close (68.7 s), and `CaVo` draws no caption on `ca_close`. The voice has said "Learn on Hacktivity.co.uk" by about 70.4 s and the plate arrives at 70.74 s, so a muted viewer sees the CTA after it is spoken and the plate has 1.36 s on screen.
Fix: set `ca.timing` (lint requires ascending positive seconds from the close's start), for example `slide_end 0.6, shrink_end 1.3, text 1.3, url 1.5, tag 1.9`, and start v30 about 1.2 s into the close (slack stays 0.69 s or more against 72.1 s, or 1.0 s of room in the snapped layout).

**5. Major, S2. Only one narrator line in the first half is in the attacker's own words.**
Evidence: S2 asks for at least two narrator lines in the imperative or first person from the attacker's side. v20 ("Name a hotspot after the café. Wait for a work password.") is the only one. v21 is a description, v22 is the victim's seat, v23 and v24 are third person. The script's "What this round does" counts v20, v21, v23 and v24 as telling the scammer's side, which they do, but not in the form the check names. S3 forbids claiming a seat the episode does not have, so first person singular ("I named a hotspot") is risky; imperatives are not.
Fix: make v21 an imperative that fits its 2.30 s maximum (4 words): "Make the signal stronger." or "Keep the signal strong." Caption on one line (25 or 23). Add a reserve of 3 words ("Boost the signal.", 17 characters). The "That's the whole trick." wording is the loss; v22's "The stronger signal wins." carries the same point.

**6. Major, Takes. The `t05_inbox_list` fallback cannot hold its last frame.**
Window against the marks (`t05_inbox_list.trimmed.markers.json`): `row_click` 10.487, `card-open` 10.837, `card-box` 10.845, `frame:card` 12.964, `card-end` 15.264, file length 15.736. Frame grabs agree: the café card is on screen by 10.70 s, and from 10.84 to 15.70 s fewer than 70 pixels of 518,400 differ by more than 24 grey levels from the 11.1 s frame (a cursor spot at (383, 340)). So 10.84 to 15.26 is a valid, static, 4.42 s window; it could run to 15.70 (4.86 s). No verdict buttons, tally or tell (`card-state`: actions hidden).
Problem: the script says the 6.3 s shot "holds the last frame for 1.9 s". The engine has no hold-last-frame. `lint-edit.mjs` errors when the source span is shorter than the shot ("source span ... is shorter than duration"), and `freeze`/`freezeAt` holds one frame for the whole shot. With in 10.84 and out 15.26 against 6.3 s the edit fails to lint.
Fix: use `"freeze": true, "freezeAt": 12.964` (the `frame:card` mark) with a source span of at least 6.3 s (for example in 9.4, out 15.7), and set the shot's `audio.gain_db` very low, since freeze is picture only and the take's audio (the row-click sound at 10.49) still plays from `source.in`. The card is static, so a frozen frame is indistinguishable from the take. Round 1 used in 11.0 / out 14.8.

**7. Minor, Takes. The fallback frame shows more than the primary will, and v27's "Nothing else." is not true of it.**
The 16:9 fallback (cx 0.5, cy 0.268519, zoom 2, x 480 to 1440) includes the six-row list pane, the "On the road" title, the step tabs "1 Brief, 2 Sort, 3 Review, 4 Result", and the Padlock, Certificate and Connect controls. The list shows the Haverbridge and tarrowby-wifi rows the defend half has just opened. Fix, 16:9 only (9:16 and 1:1 already crop to x 826 to 1366): zoom 3 at cx 0.583333 (1120), cy 0.238889 (258), a 640 x 360 window of x 800 to 1440, y 78 to 438, which holds the whole card (x 836 to 1358, y 120 to 397) and none of the list. v27's "Nothing else." sits over a card that also has a Connect button; the reserve ("The real page wants a tick.") avoids the claim and could be the primary line.

**8. Minor, M7. Two-entry captions need two cues.**
`CaVo` shows one `caption` per `vo[]` cue (it takes the first cue covering the frame). v20, v25 and v27 are written as "two timed entries". Encode each as two cues, audio `file` on the first, none on the second, and the `.srt` gets two cues. The lint will warn on the first ("audio runs ... but the cue is ... the caption goes before the voice stops"), which is expected; say so in the script so it is not read as a defect.

**9. Minor, hook take. The clause fits 3.1 s with room, and 3.2 s would also have fitted.**
The cached clip is `tts_cache/ca20_remote_and_mobile_working/e961b33fb843bda04e375d3bf7ace7be.mp3` (Achernar; text "A screen someone reads, a call someone hears, a bag left for a minute, a password typed into the wrong Wi-Fi page."; 8.688 s). `silencedetect` at -40 dB: "minute," ends 5.516, the clause starts 5.793 and ends 8.396. That is **2.60 s** (at -30 dB, 5.834 to 8.381, 2.55 s), against the 3.1 s ceiling. A 3.5 s window opened 0.1 s before the onset (5.69 s, 0.18 s after "minute," stops) ends 0.80 s after the clause, so 3.5 s fits with 0.5 s to spare over the 0.3 s gate. The script's reason for 3.5 over the handover's 3.2 (an estimate of 2.6 to 2.9 s) is settled by the measurement: 3.2 s would leave 0.50 s, and the beat-snapped 3.27 s leaves 0.57 s. The line the player hears in the game is this cached clip, so `t10` should match to within a frame or two; the 3.1 s check in the take notes stays as the proof. The dead air from 2.70 s to v1 at 3.55 s is 0.85 s.

**10. Minor, M3. The words-a-second column is circular, and v30's URL is counted as one word.**
Words/s is divided by an estimated clip (words / 2.33 + 0.15), so it cannot fail. Measured short lines run faster: round 1's "Now it's your turn." was 1.152 s, 3.47 words a second. v6n ("Next, it's your turn.", 4 words with a comma) is likely about 1.3 s, 3.1 a second. Measure v6n after voicing; the reserve "Your turn." exists. For v30 the nearest evidence is ca16's "See where your choices lead. Learn on Hacktivity.co.uk." at 4.992 s for 9 words, which puts "Learn on Hacktivity.co.uk." at roughly 2.4 to 2.8 s against the 3.10 s maximum. It fits, and the gate has 1.69 s of slack, so no action beyond measuring.

**11. Minor, M5. Three caption breaks fall inside a phrase.**
v26 "Then a page wants your / work email and password." splits "your work email": use "Then a page wants\nyour work email and password." (17, 25). v25's second entry "One is already selected\nfor you." leaves an orphan: "One is already\nselected for you." (14, 17). v29 splits "security awareness / training": "The only security\nawareness training where\nyou play the attacker first." (17, 25, 28).

**12. Minor, housekeeping. v1 and its sidecar, and a citation.**
`~/video-takes-local/ca16/vo/Sulafat_v2/trim/v1.mp3` exists, is **5.112 s** (`ffprobe`), and is byte-identical (md5 80c98b47...) to ca15's `Sulafat_v2/trim/v1.mp3` (generated 24 Nov, 25 Nov re-trim). The trim folder has no `.json`; the sidecar is the untrimmed source's, `ca16/vo/Sulafat/v1.json` (5.616 s raw): text "Hacktivity Cyber Aware: Security awareness training you can play.", Sulafat, gemini-3.8-flash-tts, en-GB, generated 2026-11-24. ca13 and ca20's v1 (md5 38a72209 raw trim, 4.704 s) carry "Cyber Security training you play." (ca20 `Sulafat/v1.json`, 22 Nov). So the script's account is right. Two things to know: the ca16 `VO_MANIFEST.md` and `LINES_v2.md` still say v1 is 4.704 s and "reused, not regenerated", which is stale (the file was re-trimmed on 25 Nov), and v1 by the rate read is 5.13 s, which gives 0.32 s of slack against the script's 0.34 s measured. Both pass. Also the chip source line `scenario.json.erb:431` is `"id": "back_to_wall"`; the train situation is at `:428`.

## Not covered by this review

Sell and truth (the R1 sell round), frame checks for "exercise" and "Break Escape" in the new takes, and any viewing of footage beyond the fallback frames named above.

## Appendix: check script and its output

Run from the worktree root: `python3 -I check_ca20_r2.py`. It parses the VO table out of the script, so a changed table is re-checked without edits.

### Output

```
== 1. VO gates (rate vs stops read; longer governs; need slack >= 0.3 after governing read)
OK  v1   w= 9 stops=1 rate= 5.13 stops= 4.75 gov= 5.13  3.55-> 8.68 next/cut= 9.00 slack= 0.32 maxclip=5.15
OK  v20  w=11 stops=1 rate= 6.27 stops= 5.75 gov= 6.27  9.20->15.47 next/cut=15.80 slack= 0.33 maxclip=6.30
OK  v21  w= 4 stops=0 rate= 2.28 stops= 1.98 gov= 2.28 15.80->18.08 next/cut=18.40 slack= 0.32 maxclip=2.30
OK  v22  w= 7 stops=1 rate= 3.99 stops= 3.76 gov= 3.99 18.60->22.59 next/cut=22.90 slack= 0.31 maxclip=4.00
OK  v23  w= 9 stops=0 rate= 5.13 stops= 4.46 gov= 5.13 23.10->28.23 next/cut=28.60 slack= 0.37 maxclip=5.20
OK  v24  w= 9 stops=2 rate= 5.13 stops= 5.05 gov= 5.13 28.80->33.93 next/cut=34.30 slack= 0.37 maxclip=5.20
OK  v6n  w= 4 stops=1 rate= 2.28 stops= 2.28 gov= 2.28 34.50->36.78 next/cut=37.10 slack= 0.32 maxclip=2.30
OK  v25  w=12 stops=1 rate= 6.84 stops= 6.24 gov= 6.84 37.30->44.14 next/cut=44.50 slack= 0.36 maxclip=6.90
OK  v26  w= 9 stops=0 rate= 5.13 stops= 4.46 gov= 5.13 44.70->49.83 next/cut=50.20 slack= 0.37 maxclip=5.20
OK  v27  w=10 stops=1 rate= 5.70 stops= 5.25 gov= 5.70 50.40->56.10 next/cut=56.50 slack= 0.40 maxclip=5.80
OK  v28  w= 7 stops=0 rate= 3.99 stops= 3.46 gov= 3.99 56.70->60.69 next/cut=61.50 slack= 0.81 maxclip=4.50
OK  v29  w=11 stops=0 rate= 6.27 stops= 5.45 gov= 6.27 61.70->67.97 next/cut=68.50 slack= 0.53 maxclip=6.50
OK  v30  w= 3 stops=0 rate= 1.71 stops= 1.48 gov= 1.71 68.70->70.41 next/cut=72.10 slack= 1.69 maxclip=3.10

== 2. beat sum and beat grid (period 0.6549, offset 0)
sum 72.1
cut   3.5: beat  5.344 nearest 5 at  3.275 off +0.225 s
cut   9.0: beat 13.743 nearest 14 at  9.169 off -0.169 s
cut  18.4: beat 28.096 nearest 28 at 18.337 off +0.063 s
cut  22.9: beat 34.967 nearest 35 at 22.922 off -0.022 s
cut  28.6: beat 43.671 nearest 44 at 28.816 off -0.216 s
cut  34.3: beat 52.374 nearest 52 at 34.055 off +0.245 s
cut  37.1: beat 56.650 nearest 57 at 37.329 off -0.229 s
cut  44.5: beat 67.949 nearest 68 at 44.533 off -0.033 s
cut  50.2: beat 76.653 nearest 77 at 50.427 off -0.227 s
cut  56.5: beat 86.273 nearest 86 at 56.321 off +0.179 s
cut  61.5: beat 93.907 nearest 94 at 61.561 off -0.061 s
cut  68.5: beat 104.596 nearest 105 at 68.764 off -0.264 s

== 3. what snapping to the nearest beat does to the slack
v1   snapped slack +0.71
v20  snapped slack +0.33
v21  snapped slack +0.09  <0.3 FAIL
v22  snapped slack +0.39
v23  snapped slack +0.56
v24  snapped slack -0.09  <0.3 FAIL
v6n  snapped slack +0.79
v25  snapped slack +0.16  <0.3 FAIL
v26  snapped slack +0.56
v27  snapped slack -0.01  <0.3 FAIL
v28  snapped slack +1.05
v29  snapped slack +0.73
v30  snapped slack +1.43
snapped total 72.1

== 4. caption/chip/card lines (<=28)
  OVER card: 38 "Make the choices · See where they lead"
over-28 count 1

== 5. S2 / W words in script VO, cards, chips, captions
  (no output above = none)
dashes in VO: []
"The only" lines: ['v29']
CTA exact in last VO: True

== 6. scales: 16:9, 1:1 in {1,2,3}; 9:16 in {0.5625,1.125,1.6875}
hook (1, 1.125, 1) OK
topic (2, 1.125, 2) OK
led (2, 1.125, 2) OK
list (2, 1.125, 2) OK
fallback (2, 1.125, 2) OK

== 7. greedy beat-snapped cuts (lines keep their offset after the cut: 0.05 for v1, 0.2 otherwise; v21 0.33 after v20)
close needs at least 3.6 s; ca_close minimum 2.5 s
hook         0.00 ->   3.27  beat   5  dur  3.27
open         3.27 ->   9.17  beat  14  dur  5.89
topic        9.17 ->  18.99  beat  29  dur  9.82
pick        18.99 ->  23.58  beat  36  dur  4.58
led_a       23.58 ->  29.47  beat  45  dur  5.89
led_b       29.47 ->  35.36  beat  54  dur  5.89
blue        35.36 ->  38.64  beat  59  dur  3.27
list        38.64 ->  46.50  beat  71  dur  7.86
page_fake   46.50 ->  52.39  beat  80  dur  5.89
page_real   52.39 ->  58.94  beat  90  dur  6.55
lesson      58.94 ->  63.53  beat  97  dur  4.58
also        63.53 ->  70.73  beat 108  dur  7.20
total with a 3.6 s close 74.33  (M10 range 70 to 75)
```

### Source

```python
#!/usr/bin/env python3 -I
"""Independent timing and rule check for docs/video/scripts/ca20_trailer_r2 (R1 timing review).
Run from the worktree root: python3 -I check_ca20_r2.py"""
import re, math, sys
SCRIPT = 'docs/video/scripts/ca20_trailer_script_r2.md'
md = open(SCRIPT, encoding='utf-8').read()
RATE, WPS, STOP, GATE, BEAT = 0.57, 0.495, 0.3, 0.3, 0.6549

# 1. VO table parsed from the script
vo = []
for ln in md.splitlines():
    c = [x.strip() for x in ln.strip().strip('|').split('|')]
    if len(c) >= 10 and re.fullmatch(r'v\w+', c[0]) and re.fullmatch(r'[\d.]+', c[6]):
        vo.append(dict(id=c[0], text=c[1], start=float(c[6]), cut=float(re.findall(r'[\d.]+', c[8])[-1])))
def words(t): return len(t.split())
def stops(t): return len(re.findall(r'[.,:;!?](?=\s)', t))
print('== 1. VO gates (rate vs stops read; longer governs; need slack >= 0.3 after governing read)')
for v in vo:
    w, s = words(v['text']), stops(v['text'])
    rr, sr = w * RATE, w * WPS + s * STOP
    gov = max(rr, sr); end = v['start'] + gov; slack = v['cut'] - end
    v.update(w=w, s=s, gov=gov, end=end, slack=slack)
    flag = 'OK ' if slack >= GATE - 1e-9 else 'FAIL'
    dash = ' DASH' if re.search('[–—]|--', v['text']) else ''
    print(f"{flag} {v['id']:4} w={w:2} stops={s} rate={rr:5.2f} stops={sr:5.2f} gov={gov:5.2f} {v['start']:5.2f}->{end:5.2f} next/cut={v['cut']:5.2f} slack={slack:5.2f} maxclip={v['cut']-GATE-v['start']:.2f}{dash}")

# 2. beat table
print('\n== 2. beat sum and beat grid (period %.4f, offset 0)' % BEAT)
durs = [3.5,5.5,9.4,4.5,5.7,5.7,2.8,7.4,5.7,6.3,5.0,7.0,3.6]
print('sum', round(sum(durs), 3))
t = 0; cuts = []
for d in durs:
    t += d; cuts.append(round(t, 3))
for c in cuts[:-1]:
    k = c / BEAT; n = round(k)
    print(f'cut {c:5.1f}: beat {k:6.3f} nearest {n} at {n*BEAT:6.3f} off {c-n*BEAT:+.3f} s')

# 3. snapped-cut slack: nearest beat, and ceil beat
print('\n== 3. what snapping to the nearest beat does to the slack')
shot_cuts = [0.0] + cuts
nearest = [round(c / BEAT) * BEAT for c in shot_cuts[:-1]] + [cuts[-1]]
def cut_after(t, grid):
    for i in range(1, len(shot_cuts)):
        if shot_cuts[i-1] - 1e-9 <= t < shot_cuts[i] - 1e-9: return grid[i]
for v in vo:
    nxt = next((x for x in vo if x['start'] > v['start']), None)
    same_shot = nxt and cut_after(nxt['start'], nearest) == cut_after(v['start'], nearest)
    lim = nxt['start'] if same_shot else cut_after(v['start'], nearest)
    # keep each line's offset from its (snapped) shot start
    i = max(j for j in range(len(shot_cuts)-1) if shot_cuts[j] <= v['start'] + 1e-9)
    ns = nearest[i] + (v['start'] - shot_cuts[i])
    sl = (nearest[i+1] if not same_shot else (nxt['start'] - shot_cuts[i] + nearest[i])) - (ns + v['gov'])
    print(f"{v['id']:4} snapped slack {sl:+.2f}" + ('  <0.3 FAIL' if sl < GATE - 1e-9 else ''))
print('snapped total', round(nearest[-1], 3))

# 4. caption, chip and card line lengths
print('\n== 4. caption/chip/card lines (<=28)')
bad = 0
for m in re.finditer(r'"((?:[^"\\]|\\n)+)"', md):
    s = m.group(1).replace('\\n', '\n')
    for part in s.split('\n'):
        if len(part) > 28 and not part.startswith(('hook:', )) and len(part) < 80 and re.search(r'[A-Za-z]', part) and ' ' in part:
            pass
chips = ["TARROWBY LOGISTICS","THE CAFÉ WI-FI","WHERE IT LED","THE HOTEL WI-FI","A SIGN-IN PAGE","THE CAFÉ'S OWN PAGE","YOUR CHOICES","DEFENDER"]
cards = ["Working away from the office","Tarrowby Logistics","Now it's your turn","No Wi-Fi page needs","your work password","Also inside:","Screens read on trains","Calls overheard in queues","Lost work devices","Make the choices","See where they lead","Learn on Hacktivity.co.uk","Make the choices · See where they lead"]
caps = ["A password typed into\nthe wrong Wi-Fi page.","Hacktivity Cyber Aware:\nSecurity awareness training\nyou can play.","Name a hotspot\nafter the café.","Wait for a work password.","That's the whole trick.","The stronger signal wins.\nYou sign in.","Someone had named a hotspot\nto match the café's.","By mid-afternoon,\nthey're signed in as you,\nacross town.","Next, it's your turn.","Two networks carry\nthe hotel's name.","One is already selected\nfor you.","Then a page wants your\nwork email and password.","The café's real page\nasks for a tick.","Nothing else.","No Wi-Fi page needs\nyour work password.","The only security awareness\ntraining where you play\nthe attacker first.","Learn on Hacktivity.co.uk.",
 # reserves
 "Name a hotspot\nafter the café.","Wait for a password.","That's the trick.","You pick the stronger one.","Someone named a hotspot\nto match the café's.","By mid-afternoon,\nthey're signed in as you.","Two networks have\nthe hotel's name.","One is already selected.","Then a page wants\nyour work password.","The real page\nwants a tick."]
for grp, items in (('chip', chips), ('card', cards), ('caption', caps)):
    for it in items:
        for p in it.split('\n'):
            if len(p) > 28: bad += 1; print(f'  OVER {grp}: {len(p)} "{p}"')
print('over-28 count', bad)

# 5. whole-word rule hits
print('\n== 5. S2 / W words in script VO, cards, chips, captions')
pool = ' '.join([v['text'] for v in vo] + chips + cards + caps).lower()
for w in ['audit','authoris','booked','test','scope','red team','red-team','pen test','exercise','engagement','assessment','break escape','cybersecurity','cyber-security']:
    if w in pool: print('  HIT', w)
print('  (no output above = none)')
print('dashes in VO:', [v['id'] for v in vo if re.search('[–—]', v['text'])])
print('"The only" lines:', [v['id'] for v in vo if v['text'].startswith('The only')])
print('CTA exact in last VO:', vo[-1]['text'].endswith('Learn on Hacktivity.co.uk.'))

# 6. scales
print('\n== 6. scales: 16:9, 1:1 in {1,2,3}; 9:16 in {0.5625,1.125,1.6875}')
for name, z in [('hook', (1, 1.125, 1)), ('topic', (2, 1.125, 2)), ('led', (2, 1.125, 2)), ('list', (2, 1.125, 2)), ('fallback', (2, 1.125, 2))]:
    ok = z[0] in (1,2,3) and z[2] in (1,2,3) and z[1] in (0.5625,1.125,1.6875)
    print(name, z, 'OK' if ok else 'BAD')

# 7. a beat-grid layout that keeps every gate: each cut is the first beat at or after (last line's end + 0.3)
print('\n== 7. greedy beat-snapped cuts (lines keep their offset after the cut: 0.05 for v1, 0.2 otherwise; v21 0.33 after v20)')
shots = [  # name, [(line id, offset from shot start)]  ; hook handled separately
 ('hook', []), ('open',[('v1',0.05)]), ('topic',[('v20',0.2),('v21','after:v20')]), ('pick',[('v22',0.2)]),
 ('led_a',[('v23',0.2)]), ('led_b',[('v24',0.2)]), ('blue',[('v6n',0.2)]), ('list',[('v25',0.2)]),
 ('page_fake',[('v26',0.2)]), ('page_real',[('v27',0.2)]), ('lesson',[('v28',0.2)]), ('also',[('v29',0.2)]), ('close',[('v30',0.2)])]
gov = {v['id']: v['gov'] for v in vo}
cut = 0.0; out = []
hook_need = 0.1 + 2.60 + 0.3  # clause_start-0.1 window, clause 2.60 s measured, +0.3
k = math.ceil(hook_need / BEAT - 1e-9); cut = k * BEAT; out.append(('hook', 0.0, cut, k))
prev_end = {}
for name, lines in shots[1:-1]:
    start = cut; need = 0
    for lid, off in lines:
        if isinstance(off, str): s = prev_end[off.split(':')[1]] + 0.33
        else: s = start + off
        prev_end[lid] = s + gov[lid]; need = prev_end[lid] + 0.3
    k = math.ceil(need / BEAT - 1e-9); newcut = k * BEAT
    out.append((name, start, newcut, k)); cut = newcut
close_need = cut + 0.2 + gov['v30'] + 0.3
print('close needs at least', round(max(close_need - cut, 3.6), 2), 's; ca_close minimum 2.5 s')
for n, a, b, k in out: print(f'{n:10} {a:6.2f} -> {b:6.2f}  beat {k:3d}  dur {b-a:5.2f}')
tot = cut + 3.6
print('total with a 3.6 s close', round(tot, 2), ' (M10 range 70 to 75)')
```
