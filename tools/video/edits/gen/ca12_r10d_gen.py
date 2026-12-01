"""ca12 trailer r10d: patches the r10c generator source (r10c stays intact) and writes ca12_trailer_r10d.json and ca12_trailer_r10d_narrow.json.
r10d fixes the owner round-5 note ("at 0:54 the NPC disappears"): in t24b Camila walks to the wall by the window and the game despawns her
(npc_arrived kit_camila_ospina at 15.419 s, last frame with her 15.400 s, gone at 15.433 s). door_walk (7 beats) is split into a 2-beat shot
that cuts away at source 15.400 while she is still walking (door_walk, in 14.037, out 15.400) and a 5-beat cut-away to the reception desk
(door_sign, in 16.900, out 20.308) where nobody despawns. The door scene's length and the beat grid are unchanged."""
import os
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'ca12_r10c_gen.py')).read()
def rep(a, b):
    global src
    assert src.count(a) == 1, a
    src = src.replace(a, b)
rep("'\"id\":\"ca12_trailer_r10c\"+'", "'\"id\":\"ca12_trailer_r10d\"+'")
rep("'round 10c (\"'", "'round 10d (\"'")
rep("'render from ca12_trailer_r10c_narrow.json)'", "'render from ca12_trailer_r10d_narrow.json)'")
OLD = '''    gp("door_walk",7,"t24b_studio_door.trimmed.mkv",14.133,"SHE SIGNS IN","defend",F(fr(1000/1920,600/1080,2),fr(.5,.5,.5625),fr(1140/1920,600/1080,2)),"t24b the chat closes and the learner walks to the badge door, Delphine's bark muted","cut",-6)'''
NEW = '''    gp("door_walk",2,"t24b_studio_door.trimmed.mkv",14.037,"SHE SIGNS IN","defend",F(fr(1000/1920,600/1080,2),fr(.5,.5,.5625),fr(1140/1920,600/1080,2)),"t24b the chat closes and Camila walks off toward the desk; cut away at source 15.400 s, before the game despawns her at 15.42 s","cut",-6)
    gp("door_sign",5,"t24b_studio_door.trimmed.mkv",16.900,"SHE SIGNS IN","defend",F(fr(1250/1920,600/1080,2),fr(.5,.5,.5625),fr(1140/1920,600/1080,2)),"t24b cut-away to the reception desk and the badge door, Delphine at the desk, Julian crossing; nobody despawns","cut",-6)'''
rep("exec(compile(src, 'ca12_r10_gen.py', 'exec'))", "rep(%r, %r)\nexec(compile(src, 'ca12_r10_gen.py', 'exec'))" % (OLD, NEW))
exec(compile(src, 'ca12_r10c_gen.py', 'exec'))
