# ca01 trailer script r5: R2 timing and rules review

Reviewer: independent read, 27 Nov 2026. Scope: M, W, S2, S4, S5, take marks, the needs-stand change and the edit layer. Written from the script text, the take marks in `~/video-takes-local/ca01/takes/`, frames from those takes and the Remotion CA components. The writer's generator was not used; the check script is in the appendix. Tally: 0 Blocker, 2 Major, 3 minor.

## What passes

- Beats: 145 x 0.5 s = 72.50 s, every shot range and duration re-derived, all agree. M10 window (70 to 75 s) met. Hook 3.00 s.
- All 14 VO gates re-run at 0.57 s per word and at 0.495 s per word + 0.3 s per stop, with cached clips at measured length. Every gap is 0.30 s or more (tightest: v1 0.34, v20 0.37, v23 0.45, v25 0.48). Word counts, ends and gaps in the table match mine. No line over 3.0 words a second (cached v4b is fastest at 2.58).
- Reserves exist for the lines under 0.50 s (v20, v23, v25) and each reserve passes (gaps 0.94, 1.02, 1.62).
- Cached clips v1, v2, v3, v4, v4b, v5 exist in `~/video-takes-local/ca01/vo_v2/trim/`; lengths equal the table to the millisecond; the JSON text of v3, v4, v4b, v5 equals the script text. v1 is byte-identical to the W4 clip used by ca16.
- No dash in any VO text. One "The only" line (v30), spoken at 62.70 s, 0.53 s clear of v31.
- Caption, chip and card lines: all at 28 or fewer, and the stated counts are right (longest 27 and 28). Narrator captions use `\n`; cast captions are specified without a speaker. No S2 word in VO, captions, cards or chips.
- M9: no narrator line overlaps the lesson cast line (Adaeze 14.946 to 21.722 in the take; shot window 14.65 to 22.15 fits) or the `choice` shot. The `choice` shot is silent.
- Take windows checked against `*.trimmed.markers.json`: research `note-harlow` 11.926 (2.0 s into 9.9), browser open 5.694 to 17.913; build slots at 28.565, 32.233, 35.819 (2.4 s and 6.0 s into 29.8, as stated); `send` 38.843, `landed` 38.879 (0.54 s into 38.3); Adaeze line 14.946 to 21.722, `chat-closed` 22.363. All correct.
- All scale values in the framing table are in the allowed sets; no push-ins.

## Findings

### M-1 (Major). The edit layer cannot build the close card as scripted

Evidence, from `tools/video/remotion/src/components/CaClose.tsx` and `CaVo.tsx`:

1. No "Also inside:" row. `shot.ca` takes `name, tagline, hacktivity, cta, wordmark, logo, ground, timing, layout` only. No chip, line list or reveal field exists. S5 cannot be met without a component change.
2. The tagline splits on ` · ` only when the frame is stacked (`stacked ? tagline.split(' · ') : [tagline]`). On 16:9 the card draws "Play the attack · Learn to stop it" on one line: 34 characters. The script says "the close card breaks it in two" and counts 15 and 16. In 16:9 that breaks M5 (28 at most, no exception in any aspect).
3. `CaVo` returns null for `ca_close` shots (`if (shot.type === 'ca_close') return null`). The burned captions listed for v30 and v31 never appear. v30 is the S4 line. A muted viewer never sees it, and the card does not carry it either. M5 asks for a caption on every voiced line in all three aspects.
4. Timing. The default animation is 90 frames stretched to the card length, so at 10 s the halves slide in for about 2.7 s and the name and tagline come on near 5.8 to 7.1 s. The script wants the row at 0.6 s and the plate at 6.8 s. `ca.timing` (seconds: `slide_end`, `shrink_end`, `text`, `url`, `tag`) can fix the plate time, but nothing can place a row at 0.6 s because the row does not exist. A 10 s card is otherwise supported.

Fix: add to `CaClose` (a) `ca.also = { at, lines }` drawn as chips (stacked one to a line, each at most 28, linted); (b) split the tagline on ` · ` in every aspect, or accept `\n`; (c) either draw `vo` captions on `ca_close` for cue ids flagged `caption: true`, or put the S4 line on the card as a line of its own; (d) set `ca.timing` in the edit list and list the values in the script. State in the script that this is an edit-layer task, not a re-take. Same gap applies to ca02 and ca06.

### M-2 (Major). Verdict buttons and counters will be in the `define` and `calm` crops

