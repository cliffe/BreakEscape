"""ca12 trailer r10c: patches the r10b generator source (r10b stays intact) and writes ca12_trailer_r10c.json and ca12_trailer_r10c_narrow.json.
r10c fixes: (1) door_ask source window moved 0.15 s earlier (in 0.05, out 3.458): the t24b take goes black from 3.52 s, so the last 3 frames were black;
(2) 9:16 tailgate: the flat dark mask over the bottom 40% is gone. It hid the game's dialogue boxes (source y 797-1050), not a black void.
The narrow file now uses t23_tailgate_clean.trimmed.mkv (made by the scratchpad clean-plate tool: the box rows replaced from a box-free frame
at 26.2 s shifted by the tracked camera scroll), so the real lobby floor shows. 1:1 turns its burned caption on for that shot because the game boxes are gone."""
import os
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'ca12_r10b_gen.py')).read()
def rep(a, b):
    global src
    assert src.count(a) == 1, a
    src = src.replace(a, b)
rep('T23="t23_tailgate.trimmed.mkv"', 'T23="t23_tailgate.trimmed.mkv"; T23C="t23_tailgate_clean.trimmed.mkv"')
rep('gp("tailgate",9,T23,22.904,', 'gp("tailgate",9,(T23C if narrow else T23),22.904,')
rep('"caption":{"16:9":False,"9:16":True,"1:1":False},"masks":[TGM],"lines":[{"start":3.6,', '"caption":{"16:9":False,"9:16":True,"1:1":bool(narrow)},"lines":[{"start":3.6,')
rep('gp("door_ask",5,"t24b_studio_door.trimmed.mkv",0.2,', 'gp("door_ask",5,"t24b_studio_door.trimmed.mkv",0.05,')
rep('"id":"ca12_trailer_r10b"+', '"id":"ca12_trailer_r10c"+')
rep('round 10b ("', 'round 10c ("')
rep('render from ca12_trailer_r10b_narrow.json)', 'render from ca12_trailer_r10c_narrow.json)')
exec(compile(src, 'ca12_r10_gen.py', 'exec'))
