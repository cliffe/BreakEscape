"""ca15 narrow cut r6c: patches the r6 generator source (r6b stays intact) and writes ca15_trailer_r6c.json.
r6c fixes: (1) plug: bubble masks removed, 9:16 zoom .5625 at cx 540/1920 (window x 0..1080; cx .5 cut the bubble) (bubble union 184..773 px wide is 589 > the 540 px window at 1.125, so no pan keeps it whole), 1:1 zoom 1 at cx 540/1920, 1:1 burned caption off (bubble is the subtitle);
(2) 9:16 hook/office_a cy .4444 so the map fills the frame; (3) 1:1 office_b zoom 2 on the kettle pair."""
import os
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'ca15_r6_gen.py')).read()
def rep(a, b):
    global src
    assert src.count(a) == 1, a
    src = src.replace(a, b)
rep('close19={"16:9":fr(1395/1920,.55,2),"9:16":fr(1395/1920,.55,1.125),"1:1":fr(1395/1920,.55,2)}',
    'close19={"16:9":fr(1395/1920,.55,2),"9:16":fr(1395/1920,.4444,1.125),"1:1":fr(1395/1920,.55,2)}')
rep('"1:1":fr(1380/1920,.5,1)}  # r6b', '"1:1":fr(1420/1920,650/1080,2)}  # r6c 1:1 zoom 2 on the pair; r6b')
rep('f9b={"16:9":fr(480/1920,420/1080,2),"9:16":fr(480/1920,480/1080,1.125),"1:1":fr(480/1920,420/1080,2)}',
    'f9b={"16:9":fr(480/1920,420/1080,2),"9:16":fr(540/1920,.5,.5625),"1:1":fr(540/1920,.5,1)}')
rep('"caption":{"16:9":False,"9:16":True,"1:1":True},\n        "masks":PLUG_MASKS,\n', '"caption":{"16:9":False,"9:16":True,"1:1":False},\n')
rep('"id":"ca15_trailer_r6b"', '"id":"ca15_trailer_r6c"')
rep('round 6b (narrow reframes)', 'round 6c (narrow reframes)')
exec(compile(src, 'ca15_r6_gen.py', 'exec'))
