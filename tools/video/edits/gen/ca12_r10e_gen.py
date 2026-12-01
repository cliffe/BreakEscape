"""ca12 trailer r10e: patches the r10d generator source (r10d stays intact) and writes ca12_trailer_r10e.json and ca12_trailer_r10e_narrow.json.
r10e switches the tailgate shot from t23_tailgate to the re-recorded t23_tailgate_v2 (28.20 s): the v1 take shows the hi-vis kit ghosted through the
lobby wall at source 26.6-27.0 s. v2 is not a constant offset from v1 (door opens 1.6 s earlier, the walk-in is 4.8 s earlier), so the shot is
aligned on Yusuf's voice: cross-correlating the audio gives v2 = v1 - 4.50 s (stable over three windows), so in = 22.904 - 4.50 = 18.404 -> 18.40, out 24.534 (duration 6.134
unchanged). The narrow edit uses t23_tailgate_v2_clean.trimmed.mkv (dialogue boxes painted out with real lobby floor by
ca12_clean_plate/v2_clean.py; the 309 px camera pan while the boxes slide in is tracked per frame). hook (t23 v1 22.96-26.368) and watch (t23 v1
18.401-21.809) stay on v1: both are clean there and v2 has a different pace and composition (see the round notes)."""
import os
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'ca12_r10d_gen.py')).read()
def rep(a, b):
    global src
    assert src.count(a) == 1, a
    src = src.replace(a, b)
INNER = [
    ('T23="t23_tailgate.trimmed.mkv"; T23C="t23_tailgate_clean.trimmed.mkv"',
     'T23="t23_tailgate.trimmed.mkv"; T23C="t23_tailgate_clean.trimmed.mkv"; T23V2="t23_tailgate_v2.trimmed.mkv"; T23V2C="t23_tailgate_v2_clean.trimmed.mkv"'),
    ('gp("tailgate",9,(T23C if narrow else T23),22.904,', 'gp("tailgate",9,(T23V2C if narrow else T23V2),18.40,'),
    ('"id":"ca12_trailer_r10d"+', '"id":"ca12_trailer_r10e"+'),
    ('round 10d ("', 'round 10e ("'),
    ('render from ca12_trailer_r10d_narrow.json)', 'render from ca12_trailer_r10e_narrow.json)'),
]
EXEC_IN = "exec(compile(src, 'ca12_r10_gen.py', 'exec'))"
ins = ''.join('rep(%r, %r)\n' % p for p in INNER)
# r10d's last statement runs the r10c source; by then src holds r10c text with r10d's inserted rep before EXEC_IN, so ours go in front of EXEC_IN too
rep("exec(compile(src, 'ca12_r10c_gen.py', 'exec'))", "rep(%r, %r)\nexec(compile(src, 'ca12_r10c_gen.py', 'exec'))" % (EXEC_IN, ins + EXEC_IN))
exec(compile(src, 'ca12_r10d_gen.py', 'exec'))
