"""ca15 r7: the standard CA open (ca-open preset) replaces the bespoke Shadow IT title card (owner, 1 Dec: "Use the same title screen as all the others").
Patches the r6 generator source (16:9) and the r6c generator source (narrow, which itself patches r6) by asserted single-occurrence replacements; r6/r6c stay intact.
Writes ca15_trailer_r7.json and ca15_trailer_r7_narrow.json. The open keeps the title shot's 12 beats (7.578947 s), so the beat grid and every VO cue stay put; v30 (the spoken definition, 10.3 s) now gets a foot caption because ca-open captions like any shot."""
import os
here = os.path.dirname(os.path.abspath(__file__))
r6 = open(os.path.join(here, 'ca15_r6_gen.py')).read()
r6c = open(os.path.join(here, 'ca15_r6c_gen.py')).read()
def rep(s, a, b):
    assert s.count(a) == 1, a
    return s.replace(a, b)
OLD_TITLE = 'add({"id":"title","type":"card","style":"ca","duration":B(12),"join":{"type":"seam"},"text":["Shadow IT"],"body":["The shortcuts staff take","that IT doesn\'t know about"],"spoiler":sp("Title card: Shadow IT and its definition, spoken across the card")})'
NEW_OPEN = 'add({"preset":"ca-open","id":"open","join":{"type":"seam"},"ca":{"title":"Shadow IT","company":"Tarrowby Logistics","stripe":S},"duration":B(12)})'
# lint: ca_open is the first shot or the second after one cold-open shot of <= 5 s, so the open moves from beat 16 to beat 6 (right after the 6-beat Joanne hook);
# the two office shots (10 beats, same take) follow it. Every duration is unchanged, so no later cue or beat moves; v30 (the definition) starts 10.3 s, near the end of the open.
p6 = rep(r6, OLD_TITLE, 'pass')
p6 = rep(p6, '    gp("office_a",8,T19', '    ' + NEW_OPEN + '\n    gp("office_a",8,T19')
# r6 carried "kind":"product" (copied from the product trailer base), whose lint rule allows ca_open only as shot 0; every other episode edit has no kind and puts the open after the cold-open hook
p6 = rep(p6, '"mission":"ca15","kind":"product",', '"mission":"ca15",')
# 16:9
wide = rep(p6, '"id":"ca15_trailer_r6b"', '"id":"ca15_trailer_r7"')
wide = rep(wide, 'round 6b (narrow reframes)', 'round 7 (standard CA open)')
exec(compile(wide, 'ca15_r6_gen.py[r7]', 'exec'), {'__file__': os.path.join(here, 'ca15_r6_gen.py')})
# narrow: r6c reads r6 source from disk; feed it the patched source instead
n = rep(r6c, "src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'ca15_r6_gen.py')).read()", "src = P6")
n = rep(n, """'"id":"ca15_trailer_r6c"')""", """'"id":"ca15_trailer_r7_narrow"')""")
n = rep(n, "'round 6c (narrow reframes)')", "'round 7 (standard CA open, narrow reframes)')")
exec(compile(n, 'ca15_r6c_gen.py[r7]', 'exec'), {'__file__': os.path.join(here, 'ca15_r6c_gen.py'), 'P6': p6})
