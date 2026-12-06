# ca15 trailer script r6: review R1, timing and rules

Reviewed: `docs/video/scripts/ca15_trailer_script_r6.md` (as at 12cacfa45) against `docs/video/recipes/ca-trailer-rules.md` (M and W in full, S2, S4, S5). 27 Nov 2026. This file is a review only: the script is not edited. Every figure below was recomputed by the script in the appendix from the cut points, the line texts and the caption strings, and from ffprobe and silencedetect on the cached clips. None is copied from the script's own tables.

**Result: 0 Blockers, 3 Majors, 9 minors.** The timing is sound. All eleven narrator lines and all six reserves clear both reads with no negative slack, the beats sum to 116 and 73.263 s, every caption and chip line is 28 characters or fewer, and every scale is in the allowed sets. The three Majors are a missing S2 check, an M5 gap on two voiced cast lines, and hardcoded kettle stand points that the NPC needs-stand change has moved.

## Findings

### Major

**M1. S2: no narrator line in the attacker's own voice.**
Rule S2 check: "The first half has at least two narrator lines in the imperative or first person from the attacker's side." Of the eleven lines, v40 is a claim about the course, v42 "Now you play the attacker." is second-person narration about the seat, and v41 "An attacker breaks in." is third person. None is an imperative or first-person line of the "Write the email as the supplier" kind. The only imperative anywhere in the file is Variant A's v45 "You play the attacker. Leave a stick.", and Variant A is not the default.
Evidence: the regex pass in the appendix finds no line starting with an attacker verb and none with "I" or "we".
Fix: rewrite v42 as an imperative and add a second attacker-voice line from the same seat. The 9a window is 3.79 s (gate 3.39 at lead 0.1), so only short lines fit. Candidates, counted with both reads: "Be the attacker. Leave a stick." (6 words, 1 stop, worst 3.42, over the 3.39 gate by 0.03 at lead 0.1; fits at lead 0.0, gate 3.49) and "Leave a stick." (3 words, 1.71). For two lines, give 9a one more beat from beat 11 (8 beats, 5.05 s; v46 gate 4.65 against worst 4.56, slack 0.09, which the script already allows for in its beat 12 fallback). Reserve for the longer line: "You're the attacker." (3 words, 1.71). Alternatively, take the second line from 9b's side with a chip rewritten as an imperative, though chips are not narrator lines and would not satisfy the check.

