#!/usr/bin/env python3
"""Generates tools/video/edits/sis_conf_v2_trailer.json (Critical Cases: Conference Cut, security-informed safety, no VO, 16:9).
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
T20, T22, T30, T21 = A1('t20_briefing_full'), A2('t22_briefing_full'), A1('t30_ward_pc_to_it'), A1('t21_choice_decision')
f = lambda s: round(s * FPS)
# ---- 1. title and the Security-Informed Safety card (owner v1 stills 03, 04)
S.append({"preset": "cc-open", "id": "title", "duration": 5.0, "join": {"type": "glitch"}, "cc": {"case1": "Code Black", "case2": "Code Red", "phase1": 2.5}})
S.append({"preset": "cc-card", "id": "card_sis", "duration": 3.5, "text": ["Security-Informed", "Safety"], "cc": {"case": "sis01"}})
# ---- 2. arrival cutscene from "Ransomware went through ..." (full sentence), Sarah's intro, then up to "ransom note since half ten last night"
# 20.47 s = the gap after "night" (silencedetect: 20.45-20.50 quiet); the bar still shows the next sentence's text on screen, audio stops before it.
S.append(shot('brief_narr', T20, 8.99, f(13.43 - 8.99), fr(1), gain=DG, dialogue=True, join='dissolve',
              lines=[(0.0, 4.4, "Ransomware went through the Trust's network at quarter past ten last night. Up on Ward 7, the charge nurse is waiting for you.")],
              note='arrival cutscene narrator line 3 in full: ransomware at quarter past ten, charge nurse waiting; no codes'))
S.append(shot('brief_sarah', T20, 13.45, f(20.47 - 13.45), fr(1), gain=DG, dialogue=True,
              lines=[(0.0, 4.3, "You're the incident response team? Sarah Mitchell, charge nurse. Ravi Anand in IT security sent for you."), (4.4, 7.0, "That screen behind me's been showing a ransom note since half ten last night.")],
              masks=[{"x": 505, "y": 1000, "w": 600, "h": 38, "from": 4.3, "to": 7.1, "color": "#1b1c1c", "aspects": ["16:9", "9:16", "1:1"]}],
              note='Sarah Mitchell intro, then ransom note since half ten last night; bar text after "last night." masked from 4.3 s (the box shows the whole line at once, the hearts sentence is next line)'))
# ---- 3. ward: walk to the nursing station PC, ransomware screen, walk across the ward, through the door to the IT office
S.append(shot('ward_walk1', T30, 4.8, f(6.84 - 4.8), fr(2, .42, .4), tags=[tag('place', 'Northgate General', 'Ward 7', 0, 1.6, TEAL)], note='walk to nursing station PC; overworld'))
S.append(shot('ward_ransom', T30, 7.4, f(11.4 - 7.4), fr(1), tags=lab('Ransomware display', TEAL), note='ransom panel after the take mask (wallet and group lines removed in-recording); starts after 7.15 s mask'))
S.append(shot('ward_across', T30, 11.7, f(16.1 - 11.7), fr(2, .5, .5), note='walk across the ward to the IT office door'))
S.append(shot('it_room', T30, 17.3, f(19.8 - 17.3), fr(2, .6, .5), tags=[tag('place', 'IT Security Office', None, 0, 1.6, TEAL)], note='IT security office overworld'))
# ---- 4. Ravi: needs sign-off
S.append(shot('ravi_reply', T21, 11.06, f(6.1), fr(1), gain=DG, dialogue=True, lines=[(0.0, 6.1, "I can't sign that alone. Cut the wrong link and we take down systems the wards are still using.")], note='Ravi consequence line; player echo cut'))
# ---- 5. Energy card, setup, hall walk, rack panels
S.append({"preset": "cc-card", "id": "card_energy", "duration": 2.5, "text": ["Energy"], "cc": {"case": "sis02"}})
S.append(shot('en_narr1', T22, 0.46, f(6.2 - 0.46), fr(1), gain=DG, dialogue=True, join='dissolve', lines=[(0.0, 5.7, "Albion Energy Storage, on the Trent near Newark. Saturday, half past six.")], tags=[tag('place', 'Albion Energy Storage', 'Newark', 0, 2.0, AMBER)], note='Albion cutscene narrator line 1'))
S.append(shot('en_narr2', T22, 6.73, f(11.3 - 6.73), fr(1), gain=DG, dialogue=True, lines=[(0.0, 4.5, "Two battery halls holding two hundred megawatt-hours of lithium-ion cells, charging off the grid overnight while the county sleeps.")], note='narrator line 2: battery halls'))
S.append(shot('en_helen', T22, 16.96, f(21.2 - 16.96), fr(1), gain=DG, dialogue=True, lines=[(0.0, 4.2, "Before anybody touches that, I want a look in Hall 1. Every reading on that screen's normal. Too normal for a night on charge.")], tags=[tag('plate', 'Helen Marsh', 'SCADA engineer', 0, 1.8, AMBER)], note='Helen: every reading normal, too normal for a night on charge'))
S.append(shot('en_hall', A2('t07_hall_walk'), 2.8, f(6.0), fr(2, .68, .5), tags=[tag('place', 'Battery Hall 1', None, 0, 1.6, AMBER)], note='walk into Battery Hall 1; overworld'))
S.append(shot('en_rack', A2('t31_hall_panels'), 2.2, f(3.5), fr(1), tags=lab('Battery rack panels', AMBER), note='rack status panel, all NORMAL readings; scroll bar only'))
# ---- 6. minigames montage (game audio muted)
S.append({"preset": "cc-card", "id": "card_games", "duration": 2.5, "text": ["Hands-On", "Minigames"], "cc": {"case": "sis01"}})
S.append(shot('g_siem', A1('t27_siem_long'), 8.0, f(5.6), fr(2, .379, .472), join='dissolve', tags=lab('SIEM console', TEAL), note='SIEM alert stream scrolling, a LOW row hovered and escalated; crop x<1207 keeps the severity-breakdown counts and queue pane out; CRIT/HIGH rows removed in the take'))
S.append(shot('g_iso', A1('t25_network_isolation'), 5.4, f(6.5), fr(1), tags=lab('Network isolation', TEAL), note='segmentation map, WARD 5 and FLEET paths inspected, SEVER never pressed'))
S.append(shot('g_log', A2('t08_workshop'), 1.6, f(4.8), fr(1), tags=lab('Access log', AMBER), note='filter builder typing; ends before the filter applies; no anomalous row'))
S.append(shot('g_phone', A1('t12c_phone_voicemail'), 4.2, f(2.4), fr(1), tags=lab('Phone', TEAL), note='phone voicemail panel'))
S.append(shot('g_backup', A1('t26_backup_console'), 4.8, f(2.4), fr(1), tags=lab('Backup console', TEAL), note='backup console, never confirmed'))
S.append(shot('g_board', A1('t09_incident_room'), 2.9, f(2.1), fr(1), tags=lab('Command board', TEAL), note='command board'))
S.append(shot('g_ehr', A1('t04_ward_minigames'), 5.5, f(1.6), fr(1), tags=lab('Patient records', TEAL), note='EHR system unavailable panel'))
S.append(shot('g_pump', A1('t04p_pump'), 7.0, f(1.6), fr(2, .659, .476, cx9=.659, cx1=.659), tags=lab('Infusion pump', TEAL), note='keypad and entry row only'))
S.append(shot('g_ico', A1('t09b_ico_tablet'), 5.2, f(1.7), fr(1), tags=lab('Deadline tablet', TEAL), note='ICO notification deadline tablet, countdown'))
S.append(shot('g_bed', A1('t03_bed4_monitor'), 8.6, f(2.0), fr(1), tags=lab('Bedside monitor', TEAL), note='Bed 4 monitor'))
S.append(shot('g_alarm', A2('t06_control_room'), 2.4, f(2.0), fr(2, .5, .4676), tags=lab('Alarm panel', AMBER), note='alarm panel at rest'))
S.append(shot('g_hmi', A2('t04_hmi_status'), 3.5, f(2.0), fr(1), tags=lab('SCADA HMI', AMBER), note='SCADA HMI, all green'))
S.append(shot('g_folder', A2('t06_control_room'), 5.8, f(2.0), fr(1), tags=lab('Response folder', AMBER), note='incident response folder notes'))
S.append(shot('g_map', A2('t06_control_room'), 9.9, f(2.4), fr(1), tags=lab('Network architecture', AMBER), note='network architecture diagram'))
S.append(shot('g_nis', A2('t06_control_room'), 14.0, f(2.2), fr(1), tags=lab('Regulator form', AMBER), note='NIS notification form, blank'))
S.append(shot('g_esd', A2('t09_esd_station'), 2.3, f(2.0), fr(2, .5, .497), tags=lab('Emergency shutdown', AMBER), note='ESD station, guard open, button not pressed'))
S.append(shot('g_site', A2('t08_workshop'), 20.6, f(1.6), fr(1), tags=lab('Site phone', AMBER), note='site phone messages list'))
S.append({"preset": "cc-close", "id": "close", "duration": 4.6667, "join": {"type": "dissolve"}, "cc": {"case1": "Northgate General: Code Black", "case2": "Albion Battery Hall: Code Red"}})
total = sum(round(s['duration'] * FPS) for s in S)
t = 0; at = None
for s in S:
    if s['id'] == 'card_energy': at = t / FPS
    t += round(s['duration'] * FPS)
edit = {"mission": "sis_conf", "id": "sis_conf_v2_trailer", "theme": "cc", "title": "Critical Cases: Conference Cut v2",
        "fps": FPS, "length": round(total / FPS, 4), "cc": {"case1": "Northgate General: Code Black", "case2": "Albion Battery Hall: Code Red"},
        "music": {"track": "CutScene/Shadow Code 0.mp3", "start": 0, "length": round(total / FPS, 4), "gain_db": -12, "fade_in": 1.0, "fade_out": 2.0,
                  "then": {"track": "Noir/Shadow In E Minor.mp3", "start": 0, "at": round(at, 3), "xfade": 0.5, "gain_db": -12}},
        "beat": {"bpm": 120, "period": 0.5, "offset": 0, "note": "beat snap skipped (live-narrated cut); snap false on every shot"},
        "duck": {"db": -9, "attack": 0.12, "release": 0.3}, "audio": {"fade_ms": 8, "target_lufs": -14, "true_peak": -1.5},
        "shots": S}
open(f'{W}/tools/video/edits/sis_conf_v2_trailer.json', 'w').write(json.dumps(edit, indent=1))
print('total frames', total, total / FPS, 'noir at', at)
