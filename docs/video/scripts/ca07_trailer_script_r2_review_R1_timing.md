# ca07 trailer script r2: review R1 (timing and rules)

Script: `docs/video/scripts/ca07_trailer_script_r2.md` (70.3 s), against `docs/video/recipes/ca-trailer-rules.md` (M and W in full, S2, S4, S5). Reviewer: Sonnet. 27 Nov 2026. Review only, the script is not edited.
Method: own check script (Appendix A) over the VO table, the beat table and the caption lists; markers from `~/video-takes-local/ca07/takes/*.trimmed.markers.json`; `silencedetect` at -40 dB on `t01_graham_call.trimmed.mkv`; frame grabs from `t02_attack_run.trimmed.mkv`. The sell/truth pass (R1_sell) is separate and not covered here.

**Totals: 1 Blocker, 4 Major, 9 minor.**

What passes: beat sum 3.4+5.5+7.0+3.0+4.2+5.8+4.0+6.4+5.2+7.4+7.6+7.0+3.8 = 70.3 s (inside 70 to 75); track end 161.73 s of 168.56 s. All eleven narrator gates pass on the 0.57 s/word and stops reads with the longer governing, except v1 as tabled (see m2). Words per second at most 1.76 (limit 3.0). All five reserve lines pass with 1.04 s or more. No dashes in VO. Every caption, chip and card line in the script is 28 characters or fewer (60 segments checked; the one hit is a source quotation, not trailer text). No S2 words, no "Break Escape", no W1 hits in the trailer's own text. Narrator captions are in `vo[].caption`, cast captions use `caption_breaks` with no speaker (M6, M7). Scales are 1/1.125/1 and 2/1.125/2 (M1, M2), no push-ins. No narrator over a cast line once the cast audio is placed correctly (M1 below). No verdict buttons in any shot. S4 line present once, late, exact wording. S5 row present, three chips, each 20 to 21 characters, none spoken.

## Blocker