Evidence: frame of `t04_payments_inbox` at 12 s (the entry state the script copies for `t07`): the open email card runs y 172 to 505 in the 1920x1080 frame; the four verdict cards start at y 508. A 16:9 zoom 2 window is 540 px tall, so any window that holds the card head and body also holds the top of the buttons. `define` (11.5 s, narrator) and `calm` (8.5 s, narrator) both say "Buttons out of frame". That is an M9 breach if the buttons show, and a spoiler of the choice. Zoom 3 (360 px) with the window at y 145 to 505 clears them; zoom 2 does not. The same frame shows two counters, "0 of 6 sorted" at (510, 113) and a green bar "Phish stopped for the team: 0" at (512 to 785, 133 to 158). The script hides "the tally" only. The bar overlaps any window starting left of x 785 and above y 160, which includes the zoom 2 window centred on the card.

Fix: set 16:9 `define` and `calm` to zoom 3 on a whole-pixel centre that ends at the `buttons-box` top; record `buttons-box` and have the take hide `.tri-actions` as well as the tally, the "Phish stopped" bar and the red-flags counter (`visibility: hidden`). For 9:16 and 1:1 state the same check on `t07n`. Add the bar to "Never on screen".

### m-1 (minor). Needs-stand check is not needed on the lesson shot

`t05_adaeze_end` is marked NS. Its events show Agnieszka leaving her post at 14.93 s and using the cooler at 17.15 s, inside the window. But the window is the chat view: the contact sheet shows a full-frame portrait with the room hidden from about 10 s to 22.3 s, so no coffee or cooler position is visible. Fix: drop NS on this shot (keep one frame check) and do not re-record.

### m-2 (minor). Red-flags counter inside the build window

`t02_attack_run` has `redflags:1` at 35.826 s, 6.0 s into the 29.8 to 36.3 build window. The script mentions the counter only under "Never on screen". Fix: add the counter to the `build` crop rule (the r2 centres may lose it, but confirm in a frame) or to the take notes.

### m-3 (minor). The tagline count in the Cards table

The "Cards and chips" table lists "Play the attack" (15) and "Learn to stop it" (16) as the close lines; the component never draws that split in 16:9 (M-1). Once M-1 is fixed this is correct; until then a reader will think the close passes M5.

## Take marks and the needs-stand change

| Take | Window | Result |
|---|---|---|
| `t02_attack_run` research, build, send | 9.9 to 13.4, 29.8 to 36.3, 38.3 to 40.3 | Verified against marks (see above). Marks lag the screen; frame check still needed, as the script says. |
| `t05_adaeze_end` lesson | 14.65 to 22.15 | Line and chat-close verified. Needs-stand: not visible (m-1). |
| New `t06`, `t07` | n/a | Not recorded; M-2 applies to `t07`. |

Needs-stand: the fix landed on 27 Nov (3a82ae52e); every take reused here was recorded 23 to 24 Nov. No reused window shows an NPC at a machine.

## Edit-layer summary

Present: ca-open, chapter cards (red and blue, `reveal.at`), seat tabs and corner chips (`seat.chip`, 28 limit, linted), cast captions with `caption_breaks`, VO captions with `\n`, 10 s close with `ca.timing`. Missing: "Also inside" chip row on the close card; two-line tagline on 16:9; captions on `ca_close`. Also note CaVo draws the narrator caption over chapter cards, repeating the card heading ("Now it lands on you" twice); set `onCard: "hide"` on v2 and v23.

## Appendix: check script

The script, run as `python3 -I ca_timing_check.py <script.md> <ep>`. It parses the beat and VO tables, recomputes both reads, gaps and words per second, compares cached clip lengths and JSON text, and lists caption, card and chip lines over 28, S2 words and scale values.

