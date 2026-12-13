#!/usr/bin/env python3
"""Builds tmp/handover/video/artifacts/sis_conf_v4/index.html (conference cut v4 review page). Usage: mkpage_v4.py <main-tree> <starts.json> <loudness-music> <loudness-nomusic>"""
import json, sys, html
M, STARTS, LM, LN = sys.argv[1:5]
A = f'{M}/tmp/handover/video/artifacts/sis_conf_v4'
st = json.load(open(STARTS))
import os
stills = sorted(os.listdir(f'{A}/stills'))
cap = {'01':'Security-Informed Safety card (opens the cut)','02':'Narrator: Ransomware went through... (new take)','03':'Sarah: that screen behind me...','04':'Ransom screen','05':'IT Security Office','06':'Ravi: needs sign-off','07':'Energy card','08':'Helen: Fifty-one on the dial... (new line)','09':'Battery Hall 1 walk','10':'Battery rack panels','11':'SIEM console','12':'Network isolation','13':'Backup console','14':'End card'}
fig = ''.join(f'<figure><label><img src="stills/{s}" alt=""><figcaption>{s[:2]} {html.escape(cap[s[:2]])}<br><input type="checkbox" data-k="drop{s[:2]}"> drop this</label></figcaption></figure>' for s in stills)
notes = {'brief_narr':'narrator: Ransomware went through... (take 2 of the re-roll, full line)','brief_sarah':'Sarah: That screen behind me...','ravi_reply':'Ravi: I can\'t sign that alone...','en_helen':"Helen (option C): Fifty-one on the dial. Twenty-eight on my screen. One of them's lying to us. Which would you bet the hall on?",'card_sis':'card','card_energy':'card','card_games':'card','close':'end card'}
rows = ''.join(f'<tr><td>{a:6.1f}</td><td>{d:.1f}</td><td><code>{k}</code></td><td>{html.escape(notes.get(k,""))}</td></tr>' for k,(a,d) in st.items())
takes = [
 ('narrator_take1.mp3','Take 1','8.18 s','-20.5 LUFS','LRA 3.0','peak -1.7 dBFS','no pause between the two sentences; reads fast and a little uneven'),
 ('narrator_take2.mp3','Take 2 (used in the cut)','8.18 s','-18.7 LUFS','LRA 1.8','peak -1.5 dBFS','steadiest level, one short 0.3 s breath at the full stop, no clipping'),
 ('narrator_take3.mp3','Take 3','8.11 s','-19.2 LUFS','LRA 2.9','peak -2.5 dBFS','0.6 s gap mid-line (reads like two statements); quieter peak'),
 ('narrator_v3_previous.mp3','v3 take (the one you disliked)','7.75 s','-19.5 LUFS','LRA 1.9','peak -1.3 dBFS','for comparison'),
]
trs = ''.join(f'<tr><td><b>{n}</b></td><td><audio controls preload="none" src="narrator_takes/{f}"></audio></td><td>{d}<br>{l}, {r}<br>{p}</td><td>{html.escape(c)}</td></tr>' for f,n,d,l,r,p,c in takes)
page = f'''<!DOCTYPE html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Critical Cases: Conference Cut v4</title>
<meta name="claude:search" content="Review page for round 4 of the 99 second Critical Cases conference cut: two renders (with music and without), three re-rolled narrator takes to compare by ear, the new Helen line, stills, beat list and a feedback form that saves in the browser.">
<style>body{{background:#0d1117;color:#d6dde6;font:16px/1.5 system-ui,sans-serif;max-width:1100px;margin:0 auto;padding:20px}}h1,h2{{font-family:monospace;color:#5fd6c8}}video{{width:100%;background:#000;border:2px solid #2a3a4a}}.grid{{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:10px}}figure{{margin:0;background:#141b24;padding:6px;border:2px solid #2a3a4a}}img{{width:100%;image-rendering:pixelated;display:block}}figcaption{{font-size:13px;padding-top:4px}}table{{border-collapse:collapse;width:100%;font-size:13px}}td,th{{border-bottom:1px solid #2a3a4a;padding:3px 6px;text-align:left;vertical-align:top}}.q{{margin:10px 0}}.hint{{font-size:13px;color:#8a99aa}}textarea{{width:100%;background:#141b24;color:#d6dde6;border:2px solid #2a3a4a;font:inherit}}button{{background:#1c3a4a;color:#fff;border:2px solid #5fd6c8;padding:6px 12px;cursor:pointer}}.opt{{display:block;margin:4px 0}}code{{color:#e8b64c}}audio{{width:260px}}</style></head><body>
<h1>Critical Cases: Conference Cut (v4)</h1>
<p>11 Dec 2026. 99.3 s, 16:9, no burned captions. Two cuts, identical picture and dialogue: one with the music, one with no music (narration, dialogue and game sound only). Both are normalised to the same target ({html.escape(LM)} with music, {html.escape(LN)} without). Review copies are 1280 wide; the full renders are 1920x1080. Checked from frames, loudness numbers and silence detection at the changed lines, not watched in full.</p>
<h2>With music</h2>
<video controls preload="metadata" src="sis_conf_v4_review.mp4"></video>
<p><a href="sis_conf_v4.srt">Captions (.srt, for reference only)</a></p>
<h2>No music</h2>
<video controls preload="metadata" src="sis_conf_v4_nomusic_review.mp4"></video>
<h2>Change log: your v3 notes and what changed</h2>
<ol>
<li><b>Narrator line re-rolled.</b> "Ransomware went through the Trust's network at quarter past ten last night. Up on Ward 7, the charge nurse is waiting for you." was voiced three more times (same narrator voice and style) and take 2 is in the cut. The scene was re-recorded so the picture's text bar and the audio line up. Compare all takes below.</li>
<li><b>New Helen line (option C).</b> The energy section now opens on "Fifty-one on the dial. Twenty-eight on my screen. One of them's lying to us. Which would you bet the hall on?" (8.7 s). It is her real in-game line, in her existing voice, recorded from the dial conversation with no answer picked. It shows the 51 and 28 readings; that is your choice from the options. This replaces "Morning. Helen Marsh, SCADA...".</li>
<li><b>Two cuts.</b> With music as v3 and a no-music cut for you to talk over.</li>
<li><b>Unchanged from v3 (your answers):</b> end-card names, backup console and phone shown as before, Noir music from the Energy card, the montage speed-up.</li></ol>
<h2>Narrator takes: compare by ear</h2>
<p class="hint">Same text, voice (Schedar) and style prompt each time. All four transcribe correctly. Level numbers are the raw clip before the cut's -14 LUFS normalisation.</p>
<table><tr><th>Take</th><th>Listen</th><th>Numbers</th><th>Notes</th></tr>{trs}</table>
<h2>Stills (with-music cut)</h2><div class="grid">{fig}</div>
<h2>Timed beat list (both cuts)</h2><table><tr><th>Start s</th><th>Len s</th><th>Shot</th><th>Note</th></tr>{rows}</table>
<p class="hint">Joins are cuts or short dissolves with no overlap, so starts add up exactly.</p>
<h2>Feedback</h2>
<div class="q"><b>Verdict</b><label class="opt"><input type="radio" name="verdict" value="ship"> ship</label><label class="opt"><input type="radio" name="verdict" value="revise"> revise</label><label class="opt"><input type="radio" name="verdict" value="rethink"> rethink</label></div>
<div class="q"><b>Narrator take</b><div class="hint">Take 2 is in the cut. Pick another if you prefer it.</div><label class="opt"><input type="radio" name="narr" value="take 2 (as cut)"> take 2 (as cut)</label><label class="opt"><input type="radio" name="narr" value="take 1"> take 1</label><label class="opt"><input type="radio" name="narr" value="take 3"> take 3</label><label class="opt"><input type="radio" name="narr" value="none, re-roll again"> none, re-roll again</label><textarea data-k="narr_note" rows="2" placeholder="What is wrong or right with the voice?"></textarea></div>
<div class="q"><b>Helen's opening line (option C)</b><label class="opt"><input type="radio" name="helen" value="keep C"> keep</label><label class="opt"><input type="radio" name="helen" value="change"> change</label><textarea data-k="helen_note" rows="2"></textarea></div>
<div class="q"><b>With music or without</b><label class="opt"><input type="radio" name="music" value="with music"> with music</label><label class="opt"><input type="radio" name="music" value="no music"> no music</label><label class="opt"><input type="radio" name="music" value="both"> keep both</label></div>
<div class="q"><b>Single biggest change</b><textarea data-k="biggest" rows="2"></textarea></div>
<div class="q"><b>Anything else</b><textarea data-k="else" rows="3"></textarea></div>
<button id="copy">Copy answers</button> <span id="msg" class="hint"></span><textarea id="out" rows="6" readonly style="margin-top:8px"></textarea>
<script>
const K='sis_conf_cut_v4';let st={{}};try{{st=JSON.parse(localStorage.getItem(K)||'{{}}')}}catch(e){{}}
function save(){{try{{localStorage.setItem(K,JSON.stringify(st))}}catch(e){{}}}}
document.querySelectorAll('[data-k]').forEach(el=>{{const k=el.dataset.k;if(el.type==='checkbox')el.checked=!!st[k];else if(st[k]!=null)el.value=st[k];el.addEventListener('input',()=>{{st[k]=el.type==='checkbox'?el.checked:el.value;save()}})}});
document.querySelectorAll('input[type=radio]').forEach(el=>{{if(st[el.name]===el.value)el.checked=true;el.addEventListener('change',()=>{{st[el.name]=el.value;save()}})}});
document.getElementById('copy').onclick=async()=>{{const l=['Critical Cases: Conference Cut v4'];for(const[k,v]of Object.entries(st))if(v)l.push(k+': '+v);const t=l.join('\\n');document.getElementById('out').value=t;try{{await navigator.clipboard.writeText(t);document.getElementById('msg').textContent='Copied.'}}catch(e){{document.getElementById('msg').textContent='Select and copy the box.'}}}};
</script></body></html>'''
open(f'{A}/index.html','w').write(page)
