# ca10 trailer script r2: review R1 (timing and rules)

Script: `docs/video/scripts/ca10_trailer_script_r2.md` (71.6 s), against `docs/video/recipes/ca-trailer-rules.md` (M and W in full, S2, S4, S5). Reviewer: Sonnet. 27 Nov 2026. Review only, the script is not edited.
Method: own check script (Appendix A) over the VO table, the beat table and the caption lists; markers from `~/video-takes-local/ca10/takes/*.trimmed.markers.json`; `silencedetect` at -40 dB on `t07_darren_prompt.trimmed.mkv` and on the cached cast clips in `tts_cache/ca10_downloads_and_fake_checks/`; frame grabs from `t02_attack_run`, `t03_fake_check_builder` and `t05_pages_list_runB`. The sell/truth pass (R1_sell) is separate.

**Totals: 1 Blocker, 4 Major, 9 minor.**

What passes: beat sum 4.3+5.5+7.4+3.4+6.6+3.4+3.6+7.0+5.0+7.6+7.0+7.0+3.8 = 71.6 s (inside 70 to 75); track end 144.49 s of 168.56 s. All narrator gates pass on the longer read (the measured clips v1, v4, v4b, v5 use their measured length) except v4 as tabled at 20.8 s (see m1). Words per second at most 1.76 for estimated lines and 3.37 for the measured v4b (2.376 s for 8 words; that is a real clip, so the 3.0 limit is already past in the voiced take: it is listed as an existing clip, so note it to the owner, not a gate failure). The four reserve lines pass with 0.92 s or more. No dashes in VO. All captions, chips and card lines are 28 characters or fewer (64 segments; three hits are source quotations). No S2 words, no "Break Escape", no W1 hit in the trailer's own text. Scales 1/1.125/1 and 2/1.125/2, no push-ins. Narrator captions in `vo[].caption`, cast captions with `caption_breaks` (M6, M7). No narrator over a cast line once D2 is fitted (B1). The three fake-page steps are in frame only in beat 8 and no verdict button is on screen in any beat. S4 line present once, exact; S5 row three chips of 17 to 20 characters, none spoken. v1, v4, v4b, v5 clips exist with the stated lengths (5.112, 3.408, 2.376, 2.424 s).

## Blocker