```python
#!/usr/bin/env python3
"""Independent timing and rule check for a CA trailer script (R2 timing review).
Reads only the script text and the cached clips. Usage: ca_timing_check.py <script.md> <ep>
"""
import re, sys, subprocess, os, json, glob

path, ep = sys.argv[1], sys.argv[2]
T = open(path, encoding='utf-8').read()
HOME = os.path.expanduser('~/video-takes-local')
RATE, SPW, STOP = 0.57, 0.495, 0.3
out = []
def P(*a): out.append(' '.join(str(x) for x in a)); print(*a)

# --- beat table
period = float(re.search(r'period ([0-9.]+) s', T).group(1))
rows = [r for r in T.split('\n') if re.match(r'\| \d+ \| \d+ \| [\d.]+', r)]
cum = 0.0; tot_beats = 0; P(f'period {period}')
for r in rows:
    c = [x.strip() for x in r.strip('|').split('|')]
    n, beats, rng, dur = int(c[0]), int(c[1]), c[2], float(c[3])
    a, b = [float(x) for x in rng.split('–')]
    ok = abs(a - cum) < 0.011 and abs(b - (cum + beats * period)) < 0.011 and abs(dur - beats * period) < 0.011
    P(f'beat {n:2d} {c[4]:10s} beats={beats:2d} claimed {a}-{b} calc {cum:.2f}-{cum+beats*period:.2f} {"ok" if ok else "MISMATCH"}')
    cum += beats * period; tot_beats += beats
P(f'beats {tot_beats} total {cum:.3f} s (M10 window 70-75: {"ok" if 70 <= cum <= 75 else "FAIL"})')
m = re.search(r'Total ([\d.]+) s = (\d+) beats', T)
P('claimed total', m.groups())

# --- VO table
sec = T.split('## VO table')[1].split('Where each line rests')[0]
vo = {}
for r in sec.split('\n'):
    if not re.match(r'\| v\w+ \|', r): continue
    c = [x.strip() for x in r.strip('|').split('|')]
    if len(c) < 15: continue
    vid, text = c[0], c[1]
    words = len(text.split())
    inner = len(re.findall(r'[.,:;?!](?=\s)', text))
    rate, stops = words * RATE, words * SPW + STOP * inner
    meas = re.search(r'([\d.]+) measured', c[6])
    state = c[14]
    clipfile = re.search(r'`([^`]+\.mp3)`', state)
    vo[vid] = dict(text=text, words=words, stops=inner, rate=rate, stopsread=stops,
                   meas=float(meas.group(1)) if meas else None, claimed_gov=c[6], shot=c[7],
                   claimed_end=float(c[8]), nxt=c[9], claimed_gap=float(c[10]), state=state, clip=clipfile.group(1) if clipfile else None)
# shot windows
shots = {}
cum = 0.0
for r in rows:
    c = [x.strip() for x in r.strip('|').split('|')]
    a, b = [float(x) for x in c[2].split('–')]
    shots[c[4]] = (a, b)
P('\nVO gates (governing = measured if cached, else longer of rate/stops read)')
ids = list(vo)
for i, vid in enumerate(ids):
    v = vo[vid]
    gov = v['meas'] if v['meas'] else max(v['rate'], v['stopsread'])
    shot, st = v['shot'].split(', ')
    st = float(st)
    end = st + gov
    nm = re.search(r'(cut|v\w+ at) ([\d.]+)', v['nxt'])
    nxt = float(nm.group(2))
    # next line start: if 'vNN at', else the cut
    gap = nxt - end
    wps = v['words'] / gov
    sa, sb = shots.get(shot, (None, None))
    flags = []
    if gap < 0.3 - 1e-9: flags.append('GAP<0.30')
    if wps > 3.0: flags.append('W/S>3.0')
    if v['words'] != int(re.search(r'\| %s \|.*?\| (\d+) \| (\d+) \|' % re.escape(vid), sec).group(1)): flags.append('WORDCOUNT')
    if abs(end - v['claimed_end']) > 0.02: flags.append(f'END claimed {v["claimed_end"]}')
    if abs(gap - v['claimed_gap']) > 0.02: flags.append(f'GAP claimed {v["claimed_gap"]}')
    if sa is not None and not (sa - 1e-6 <= st <= sb): flags.append('START outside shot')
    if v['meas'] is None and re.search('to voice', v['state']) is None: flags.append('state?')
    P(f'{vid:4s} w={v["words"]:2d} stops={v["stops"]} rate={v["rate"]:.3f} stopsread={v["stopsread"]:.3f} gov={gov:.3f} start={st:.2f} end={end:.2f} next={nxt:.2f} gap={gap:.2f} w/s={wps:.2f} {" ".join(flags)}')
    v['gov'] = gov; v['gap'] = gap

# --- dashes in VO
for vid, v in vo.items():
    if re.search('[—–]|--| - ', v['text']): P('DASH in', vid)
P('"The only" lines:', [vid for vid, v in vo.items() if v['text'].startswith('The only')])

# --- cached clips
P('\nCached clips')
for vid, v in vo.items():
    if not v['clip']: continue
    cands = [os.path.join(HOME, ep, d, 'trim', os.path.basename(v['clip'])) for d in ('vo_v2',)] + \
            [os.path.join(HOME, ep, 'vo', 'Sulafat_v2', 'trim', os.path.basename(v['clip']))]
    f = next((x for x in cands if os.path.exists(x)), None)
    if not f: P(vid, 'MISSING', v['clip']); continue
    d = float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).decode())
    # text of the cached clip, from the json beside the untrimmed clip when present
    jtxt = None
    for jd in (os.path.join(HOME, ep, 'vo'), os.path.join(HOME, ep, 'vo', 'Sulafat')):
        j = os.path.join(jd, os.path.basename(f).replace('.mp3', '.json'))
        if os.path.exists(j): jtxt = json.load(open(j)).get('text'); break
    ok_len = abs(d - v['meas']) < 0.002
    ok_txt = (jtxt is None) or (jtxt.strip() == v['text'].strip())
    P(f'{vid:4s} file {f.split("video-takes-local/")[1]} len={d:.3f} claimed={v["meas"]} {"len ok" if ok_len else "LEN MISMATCH"}; json text: {jtxt!r} {"ok" if ok_txt else "TEXT MISMATCH vs script"}')

