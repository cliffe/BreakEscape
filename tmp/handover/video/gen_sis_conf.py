#!/usr/bin/env python3
"""Generates tools/video/edits/sis_conf_trailer.json (Critical Cases: Conference Cut, security-informed safety, no VO, 16:9).
Usage: gen_sis_conf.py <worktree>.  Frames at 30 fps; take times in source seconds. See tmp/handover/video/SIS_CONF_RESUME.md."""
import json, sys
W = sys.argv[1]
FPS = 30
TEAL, AMBER = 'teal', 'amber'
A1 = lambda n: f'sis01_{n}.trimmed.mkv'
A2 = lambda n: f'sis02_{n}.trimmed.mkv'
SP = {"reviewed": True, "shows_code": False, "shows_identity": False, "shows_ending": False, "keypad_partial": None}
def spoil(note): return {**SP, "note": note}
def fr(k, cx=.5, cy=.5, k9=None, cx9=None, cy9=None, cx1=None, cy1=None):
    z9 = k9 if k9 is not None else {1: 0.5625, 2: 1.125, 3: 1.6875}[k]
    return {"16:9": {"cx": cx, "cy": cy, "zoom": k}, "9:16": {"cx": cx9 if cx9 is not None else cx, "cy": cy9 if cy9 is not None else cy, "zoom": z9},
            "1:1": {"cx": cx1 if cx1 is not None else cx, "cy": cy1 if cy1 is not None else cy, "zoom": k}}
def shot(id, src, tin, frames, framing, audio=None, masks=None, lines=None, tags=None, join='cut', gain=-120, dialogue=False, note=''):
    dur = round(frames / FPS, 4)
    s = {"id": id, "type": "gameplay", "duration": dur, "snap": False, "join": {"type": join}, "source": {"file": src, "in": tin, "out": round(tin + dur + 0.05, 3)},
         "audio": {"gain_db": gain}, "spoiler": spoil(note or id), "framing": framing}
    if dialogue: s["audio"].update({"dialogue": True, "duck_music": True}); s["dialogue"] = True
    if audio: s["audio"]["source"] = {"file": audio[0], "in": audio[1]}
    if masks: s["masks"] = masks
    if lines:
        s["lines"] = [{"start": a, "end": b, "text": t} for a, b, t in lines]; s["caption"] = {"16:9": False, "9:16": False, "1:1": False}
    if tags: s["cc_tags"] = tags
    return s
def tag(kind, text, sub=None, frm=None, to=None, accent=None):
    t = {"kind": kind, "text": text}
    for k, v in (("sub", sub), ("from", frm), ("to", to), ("accent", accent)):
        if v is not None: t[k] = v
    return t
def lab(text, acc, dur=None): return [tag('label', text, accent=acc)]
DG = -7   # dialogue gameplay gain: game voices sit under the presenter
S = []
# ---- A. briefing: Sarah Mitchell's arrival cutscene (narrator x3, Sarah x2), then the Mission Brief notes panel
S.append(shot('brief_cutscene', A1('t20_briefing_full'), 0.45, 652, fr(1), gain=DG, dialogue=True,
              lines=[(0.02, 3.56, "Northgate General Hospital. Tuesday, half past seven in the morning."),
                     (4.10, 8.51, "The night shift should be going home by now. Nobody is. Two ambulances wait under the A&E canopy."),
                     (8.54, 12.96, "Ransomware went through the Trust's network at quarter past ten last night. Up on Ward 7, the charge nurse is waiting for you."),
                     (13.00, 17.33, "You're the incident response team? Sarah Mitchell, charge nurse. Ravi Anand in IT security sent for you."),
                     (17.38, 21.72, "That screen behind me's been showing a ransom note since half ten last night. It should be showing six patients' hearts.")],
              note='arrival cutscene: hospital exterior then Sarah; narration and bar are the game\'s own; no codes'))