**B1. D2 is cached and is 9.53 s, not 5.5 to 6.5 s. The office beat is 1.9 s too short.**
The script calls D2 "not measured: never recorded", estimates 5.5 to 6.5 s from D1's pace, and caps the clip at 7.0 s. D2 is in the TTS cache: `tts_cache/ca10_downloads_and_fake_checks/dd36fb9cb3c2b03764f0dc6dd2178c38.mp3` (and the `_defend` twin), text "It says press Windows and R, then paste and press Enter. It's off my bookmarks. Shall I?", Orus, generated 21 Nov. Clip 9.528 s. `silencedetect` speech: 0.31 to 1.08, 1.33 to 3.74, 4.34 to 6.06, 7.00 to 8.23, 8.77 to 9.10. So 17 words take 8.79 s of speech (0.52 s a word, slower than D1 at 0.36), more than the 7.0 s maximum. In the 7.6 s office beat with a 0.3 s lead-in the line would end at 9.4 s: it overruns the cut by 1.8 s, runs through the lesson card, and collides with v26 (starts 0.2 s into the lesson).
Fix: lengthen the office beat to 9.5 s (0.3 lead, 8.79 s speech, 0.4 s tail). Everything after it moves 1.9 s later. Total 73.5 s (inside 70 to 75; music 72.891 + 73.5 = 146.4 s of 168.56 s). New cut times: office 46.2 to 55.7, lesson 55.7 to 62.7 (v26 starts 55.9, ends 62.17 on the rate read, gate 0.53), also 62.7 to 69.7 (v28 starts 62.9), close 69.7 to 73.5 (v29 starts 70.0, ends 72.4, gate 1.10). The lesson body reveal moves to 57.7 s. All gates keep their values; only the start times move. The in-point is "first speech minus 0.3 s", not "clip start minus 0.3 s" (the clip has 0.31 s of silence at its head). Timed captions from the speech blocks: "It says press Windows and R," 0.31 to 3.74; "then paste and press Enter." 4.34 to 6.06; "It's off my bookmarks." 7.00 to 8.23; "Shall I?" 8.77 to 9.10 (give "Shall I?" its own entry, the 0.54 s gap makes the script's 22/8 two-line caption stay up through silence). Delete the script's "If D2 measures over 7.0 s" paragraph and owner question 4 (its audio is cached; the line was recorded, and so it needs no voicing). Alternative if 73.5 s is too long: none that keeps the line whole, since cast lines are not trimmed or sped up.

## Major

**M1. The `lands` window cannot hold what the beat says at scale 2.**
Beat 6 is "the To line 'Leo Brennan', Send, the result panel" at 2x, centred on the To line and Send. In the composer (`t02` frame at 43.2 s) the To line is at y 148 and the Send button at y 847, 699 px apart; a 2x window is 540 px tall. No window shows both. A window high enough for the To line (y 120 to 660) includes the From and Pretext rows but not Send. The "Send as Red-team analyst <analyst@quayholt.example>" line sits at y 107, 41 px above the To line, so a window that starts above y 107 also hits the S2 account name the script says to keep out. The result panel's position was not checked: grab a frame at 44.6 s before choosing.
Fix: drop the To line from the shot. Window source y 400 to 940 at 2x (cy 0.62) shows Pretext, Ask, Send and, once it is open, the result panel, and is clear of y 107 and the From block; cut 3.4 s as `Send` minus 0.8 to plus 2.6 (marks: `t02` send 43.734, `t02b` send 43.378). The Ask line is the attacker's own text ("Place the order through the Fernside portal you've got bookmarked, as you always do"), which is v5's content, but it is a worked-lure line in the rules' sense only if it reads as copyable; it is one short sentence, so check with the sell review. 1:1 and 9:16 need their own centre from the `t02b` marks.

**M2. "0 of 7 sorted" is in frame in beat 9 (S7).**
Beat 9 and 9:16 use `t05_pages_list_runB` / `t05b_pages_list_narrow`. The take hides the verdict buttons and the team tally but keeps the list header count (take comment: "the list header count stays"). Frame at 12.4 s shows "0 of 7 sorted" at top left (y 113), over the seven-row list, which also shows both Fernside rows (09:12 and 09:20, same subject). At 16:9 2x a window centred on the card (x 830 to 1360) can clear it by about 5 px at the left edge, which is too tight to trust; at 9:16 1.125 the narrow layout stacks the panes and the count is in frame.
Fix: hide `.tri-header`-style count text in a retake (the new `t06` take already injects a stylesheet, so add the same rule to a one-line `t05c` retake with 7 s hold), or crop 9:16 to the card only. Also keep the list's 09:12 row out of the 16:9 window: it carries the same subject as the fake page and would confuse the contrast the beat is making.

**M3. The close card is not what `CaClose` renders (same finding as ca07 M4).**
Beats 12 and 13 are "`ca-close` stage 1 ... stage 2" with an "Also inside:" chip row and a title that "stays put across the cut". `tools/video/remotion/src/components/CaClose.tsx` takes `{ name, tagline, hacktivity, cta, wordmark }` and plays a single animation (halves slide in, shrink to the mark, name, plate), stretched from a 3 s default. There is no chip row and no stage split. Two consecutive shots would replay the slide-in; one shot of 10.8 s (12.8 s after B1) would stretch it.
Fix: record the component change as a dependency in the script (an `alsoInside` array of up to three strings plus a `timing` override with the chips at 0.0 s and the plate at the second stage, title fixed) and give it its own owner question. Without it the close cannot be rendered as scripted.

**M4. `t06` picks its row by subject text, which matches two rows, and the guard that would catch a wrong row is removed.**
The script says to open the row "From a bookmark: Fernside Catering order portal" "at 09:15 or whichever row carries the fake check (id `e10_fake_check`), not the 09:20 genuine page". In `ca10_downloads_and_fake_checks_defend/scenario.json.erb` `e10_fake_check` is at `:199`, `time` "09:12" (url `.../verify`, heading "Verify you are human"); `e10_genuine_captcha` is `:232`, "09:20" (url `.../login`). Both rows share the subject. There is no 09:15 row. `t05_pages_list.mjs` selects by `/09:20.*From a bookmark: Fernside/` and throws if the card shows "Press Windows", "Ctrl + V" or "paste"; the script says to remove that guard. With the guard gone and a subject-only selector, a mis-click films the genuine page with no error.
Fix: select `/09:12.*From a bookmark: Fernside/`. Invert the guard: stage B must contain "Press Windows + R", "Press Ctrl + V" and "Press Enter" (throw otherwise); stage A must have the body hidden and still show the heading "Verify you are human" and the `/verify` address. Replace "09:15 or whichever" with "09:12".

## minor

**m1. v4's tabled gate fails.** Start 20.8 gives a measured end of 24.208 and a gap of 0.292 s to v4b at 24.5 (check script: FAIL). The note applies the fix (start 20.75, 0.342 s) but the table cell still carries the failing numbers with "see note". Put 20.75 / 24.16 / 0.34 in the table.

**m2. Hook fallback `t07_darren_prompt` numbers are wrong.** The script says D1 "clip starts at 0.30; speech 0.35 to 3.59; ends 3.89, 0.41 s before the cut". The cached D1 (`72cfd0eeedc7039686d143dbf282bf5b.mp3`, 4.104 s) has speech 0.35 to 3.68, so in a new take it ends at 3.98 and the gate to the 4.3 s cut is 0.32 s (v1 gap 0.40 s). Still passes. In the old `t07` take the window 5.29 to 9.59 has D1 speech from 6.04 to 9.37 (`silencedetect`; the `d1_start` mark at 5.585 and `d1_end` at 10.198 are timers, not audio), so speech ends 4.08 s into the shot: 0.22 s from the cut and 0.30 s from v1, which fails the rule on the cut. The take also pre-dates the stand change. Do not use the fallback without moving it to 5.75 to 10.05.

**m3. `t07d` windows are adjacent in take time.** The hook takes D1 and the office takes D2 from the same take. From `t07` (D1 speech 2.14 s after look-up) and the 5.5 s D2 trigger plus the clip's 0.31 s lead, D2 speech starts about 6.2 s after look-up, which is about 1 s after D1 ends. Hook window (D1 speech start minus 0.3 to plus 4.0) and office window (D2 speech start minus 0.3) therefore touch or overlap by a few frames. Fine for a cut 40 s apart, but mark both on `t07d` and check they do not share a frame with a visible bubble change.

**m4. Beats are not on the beat grid (M10).** The script defers to the edit stage, as ca16 r2 does. Offsets of each cut to the nearest beat of the 0.4213 s grid, in ms: 93, 116, 67, 38, 178, 149, 81, 81, 137, 120, 139, 23, 15. Cuts 5 (27.2 s), 6 (30.6) and 11 (60.8) are the worst. Snapping moves each cut by up to 0.21 s; the thinnest gates (v4 0.34, v4b 0.32, v21 0.35, v20 0.36) would need re-running. Add the snapped column or waive M10 in the header for this round.

**m5. The shared v28 and v29 clips do not exist.** The VO table's State column says "shared batch clip". A search of every `vo` JSON under `~/video-takes-local` for "The only security awareness" and "Learn on Hacktivity.co.uk." returns nothing (ca16's v28 and v29 are other lines). Change the state to "to voice once for the batch" as ca07 does. Largest clips this trailer can take: v28 6.5 s, v29 3.2 s (before B1's shift; unchanged after).

**m6. Needs-stand: affected takes and the hardcoded cooler.** Every take predates 27 Nov (stand commits 282c2c08f 02:08, 3a82ae52e 02:56; takes recorded 25 Nov 16:40 to 16:54). Affected: `t07_darren_prompt` (hook fallback; Anjali's thirst decays at 30 a minute and she walks to the cooler, att `:1252`; use points hardcoded at att `:1498` to `:1508` and def `:747` to `:758`), `t01_anjali_hook` and `t09_darren_cooler` (not used). `t05`, `t03`, `t02` shots are panel-only and unaffected. The new `t07d` is recorded on the current build, so the plan is sound; the fallback is the only affected shot in the cut. Because B1 now needs a long D2 hold in `t07d`, extend the take to about 17 s (look-up to D2's end: 5.5 s trigger + 0.6 s latency + 9.5 s clip) and watch whether Anjali reaches the cooler during that window.

**m7. The three-step page text is 28 characters in no caption but is on screen.** Beat 8 shows "1. Press Windows + R. 2. Press Ctrl + V. 3. Press Enter." as in-game text; fine for S7. The Episode-text request 5 says the seeded email (att `:783`) states "no command is ever shown", which beat 8 contradicts only if the email is on screen, and it is not. No action beyond what the script already lists.

**m8. `scopeNote` is missing from the text-change table.** att `:509` carries "Authorised exercise at Quayholt Insurance ... In scope: ..." and the runner prints it (`episode-runner-minigame.js:848`, `:869`). Add it with the other rows.

**m9. Chip sources.** att `:225` ("A full-screen alarm with a phone number to call"), def `:388` ("Fernside_pricelist.pdf.exe has finished downloading. Open file?") and def `:123` (`fake_update_prompt`) confirmed. The chips are 17, 18 and 20 characters. All three are "downloads and fake alerts", which is the half of the title the cut does not film, as the script says.

## Takes

| Take | Status |
|---|---|
| `t03_fake_check_builder`, `t03b_fake_check_builder_narrow` | exist (15.04, 15.13 s). Window 6.0 to 12.6 holds host-chosen 6.165, step-chosen 11.565 in `t03` (6.083, 11.631 in `t03b`), so the one window serves both |
| `t02_attack_run`, `t02b_attack_run_narrow` | exist; take Send from each take's own mark (M1) |
| `t05_pages_list_runB`, `t05b_pages_list_narrow` | exist; window 11.9 to 16.9 inside `card` 11.716 / take end 17.17 (0.27 s left); tally in frame (M2) |
| `t07_darren_prompt` | exists; fallback only (m2, m6) |
| `t07d_darren_shall_i` | new, entry state given; extend the hold (B1, m6) |
| `t06_fake_check_page`, `t06b` narrow | new, entry state given; fix the row and guard (M4) |
| `t01_anjali_hook`, `t04_niamh_flip`, `t05_pages_list_runA`, `t07b`, `t07c`, `t09_darren_cooler` | exist, not used |

D1 and D2 cast audio are both cached (`72cfd0ee...` 4.104 s and `dd36fb9c...` 9.528 s), so no voicing is needed for either; owner question 4 is answered.

## Appendix A: check script

Run from the worktree root (`python3 check_r2.py`). Source: `/tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/ad8eaaeb-1d0e-460b-9802-75c392a3c39c/scratchpad/check_r2.py`; the full text is below. It holds the VO tables for both scripts, parses the caption, card and chip text from the markdown, reads the take markers and measures the cached D1 and D2 clips.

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