# --- captions, chips, cards: every double-quoted or backticked string in the caption/cards sections
P('\nLines over 28 characters in captions, cards and chips')
cap = T.split('## Burned captions')[1].split('## Framing per aspect')[0]
bad = 0
for ln in cap.split('\n'):
    for s in re.findall(r'"((?:[^"\\]|\\.)+)"', ln):
        if len(s) > 120 or s.startswith('caption_breaks'): continue
        for seg in s.replace('\\n', '\n').split('\n'):
            seg = seg.strip()
            if len(seg) > 28 and not re.search(r'(Verdict|Never|Default|lines|Cast)', seg): P('  >28:', len(seg), repr(seg)); bad += 1
    for s in re.findall(r'`([A-Z0-9 ·,\'!?:]+)`', ln):
        if len(s) > 28: P('  chip >28:', len(s), s); bad += 1
P('over-28 hits:', bad)
# caption text must equal the VO text
for ln in cap.split('\n'):
    m = re.match(r'- (v\w+): "(.*?)" \(', ln)
    if m and m.group(1) in vo:
        cp = re.sub(r'\s+', ' ', m.group(2).replace('\\n', ' ')).strip()
        if cp != vo[m.group(1)]['text']: P('  caption differs from VO text:', m.group(1), repr(cp), '|', repr(vo[m.group(1)]['text']))
        lens = [len(x) for x in m.group(2).split('\\n')]
        claimed = [int(x) for x in re.search(r'\(([\d, ]+)\)', ln).group(1).split(',')]
        if lens != claimed: P('  count claim wrong:', m.group(1), lens, claimed)

# --- S2 words in the trailer's own text
P('\nS2 search (VO, captions, card and chip text)')
S2 = re.compile(r'audit|authoris|booked|\btest\b|scope|red.team|pen.test|exercise|engagement|assessment', re.I)
own = [v['text'] for v in vo.values()] + [ln for ln in cap.split('\n') if ln.startswith('- ')]
cards = T.split('## Cards and chips')[1].split('## Framing per aspect')[0]
own += [ln for ln in cards.split('\n') if ln.startswith('|') or ln.startswith('- ')]
for s in own:
    if S2.search(s): P('  hit:', S2.search(s).group(0), '::', s[:110])

# --- scales
P('\nScale values in the framing table')
fr = T.split('## Framing per aspect')[1].split('## Takes')[0]
for ln in fr.split('\n'):
    c = [x.strip() for x in ln.strip('|').split('|')]
    if len(c) < 5 or not ln.startswith('|') or c[0] in ('Shot', '---'): continue
    for name, cell, allowed in (('16:9', c[1], {1, 2, 3}), ('9:16', c[2], {0.5625, 1.125, 1.6875}), ('1:1', c[3], {1, 2, 3})):
        zs = [float(z) for z in re.findall(r'zoom ([0-9.]+)', cell)]
        if not zs: P(f'  {c[0][:30]:30s} {name}: no zoom stated ({cell[:40]!r})')
        for z in zs:
            if z not in allowed: P(f'  {c[0][:30]:30s} {name}: zoom {z} NOT in {sorted(allowed)}')
open(os.path.join(os.path.dirname(path) if False else '/tmp', 'x'), 'a').close() if False else None
```

Output for ca01 is in the findings above; for ca02 it also printed the v1 text mismatch, and for ca06 likewise.