S.append(shot('brief_panel', A1('t20_briefing_full'), 36.5, 90, fr(1), join='cut', note='Mission Brief notes panel: date, ransomware summary, job; no codes or steps (checked at full size)'))
# ---- decision: Ravi, three-option list (2x), pick, consequence. The player echo line ("playtest") is cut out.
S.append(shot('dec_list1', A1('t21_choice_decision'), 3.3, 50, fr(1), gain=DG, dialogue=True,
              lines=[(0.0, 1.6, "The SIEM, our security alert log, is on my laptop. Only clean machine in here.")], note='Ravi chat, choice list appearing, 1x wide'))
S.append(shot('dec_list2', A1('t21_choice_decision'), 5.0, 133, fr(2, .73, .75), gain=DG, dialogue=True,
              lines=[(0.0, 4.4, "1. Tell me what you know. 2. What's stopping you isolating? 3. Why not cut the link now? It's still spreading.")],
              note='choice list at 2x, hovers, pick; out before the player echo line'))
S.append(shot('dec_reply', A1('t21_choice_decision'), 11.06, 193, fr(1), gain=DG, dialogue=True,
              lines=[(0.0, 6.1, "I can't sign that alone. Cut the wrong link and we take down systems the wards are still using.")], note='Ravi consequence line; player echo cut'))
# ---- B. title cards, then the ward
S.append({"preset": "cc-open", "id": "title", "duration": 4.0, "join": {"type": "glitch"}, "cc": {"case1": "Code Black", "case2": "Code Red", "phase1": 2.0}})
S.append({"preset": "cc-card", "id": "card_sis", "duration": 2.5, "text": ["Security-Informed", "Safety"], "cc": {"case": "sis01"}})
S.append({"preset": "cc-card", "id": "card_health", "duration": 2.0, "text": ["Healthcare"], "cc": {"case": "sis01"}})
T03 = A1('t03_bed4_monitor')
S.append(shot('walk1', T03, 4.4, 48, fr(2, .5, .5), join='dissolve', tags=[tag('place', 'Northgate General', 'Ward 7', 0, 1.6, TEAL)], note='ward walk, overworld, no text'))
S.append(shot('walk2', T03, 6.2, 66, fr(2, .6, .5), note='walk to Bed 4, speech bubble over the patient'))
S.append(shot('bed4_mon', T03, 8.6, 120, fr(1), gain=DG, note='Bed 4 bedside monitor: HR 47, SpO2 91, central station offline; no answers'))
S.append(shot('nurse', A1('t11_faces'), 4.05, 33, fr(1), note='Amy Clarke, patrol nurse, chat bar'))
S.append(shot('patient', A1('t11_faces'), 7.5, 36, fr(1), note='Bed 4 patient portrait and bar'))
S.append(shot('ehr', A1('t04_ward_minigames'), 5.5, 45, fr(1), tags=lab('Patient records', TEAL), note='EHR system unavailable panel'))
S.append(shot('pump', A1('t04p_pump'), 7.0, 45, fr(2, .659, .476, cx9=.659, cx1=.659), tags=lab('Infusion pump', TEAL), note='keypad and entry row only; library range and prescription panel out of frame'))
S.append(shot('it_room', A1('t06_it_tools'), 5.4, 1, fr(1), note='placeholder removed'))
S.pop()  # IT office is covered by the SIEM clip in the montage (small-room letterbox looks wrong at 16:9)
# ---- sis02 intro: Helen, one sentence
S.append({"preset": "cc-card", "id": "card_energy", "duration": 2.0, "text": ["Energy"], "cc": {"case": "sis02"}})
S.append(shot('hook_b1', A2('t04_hmi_status'), 3.5, 81, fr(1), join='dissolve', audio=(A2('t05_cutscene'), 6.719), gain=DG, dialogue=True,
              lines=[(0.2, 2.7, "Every reading on that screen's normal.")], tags=[tag('plate', 'Helen Marsh', 'control room engineer', 0, 1.8, AMBER), tag('place', 'Albion Battery Hall', None, 0, 1.8, AMBER)], note='SCADA HMI, 28.0 C on all racks, all green'))