**B1. The topic shot cannot be cut as written, in any aspect.**
Beat 3 takes `t04_finance_line.listonly` "1.5 to 8.5 s" and says "list held 8 s". In that take the list appears at 7.385 s and is held to 15.385 s (take 15.90 s). Read as trimmed seconds, 1.5 to 8.5 shows the kiosk opening (2.1 to 2.8), the Defend panel (4.0), the intro card (6.17) and only 1.1 s of list. Read as seconds from the `list` mark it is 8.885 to 15.885, which runs 0.015 s short of the take's last frame and needs the unit stated.
For 9:16 and 1:1 the script names `t04b` as the narrow list-only twin. No such take exists: `t04b_finance_line_narrow` is run B, with the list from 7.327 s only until 11.497 s (4.17 s, not 7.0 s), then it opens the genuine Ravinder card (row_open 11.497, card frame 12.998). A 7.0 s window on it shows the genuine card, which the script's own never-on-screen list bans.
Fix: (1) state the 16:9 window in trimmed seconds: 7.5 to 14.5 (list 0.1 s settled, 7.0 s long, 0.9 s of take left). (2) Record `t04c_finance_line_narrow_listonly`: `t04_finance_line.mjs` already has `CA07_LIST_ONLY=1` (8 s hold, no row opened); run it with the narrow flag. Same seed as t04. Add it to the Takes table as a new take. (3) Frame-check the three-row crop for the header count; the take hides `.aw-team-tally`, which I could not confirm covers the "0 of 5 sorted" line (the list has five rows, not three, per the take's own assertion).

## Major

**M1. G1 and G2 audio is placed from the wrong mark, so the hook is 0.20 s from its cut.**
The script takes "G1 audio start (5.539)" from `bark1_start`, which is the bark trigger. In `t01_graham_call` the audio starts later: `audio-start` 6.119 (clip 2.68 s) and `silencedetect` speech 6.24 to 8.44. With the hook window 5.24 to 8.64: speech 1.00 to 3.20 s in shot (script says 0.30 to 2.98), 0.20 s clear of the cut at 3.4 and 0.28 s clear of v1 at 3.48. Both under the 0.3 s rule (M3, M9). The first 1.0 s of the hook is silent, and burned-caption times set from the script's numbers would appear 0.7 s early.
G2: `audio-start` 11.365, speech 11.59 to 17.73 by `silencedetect` (marker `audio-end` 18.133 is the end of the 6.76 s clip). Office window 10.82 to 18.22: speech 0.77 to 6.91 s in shot, 0.49 s clear of the cut. That passes on `silencedetect`; it would be 0.09 s on the clip end, so the script's "audio 11.117 to 17.877" is wrong either way. The three timed captions need the real onsets (first speech 11.59; internal gaps at 12.72, 13.16, 15.30, 16.73).
Fix: hook window 5.94 to 9.34 (speech 0.30 to 2.50, gate 0.90 to the cut, 1.0 to v1). Office window 11.29 to 18.69 (speech 0.30 to 6.44, gate 0.96; 7.4 s kept; the choice-menu bubble ends 18.914 and the `!` appears at about 19.0, so 18.69 is clear). Rewrite the cast-lines table from `silencedetect`, not from bark marks. If `t01` is retaken for the needs-stand check (see Takes), take these numbers from the new marks.

**M2. The build window shows the seeded "Authorised exercise" row and the account name, and never shows the From field filling.**
Beat 5 is `t02_attack_run` 23.44 to 27.64. From the markers: `mail-open` 23.439, `compose` 25.697, `slot1` 29.610 (name), `slot2` 32.908 (address). So 23.44 to 25.70 is the inbox list, which holds one row "Red team lead 09:04 Authorised exercise: Brightwell..." and the header "Red-team analyst <analyst@brig..." (frame grab at 24.2 s). That is an S2 hit the script says "must be out of the window". 25.7 to 27.64 is an empty composer. The beat's own description, "From filling in as the chief executive", happens 29.6 to 32.9.
Fix: window 29.0 to 33.2 (4.2 s; name filled 0.6 s in, address 3.9 s in, the From picker open before). Same shape in `t02b`: 27.0 to 31.2 (`slot1` 27.482, `slot2` 30.598). Frame-check that the header row (y 86) and the red-flag lines are outside the 2x window. Never use the mail-open to compose stretch.

**M3. The `lands` out-point is 0.08 s past the flip, and `t02b` has no window at all.**
Window 39.89 to 45.69 against `mail-closed` 45.603 and `flip-up` 45.610 (frame at 45.6: the "Now it lands on you" panel over the room). So the last 0.08 s (two or three frames) is the next scene, and the result panel is gone before the cut. The table also gives only `t02` times for the `t02b` narrow take used in 9:16 and 1:1; `t02b` marks are offset (send 38.549, landed 38.556, mail-closed 43.112, flip-up 43.141). Reusing the `t02` times on `t02b` would land on the wrong frames from the start of build onward.
Fix: `t02` window 39.74 to 45.54 (send 1.35 s in, 0.06 s clear of `mail-closed`; 5.8 s kept). `t02b` window 37.20 to 43.00 (send 1.35 s in, 0.11 s clear). Pin the out-point by frame at 45.50 and 43.00.

**M4. The two-stage close card is not what `CaClose` renders.**
Beats 12 and 13 are "`ca-close` stage 1 ... stage 2", with an "Also inside:" row and chips, 7.0 s then 3.8 s, the title staying put. `tools/video/remotion/src/components/CaClose.tsx` (read): one animation (halves slide in, shrink to the mark, name, Hacktivity line or plate, tagline), timing stretched from a 3 s default, fields `{ name, tagline, hacktivity, cta, wordmark }`. No chip row, no "also inside" field, no stage split (grep for chips in `remotion/src` finds only the seat chips). Two consecutive `ca-close` shots would replay the slide-in twice; one shot of 10.8 s would stretch every phase. `ca15_trailer_script_r6.md` lists the chip row as "card text change", so it is known to be new work.
Fix: add to the script's notes that a `CaClose` change is needed (an `alsoInside` array of up to three strings plus a `timing` override so the chips appear at 0.0 s and the plate at 7.0 s, with the title fixed), and give it its own line in the owner questions. Without it the close cannot be rendered as scripted. Recommend one `ca-close` shot of 10.8 s with `timing` seconds.

## minor

**m1. Needs-stand: takes that may shift.** All the takes predate the stand change (commits 282c2c08f 02:08 and 3a82ae52e 02:56 on 27 Nov; takes recorded 23 Nov). Affected by file: `t01_graham_call` (hook, office), the only room shots in use. The frame shows the coffee station and water cooler at the lower right and a staff member in a white shirt crossing the room right of centre during both windows; `kit_gwen_pritchard` has caffeine decaying at 30 a minute (urgent at 50, start 65) with home at tile 3,3, so she heads for the station early in a take. I could not confirm that figure is Gwen. `t02_attack_run` and `t02b` room frames (first 4 s, last 2 s) are not used in the cut. `t04_*` and the new `t05_*` are panel-only. Recommendation: retake `t01` on the current build (about 20 s) and recompute M1's numbers from the new marks; it costs one short take and removes the question.

**m2. v1 gate is tabled as 0.29 s.** Start 3.5 gives 0.288 s (check script: FAIL). The note applies the fix (start 3.48, 0.308 s) but the table cell and the "Pass" column say "see note". Put 3.48 in the table. With the hook corrected (M1), v1 also clears the hook speech by 0.98 s.

**m3. Beats are not on the beat grid (M10).** The script defers snapping to the edit stage, as ca16 r2 does. The beat table gives no beats. Quiet Reflection is 142.4 bpm (0.4213 s). Offsets of each cut to the nearest beat, in ms: 38, 61, 101, 51, 64, 162, 47, 127, 150, 88, 105, 58, 49. Cuts 6 (28.9 s), 8 (39.3), 9 (44.5) are the worst. Fix: add a column of the snapped times, or state in the header that M10 is waived for this round and snapping moves each cut by at most 0.21 s (gates then need re-running: the thinnest are v24 0.38 and v26 0.44).

**m4. T9 figure counts only part of the email footage.** "Research plus builder footage: 4.2 s" counts beat 5. Beat 6 (`lands`, 5.8 s) is the same email client, so the email client is on screen for 10.0 s against the 6 s guide. Say which counts, or shorten `lands` to 4.2 s and give 1.6 s to the voicemail.

**m5. The game's speech bubble doubles the burned caption in the hook and office shots (M11).** In `t01` the in-world bubble over Graham carries the same words, from `bubble-start` 5.536 to `bubble-end` 10.687, and 11.084 to 18.914. At zoom 1 it is small, and at 9:16 1.125 it is not readable, but at 16:9 the doubling is visible. The script says "game bar masked", which is not what the take has. State whether the bubble is masked or accepted.

**m6. v28 and v29 are not cached, and v29 is unmeasured.** I searched all `vo` JSON under `~/video-takes-local` for "The only security awareness" and for the exact text "Learn on Hacktivity.co.uk."; no match. ca16's `v28` and `v29` are different lines. The script says "to voice once for the batch", which is honest. The gates assume 2.40 s for v29 (3 words, a planning figure). Record the largest clip each trailer can take: v28 at most 6.5 s here (59.7 to 66.2); v29 at most 3.2 s (66.8 to 70.0). The batch clip must fit the tightest trailer.

**m7. "Also inside" chip "Bank-change requests" overlaps the cut.** Graham's G2 line is about Ashcarr Haulage changing bank. S5 says no chip repeats the featured lesson. The chip is a different lesson (a safe bank change, def `:251` and `:265`) but a viewer reads it as the same. Sources I opened: def `:84` has "Caller ID can be faked, so the number on the screen alone doesn't prove who is calling" (confirmed); def `:251` subject "Marsh End Eggs: new bank details (confirmed by phone)" (confirmed); att `:421` (confirmed). Consider "Fake supplier changes" or swap for "Calm requests, no rush" only if the sell review agrees.

**m8. "Episode text changes requested" misses `scopeNote`.** att `:358` carries "Authorised exercise ... In scope: ..." and the episode runner prints it in the panel (`episode-runner-minigame.js:848`, `:869`). The script keeps panels out of frame, so there is no hit, but add the line to the table so the wording is changed with the others.

**m9. The new take `t05_cloned_card` has no timing check against its hold.** Beat 8 needs 6.4 s of card and beat 9 needs 5.2 s; the take holds 7.5 s and 6.5 s, which leaves 1.1 s and 1.3 s of spare each. Fine, but mark the in-point 0.3 s after the `card-open` mark (the card animates in), and state it. Entry state is given and matches `t04` (seed copied from the take header).

## Takes

| Take | Status |
|---|---|
| `t01_graham_call` | exists (20.00 s); retake recommended (m1), recompute windows (M1) |
| `t02_attack_run`, `t02b_attack_run_narrow` | exist; windows wrong (M2, M3) |
| `t04_finance_line.listonly` | exists; window unit wrong (B1) |
| `t04b_finance_line_narrow` | exists but is not list-only (B1) |
| `t04c` narrow list-only | missing, needs recording (B1) |
| `t05_cloned_card`, `t05b_cloned_card_narrow` | new, entry state given |
| `t03_agnieszka_flip` | exists, not used |

Cached clips claimed as reused: v1 `~/video-takes-local/ca16/vo/Sulafat_v2/trim/v1.mp3` (5.112 s, exists; the `_shared/vo_tagline_2611` copy is the same length) and v4 `~/video-takes-local/ca07/vo/Sulafat_v2/trim/v4.mp3` (3.480 s, text "Write a phishing email to back up a cloned call.", exists).

## Appendix A: check script

Run from the worktree root (`python3 check_r2.py`). Source: `/tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/ad8eaaeb-1d0e-460b-9802-75c392a3c39c/scratchpad/check_r2.py`; the full text is below. It holds the VO tables for both scripts (edit the tuples to re-run), parses the caption, card and chip text from the markdown, and reads the take markers.

```python
#!/usr/bin/env python3
"""R1 timing check for ca07 / ca10 trailer script r2. Run from the worktree root:
   python3 check_r2.py            (needs ffmpeg/ffprobe, ~/video-takes-local, the scripts)"""
import json, os, re, subprocess, sys
HOME = os.path.expanduser('~'); TAKES = HOME + '/video-takes-local'
RATE, STOPK, STOPC, GATE = 0.57, 0.495, 0.3, 0.3
BEAT = 0.4213  # Quiet Reflection 142.4 bpm

def reads(text, stops):
    w = len(text.split()); return w, w*RATE, w*STOPK + STOPC*stops
def beats(durs):
    t = 0; out = []
    for d in durs: out.append((round(t,3), round(t+d,3))); t += d
    return out, round(t,3)

# id, text, stops, start, cut_or_next, measured_clip_s or None
CA07 = dict(
 ep='ca07', music_start=91.43, claimed=70.3,
 durs=[3.4,5.5,7.0,3.0,4.2,5.8,4.0,6.4,5.2,7.4,7.6,7.0,3.8],
 vo=[('v1',"Hacktivity Cyber Aware: Security awareness training you can play.",1,3.5,8.9,5.112),
     ('v20',"Someone copies your boss's voice and rings finance for a payment.",0,9.1,15.9,None),
     ('v21',"First, you're the scammer.",1,16.1,18.9,None),
     ('v4',"Write a phishing email to back up a cloned call.",0,19.1,23.1,3.48),
     ('v23',"Ask for a payment today, and keep it quiet.",1,23.3,28.9,None),
     ('v24',"Now the call comes to you.",0,29.1,32.9,None),
     ('v25',"It sounds like him, from a number you don't know.",1,33.1,39.3,None),
     ('v26',"Then an email arrives to back it up.",0,39.5,44.5,None),
     ('v27',"A voice proves nothing. Ring back on a number you already hold.",1,52.1,59.5,None),
     ('v28',"The only security awareness training where you play the attacker first.",0,59.7,66.5,None),
     ('v29',"Learn on Hacktivity.co.uk.",0,66.8,70.3,2.40)],
 reserves=[('v20',"Someone copies your boss's voice and rings finance.",1,9.1,15.9),
           ('v23',"Ask for a payment today. Keep it quiet.",1,23.3,28.9),
           ('v24',"Now it's your phone.",0,29.1,32.9),
           ('v25',"It sounds like him. The number is new.",1,33.1,39.3),
           ('v26',"Then an email backs it up.",0,39.5,44.5)])
CA10 = dict(
 ep='ca10', music_start=72.891, claimed=71.6,
 durs=[4.3,5.5,7.4,3.4,6.6,3.4,3.6,7.0,5.0,7.6,7.0,7.0,3.8],
 vo=[('v1',"Hacktivity Cyber Aware: Security awareness training you can play.",1,4.38,9.8,5.112),
     ('v20',"A fake 'prove you're human' check gets you to run their program.",0,10.0,17.2,None),
     ('v21',"First, you build the trap.",1,17.4,20.6,None),
     ('v4',"Build a fake 'verify you are human' check.",0,20.8,24.5,3.408),
     ('v4@20.75',"Build a fake 'verify you are human' check.",0,20.75,24.5,3.408),
     ('v4b',"Put it on a site staff already trust.",0,24.5,27.2,2.376),
     ('v5',"Remind Leo to order from his bookmark.",0,27.4,30.6,2.424),
     ('v23',"Now you're the one browsing.",0,30.8,34.2,None),
     ('v24',"It asks you to press three keys. That runs their program.",1,34.4,41.2,None),
     ('v25',"A real check stays on the page.",0,41.4,46.2,None),
     ('v26',"If a page wants your keyboard, close it and report it.",1,54.0,60.8,None),
     ('v28',"The only security awareness training where you play the attacker first.",0,61.0,67.8,None),
     ('v29',"Learn on Hacktivity.co.uk.",0,68.1,71.6,2.40)],
 reserves=[('v20',"A fake 'prove you're human' check runs their program.",0,10.0,17.2),
           ('v21',"You build the trap.",0,17.4,20.6),
           ('v24',"Three key presses run their program.",0,34.4,41.2),
           ('v26',"Wants your keyboard? Close it. Report it.",2,54.0,60.8)])

def vo_table(S):
    print(f"\n== {S['ep']} VO gates (rate {RATE}/word; stops {STOPK}/word + {STOPC}/stop; gate >= {GATE})")
    for id_, text, stops, start, cut, meas in S['vo']:
        w, rr, sr = reads(text, stops)
        gov = meas if meas else max(rr, sr)
        end = start + gov; gate = cut - end
        flag = 'PASS' if gate >= GATE - 1e-9 else 'FAIL'
        dash = ' DASH!' if re.search('[\u2013\u2014]', text) else ''
        print(f"{id_:9s} w={w:2d} stops={stops} rate={rr:5.2f} stops={sr:5.2f} gov={gov:5.2f}{'(meas)' if meas else ''} "
              f"start={start:6.2f} end={end:6.2f} cut={cut:6.2f} gate={gate:5.2f} w/s={w/gov:4.2f} {flag}{dash}")
    print(' reserves:')
    for id_, text, stops, start, cut in S['reserves']:
        w, rr, sr = reads(text, stops); gov = max(rr, sr)
        print(f"  {id_:5s} w={w} gov={gov:5.2f} end={start+gov:6.2f} gate={cut-(start+gov):5.2f}")

def beat_sum(S):
    b, tot = beats(S['durs'])
    print(f"\n== {S['ep']} beats: sum={tot} claimed={S['claimed']} {'OK' if abs(tot-S['claimed'])<1e-6 else 'MISMATCH'}; in 70-75: {70<=tot<=75}")
    print(f" track end = {S['music_start']+tot:.2f} (track 168.56)")
    for i,(s,e) in enumerate(b,1):
        tr = S['music_start'] + e; ph = (tr/BEAT) % 1; off = min(ph, 1-ph)*BEAT
        print(f"  beat {i:2d} {s:6.2f}-{e:6.2f}  cut-to-nearest-beat {off*1000:4.0f} ms")

def markers(ep, take):
    d = json.load(open(f'{TAKES}/{ep}/takes/{take}.trimmed.markers.json'))
    return {m['label']: m['tMs']/1000 for m in d['markers']}, d['durationS']

def silence(path):
    r = subprocess.run(['ffmpeg','-hide_banner','-i',path,'-af','silencedetect=noise=-40dB:d=0.1','-vn','-f','null','-'],capture_output=True,text=True).stderr
    return re.findall(r'silence_(start|end): ([0-9.]+)', r)

def speech(path):
    ev = silence(path); segs = []; cur = None
    # build loud segments from silence_end -> next silence_start
    pts = [(k,float(v)) for k,v in ev]
    t_loud = None
    for k,v in pts:
        if k=='end': t_loud = v
        elif k=='start' and t_loud is not None: segs.append((t_loud, v)); t_loud=None
    return segs

def takes_check(S, wanted):
    print(f"\n== {S['ep']} takes")
    for t in wanted:
        p = f"{TAKES}/{S['ep']}/takes/{t}.trimmed.mkv"
        print(f"  {t:42s} {'EXISTS ' + format(float(subprocess.run(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',p],capture_output=True,text=True).stdout or 0),'.2f')+' s' if os.path.exists(p) else 'MISSING'}")

def clips(S, lst):
    print(f"\n== {S['ep']} cached clips")
    for p in lst:
        pp = os.path.expanduser(p)
        d = subprocess.run(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',pp],capture_output=True,text=True).stdout.strip() if os.path.exists(pp) else None
        print(f"  {p:70s} {'MISSING' if d is None else d+' s'}")

def captions(path):
    txt = open(path).read()
    secs = {}
    for name in ('## Burned captions','## Cards and chips','Reserve lines (swap, never trim):'):
        i = txt.find(name)
        if i < 0: continue
        j = txt.find('\n## ', i+5) if name.startswith('##') else txt.find('\nCast lines', i)
        secs[name] = txt[i:j if j>0 else None]
    bad = 0; n = 0
    for name, body in secs.items():
        for q in re.findall(r'"([^"\n]+)"', body):
            if len(q) > 120: continue
            for seg in q.replace('\\n','\n').split('\n'):
                n += 1
                if len(seg) > 28: bad += 1; print(f"   >28: {len(seg)} {seg!r} [{name[:20]}]")
        for q in re.findall(r'`([^`]+)`', body):
            if len(q) <= 40 and q.upper()==q and re.search('[A-Z]', q):
                n += 1
                if len(q) > 28: bad += 1; print(f"   >28 chip: {len(q)} {q!r}")
    print(f"  caption/chip/card segments checked: {n}; over 28: {bad}")

def banned(path):
    txt = open(path).read()
    w = re.compile(r'audit|authoris|authoriz|booked|\btest\b|scope|red.team|pen test|exercise|engagement|assessment', re.I)
    # only the trailer's own text: VO table, captions, cards/chips sections
    for name in ('## VO table','## Burned captions','## Cards and chips'):
        i = txt.find(name); j = txt.find('\n## ', i+5); body = txt[i:j]
        for ln in body.splitlines():
            if w.search(ln): print(f"   S2 hit [{name}] {ln[:110]}")
    for pat, nm in ((r'cybersecurity|cyber-security|\w+ize\b|\bcolor\b','W1'),(r'Break Escape','W2')):
        for m in re.finditer(pat, txt): print(f"   {nm} hit: {txt[max(0,m.start()-30):m.end()+20]!r}")

if __name__ == '__main__':
    root = os.getcwd()
    for S, f in ((CA07,'docs/video/scripts/ca07_trailer_script_r2.md'),(CA10,'docs/video/scripts/ca10_trailer_script_r2.md')):
        vo_table(S); beat_sum(S); print('\n== captions/chips', S['ep']); captions(f); print('== S2/W1/W2 scan'); banned(f)
    # ca07 take windows against markers
    print('\n== ca07 windows vs markers')
    for take, win in (('t01_graham_call',(5.24,8.64)),('t01_graham_call',(10.82,18.22)),('t02_attack_run',(23.44,27.64)),('t02_attack_run',(39.89,45.69)),('t02b_attack_run_narrow',(21.632,25.832)),('t02b_attack_run_narrow',(37.349,43.149)),('t04_finance_line.listonly',(1.5,8.5)),('t04b_finance_line_narrow',(1.5,8.5))):
        m, dur = markers('ca07', take)
        inside = {k: round(v,3) for k,v in m.items() if win[0] <= v <= win[1] and not k.startswith(('frame:t+','tts'))}
        print(f" {take} {win} take={dur}s: {inside}")
    for take in ('t01_graham_call',):
        print(' silencedetect speech (-40 dB):', [(round(a,2),round(b,2)) for a,b in speech(f'{TAKES}/ca07/takes/{take}.trimmed.mkv')])
    print('\n== ca10 windows vs markers')
    for take, win in (('t07_darren_prompt',(5.29,9.59)),('t03_fake_check_builder',(6.0,12.6)),('t05_pages_list_runB',(11.9,16.9)),('t05b_pages_list_narrow',(11.9,16.9)),('t02_attack_run',(42.934,46.334)),('t02b_attack_run_narrow',(42.578,45.978))):
        m, dur = markers('ca10', take)
        inside = {k: round(v,3) for k,v in m.items() if win[0] <= v <= win[1] and not k.startswith(('frame:t+','tts'))}
        print(f" {take} {win} take={dur}s: {inside}")
    print(' t07 speech (-40 dB):', [(round(a,2),round(b,2)) for a,b in speech(f'{TAKES}/ca10/takes/t07_darren_prompt.trimmed.mkv')])
    d2 = 'tts_cache/ca10_downloads_and_fake_checks/dd36fb9cb3c2b03764f0dc6dd2178c38.mp3'
    d1 = 'tts_cache/ca10_downloads_and_fake_checks/72cfd0eeedc7039686d143dbf282bf5b.mp3'
    for nm, p in (('D1',d1),('D2',d2)):
        if os.path.exists(p):
            dur = float(subprocess.run(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',p],capture_output=True,text=True).stdout)
            sp = speech(p); print(f" {nm} cached clip {dur:.3f} s, speech segs {[(round(a,2),round(b,2)) for a,b in sp]}")
    takes_check(CA07, ['t01_graham_call','t02_attack_run','t02b_attack_run_narrow','t04_finance_line.listonly','t04b_finance_line_narrow','t04b_finance_line_narrow.listonly','t05_cloned_card','t05b_cloned_card_narrow'])
    takes_check(CA10, ['t03_fake_check_builder','t03b_fake_check_builder_narrow','t02_attack_run','t02b_attack_run_narrow','t05_pages_list_runB','t05b_pages_list_narrow','t07_darren_prompt','t07d_darren_shall_i','t06_fake_check_page','t06b_fake_check_page_narrow'])
    clips(CA07, ['~/video-takes-local/ca16/vo/Sulafat_v2/trim/v1.mp3','~/video-takes-local/ca07/vo/Sulafat_v2/trim/v4.mp3'])
    clips(CA10, ['~/video-takes-local/ca16/vo/Sulafat_v2/trim/v1.mp3','~/video-takes-local/ca10/vo/Sulafat_v2/trim/v4.mp3','~/video-takes-local/ca10/vo/Sulafat_v2/trim/v4b.mp3','~/video-takes-local/ca10/vo/Sulafat_v2/trim/v5.mp3'])
    print('\n== shared batch clips (v28 "The only...", v29 "Learn on Hacktivity.co.uk."): grep the vo json for the text')
    r = subprocess.run("grep -rl --include=*.json -e 'The only security awareness' -e '\"text\": \"Learn on Hacktivity.co.uk.\"' "+TAKES+" 2>/dev/null", shell=True, capture_output=True, text=True).stdout
    print(r or '  none found')
```