**M2. M5: two voiced cast lines have no burned caption in 16:9 and 1:1.**
M5: "Small burned captions on every voiced line, in all three aspects." The hook (Joanne, "The file share's crawling again.", 1.872 s) and 9b (Joanne, "Someone's dropped a memory stick. Whose is this?", 3.144 s) are voiced by laying a cached clip over a muted take. Section 3 burns both lines in 9:16 only and says "her bubble carries it" in 16:9 and 1:1. That is an exception the rule does not allow, and it is inconsistent: the 9:16 bubble is the same bubble, so if it carries the line there it needs no burn in 9:16 either. The rule header says an M fail blocks the render.
Evidence: section 3 "Burned captions" lists "Hook, 9:16 only" and "9b, 9:16 only"; section 4 table, "Caption" column.
Fix, either: (a) burn both lines in all three aspects, as `lines[]` entries with `\n` and `caption_breaks: true`, and check each 16:9 and 1:1 frame so the caption does not sit on the bubble (M11 concerns the game's subtitle bar, not a picture bubble, so doubling the text there is a design question, not a rule fail); or (b) ask AC0 to sign off the bubble as the caption in 16:9 and 1:1, and record that as a named exception in the script. If (b) is agreed, downgrade this to minor.

**M3. Kettle stand points: the NPC needs-stand change shifts every take that films the kettle pair.**
`282c2c08f`, `f58106c02` and `31cbad453` (in HEAD; landed on main in `3a82ae52e`, 27 Nov 02:08 to 02:56) make an NPC stand with the drawn feet at the item's floor base, and `useFrom` now names a side, not a tile distance. The ca15 kettle is `ca15_kettle`, `useFrom {dx 0, dy -1}`, so the stand point is the north side, 2 px plus up to 12 px in from the sprite's top edge. The old aim was one tile above the item's centre (y 192 in room coordinates). The kettle sprite is 26 x 41 px, so the new point is roughly y 217, about 25 px lower (an estimate from the sprite size, to be measured on the take). Needs moves also now arrive within 3 px, not 6.
What is affected:

| Take or shot | Why | State |
|---|---|---|
| `t11b_drop` (new; 9a, 9b) | cloned from `t11_red_drop_run.mjs`, which hardcodes `KETTLE_STAND = (14*32+320, 6*32)` and `STAND = (12.4*32+320, 6.3*32)` ("1.6 tiles west of the kettle stand point") and logs `kettleDist` against the old point. Joanne's position at the pick-up, her walk, the drop spot and every crop centre in the 9a and 9b rows move with it | Shifted |
| `t19_kettle_hook` (new; beat 1) | the pair stands at the new points. The spec distances (100 to 150 px from Joanne, 96 px face distance) are measured live, so they hold, but the crop and the "both face the kettle" frame check have to be re-measured | Shifted |
| `t11_red_drop_run` (existing; stand-ins and fallbacks for 1, 9a, 9b) | recorded 26 Nov 13:01, before the change. The footage is unchanged, and the fallback crops measured on it (cx 1220, 1240, 870, 940) stay valid for that footage. They do not carry over to a re-record | Not shifted, but do not re-record it |
| `t06_inbox_list`, `t09b_nilesh_noblame`, `t03*` | UI panels and a desk chat; no needs-driven NPC. Nilesh's desk keeps the old aim (`!obj.desk`) | Not shifted |
| `t06b`, `t09c`, `t16`, `t17` (new) | same, no NPC walking to an item | Not shifted |

Fix: in `t19` and `t11b`, drop the two constants and read the stand point at run time (`world.approachCell(kettleObject)`, or the live NPC positions once the pair has formed), and re-measure every cx and cy in the 9a, 9b and beat 1 rows on the new takes. If the old crops must hold, set `window.__needsLegacyApproach = true` before the NPCs path, which reproduces the old points, but then the footage shows NPCs standing further from the kettle than the shipped game does; I would not do that. The script's section 5 should say which of the two is chosen, so the 9a and 9b crop figures are not read as final.

### minor

**m1. A and B captions on one clip need two vo cues, and the script does not say how.**
v40, v41 and v34 each carry two timed captions (A and B). `CaVo.tsx` shows one cue at a time and burns `cue.caption ?? cue.text`; `lint-edit.mjs` forbids overlapping cues (line 426) and warns when the audio runs more than 0.3 s past its cue (line 420). So A and B must be two cues, the file on the first, caption only on the second, and the first will draw the lint warning. The `.srt` also splits one sentence into two entries. The script gives no cue ids and no split time.
Fix: add one sentence in section 3: cue ids `v40a`/`v40b` (and so on), the split taken from the clip's internal silence after voicing (v41: after "in."; v34: after "laptops."; v40: after "training"), `file` on the first cue only, and the lint warning accepted.

**m2. Beat 12 and the cast-clip tails: the figures are a little generous.**
Silencedetect on `f64426aacb79ea3a3f5a4e43833cd38c.mp3` puts the last speech at 6.943 s, so L (line start to end of speech) is 6.94, not "6.8 to 6.9". Against the 12-beat window (7.579 s, 0.2 s pre-roll) the line ends 0.436 s before the cut, not "0.44 to 0.61", and the headroom under the 7.08 limit is 0.14 s. It still passes the 0.3 s rule, but the freeze logic and the "measured L 6.8 to 6.9 s is inside it" note should quote 6.94. Separately, the 9b clip laid in at 0.05 s ends its file at 3.194 s, 0.04 s past the 3.158 s cut. The tail is silence (speech ends at 2.785 s, 0.323 s before the cut, so the 0.3 s rule passes by 0.023 s), but the clip must be cut at the shot's out point so that it does not run into the blue card, where v43 starts 0.1 s in.
Fix: restate L as 6.94 and the margin as 0.44; add "cut the clip at the shot's out point" to the 9b row.

**m3. Nilesh caption B breaks inside a phrase.**
M5: "Breaks fall between phrases, not inside one." B is `If the official way's slow,\ntell us rather than building\nyour own way round.` (27 / 28 / 19). The break between "building" and "your own way round" splits the verb from its object.
Fix: `If the official way's slow,\ntell us rather than\nbuilding your own way round.` (27 / 19 / 28). Both fit; checked in the appendix.

**m4. Beats 6 and 8: the preferred 16:9 zoom is probably unreachable.**
Row 6 prefers zoom 2 "only if the page still fits" a 540 px crop. On t03c the page was 508 px with 16 px spare, and the consequence text is now about 20 words longer (script section 9, row 1). At roughly 11 words a line that is two more lines, about 40 px (an estimate), which takes the page past 540 px. Beat 8 inherits the same test. The likely result is zoom 1 at 16:9, with the panel text small in a 1920 px frame, where the burned captions carry the beat.
Fix: state zoom 1 as the expected result and zoom 2 as the exception, and decide before recording whether to trim the consequence clause "so nobody could protect it or take it back" (the script offers this) so that zoom 2 survives. Either choice is a whole multiple, so M1 is met.

**m5. Take labels and entry states.**
Rows 5 to 8 call t16 a "retake" and rows 9a and 9b call t11b a "retake", but neither is on disk (`~/video-takes-local/ca15/takes/`) or in `tools/video/takes/ca15/`. None of the six new takes (t19, t17, t16, t11b, t06b, t09c) has a script on the branch yet; section 6 correctly lists all six as new. t19 and t17 give no start state: t17 says "kiosk open on the Brief" without saying fresh game, flags or the `--set` line, and t19 says "ops room" where the room is `open_plan` (`room_tarrowby_open_plan`, erb :1523; "ops" appears only in `ca15_ops_pc`). The other four name their entry by reference (t16 "Fresh game", t11b "the t11 opening", t06b "the t06 script", t09c "t09b's seeding"), which is enough.
Fix: relabel rows 5 to 9b "new take"; give t17 and t19 an entry line in the form of the t06 header (new game, `--set` flags, start room); say `open_plan`.
All named existing takes do exist: t11_red_drop_run, t06_inbox_list, t09b_nilesh_noblame, t03_choices_reveal, t03b_choices_hold, t03c_flip_one, t08_nilesh_ask, t10_worldbeat_panel.

**m6. W4 is not mentioned where v40 replaces v1.**
W4: "The opening line stays 'Hacktivity Cyber Aware: Security awareness training you can play.' unless the owner changes it for the batch." The script swaps it for v40 under S4's allowance to open the trailer, and owner question 2 covers that. Question 2 names S4 but not W4, and it does not say the rule's cached v1 clip is given up or that the brand name is first spoken at the close. Section 3's "Cached clips reused: none" is correct (no r6 line matches any cached text); v1 (Sulafat_v2, 5.112 s, not the older 5.016 s clip in `Sulafat/trim/`) survives only as the v40 reserve.
Fix: add "W4" to question 2 and name the v2 clip as the reserve's source.

**m7. The thinnest gates sit on four lines, and the reserves have a limit.**
Slack at 0.57 s a word: v34 0.12, v41 0.22, v40 0.28, v30 0.28; all others 0.42 or more. All pass M3. Cached clips with a colon run 0.56 to 0.67 s a word (v1 0.57, old v1 0.63, v1c 0.67, v11 0.58, v8 0.56), so v30 could land above 0.57. v30r still clears up to about 0.655 s a word, but v30r is only one word shorter. At 0.60 s a word, v34 (6.0 against 5.82) and v41 (6.0 against 5.92) and v40 (6.6 against 6.55) all go over, and v40's only reserve drops the S4 line. Plain cached lines run 0.27 to 0.49 s a word, so the forecast is comfortable; this is a note on the order of work, not a fail.
Fix: voice v40, v30, v34 and v41 with their reserves in the first run and measure before anything else is recorded or cut, as section 3 already says. Do not wait for the full set.

**m8. t06 fallback window starts before its `list` mark.**
Section 5, beat 11 fallback: "t06 in 2.20, out 6.62". `t06_inbox_list.trimmed.markers.json` has `list` at 2.767 s and `row_usb` at 6.773 s. The window opens 0.57 s before the list mark, so frames 2.20 to 2.77 may show the intro page or the transition, and the `hideText` CSS hides only the "Risky shortcuts stopped" badge, not the counter or the verb row (the take script never presses a verb, but shows no check that the verb row is absent). The script boxes the counter only.
Fix: check frames 2.20 to 2.77 and say what they show. If the intro page is there, the clean window is `list` + 0.1 to `row_usb` (2.87 to 6.77 s, 3.9 s, 6 beats), and v46r then misses its gate by 0.03 s (3.42 against 3.39), so the fallback would need a shorter line as well.

**m9. M9 and S6: the narrated choice cards rest on a reading of "verdict buttons".**
M9: "none while verdict buttons are on screen". v32 and v34 play over the two option cards in beats 5 and 7, with the options on screen until the pick. The script argues these are unscored choices (`consequence-sandbox.js` header: "Nothing is scored and nothing says which option is the safe one"), which is correct in the code, but the rule's wording is about verdict buttons and S6 treats a "choice list" as a thing to show. The reading is sensible and matches S1 (a narrator speaks over every selling beat); it needs the owner's or AC0's yes once, in writing.
Fix: add one line to the rules-in-force list: "Option cards are not verdict buttons; AC0 to confirm". S6 itself passes: the script names both items and says why a reasonable person could pick wrongly.

## Checks that pass

| Check | Result |
|---|---|
| Beat sum | 6+11+11+5+8+10+10+8+6+5+4+9+12+11 = 116 beats, 29 bars, 73.263 s; inside 70 to 75 (M10). Every cut is on a whole beat. The music window start 37.442 s is bar 14.0 from the grid's first downbeat, and the "drop" section at 55.126 s is exactly 37.442 + 28 beats (the cut into the red card) |
| Narrator lines against gate (M3) | 11 of 11 pass both reads, no negative slack; at most 1.58 w/s (limit 3.0); every line ends 0.42 s or more before its cut. Slack: v40 +0.28, v30 +0.28, v31 +0.48, v32 +0.56, v41 +0.22, v34 +0.12, v35 +0.56, v42 +0.54, v43 +0.42, v46 +0.72, v44 +1.42 (the script's 5.76 s cached-analogue figure gives +0.79) |
| Reserves (M4) | all six pass with the script's own wording; slack +0.85, +0.79, +0.69, +1.11, +1.86, +3.13 (v44r by the rate read; about 2.0 on the cached CTA length). The reserve for v40 is the cached v1 (5.112 s, gate 6.45 at lead 0.2, +1.34) |
| Word counts and stops | match the script's hand counts: 85 narrator words; v30 and v34 and v41 and v46 one stop each; v44 two |
| Captions | longest line 28 (Nilesh B, line 2); all others 27 or fewer. Each narrator caption joins back to its spoken text (v40, v30, v32, v34, v35, v41, v46); the two Nilesh captions join to the ink line. Cards (17, 14, 19, 17), the "Also inside:" label (12), the three chips (20, 9, 17), the plate (25) and every seat chip are 28 or fewer |
| M6, M7, M11 | cast-line shots (hook 9:16, 9b 9:16, beat 12) use `\n` in `lines[].text` with `caption_breaks: true` and no `speaker`; narrator captions use `vo[].caption`; beat 12 masks the game's subtitle bar; v43 and v44 take `caption: false` |
| M9, no dashes | no narrator line overlaps a cast line (v42 ends 0.84 s before the cut into 9b; Joanne's clip starts 0.05 s in; the hook clip ends 1.16 s before its cut). No em or en dash in any VO line or reserve |
| M1, M2 scales | every row's three values are in the sets (16:9 and 1:1: 1, 2, 3; 9:16: 0.5625, 1.125, 1.6875), fallbacks included; every cx and cy fraction times 1920 or 1080 is a whole pixel to within 0.04; no push-in or `zoomTo`. Beat 12 sits at 1 / 1.125 / 1 |
| W1, W2, W3, W5, W6, W7 | no "Break Escape", cybersecurity or US spellings in any trailer text. W3: "Learn on Hacktivity.co.uk" is exact in v44, v44r and the plate, and the last words of v44. No variable text in VO. No rule in the script header forbids the lesson |
| S2 banned words | none of audit, authoris, booked, test, scope, red team, pen test, exercise, engagement, assessment, simulated in any VO, caption, chip, tab or card. The takes carry an assert against them. The Brief's first sentence ("authorised exercise") is hidden by t17, and the rest of the brief (erb :657) holds none of the words |
| S4 | exactly one line starts "The only" (v40, the fixed episode wording); it is a claim about the course; it is not the topic line or the lesson. At the open, not late, which S4 allows if the late slot fails its gate and the script says so (question 2). The late slot does fail: 14 words, one stop, rate read 7.98 s against a 6.55 s gate; it would need 14 beats (8.44 s gate) |
| S5 | row present, three chips (20, 9, 17), text-only, on the close from 1.5 s in (5.45 s), no VO, no vo cue refers to it, stacked one to a line in 9:16. Cited lines checked: erb :595 (group chat), :629 and :445 and :379 (free app), :764 and :529 (approved way). No chip repeats the lesson |
| Cached clip reuse | no r6 line matches any text in the 30 cached ca15 narrator clips (`vo/Sulafat*`, from the r1 to r5 edit lists). Reused: v1 only, as v40's reserve. The cast clips exist in `tts_cache/ca15_shadow_it/`: hook 1.872 s (speech 0 to 1.628), 9b 3.144 s (0 to 1.642 and 2.153 to 2.785), Nilesh 7.368 s (0.176 to 6.943) |
| S1 (4 s) | no silent run longer than 2.6 s on a forecast at the cached median 0.42 s a word; the longest is the end card (2.55 s) |
| Takes named | see m5; all existing takes found, the six new ones listed |

## Needs-stand drift, by shot (the item the brief asked to be marked)

| Beat | Take | Marked |
|---|---|---|
| 1 hook | t19_kettle_hook (new) | SHIFTED: re-measure; stand-in t11 37.20 to 40.99 is old footage and unaffected |
| 9a | t11b_drop (new) | SHIFTED: hardcoded `KETTLE_STAND` and `STAND` in the t11 base script (m3 above, M3) |
| 9b | t11b_drop (new) | SHIFTED: Joanne's position and the bubble's anchor move; crop centred on her re-measured |
| 9a, 9b fallbacks | t11_red_drop_run (existing) | not shifted (recorded before the change) |
| 3, 5 to 8, 11, 12 | t17, t16, t06b, t09c | not shifted |

## Outside this review's scope, noted

T1 says the topic line plays "over footage of the thing, never over a brief panel". Beat 3 plays over the kiosk Brief (take t17). The script argues this in owner question 3 and offers a chapter-card alternative. Left for the sell review.

## Appendix: check script

Run from the worktree root. It reads the repo and `~/video-takes-local/ca15/`, writes nothing.

```python
#!/usr/bin/env python3
"""Independent timing and rule check for docs/video/scripts/ca15_trailer_script_r6.md.
Run from the worktree root:  python3 ca15_r6_check.py
All inputs are typed in below from the script's cut points, line texts and caption strings; none of the
script's own tables (gate, slack, worst) are read."""
import json, re, glob, os, subprocess, datetime
B = 60 / 95
HOME = os.path.expanduser('~')
TAKES = f'{HOME}/video-takes-local/ca15/takes'
VO = f'{HOME}/video-takes-local/ca15/vo'

# 1. beats ----------------------------------------------------------------------------------------
beats = [('1 hook',0,6),('2 open',6,17),('3 topic',17,28),('4 red card',28,33),('5 email',33,41),('6 email cost',41,51),
         ('7 device',51,61),('8 device cost',61,69),('9a attacker',69,75),('9b found',75,80),('10 blue card',80,84),
         ('11 inbox',84,93),('12 nilesh',93,105),('13 close',105,116)]
print('== beats'); tot = 0
for n,a,b in beats:
    assert a == tot; tot = b
    print(f'{n:14s} b{a:>3}-b{b:<3} {a*B:7.3f}-{b*B:7.3f} dur {(b-a)*B:5.2f}')
print('sum of beat lengths', sum(b-a for _,a,b in beats), 'beats =', round(116*B,3), 's; 70<=len<=75:', 70 <= 116*B <= 75, '; bars', 116/4)
g = json.load(open('tools/video/edits/music/guitar_motif_75.json'))
start = 37.442; bar = 4*g['beat_period']
print('music start is a bar line:', round((start-g['first_downbeat'])/bar,3), '; drop section at', [s['t'] for s in g['sections'] if abs(s['t']-(start+28*B))<0.05], 'vs b28 at', round(start+28*B,3))

# 2. narrator lines -------------------------------------------------------------------------------
# id, text, window beats (start,end), lead
L = [('v40',"The only security awareness training where you play the attacker first.",(6,17),0.1),
     ('v30',"Shadow IT: the shortcuts staff take that IT doesn't know about.",(17,28),0.1),
     ('v31',"The official way's slow.",(28,33),0.1),
     ('v32',"Client files go to a personal inbox.",(33,41),0.2),
     ('v41',"An attacker breaks in. IT never knew the copy existed.",(41,51),0.1),
     ('v34',"Unknown devices plugged into work laptops. Even a USB stick.",(51,61),0.2),
     ('v35',"Its program copies every folder in reach.",(61,69),0.2),
     ('v42',"Now you play the attacker.",(69,75),0.1),
     ('v43',"Now you defend.",(80,84),0.1),
     ('v46',"This time, a stick arrives in your post.",(84,93),0.1),
     ('v44',"Play the attacker, then the defender. Learn on Hacktivity.co.uk.",(105,116),0.1)]
R = {'v30r':("Shadow IT: shortcuts staff take that IT doesn't know about.",'v30'),'v41r':("Someone breaks in. IT never knew the copy existed.",'v41'),
     'v34r':("Unknown devices get plugged in. Even a USB stick.",'v34'),'v42r':("You play the attacker.",'v42'),
     'v46r':("A stick arrives in your post.",'v46'),'v44r':("Play both sides. Learn on Hacktivity.co.uk.",'v44')}
def reads(t):
    w = len(t.split()); body = t.rstrip('.!?')
    stops = len(re.findall(r'[.,:;?!](?=\s)', body))
    return w, stops, w*0.495 + 0.3*stops, w*0.57
print('\n== narrator lines (gate = window - lead - 0.3)')
info = {}
for i,t,(a,b),lead in L:
    W = (b-a)*B; gate = W-lead-0.3; w,s,sr,rr = reads(t); worst = max(sr,rr)
    info[i] = dict(a=a,b=b,W=W,lead=lead,gate=gate,worst=worst,words=w)
    flag = 'OK ' if worst <= gate else 'OVER'
    print(f'{i:4s} {w:2d}w {s}stop win {W:5.2f} gate {gate:5.2f} stops {sr:5.2f} rate {rr:5.2f} slack {gate-worst:+5.2f} w/s {w/W:4.2f} '
          f'ends {a*B+lead+worst:6.2f} cut {b*B:6.2f} margin {b*B-(a*B+lead+worst):5.2f} {flag}')
print('narrator words', sum(len(t.split()) for _,t,_,_ in L))
print('-- reserves (same window and lead)')
for r,(t,base) in R.items():
    x = info[base]; w,s,sr,rr = reads(t); worst = max(sr,rr)
    print(f'{r:5s} {w}w {s}stop worst {worst:5.2f} gate {x["gate"]:5.2f} slack {x["gate"]-worst:+5.2f}')
# 3. cached clip rates ----------------------------------------------------------------------------
def dur(f): return float(subprocess.run(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',f],capture_output=True,text=True).stdout.strip() or 0)
cached = {}
for e in sorted(glob.glob('tools/video/edits/ca15_trailer_r*.json')):
    for c in json.load(open(e)).get('vo',[]):
        f = c.get('file','')
        if os.path.exists(f): cached[(c['id'],c['text'])] = dur(f)
print('\n== cached narrator clips (all ca15 edit lists): words, seconds, s/word, stops read, rate read')
rates = []
for (i,t),d in sorted(cached.items()):
    w,s,sr,rr = reads(t); rates.append(d/w)
    print(f'{i:6s} {w:2d}w {d:5.3f}s {d/w:4.2f}/w stops {sr:4.2f} rate {rr:4.2f}  {t[:60]}')
print('s/word min %.2f max %.2f' % (min(rates),max(rates)))
texts = {t for (_,t) in cached}
print('r6 lines identical to a cached clip:', [i for i,t,_,_ in L if t in texts] or 'none')

# 4. captions -------------------------------------------------------------------------------------
caps = {'hook9x16':"The file share's\ncrawling again.",'v40A':"The only\nsecurity awareness training",'v40B':"where you play\nthe attacker first.",
 'v30':"Shadow IT:\nthe shortcuts staff take\nthat IT doesn't know about.",'v31':"The official way's slow.",'v32':"Client files go\nto a personal inbox.",
 'v41A':"An attacker breaks in.",'v41B':"IT never knew\nthe copy existed.",'v34A':"Unknown devices\nplugged into work laptops.",'v34B':"Even a USB stick.",
 'v35':"Its program copies\nevery folder in reach.",'v42':"Now you play the attacker.",'9b9x16':"Someone's dropped\na memory stick.\nWhose is this?",
 'v46':"This time, a stick\narrives in your post.",'nilA':"That's shadow IT for you.",'nilB':"If the official way's slow,\ntell us rather than building\nyour own way round.",
 'card red':"Take the shortcut",'card blue':"Now you defend",'close1':"Play the attacker ·",'close2':"Then the defender",'also':"Also inside:",
 'chip PERSONAL GROUP CHATS':"PERSONAL GROUP CHATS",'chip FREE APPS':"FREE APPS",'chip THE APPROVED WAYS':"THE APPROVED WAYS",'plate':"Learn on Hacktivity.co.uk",
 'chip WHAT IS SHADOW IT?':"WHAT IS SHADOW IT?",'chip A VISITORS USB':"A VISITOR'S USB STICK",'chip NO LABEL':"NO LABEL, NO NOTE",'chip KINDNESS':"KINDNESS DOES THE WORK",
 'chip SIX MONTHS LATER':"SIX MONTHS LATER",'chip PERSONAL EMAIL':"PERSONAL EMAIL",'chip IT SERVICE DESK':"IT SERVICE DESK",'chip YOUR INBOX':"YOUR INBOX",'chip THE OFFICE':"THE OFFICE"}
print('\n== caption/chip/card line lengths (limit 28)')
for k,v in caps.items():
    ls = [len(x) for x in v.split('\n')]
    print(f'{k:26s} {ls} {"OVER" if max(ls)>28 else ""}')
join = lambda *k: ' '.join(x.replace('\n',' ') for x in k)
txt = {i:t for i,t,_,_ in L}
for name,c,i in [('v40',join(caps['v40A'],caps['v40B']),'v40'),('v30',join(caps['v30']),'v30'),('v41',join(caps['v41A'],caps['v41B']),'v41'),
                 ('v34',join(caps['v34A'],caps['v34B']),'v34'),('v35',join(caps['v35']),'v35'),('v46',join(caps['v46']),'v46'),('v32',join(caps['v32']),'v32')]:
    print(f'caption words = spoken text for {name}:', c == txt[i])
# nilesh caption words vs ink line
print('Nilesh A+B equals ink line:', join(caps['nilA'],caps['nilB']) == "That's shadow IT for you. If the official way's slow, tell us rather than building your own way round.")

# 5. text rules -----------------------------------------------------------------------------------
alltxt = ' | '.join([t for _,t,_,_ in L] + [t for t,_ in R.values()] + list(caps.values()))
print('\n== text rules')
print('dashes in VO:', [i for i,t,_,_ in L if re.search('[–—]|\\s-\\s',t)] or 'none')
print('S2 words in trailer text:', re.findall(r'audit|authoris|booked|\btest|scope|red.?team|pen.?test|exercise|engagement|assessment|simulat',alltxt,re.I) or 'none')
print('T8 / game furniture:', re.findall(r'\bpack\b|tracker|session note|swap shop|\bflip\b|your call|\bdrop\b',alltxt,re.I) or 'none')
print('Break Escape / US spelling:', re.findall(r'Break Escape|cybersecurity|color|organi[sz]ation',alltxt) or 'none')
print('W3 string in v44, v44r, plate:', all('Learn on Hacktivity.co.uk' in x for x in [txt['v44'],R['v44r'][0],caps['plate']]), '; v44 ends with CTA:', txt['v44'].endswith('Learn on Hacktivity.co.uk.'))
print('lines starting "The only":', [i for i,t,_,_ in L if t.startswith('The only')])
print('imperative or first-person attacker lines in narrator VO:', [i for i,t,_,_ in L if re.match(r'(Leave|Write|Build|Send|Plant|Drop|Pick|Be)\b|.*\b(I|we)\b',t)] or 'none')

# 6. scales ---------------------------------------------------------------------------------------
ok = {'16:9':{1,2,3},'1:1':{1,2,3},'9:16':{0.5625,1.125,1.6875}}
shots = {'1 t19':(2,1.6875,2),'1 stand-in':(1,0.5625,1),'3':(2,1.125,1),'3 alt':(1,1.125,1),'5':(1,1.125,1),'6':(2,1.125,1),'6 alt':(1,1.125,1),'7':(1,1.125,1),
         '9a t11b':(2,1.6875,2),'9a t11 fb':(2,1.6875,2),'9b t11b':(2,1.6875,2),'9b fb':(1,0.5625,1),'11':(1,1.125,1),'12':(1,1.125,1)}
print('\n== scales'); bad = [k for k,(a,b,c) in shots.items() if a not in ok['16:9'] or b not in ok['9:16'] or c not in ok['1:1']]
print('all in the allowed sets:', not bad, bad)
cxs = {'t17/9:16 cx':960,'9a fb 16:9':1220,'9a fb 9:16':1240,'9a fb 1:1':870,'9b fb 1:1':940,'12 9:16':1228,'12 1:1':1238,'hook fb 1:1':1100,'cy 9a':616}
print('fractions x source width are whole:',{k:v for k,v in {'0.6354':0.6354*1920,'0.4531':0.4531*1920,'0.4896':0.4896*1920,'0.6396':0.6396*1920,'0.6448':0.6448*1920,'0.5729':0.5729*1920,'0.5704 cy':0.5704*1080}.items()})

# 7. cast clips -----------------------------------------------------------------------------------
print('\n== cast clips')
tc = 'tts_cache/ca15_shadow_it/'
for n,h in [('hook Joanne','feba2d607d58151d92fde440a24a6968'),('9b Joanne','570745991c46ff0775faec32350e5944'),('12 Nilesh','f64426aacb79ea3a3f5a4e43833cd38c')]:
    d = dur(tc+h+'.mp3')
    sil = subprocess.run(['ffmpeg','-i',tc+h+'.mp3','-af','silencedetect=noise=-40dB:d=0.12','-f','null','-'],capture_output=True,text=True).stderr
    print(n, 'len', d, re.findall(r'silence_(start|end): ([\d.]+)',sil))
W9b = 5*B; print('9b: speech ends 0.05+2.785 =', round(0.05+2.785,3), 'cut', round(W9b,3), 'margin', round(W9b-0.05-2.785,3), '; file end', round(0.05+3.144,3), '(tail past cut)')
W12 = 12*B; print('12: pre-roll 0.2 + speech end 6.943 =', round(0.2+6.943,3), 'cut', round(W12,3), 'margin', round(W12-0.2-6.943,3), '; L (line_start to speech end) 6.943 vs script 6.8-6.9, limit', round(W12-0.2-0.3,2))
print('hook: clip at 1.0 + speech end 1.628 =', 2.628, 'cut', round(6*B,3), 'margin', round(6*B-2.628,3))

# 8. takes ----------------------------------------------------------------------------------------
print('\n== takes named')
have = {os.path.basename(f).split('.')[0] for f in glob.glob(TAKES+'/*')}
for t in ['t11_red_drop_run','t06_inbox_list','t09b_nilesh_noblame','t03b_choices_hold','t03c_flip_one','t03_choices_reveal','t08_nilesh_ask','t10_worldbeat_panel']:
    print(f'{t:22s}', 'on disk' if t in have else 'MISSING')
for t in ['t19_kettle_hook','t17_brief','t16_shortcuts','t11b_drop','t06b_inbox_list','t09c_nilesh_tell_it']:
    print(f'{t:22s}', 'ON DISK' if any(h.startswith(t) for h in have) else 'not on disk (new)', '| script on branch:', os.path.exists(f'tools/video/takes/ca15/{t}.mjs'))

# 9. S1 silence gaps (forecast at the cached median s/word, stops read at the cached median) -------
import statistics
med = statistics.median(rates)
ev = []
for i,t,(a,b),lead in L:
    w,s,sr,rr = reads(t); d = w*med + 0.25*s
    ev.append((a*B+lead, a*B+lead+d, i))
ev += [(1*B*0+1.0, 2.63, 'hook Joanne'), (75*B+0.05, 75*B+0.05+2.835, '9b Joanne'), (93*B+0.2+0.176, 93*B+0.2+6.943, 'Nilesh')]
ev.sort(); print('\n== longest silent runs (forecast at median %.2f s/word)'%med)
prev = 0.0
for s,e,i in ev:
    print(f'{prev:6.2f} -> {s:6.2f}  gap {s-prev:4.2f}  before {i}'); prev = max(prev,e)
print(f'{prev:6.2f} -> {116*B:6.2f}  gap {116*B-prev:4.2f}  end')

# 10. needs-stand drift ---------------------------------------------------------------------------
print('\n== needs-stand change vs takes')
c = subprocess.run(['git','log','-1','--format=%H %cI','282c2c08f'],capture_output=True,text=True).stdout.split()
print('stand change 282c2c08f committed', c[1:], '; in HEAD:', subprocess.run(['git','merge-base','--is-ancestor','282c2c08f','HEAD']).returncode==0)
for t in ['t11_red_drop_run','t06_inbox_list','t09b_nilesh_noblame']:
    f = f'{TAKES}/{t}.trimmed.mkv'; print(t, 'recorded', datetime.datetime.fromtimestamp(os.path.getmtime(f)).isoformat(timespec='minutes'))
```