S.append(shot('hook_b2', A2('t05_cutscene'), 9.419, 66, fr(1), gain=DG, dialogue=True, lines=[(0.0, 2.2, "Too normal for a night on charge.")], note='Helen portrait with the game bar'))
# ---- C. minigames
S.append({"preset": "cc-card", "id": "card_games", "duration": 2.0, "text": ["Hands-On", "Minigames"], "cc": {"case": "sis01"}})
S.append(shot('g_siem', A1('t06_it_tools'), 5.0, 36, fr(2, .43, .435), join='dissolve', tags=lab('SIEM console', TEAL), note='SIEM scroll from the noise rows; CRIT and HIGH counters out of frame'))
S.append(shot('g_iso', A1('t25_network_isolation'), 5.6, 120, fr(1), tags=lab('Network isolation', TEAL), note='segmentation map, WARD 5 and FLEET paths inspected, SEVER never pressed'))
S.append(shot('g_phone', A1('t12c_phone_voicemail'), 4.2, 100, fr(1), tags=lab('Phone', TEAL), note='phone voicemail panel'))
S.append(shot('g_backup', A1('t26_backup_console'), 4.8, 105, fr(1), tags=lab('Backup console', TEAL), note='backup console, Cloud and Tape restore sources, never confirmed'))
# DROPPED (dose columns legible at 16:9): S.append(shot('g_drug', A1('t10_drug_scan'), 2.6, 39, fr(2, .42, .25), tags=lab('Drug library check', TEAL), masks=[{"x": 0, "y": 478, "w": 1920, "h": 602, "color": "#000000", "aspects": ["16:9", "9:16", "1:1"]}], note='drug library checker rows 1 to 5 only, rest masked'))
S.append(shot('g_board', A1('t09_incident_room'), 2.9, 63, fr(1), tags=lab('Command board', TEAL), note='command board'))
S.append(shot('g_alarm', A2('t06_control_room'), 2.4, 60, fr(2, .5, .4676), tags=lab('Alarm panel', AMBER), note='alarm panel at rest'))
S.append(shot('g_map', A2('t06_control_room'), 10.5, 66, fr(1), tags=lab('Network map', AMBER), note='network diagram levels'))
S.append(shot('g_log', A2('t08_workshop'), 5.0, 40, fr(1), tags=lab('Access log', AMBER), note='filter builder typing a value that is not the answer; no anomalous row'))
S.append(shot('g_esd', A2('t09_esd_station'), 2.3, 60, fr(2, .5, .497), tags=lab('Emergency shutdown', AMBER), note='ESD station, guard open, button not pressed'))
S.append({"preset": "cc-close", "id": "close", "duration": 4.6667, "join": {"type": "dissolve"}, "cc": {"case1": "Northgate General: Code Black", "case2": "Albion Battery Hall: Code Red"}})
total = sum(round(s['duration'] * FPS) for s in S)
t = 0; at = None
for s in S:
    if s['id'] == 'card_energy': at = t / FPS
    t += round(s['duration'] * FPS)
edit = {"mission": "sis_conf", "id": "sis_conf_trailer", "theme": "cc", "title": "Critical Cases: Conference Cut",
        "fps": FPS, "length": round(total / FPS, 4), "cc": {"case1": "Northgate General: Code Black", "case2": "Albion Battery Hall: Code Red"},
        "music": {"track": "CutScene/Shadow Code 0.mp3", "start": 0, "length": round(total / FPS, 4), "gain_db": -12, "fade_in": 1.0, "fade_out": 2.0,
                  "then": {"track": "Noir/Shadow In E Minor.mp3", "start": 0, "at": round(at, 3), "xfade": 0.5, "gain_db": -12}},
        "beat": {"bpm": 120, "period": 0.5, "offset": 0, "note": "beat snap skipped (live-narrated cut); snap false on every shot"},
        "duck": {"db": -9, "attack": 0.12, "release": 0.3}, "audio": {"fade_ms": 8, "target_lufs": -14, "true_peak": -1.5},
        "shots": S}
open(f'{W}/tools/video/edits/sis_conf_trailer.json', 'w').write(json.dumps(edit, indent=1))
print('total frames', total, total / FPS, 'noir at', at)
